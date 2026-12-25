import { activeWelcome, welcomeEditions, type WelcomeEdition } from './welcomeEditions';

/** 文章正文配图的主题分组，不是全站配色：全站配色见 colorSchemes.ts。 */
export type ArticleImageThemeId = 'valley' | 'dusk';

export const articleImageThemeNames = {
  valley: '云谷遗迹',
  dusk: '山谷余晖',
} as const satisfies Record<ArticleImageThemeId, string>;

/**
 * 文章配图分组：蓝色月夜复用山谷余晖的配图。
 * 颜色不在这里决定——云谷遗迹使用 cloud-valley，山谷余晖与月夜共享 warm-valley。
 */
export const articleImageThemeForScene = {
  valley: 'valley',
  dusk: 'dusk',
  moon: 'dusk',
} as const satisfies Record<WelcomeEdition, ArticleImageThemeId>;

export const articleScenes = Object.keys(welcomeEditions) as WelcomeEdition[];
export const defaultArticleScene: WelcomeEdition = activeWelcome;
