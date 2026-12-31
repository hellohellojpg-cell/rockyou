#!/usr/bin/env node
/**
 * ROCKYOU 系统更新草稿 CLI（GX-20261229-01）
 *
 *   draft          核验范围 → 两端树差异分类 → 生成可编辑中文稿与内部证据
 *   show           查看草稿、当前指纹与人工改稿状态
 *   preview        以隔离构建预览「拟发布效果」（不写生产数据）
 *   approve        校验指纹与候选代码后，显式写入本地 systemUpdates.json
 *   verify-release 发布前校验：基线/候选/已审指纹/最终数据/原历史条目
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
  readJSON,
  writeFileAtomic,
  writeJSONAtomic,
  nowBeijingISO,
  draftIdFor,
  delayedDraftIdFor,
  contentFingerprint,
  validatePublicEntries,
  publicOnly,
  parseDraftMarkdown,
  renderDraftMarkdown,
  listPersonalSlugs,
  listSystemEntries,
  git,
  personalEntriesAt,
  systemUpdatesAt,
} from './lib.mjs';
import { classifyFiles } from './rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

function usage() {
  return [
    'ROCKYOU 更新草稿机制（本地、默认不入稿）',
    '',
    '  node scripts/updates/cli.mjs init --state-dir <目录> --base <提交> [--note 说明]',
    '  node scripts/updates/cli.mjs draft --state-dir <目录> [--base <提交>] [--head <提交>] [--date YYYY-MM-DD]',
    '  node scripts/updates/cli.mjs draft --state-dir <目录> --delayed --range-base <历史起始提交> --range-head <历史结束提交> [--head <候选提交>] [--date YYYY-MM-DD]',
    '  node scripts/updates/cli.mjs show --state-dir <目录> --draft <id> [--json]',
    '  node scripts/updates/cli.mjs import-copy --state-dir <目录> --draft <id> --file <人工稿.md|.json>',
    '  node scripts/updates/cli.mjs preview --state-dir <目录> --draft <id> [--out <目录>]',
    '  node scripts/updates/cli.mjs approve --state-dir <目录> --draft <id> --fingerprint <指纹> --confirm',
    '  node scripts/updates/cli.mjs verify-release --state-dir <目录> --candidate <候选提交> --commit <最终提交> [--json]',
    '  node scripts/updates/cli.mjs release-record --state-dir <目录> --commit <已上线提交> --candidate <候选提交> --online-version <线上 version> [--check-url <url>] [--note 说明]',
    '',
    '通用：--repo <仓库目录>（默认从当前目录探测）',
    'state-dir 也可用环境变量 ROCKYOU_UPDATE_STATE 指定。',
  ].join('\n');
}

function parseArgs(argv) {
  const [command = 'help', ...rest] = argv;
  const flags = {};
  const booleans = new Set(['confirm', 'force', 'json', 'allow-stale', 'delayed']);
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

/** 草稿指纹：普通草稿绑定 base/head + 文案；延后发布额外绑定历史变更范围。 */
function recordFingerprint(record, entries) {
  return contentFingerprint({
    base: record.base,
    head: record.head,
    entries,
    ...(record.delayed ? { rangeBase: record.rangeBase, rangeHead: record.rangeHead } : {}),
  });
}

