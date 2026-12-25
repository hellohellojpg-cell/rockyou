# ROCKYOU

个人站的 Astro 工作区。欢迎页及首页支持按主题配套，默认使用云谷遗迹。

- `src/config/exhibits.ts` 保存布展配置与图片登记。主题与首页的对应关系由 `src/config/welcomeEditions.ts` 管理。
- `src/config/updates.ts` 是更新日志的权威数据源：个人文章不会自动进入这里。首页只展示最新两条，更早的记录按年份归档。
- `src/content/articles/` 保存文章（Astro content collection，MDX）。原始文章另存于 `src/content/articles/_source/`。
- `src/config/articleThemes.ts` 把欢迎场景（valley / dusk / moon）映射到文章阅读主题；`src/styles/article.css` 保存两套 `--article-*` token 与统一文章模板。
- `src/styles/themes.css` 保存主题配色、字号、字体及共用 ROCKYOU 字标样式。
- `src/components/` 保存首屏、精选、近期更新等可复用模块。
- `src/pages/review/` 提供阶段验收页面。
- `public/images/` 保存首页临时图片。现有参考图来自首页概念图。换用独立图片时，在布展配置登记文件名即可，crop 字段只用于现有参考图。
- `public/fonts/misans/` 保存文章阅读页使用的 MiSans VF 网页字体，来源与许可见该目录的 `NOTICE.txt`。

从工程目录运行 `npm ci` 和 `npm run dev`。访问终端显示的本地地址，在 `/review/rock/` 和 `/review/music/` 之间切换。运行 `npm run build` 可生成 `dist/`。


## 欢迎页

首次从根地址进入会看到欢迎页。点击「进入个人站」后进入 `/home/`，同一浏览器下次访问根地址会直接进入首页。在 `/welcome/` 可返回当前欢迎页，底部可切换云谷遗迹、山谷余晖和蓝色月夜。通过 `src/config/welcomeEditions.ts` 的 `activeWelcome` 更换首次进入时显示的版本。新版本可登记独立的 Astro 页面组件，自行实现全页布局、效果和交互。像素场景的配色在 `src/config/welcome.ts`，每套欢迎场景通过 homeExhibit 关联对应的首页。

## 素材存放

云谷遗迹的公开 WebP 位于 public/images/themes/cloud-valley/。原始 PNG 在本地工程旁的独立素材库 ../rockyou网站素材/云谷遗迹/原始素材/，用于保留原始画质和后续制作。该素材库在当前 Git 仓库之外。

主题音乐在 public/audio/cloud-valley/，由 src/config/themeMusic.ts 配置。原始音乐与图片一同保存在独立素材库。

## 文章与更新

文章使用同一套模板，按当前欢迎场景切换阅读配色：`/articles/<scene>/` 是列表，`/articles/<scene>/<slug>/` 是详情；`valley` 对应云谷遗迹，`dusk` 对应山谷余晖，`moon` 暂复用山谷余晖的暖色阅读主题。根地址 `/articles/`、`/updates/` 默认使用 `activeWelcome` 场景。将来增加主题时，在 `welcomeEditions.ts` 增加场景，并在 `articleThemes.ts` 和 `article.css` 补上映射与 token 即可。

新增文章：在 `src/content/articles/` 放一个 MDX 文件，frontmatter 包含 `title`、`category`、`publishedAt`（发布日期）、可选的 `subtitle`、`eventDate`（事件日期，显示在标题前）、`excerpt`、`coverAlt` 与 `themeImageMapping`（按文章阅读主题列出配图）。配图放 `public/images/articles/<slug>/<theme>/`。正文中用 `<ArticleFigure name="…" alt="…" />` 插入随主题切换的图片；强调句可用 `**…**` 或 `<ArticleStatement>`，结尾可用 `<ArticleCoda>`。原始 .txt 原稿保存在 `_source/`。

新增更新：在 `src/config/updates.ts` 的 `updateEntries` 追加一条，最新两条与历史归档会自动重算。更新详情/归档页同样按场景生成：`/updates/<scene>/` 与 `/updates/<scene>/<slug>/`。
