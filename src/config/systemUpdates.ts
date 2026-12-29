/**
 * 系统更新条目（由 scripts/updates/cli.mjs approve 显式入稿）。
 *
 * 普通生产构建只读取本文件旁边的 systemUpdates.json；未审核草稿永远留在
 * 任务目录的 private/ 里，本模块不会主动扫描它们。只有本地隔离预览命令
 * 设置 ROCKYOU_UPDATE_PREVIEW=1 时，才额外读取传入的预览条目文件。
 *
 * 入稿字段白名单：slug / date / category / title / summary / body。
 * 纯文本渲染由现有更新详情页的 JSX 转义保证，不收 note、link、legacy 等
 * 会带来特殊排版或站内链接的字段。个人条目仍由 updates.ts 原样保存。
 */
import { readFileSync } from 'node:fs';
import raw from './systemUpdates.json';
import type { UpdateEntry } from './updates';

export const SYSTEM_UPDATE_CATEGORY = '网站更新';
export const SYSTEM_UPDATE_FIELDS = ['slug', 'date', 'category', 'title', 'summary', 'body'] as const;

const ALLOWED = new Set<string>(SYSTEM_UPDATE_FIELDS);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function fail(index: number, message: string): never {
  throw new Error(`系统更新条目 #${index + 1} 无效：${message}`);
}

/** 构建期守门：不合法数据让 Astro 构建直接失败，避免把坏稿带上线。 */
export function validateSystemUpdateEntries(input: unknown): UpdateEntry[] {
  if (!Array.isArray(input)) throw new Error('系统更新条目必须是数组。');
  const seen = new Set<string>();
  return input.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(index, '不是对象');
    const entry = value as Record<string, unknown>;
    for (const key of Object.keys(entry)) {
      if (!ALLOWED.has(key)) fail(index, `含白名单外字段「${key}」`);
    }
    for (const field of SYSTEM_UPDATE_FIELDS) {
      if (!(field in entry)) fail(index, `缺少字段「${field}」`);
    }
    if (typeof entry.slug !== 'string' || !SLUG.test(entry.slug) || entry.slug.length > 80) fail(index, 'slug 不合法');
    if (typeof entry.date !== 'string' || !DATE.test(entry.date)) fail(index, 'date 必须是 YYYY-MM-DD');
    if (entry.category !== SYSTEM_UPDATE_CATEGORY) fail(index, `category 必须是「${SYSTEM_UPDATE_CATEGORY}」`);
    if (typeof entry.title !== 'string' || !entry.title.trim() || entry.title.length > 60) fail(index, 'title 必须是非空纯文本且不超过 60 字');
    if (typeof entry.summary !== 'string' || !entry.summary.trim() || entry.summary.length > 160) fail(index, 'summary 必须是非空纯文本且不超过 160 字');
    if (!Array.isArray(entry.body) || entry.body.length < 1 || entry.body.length > 8) fail(index, 'body 必须是 1–8 段');
    const body = entry.body.map((paragraph, paragraphIndex) => {
      if (typeof paragraph !== 'string' || !paragraph.trim() || paragraph.length > 400 || /[\r\n]/.test(paragraph)) {
        fail(index, `body[${paragraphIndex}] 必须是不含换行的非空纯文本且不超过 400 字`);
      }
      return paragraph;
    });
    if (seen.has(entry.slug as string)) fail(index, `slug 重复「${entry.slug}」`);
    seen.add(entry.slug as string);
    return {
      slug: entry.slug as string,
      date: entry.date as string,
      category: entry.category as string,
      title: entry.title as string,
      summary: entry.summary as string,
      body,
    };
  });
}

function previewEntries(): UpdateEntry[] {
  if (process.env.ROCKYOU_UPDATE_PREVIEW !== '1') return [];
  const file = process.env.ROCKYOU_UPDATE_PREVIEW_ENTRIES;
  if (!file) throw new Error('ROCKYOU_UPDATE_PREVIEW=1 但没有 ROCKYOU_UPDATE_PREVIEW_ENTRIES。');
  return validateSystemUpdateEntries(JSON.parse(readFileSync(file, 'utf8')));
}

const approved = raw as { schema?: unknown; entries?: unknown };
if (approved.schema !== 1) throw new Error('src/config/systemUpdates.json 的 schema 必须为 1。');

export const approvedSystemUpdateEntries: ReadonlyArray<UpdateEntry> = validateSystemUpdateEntries(approved.entries);
/** 普通构建：已审核系统条目；隔离预览：附加当前草稿条目（只在预览构建进程内）。 */
export const systemUpdateEntries: ReadonlyArray<UpdateEntry> = [...approvedSystemUpdateEntries, ...previewEntries()];
