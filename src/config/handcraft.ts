/**
 * ROCKYOU 手作 · 数据源
 *
 * 维护入口只有本文件（作品、分类、截图、版本）。页面与组件只读这里导出的数据与 helper。
 * 修改后运行 `npm run build`：模块加载时会自动做数据校验（重复 slug、未知分类、
 * 失效资源、发行信息缺失等），校验失败会让构建直接停止。
 *
 * 新增一件作品：在 `handcraftWorks` 中追加一条 HandcraftWork，把截图放进
 * public/images/handcraft/screenshots/，然后 `npm run build`。
 */
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { asset } from '../lib/build';
import { mediaUrl } from '../lib/media';

const mediaBase = 'https://media.rockyou.cn';
const handcraftImageBase = mediaBase + '/images/handcraft/';

/** 手作图片统一经 PUBLIC_MEDIA_BASE（正式 https://media.rockyou.cn）并沿用 ?v=版本。 */
export const handcraftImage = (path: string) => asset(mediaUrl(path));

/** 四分类的 id 与固定顺序。`all` 不进这里：它是动态汇总。 */
export const handcraftCategoryIds = ['software', 'localization', 'mods', 'experiments'] as const;
export type HandcraftCategoryId = (typeof handcraftCategoryIds)[number];
export type HandcraftCollectionId = HandcraftCategoryId | 'all';

export interface HandcraftCategory {
  id: HandcraftCategoryId;
  /** 原稿印刷体编号 */
  number: string;
  /** 分类名（馆藏卡、分类导航用的全称） */
  name: string;
  /** 精选文章小标用的短称（原稿：软件 / 汉化） */
  featuredLabel: string;
  english: string;
  /** 原稿逐行引言；必须保留原换行 */
  quote: readonly string[];
  banner: string;
}

export interface HandcraftAll {
  id: 'all';
  number: string;
  name: string;
  english: string;
  quote: readonly string[];
  banner: string;
}

export interface HandcraftScreenshot {
  src: string;
  alt: string;
  /** 原稿图注（不含「· 点击放大」） */
  caption: string;
}

export type HandcraftCover =
  | { kind: 'image'; src: string; alt: string }
  | { kind: 'paper'; eyebrow: string; note: string };

export interface HandcraftRelease {
  version: string;
  /** 适配平台 / 兼容版本（来自包内说明） */
  compatibility: string;
  sizeBytes: number;
  sha256: string;
  /** 官方 R2 直链：仅允许 https://media.rockyou.cn/downloads/handcraft/<slug>/…zip */
  downloadUrl: string;
  /** 版本记录与历史版本（来自包内说明） */
  notes: readonly string[];
  /** 来源核实记录（包内说明 / 版权声明），不用于页面展示 */
  source: readonly string[];
}

export interface HandcraftWork {
  slug: string;
  number: string;
  category: HandcraftCategoryId;
  title: string;
  subtitle: string;
  excerpt: string;
  summary: string;
  actionLabel: string;
  /** 精选顺序，数字越小越靠前；指定者优先。未指定时按 firstOnline 倒序补足。 */
  featuredOrder?: number;
  /** 首次上线日期 YYYY-MM-DD。包内无记载时填 null，不推测。 */
  firstOnline?: string | null;
  cover: HandcraftCover;
  /** 定稿截图顺序；页面按原数组顺序渲染，不追加、不替换。 */
  screenshots: readonly HandcraftScreenshot[];
  instructions: string;
  /** 详情页「写在前面」小标题（可选）。 */
  introTitle?: string;
  /** 本机记录、无查询核验、独立工具等保留声明（可选，不展示内部文件名）。 */
  statements?: readonly string[];
  /** null = 未核实发行信息（仅预览，不能生成下载链接） */
  release: HandcraftRelease | null;
}

const img = handcraftImage;

