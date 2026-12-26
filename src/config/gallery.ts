import { mediaUrl } from '../lib/media';

export const sections = [
  { id:'music', name:'音乐', frames:[6,7,8] },
  { id:'film', name:'光影', frames:[9,10,11] }
] as const;
export const works = [
  { slug:'feng', title:'风还是那阵风', music:'摇滚版 · 民谣版', film:'摇滚版 MV' }
];
export const localDemo = import.meta.env.PUBLIC_IC_DEMO === '1' && !import.meta.env.PUBLIC_MEDIA_BASE;
const source = (path?: string) => path ? mediaUrl(path) : '';
export const tracks = {
  rock: { mp3: localDemo ? '/demo/rock.mp3' : source(import.meta.env.PUBLIC_FENG_ROCK), wav:source(import.meta.env.PUBLIC_FENG_ROCK_WAV) },
  folk: { mp3: localDemo ? '/demo/folk.mp3' : source(import.meta.env.PUBLIC_FENG_FOLK), wav:source(import.meta.env.PUBLIC_FENG_FOLK_WAV) }
};
const movie = import.meta.env.PUBLIC_FENG_MV;
export const mv = movie?.endsWith('/feng_rock_mv_v3.mp4') ? source(movie) : '';
