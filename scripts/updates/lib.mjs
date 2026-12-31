/**
 * ROCKYOU 更新日志草稿机制的共享工具。
 *
 * 设计约束（GX-20261229-01）：
 * - 草稿与证据永远不进入站点源码目录；入稿只写 src/config/systemUpdates.json。
 * - 访客文案只允许 PUBLIC_FIELDS 白名单字段，纯文本、无链接、无 HTML。
 * - 指纹由「起止提交 + 公开字段」计算；任何人工改动都会改变指纹。
 * - 本文件不读取、不保存任何密钥；不执行 push。
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export const TOOL_VERSION = '1.0.0';
export const SYSTEM_CATEGORY = '网站更新';
export const PUBLIC_FIELDS = Object.freeze(['slug', 'date', 'category', 'title', 'summary', 'body']);

export function sha256Hex(value) {
  return createHash('sha256').update(value).digest('hex');
}

export function stableStringify(value) {
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  if (value && typeof value === 'object') {
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + stableStringify(value[key]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}

/** 运行 git 命令；失败抛出带 stderr 的错误。 */
export function git(repo, args, { allowFailure = false } = {}) {
  try {
    return execFileSync('git', ['-C', repo, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    if (allowFailure) return null;
    const stderr = error?.stderr ? String(error.stderr) : '';
    throw new Error(`git ${args.join(' ')} 失败：${stderr.trim() || error.message}`);
  }
}

export function findRepoRoot(start = process.cwd()) {
  const result = git(start, ['rev-parse', '--show-toplevel'], { allowFailure: true });
  if (!result) throw new Error('不在 Git 仓库内；请用 --repo 指定仓库目录。');
  return path.resolve(result.trim());
}

export function resolveCommit(repo, ref) {
  const value = git(repo, ['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`], { allowFailure: true });
  if (!value) throw new Error(`无法解析提交：${ref}`);
  return value.trim();
}

export function isAncestor(repo, base, head) {
  // 0 = ancestor, 1 = not ancestor, other = error
  try {
    execFileSync('git', ['-C', repo, 'merge-base', '--is-ancestor', base, head], { stdio: 'ignore' });
    return true;
  } catch (error) {
    if (error?.status === 1) return false;
    throw new Error(`祖先关系校验失败：${error.message}`);
  }
}

export function commitInfo(repo, commit) {
  const raw = git(repo, ['show', '-s', '--format=%H%x00%T%x00%cI%x00%ct%x00%s', commit]);
  const [sha, tree, committedAt, unix, subject] = raw.replace(/\n$/, '').split('\0');
  return { sha, tree, committedAt, unix: Number(unix), subject, date: beijingDate(committedAt) };
}

export function beijingDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.valueOf())) throw new Error(`无效时间：${iso}`);
  // UTC+8 固定，不依赖运行机时区。
  const shifted = new Date(date.valueOf() + 8 * 3600 * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** 两端实际树差异（不使用提交信息推断改动）。 */
export function diffFiles(repo, base, head) {
  const statusRaw = git(repo, ['diff', '--name-status', '-z', '--no-renames', base, head]);
  const tokens = statusRaw.split('\0');
  const statuses = new Map();
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    const status = tokens[i].trim();
    const file = tokens[i + 1];
    if (status && file) statuses.set(file, status);
  }

  const numstatRaw = git(repo, ['diff', '--numstat', '--no-renames', base, head]);
  const counts = new Map();
  for (const line of numstatRaw.split('\n')) {
    if (!line.trim()) continue;
    const first = line.indexOf('\t');
    const second = line.indexOf('\t', first + 1);
    if (first < 0 || second < 0) continue;
    const added = line.slice(0, first);
    const deleted = line.slice(first + 1, second);
    const file = line.slice(second + 1);
    counts.set(file, {
      added: added === '-' ? null : Number(added),
      deleted: deleted === '-' ? null : Number(deleted),
    });
  }

  return [...statuses.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([file, status]) => ({
      file,
      status,
      ...(counts.get(file) ?? { added: null, deleted: null }),
    }));
}

/** 以文件清单 + 行数统计生成范围摘要；候选代码是否一致最终仍以 tree 为准。 */
export function rangeDigest(files) {
  return sha256Hex(stableStringify(files.map((x) => [x.file, x.status, x.added, x.deleted])));
}

/** 只看某个文件新增行是否包含给定信号（用于跨文件的同一功能归并）。 */
export function patchSignal(repo, base, head, file, regex) {
  const patch = git(repo, ['diff', '-U0', '--no-color', '--no-ext-diff', base, head, '--', file], {
    allowFailure: true,
  });
  if (!patch) return false;
  return patch
    .split('\n')
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .some((line) => regex.test(line));
}

function scanLiteralEnd(text, start) {
  const open = text[start];
  const close = open === '[' ? ']' : open === '{' ? '}' : null;
  if (!close) throw new Error('不是可扫描的 JS 字面量起点');
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (lineComment) {
      if (ch === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (ch === '*' && next === '/') {
        blockComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') {
      lineComment = true;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      blockComment = true;
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  throw new Error('字面量没有闭合');
}

function extractNamedLiteral(text, names, opener) {
  for (const name of names) {
    const re = new RegExp(`(?:export\\s+)?const\\s+${name}\\b[\\s\\S]{0,160}?=\\s*(\\${opener})`);
    const match = re.exec(text);
    if (match) {
      const start = match.index + match[0].lastIndexOf(opener);
      return scanLiteralEnd(text, start);
    }
  }
  return null;
}

/**
 * 从 updates.ts 源码取「原个人条目」快照（用于发布前核对历史条目未删除/未改）。
 * 支持旧版 export const updateEntries = [...] 与当前 personalUpdateEntries = [...]。
 */
export function personalEntriesFromSource(text) {
  const arrayText = extractNamedLiteral(text, ['personalUpdateEntries', 'updateEntries'], '[');
  if (!arrayText) throw new Error('找不到 personalUpdateEntries/updateEntries 数组字面量');
  const noteText = extractNamedLiteral(text, ['updateNote'], '{');
  const context = {};
  if (noteText) context.updateNote = vm.runInNewContext(`(${noteText})`, {}, { timeout: 1000 });
  let value;
  try {
    value = vm.runInNewContext(`(${arrayText})`, context, { timeout: 1000 });
  } catch (error) {
    throw new Error(`无法解析个人更新条目字面量：${error.message}`);
  }
  return JSON.parse(JSON.stringify(value));
}

export function personalEntriesAt(repo, commit) {
  const source = git(repo, ['show', `${commit}:src/config/updates.ts`], { allowFailure: true });
  if (!source) throw new Error(`提交 ${commit} 没有 src/config/updates.ts`);
  return personalEntriesFromSource(source);
}

export function systemUpdatesAt(repo, commit) {
  const raw = git(repo, ['show', `${commit}:src/config/systemUpdates.json`], { allowFailure: true });
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || value.schema !== 1 || !Array.isArray(value.entries)) {
      throw new Error('系统更新数据结构异常');
    }
    return value;
  } catch (error) {
    throw new Error(`提交 ${commit} 的 src/config/systemUpdates.json 无法解析：${error.message}`);
  }
}

export function readJSON(file, fallback = undefined) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw new Error(`读取 JSON 失败：${file}：${error.message}`);
  }
}

export function writeFileAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, value, 'utf8');
  try {
    fs.renameSync(tmp, file);
  } catch (error) {
    fs.rmSync(tmp, { force: true });
    throw error;
  }
}