export const handcraftCategories: readonly HandcraftCategory[] = [
  {
    id: 'software',
    number: '01',
    name: '软件工具',
    featuredLabel: '软件',
    english: 'SOFTWARE',
    quote: ['一些用的上的', '小东西。', '开心，希望你也是。'],
    banner: img('/images/handcraft/categories/software.png'),
  },
  {
    id: 'localization',
    number: '02',
    name: '游戏汉化',
    featuredLabel: '汉化',
    english: 'LOCALIZATION',
    quote: ['喜欢一个世界，', '也希望能读懂', '它的故事。'],
    banner: img('/images/handcraft/categories/localization.png'),
  },
  {
    id: 'mods',
    number: '03',
    name: '游戏模组',
    featuredLabel: '模组',
    english: 'MODS',
    quote: ['既然已经走进了', '这个世界，', '不妨试着改变它。'],
    banner: img('/images/handcraft/categories/mods.png'),
  },
  {
    id: 'experiments',
    number: '04',
    name: '实验项目',
    featuredLabel: '实验',
    english: 'EXPERIMENTS',
    quote: ['有些想法，', '做出来之前，', '我也不知道', '它有什么用。'],
    banner: img('/images/handcraft/categories/experiments.png'),
  },
];

export const handcraftAll: HandcraftAll = {
  id: 'all',
  number: '00',
  name: '全部作品',
  english: 'ALL WORKS',
  quote: ['世界', '如此精彩'],
  banner: img('/images/handcraft/categories/all.png'),
};

/**
 * 展示顺序即本数组顺序（原稿：MangaReader → Underkeep）。
 * 两件的首次上线日期包内无记载，统一留 null，不把文件时间当上线日期。
 */
