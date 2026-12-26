import { mediaUrl } from '../lib/media';

export const sections = [
  { id:'music', name:'音乐', frames:[6,7,8] },
  { id:'film', name:'光影', frames:[9,10,11] }
] as const;
export const works = [
  { slug:'feng', title:'风还是那阵风', music:'摇滚版 · 民谣版', film:'摇滚版 MV' }
];
// Interim sleeves from the approved archive frames. Replace cover URLs independently.
function track(id: string, cover: string) {
  return {
    mp3: mediaUrl('/audio/works/feng/feng-'+id+'.mp3'),
    wav: mediaUrl('/audio/works/feng/feng-'+id+'.wav'),
    cover, temporaryCover: true,
  };
}
export const tracks = {
  rock: track('rock','/gallery/6.webp'),
  folk: track('folk','/gallery/8.webp'),
};
export const mv = mediaUrl('/video/works/feng/feng-rock-mv-v3.mp4');