export function writeJSONAtomic(file, value) {
  writeFileAtomic(file, JSON.stringify(value, null, 2) + '\n');
}

export function nowBeijingISO() {
  const date = new Date(Date.now() + 8 * 3600 * 1000);
  return date.toISOString().replace('Z', '+08:00');
}

export function draftIdFor(base, head) {
  return `d-${base.slice(0, 8)}-${head.slice(0, 8)}`;
}

/** 延后发布草稿 ID：审批基线/候选仍取当前正式边界，另以历史范围作事实参考。 */
export function delayedDraftIdFor(base, head) {
  return `d-delayed-${base.slice(0, 8)}-${head.slice(0, 8)}`;
}

/** 内容指纹：起止提交 + 全部公开字段。人工改一个字都会变化。
 *  延后发布额外绑定历史变更范围；普通草稿不传 rangeBase/rangeHead，指纹格式不变。 */
export function contentFingerprint({ base, head, entries, rangeBase = null, rangeHead = null }) {
  const payload = {
    v: 1,
    base,
    head,
    entries: entries.map((entry) => Object.fromEntries(PUBLIC_FIELDS.map((field) => [field, entry[field]]))),
  };
  if (rangeBase || rangeHead) {
    payload.rangeBase = rangeBase;
    payload.rangeHead = rangeHead;
  }
  return 'sha256:' + sha256Hex(stableStringify(payload));
}

