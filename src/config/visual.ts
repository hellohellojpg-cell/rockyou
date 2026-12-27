import { mediaUrl } from '../lib/media';
import { asset } from '../lib/build';
import { mv } from './gallery';

export interface Visual {
  id:string; title:string; type:'image'|'video'; date:string; description?:string; notes?:string; titleArt?:string; edition?:string;
  thumbnail:string; source:string; width:number; height:number;
  featured?:boolean; series?:string; music?:string;
}
const preview = (key:string) => asset('/gallery/visual/'+key+'-preview.webp');
const valley = (key:string) => asset(mediaUrl('/images/themes/cloud-valley/'+key+'.webp'));

// Display order follows this list. Dates are first publication on the site.
export const visuals: Visual[] = [
  {id:'feng',title:'风还是那阵风 · 摇滚版 MV',type:'video',date:'2026-12-26',
    titleArt:asset('/gallery/feng-title.png'),edition:'摇滚版 MV',thumbnail:preview('sunset'),source:mv,width:1254,height:705,featured:true,music:'feng'},
  {id:'cloud-valley',title:'云谷远眺',type:'image',date:'2026-12-22',series:'云谷巨构',
    description:'从草坡望向云谷，远处的高架桥细得像一条线。',thumbnail:preview('home'),source:valley('home'),width:1672,height:941},
  {id:'walker',title:'黄昏行者',type:'image',date:'2026-12-26',
    description:'山脊上的人停下脚步，最后一束光落在帽檐上。',thumbnail:preview('walker'),source:asset('/gallery/visual/walker.webp'),width:1774,height:887},
  {id:'viaduct',title:'雾谷高架桥',type:'image',date:'2026-12-26',series:'云谷巨构',
    description:'高架桥绕过山坡，另一端消失在白雾里。',thumbnail:preview('5'),source:asset('/gallery/5.webp'),width:1931,height:814,featured:true},
  {id:'gate',title:'巨墙之下',type:'image',date:'2026-12-22',series:'云谷巨构',
    description:'从行者的身高出发，量一量巨墙，也量一量墙外的天空。',thumbnail:preview('welcome'),source:valley('welcome'),width:1672,height:941},
  {id:'hills',title:'青绿山丘',type:'image',date:'2026-12-26',
    description:'云影掠过草地，明暗交替勾出山丘的起伏。',thumbnail:preview('hills'),source:asset('/gallery/visual/hills.webp'),width:1774,height:887},
  {id:'frame',title:'世界的取景框',type:'image',date:'2026-12-27',series:'云谷巨构',
    description:'站在山巅，让巨大的混凝土方框收进一片远山。',thumbnail:preview('world-frame'),source:asset('/gallery/world-frame.webp'),width:1930,height:815},
  {id:'columns',title:'仰望云谷巨构',type:'image',date:'2026-12-26',series:'云谷巨构',
    description:'从桥下仰望，光穿过一排排长满青苔的桥墩。',thumbnail:preview('columns'),source:asset('/gallery/visual/columns.webp'),width:1774,height:887},
  {id:'wind',title:'风经过的地方',type:'image',date:'2026-12-27',
    description:'一本摊开的书，一页被山风翻起的纸。',thumbnail:preview('wind'),source:asset('/gallery/wind.webp'),width:1931,height:814},
  {id:'stairs',title:'时间的阶梯',type:'image',date:'2026-12-27',
    description:'沿着石阶向上走，夕阳把每一级台阶的影子拉长。',thumbnail:preview('stairs'),source:asset('/gallery/stairs.webp'),width:1931,height:814},
];
