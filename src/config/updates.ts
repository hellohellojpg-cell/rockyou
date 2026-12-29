import { articleDetailPath, articleIndexPath } from '../lib/paths';
import { systemUpdateEntries } from './systemUpdates';

export interface UpdateNoteContent {
  intro: string;
  theme: string;
  thoughts: ReadonlyArray<{ first: string; second: string }>;
  music: string;
  plan: string;
  joy: string;
}

export interface UpdateLink {
  kind: 'articles' | 'article';
  slug?: string;
  label: string;
}

export interface UpdateEntry {
  slug: string;
  date: string;
  title: string;
  category: string;
  summary: string;
  body?: ReadonlyArray<string>;
  note?: UpdateNoteContent;
  link?: UpdateLink;
  legacy?: boolean;
  emphasizeLast?: boolean;
}

export const updateNote: UpdateNoteContent = {
  intro: '更换了欢迎页和配套的内页背景，是我喜欢的',
  theme: '末世石砼巨构',
  thoughts: [
    { first: '虽然是末世', second: '却一点不阴暗。' },
    { first: '虽然都是钢筋混凝土', second: '却都被自然所包容。' },
    { first: '虽然人类消亡了很多', second: '却仍然有一些在努力生活。' },
  ],
  music: '也创作了两首音乐，都是表现这个主题的，我也很喜欢。',
  plan: '已经计划隔段时间就更换一套主题和欢迎页，而且都是我喜欢的艺术风格或氛围。',
  joy: '想想就开心~~~',
};

/**
 * 更新日志的权威数据源。个人文章不自动进入这里。
 * 三条 2026-12-07 的记录来自初始提交 b5758ea：原站只保存了标题与分类，
 * 日期取该提交日期，摘要仅复述原有标题与分类。
 * 云谷遗迹更新说明来自 de56290（2026-12-22），原文保留在 updateNote 中。
 */
const personalUpdateEntries: ReadonlyArray<UpdateEntry> = [
  {
    slug: 'music-and-navigation',
    date: '2026-12-27',
    title: '音乐与导航精修',
    category: '站点',
    summary: '经过3天的开发，又把网站的版面重新精修了一遍，主要是音乐板块和全站导航。',
    body: [
      '现在网站的基本架构已经比较完整了，手机端的适配也越来越好了。',
      '后续还有好多好多想法等着去实现。',
      '慢慢折腾，慢慢完善。',
      '先解决有没有，再考虑好不好。',
    ],
    emphasizeLast: true,
  },
  {
    slug: 'article-reading-system',
    date: '2026-12-25',
    title: '文章阅读系统上线',
    category: '站点',
    summary: '新的文章模板与双主题阅读样式上线，个人文章与站点更新分开归档。',
    body: [
      '新的文章阅读页已上线，文章有了统一的版式与阅读页面。',
      '文章会跟随当前主题切换为云谷遗迹或山谷余晖的阅读配色；个人文章收在「文章」栏目，本站的更新与变化仍记录在「更新」里。',
    ],
    link: { kind: 'articles', label: '看看文章' },
  },
  {
    slug: 'cloud-valley-theme',
    date: '2026-12-22',
    title: '云谷遗迹主题更新',
    category: '站点',
    summary: '更换欢迎页与配套的内页背景，主题「末世石砼巨构」，并创作两首配乐。',
    note: updateNote,
  },
  {
    slug: 'translation-resource-notes',
    date: '2026-12-07',
    title: '一份翻译与资源整理笔记',
    category: '汉化与工具',
    summary: '汉化与工具类更新：一份翻译与资源整理笔记。',
    body: ['早期更新记录仅保留标题与分类，未保留更详细的内容。'],
    legacy: true,
  },
  {
    slug: 'workstation-build-notes',
    date: '2026-12-07',
    title: '工作站的装机与散热记录',
    category: '文章',
    summary: '文章类更新：工作站的装机与散热记录。',
    body: ['早期更新记录仅保留标题与分类，未保留更详细的内容。'],
    legacy: true,
  },
  {
    slug: 'melody-in-progress',
    date: '2026-12-07',
    title: '一段还在打磨的旋律',
    category: '创作',
    summary: '创作类更新：一段还在打磨的旋律。',
    body: ['早期更新记录仅保留标题与分类，未保留更详细的内容。'],
    legacy: true,
  },
];

export { personalUpdateEntries };

/**
 * 更新日志 = 原个人条目（原样保留）+ 显式审核入稿的系统条目。
 * 系统条目的字段白名单与构建期校验在 systemUpdates.ts；历史链接/特殊排版不动。
 */
export const updateEntries: ReadonlyArray<UpdateEntry> = [...personalUpdateEntries, ...systemUpdateEntries];

const seenSlugs = new Set<string>();
for (const entry of updateEntries) {
  if (seenSlugs.has(entry.slug)) throw new Error(`更新日志 slug 全局重复：${entry.slug}`);
  seenSlugs.add(entry.slug);
}

/**
 * 日期倒序；同日顺序固定 = 入口数组声明顺序（原个人条目在前，按原顺序；
 * 系统条目随后，按入稿顺序）。稳定排序不改变个人条目的相对顺序。
 */
export const sortedUpdates = updateEntries
  .map((entry, index) => ({ entry, index }))
  .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || a.index - b.index)
  .map(({ entry }) => entry);
export const latestUpdates = sortedUpdates.slice(0, 2);
export const archiveUpdates = sortedUpdates.slice(2);

export interface UpdateYearGroup {
  year: string;
  entries: UpdateEntry[];
}

export function groupUpdatesByYear(entries: ReadonlyArray<UpdateEntry>): UpdateYearGroup[] {
  const groups = new Map<string, UpdateEntry[]>();
  for (const entry of entries) {
    const year = entry.date.slice(0, 4);
    const list = groups.get(year) ?? [];
    list.push(entry);
    groups.set(year, list);
  }
  return [...groups.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([year, list]) => ({ year, entries: list }));
}

export const updatesByYear = groupUpdatesByYear(sortedUpdates);

export function updateLinkPath(link: UpdateLink, scene: string) {
  if (link.kind === 'articles') return articleIndexPath(scene);
  if (link.kind === 'article' && link.slug) return articleDetailPath(scene, link.slug);
  return undefined;
}
