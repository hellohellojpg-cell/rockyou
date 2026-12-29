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

function writeFeatureChange(repo) {
  put(repo, 'src/lib/versionCheck.ts', 'export const probe = 2;\n');
  put(repo, 'src/components/handcraft/HandcraftHome.astro', '<section>handcraft</section>\n');
  put(repo, 'src/styles/amber.css', '.amber-key { border-radius: 999px; }\n');
  put(repo, 'src/components/SiteHeader.astro', '<header class="amber-key">header</header>\n');
  put(repo, 'src/whatever/note.txt', 'unclassified\n');
  put(repo, 'README.md', 'docs\n');
  put(repo, 'package.json', '{"name":"fixture"}\n');
  put(repo, 'scripts/validate-handcraft.mjs', '// fixture validation script\n');
}

async function scenarioDraftEditApprove() {
  say('\n== 场景 1：草稿生成 → 人工改稿 → 指纹校验 → 显式入稿 ==');
  const repo = await initRepo('draft-edit');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  writeFeatureChange(repo);
  const head = await commit(repo, 'feature', '2026-12-30T00:30:00+08:00');
  const stateDir = path.join(TMP, 'state-draft-edit');
  let r = await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);
  check('init 登记基线', r.code === 0, r.all);
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', head]);
  check('draft 一条命令生成成功', r.code === 0, r.all);
  const id = `d-${base.slice(0, 8)}-${head.slice(0, 8)}`;
  const mdFile = path.join(stateDir, 'drafts', `${id}.md`);
  const evidenceFile = path.join(stateDir, 'evidence', `${id}.json`);
  check('生成 Markdown 草稿与证据文件', fs.existsSync(mdFile) && fs.existsSync(evidenceFile));
  const evidence = readJSON(evidenceFile);
  check('日期按北京时间取候选提交', evidence.entries.every((e) => e.date === '2026-12-30'));
  check('按功能归并出 3 条条目', evidence.entries.length === 3, JSON.stringify(evidence.entries.map((e) => e.slug)));
  check('未命中文件只进内部待核', evidence.classification.pending.some((p) => p.files.includes('src/whatever/note.txt')));
  check('README/package/校验脚本被排除', ['README.md', 'package.json', 'scripts/validate-handcraft.mjs'].every((f) => evidence.classification.excluded.some((e) => e.files.includes(f))));
  check(
    '条目只含白名单字段',
    evidence.entries.every((e) => Object.keys(e).sort().join(',') === ['slug', 'date', 'category', 'title', 'summary', 'body'].sort().join(',')),
  );
  check('条目无路径/提交号泄漏', validatePublicEntries(evidence.entries).length === 0, validatePublicEntries(evidence.entries).join('; '));
  const state1 = readJSON(path.join(stateDir, 'state.json'));
  check('入稿资格为可入稿（base=边界）', state1.drafts[id].publishable === true);

  const beforeEdit = fs.readFileSync(mdFile, 'utf8');
  const show1 = await runCli(['show', '--state-dir', stateDir, '--draft', id, '--json']);
  const info1 = JSON.parse(show1.stdout);
  check('初稿指纹与生成记录一致', info1.fingerprint === state1.drafts[id].fingerprint && info1.edited === false);

  const edited = beforeEdit.replace('title: 页面更新更顺畅', 'title: 页面更新，更从容');
  if (edited === beforeEdit) throw new Error('自测夹具找不到期望的 title 行');
  fs.writeFileSync(mdFile, edited, 'utf8');

  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', head]);
  check('重复运行不覆盖人工改稿', fs.readFileSync(mdFile, 'utf8') === edited && r.code === 0, r.all);
  const show2 = await runCli(['show', '--state-dir', stateDir, '--draft', id, '--json']);
  const info2 = JSON.parse(show2.stdout);
  check('人工改稿后指纹变化且被识别', info2.fingerprint !== info1.fingerprint && info2.edited === true);
  const entriesAfterEdit = parseDraftMarkdown(fs.readFileSync(mdFile, 'utf8'));
  check('解析改稿后保留人工标题', entriesAfterEdit.some((e) => e.title === '页面更新，更从容'));

  const beforeApprove = fs.readFileSync(path.join(repo, 'src/config/systemUpdates.json'), 'utf8');
  r = await runCli(['approve', '--state-dir', stateDir, '--draft', id, '--fingerprint', info1.fingerprint, '--confirm', '--repo', repo]);
  check('旧指纹（审核过期）被拒绝', r.code !== 0 && r.all.includes('指纹不匹配'), r.all);
  check('拒绝时不写 systemUpdates.json', fs.readFileSync(path.join(repo, 'src/config/systemUpdates.json'), 'utf8') === beforeApprove);
  r = await runCli(['approve', '--state-dir', stateDir, '--draft', id, '--fingerprint', info2.fingerprint, '--repo', repo]);
  check('无 --confirm 被拒绝', r.code !== 0 && r.all.includes('--confirm'), r.all);
  r = await runCli(['approve', '--state-dir', stateDir, '--draft', id, '--fingerprint', info2.fingerprint, '--confirm', '--repo', repo]);
  check('当前指纹 + 候选代码通过后显式入稿', r.code === 0, r.all);
  const saved = readJSON(path.join(repo, 'src/config/systemUpdates.json'));
  check('本地 systemUpdates.json 收到 3 条且保留人工改稿', saved.entries.length === 3 && saved.entries.some((e) => e.title === '页面更新，更从容'));
  check('入稿条目字段仍是白名单', saved.entries.every((e) => Object.keys(e).length === 6));
  const state2 = readJSON(path.join(stateDir, 'state.json'));
  check('state 标记 entered + 批准指纹', state2.drafts[id].status === 'entered' && state2.drafts[id].approvedFingerprint === info2.fingerprint);
  return { repo, base, head, entriesAfterEdit };
}

