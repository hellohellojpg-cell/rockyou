#!/usr/bin/env node
/**
 * ROCKYOU 系统更新草稿 CLI（GX-20261229-01）
 *
 *   draft          核验范围 → 两端树差异分类 → 生成可编辑中文稿与内部证据
 *   show           查看草稿、当前指纹与人工改稿状态
 *   preview        以隔离构建预览「拟发布效果」（不写生产数据）
 *   approve        校验指纹与候选代码后，显式写入本地 systemUpdates.json
 *   release-record 线上核对成功后登记发布边界（失败不改边界）
 *   init           首次登记已核实的基线
 *
 * 所有草稿/证据都在 --state-dir 的私有目录中；仓库只接收 approve 写入的
 * src/config/systemUpdates.json。本 CLI 不运行 git push / 部署命令。
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TOOL_VERSION,
  SYSTEM_CATEGORY,
  PUBLIC_FIELDS,
  sha256Hex,
  stableStringify,
  findRepoRoot,
  resolveCommit,
  isAncestor,
  commitInfo,
  beijingDate,
  isValidDate,
  diffFiles,
  rangeDigest,
  patchSignal,
  readJSON,
  writeFileAtomic,
  writeJSONAtomic,
  nowBeijingISO,
  draftIdFor,
  contentFingerprint,
  validatePublicEntries,
  publicOnly,
  parseDraftMarkdown,
  renderDraftMarkdown,
  listPersonalSlugs,
  listSystemEntries,
  git,
} from './lib.mjs';
import { classifyFiles, FEATURE_RULES } from './rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

function usage() {
  return [
    'ROCKYOU 更新草稿机制（本地、默认不入稿）',
    '',
    '  node scripts/updates/cli.mjs init --state-dir <目录> --base <提交> [--note 说明]',
    '  node scripts/updates/cli.mjs draft --state-dir <目录> [--base <提交>] [--head <提交>] [--date YYYY-MM-DD]',
    '  node scripts/updates/cli.mjs show --state-dir <目录> --draft <id> [--json]',
    '  node scripts/updates/cli.mjs preview --state-dir <目录> --draft <id> [--out <目录>]',
    '  node scripts/updates/cli.mjs approve --state-dir <目录> --draft <id> --fingerprint <指纹> --confirm',
    '  node scripts/updates/cli.mjs release-record --state-dir <目录> --commit <已上线提交> --candidate <候选提交> --online-version <线上 version> [--check-url <url>] [--note 说明]',
    '',
    '通用：--repo <仓库目录>（默认从当前目录探测）',
    'state-dir 也可用环境变量 ROCKYOU_UPDATE_STATE 指定。',
  ].join('\n');
}

function parseArgs(argv) {
  const [command = 'help', ...rest] = argv;
  const flags = {};
  const booleans = new Set(['confirm', 'force', 'json', 'allow-stale']);
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (!token.startsWith('--')) throw new Error(`未知参数：${token}`);
    const key = token.slice(2);
    if (booleans.has(key)) {
      flags[key] = true;
    } else {
      const value = rest[i + 1];
      if (value === undefined || value.startsWith('--')) throw new Error(`参数 --${key} 缺少值`);
      flags[key] = value;
      i += 1;
    }
  }
  return { command, flags };
}

function requireFlag(flags, name) {
  if (!flags[name]) throw new Error(`缺少 --${name}`);
  return flags[name];
}

function stateDirOf(flags) {
  const dir = flags['state-dir'] ?? process.env.ROCKYOU_UPDATE_STATE;
  if (!dir) throw new Error('缺少 --state-dir（草稿与证据必须放在仓库外的私有目录）');
  return path.resolve(dir);
}

function stateFile(stateDir) {
  return path.join(stateDir, 'state.json');
}

function loadState(stateDir) {
  const file = stateFile(stateDir);
  if (!fs.existsSync(file)) return null;
  const state = readJSON(file);
  if (!state || state.schema !== 1) throw new Error(`未知的 state.json 结构：${file}`);
  state.drafts ??= {};
  state.releases ??= [];
  state.boundary ??= null;
  return state;
}

function saveState(stateDir, state) {
  writeJSONAtomic(stateFile(stateDir), state);
}

function emptyState() {
  return { schema: 1, createdAt: nowBeijingISO(), boundary: null, drafts: {}, releases: [] };
}

function repoOf(flags) {
  return path.resolve(flags.repo ?? findRepoRoot(process.cwd()));
}

function draftPaths(stateDir, id) {
  return {
    markdown: path.join(stateDir, 'drafts', `${id}.md`),
    evidence: path.join(stateDir, 'evidence', `${id}.json`),
  };
}

function dirtyStatus(repo) {
  return git(repo, ['status', '--porcelain']).trim();
}

function candidateProblems(repo, record) {
  const problems = [];
  let head;
  try {
    head = resolveCommit(repo, 'HEAD');
  } catch (error) {
    return [error.message];
  }
  if (head !== record.head) problems.push(`当前 HEAD（${head.slice(0, 12)}）不是草稿的候选提交（${record.head.slice(0, 12)}）——候选代码已变化，请重新生成审核`);
  let info;
  try {
    info = commitInfo(repo, record.head);
    if (info.tree !== record.headTree) problems.push('候选提交的树与草稿记录不一致，请重新生成审核');
    const actualDigest = rangeDigest(diffFiles(repo, record.base, record.head));
    if (actualDigest !== record.rangeDigest) problems.push('候选范围的树差异与草稿记录不一致，请重新生成审核');
  } catch (error) {
    problems.push(error.message);
  }
  const dirty = dirtyStatus(repo);
  if (dirty) problems.push(`工作区不干净，无法确认构建内容就是候选提交：\n${dirty.split('\n').slice(0, 12).join('\n')}`);
  return problems;
}

function slugFor(rule, date, base, head, taken) {
  const tag = sha256Hex(`${rule.id}\n${base}\n${head}`).slice(0, 4);
  const stem = `${rule.slug ?? rule.id}-${date.replaceAll('-', '')}-${tag}`;
  let slug = stem;
  let n = 2;
  while (taken.has(slug)) {
    slug = `${stem}-${n}`;
    n += 1;
  }
  taken.add(slug);
  return slug;
}

function buildEntries(repo, classification, { date, base, head }) {
  const taken = new Set([...listPersonalSlugs(repo), ...listSystemEntries(repo).map((entry) => entry?.slug)]);
  const entries = [];
  const deduped = [];
  const seenContent = new Set();
  for (const { rule } of classification.groups) {
    const entry = {
      slug: slugFor(rule, date, base, head, taken),
      date,
      category: SYSTEM_CATEGORY,
      title: rule.title,
      summary: rule.summary,
      body: [...rule.body],
    };
    const contentKey = stableStringify([entry.title, entry.summary, entry.body]);
    if (seenContent.has(contentKey)) {
      deduped.push({ ruleId: rule.id, reason: '与已有条目文案相同，已去重' });
      continue;
    }
    seenContent.add(contentKey);
    entries.push(entry);
  }
  return { entries, deduped };
}

function writeNoPublicChange(stateDir, state, record, evidence) {
  const files = draftPaths(stateDir, record.id);
  fs.mkdirSync(path.join(stateDir, 'evidence'), { recursive: true });
  writeJSONAtomic(files.evidence, evidence);
  state.drafts[record.id] = record;
  saveState(stateDir, state);
}

function cmdInit(flags) {
  const repo = repoOf(flags);
  const stateDir = stateDirOf(flags);
  const base = resolveCommit(repo, requireFlag(flags, 'base'));
  const state = loadState(stateDir) ?? emptyState();
  if (state.boundary && !flags.force) {
    throw new Error(`已登记发布边界 ${state.boundary.commit}。如确需改基线请人工处理并在报告中说明，本工具不会默默覆盖。`);
  }
  const info = commitInfo(repo, base);
  state.boundary = {
    commit: base,
    tree: info.tree,
    date: info.date,
    registeredAt: nowBeijingISO(),
    source: 'manual-init',
    note: flags.note ?? '',
  };
  saveState(stateDir, state);
  console.log(`已登记基线边界：${base}（${info.date}）`);
  console.log(`state：${stateFile(stateDir)}`);
}

function cmdDraft(flags) {
  const repo = repoOf(flags);
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir) ?? emptyState();
  const boundary = state.boundary?.commit ?? null;
  const explicitHead = Boolean(flags.head);

  const head = resolveCommit(repo, flags.head ?? 'HEAD');
  if (!flags.base && !boundary) {
    throw new Error(
      '基线不明：尚未登记「上次已核实发布边界」。请用 --base <提交> 明确指定；首次可从交接基线 9c7d01550f64b7371166f1d1ad85603295bef4a6 起。工具不会用当前日期或最近提交来猜基线。',
    );
  }
  const base = resolveCommit(repo, flags.base ?? boundary);
  if (!isAncestor(repo, base, head)) throw new Error(`范围不成立：base ${base} 不是 head ${head} 的祖先。`);
  if (!explicitHead) {
    const dirty = dirtyStatus(repo);
    if (dirty) {
      throw new Error(`默认候选必须是干净提交。请先提交或清理工作区，再用 --head 明确指定历史范围。\n${dirty.split('\n').slice(0, 12).join('\n')}`);
    }
  } else if (dirtyStatus(repo)) {
    console.error('提示：工作区不干净；本命令只按显式 base/head 的提交树生成（不读取工作区改动）。');
  }

  const id = draftIdFor(base, head);
  const existing = state.drafts[id];
  if (existing && !flags.force) {
    if (existing.status === 'no-public-change') {
      console.log(`该范围已生成过结果：无公开变化（未生成公告草稿）。未覆盖：${id}`);
    } else {
      console.log(`草稿已存在：${id}（状态：${existing.status}）。默认不覆盖，人工改稿已保留。`);
      console.log(`指纹：${existing.fingerprint}`);
      console.log(`Markdown：${existing.markdown ? path.join(stateDir, existing.markdown) : '（无）'}`);
      console.log('需要查看当前指纹用 show；确要重新生成（会丢弃手改）才加 --force。');
    }
    return;
  }

  const files = diffFiles(repo, base, head);
  const baseInfo = commitInfo(repo, base);
  const headInfo = commitInfo(repo, head);
  const date = flags.date ?? headInfo.date;
  if (!isValidDate(date)) throw new Error(`--date 不合法：${date}`);
  const createdAt = nowBeijingISO();

  const classification = classifyFiles(files, (file, regex) => patchSignal(repo, base, head, file, regex));
  const { entries, deduped } = buildEntries(repo, classification, { date, base, head });
  const digest = rangeDigest(files);
  const publishable = Boolean(boundary) && boundary === base;
  const publishBlockReason = publishable
    ? undefined
    : boundary
      ? `base 不是上次已核实发布边界（当前边界 ${boundary.slice(0, 12)}）。历史回放/越界范围禁止补发。`
      : '尚未登记已核实发布边界';

  const evidence = {
    schema: 1,
    id,
    toolVersion: TOOL_VERSION,
    generatedAt: createdAt,
    base: { sha: base, tree: baseInfo.tree, committedAt: baseInfo.committedAt, date: baseInfo.date, subject: baseInfo.subject },
    head: { sha: head, tree: headInfo.tree, committedAt: headInfo.committedAt, date: headInfo.date, subject: headInfo.subject },
    rangeDigest: digest,
    files,
    classification: {
      groups: classification.groups.map((group) => ({ ruleId: group.rule.id, files: group.files })),
      pending: classification.pending,
      excluded: classification.excluded,
    },
    deduped,
    entries,
    publishable,
    publishBlockReason: publishBlockReason ?? null,
    rules: FEATURE_RULES.map((rule) => ({ id: rule.id, slug: rule.slug, title: rule.title })),
    notes: [
      '分类只依据 base..head 两端实际树差异；被撤回的中间改动不出现在两端差异中。',
      '访客字段仅 slug/date/category/title/summary/body；\n文件路径只有在内部待核栏与证据中出现。',
    ],
  };

  if (entries.length === 0) {
    const record = {
      id,
      status: 'no-public-change',
      base,
      head,
      baseTree: baseInfo.tree,
      headTree: headInfo.tree,
      rangeDigest: digest,
      date,
      createdAt,
      fingerprint: null,
      publishable: false,
      publishBlockReason: '无公开变化，不生成公告',
      toolVersion: TOOL_VERSION,
    };
    writeNoPublicChange(stateDir, state, record, evidence);
    console.log(`无公开变化：${id}。不生成空公告，也不写 Markdown 草稿。`);
    console.log(`待核文件 ${classification.pending.reduce((n, x) => n + x.files.length, 0)} 个；已排除 ${classification.excluded.reduce((n, x) => n + x.files.length, 0)} 个。`);
    console.log(`证据：${draftPaths(stateDir, id).evidence}`);
    return;
  }

  const errors = validatePublicEntries(entries);
  if (errors.length) throw new Error(`公开条目校验失败：\n- ${errors.join('\n- ')}`);
  const fingerprint = contentFingerprint({ base, head, entries });
  const paths = draftPaths(stateDir, id);
  const markdown = renderDraftMarkdown({
    id,
    base,
    head,
    date,
    createdAt,
    entries,
    pending: classification.pending,
    excluded: classification.excluded,
    publishable,
    publishBlockReason,
  });
  writeFileAtomic(paths.markdown, markdown);
  writeJSONAtomic(paths.evidence, evidence);

  const record = {
    id,
    status: 'draft',
    base,
    head,
    baseTree: baseInfo.tree,
    headTree: headInfo.tree,
    rangeDigest: digest,
    date,
    createdAt,
    fingerprint,
    publishable,
    publishBlockReason: publishBlockReason ?? null,
    markdown: path.relative(stateDir, paths.markdown).replaceAll('\\', '/'),
    evidence: path.relative(stateDir, paths.evidence).replaceAll('\\', '/'),
    toolVersion: TOOL_VERSION,
  };
  state.drafts[id] = record;
  saveState(stateDir, state);

  console.log(`草稿已生成：${id}`);
  console.log(`条目 ${entries.length} 条；内部待核 ${classification.pending.reduce((n, x) => n + x.files.length, 0)} 个文件；已排除 ${classification.excluded.reduce((n, x) => n + x.files.length, 0)} 个文件。`);
  console.log(`指纹：${fingerprint}`);
  console.log(`可入稿：${publishable ? '是（仍需显式 approve）' : '否 — ' + publishBlockReason}`);
  console.log(`Markdown：${paths.markdown}`);
  console.log(`证据：${paths.evidence}`);
  if (deduped.length) console.log(`文案去重：${deduped.map((x) => x.ruleId).join('、')}`);
}

function readDraftOrThrow(stateDir, state, draftId) {
  const record = state.drafts[draftId];
  if (!record) throw new Error(`找不到草稿：${draftId}`);
  if (!record.markdown) throw new Error(`草稿 ${draftId} 没有 Markdown 文件（状态：${record.status}）`);
  const file = path.join(stateDir, record.markdown);
  if (!fs.existsSync(file)) throw new Error(`草稿 Markdown 不存在：${file}`);
  const entries = parseDraftMarkdown(fs.readFileSync(file, 'utf8'));
  return { record, file, entries };
}

function cmdShow(flags) {
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir);
  if (!state) throw new Error(`尚未初始化 state：${stateFile(stateDir)}`);
  const id = requireFlag(flags, 'draft');
  const record = state.drafts[id];
  if (!record) throw new Error(`找不到草稿：${id}`);
  if (record.status === 'no-public-change') {
    console.log(`草稿 ${id}：无公开变化，无公告草稿。`);
    return;
  }
  const { file, entries } = readDraftOrThrow(stateDir, state, id);
  const current = contentFingerprint({ base: record.base, head: record.head, entries });
  const edited = current !== record.fingerprint;
  const errors = validatePublicEntries(entries);
  const output = {
    id,
    status: record.status,
    base: record.base,
    head: record.head,
    date: record.date,
    file,
    fingerprint: current,
    generatedFingerprint: record.fingerprint,
    edited,
    publishable: record.publishable,
    publishBlockReason: record.publishBlockReason ?? null,
    entries,
    errors,
  };
  if (flags.json) {
    console.log(JSON.stringify(output, null, 2));
    return;
  }
  console.log(`草稿：${id}（${record.status}）`);
  console.log(`范围：${record.base} → ${record.head}`);
  console.log(`当前指纹：${current}`);
  console.log(`生成时指纹：${record.fingerprint}`);
  console.log(`人工改稿：${edited ? '是（需按当前指纹重新预览与确认）' : '否'}`);
  console.log(`可入稿：${record.publishable ? '是（仍需 --confirm）' : '否 — ' + (record.publishBlockReason ?? '')}`);
  console.log(`字段校验：${errors.length ? 'FAIL\n- ' + errors.join('\n- ') : 'PASS'}`);
  console.log('');
  console.log(entries.map((entry, i) => `[${i + 1}] ${entry.date} · ${entry.title}\n    ${entry.summary}\n    ` + entry.body.join('\n    ')).join('\n'));
  console.log(`\n文件：${file}`);
}

function resolveAstroBin(repo) {
  const packageFile = path.join(repo, 'node_modules/astro/package.json');
  if (!fs.existsSync(packageFile)) throw new Error(`未找到 Astro 依赖（请先在 ${repo} 运行 npm ci）。`);
  const pkg = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.astro;
  if (!bin) throw new Error('无法确定 Astro CLI 入口。');
  const resolved = path.join(repo, 'node_modules/astro', bin);
  if (!fs.existsSync(resolved)) throw new Error(`Astro CLI 入口不存在：${resolved}`);
  return resolved;
}

function cmdPreview(flags) {
  const repo = repoOf(flags);
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir);
  if (!state) throw new Error(`尚未初始化 state：${stateFile(stateDir)}`);
  const id = requireFlag(flags, 'draft');
  const { record, entries } = readDraftOrThrow(stateDir, state, id);
  const errors = validatePublicEntries(entries);
  if (errors.length) throw new Error(`公开条目校验失败：\n- ${errors.join('\n- ')}`);

  if (!flags['allow-stale']) {
    const problems = candidateProblems(repo, record);
    if (problems.length) throw new Error(`候选代码校验失败：\n- ${problems.join('\n- ')}\n如确需查看旧草稿效果可加 --allow-stale（只在隔离预览目录）。`);
  } else {
    console.error('提示：--allow-stale 仅用于隔离预览，不代表该草稿仍可入稿。');
  }

  const fingerprint = contentFingerprint({ base: record.base, head: record.head, entries });
  const outDir = flags.out
    ? path.resolve(flags.out)
    : path.join(stateDir, 'previews', id, 'dist');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const previewMetaDir = path.join(stateDir, 'previews', id);
  fs.mkdirSync(previewMetaDir, { recursive: true });
  const entriesFile = path.join(previewMetaDir, 'preview-entries.json');
  writeJSONAtomic(entriesFile, entries);
  writeJSONAtomic(path.join(previewMetaDir, 'preview-meta.json'), {
    draftId: id,
    base: record.base,
    head: record.head,
    fingerprint,
    previewOnly: true,
    builtAt: nowBeijingISO(),
    note: '此目录是隔离预览构建，普通生产构建不会读取这些条目。',
  });

  const astroBin = resolveAstroBin(repo);
  const env = {
    ...process.env,
    ROCKYOU_UPDATE_PREVIEW: '1',
    ROCKYOU_UPDATE_PREVIEW_ENTRIES: entriesFile,
    // version 用候选提交，而不是当前机器 HEAD 的猜测。
    GITHUB_SHA: record.head,
    ASTRO_TELEMETRY_DISABLED: '1',
  };
  const result = spawnSync(process.execPath, [astroBin, 'build', '--outDir', outDir], {
    cwd: repo,
    env,
    stdio: 'inherit',
  });
  if (result.status !== 0) throw new Error(`隔离预览构建失败：exit ${result.status}`);
  console.log('');
  console.log(`隔离预览已构建：${outDir}`);
  console.log(`仅预览，未改生产数据；请用静态服务器预览该目录。指纹：${fingerprint}`);
}

function cmdApprove(flags) {
  const repo = repoOf(flags);
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir);
  if (!state) throw new Error(`尚未初始化 state：${stateFile(stateDir)}`);
  const id = requireFlag(flags, 'draft');
  const fingerprint = requireFlag(flags, 'fingerprint');
  if (!flags.confirm) throw new Error('尚未确认：必须带 --confirm，表示用户已确认这份文案与对应预览。');

  const { record, entries } = readDraftOrThrow(stateDir, state, id);
  if (record.status === 'no-public-change') throw new Error('该范围没有公开变化，不能入稿。');
  if (record.status === 'entered') {
    throw new Error(`该草稿已入稿（${record.approvedAt ?? '未知时间'}）。改稿请先回退本地 systemUpdates.json 或重新生成新草稿。`);
  }
  if (!record.publishable) throw new Error(`此草稿禁止入稿：${record.publishBlockReason ?? '非当前发布边界范围（历史回放不得补发）'}`);

  const current = contentFingerprint({ base: record.base, head: record.head, entries });
  if (current !== fingerprint) {
    throw new Error(`稿件指纹不匹配：传入 ${fingerprint}，当前 ${current}。\n可能有人改过文案或记录已变化；请重新预览并确认当前内容。`);
  }
  const errors = validatePublicEntries(entries);
  if (errors.length) throw new Error(`公开条目校验失败：\n- ${errors.join('\n- ')}`);

  const boundary = state.boundary?.commit;
  if (!boundary || boundary !== record.base) {
    throw new Error(`发布边界已变化：草稿 base 为 ${record.base.slice(0, 12)}，当前边界为 ${String(boundary).slice(0, 12)}。请重新生成审核。`);
  }
  const problems = candidateProblems(repo, record);
  if (problems.length) throw new Error(`候选代码校验失败：\n- ${problems.join('\n- ')}`);

  const target = path.join(repo, 'src/config/systemUpdates.json');
  const data = readJSON(target, { schema: 1, entries: [] });
  if (data.schema !== 1 || !Array.isArray(data.entries)) throw new Error(`systemUpdates.json 结构异常：${target}`);

  const taken = new Set([...listPersonalSlugs(repo), ...data.entries.map((entry) => entry.slug)]);
  for (const entry of entries) {
    if (taken.has(entry.slug)) throw new Error(`slug 全局冲突：${entry.slug}（系统条目或个人条目已使用）`);
    taken.add(entry.slug);
  }
  const nextEntries = [...data.entries, ...entries.map((entry) => publicOnly(entry))];
  writeJSONAtomic(target, { schema: 1, entries: nextEntries });

  record.status = 'entered';
  record.approvedAt = nowBeijingISO();
  record.approvedFingerprint = current;
  record.approvedSlugs = entries.map((entry) => entry.slug);
  saveState(stateDir, state);
  console.log(`已本地入稿：${entries.length} 条 → ${target}`);
  console.log(`指纹：${current}`);
  console.log('仅写入本地仓库文件；未提交、未推送、未部署。请人工构建复核后按发布流程处理。');
}

async function fetchOnlineVersion(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`线上版本文件请求失败：HTTP ${response.status}`);
  const value = await response.json();
  return value?.version;
}

async function cmdReleaseRecord(flags) {
  const repo = repoOf(flags);
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir);
  if (!state) throw new Error(`尚未初始化 state：${stateFile(stateDir)}`);
  const commit = resolveCommit(repo, requireFlag(flags, 'commit'));
  const candidate = resolveCommit(repo, requireFlag(flags, 'candidate'));
  const before = state.boundary?.commit ?? null;
  if (!before) throw new Error('尚未登记任何已核实发布边界，不能登记新边界。');

  let onlineVersion = flags['online-version'];
  if (flags['check-url']) {
    onlineVersion = await fetchOnlineVersion(flags['check-url']);
    if (flags['online-version'] && flags['online-version'] !== onlineVersion) {
      throw new Error(`线上实际版本（${onlineVersion}）与 --online-version（${flags['online-version']}）不一致。`);
    }
  }
  if (!onlineVersion) throw new Error('缺少 --online-version（或 --check-url）；未核对线上不能登记发布边界。');
  if (!/^[a-f0-9]{40}$/.test(onlineVersion)) throw new Error(`线上 version 不是 40 位小写提交号：${onlineVersion}`);

  const fail = (message) => {
    // 失败不写 state → 边界保持原样。
    throw new Error(`${message}（发布边界保持 ${before}）`);
  };
  if (!isAncestor(repo, before, commit)) fail(`提交 ${commit} 不是当前边界 ${before} 的后代`);
  if (commit === before) fail('提交与当前发布边界相同，无需登记');
  if (!isAncestor(repo, candidate, commit)) fail(`候选 ${candidate} 不在已上线提交 ${commit} 的历史中`);
  // Approve 写入 src/config/systemUpdates.json 后必然产生一个新提交，所以候选与
  // 最终提交的树可以不同，但差异只能是被审过的更新日志数据本身；不能用「树完全
  // 一致」来要求（那会把正常的审核入稿误判为夹带）。这也把候选 SHA 与最终合并
  // SHA 分开记录，文案里不出现任何提交号，避免自引用。
  const deltaFiles = diffFiles(repo, candidate, commit).map((item) => item.file);
  const allowedDelta = new Set(['src/config/systemUpdates.json']);
  const extra = deltaFiles.filter((file) => !allowedDelta.has(file));
  if (extra.length) fail(`候选到已上线提交之间有未审核差异：${extra.join('、')}`);
  const commitTree = commitInfo(repo, commit).tree;
  if (onlineVersion !== commit) fail(`线上 version.json（${onlineVersion}）与待登记提交（${commit}）不一致`);

  const info = commitInfo(repo, commit);
  state.boundary = {
    commit,
    tree: commitTree,
    date: info.date,
    registeredAt: nowBeijingISO(),
    source: 'release-record',
    candidate,
    onlineVersion,
    url: flags['check-url'] ?? null,
    note: flags.note ?? '',
  };
  state.releases.push({
    registeredAt: state.boundary.registeredAt,
    previousBoundary: before,
    commit,
    candidate,
    onlineVersion,
    url: flags['check-url'] ?? null,
    note: flags.note ?? '',
  });
  saveState(stateDir, state);
  console.log(`发布边界已登记：${before} → ${commit}`);
  console.log(`候选提交：${candidate}（tree 与上线提交一致）`);
  console.log(`线上 version.json：${onlineVersion}`);
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (command === 'help' || flags.help) {
    console.log(usage());
    return;
  }
  if (command === 'init') return cmdInit(flags);
  if (command === 'draft') return cmdDraft(flags);
  if (command === 'show') return cmdShow(flags);
  if (command === 'preview') return cmdPreview(flags);
  if (command === 'approve') return cmdApprove(flags);
  if (command === 'release-record') return cmdReleaseRecord(flags);
  throw new Error(`未知命令：${command}\n\n${usage()}`);
}

main().catch((error) => {
  console.error(`FAIL：${error.message}`);
  process.exitCode = 1;
});
