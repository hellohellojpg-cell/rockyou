import type { WelcomeEdition } from './welcomeEditions';

/**
 * 全站音乐配置。
 * 当前项目只有云谷遗迹的两首音乐，三个欢迎场景共用：
 * - welcome：欢迎页模板
 * - inner：所有内页模板（首页、文章、更新、review）
 * 以后如需为单个场景换曲，只替换该场景的 welcome / inner 条目即可。
 */
const sharedTracks = {
  welcome: { track: 'cloud-valley/welcome.mp3', title: '阳光下的巨构 · 1', volume: 0.25 },
  inner: { track: 'cloud-valley/home.mp3', title: '阳光下的巨构 · 2', volume: 0.25 },
} as const;

export const themeMusic = {
  valley: sharedTracks,
  dusk: sharedTracks,
  moon: sharedTracks,
} as const satisfies Record<WelcomeEdition, typeof sharedTracks>;
