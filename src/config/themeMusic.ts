import type { WelcomeEdition } from './welcomeEditions';

/**
 * 全站音乐配置。
 * 当前项目只有云谷遗迹的两首音乐，三个欢迎场景共用：
 * - welcome：欢迎页模板
 * - inner：所有内页模板（首页、文章、更新、review）
 * 可选字段：
 * - fadeIn：开始播放时的淡入时长（毫秒）
 * - preloadTrack：当前曲目开始播放后提前加载的下一曲目
 * 以后如需为单个场景换曲，只替换该场景的 welcome / inner 条目即可。
 */
const innerTrack = 'cloud-valley/home.mp3';
const sharedTracks = {
  welcome: {
    track: 'cloud-valley/welcome.mp3',
    title: '阳光下的巨构 · 1',
    volume: 0.5,
    fadeIn: 2500,
    preloadTrack: innerTrack,
  },
  inner: {
    track: innerTrack,
    title: '阳光下的巨构 · 2',
    volume: 0.5,
    fadeIn: 800,
  },
} as const;

export const themeMusic = {
  valley: sharedTracks,
  dusk: sharedTracks,
  moon: sharedTracks,
} as const satisfies Record<WelcomeEdition, typeof sharedTracks>;