async function scenarioNoChange() {
  say('\n== 场景 2：空差异 / 仅内部改动 / 已撤回改动 ==');
  const repo = await initRepo('no-change');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  const stateDir = path.join(TMP, 'state-no-change');
  await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);

  let r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', base]);
  check('空差异不生成空公告', r.code === 0 && r.all.includes('无公开变化'), r.all);
  const idEmpty = `d-${base.slice(0, 8)}-${base.slice(0, 8)}`;
  check('空差异无 Markdown 草稿', !fs.existsSync(path.join(stateDir, 'drafts', `${idEmpty}.md`)) && fs.existsSync(path.join(stateDir, 'evidence', `${idEmpty}.json`)));

  put(repo, 'README.md', 'docs only\n');
  const internal = await commit(repo, 'docs only', '2026-12-29T11:00:00+08:00');
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', internal]);
  check('仅内部改动不生成公告', r.code === 0 && r.all.includes('无公开变化'), r.all);

  put(repo, 'src/components/handcraft/Temp.astro', '<div>temporary</div>\n');
  await commit(repo, 'add then revert (1)', '2026-12-29T12:00:00+08:00');
  fs.rmSync(path.join(repo, 'src/components/handcraft/Temp.astro'));
  const reverted = await commit(repo, 'add then revert (2)', '2026-12-29T13:00:00+08:00');
  r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', internal, '--head', reverted]);
  check('被撤回的中间改动不进公告', r.code === 0 && r.all.includes('无公开变化'), r.all);
  const revertEv = readJSON(path.join(stateDir, 'evidence', `d-${internal.slice(0, 8)}-${reverted.slice(0, 8)}.json`));
  check('撤回后两端树差异为空', revertEv.files.length === 0, JSON.stringify(revertEv.files));
}

async function scenarioStaleReview() {
  say('\n== 场景 3：候选代码变化 → 审核过期 ==');
  const repo = await initRepo('stale-review');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  put(repo, 'src/components/handcraft/HandcraftHome.astro', '<section>handcraft</section>\n');
  const head = await commit(repo, 'candidate', '2026-12-29T14:00:00+08:00');
  const stateDir = path.join(TMP, 'state-stale-review');
  await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);
  const r1 = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', head]);
  check('先得到可入稿草稿', r1.code === 0 && r1.all.includes('可入稿：是'), r1.all);
  const id = `d-${base.slice(0, 8)}-${head.slice(0, 8)}`;
  const show = JSON.parse((await runCli(['show', '--state-dir', stateDir, '--draft', id, '--json'])).stdout);
  const before = fs.readFileSync(path.join(repo, 'src/config/systemUpdates.json'), 'utf8');
  put(repo, 'src/lib/versionCheck.ts', 'export const candidateChangedAgain = true;\n');
  await commit(repo, 'new candidate after review', '2026-12-29T15:00:00+08:00');
  const r2 = await runCli(['approve', '--state-dir', stateDir, '--draft', id, '--fingerprint', show.fingerprint, '--confirm', '--repo', repo]);
  check('候选 HEAD 变化后入稿被拒绝', r2.code !== 0 && (r2.all.includes('不是草稿的候选提交') || r2.all.includes('候选代码校验失败')), r2.all);
  check('审核过期拒绝后 systemUpdates.json 未变', fs.readFileSync(path.join(repo, 'src/config/systemUpdates.json'), 'utf8') === before);
}

