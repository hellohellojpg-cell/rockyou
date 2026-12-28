import { mediaUrl } from '../lib/media';
import { asset } from '../lib/build';
import { mv } from './gallery';
import { sortVisuals } from '../lib/visualOrder';

export interface Visual {
  id:string; title:string; type:'image'|'video'; date:string; description?:string; notes?:string; titleArt?:string; edition?:string;
  thumbnail:string; source:string; width:number; height:number;
  featured?:boolean; series?:string; music?:string;
  /** 作品作者；image 类型必须填写，不能自动归属为 ROCKYOU。 */
  author?:string;
  authorCountry?:string;
  authorUrl?:string;
  /** 实际上线时间（ISO 8601）；只用于排序，不随标题或作者修改而改变。 */
  publishedAt?:string;
  /** 人工展示优先级，数值越小越靠前；删除该字段即恢复自动排序。 */
  manualPriority?:number;
  /** 同批次展示顺序，数值越小越靠前。 */
  batchOrder?:number;
  /** 素材批次。 */
  batch?:string;
  /** 作品来源（内部记录，不展示）。 */
  provenance?:string;
}
const preview = (key:string) => asset('/gallery/visual/'+key+'-preview.webp');
const valley = (key:string) => asset(mediaUrl('/images/themes/cloud-valley/'+key+'.webp'));
const guangyin = (key:string) => asset(mediaUrl('/images/guangyin/20261228/'+key+'.webp'));

