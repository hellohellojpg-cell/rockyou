# RY-20261230-03A · Rock → Ic 交接状态（ROCK-STATUS）

> 本文件为脱敏交接清单，供 Ic 端接手。不含凭据、私有状态、本机绝对路径与未公开原件。
> 任务基线、分支、候选 SHA 以本文件为准；开发分支未合 main、未上线、未发公告。

## 1. 版本与分支

| 项 | 值 |
| --- | --- |
| 仓库 | hellohellojpg-cell/rockyou（https://github.com/hellohellojpg-cell/rockyou.git） |
| 基线 origin/main | `b2a32ffc3834865527fe7dbf6455ddb628198951` |
| 开发分支 | `feat/ry-20261230-03a` |
| 开发分支候选 SHA（远端已核对） | `3eaab0bf7c7746bceca5148d835fe9481197ec31` |
| 交接分支 | `handoff/RY-20261230-03`（本文件落在此分支） |
| 交接分支 HEAD | `4399d1f289e9b8bea27e1af743d70981de4df1a5` |
| 工作树状态 | 干净；无未提交源码、无未跟踪必要文件；忽略项仅 `.astro/`、`dist/`、`node_modules/`；无 `.env` / 凭据 |
| 本轮是否产生新提交 | 否。无源码变更，未造空提交；开发分支远端 HEAD 与本地一致 |

Ic 接手：fetch 后核对候选完整 SHA `3eaab0b…`，从该 A 提交另开 `feat/ry-20261230-03b`；不要假设 Rock 本机 localhost 可用。

## 2. 本轮已完成（已提交于 3eaab0b）

两首单版本音乐作品与一部独立影像已接入站点，A 阶段构建通过（108 个 HTML）。

| slug | 标题 | 备注 |
| --- | --- | --- |
| `thank-you` | 谢谢你的爱 谢谢你的No | MP3 / WAV，影像 id `thank-you` |
| `tides` | 潮汐 | MP3 / WAV，影像 id `tides` |

A 阶段改动源码（供 Ic 续作定位）：

- `src/config/gallery.ts`（works / versions / mvFilm / 手记段落）
- `src/config/visual.ts`（影像清单与互链）
- `src/components/Cinema.astro`（影像页与去听音乐互链）
- `src/lib/galleryPlayer.ts`（按作品配置泛化播放器）
- `src/pages/music-cinema/[scene]/[...path].astro`（音乐详情页）
- `src/pages/music/[scene]/index.astro`（列表页）
- `src/styles/gallery.css`
- `src/lyrics/thank-you.lrc` / `thank-you.txt`、`src/lyrics/tides.lrc` / `tides.txt`

既有作品（《风还是那阵风》摇滚 / 民谣双版本）、既有音频、歌词、手记配图与 MV 链接全部保留；版本切换、A/B 面、双歌词、手记配图切换实测正常。BGM 互斥沿用既有自动忙态检测，未改 BGM 代码。

## 3. R2 资源清单（公开基址 `https://media.rockyou.cn/`）

### 3.1 本轮之前已上传、本轮复核 200（不重复上传）

| 路径 | 大小（字节） | 校验 |
| --- | --- | --- |
| `/audio/works/thank-you/thank-you.mp3` | 1,503,444 | 200，Content-Length 一致 |
| `/audio/works/thank-you/thank-you.wav` | 12,673,388 | 200，Content-Length 一致 |
| `/audio/works/tides/tides.mp3` | 8,401,965 | 200，Content-Length 一致 |
| `/audio/works/tides/tides.wav` | 40,320,044 | 200，Content-Length 一致 |
| `/video/works/thank-you/thank-you.mp4` | 100,096,038 | 200，video/mp4，1080×1086，66.037s，Range 206 已验 |
| `/images/works/thank-you/cover.webp` | 54,362 | 200，image/webp |
| `/images/works/thank-you/label.webp` | 3,052 | 200，image/webp |
| `/images/works/thank-you/thumb.webp` | 4,802 | 200，image/webp |
| `/images/works/tides/label.webp` | 12,522 | 200，image/webp |
| `/images/works/tides/tides-1.webp`、`tides-2.webp`、`tides-3.webp` | 既有对象 | 保留，未重传 |
| `/video/works/tides/tides-web-v1.mp4`、`tides.mp4` | 既有对象 | 保留，本轮未整段复验 |

### 3.2 本轮交接新上传 · 定稿配图与腰封（已验 200，image/webp，字节与本地一致）

| 公开路径 | 大小（字节） | 尺寸 | SHA256 | 用途 |
| --- | --- | --- | --- | --- |
| `/images/works/tides/TIDE-note-v2.webp` | 371,358 | 1822×863 | `eeb7fea3c8934b508d9ffcc40ba21dd9c2d8968b3b887e6fa8835429b3c48265` | 潮汐手记定稿配图（黑帽短发版） |
| `/images/works/thank-you/NO03-note-hat.webp` | 608,520 | 1816×866 | `f74131f6f8ae5b06e17e3de96130c9dbc3bc6c3ce37eb916e8abea73a1809e78` | 谢谢你手记定稿配图（露天影院红椅留黑帽、无人物） |
| `/images/works/tides/TIDE-banner.webp` | 131,058 | 1536×292 | `2bb710e6e2649909d45a78cc4644a57acfb44c785ff1640ee9928e93125bc9c3` | 潮汐观看影像腰封 |
| `/images/works/thank-you/NO03-banner.webp` | 101,632 | 1536×283 | `8fdecf7fd10ee941396326be5f1e715f043606879b2cf5eb679b744d32664c60` | 谢谢你观看影像腰封 |

