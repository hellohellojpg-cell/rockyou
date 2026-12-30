import { mediaUrl } from '../lib/media';
import { asset } from '../lib/build';
import fengWave from './feng-wave.json';

export interface NotePara { text: string; strong?: boolean }
export interface VersionDef {
  /** 版本标识；单版本用 'main' */
  id: string;
  /** 版本按钮文案；空字符串表示单版本，不渲染切换按钮 */
  name: string;
  mp3: string;
  wav?: string;
  duration: number;
  wave: number[];
  /** 对应 LRC 文件主体（src/lyrics/<lyricFile>.lrc） */
  lyricFile: string;
  /** 双版本手记配图（可选，feng 保留） */
  noteImage?: string;
  noteAlt?: string;
  /** 双版本手记正文（保留 feng 现有 HTML 硬换行） */
  noteHtml?: string;
}
export interface WorkDef {
  slug: string;
  title: string;
  /** 副标题，展示在标题下 */
  music: string;
  /** MV 横幅文案；缺省不显示横幅 */
  filmLabel?: string;
  banner?: string;
  cover: string;
  label: string;
  label2?: string;
  titleArt?: string;
  /** 唱片侧标编号；缺省不显示 */
  sideCode?: string;
  reverse?: 'road' | 'coast' | 'sand';
  lyricFile: string;
  originalFile: string;
  /** 关联影像（visual id），用于 MV 互链 */
  mvFilm?: string;
  /** 手记栏角标（feng 双版本用）；缺省不显示 */
  noteEdition?: string;
  /** 单版本手记正文（按段落与强调保留） */
  noteParagraphs?: NotePara[];
  versions: VersionDef[];
}

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const sections = [
  { id:'music', name:'音乐', frames:[6,7,8] },
  { id:'film', name:'光影', frames:[9,10,11] }
] as const;

export const works: WorkDef[] = [
  {
    slug: 'feng',
    title: '风还是那阵风',
    music: '摇滚版 · 民谣版',
    filmLabel: '观看摇滚版 MV',
    cover: asset(base + '/gallery/sunset.webp'),
    label: asset(base + '/gallery/rock-label.webp'),
    label2: asset(base + '/gallery/folk-label.webp'),
    titleArt: asset(base + '/gallery/feng-title.png'),
    sideCode: 'RY-001', reverse: 'road',
    lyricFile: 'rock',
    originalFile: 'feng',
    mvFilm: 'feng',
    noteEdition: 'SIDE A / ROCK',
    versions: [
      {
        id: 'rock', name: '摇滚版', lyricFile: 'rock',
        mp3: mediaUrl('/audio/works/feng/feng-rock.mp3'),
        wav: mediaUrl('/audio/works/feng/feng-rock.wav'),
        duration: 318.52, wave: fengWave.rock,
        noteImage: asset(base + '/gallery/rock-note.jpg'),
        noteAlt: '公路旁的行人与汽车',
        noteHtml: '<p>开始听的时候，摇滚版辨识度高，<br/>觉得很好听，身子也在跟着晃。</p>',
      },
      {
        id: 'folk', name: '民谣版', lyricFile: 'folk',
        mp3: mediaUrl('/audio/works/feng/feng-folk.mp3'),
        wav: mediaUrl('/audio/works/feng/feng-folk.wav'),
        duration: 328, wave: fengWave.folk,
        noteImage: asset(base + '/gallery/folk-note.jpg'),
        noteAlt: '窗边远望的人',
        noteHtml: '<p>后面再听民谣版，故事性更强，<br/>各种细节处理得很到位，<br/>有种人生过目的感觉。</p>',
      },
    ],
  },
  {
    slug: 'thank-you', sideCode: 'RY-003', reverse: 'sand',
    banner: mediaUrl('/images/works/thank-you/NO03-banner.webp'),
    title: '谢谢你的爱 谢谢你的No',
    music: 'MP3 · WAV',
    filmLabel: '观看影像',
    cover: mediaUrl('/images/works/thank-you/thank-you-cover-5e2fc54af7e3.webp'),
    label: mediaUrl('/images/works/thank-you/thank-you-label-ccc6aabbe6db.webp'),
    lyricFile: 'thank-you',
    originalFile: 'thank-you',
    mvFilm: 'thank-you',
    noteParagraphs: [
      { text: '开始是看到王国维的诗，觉得很美，于是扩展开来，写了这首歌。' },
      { text: '不过，这可不是情歌。' },
      { text: '虽然是谢谢你的爱，其实重点是后一句——' },
      { text: '谢谢你的 NO。', strong: true },
      { text: '成全了我，也放过了你。' },
    ],
    versions: [
      {
        id: 'main', name: '', lyricFile: 'thank-you',
        noteImage: mediaUrl('/images/works/thank-you/NO03-note-hat.webp'),
        noteAlt: '云上露天影院的红椅上留着黑帽',
        mp3: mediaUrl('/audio/works/thank-you/thank-you.mp3'),
        wav: mediaUrl('/audio/works/thank-you/thank-you.wav'),
        duration: 66.0,
        wave: [8,11,13,13,42,65,52,54,55,42,26,35,44,61,50,58,49,47,37,44,62,41,29,42,52,34,47,76,55,43,85,79,47,34,78,79,69,76,67,87,83,87,56,93,79,86,66,49,43,34,37,77,72,84,72,85,74,87,78,66,58,90,83,82,77,82,74,32,35,46,76,72,83,85,86,67,86,82,86,74,87,70,87,86,100,92,83,24,17,13],
      },
    ],
  },
  {
    slug: 'tides', sideCode: 'RY-002', reverse: 'coast',
    banner: mediaUrl('/images/works/tides/TIDE-banner.webp'),
    filmLabel: '观看影像',
    title: '潮汐',
    music: 'MP3 · WAV',
    cover: mediaUrl('/images/works/tides/tides-cover-f9e02971fdd2.webp'),
    label: mediaUrl('/images/works/tides/tides-label-29c24777331d.webp'),
    lyricFile: 'tides',
    originalFile: 'tides',
    mvFilm: 'tides',
    noteParagraphs: [
      { text: '严格来说，这是我创作的第一首歌。' },
      { text: '相当惊诧，音乐还能这么做！' },
      { text: '我写出了词，然后定好动机、节奏、副歌、高潮，甚至是钩子和转折。还能融进各种我喜欢的元素，雷鬼、小号、空灵、Pop……各种各种融合。' },
      { text: '由此一发不可收。' },
      { text: '爱这个世界吧，一切都有可能。', strong: true },
    ],
    versions: [
      {
        id: 'main', name: '', lyricFile: 'tides',
        noteImage: mediaUrl('/images/works/tides/TIDE-note-v2.webp'),
        noteAlt: '戴黑帽的短发人物',
        mp3: mediaUrl('/audio/works/tides/tides.mp3'),
        wav: mediaUrl('/audio/works/tides/tides.wav'),
        duration: 210.0,
        wave: [35,37,47,34,45,56,37,54,42,41,69,83,75,73,82,80,59,72,88,66,76,74,71,84,50,82,86,89,82,93,85,91,84,93,87,68,75,85,85,85,89,75,75,72,79,54,70,95,70,71,71,72,69,75,84,96,100,88,97,94,96,92,92,97,91,86,93,86,95,98,95,86,87,94,95,90,93,95,89,97,92,90,48,44,44,44,37,47,19,8],
      },
    ],
  },
];

export const mv = mediaUrl('/video/works/feng/feng-rock-mv-v3.mp4');
