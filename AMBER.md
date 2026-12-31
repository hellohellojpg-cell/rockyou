# RY-20261231-04 追加任务｜豆包，Amber.J 作者供图两张
本任务取代此前旧机器人题图安排。Rock 机串行，读 AGENTS.md，核查最新 main，沿用 feat/ry-20261231-04-contact-music 的 82edb96，独立提交配图。不要改已验收的音乐、联系入口或其他文章。
原件均在 D:\Rockyou网站\文字\Amber-J，1280×768，原样上传 rockyou-media，公共前缀 https://media.rockyou.cn/images/articles/ai-for-itself/ 。
1. amber-j.jpg 112819 字节 SHA256 71B511133F9A2F329E0256F0B4EB2B213F39FDB2E09CAB3CAF0B1CE1C3660E8A → images/articles/ai-for-itself/amber-sky-71b51113.jpg。替换原机器人题图。alt 为「男子仰望星空，远方是城市的轮廓」。
2. 微信图片_20261231155852_5168_6.jpg 46214 字节 SHA256 7C02CD8441D44AB47CFD6D385C5D2A0600DF8D4A63D9ED1BF4E475F0E295AF61 → images/articles/ai-for-itself/amber-hand-7c02cd84.jpg。第四节末段后、第五节「人与机的根本区别」标题前插入正文图，alt 为「金色旷野上，一只巨手从天空伸向独行的人」。不加可见图注。
只能使用 D:\Rockyou网站\DSH\r2-auth\Invoke-R2-Direct.ps1 物理网卡直连。先核对本地哈希和远端对象，仅缺失时用 -Upload -File 原件路径 -Key 对象键。已有相同则复用，冲突或直连失败停止，不回退。两图直连公开验证 200、image/jpeg、字节和摘要后才替换引用。保留原件及旧图备份，新图不进 Git。
恢复 ArticlePage.astro 的统一 mediaUrl 解析，去掉以 author 区分图片来源的特例。三主题均用上述两张，题图 CSS 和 img 同步；沿用文章版心，按 5:3 原比例完整展示，窄屏不裁手或人物，正文图懒加载。全文含标题、引用和标点不变，仅署 Amber.J，不加站主签名。禁止改其他视觉。
Node 24 正式媒体环境构建。核验三主题页面及窄屏两图可解码、旧图无引用、全文无改动，抽查旧文。交回两图验证、预览直链、独立提交 SHA。仅推开发分支，等预览确认，不合 main 不发公告。