export const handcraftWorks: readonly HandcraftWork[] = [
  {
    slug: 'mangareader',
    number: '01',
    category: 'software',
    title: 'MangaReader',
    subtitle: '漫画浏览器',
    excerpt: '把压缩包拖进来，翻开第一页。想把画面拉近一点，或是铺满整个屏幕，都有顺手的快捷键。',
    summary: '选择文件，或把图片和压缩包拖进窗口。界面列出的格式包括 ZIP / CBZ、RAR / CBR 和 7Z / CB7。',
    actionLabel: '看看怎么读　↗',
    featuredOrder: 2,
    firstOnline: null,
    cover: {
      kind: 'image',
      src: img('/images/handcraft/screenshots/mangareader-reading.png'),
      alt: '漫画浏览器阅读界面',
    },
    screenshots: [
      {
        src: img('/images/handcraft/screenshots/mangareader-reading.png'),
        alt: '阅读界面 · 第 1 页，共 24 页',
        caption: '阅读界面 · 第 1 页，共 24 页',
      },
      {
        src: img('/images/handcraft/screenshots/mangareader-open.webp'),
        alt: '打开文件 · 拖放或选择文件',
        caption: '打开文件 · 拖放或选择文件',
      },
    ],
    instructions: 'PgUp / PgDn 翻页，滚轮或方向键移动画面，+ / − 缩放。左键拖动，右键跳页，F11 切换全屏。',
    release: {
      version: '1.1.3',
      compatibility: 'Windows 10 / 11 · x64 · 免安装',
      sizeBytes: 62321755,
      sha256: 'a598b095057fc72a69c210b1e9135fd2a9d8c16d91ff2fbb80eab3b3c5519231',
      downloadUrl: 'https://media.rockyou.cn/downloads/handcraft/mangareader/MangaReader-1.1.3-zh-CN-win-x64.zip',
      notes: [
        '1.1.3：新增「关于」窗口及文件属性署名；继续支持 Windows 10 / 11 x64 单文件运行。',
        '1.1.2 → 1.1.3：退出程序，先将旧 MangaReader.exe 另存到备份文件夹，再仅替换 MangaReader.exe。无需增加任何运行文件。保留漫画、配置和个人文件，切勿覆盖。',
        '将软件交付包解压到一个文件夹，双击 MangaReader.exe 即可使用；也可单独复制 EXE 使用。',
      ],
      source: [
        '来源：包内《说明与许可/使用与升级说明.md》；Made by ROCKYOU · https://rockyou.cn/。',
        '包内说明：1.1.3，Windows 10 / 11，64 位，免安装，交付包自带 .NET 运行时。',
      ],
    },
  },
  {
    slug: 'underkeep',
    number: '02',
    category: 'localization',
    title: 'Underkeep · 适配游戏 1.0.8',
    subtitle: '非官方简体中文汉化补丁',
    excerpt: '给 Underkeep 添上一份中文。双击启动安装，想回到安装前的状态，也能从备份恢复。',
    summary: '适用于 Windows 版 Steam《Underkeep》1.0.8（Build 27473172）。安装前请核对游戏版本，阅读包内的《使用与升级说明》和版权声明。',
    actionLabel: '查看补丁内容　↗',
    featuredOrder: 3,
    firstOnline: null,
    cover: {
      kind: 'image',
      src: img('/images/handcraft/screenshots/underkeep-cover.png'),
      alt: 'Underkeep 汉化版游戏画面',
    },
    screenshots: [
      {
        src: img('/images/handcraft/screenshots/underkeep-setup.png'),
        alt: '补丁文件夹中的安装.bat 和回退.bat',
        caption: '补丁目录 · 安装与回退入口',
      },
      {
        src: img('/images/handcraft/screenshots/underkeep-game.png'),
        alt: '游戏内的中文装备栏、任务提示与存档信息',
        caption: '汉化实机画面 · 装备栏与任务提示',
      },
    ],
    instructions:
      [
        '安装前，退出游戏，把整个补丁包解压到游戏目录外一个可写的新文件夹。不要在压缩包里直接运行，也不要只解压 BAT 文件或覆盖游戏目录。',
        '双击「安装.bat」，输入游戏目录对应的编号并回车。没找到正确目录？输入 M 并回车，选择 underkeep.exe。核对检测结果和目录后输入 Y 并回车确认，直接回车可取消。',
        '安装后，保留解压目录和 backups 文件夹。启动游戏，语言选 English，即可显示中文。',
        '需要回退时，先退出游戏，双击「回退.bat」，选择游戏目录和备份。before-install 是安装前的备份，before-rollback 是上次回退前的备份。核对日期和目录后输入 Y 确认。恢复的是备份时的状态，原先已有汉化时不一定会变回英文。',
      ].join('\n'),
    release: {
      version: 'v0.8.1-MiSans',
      compatibility: 'Windows Steam 1.0.8 · Build 27473172',
      sizeBytes: 33622938,
      sha256: 'f1780003e9c7ec631103e04fb7540272a3974bcad70f1824a8158dd1186fd91d',
      downloadUrl: 'https://media.rockyou.cn/downloads/handcraft/underkeep/Underkeep-zh-steam-1.0.8-v0.8.1-MiSans-ROCKYOU.zip',
      notes: [
        'v0.8.1 新增安装与回退的 BAT 入口，更新资源校验和备份兼容性。汉化内容和字体未变，已安装 v0.8 的玩家无需重装。',
        '从 v0.8 升级时，请另行解压新包，保留旧包和备份。使用旧备份回退时，按 M 选择相应备份文件夹中的 restore.json。',
      ],
      source: ['非官方简体中文补丁 · Made by ROCKYOU。补丁不含游戏本体，详见包内《使用与升级说明》和版权声明。'],
    },
  },
  {
    slug: 'cert-pages',
    number: '03',
    category: 'experiments',
    title: '证书拾页',
    subtitle: '认证网页表格记录工具',
    excerpt: '一页一页复制，存进同一份 Excel。',
    summary: '工作中有时会要求提供电子产品的 CCC 证书详细信息。一两款还好，碰上好几页结果，光是来回翻页找型号，就得花上不少时间。\n\nCCC证书目前可以到国家认监委或中国质量认证中心的网站上查。可选的查询条件不多，有时搜出来的范围又太宽。要是能把结果放进一张 Excel 表里，按型号查找、按厂家分类，不就方便多了？\n\n于是就做了「证书拾页」。每次复制一整页，点一下就能存进同一张表。希望也能帮到有同样需要的朋友。',
    actionLabel: '看看怎么用　↗',
    firstOnline: '2026-12-30',
    introTitle: '写在前面',
    cover: {
      kind: 'image',
      src: img('/images/handcraft/cert-pages/cert-pages-app.webp'),
      alt: '证书拾页软件运行界面',
    },
    screenshots: [
      {
        src: img('/images/handcraft/cert-pages/cert-pages-query.webp'),
        alt: 'CQC 查询页面列出的证书结果',
        caption: '复制查询结果',
      },
      {
        src: img('/images/handcraft/cert-pages/cert-pages-app.webp'),
        alt: '证书拾页软件运行界面',
        caption: '逐页保存',
      },
      {
        src: img('/images/handcraft/cert-pages/cert-pages-table.webp'),
        alt: '保存后的 Excel 表格',
        caption: '在 Excel 中查找与分类',
      },
    ],
    instructions:
      '1. 完整解压后，双击 Start.cmd。\n2. 点「新建批次并命名」，选好保存位置，输入一个新文件名。首次保存时会自动创建 Excel 文件。\n3. 在查询网页上把每页显示条数调到最大。选中整页结果表，按 Ctrl+C，回到软件点一次「读取剪贴板并保存本页」。确认累计行数增加后，再翻页重复。\n4. 全部保存后，点「打开保存目录」即可找到表格。退出软件或切换批次后，不能再向原表追加。\n每页只保存一次，第二页起只复制数据行。保存期间请关闭目标 Excel 文件。',
    statements: [
      '软件只在本机记录复制的网页表格文字，长编号和前导零按文本保留。',
      '不自动查询或核验证书，证书信息以官方查询结果为准。',
      '独立工具，与认证机构无隶属关系。',
    ],
    release: {
      version: '0.9.0',
      compatibility: 'Windows x64 · 试用版 0.9.0',
      sizeBytes: 22060452,
      sha256: 'ceaa1b2a79fa577e46ea0f698e6772862f8fee6a00e9c9096b924c368298eed8',
      downloadUrl: 'https://media.rockyou.cn/downloads/handcraft/cert-pages/ROCKYOU-CertPages-0.9.0-win64.zip',
      notes: [
        '自定义批次名，每页自动保存，所有单元格按文本写入。',
      ],
      source: [
        '来源：包内使用说明；ROCKYOU 独立工具，与认证机构无隶属关系。',
      ],
    },
  },
  {
    slug: 'nre-cn9',
    number: '04',
    category: 'software',
    title: '流媒体下载与 MP4 批量优化',
    subtitle: 'N_m3u8DL-RE GUI 中文增强版',
    excerpt:
      '有些视频下载只需要一分钟，整理起来却要花上半天。\n\n快速起播、批量修正日期，顺便把以前收藏的视频也整理一下。',
    summary: [
      '明明是今天刚下载的视频，按日期一排，怎么跑到五年前去了？',
      '还有些视频，放在电脑上点开就能看，传到家里的 NAS 上，每次播放却得先等一阵。',
      '这两件事，我在整理自己的视频时经常碰到。一个两个还好办，攒了几百个，总不能挨个儿改吧。',
      '于是，这一版把「批量优化视频」单独做成了一个窗口。',
      '打开软件，按 F8，就能整理电脑里已有的 MP4。只要文件符合处理条件，哪怕从没用这款软件下载过视频，也一样能用。',
    ].join('\n\n'),
    actionLabel: '看看能做什么　↗',
    featuredOrder: 1,
    firstOnline: '2027-01-01',
    cover: {
      kind: 'image',
      src: img('/images/handcraft/nre-cn9/cover.webp'),
      alt: 'N_m3u8DL-RE GUI 中文增强版 v2.1.9-CN9 题图：深绿底色上写着流媒体下载与 MP4 批量优化，右侧是批量优化已有视频的真实界面与 F8 键帽。',
    },
    screenshots: [
      {
        src: img('/images/handcraft/nre-cn9/main.webp'),
        alt: 'N_m3u8DL-RE GUI 中文增强版 v2.1.9-CN9 主界面：准备就绪，右侧环境检查显示 N_m3u8DL-RE、FFmpeg 与 Stream Bridge 已找到（已配置的演示环境）。',
        caption: '主界面 · 环境检查（演示环境）',
      },
      {
        src: img('/images/handcraft/nre-cn9/new-download.webp'),
        alt: '新建下载界面：输入 URL、保存目录与保存文件名，下载内容选择视频与音频，右侧为下载选项。演示路径已匿名化为 D:\\Videos。',
        caption: '新建下载 · 下载内容与设置（演示路径已匿名化）',
      },
      {
        src: img('/images/handcraft/nre-cn9/batch-optimize.webp'),
        alt: '批量优化已有视频独立窗口：FastStart 快速起播、跳过已前置的索引、修正媒体日期、保留文件创建和修改时间与逐轨校验已勾选，强制重新封装未勾选；列表等待扫描。演示路径已匿名化为 D:\\Videos。',
        caption: '批量优化已有视频 · F8 独立窗口（演示路径已匿名化）',
      },
    ],
    instructions: [
      '第一次运行：完整解压 ZIP，双击 N_m3u8DL_RE_GUI.exe；根据需要获取 FFmpeg，并设置保存目录。',
      '下载视频：新建下载，粘贴有权下载的媒体链接，选择保存位置及文件名；需要时在「混流为一个文件」下方开启 FastStart，再开始下载。',
      '优化已有视频：按 F8，选择视频文件夹，勾选所需功能，扫描分析，核对并开始处理。',
    ].join('\n'),
    release: {
      version: 'v2.1.9-CN9',
      compatibility: 'Windows x64 · 免安装',
      sizeBytes: 79663725,
      sha256: '0fbcda61e018256687fb52606c6aabc87d043a9dd3e59afddd05d7e3dfc95d40',
      downloadUrl:
        'https://media.rockyou.cn/downloads/handcraft/nre-cn9/N_m3u8DL_RE_GUI-v2.1.9-CN9-win-x64.zip',
      notes: [
        'v2.1.9-CN9：新增独立的「批量优化视频」窗口与 F8 入口，支持扫描子文件夹、预览与逐项选择、联合优化、强制重新封装、逐轨校验、取消和选项记忆。',
        '可在「新建下载」的「混流为一个文件」下方开启 MP4 FastStart；新下载的 MP4 以下载完成时间写入媒体日期，已有 MP4 也可独立优化。',
        '浏览器扩展 v1.4.7，为可选组件。公开版未内置 FFmpeg，可按需获取或手动配置。',
      ],
      source: [
        '来源：包内《使用说明.txt》《快速入门.txt》与《CN9使用指南.html》。',
        '原版 GUI © 2026 Narawit，MIT 许可。ROCKYOU 署名仅适用于中文化及定制增强部分。',
      ],
    },
  },
];

