export const artworkCatalog = {
  valley: { file: 'themes/cloud-valley/home.webp' },
  stone: { file: 'reference.jpg', crop: 'stone' },
  arch: { file: 'reference.jpg', crop: 'arch' },
  record: { file: 'reference.jpg', crop: 'record' },
} satisfies Record<string, { file: string; crop?: 'stone' | 'arch' | 'record' }>;

export type Artwork = keyof typeof artworkCatalog;
type Section = 'featured' | 'updates';

interface Exhibit {
  label: string;
  title: string;
  introduction: string;
  action: string;
  artwork: Artwork;
  layout: 'split' | 'cover' | 'valley';
  theme: 'ember' | 'paper' | 'valley';
  featuredTitle: string;
  featured: ReadonlyArray<{ category: string; title: string; artwork?: Artwork }>;
  order: readonly Section[];
}

export const exhibits = {
  valley: {
    label: '云谷遗迹',
    title: '在路上，记录所见。',
    introduction: '写点想法 笔记，做些工具 汉化，也在这里放些我的作品。',
    action: '看看最近更新',
    artwork: 'valley',
    layout: 'valley',
    theme: 'valley',
    featuredTitle: '最近在做',
    featured: [
      { category: '汉化与工具', title: '汉化手记' },
      { category: '创作', title: '声音草稿' },
    ],
    order: ['featured', 'updates'],
  },
  rock: {
    label: '岩石首页',
    title: '这里是我的个人站。',
    introduction: '写点想法 笔记，做些工具 汉化，也在这里放些我的作品。',
    action: '看看最近更新',
    artwork: 'stone',
    layout: 'split',
    theme: 'ember',
    featuredTitle: '最近在做',
    featured: [
      { category: '汉化与工具', title: '汉化手记', artwork: 'arch' },
      { category: '创作', title: '声音草稿', artwork: 'record' },
    ],
    order: ['featured', 'updates'],
  },
  music: {
    label: '音乐专题',
    title: '声音草稿',
    introduction: '把最近写下的几段旋律放在这里。',
    action: '看看创作动态',
    artwork: 'record',
    layout: 'cover',
    theme: 'paper',
    featuredTitle: '翻翻旧作',
    featured: [
      { category: '创作', title: '声音草稿', artwork: 'record' },
      { category: '汉化与工具', title: '汉化手记', artwork: 'arch' },
    ],
    order: ['updates', 'featured'],
  },
} as const satisfies Record<string, Exhibit>;

export type ExhibitId = keyof typeof exhibits;
export const updates = [
  { category: '汉化与工具', title: '一份翻译与资源整理笔记' },
  { category: '文章', title: '工作站的装机与散热记录' },
  { category: '创作', title: '一段还在打磨的旋律' },
];