async function scenarioReleaseBoundary() {
  say('\n== 场景 4：发布边界（失败保留 / 成功推进 / 候选与最终 SHA） ==');
  const repo = await initRepo('release');
  writeBaseFiles(repo);
  const base = await commit(repo, 'base', BASE_DATE);
  put(repo, 'src/lib/versionCheck.ts', 'export const probe = 3;\n');
  const candidate = await commit(repo, 'candidate code', '2026-12-29T16:00:00+08:00');
  const stateDir = path.join(TMP, 'state-release');
  await runCli(['init', '--state-dir', stateDir, '--base', base, '--repo', repo]);
  const draft = await runCli(['draft', '--state-dir', stateDir, '--repo', repo, '--base', base, '--head', candidate]);
  check('候选范围草稿生成', draft.code === 0, draft.all);
  const id = `d-${base.slice(0, 8)}-${candidate.slice(0, 8)}`;
  const show = JSON.parse((await runCli(['show', '--state-dir', stateDir, '--draft', id, '--json'])).stdout);
  const approved = await runCli(['approve', '--state-dir', stateDir, '--draft', id, '--fingerprint', show.fingerprint, '--confirm', '--repo', repo]);
  check('审批入稿成功（仅写本地数据）', approved.code === 0, approved.all);
  const finalCommit = await commit(repo, 'release: approved update entries', '2026-12-29T16:30:00+08:00');
  check('候选与最终提交不同（区分两个 SHA）', finalCommit !== candidate);

  // 线上 version.json 先返回错误版本：应失败且不移动边界。
  let onlineVersion = 'f'.repeat(40);
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ version: onlineVersion }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}/version.json`;
  try {
    let r = await runCli([
      'release-record', '--state-dir', stateDir, '--repo', repo,
      '--commit', finalCommit, '--candidate', candidate, '--check-url', url,
    ]);
    check('线上版本不符 → 发布边界登记失败', r.code !== 0 && r.all.includes('不一致'), r.all);
    let state = readJSON(path.join(stateDir, 'state.json'));
    check('失败后发布边界保持原样', state.boundary.commit === base && state.releases.length === 0);

    onlineVersion = finalCommit;
    r = await runCli([
      'release-record', '--state-dir', stateDir, '--repo', repo,
      '--commit', finalCommit, '--candidate', candidate, '--check-url', url,
    ]);
    check('线上核对通过 → 登记成功', r.code === 0, r.all);
    state = readJSON(path.join(stateDir, 'state.json'));
    check('边界推进到最终提交并保留候选 SHA', state.boundary.commit === finalCommit && state.boundary.candidate === candidate && state.boundary.onlineVersion === finalCommit);
    check('发布记录已追加（脱敏、无凭据）', state.releases.length === 1 && JSON.stringify(state.releases).includes('candidate'));

    // 失败后重试：这次把候选换成夹带未审差异的提交，应再次拒绝且不改边界。
    const extra = path.join(repo, 'src/unreviewed-leak.txt');
    fs.writeFileSync(extra, 'not reviewed\n');
    const extraCommit = await commit(repo, 'unreviewed', '2026-12-29T17:00:00+08:00');
    r = await runCli([
      'release-record', '--state-dir', stateDir, '--repo', repo,
      '--commit', extraCommit, '--candidate', finalCommit, '--online-version', extraCommit,
    ]);
    check('夹带未审核差异 → 拒绝且边界保持', r.code !== 0 && r.all.includes('未审核差异'), r.all);
    state = readJSON(path.join(stateDir, 'state.json'));
    check('拒绝后边界仍为已上线提交', state.boundary.commit === finalCommit);

    // 默认 base 现在应取新边界；HEAD=extraCommit 的未审核差异 → 会出 pending 而不是空。
    r = await runCli(['draft', '--state-dir', stateDir, '--repo', repo]);
    const afterDefault = readJSON(path.join(stateDir, 'state.json'));
    const newestDraftId = `d-${finalCommit.slice(0, 8)}-${extraCommit.slice(0, 8)}`;
    check(
      '默认基线从已登记边界出发（非当前日期/最近提交猜测）',
      r.code === 0 && afterDefault.drafts[newestDraftId]?.base === finalCommit,
      r.all,
    );
  } finally {
    server.close();
  }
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
  await scenarioDraftEditApprove();
  await scenarioNoChange();
  await scenarioStaleReview();
  await scenarioReleaseBoundary();
  await scenarioAncestryAndNoBoundary();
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