/** 原稿的固定界面文案（组件从 props 外的同一份数据取用） */
export const handcraftCopy = {
  title: '手作 · ROCKYOU',
  kicker: '手作　/　新品与精选',
  galleryLabel: '分类馆藏　/　COLLECTIONS',
  galleryLink: '分类馆藏 ↓',
  allLink: '全部作品 ↗',
  footer: 'ROCKYOU　 /　 手作 · 离线预览',
  footerLink: '返回手作 ↑',
  backHome: '← 返回手作',
  backGallery: '← 分类馆藏',
  backAll: '← 返回全部作品',
  viewRelease: '下载与版本 ↓',
  releaseLabel: '下载与版本　 /　 预览',
  zoomHint: '点击放大',
  emptyCategory: '浏览已有作品 ↗',
  instructions: '操作说明',
  history: '更新记录与历史版本',
} as const;

/**
 * 精选排序：指定优先（featuredOrder 升序），其余按首次上线时间倒序，最多三项。
 * 时间未知（null）排在有日期者之后；仍然并列时保持 handcraftWorks 的原顺序（稳定排序）。
 */
export function pickHandcraftFeatured(works: readonly HandcraftWork[]): readonly HandcraftWork[] {
  return [...works]
    .sort((a, b) => {
      const pa = a.featuredOrder ?? Number.POSITIVE_INFINITY;
      const pb = b.featuredOrder ?? Number.POSITIVE_INFINITY;
      if (pa !== pb) return pa - pb;
      const da = a.firstOnline ?? '';
      const db = b.firstOnline ?? '';
      if (da !== db) return db.localeCompare(da);
      return 0;
    })
    .slice(0, 3);
}

