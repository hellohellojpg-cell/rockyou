import { readFileSync } from 'node:fs';
import published from './bgm.json';
import { mediaUrl } from '../lib/media';

const preview = process.env.BGM_LOCAL_PREVIEW === '1';
if (preview && (process.env.CI || process.env.PUBLIC_MEDIA_BASE)) throw Error('Local BGM preview only');
const tracks: typeof published = preview
  ? JSON.parse(readFileSync('node_modules/.bgm/tracks.json', 'utf8'))
  : published;
if (!tracks.length || new Set(tracks.map((t) => t.id)).size !== tracks.length)
  throw Error('Invalid BGM playlist');
export const themeMusic = tracks.map(({ id, title, path }) => ({
  id,
  title,
  src: mediaUrl('/' + path),
}));
