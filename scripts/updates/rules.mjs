/**
 * 更新范围「排除项」规则（GX-20261229-01 复修 / 04A 文案分工）。
 *
 * 按 04A：程序只提取基线至候选的净变化、去重、标注待核项、保存版本与证据。
 * **程序不再自动生成任何访客文案，也不按路径套用上线模板。** 代码/实测核对与
 * 事实归纳由执行 Agent 完成，标题/摘要/正文由 指定 Agent 起草，用户最终确认。
 *
 * classifyFiles 只做「哪些文件属于噪声/内部维护、可以不出现在待核清单」这一件事。
 * 其余所有净变化文件都进入内部的待核清单（不是访客文案，不会被发布）。
 * 下架、改标题、改样式、未知功能一视同仁：交给人看代码与实测证据，不做自动推断。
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

export function matchesAny(patterns, value) {
  return patterns.some((pattern) => pattern.test(value));
}

/**
 * 只做排除与待核清单：
 * - groups 永远为空（程序不产出访客条目）
 * - pending 是所有未排除的净变化文件（按原因归组，去重）
 * - excluded 是按原因归组的已排除文件
 *
 * 第二参数仅为旧调用签名兼容而被接受，不参与任何文案判断。
 */
export function classifyFiles(files) {
  const excludedMap = new Map();
  const pendingFiles = new Set();

  for (const item of files) {
    const file = item.file;
    const excluded = EXCLUDES.find((rule) => matchesAny(rule.patterns, file));
    if (excluded) {
      const list = excludedMap.get(excluded.id) ?? { reason: excluded.reason, files: [] };
      if (!list.files.includes(file)) list.files.push(file);
      excludedMap.set(excluded.id, list);
    } else {
      pendingFiles.add(file);
    }
  }

  return {
    groups: [],
    pending: pendingFiles.size
      ? [{ reason: '净变化待人工核对（程序不自动生成访客文案）', files: [...pendingFiles] }]
      : [],
    excluded: [...excludedMap.values()],
  };
}