/** 延后发布：历史范围只作事实证据，必须与已记录证据一致且完全落在当前审批基线内。 */
function delayedRangeProblems(repo, stateDir, record) {
  const problems = [];
  if (!record.rangeBase || !record.rangeHead || record.rangeBase === record.rangeHead || !isAncestor(repo, record.rangeBase, record.rangeHead)) {
    problems.push('延后发布历史变更范围不成立');
  }
  if (!isAncestor(repo, record.rangeHead, record.base)) {
    problems.push('延后发布历史变更范围不在当前审批基线内');
  }
  const evidencePath = path.join(stateDir, record.evidence ?? path.relative(stateDir, draftPaths(stateDir, record.id).evidence));
  const evidence = readJSON(evidencePath, null);
  const digest = rangeDigest(diffFiles(repo, record.rangeBase, record.rangeHead));
  if (
    evidence?.delayed !== true ||
    evidence?.sourceRange?.base !== record.rangeBase ||
    evidence?.sourceRange?.head !== record.rangeHead ||
    evidence?.sourceRange?.rangeDigest !== digest
  ) {
    problems.push('延后发布历史范围与已记录证据不一致，请重新生成审核');
  }
  return problems;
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

function cmdDraftDelayed(flags) {
  const repo = repoOf(flags);
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir) ?? emptyState();
  const boundary = state.boundary?.commit ?? null;
  if (!boundary) throw new Error('延后发布需要先登记当前正式边界（先执行 release.mjs sync）。');

  const rangeBase = resolveCommit(repo, requireFlag(flags, 'range-base'));
  const rangeHead = resolveCommit(repo, requireFlag(flags, 'range-head'));
  const head = resolveCommit(repo, flags.head ?? boundary);
  if (head !== boundary) {
    throw new Error(`延后发布候选必须是当前正式边界 ${boundary.slice(0, 12)}（收到 ${head.slice(0, 12)}）；边界变化后应重新生成审核。`);
  }
  if (rangeBase === rangeHead || !isAncestor(repo, rangeBase, rangeHead)) {
    throw new Error(`历史变更范围不成立：${rangeBase.slice(0, 12)} 不是 ${rangeHead.slice(0, 12)} 的严格祖先。`);
  }
  if (!isAncestor(repo, rangeHead, boundary)) {
    throw new Error('历史变更范围必须已包含在当前正式边界内（延后发布只补公告，不补发代码）。');
  }

  const id = delayedDraftIdFor(boundary, head);
  const existing = state.drafts[id];
  if (existing && !flags.force) {
    console.log(`延后发布草稿已存在：${id}（状态：${existing.status}）。默认不覆盖。`);
    console.log(`指纹：${existing.fingerprint}`);
    console.log(`Markdown：${existing.markdown ? path.join(stateDir, existing.markdown) : '（无）'}`);
    console.log('查看当前状态用 show；确要重新提取（会丢弃已导入的人工稿/手改）才加 --force。');
    return;
  }

  const historyFiles = diffFiles(repo, rangeBase, rangeHead);
  const classification = classifyFiles(historyFiles);
  const sourceRange = { base: rangeBase, head: rangeHead, rangeDigest: rangeDigest(historyFiles), files: historyFiles };
  const approvalFiles = diffFiles(repo, boundary, head);
  const digest = rangeDigest(approvalFiles);
  const baseInfo = commitInfo(repo, boundary);
  const headInfo = commitInfo(repo, head);
  const date = flags.date ?? headInfo.date;
  if (!isValidDate(date)) throw new Error(`--date 不合法：${date}`);
  const createdAt = nowBeijingISO();
  const paths = draftPaths(stateDir, id);
  const notes = [
    '程序只提取 base..head 的两端净变化、去重、排除内部噪声并标注待核项；不生成访客文案。',
    '事实清单由执行 Agent 核对代码与实测后给出；标题/摘要/正文由 指定 Agent 起草，用户确认后再导入。',
    '待核文件与证据只在私有 state-dir，不进站点构建，也不进公开仓库。',
    '延后发布：base/head 绑定当前正式边界与候选；sourceRange 记录已上线历史变更范围，仅作事实参考。',
  ];
  const common = {
    id,
    delayed: true,
    rangeBase,
    rangeHead,
    base: boundary,
    head,
    baseTree: baseInfo.tree,
    headTree: headInfo.tree,
    rangeDigest: digest,
    date,
    createdAt,
    copyOrigin: null,
    publishable: true,
    publishBlockReason: null,
    toolVersion: TOOL_VERSION,
  };

  const pendingFiles = classification.pending.reduce((n, list) => n + list.files.length, 0);
  const evidence = {
    schema: 1,
    id,
    toolVersion: TOOL_VERSION,
    generatedAt: createdAt,
    delayed: true,
    sourceRange,
    base: { sha: boundary, tree: baseInfo.tree, committedAt: baseInfo.committedAt, date: baseInfo.date, subject: baseInfo.subject },
    head: { sha: head, tree: headInfo.tree, committedAt: headInfo.committedAt, date: headInfo.date, subject: headInfo.subject },
    rangeDigest: digest,
    files: approvalFiles,
    classification: {
      groups: [],
      pending: classification.pending,
      excluded: classification.excluded,
    },
    entries: [],
    copyOrigin: null,
    publishable: true,
    publishBlockReason: null,
    notes,
  };

  if (pendingFiles === 0) {
    const record = { ...common, status: 'no-public-change', fingerprint: null };
    writeNoPublicChange(stateDir, state, record, evidence);
    console.log(`无可核对的净变化：${id}。不生成公告。`);
    console.log(`证据：${paths.evidence}`);
    return;
  }

  const fingerprint = recordFingerprint(common, []);
  const markdown = renderDraftMarkdown({
    id,
    base: boundary,
    head,
    date,
    createdAt,
    entries: [],
    pending: classification.pending,
    excluded: classification.excluded,
    publishable: true,
    publishBlockReason: null,
    delayed: true,
    rangeBase,
    rangeHead,
  });
  writeFileAtomic(paths.markdown, markdown);
  writeJSONAtomic(paths.evidence, evidence);
  const record = {
    ...common,
    status: 'pending-review',
    fingerprint,
    markdown: path.relative(stateDir, paths.markdown).replaceAll('\\', '/'),
    evidence: path.relative(stateDir, paths.evidence).replaceAll('\\', '/'),
  };
  state.drafts[id] = record;
  saveState(stateDir, state);
  console.log(`延后发布待核工作稿已生成：${id}（pending-review；程序未生成任何访客文案）。`);
  console.log(`审批基线/候选：${boundary}；历史变更范围：${rangeBase} → ${rangeHead}（仅作事实参考）。`);
  console.log(`待核文件 ${pendingFiles} 个；已排除 ${classification.excluded.reduce((n, x) => n + x.files.length, 0)} 个。`);
  console.log(`Markdown：${paths.markdown}`);
  console.log('空稿不可发布。请核对代码/实测后写人工稿；用 import-copy 导入人工稿（绑定当前正式边界、候选、历史范围与新文案指纹）后再 show → preview → approve。');
  console.log(`证据：${paths.evidence}`);
}