export const handcraftFeaturedWorks = pickHandcraftFeatured(handcraftWorks);

export const handcraftCollectionIds: readonly HandcraftCollectionId[] = [
  'all',
  ...handcraftCategoryIds,
];

export function handcraftWorksOf(id: HandcraftCollectionId): readonly HandcraftWork[] {
  return id === 'all' ? handcraftWorks : handcraftWorks.filter(work => work.category === id);
}

export function handcraftCountOf(id: HandcraftCollectionId): number {
  return handcraftWorksOf(id).length;
}

export function handcraftCollection(id: HandcraftCollectionId): HandcraftCategory | HandcraftAll {
  return id === 'all' ? handcraftAll : handcraftCategories.find(category => category.id === id)!;
}

export function getHandcraftCategory(id: HandcraftCategoryId): HandcraftCategory {
  const category = handcraftCategories.find(item => item.id === id);
  if (!category) throw new Error(`手作数据：未知分类「${id}」`);
  return category;
}

export function getHandcraftWork(slug: string): HandcraftWork | undefined {
  return handcraftWorks.find(work => work.slug === slug);
}

export function handcraftWorkNumber(slug: string): string {
  const work = getHandcraftWork(slug);
  if (!work) throw new Error(`手作数据：未知作品「${slug}」`);
  return work.number;
}

/* ------------------------------- 数据校验 ------------------------------- */

