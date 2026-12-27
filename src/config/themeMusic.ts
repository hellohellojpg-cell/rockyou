import { byScene } from './themes';

/**
 * 全站音乐配置。
 * 当前项目只有云谷遗迹的两首音乐，三个欢迎场景共用：
 * - welcome：欢迎页模板
 * - inner：所有内页模板（首页、文章、更新、review）
 * 可选字段：
 * - fadeIn：开始播放时的淡入时长（毫秒）
 * - preloadTrack：当前曲目开始播放后提前加载的下一曲目
 * 主题在 themes.ts 中选择曲目组。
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

const soundtracks = { 'cloud-valley': sharedTracks };
export const themeMusic = byScene(theme => soundtracks[theme.music]);