function cmdDraft(flags) {
  if (flags.delayed) return cmdDraftDelayed(flags);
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
      console.log(`该范围已生成过结果：无可核对的净变化（未生成公告）。未覆盖：${id}`);
    } else {
      console.log(`草稿已存在：${id}（状态：${existing.status}）。默认不覆盖。`);
      console.log(`指纹：${existing.fingerprint}`);
      console.log(`Markdown：${existing.markdown ? path.join(stateDir, existing.markdown) : '（无）'}`);
      console.log('查看当前状态用 show；确要重新提取（会丢弃已导入的人工稿/手改）才加 --force。');
    }
    return;
  }

  const files = diffFiles(repo, base, head);
  const baseInfo = commitInfo(repo, base);
  const headInfo = commitInfo(repo, head);
  const date = flags.date ?? headInfo.date;
  if (!isValidDate(date)) throw new Error(`--date 不合法：${date}`);
  const createdAt = nowBeijingISO();

  // 04A：程序只提取净变化、排除内部噪声、标注待核项、保存版本与证据。
  // 不再按路径/模板自动生成任何访客文案；事实核对与人工稿另行导入。
  const classification = classifyFiles(files);
  const digest = rangeDigest(files);
  const publishable = Boolean(boundary) && boundary === base;
  const publishBlockReason = publishable
    ? undefined
    : boundary
      ? `base 不是上次已核实发布边界（当前边界 ${boundary.slice(0, 12)}）。历史回放/越界范围禁止补发。`
      : '尚未登记已核实发布边界';
  const pendingFiles = classification.pending.reduce((n, list) => n + list.files.length, 0);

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
      groups: [],
      pending: classification.pending,
      excluded: classification.excluded,
    },
    entries: [],
    copyOrigin: null,
    publishable,
    publishBlockReason: publishBlockReason ?? null,
    notes: [
      '程序只提取 base..head 的两端净变化、去重、排除内部噪声并标注待核项；不生成访客文案。',
      '事实清单由执行 Agent 核对代码与实测后给出；标题/摘要/正文由 指定 Agent 起草，用户确认后再导入。',
      '待核文件与证据只在私有 state-dir，不进站点构建，也不进公开仓库。',
    ],
  };

  if (pendingFiles === 0) {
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
      publishBlockReason: '无可核对的净变化（空差异或仅排除项）',
      toolVersion: TOOL_VERSION,
    };
    writeNoPublicChange(stateDir, state, record, evidence);
    console.log(`无可核对的净变化：${id}。不生成公告。`);
    console.log(`待核文件 ${pendingFiles} 个；已排除 ${classification.excluded.reduce((n, x) => n + x.files.length, 0)} 个。`);
    console.log(`证据：${draftPaths(stateDir, id).evidence}`);
    return;
  }

  const paths = draftPaths(stateDir, id);
  const fingerprint = contentFingerprint({ base, head, entries: [] });
  const markdown = renderDraftMarkdown({
    id,
    base,
    head,
    date,
    createdAt,
    entries: [],
    pending: classification.pending,
    excluded: classification.excluded,
    publishable,
    publishBlockReason,
  });
  writeFileAtomic(paths.markdown, markdown);
  writeJSONAtomic(paths.evidence, evidence);
  const record = {
    id,
    status: 'pending-review',
    base,
    head,
    baseTree: baseInfo.tree,
    headTree: headInfo.tree,
    rangeDigest: digest,
    date,
    createdAt,
    fingerprint,
    copyOrigin: null,
    publishable,
    publishBlockReason: publishBlockReason ?? null,
    markdown: path.relative(stateDir, paths.markdown).replaceAll('\\', '/'),
    evidence: path.relative(stateDir, paths.evidence).replaceAll('\\', '/'),
    toolVersion: TOOL_VERSION,
  };
  state.drafts[id] = record;
  saveState(stateDir, state);
  console.log(`净变化待核工作稿已生成：${id}（pending-review；程序未生成任何访客文案）。`);
  console.log(`待核文件 ${pendingFiles} 个；已排除 ${classification.excluded.reduce((n, x) => n + x.files.length, 0)} 个。`);
  console.log(`Markdown：${paths.markdown}`);
  console.log('空稿不可发布。请核对代码/实测后写人工稿；用 import-copy 导入人工稿（绑定 base/head/文案指纹）后再 show → preview → approve。');
  console.log(`证据：${paths.evidence}`);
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
  const current = recordFingerprint(record, entries);
  const edited = current !== record.fingerprint;
  const errors = validatePublicEntries(entries);
  const approvalBlock =
    record.status === 'entered'
      ? '已入稿'
      : record.copyOrigin !== 'manual'
        ? '尚未导入人工稿（旧自动模板草稿仅供回看，不自动转为待发布稿）'
        : !record.publishable
          ? record.publishBlockReason ?? '不在当前发布边界范围'
          : entries.length === 0
            ? '空稿不可发布'
            : errors.length
              ? '字段校验未通过'
              : null;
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
    copyOrigin: record.copyOrigin ?? null,
    delayed: Boolean(record.delayed),
    rangeBase: record.rangeBase ?? null,
    rangeHead: record.rangeHead ?? null,
    canApprove: approvalBlock === null,
    approvalBlock,
    publishable: record.publishable,
    publishBlockReason: record.publishBlockReason ?? null,
    entries,
    errors,
  };
  if (flags.json) {
    console.log(JSON.stringify(output, null, 2));
    return;
  }
  console.log(`草稿：${id}（${record.status}${record.delayed ? '，延后发布' : ''}）`);
  console.log(`范围：${record.base} → ${record.head}`);
  if (record.delayed) console.log(`历史变更范围（仅事实参考）：${record.rangeBase} → ${record.rangeHead}`);
  console.log(`当前指纹：${current}`);
  console.log(`生成时指纹：${record.fingerprint}`);
  console.log(`人工改稿：${edited ? '是（需按当前指纹重新预览与确认）' : '否'}`);
  console.log(`文案来源：${record.copyOrigin === 'manual' ? '人工稿（import-copy）' : '尚未导入人工稿（旧自动模板草稿不能直接入稿）'}`);
  console.log(`可入稿：${approvalBlock === null ? '是（仍需 --confirm）' : '否 — ' + approvalBlock}`);
  console.log(`字段校验：${errors.length ? 'FAIL\n- ' + errors.join('\n- ') : 'PASS'}`);
  console.log('');
  console.log(
    entries.length
      ? entries.map((entry, i) => `[${i + 1}] ${entry.date} · ${entry.title}\n    ${entry.summary}\n    ` + entry.body.join('\n    ')).join('\n')
      : '（当前没有公开条目；如要公开待核项，请按 Markdown 中的说明手工补写后重新 show。）',
  );
  console.log(`\n文件：${file}`);
}

