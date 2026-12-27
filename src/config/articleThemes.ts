import { activeWelcome, byScene, sceneIds, type WelcomeEdition } from './themes';

/** 文章正文配图的主题分组，不是全站配色：全站配色见 colorSchemes.ts。 */
export type ArticleImageThemeId = 'valley' | 'dusk';

export const articleImageThemeNames = {
  valley: '云谷遗迹',
  dusk: '山谷余晖',
} as const satisfies Record<ArticleImageThemeId, string>;

export const articleImageThemeForScene = byScene<ArticleImageThemeId>(theme => theme.articleImages);
export const articleScenes = sceneIds;
export const defaultArticleScene: WelcomeEdition = activeWelcome;
