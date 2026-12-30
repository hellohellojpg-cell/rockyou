# RY-20261230-02 ｜ Rock 端 DSH 串行上架两件作品
先读 AGENTS.md。基线 9d7cfcc86a9b0d7fe3578aaf3e6fad382d969d1c，fetch 后从最新 origin/main 独立工作树开 feat/ry-20261230-02。交接分支不合入。只做下列两件事，各一个提交。原件以 Rock 项目根目录相对路径定位。沿用本机 R2 授权，不输出凭据，不覆盖不同内容的同名对象，资源仅进 rockyou-media，源文件、私有路径及状态不入 Git。

## 1 光影 → 影像 ｜ 潮汐 · MV
- 素材/音乐/潮汐/潮汐定版.mp4，1080×1080，30fps，约 03:30，280322924 字节。原片上传 video/works/tides/tides.mp4，保留音画与字幕，不转码。三张 PNG 按文件尾号 1、2、3 转正方形 WebP 至 images/works/tides/，保留图中原字。
- src/config/visual.ts 新增 video，id tides，按实际上架日最新在前。复用 film 与 Cinema，第一张蓝紫水球作卡片及播放前海报。方形完整呈现，避免裁标题、字幕及变形。详情播放器下沿用现有排版展示三张方图，水球、红日拼贴、月下海岸依次一排，窄屏可横滑。无额外轮播、虚构手记、光印重复条目或音乐链接。仅按需改相关模板和局部样式。保留 feng 原样，不改播放器逻辑。
- 验证影像两部可分别进入，播放、拖动、BGM 互斥、返回正常，视频 Range 返回 206。

## 2 手作 → 实验项目 ｜ 证书拾页
- 取 CQC-Desk/证书拾页/ 内定稿。仅上传 ROCKYOU-CertPages-0.9.0-win64.zip 至 downloads/handcraft/cert-pages/，22060452 字节，SHA256 ceaa1b2a79fa577e46ea0f698e6772862f8fee6a00e9c9096b924c368298eed8。下载使用 https://media.rockyou.cn 对应直链。不得另传 HTML、脚本、JSON、截图或改包。
- handcraft.preview.json 仅作文案来源。src/config/handcraft.ts 用 cert-pages、03、experiments，封面沿用字卡，标识改 EXPERIMENTS，Windows x64 · 试用版 0.9.0。按实际日期填 firstOnline，遵循既有排序。详情介绍直接展示「写在前面」及 summary 原文三段，接「使用说明」和 instructions 四步及提醒，保留 index.html 的本地记录、无查询核验及独立工具声明。避免重复折叠、长前言挤入列表或展示内部文件名。
- 仅为实验类字卡允许空截图，空时不渲染截图区与灯箱。其他作品校验和视觉不动。核对分类、详情、ZIP 下载哈希及原两件作品正常。

## 完成即停
构建一次，检查三主题路由，桌面和手机各抽查两项详情。回传候选 SHA、预览入口、R2 路径与验证、改前改后及访客影响、未验证项和脱敏报告位置。发布负责人依 AGENTS.md prepare，交 GPT 拟公告及用户预览确认。未获确认不推 main、不发公告。任一项受阻先交另一项，不扩项。