// 构建时 Astro 会把本模块打包进 dist/.prerender/chunks，不能依赖 import.meta.url 定位 public。
// npm 脚本一律在项目根执行，process.cwd() 就是仓库根。
const publicRoot = resolve(process.cwd(), 'public');
const assetPath = (value: string) => value.split(/[?#]/, 1)[0];
const nonEmpty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

function assertImageAsset(value: string, where: string) {
  if (!nonEmpty(value)) throw new Error(`手作数据：失效资源（空路径）· ${where}`);
  const path = assetPath(value);
  if (/^(?:https?:)?\/\//.test(path)) {
    // 手作图片已迁至 R2；只登记正式媒体域下的手作原 key。
    if (!path.startsWith(handcraftImageBase)) {
      throw new Error(`手作数据：失效资源（未登记的远程地址）· ${where} → ${value}`);
    }
    const local = resolve(publicRoot, '.' + path.slice(mediaBase.length));
    if (!existsSync(local) || !statSync(local).isFile() || statSync(local).size === 0) {
      throw new Error(`手作数据：失效资源 · ${where} → ${value}`);
    }
    return;
  }
  if (!path.startsWith('/')) throw new Error(`手作数据：失效资源（必须为站内绝对路径）· ${where} → ${value}`);
  const file = resolve(publicRoot, '.' + path);
  if (!existsSync(file) || !statSync(file).isFile() || statSync(file).size === 0) {
    throw new Error(`手作数据：失效资源 · ${where} → ${value}`);
  }
}

/** 下载只允许正式 R2 媒体域、本作品 slug 目录下的 .zip 直链，不能带查询串/片段。 */
function assertDownloadUrl(value: string, slug: string, where: string) {
  if (!nonEmpty(value)) throw new Error(`手作数据：发行信息缺失（${where}.downloadUrl）`);
  const pathPrefix = `/downloads/handcraft/${slug}/`;
  const invalid = () => new Error(
    `手作数据：非法下载地址（${where}.downloadUrl 仅允许 https://media.rockyou.cn/downloads/handcraft/${slug}/<文件>.zip）`,
  );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw invalid();
  }
  if (url.origin !== mediaBase || url.username || url.password || url.search || url.hash) throw invalid();
  if (!url.pathname.startsWith(pathPrefix)) throw invalid();
  const filename = url.pathname.slice(pathPrefix.length);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.zip$/.test(filename) || filename.includes('..')) throw invalid();
}

/**
 * 在构建时校验。`data` 可传入替换的 works / categories / all 供测试；
 * 不传则校验本文件发布的正式数据（模块加载时自动调用）。
 */
