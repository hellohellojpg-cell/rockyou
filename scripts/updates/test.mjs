#!/usr/bin/env node
/**
 * 更新日志草稿机制自测（只使用临时 Git 仓库与测试夹具，不触碰正式站点数据）。
 *   npm run updates:test
 * 覆盖：范围/祖先校验、空差异、仅内部改动、已撤回、人工改稿、指纹过期、
 *       审核过期、发布失败重试、候选/最终 SHA 区分、发布边界不因失败移动。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  contentFingerprint,
  parseDraftMarkdown,
  validatePublicEntries,
  readJSON,
} from './lib.mjs';
import { classifyFiles } from './rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.join(HERE, 'cli.mjs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'rockyou-updates-test-'));
let passCount = 0;
let failCount = 0;
const lines = [];

function say(text) {
  lines.push(text);
  console.log(text);
}
function check(name, condition, detail = '') {
  if (condition) {
    passCount += 1;
    say(`PASS  ${name}`);
  } else {
    failCount += 1;
    say(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function runGit(repo, args, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('git', ['-C', repo, ...args], {
      env: { ...process.env, ...extraEnv },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`git ${args.join(' ')} (${code}) ${stderr || stdout}`));
    });
  });
}

function runCli(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('close', (code) => resolve({ code, stdout, stderr, all: stdout + stderr }));
  });
}

function put(repo, rel, text) {
  const file = path.join(repo, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
}

async function initRepo(name) {
  const repo = path.join(TMP, name);
  fs.mkdirSync(repo, { recursive: true });
  await runGit(repo, ['init', '-b', 'main']);
  await runGit(repo, ['config', 'user.name', 'ROCKYOU Test']);
  await runGit(repo, ['config', 'user.email', 'test@example.invalid']);
  await runGit(repo, ['config', 'core.autocrlf', 'false']);
  return repo;
}

async function commit(repo, message, isoDate) {
  await runGit(repo, ['add', '-A']);
  await runGit(repo, ['commit', '-m', message], {
    GIT_AUTHOR_DATE: isoDate,
    GIT_COMMITTER_DATE: isoDate,
  });
  return (await runGit(repo, ['rev-parse', 'HEAD'])).trim();
}

const BASE_DATE = '2026-12-29T10:00:00+08:00';

function writeBaseFiles(repo) {
  put(
    repo,
    'src/config/updates.ts',
    [
      "export const updateEntries = [",
      "  { slug: 'personal-entry', date: '2026-12-27', title: '个人条目', category: '站点', summary: '个人摘要', body: ['个人正文'] },",
      "];",
      '',
    ].join('\n'),
  );
  put(repo, 'src/config/systemUpdates.json', JSON.stringify({ schema: 1, entries: [] }, null, 2) + '\n');
  put(repo, 'src/lib/versionCheck.ts', 'export const probe = 1;\n');
  put(repo, 'src/components/SiteHeader.astro', '<header>header</header>\n');
}

function writeChange(repo) {
  put(repo, 'src/lib/versionCheck.ts', 'export const probe = 2;\n');
  put(repo, 'src/lib/bgm.ts', 'export function bgmProbe() { return 1; }\n');
  put(repo, 'src/whatever/note.txt', 'unclassified\n');
  put(repo, 'README.md', 'docs\n');
  put(repo, 'package.json', '{"name":"fixture"}\n');
  put(repo, 'scripts/validate-handcraft.mjs', '// fixture validation script\n');
}

function writeManualCopy(name, override = {}) {
  const file = path.join(TMP, `${name}.json`);
  const entries = [
    {
      slug: 'bgm-manual-20261230',
      date: '2026-12-30',
      category: '网站更新',
      title: '背景音乐相关调整',
      summary: '网站的背景音乐相关逻辑有调整，具体表现以页面实际显示为准。',
      body: ['本次更新涉及背景音乐相关逻辑。'],
      ...override,
    },
  ];
  fs.writeFileSync(file, JSON.stringify(entries, null, 2) + '\n', 'utf8');
  return file;
}

function showJson(stateDir, id, repo) {
  return runCli(['show', '--state-dir', stateDir, '--draft', id, '--json', '--repo', repo]).then((r) => {
    if (r.code !== 0) throw new Error(`show 失败：${r.all}`);
    return JSON.parse(r.stdout);
  });
}

async function scenarioDraftManualFlow() {
  say('\n== 场景 1：净变化待核 → 空稿不可发布 → 人工稿导入 → 审批 → 改稿使原批准失效 ==');
  const repo = await initRepo('draft-manual');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  writeChange(repo);
  const head = await commit(repo, 'changes', '2026-12-30T00:30:00+08:00');
  const stateDir = path.join(TMP, 'state-draft-manual');
  let r = await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);
  check('init 登记基线', r.code === 0, r.all);
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', head]);
  check('draft 只提取净变化并成功', r.code === 0, r.all);
  check('draft 不再自动生成访客文案', r.all.includes('pending-review') && r.all.includes('程序未生成任何访客文案'), r.all);
  const id = `d-${base.slice(0, 8)}-${head.slice(0, 8)}`;
  const mdFile = path.join(stateDir, 'drafts', `${id}.md`);
  const evidenceFile = path.join(stateDir, 'evidence', `${id}.json`);
  const evidence = readJSON(evidenceFile);
  check('生成待核 Markdown 与证据文件', fs.existsSync(mdFile) && fs.existsSync(evidenceFile));
  check('证据 entries 为空、待核含三个未排除文件', evidence.entries.length === 0 && evidence.classification.pending[0].files.includes('src/lib/bgm.ts') && evidence.classification.pending[0].files.includes('src/lib/versionCheck.ts') && evidence.classification.pending[0].files.includes('src/whatever/note.txt'));
  check('README/package/校验脚本被排除', ['README.md', 'package.json', 'scripts/validate-handcraft.mjs'].every((f) => evidence.classification.excluded.some((e) => e.files.includes(f))));
  check('待核 Markdown 没有任何正式条目块', parseDraftMarkdown(fs.readFileSync(mdFile, 'utf8')).length === 0);
  check('没有任何自动上线模板文案残留', !/(手作栏目上线|全站琥珀按钮|欢迎页入口焕新|页面更新更顺畅)/.test(fs.readFileSync(mdFile, 'utf8') + JSON.stringify(evidence)));
  const st1 = readJSON(path.join(stateDir, 'state.json')).drafts[id];
  check('state 为 pending-review 且 copyOrigin 为空', st1.status === 'pending-review' && st1.copyOrigin === null);

  const info0 = await showJson(stateDir, id, repo);
  check('空稿 show 显示 0 条且无人工稿', info0.entries.length === 0 && info0.copyOrigin === null && info0.edited === false);
  r = await runCli(['preview', '--state-dir', stateDir, '--repo', repo, '--draft', id]);
  check('空稿 preview 被拒绝', r.code !== 0 && (r.all.includes('没有公开条目') || r.all.includes('公开条目校验失败')), r.all);
  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', id, '--fingerprint', info0.fingerprint, '--confirm']);
  check('空稿 approve 被拒绝（未导入人工稿）', r.code !== 0 && r.all.includes('没有导入人工稿'), r.all);

  const empty = path.join(TMP, 'empty-copy.json');
  fs.writeFileSync(empty, '[]\n', 'utf8');
  r = await runCli(['import-copy', '--state-dir', stateDir, '--draft', id, '--file', empty]);
  check('导入空稿被拒绝：空稿不可发布', r.code !== 0 && r.all.includes('空稿不可发布'), r.all);

  const copyFile = writeManualCopy('manual-copy-1');
  r = await runCli(['import-copy', '--state-dir', stateDir, '--draft', id, '--file', copyFile]);
  check('未知功能（bgm）人工稿可导入', r.code === 0, r.all);
  const info1 = await showJson(stateDir, id, repo);
  check('人工稿绑定 1 条、copyOrigin=manual、指纹生成', info1.entries.length === 1 && info1.copyOrigin === 'manual' && /^sha256:[0-9a-f]{64}$/.test(info1.fingerprint));
  check('人工稿通过白名单校验', info1.errors.length === 0, info1.errors.join('; '));
  const mdAfterImport = fs.readFileSync(mdFile, 'utf8');
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', head]);
  check('重复 draft 不覆盖已导入人工稿', r.code === 0 && fs.readFileSync(mdFile, 'utf8') === mdAfterImport && r.all.includes('草稿已存在'), r.all);

  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', id, '--fingerprint', info0.fingerprint, '--confirm']);
  check('导入后旧空稿指纹被拒绝', r.code !== 0 && r.all.includes('指纹不匹配'), r.all);
  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', id, '--fingerprint', info1.fingerprint, '--confirm']);
  check('人工稿当前指纹 + --confirm 后入稿成功', r.code === 0, r.all);
  const saved = readJSON(path.join(repo, 'src/config/systemUpdates.json'));
  check('systemUpdates 收到人工稿条目且白名单字段齐全', saved.entries.length === 1 && saved.entries[0].title === '背景音乐相关调整' && Object.keys(saved.entries[0]).length === 6);
  const st2 = readJSON(path.join(stateDir, 'state.json')).drafts[id];
  check('state 记录审批快照和原指纹', st2.status === 'entered' && st2.approvedFingerprint === info1.fingerprint && st2.approvedEntries.length === 1);

  const finalCommit = await commit(repo, 'release: approved manual entry', '2026-12-30T01:00:00+08:00');
  r = await runCli(['verify-release', '--state-dir', stateDir, '--repo', repo, '--candidate', head, '--commit', finalCommit]);
  check('审批后的内容是最终提交的数据时 verify-release 通过', r.code === 0, r.all);

  fs.writeFileSync(mdFile, mdAfterImport.replace('title: 背景音乐相关调整', 'title: 背景音乐相关调整二'), 'utf8');
  r = await runCli(['verify-release', '--state-dir', stateDir, '--repo', repo, '--candidate', head, '--commit', finalCommit]);
  check('批准后改文案 → 原批准失效（verify-release 拒绝）', r.code !== 0 && r.all.includes('Markdown 在审批后被改动'), r.all);
  fs.writeFileSync(mdFile, mdAfterImport, 'utf8');
  r = await runCli(['verify-release', '--state-dir', stateDir, '--repo', repo, '--candidate', head, '--commit', finalCommit]);
  check('改回原文后 verify-release 再次通过', r.code === 0, r.all);
}

function scenarioClassificationDirect() {
  say('\n== 场景 1b：分类器不再按路径/套模板（下架、删除、改标题、样式、首发、未知） ==');
  const samples = [
    ['删除手作核心文件', { file: 'src/config/handcraft.ts', status: 'D', added: null, deleted: null }],
    ['删除 welcome 测试组件', { file: 'src/components/welcome/Test.astro', status: 'D', added: null, deleted: null }],
    ['仅改 handcraft 标题', { file: 'src/config/handcraft.ts', status: 'M', added: 1, deleted: 1 }],
    ['仅改 handcraft 样式', { file: 'src/styles/handcraft.css', status: 'M', added: 1, deleted: 1 }],
    ['手作真实首发一组', { file: 'src/components/handcraft/HandcraftHome.astro', status: 'A', added: 10, deleted: 0 }],
    ['未知功能 bgm 单文件', { file: 'src/lib/bgm.ts', status: 'A', added: 5, deleted: 0 }],
  ];
  for (const [name, file] of samples) {
    const result = classifyFiles([file], () => false);
    check(`${name} → 只进待核、无任何自动条目`, result.groups.length === 0 && result.pending.length === 1 && result.pending[0].files.includes(file.file), JSON.stringify(result));
  }
}

async function scenarioNoChange() {
  say('\n== 场景 2：空差异 / 仅内部改动 / 已撤回改动 ==');
  const repo = await initRepo('no-change');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  const stateDir = path.join(TMP, 'state-no-change');
  await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);

  let r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', base]);
  check('空差异不出任何公告', r.code === 0 && r.all.includes('无可核对的净变化'), r.all);
  const idEmpty = `d-${base.slice(0, 8)}-${base.slice(0, 8)}`;
  check('空差异无 Markdown 草稿', !fs.existsSync(path.join(stateDir, 'drafts', `${idEmpty}.md`)) && fs.existsSync(path.join(stateDir, 'evidence', `${idEmpty}.json`)));

  put(repo, 'README.md', 'docs only\n');
  const internal = await commit(repo, 'docs only', '2026-12-29T11:00:00+08:00');
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', internal]);
  check('仅内部改动不出公告', r.code === 0 && r.all.includes('无可核对的净变化'), r.all);

  put(repo, 'src/components/handcraft/Temp.astro', '<div>temporary</div>\n');
  await commit(repo, 'add then revert (1)', '2026-12-29T12:00:00+08:00');
  fs.rmSync(path.join(repo, 'src/components/handcraft/Temp.astro'));
  const reverted = await commit(repo, 'add then revert (2)', '2026-12-29T13:00:00+08:00');
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', internal, '--head', reverted]);
  check('被撤回的中间改动不进净变化', r.code === 0 && r.all.includes('无可核对的净变化'), r.all);
  const revertEv = readJSON(path.join(stateDir, 'evidence', `d-${internal.slice(0, 8)}-${reverted.slice(0, 8)}.json`));
  check('撤回后两端树差异为空', revertEv.files.length === 0, JSON.stringify(revertEv.files));
}

async function scenarioStaleReview() {
  say('\n== 场景 3：候选代码变化 → 人工稿审核过期 ==');
  const repo = await initRepo('stale-review');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  put(repo, 'src/lib/bgm.ts', 'export const bgm = 1;\n');
  const head = await commit(repo, 'candidate', '2026-12-29T14:00:00+08:00');
  const stateDir = path.join(TMP, 'state-stale-review');
  await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);
  let r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', head]);
  check('先得到待核工作稿', r.code === 0 && r.all.includes('pending-review'), r.all);
  const id = `d-${base.slice(0, 8)}-${head.slice(0, 8)}`;
  const copy = writeManualCopy('stale-copy');
  r = await runCli(['import-copy', '--state-dir', stateDir, '--draft', id, '--file', copy]);
  check('人工稿导入成功', r.code === 0, r.all);
  const show = await showJson(stateDir, id, repo);
  const before = fs.readFileSync(path.join(repo, 'src/config/systemUpdates.json'), 'utf8');
  put(repo, 'src/lib/versionCheck.ts', 'export const candidateChangedAgain = true;\n');
  await commit(repo, 'new candidate after review', '2026-12-29T15:00:00+08:00');
  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', id, '--fingerprint', show.fingerprint, '--confirm']);
  check('候选 HEAD 变化后 approve 被拒绝', r.code !== 0 && (r.all.includes('不是草稿的候选提交') || r.all.includes('候选代码校验失败')), r.all);
  check('审核过期拒绝后 systemUpdates.json 未变', fs.readFileSync(path.join(repo, 'src/config/systemUpdates.json'), 'utf8') === before);
}

async function setupApprovedRelease(name) {
  const repo = await initRepo(name);
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  writeChange(repo);
  const candidate = await commit(repo, 'candidate', '2026-12-30T00:30:00+08:00');
  const stateDir = path.join(TMP, `state-${name}`);
  await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);
  let r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', candidate]);
  if (r.code !== 0) throw new Error(r.all);
  const id = `d-${base.slice(0, 8)}-${candidate.slice(0, 8)}`;
  const copy = writeManualCopy(`${name}-copy`);
  r = await runCli(['import-copy', '--state-dir', stateDir, '--draft', id, '--file', copy]);
  if (r.code !== 0) throw new Error(r.all);
  const show = await showJson(stateDir, id, repo);
  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', id, '--fingerprint', show.fingerprint, '--confirm']);
  if (r.code !== 0) throw new Error(r.all);
  const final = await commit(repo, 'release: approved manual entry', '2026-12-30T01:00:00+08:00');
  return { repo, stateDir, base, candidate, final, id, fingerprint: show.fingerprint };
}

async function scenarioReviewConsistency() {
  say('\n== 场景 4：审核一致性与发布边界（未审批 / 改文 / 删历史 / 夹带 / 无公告路径） ==');
  const f = await setupApprovedRelease('review-consistency');
  let r = await runCli(['verify-release', '--state-dir', f.stateDir, '--repo', f.repo, '--candidate', f.candidate, '--commit', f.final]);
  check('已审指纹/最终数据/历史条目一致 → verify-release PASS', r.code === 0 && r.all.includes('PASS'), r.all);

  // 无公告正常发布路径：新 state，无 entered 草稿，commit 只含普通代码改动。
  const sNoAnn = path.join(TMP, 'state-no-announce');
  await runCli(['init', '--state-dir', sNoAnn, '--base', f.base, '--repo', f.repo]);
  r = await runCli(['verify-release', '--state-dir', sNoAnn, '--repo', f.repo, '--commit', f.candidate]);
  check('无公告正常发布路径：verify-release 可 PASS', r.code === 0, r.all);
  r = await runCli(['release-record', '--state-dir', sNoAnn, '--repo', f.repo, '--commit', f.candidate, '--online-version', f.candidate]);
  check('无公告正常发布路径：release-record 可推进边界', r.code === 0 && readJSON(path.join(sNoAnn, 'state.json')).boundary.commit === f.candidate, r.all);

  // 未审批直接在最终数据加一条格式合法条目（新 state 无 entered）。
  const sUnapproved = path.join(TMP, 'state-unapproved');
  await runCli(['init', '--state-dir', sUnapproved, '--base', f.base, '--repo', f.repo]);
  r = await runCli(['verify-release', '--state-dir', sUnapproved, '--repo', f.repo, '--candidate', f.candidate, '--commit', f.final]);
  check('未审批直接添加合法格式条目 → 拒绝', r.code !== 0 && r.all.includes('不一致'), r.all);

  // 审批后改一句。
  const sysFile = path.join(f.repo, 'src/config/systemUpdates.json');
  const sys = readJSON(sysFile);
  sys.entries[0].summary = sys.entries[0].summary + '（改）';
  fs.writeFileSync(sysFile, JSON.stringify(sys, null, 2) + '\n', 'utf8');
  const tampered = await commit(f.repo, 'tamper summary', '2026-12-30T01:10:00+08:00');
  r = await runCli(['verify-release', '--state-dir', f.stateDir, '--repo', f.repo, '--candidate', f.candidate, '--commit', tampered]);
  check('审批后改一句 → verify-release 拒绝', r.code !== 0 && r.all.includes('不一致'), r.all);
  await runGit(f.repo, ['reset', '--hard', f.final]);

  // 删历史（删掉原个人历史条目）。
  put(f.repo, 'src/config/updates.ts', 'export const updateEntries = [];\n');
  const deleted = await commit(f.repo, 'delete history', '2026-12-30T01:20:00+08:00');
  r = await runCli(['verify-release', '--state-dir', f.stateDir, '--repo', f.repo, '--candidate', f.candidate, '--commit', deleted]);
  check('删历史条目 → verify-release 拒绝', r.code !== 0 && r.all.includes('原个人历史条目'), r.all);
  await runGit(f.repo, ['reset', '--hard', f.final]);

  // 候选夹带未审核差异。
  put(f.repo, 'src/unreviewed-change.txt', 'not reviewed\n');
  const extra = await commit(f.repo, 'unreviewed extra', '2026-12-30T01:30:00+08:00');
  r = await runCli(['verify-release', '--state-dir', f.stateDir, '--repo', f.repo, '--candidate', f.candidate, '--commit', extra]);
  check('候选夹带未审核差异 → verify-release 拒绝', r.code !== 0 && r.all.includes('未经审核的差异'), r.all);
  await runGit(f.repo, ['reset', '--hard', f.final]);

  let state = readJSON(path.join(f.stateDir, 'state.json'));
  check('连续拒绝后发布边界仍为 base', state.boundary.commit === f.base && state.releases.length === 0);

  // 线上版本不符 → 失败且边界不动；正确 → 推进。
  let onlineVersion = 'f'.repeat(40);
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ version: onlineVersion }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/version.json`;
  try {
    r = await runCli(['release-record', '--state-dir', f.stateDir, '--repo', f.repo, '--commit', f.final, '--candidate', f.candidate, '--check-url', url]);
    check('线上版本不符 → 发布边界登记失败', r.code !== 0 && r.all.includes('不一致'), r.all);
    state = readJSON(path.join(f.stateDir, 'state.json'));
    check('失败后发布边界保持原样', state.boundary.commit === f.base && state.releases.length === 0);

    onlineVersion = f.final;
    r = await runCli(['release-record', '--state-dir', f.stateDir, '--repo', f.repo, '--commit', f.final, '--candidate', f.candidate, '--check-url', url]);
    check('线上核对通过 → 发布边界登记成功', r.code === 0, r.all);
    state = readJSON(path.join(f.stateDir, 'state.json'));
    check('边界推进到最终提交并保留候选 SHA', state.boundary.commit === f.final && state.boundary.candidate === f.candidate && state.boundary.onlineVersion === f.final);
    check('发布记录已追加（脱敏）', state.releases.length === 1 && JSON.stringify(state.releases).includes('candidate'));
  } finally {
    server.close();
  }
}

async function scenarioDelayedRelease() {
  say('\n== 场景 6：延后发布（历史范围与当前审批基线分开；指纹/重复 slug/过期边界/改文拒绝） ==');
  const repo = await initRepo('delayed-release');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  put(repo, 'src/lib/versionCheck.ts', 'export const probe = 2;\n');
  const historyHead = await commit(repo, 'batch 1', '2026-12-30T00:30:00+08:00');
  put(repo, 'src/lib/bgm.ts', 'export const bgm = 1;\n');
  const boundary = await commit(repo, 'batch 2 published without announcement', '2026-12-31T00:30:00+08:00');
  const stateDir = path.join(TMP, 'state-delayed-release');
  await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);

  // 旧预览：历史范围 base..historyHead，边界推进后旧指纹失效。
  let r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', historyHead]);
  check('旧范围草稿可生成供事实参考', r.code === 0, r.all);
  const oldId = `d-${base.slice(0, 8)}-${historyHead.slice(0, 8)}`;
  const oldCopy = writeManualCopy('delayed-old-copy');
  r = await runCli(['import-copy', '--state-dir', stateDir, '--draft', oldId, '--file', oldCopy]);
  check('旧人工稿可导入', r.code === 0, r.all);
  const oldShow = await showJson(stateDir, oldId, repo);
  r = await runCli(['release-record', '--state-dir', stateDir, '--repo', repo, '--commit', boundary, '--candidate', boundary, '--online-version', boundary]);
  check('代码已先上线并推进正式边界', r.code === 0 && readJSON(path.join(stateDir, 'state.json')).boundary.commit === boundary, r.all);
  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', oldId, '--fingerprint', oldShow.fingerprint, '--confirm']);
  check('旧草稿在边界推进后不可入稿', r.code !== 0 && r.all.includes('发布边界已变化'), r.all);

  // 延后发布草稿：审批基线/候选=当前正式边界，历史变更范围只作事实参考。
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--delayed', '--range-base', base, '--range-head', boundary]);
  check('延后发布草稿生成成功', r.code === 0, r.all);
  const id = `d-delayed-${boundary.slice(0, 8)}-${boundary.slice(0, 8)}`;
  const rec = readJSON(path.join(stateDir, 'state.json')).drafts[id];
  const ev = readJSON(path.join(stateDir, rec.evidence));
  check('审批基线/候选绑定当前正式边界，历史范围单独记录', rec.base === boundary && rec.head === boundary && rec.rangeBase === base && rec.rangeHead === boundary && rec.publishable === true, JSON.stringify(rec));
  check('证据绑定历史范围且审批范围为空', ev.delayed === true && ev.sourceRange.base === base && ev.sourceRange.head === boundary && ev.files.length === 0 && ev.classification.pending.length === 1, JSON.stringify(ev.classification));
  check('旧指纹失效（新草稿绑定正式边界、候选与历史范围）', rec.fingerprint !== oldShow.fingerprint);

  const dupCopy = writeManualCopy('delayed-dup-slug', { slug: 'personal-entry' });
  r = await runCli(['import-copy', '--state-dir', stateDir, '--draft', id, '--file', dupCopy]);
  check('重复 slug 人工稿可导入待审', r.code === 0, r.all);
  const dupShow = await showJson(stateDir, id, repo);
  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', id, '--fingerprint', dupShow.fingerprint, '--confirm']);
  check('重复 slug 被拒绝（与个人条目冲突）', r.code !== 0 && r.all.includes('slug 全局冲突'), r.all);

  const copy = writeManualCopy('delayed-final-copy');
  r = await runCli(['import-copy', '--state-dir', stateDir, '--draft', id, '--file', copy]);
  check('定稿人工稿导入成功', r.code === 0, r.all);
  const show = await showJson(stateDir, id, repo);
  check('show 显示延后发布标记与可入稿', show.delayed === true && show.canApprove === true && show.rangeBase === base && show.rangeHead === boundary, JSON.stringify(show));
  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', id, '--fingerprint', oldShow.fingerprint, '--confirm']);
  check('旧文案指纹被拒绝', r.code !== 0 && r.all.includes('指纹不匹配'), r.all);
  r = await runCli(['approve', '--state-dir', stateDir, '--repo', repo, '--draft', id, '--fingerprint', show.fingerprint, '--confirm']);
  check('当前正式边界 + 候选 + 新指纹入稿成功', r.code === 0, r.all);
  const final = await commit(repo, 'release: delayed announcement', '2026-12-31T01:00:00+08:00');
  r = await runCli(['verify-release', '--state-dir', stateDir, '--repo', repo, '--candidate', boundary, '--commit', final]);
  check('延后发布 verify-release PASS（候选=正式边界，最终仅多公告数据）', r.code === 0 && r.all.includes('PASS'), r.all);
  const diff = (await runGit(repo, ['diff', '--name-only', boundary, final])).trim();
  check('候选→最终仅 systemUpdates.json 差异', diff === 'src/config/systemUpdates.json', diff);

  const mdFile = path.join(stateDir, rec.markdown);
  const mdBefore = fs.readFileSync(mdFile, 'utf8');
  fs.writeFileSync(mdFile, mdBefore.replace('title: 背景音乐相关调整', 'title: 背景音乐相关调整（改）'), 'utf8');
  r = await runCli(['verify-release', '--state-dir', stateDir, '--repo', repo, '--candidate', boundary, '--commit', final]);
  check('审批后改文案 → verify-release 拒绝', r.code !== 0 && r.all.includes('Markdown 在审批后被改动'), r.all);
  fs.writeFileSync(mdFile, mdBefore, 'utf8');

  // 边界再次推进后，同一延后发布草稿不得再入稿。
  const staleState = path.join(TMP, 'state-delayed-stale');
  await runCli(['init', '--state-dir', staleState, '--base', final, '--repo', repo]);
  const approvedRec = readJSON(path.join(stateDir, 'state.json')).drafts[id];
  const staleRec = { ...approvedRec, status: 'draft' };
  delete staleRec.approvedAt;
  delete staleRec.approvedFingerprint;
  delete staleRec.approvedSlugs;
  delete staleRec.approvedEntries;
  const statePath = path.join(staleState, 'state.json');
  const staleStateJson = readJSON(statePath);
  staleStateJson.drafts[id] = staleRec;
  fs.writeFileSync(statePath, JSON.stringify(staleStateJson, null, 2) + '\n', 'utf8');
  fs.mkdirSync(path.dirname(path.join(staleState, rec.markdown)), { recursive: true });
  fs.mkdirSync(path.dirname(path.join(staleState, rec.evidence)), { recursive: true });
  fs.copyFileSync(path.join(stateDir, rec.markdown), path.join(staleState, rec.markdown));
  fs.copyFileSync(path.join(stateDir, rec.evidence), path.join(staleState, rec.evidence));
  r = await runCli(['approve', '--state-dir', staleState, '--repo', repo, '--draft', id, '--fingerprint', show.fingerprint, '--confirm']);
  check('过期边界下的延后发布草稿被拒绝', r.code !== 0 && r.all.includes('发布边界已变化'), r.all);
}

async function scenarioAncestryAndNoBoundary() {
  say('\n== 场景 5：祖先关系与基线不明 ==');
  const repo = await initRepo('ancestry');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  const stateDir = path.join(TMP, 'state-ancestry');
  let r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--head', base, '--base', base]);
  check('无已登记边界时只生成证据（显式 base 仍可历史分析）', r.code === 0, r.all);
  await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);
  const savedBoundary = readJSON(path.join(stateDir, 'state.json')).boundary.commit;

  await runGit(repo, ['checkout', '-b', 'other']);
  put(repo, 'src/lib/versionCheck.ts', 'export const probe = 9;\n');
  const other = await commit(repo, 'other branch', '2026-12-29T18:00:00+08:00');
  await runGit(repo, ['checkout', 'main']);
  put(repo, 'README.md', 'main-only commit\n');
  const mainExtra = await commit(repo, 'main only', '2026-12-29T18:30:00+08:00');
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', mainExtra, '--head', other]);
  check('非祖先提交范围被拒绝', r.code !== 0 && r.all.includes('不是 head'), r.all);

  const freshState = path.join(TMP, 'state-no-boundary');
  r = await runCli(['draft', '--state-dir', freshState, '--repo', repo, '--head', base]);
  check('基线不明时报错并要求指定 --base（不猜测）', r.code !== 0 && (r.all.includes('基线不明') || r.all.includes('没有登记')), r.all);
  check('基线不明失败后未乱写边界', !fs.existsSync(path.join(freshState, 'state.json')) || readJSON(path.join(freshState, 'state.json')).boundary === null);
  check('原边界未被后续失败改变', readJSON(path.join(stateDir, 'state.json')).boundary.commit === savedBoundary);
}

try {
  say(`临时目录：${TMP}`);
  await scenarioDraftManualFlow();
  scenarioClassificationDirect();
  await scenarioNoChange();
  await scenarioStaleReview();
  await scenarioReviewConsistency();
  await scenarioAncestryAndNoBoundary();
  await scenarioDelayedRelease();
} catch (error) {
  failCount += 1;
  say(`FAIL  自测中断：${error.stack || error}`);
}

say(`\n合计：PASS ${passCount} / FAIL ${failCount}`);
fs.writeFileSync(path.join(TMP, 'result.txt'), lines.join('\n') + '\n', 'utf8');
console.log(`结果文件：${path.join(TMP, 'result.txt')}`);
if (!process.env.ROCKYOU_KEEP_TEST_TMP) {
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('已清理自测临时目录（设置 ROCKYOU_KEEP_TEST_TMP=1 可保留）。');
}
if (failCount > 0) process.exitCode = 1;
