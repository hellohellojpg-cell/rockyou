import { activeWelcome, welcomeEditions, type WelcomeEdition } from './welcomeEditions';

export type ArticleThemeId = 'valley' | 'dusk';

export const articleThemeNames = {
  valley: '云谷遗迹',
  dusk: '山谷余晖',
} as const satisfies Record<ArticleThemeId, string>;

/**
 * 文章阅读页的配色主题。
 * 复用站点现有的欢迎场景（welcomeEditions）作为“当前主题”状态：
 * 之后新增欢迎场景时，只需在这里补上映射，并在 article.css 里补上对应 token。
 * 蓝色月夜暂复用山谷余晖的暖色阅读配色。
 */
export const articleThemeForScene = {
  valley: 'valley',
  dusk: 'dusk',
  moon: 'dusk',
} as const satisfies Record<WelcomeEdition, ArticleThemeId>;

export const articleScenes = Object.keys(welcomeEditions) as WelcomeEdition[];
export const defaultArticleScene: WelcomeEdition = activeWelcome;