/** 读取人工稿：接受 JSON 数组、{entries:[...]}，或相同条目标记的 Markdown。 */
function readCopyFile(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (/^\s*[\[{]/.test(text)) {
    const value = JSON.parse(text);
    const entries = Array.isArray(value) ? value : value?.entries;
    if (!Array.isArray(entries)) throw new Error('人工稿 JSON 必须是条目数组或 { entries: [...] }。');
    return entries;
  }
  return parseDraftMarkdown(text);
}

function cmdImportCopy(flags) {
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir);
  if (!state) throw new Error(`尚未初始化 state：${stateFile(stateDir)}`);
  const id = requireFlag(flags, 'draft');
  const file = path.resolve(requireFlag(flags, 'file'));
  const record = state.drafts[id];
  if (!record) throw new Error(`找不到草稿：${id}`);
  if (record.status === 'entered') {
    throw new Error('该草稿已入稿。改文需先撤回本地 systemUpdates.json 入稿并恢复为未批准状态，再重新导入、预览和确认。');
  }
  if (record.status === 'no-public-change') {
    throw new Error('该范围没有可核对的净变化；如确有访客变化，请新生成一份带基线的草稿。');
  }
  if (!fs.existsSync(file)) throw new Error(`人工稿文件不存在：${file}`);

  let entries;
  try {
    entries = readCopyFile(file);
  } catch (error) {
    throw new Error(`人工稿无法解析：${error.message}`);
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('空稿不可发布：人工稿至少要有 1 条公开条目。');
  }
  const errors = validatePublicEntries(entries);
  if (errors.length) throw new Error(`人工稿校验失败：\n- ${errors.join('\n- ')}`);
  entries = entries.map((entry) => publicOnly(entry));

  const fingerprint = recordFingerprint(record, entries);
  const paths = draftPaths(stateDir, id);
  const evidence = readJSON(path.join(stateDir, record.evidence ?? path.relative(stateDir, paths.evidence)));
  const pending = evidence?.classification?.pending ?? [];
  const excluded = evidence?.classification?.excluded ?? [];
  const markdown = renderDraftMarkdown({
    id,
    base: record.base,
    head: record.head,
    date: record.date,
    createdAt: record.createdAt,
    entries,
    pending,
    excluded,
    publishable: record.publishable,
    publishBlockReason: record.publishBlockReason,
    delayed: Boolean(record.delayed),
    rangeBase: record.rangeBase,
    rangeHead: record.rangeHead,
  });
  writeFileAtomic(paths.markdown, markdown);
  evidence.entries = entries;
  evidence.copyOrigin = 'manual';
  evidence.copyImportedAt = nowBeijingISO();
  evidence.copyFile = file;
  writeJSONAtomic(path.join(stateDir, record.evidence ?? path.relative(stateDir, paths.evidence)), evidence);
  record.status = 'draft';
  record.copyOrigin = 'manual';
  record.copyImportedAt = evidence.copyImportedAt;
  record.fingerprint = fingerprint;
  delete record.approvedAt;
  delete record.approvedFingerprint;
  delete record.approvedSlugs;
  delete record.approvedEntries;
  saveState(stateDir, state);
  console.log(`人工稿已导入：${id}`);
  console.log(`条目 ${entries.length} 条；已绑定 base=${record.base.slice(0, 12)} head=${record.head.slice(0, 12)}。`);
  console.log(`文案指纹：${fingerprint}`);
  console.log('下一步：show（确认指纹）→ preview（隔离预览）→ 用户确认后 approve --fingerprint <指纹> --confirm。');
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

  const fingerprint = recordFingerprint(record, entries);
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
    ...(record.delayed ? { delayed: true, rangeBase: record.rangeBase, rangeHead: record.rangeHead } : {}),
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
  if (record.copyOrigin !== 'manual') {
    throw new Error('该草稿没有导入人工稿。旧自动模板草稿仅供回看，不自动转为待发布稿；请先用 import-copy 导入人工稿，再确认预览与指纹。');
  }
  if (!record.publishable) throw new Error(`此草稿禁止入稿：${record.publishBlockReason ?? '非当前发布边界范围（历史回放不得补发）'}`);

  const current = recordFingerprint(record, entries);
  if (current !== fingerprint) {
    throw new Error(`稿件指纹不匹配：传入 ${fingerprint}，当前 ${current}。\n可能有人改过文案或记录已变化；请重新预览并确认当前内容。`);
  }
  const errors = validatePublicEntries(entries);
  if (errors.length) throw new Error(`公开条目校验失败：\n- ${errors.join('\n- ')}`);

  const boundary = state.boundary?.commit;
  if (!boundary || boundary !== record.base) {
    throw new Error(`发布边界已变化：草稿 base 为 ${record.base.slice(0, 12)}，当前边界为 ${String(boundary).slice(0, 12)}。请重新生成审核。`);
  }
  if (record.delayed) {
    if (record.head !== boundary) {
      throw new Error(`延后发布候选已过期：草稿 head 为 ${record.head.slice(0, 12)}，当前边界为 ${boundary.slice(0, 12)}。请重新生成审核。`);
    }
    const rangeProblems = delayedRangeProblems(repo, stateDir, record);
    if (rangeProblems.length) throw new Error(`延后发布范围校验失败：${rangeProblems.join('；')}`);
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
  record.approvedEntries = entries.map((entry) => publicOnly(entry));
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

/**
 * 发布前/发布登记共用的校验核心（只读，不改 state、不改仓库）。
 * 核对：当前边界、已审候选、已审指纹与快照、最终 systemUpdates.json 的完整内容、
 * 原个人历史条目是否被删改，以及候选→最终是否只多了已审的更新数据。
 */
function verifyReleaseCore(repo, state, stateDir, { commit: commitInput, candidate: candidateInput }) {
  const boundary = state.boundary?.commit ?? null;
  if (!boundary) throw new Error('发布校验失败：尚未登记已核实发布边界。');
  if (!commitInput) throw new Error('发布校验失败：缺少 --commit。');
  const commit = resolveCommit(repo, commitInput);
  if (!isAncestor(repo, boundary, commit)) {
    throw new Error(`发布校验失败：提交 ${commit} 不是当前边界 ${boundary} 的后代。`);
  }
  if (commit === boundary) throw new Error('发布校验失败：提交与当前发布边界相同，无可登记的新发布。');

  const entered = Object.values(state.drafts).filter((draft) => draft.status === 'entered' && draft.base === boundary);
  let candidate;
  if (candidateInput) candidate = resolveCommit(repo, candidateInput);
  else if (entered.length === 0) candidate = commit; // 无公告正常发布路径
  else {
    throw new Error('发布校验失败：存在已审核草稿，必须用 --candidate 指定已审候选提交（不能省略）。');
  }
  if (!isAncestor(repo, candidate, commit)) {
    throw new Error(`发布校验失败：候选 ${candidate} 不在最终提交 ${commit} 的历史中。`);
  }

  let approvedEntries = [];
  let approvedDraftIds = [];
  let approvedBoundaryEntries = [];
  if (entered.length > 0) {
    const forCandidate = entered.filter((draft) => draft.head === candidate);
    if (forCandidate.length !== 1) {
      throw new Error(
        forCandidate.length === 0
          ? '发布校验失败：候选提交不是当前边界下任何已批准草稿的候选（可能未审批，或候选代码已变化需重新审核）。'
          : '发布校验失败：同一候选对应多份已审核草稿，状态异常，拒绝登记。',
      );
    }
    const others = entered.filter((draft) => draft.head !== candidate);
    if (others.length > 0) {
      throw new Error(`发布校验失败：当前边界下还有其它已审核草稿未纳入本次候选：${others.map((d) => d.id).join('、')}`);
    }
    const record = forCandidate[0];
    if (!Array.isArray(record.approvedEntries) || !record.approvedFingerprint) {
      throw new Error('发布校验失败：该草稿缺少审批快照（approvedEntries/approvedFingerprint），不能证明经 approve 入稿。');
    }
    const recomputed = recordFingerprint(record, record.approvedEntries);
    if (recomputed !== record.approvedFingerprint) {
      throw new Error('发布校验失败：已审指纹与审批快照不一致，拒绝登记。');
    }
    if (record.publishable !== true) throw new Error('发布校验失败：该草稿不是可入稿范围（历史回放不得补发）。');
    if (record.delayed) {
      if (record.head !== boundary) {
        throw new Error('发布校验失败：延后发布候选不是当前正式边界，审核已过期。');
      }
      const rangeProblems = delayedRangeProblems(repo, stateDir, record);
      if (rangeProblems.length) throw new Error(`发布校验失败：${rangeProblems.join('；')}`);
    }
    const candidateInfo = commitInfo(repo, record.head);
    if (candidateInfo.tree !== record.headTree) throw new Error('发布校验失败：候选提交的树与已审记录不一致。');
    if (rangeDigest(diffFiles(repo, record.base, record.head)) !== record.rangeDigest) {
      throw new Error('发布校验失败：候选范围的树差异与已审记录不一致。');
    }
    // Markdown 是人工审核时的文本；批准后若又被改过，必须重新审核。
    if (record.markdown) {
      const mdFile = path.join(stateDir, record.markdown);
      if (!fs.existsSync(mdFile)) throw new Error(`发布校验失败：已审草稿 Markdown 不存在：${mdFile}`);
      const mdEntries = parseDraftMarkdown(fs.readFileSync(mdFile, 'utf8'));
      if (stableStringify(mdEntries) !== stableStringify(record.approvedEntries)) {
        throw new Error('发布校验失败：草稿 Markdown 在审批后被改动；请重新 show → preview → approve。');
      }
    }
    approvedEntries = record.approvedEntries;
    approvedDraftIds = [record.id];
  }

  const boundaryData = systemUpdatesAt(repo, boundary);
  approvedBoundaryEntries = Array.isArray(boundaryData?.entries) ? boundaryData.entries : [];
  const finalData = systemUpdatesAt(repo, commit);
  const actualEntries = Array.isArray(finalData?.entries) ? finalData.entries : [];
  const expectedEntries = [...approvedBoundaryEntries, ...approvedEntries];
  if (stableStringify(actualEntries) !== stableStringify(expectedEntries)) {
    throw new Error(
      `发布校验失败：最终 src/config/systemUpdates.json 与「边界数据 + 已审批稿」不一致` +
        `（期望 ${expectedEntries.length} 条，实际 ${actualEntries.length} 条）。` +
        '常见原因：未审批就添加条目、审批后改字、删掉/重排旧系统条目、审批后新增草稿未重新 approve。',
    );
  }

  // 原个人历史条目不能被删、改、重排。
  const boundaryPersonal = personalEntriesAt(repo, boundary);
  const finalPersonal = personalEntriesAt(repo, commit);
  if (stableStringify(boundaryPersonal) !== stableStringify(finalPersonal)) {
    throw new Error('发布校验失败：原个人历史条目（src/config/updates.ts）被删除、修改或重排。');
  }

  // approve 只会把已审批稿追加到 systemUpdates.json；候选→最终只允许这一处差异。
  const extra = diffFiles(repo, candidate, commit)
    .map((item) => item.file)
    .filter((file) => file !== 'src/config/systemUpdates.json');
  if (extra.length > 0) {
    throw new Error(`发布校验失败：候选到最终提交之间有未经审核的差异：${extra.join('、')}`);
  }

  return {
    boundary,
    candidate,
    commit,
    approvedDraftIds,
    approvedEntries: approvedEntries.length,
    boundaryEntries: approvedBoundaryEntries.length,
    totalEntries: actualEntries.length,
  };
}

function cmdVerifyRelease(flags) {
  const repo = repoOf(flags);
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir);
  if (!state) throw new Error(`尚未初始化 state：${stateFile(stateDir)}`);
  const result = verifyReleaseCore(repo, state, stateDir, {
    commit: requireFlag(flags, 'commit'),
    candidate: flags.candidate,
  });
  if (flags.json) {
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
    return;
  }
  console.log('PASS 发布前校验通过（verify-release 只读，未改 state/边界）。');
  console.log(`边界 ${result.boundary.slice(0, 12)} → 候选 ${result.candidate.slice(0, 12)} → 最终 ${result.commit.slice(0, 12)}`);
  console.log(`已审批稿 ${result.approvedEntries} 条，边界原有系统条目 ${result.boundaryEntries} 条，最终数据 ${result.totalEntries} 条；原个人历史条目未变。`);
  if (result.approvedDraftIds.length) console.log(`已审批稿：${result.approvedDraftIds.join('、')}`);
}

async function cmdReleaseRecord(flags) {
  const repo = repoOf(flags);
  const stateDir = stateDirOf(flags);
  const state = loadState(stateDir);
  if (!state) throw new Error(`尚未初始化 state：${stateFile(stateDir)}`);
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

  // 与 verify-release 完全相同的发布前校验；失败不写 state → 边界保持原样。
  const verified = verifyReleaseCore(repo, state, stateDir, {
    commit: requireFlag(flags, 'commit'),
    candidate: flags.candidate,
  });
  const commit = verified.commit;
  const candidate = verified.candidate;
  const fail = (message) => {
    // 失败不写 state → 边界保持原样。
    throw new Error(`${message}（发布边界保持 ${before}）`);
  };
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
    approvedEntries: verified.approvedEntries,
  };
  state.releases.push({
    registeredAt: state.boundary.registeredAt,
    previousBoundary: before,
    commit,
    candidate,
    onlineVersion,
    url: flags['check-url'] ?? null,
    note: flags.note ?? '',
    approvedEntries: verified.approvedEntries,
  });
  saveState(stateDir, state);
  console.log(`发布边界已登记：${before} → ${commit}`);
  console.log(`候选提交：${candidate}（已审；最终提交仅含已审 systemUpdates 数据差异）`);
  console.log(`线上 version.json：${onlineVersion}`);
  console.log(`发布前校验复用通过：已审 ${verified.approvedEntries} 条 + 边界原有 ${verified.boundaryEntries} 条；原历史条目未变。`);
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
  if (command === 'import-copy') return cmdImportCopy(flags);
  if (command === 'preview') return cmdPreview(flags);
  if (command === 'approve') return cmdApprove(flags);
  if (command === 'verify-release') return cmdVerifyRelease(flags);
  if (command === 'release-record') return cmdReleaseRecord(flags);
  throw new Error(`未知命令：${command}\n\n${usage()}`);
}

main().catch((error) => {
  console.error(`FAIL：${error.message}`);
  process.exitCode = 1;
});