const LEAK_PATTERNS = [
  ['源码路径', /(?:^|\s)\/(?:src|scripts|public|home|etc|tmp|var)\//i],
  ['Windows 绝对路径', /[A-Za-z]:\\[^\s]+/],
  ['文件名/扩展名', /(?:^|[\s（(])(?:[A-Za-z0-9_.-]+\.(?:ts|tsx|js|mjs|cjs|astro|css|json|md|mdx|yml|yaml|png|webp|jpe?g|svg|mp3|wav|zip|woff2?|ttf))(?=$|[\s)）.,;:：，。；])/i],
  ['提交哈希', /(?=[0-9a-f]*[0-9])[0-9a-f]{7,40}/i],
  ['疑似账号或邮箱', /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/],
  ['疑似凭据', /(?:bearer\s|api[_-]?key|password|passwd|secret\s*[:=]|token\s*[:=])/i],
  ['diff 或 HTML 标记', /(?:^|\s)(?:diff --git|@@|\+\+\+|---|<script\/?|<[a-z][^>]*>)/i],
  ['调试标记', /(?:DEBUG|console\.log|TODO\s*[:：])/],
];

export function findLeak(text) {
  for (const [name, pattern] of LEAK_PATTERNS) {
    if (pattern.test(text)) return name;
  }
  return null;
}

/** 校验一个拟入稿条目；返回错误字符串数组（空数组 = 通过）。 */
export function validatePublicEntry(entry, index = 0) {
  const errors = [];
  const where = `条目 ${index + 1}`;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [`${where} 不是对象`];
  const keys = Object.keys(entry);
  for (const key of keys) {
    if (!PUBLIC_FIELDS.includes(key)) errors.push(`${where} 含非白名单字段：${key}`);
  }
  for (const field of PUBLIC_FIELDS) {
    if (!(field in entry)) errors.push(`${where} 缺少字段：${field}`);
  }
  if (typeof entry.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug) || entry.slug.length > 80) {
    errors.push(`${where} slug 不合法：${String(entry.slug)}`);
  }
  if (!isValidDate(entry.date)) errors.push(`${where} date 不是有效的 YYYY-MM-DD：${String(entry.date)}`);
  if (entry.category !== SYSTEM_CATEGORY) errors.push(`${where} category 必须是「${SYSTEM_CATEGORY}」`);
  for (const [field, max] of [
    ['title', 60],
    ['summary', 160],
  ]) {
    if (typeof entry[field] !== 'string' || !entry[field].trim() || entry[field].length > max) {
      errors.push(`${where} ${field} 必须是非空纯文本且不超过 ${max} 字`);
    }
  }
  if (!Array.isArray(entry.body) || entry.body.length < 1 || entry.body.length > 8) {
    errors.push(`${where} body 必须是 1–8 段数组`);
  } else {
    for (let i = 0; i < entry.body.length; i += 1) {
      const paragraph = entry.body[i];
      if (typeof paragraph !== 'string' || !paragraph.trim() || paragraph.length > 400 || /\r|\n/.test(paragraph)) {
        errors.push(`${where} body[${i}] 必须是不含换行的非空纯文本且不超过 400 字`);
      }
    }
  }
  for (const field of ['title', 'summary']) {
    if (typeof entry[field] === 'string') {
      const leak = findLeak(entry[field]);
      if (leak) errors.push(`${where} ${field} 疑似含${leak}`);
    }
  }
  if (Array.isArray(entry.body)) {
    for (const [i, paragraph] of entry.body.entries()) {
      if (typeof paragraph !== 'string') continue;
      const leak = findLeak(paragraph);
      if (leak) errors.push(`${where} body[${i}] 疑似含${leak}`);
    }
  }
  return errors;
}

export function validatePublicEntries(entries) {
  const errors = [];
  if (!Array.isArray(entries)) return ['entries 不是数组'];
  if (entries.length === 0) errors.push('没有公开条目（不得生成空公告）');
  const seenSlugs = new Set();
  for (let i = 0; i < entries.length; i += 1) {
    errors.push(...validatePublicEntry(entries[i], i));
    const slug = entries[i]?.slug;
    if (seenSlugs.has(slug)) errors.push(`slug 重复：${slug}`);
    seenSlugs.add(slug);
  }
  return errors;
}

export function publicOnly(entry) {
  return Object.fromEntries(PUBLIC_FIELDS.map((field) => [field, entry[field]]));
}

export function parseDraftMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const entries = [];
  let current = null;
  let inBody = false;
  let currentStart = 0;

  const finish = () => {
    if (!current) return;
    if (!inBody) current.body = [];
    entries.push(current);
    current = null;
    inBody = false;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^##\s+条目\s*\d+\s*$/.test(line)) {
      finish();
      current = {};
      inBody = false;
      currentStart = i + 1;
      continue;
    }
    if (/^##\s+/.test(line)) {
      finish();
      continue;
    }
    if (!current) continue;

    if (!inBody) {
      if (!line.trim()) continue;
      if (/^body\s*:\s*$/.test(line)) {
        inBody = true;
        current.body = [];
        continue;
      }
      const match = /^(slug|date|category|title|summary)\s*:\s*(.*)$/.exec(line);
      if (!match) {
        throw new Error(`草稿第 ${i + 1} 行无法解析（条目块内只允许 slug/date/category/title/summary/body 字段）：${line}`);
      }
      current[match[1]] = match[2].trim();
    } else {
      if (!line.trim()) continue;
      let paragraph = line.trim();
      if (paragraph.startsWith('- ')) paragraph = paragraph.slice(2).trim();
      current.body.push(paragraph);
    }
  }
  finish();
  return entries.map((entry) => publicOnly(entry));
}