上传与校验均走 `Invoke-R2-Direct.ps1` 直连；失败即停，未回退 VPN。四张对象 R2 `lsjson --stat --hash` 复核 Size / MimeType 与本地一致。

> 旧稿与拼版 PNG（`TIDE-note.webp`、`NO03-note.webp`、各 `.png` 拼版稿）按 REVISION.md 不上传，未进入 R2。

## 4. 待续作（REVISION.md，代码尚未接入）

本轮暂停在 A 提交状态，下列复修均未落到源码，Ic 续作时以交接分支最新 `REVISION.md`、`NOTES.md`、`ARTWORK.md` 为准。

1. **手记配图绑定**（对应 REVISION 第 1 条）
   - 潮汐 → `/images/works/tides/TIDE-note-v2.webp`；谢谢你 → `/images/works/thank-you/NO03-note-hat.webp`。
   - 配图放在手记标题下、正文前，按原比例完整展示；窄屏核对主体完整。
2. **独立腰封字段**（对应 REVISION 第 1 条）
   - 两条 `*-banner.webp` 为观看影像腰封，作为独立字段绑定，不再从方形封面裁切。
   - 保留原链接、按钮与居中「观看影像」；横幅避免过暗。
3. **手记末段手写体**（对应 REVISION 第 2 条）
   - 谢谢你末段：「成全了我，也放过了你。」；潮汐末段：「爱这个世界吧，一切都有可能。」
   - 按末段定位（last-child / 末段，不能依赖 `strong` 类）；常规字重、独立留白；禁止龙藏体、伪粗体、系统宋体回退；保留签名与定稿正文。
4. **谢谢你主标题两行**（对应 REVISION 第 3 条）
   - 上行「谢谢你的爱」，下行「谢谢你的No」；每行独立不折行，窄屏自适应字号，保留可访问全名。
   - 不改曲目名、下载名、歌词或封面字。
5. **封面与盘标分离**（对应 REVISION 第 4 条 / ARTWORK.md，B 阶段）
   - 两套封套正面与中心盘标尚未分离；现有 R2 临时封面 / 盘标保留原位，待 B 阶段替换。
   - 黑胶翻面与背封交互按 IC.md 留 Ic（B 阶段），本轮不做。

## 5. 素材核对状态（ARTWORK.md）

| 素材 | 状态 |
| --- | --- |
| 潮汐手记图 `TIDE-note-v2.webp` | 已定稿、已传 R2、已验 200 |
| 谢谢你手记图 `NO03-note-hat.webp` | 已定稿、已传 R2、已验 200 |
| 潮汐腰封 `TIDE-banner.webp` | 已定稿、已传 R2、已验 200 |
| 谢谢你腰封 `NO03-banner.webp` | 已定稿、已传 R2、已验 200 |
| RY-002 潮汐之环 封套正面 + 圆盘标 | 未分离；仅有整套样机原稿，未上传 R2，未入 Git |
| RY-003 朱红月门 断线飞鸟 封套正面 + 圆盘标 | 未分离；采用第二稿（月门下开口、人物走向麦田、沙漏飞鸟盘标）；断线月门与猩红黑胶稿弃用 |

封套原稿由中心文件库备份可恢复（文件库编号与 SHA256 见素材主档案），本地工作副本不随 Git / R2 交接。分离素材与公开地址在 B 阶段由授权执行者直连交付；原稿禁止提交 Git。

## 6. 字体风险提示（续作前先确认）

- 站内已加载的 Ma Shan Zheng 子集（`recent-note.ttf`、`visual-verse.ttf`）字形数极少（7 / 14），不覆盖本轮两句末段中文；`quote.ttf` 为龙藏体（Long Cang，本轮禁用）。
- 现有回退链使用楷体 / cursive；续作时回退栈不得落到系统宋体（serif），不得对手写体合成粗体。
- 续作前先在浏览器实测两句末段的实际字体加载与字形覆盖，再定稿样式。

## 7. 构建与预览

- A 阶段构建：108 个 HTML，通过。
- 本地预览（仅 Rock 本机，Ic 端不可访问）：`http://localhost:4321/`；两首详情页当前可访问：
  - `/music-cinema/valley/music/thank-you/`
  - `/music-cinema/valley/music/tides/`
- 注意：当前本机预览为 A 阶段构建，REVISION 第 1–3 条复修尚未应用，预览呈现的是复修前状态。Ic 接手后需重新构建并验收。

## 8. 未验项 / 挂账

- 手机真机未逐一点播（仅按桌面 + 窄屏视口模拟验收）。
- 潮汐 WAV 未整段试听；潮汐作者归属待协调者确认。
- 封套背面、翻面交互属 B 阶段，本轮未验收。
- 既有潮汐视频（`tides-web-v1.mp4` / `tides.mp4`）本轮未整段复验。

## 9. 本地仅存文件说明

- 四张定稿 WebP 的本地工作副本与公开 R2 对象字节一致；R2 已可被 Ic 直接取用，本地副本可清理。
- 封套样机原稿为未公开原件，仅存于本机素材目录并由中心文件库备份；不随 Git / R2 交接。若 Ic 机器无该素材，由协调者通过文件库分发，勿在交接清单里传原件。
- 本机预览服务随机器关闭即停止；不作为跨机可访问交付物。

## 10. 关机结论

源码已提交并推送至开发分支（远端 SHA `3eaab0bf…`），本轮四张定稿 WebP 已上传 R2 并公开可访问，工作树干净、无未保存改动、无待推提交。**可以关机**；本地预览不会延续到 Ic 机器，Ic 需自行构建预览。未合 main、未上线、未发公告。
