/**
 * 更新日志的「可维护规则」。
 *
 * 分类依据只有两端实际树差异（文件路径 + 新增行信号），不读取提交说明来推断访客效果。
 * 维护方法：
 *   1. 同一条功能线的文件写进一条 feature rule 的 match（正则）里；
 *   2. 只有能说清楚、访客看得懂的变化才写 title / summary / body；
 *   3. 拿不准的不要写规则，未命中任何规则的文件会自动进入「内部待核」；
 *   4. 新增文案保持短句、纯文本，不得写路径、提交号、账号或调试内容。
 *
 * 注意：feature rule 的第一条命中即归属；exclude 优先于 feature。
 */

export const EXCLUDES = [
  {
    id: 'deploy',
    reason: '部署配置',
    patterns: [/^\.github\//, /^astro\.config\.mjs$/, /^public\/_(?:headers|redirects)$/, /^wrangler\./],
  },
  {
    id: 'dependencies',
    reason: '依赖与包管理',
    patterns: [/^package\.json$/, /^package-lock\.json$/, /^pnpm-lock\.yaml$/, /^yarn\.lock$/, /^npm-shrinkwrap\.json$/],
  },
  {
    id: 'docs',
    reason: '项目文档与内部说明',
    patterns: [/^README\.md$/i, /^AGENTS\.md$/i, /^docs?\//, /^\.editorconfig$/, /^tsconfig\.json$/],
  },
  {
    id: 'tests',
    reason: '测试与校验脚本',
    patterns: [/^tests?\//, /(^|\/)__tests__\//, /\.(?:test|spec)\.[cm]?[jt]sx?$/],
  },
  {
    id: 'update-log',
    reason: '更新日志机制自身',
    patterns: [
      /^scripts\/updates\//,
      /^src\/config\/systemUpdates\.(?:json|ts)$/,
      /^src\/config\/updates\.ts$/,
      /^src\/lib\/updateDraft/,
    ],
  },
  {
    id: 'internal',
    reason: '纯内部维护',
    patterns: [/^scripts\//, /^\.gitignore$/, /^\.npmrc$/, /^\.nvmrc$/],
  },
];

export const FEATURE_RULES = [
  {
    id: 'handcraft',
    slug: 'handcraft',
    match: [
      /^src\/config\/handcraft\.ts$/,
      /^src\/components\/handcraft\//,
      /^src\/pages\/handcraft\//,
      /^src\/layouts\/HandcraftLayout\.astro$/,
      /^src\/styles\/handcraft\.css$/,
      /^public\/images\/handcraft\//,
      /^src\/lib\/paths\.ts$/,
    ],
    title: '手作栏目上线',
    summary: '新增「手作」栏目，把软件、汉化、模组和实验作品集中在一起，可以按分类浏览、查看详情，并直接下载已开放的作品。',
    body: [
      '「手作」栏目按软件、汉化、模组和实验作品整理，作品页里可以查看介绍、截图与发行信息。',
      '已开放的作品提供官方直接下载；版本、兼容性和校验信息也一并列出。',
    ],
  },
  {
    id: 'welcome-entry',
    slug: 'welcome-entry',
    match: [/^src\/components\/welcome\//],
    title: '欢迎页入口焕新',
    summary: '欢迎页的入口按钮换成了「启程」，从根地址进入时每次都会先展示欢迎页。',
    body: [
      '从根地址进入时，会先看到当前欢迎页，点击「启程」再进入个人站。',
      '之前选过的欢迎场景仍然会保留。',
    ],
  },
  {
    id: 'amber-keys',
    slug: 'amber-keys',
    match: [
      /^src\/components\/AmberKeys\.astro$/,
      /^src\/lib\/amber\.ts$/,
      /^src\/styles\/amber\.css$/,
    ],
    // 跨文件的同一功能线：改动新增行里出现琥珀按钮的类名/引用，也归到这一组。
    signal: /(?:amber-key|AmberKeys|amber\.css|lib\/amber|琥珀)/,
    title: '全站琥珀按钮',
    summary: '导航、文章、更新、手作、音乐与光影等页面的主要按钮，统一换成了带柔光边缘的琥珀玻璃样式。',
    body: [
      '按钮在鼠标靠近、聚焦或点按时会有轻微反馈，键盘操作仍然可用。',
      '系统开启「减少动态效果」时，流光与吸附效果会关闭。',
    ],
  },
  {
    id: 'version-check',
    slug: 'version-check',
    match: [/^src\/lib\/versionCheck\.ts$/, /^src\/pages\/version\.json\.ts$/, /^src\/components\/VersionCheck\.astro$/],
    title: '页面更新更顺畅',
    summary: '网站发现新版本后，会等你停下手头操作、没有在播放声音等空闲时刻再切换，并保留原来的阅读位置。',
    body: [
      '更新时不会打断正在进行的阅读、输入、选字和弹窗操作。',
      '正在播放音乐时不会自动刷新；之后在站内正常浏览，也能看到新内容。',
    ],
  },
];

export function matchesAny(patterns, value) {
  return patterns.some((pattern) => pattern.test(value));
}

/**
 * 把 diffFiles 的结果分类。
 * @returns {{groups: Array<{rule: object, files: string[]}>, pending: Array<{reason: string, files: string[]}>, excluded: Array<{reason: string, files: string[]}>}}
 */
export function classifyFiles(files, signalFor) {
  const groupMap = new Map();
  const excludedMap = new Map();
  const pending = [];

  for (const item of files) {
    const file = item.file;
    const excluded = EXCLUDES.find((rule) => matchesAny(rule.patterns, file));
    if (excluded) {
      const list = excludedMap.get(excluded.id) ?? { reason: excluded.reason, files: [] };
      list.files.push(file);
      excludedMap.set(excluded.id, list);
      continue;
    }

    let rule = FEATURE_RULES.find((candidate) => matchesAny(candidate.match, file));
    if (!rule) {
      for (const candidate of FEATURE_RULES) {
        if (candidate.signal && signalFor(file, candidate.signal)) {
          rule = candidate;
          break;
        }
      }
    }
    if (rule) {
      const list = groupMap.get(rule.id) ?? { rule, files: [] };
      list.files.push(file);
      groupMap.set(rule.id, list);
    } else {
      pending.push({ reason: '未命中分类规则，需人工判断', files: [file] });
    }
  }

  // 待核按文件归并，避免每条待核都重复一句原因。
  const pendingByReason = new Map();
  for (const item of pending) {
    const list = pendingByReason.get(item.reason) ?? { reason: item.reason, files: [] };
    list.files.push(...item.files);
    pendingByReason.set(item.reason, list);
  }

  return {
    groups: [...groupMap.values()],
    pending: [...pendingByReason.values()],
    excluded: [...excludedMap.values()],
  };
}