// `date` 是作品页显示的日期；`publishedAt` 才是排序用的实际上线时间。
// 历史光印作品的上线时间未单独登记，因此按本数组中既有顺序保持稳定。
const listedVisuals: Visual[] = [
  {id:'feng',title:'风还是那阵风 · 摇滚版 MV',type:'video',date:'2026-12-26',
    titleArt:asset('/gallery/feng-title.png'),edition:'摇滚版 MV',thumbnail:preview('sunset'),source:mv,width:1254,height:705,featured:true,music:'feng'},
  {id:'cloud-valley',title:'云谷远眺',type:'image',date:'2026-12-22',series:'云谷巨构',author:'ROCKYOU',
    description:'从草坡望向云谷，远处的高架桥细得像一条线。',thumbnail:preview('home'),source:valley('home'),width:1672,height:941},
  {id:'walker',title:'黄昏行者',type:'image',date:'2026-12-26',author:'ROCKYOU',
    description:'山脊上的人停下脚步，最后一束光落在帽檐上。',thumbnail:preview('walker'),source:asset('/gallery/visual/walker.webp'),width:1774,height:887},
  {id:'viaduct',title:'雾谷高架桥',type:'image',date:'2026-12-26',series:'云谷巨构',author:'ROCKYOU',
    description:'高架桥绕过山坡，另一端消失在白雾里。',thumbnail:preview('5'),source:asset('/gallery/5.webp'),width:1931,height:814,featured:true},
  {id:'gate',title:'巨墙之下',type:'image',date:'2026-12-22',series:'云谷巨构',author:'ROCKYOU',
    description:'从行者的身高出发，量一量巨墙，也量一量墙外的天空。',thumbnail:preview('welcome'),source:valley('welcome'),width:1672,height:941},
  {id:'hills',title:'青绿山丘',type:'image',date:'2026-12-26',author:'ROCKYOU',
    description:'云影掠过草地，明暗交替勾出山丘的起伏。',thumbnail:preview('hills'),source:asset('/gallery/visual/hills.webp'),width:1774,height:887},
  {id:'frame',title:'世界的取景框',type:'image',date:'2026-12-27',series:'云谷巨构',author:'ROCKYOU',
    description:'站在山巅，让巨大的混凝土方框收进一片远山。',thumbnail:preview('world-frame'),source:asset('/gallery/world-frame.webp'),width:1930,height:815},
  {id:'columns',title:'仰望云谷巨构',type:'image',date:'2026-12-26',series:'云谷巨构',author:'ROCKYOU',
    description:'从桥下仰望，光穿过一排排长满青苔的桥墩。',thumbnail:preview('columns'),source:asset('/gallery/visual/columns.webp'),width:1774,height:887},
  {id:'wind',title:'风经过的地方',type:'image',date:'2026-12-27',author:'ROCKYOU',
    description:'一本摊开的书，一页被山风翻起的纸。',thumbnail:preview('wind'),source:asset('/gallery/wind.webp'),width:1931,height:814},
  {id:'stairs',title:'时间的阶梯',type:'image',date:'2026-12-27',author:'ROCKYOU',
    description:'沿着石阶向上走，夕阳把每一级台阶的影子拉长。',thumbnail:preview('stairs'),source:asset('/gallery/stairs.webp'),width:1931,height:814},
  // 20261228 批次：publishedAt 与 batchOrder 由集中排序读取。
  {id:'rockyou-goldfish-tower',title:'透明伞少女与金鱼塔',type:'image',date:'2026-12-28',author:'ROCKYOU',
    thumbnail:guangyin('rockyou-goldfish-tower-thumb'),source:guangyin('rockyou-goldfish-tower'),width:1774,height:887,
    publishedAt:'2026-12-28',batch:'20261228',batchOrder:1,
    provenance:'素材批次 20261228；原始文件：透明伞少女与金鱼塔.png；网站所有者提供'},
  {id:'simon-the-labyrinth',title:'The Labyrinth',type:'image',date:'2026-12-28',author:'Simon Stålenhag',authorCountry:'瑞典',authorUrl:'https://simonstalenhag.se/',
    thumbnail:guangyin('simon-the-labyrinth-thumb'),source:guangyin('simon-the-labyrinth'),width:2880,height:2880,
    publishedAt:'2026-12-28',batch:'20261228',batchOrder:2,
    provenance:'素材批次 20261228；原始文件：Simon Stålenhag-The Labyrinth.jpg；网站所有者提供；著作权归作者所有'},
  {id:'simon-the-mascot',title:'The Mascot',type:'image',date:'2026-12-28',author:'Simon Stålenhag',authorCountry:'瑞典',authorUrl:'https://simonstalenhag.se/',
    thumbnail:guangyin('simon-the-mascot-thumb'),source:guangyin('simon-the-mascot'),width:1920,height:1920,
    publishedAt:'2026-12-28',batch:'20261228',batchOrder:3,
    provenance:'素材批次 20261228；原始文件：Simon Stålenhag-The Mascot.jpg；网站所有者提供；著作权归作者所有'},
];

function validateVisuals(items: readonly Visual[]) {
  const ids = new Set<string>();
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`光印数据存在重复编号：${item.id}`);
    ids.add(item.id);
    if (item.type === 'image' && !item.author?.trim()) throw new Error(`光印作品 ${item.id} 必须据实填写作者`);
    if (item.authorUrl && !/^https:\/\//.test(item.authorUrl)) throw new Error(`光印作品 ${item.id} 的作者官网必须使用 HTTPS`);
    if (item.publishedAt && !Number.isFinite(Date.parse(item.publishedAt))) throw new Error(`光印作品 ${item.id} 的 publishedAt 无效`);
    if (item.manualPriority !== undefined && !Number.isFinite(item.manualPriority)) throw new Error(`光印作品 ${item.id} 的 manualPriority 无效`);
    if (item.batchOrder !== undefined && !Number.isFinite(item.batchOrder)) throw new Error(`光印作品 ${item.id} 的 batchOrder 无效`);
    if ((item.batch === undefined) !== (item.batchOrder === undefined)) throw new Error(`光印作品 ${item.id} 的 batch 与 batchOrder 必须同时填写`);
    if (item.batch !== undefined && !item.publishedAt) throw new Error(`光印作品 ${item.id} 的批次作品必须填写 publishedAt`);
  }
}

validateVisuals(listedVisuals);
export const visuals: Visual[] = sortVisuals(listedVisuals);