export function renderDraftMarkdown({ id, base, head, date, createdAt, entries, pending, excluded, publishable, publishBlockReason, delayed = false, rangeBase = null, rangeHead = null }) {
  const out = [];
  out.push('# ROCKYOU · 系统更新草稿');
  out.push('');
  out.push(`- 草稿 ID：${id}`);
  out.push('- 状态：待审核（默认不入稿，不会自动发布）');
  out.push(`- 起始提交 base：${base}`);
  out.push(`- 候选提交 head：${head}`);
  if (delayed) {
    out.push('- 发布类型：延后发布（审批基线为当前正式边界，历史变更范围仅作事实参考）');
    out.push(`- 历史变更范围：${rangeBase} → ${rangeHead}`);
  }
  out.push(`- 候选日期：${date}（北京时间）`);
  out.push(`- 生成时间：${createdAt}`);
  out.push(`- 入稿资格：${publishable ? '可入稿（仍需显式审核）' : `不可入稿（${publishBlockReason ?? '无资格'}）`}`);
  out.push('');
  out.push('> 这份文件是待审中文稿，不是线上内容。审核人可以直接修改下面「条目」的字段：slug、date、category、title、summary 各占一行，body 从 `body:` 的下一行开始、一行写一段。不要添加白名单以外的字段，不要写 HTML 或链接。改完保存后，用 `updates:show` 取新的稿件指纹，再预览、确认并显式入稿。内部待核栏与已排除栏不会入稿。');
  out.push('');
  if (entries.length === 0) {
    out.push('> 这份「待核工作稿」目前没有自动生成的公开条目，不会成为任何公告。');
    out.push('> 如需公开待核中的某一项，请人工补写一个条目块。格式（属性行不带头部标记，按实际核实的内容填写，不要照抄虚构效果）：');
    out.push('>');
    out.push('>     ## 条目 1');
    out.push('>');
    out.push('>     slug: replace-with-a-unique-slug');
    out.push('>     date: ' + date);
    out.push('>     category: 网站更新');
    out.push('>     title: 这里写经核实的标题');
    out.push('>     summary: 这里写一句经核实的摘要');
    out.push('>     body:');
    out.push('>     - 这里写经核实的正文第一段');
    out.push('>');
    out.push('> 补写时把 `## 条目 1` 放到行首（不要带引用符号）。确认 slug 不与现有条目冲突后，再运行 `show` → `preview` → `approve`。');
    out.push('');
  }
  entries.forEach((entry, index) => {
    out.push(`## 条目 ${index + 1}`);
    out.push('');
    out.push(`slug: ${entry.slug}`);
    out.push(`date: ${entry.date}`);
    out.push(`category: ${entry.category}`);
    out.push(`title: ${entry.title}`);
    out.push(`summary: ${entry.summary}`);
    out.push('body:');
    for (const paragraph of entry.body) out.push(`- ${paragraph}`);
    out.push('');
  });
  out.push('## 内部待核（不会入稿）');
  out.push('');
  if (!pending?.length) out.push('（无）');
  for (const item of pending ?? []) {
    out.push(`- ${item.reason}：${item.files.join('、')}`);
  }
  out.push('');
  out.push('## 已排除（不会入稿）');
  out.push('');
  if (!excluded?.length) out.push('（无）');
  for (const item of excluded ?? []) {
    out.push(`- ${item.reason}：${item.files.join('、')}`);
  }
  out.push('');
  return out.join('\n');
}

export function listPersonalSlugs(repo) {
  const file = path.join(repo, 'src/config/updates.ts');
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8');
  return [...text.matchAll(/\bslug\s*:\s*'([a-z0-9-]+)'/g)].map((m) => m[1]);
}

export function listSystemEntries(repo) {
  const file = path.join(repo, 'src/config/systemUpdates.json');
  if (!fs.existsSync(file)) return [];
  const value = readJSON(file);
  return Array.isArray(value?.entries) ? value.entries : [];
}

export function normalizeDraftRecord(record) {
  return {
    id: record.id,
    status: record.status,
    base: record.base,
    head: record.head,
    baseTree: record.baseTree,
    headTree: record.headTree,
    rangeDigest: record.rangeDigest,
    date: record.date,
    createdAt: record.createdAt,
    fingerprint: record.fingerprint,
    publishable: record.publishable,
  };
}