export function validateHandcraftData(
  data: {
    works?: readonly HandcraftWork[];
    categories?: readonly HandcraftCategory[];
    all?: HandcraftAll;
  } = {},
): void {
  const works = data.works ?? handcraftWorks;
  const categories = data.categories ?? handcraftCategories;
  const all = data.all ?? handcraftAll;

  // 分类：四类必须齐全、无重复、顺序固定为原稿顺序。
  if (categories.length !== handcraftCategoryIds.length) {
    throw new Error(`手作数据：必须保留四分类（${handcraftCategoryIds.join('、')}）`);
  }
  const categoryIds = new Set<string>();
  categories.forEach((category, index) => {
    if (categoryIds.has(category.id)) throw new Error(`手作数据：重复分类 id「${category.id}」`);
    if (category.id !== handcraftCategoryIds[index]) {
      throw new Error(`手作数据：未知或错序分类「${category.id}」（第 ${index + 1} 位应为 ${handcraftCategoryIds[index]}）`);
    }
    categoryIds.add(category.id);
    for (const key of ['number', 'name', 'featuredLabel', 'english'] as const) {
      if (!nonEmpty(category[key])) throw new Error(`手作数据：分类「${category.id}」缺少 ${key}`);
    }
    if (!Array.isArray(category.quote) || category.quote.length === 0 || category.quote.some(line => !nonEmpty(line))) {
      throw new Error(`手作数据：分类「${category.id}」缺少引言行`);
    }
    assertImageAsset(category.banner, `categories.${category.id}.banner`);
  });

  if (!Array.isArray(all.quote) || all.quote.length === 0 || all.quote.some(line => !nonEmpty(line))) {
    throw new Error('手作数据：全部作品卡缺少引言行');
  }
  for (const key of ['number', 'name', 'english'] as const) {
    if (!nonEmpty(all[key])) throw new Error(`手作数据：全部作品卡缺少 ${key}`);
  }
  assertImageAsset(all.banner, 'all.banner');

  const slugs = new Set<string>();
  const numbers = new Set<string>();
  for (const work of works) {
    const label = work.slug || '(空 slug)';
    if (!nonEmpty(work.slug) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(work.slug)) {
      throw new Error(`手作数据：非法 slug「${label}」（只允许小写字母、数字、连字符）`);
    }
    if (slugs.has(work.slug)) throw new Error(`手作数据：重复 slug「${work.slug}」`);
    slugs.add(work.slug);
    if (handcraftCollectionIds.includes(work.slug as HandcraftCollectionId)) {
      throw new Error(`手作数据：slug「${work.slug}」与分类路由保留字冲突`);
    }
    if (!categoryIds.has(work.category)) {
      throw new Error(`手作数据：未知分类「${work.category}」（作品 ${label}）`);
    }
    if (!nonEmpty(work.number)) throw new Error(`手作数据：作品 ${label} 缺少 number`);
    if (numbers.has(work.number)) throw new Error(`手作数据：重复作品编号「${work.number}」`);
    numbers.add(work.number);
    for (const key of ['title', 'subtitle', 'excerpt', 'summary', 'actionLabel', 'instructions'] as const) {
      if (!nonEmpty(work[key])) throw new Error(`手作数据：作品 ${label} 缺少 ${key}`);
    }
    if (work.featuredOrder !== undefined && (!Number.isInteger(work.featuredOrder) || work.featuredOrder < 0)) {
      throw new Error(`手作数据：作品 ${label} 的 featuredOrder 必须是非负整数`);
    }
    if (
      work.firstOnline !== undefined &&
      work.firstOnline !== null &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(work.firstOnline) || !Number.isFinite(Date.parse(work.firstOnline)))
    ) {
      throw new Error(`手作数据：作品 ${label} 的 firstOnline 必须为 YYYY-MM-DD 或 null`);
    }

    if (work.cover.kind === 'image') {
      if (!nonEmpty(work.cover.alt)) throw new Error(`手作数据：作品 ${label} 的封面图缺少 alt`);
      assertImageAsset(work.cover.src, `works.${label}.cover.src`);
    } else if (work.cover.kind === 'paper') {
      if (!nonEmpty(work.cover.eyebrow) || !nonEmpty(work.cover.note)) {
        throw new Error(`手作数据：作品 ${label} 的字卡封面缺少文字`);
      }
    } else {
      throw new Error(`手作数据：作品 ${label} 的 cover.kind 未知`);
    }

    if (!Array.isArray(work.screenshots) || work.screenshots.length === 0) {
      throw new Error(`手作数据：作品 ${label} 缺少截图`);
    }
    for (const [index, shot] of work.screenshots.entries()) {
      const where = `works.${label}.screenshots[${index}]`;
      if (!nonEmpty(shot.alt) || !nonEmpty(shot.caption)) {
        throw new Error(`手作数据：${where} 缺少 alt 或 caption`);
      }
      assertImageAsset(shot.src, where);
    }

    if (work.release === undefined) {
      throw new Error(`手作数据：发行信息缺失（${label}.release 未填写；未核实请显式写 null）`);
    }
    if (work.release !== null) {
      const release = work.release;
      if (!nonEmpty(release.version)) throw new Error(`手作数据：发行信息缺失（${label}.release.version）`);
      if (!nonEmpty(release.compatibility)) throw new Error(`手作数据：发行信息缺失（${label}.release.compatibility）`);
      if (!Number.isSafeInteger(release.sizeBytes) || release.sizeBytes <= 0) {
        throw new Error(`手作数据：发行信息缺失（${label}.release.sizeBytes）`);
      }
      if (!/^[0-9a-f]{64}$/.test(release.sha256)) {
        throw new Error(`手作数据：发行信息缺失（${label}.release.sha256 必须为小写 64 位十六进制）`);
      }
      for (const key of ['notes', 'source'] as const) {
        if (!Array.isArray(release[key]) || release[key].length === 0 || release[key].some(line => !nonEmpty(line))) {
          throw new Error(`手作数据：发行信息缺失（${label}.release.${key}）`);
        }
      }
      assertDownloadUrl(release.downloadUrl, work.slug, `works.${label}.release`);
    }
  }
}

validateHandcraftData();
