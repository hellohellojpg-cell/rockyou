# ROCKYOU

个人站的 Astro 工作区。正式站点位于 <https://rockyou.cn/>（根路径）。欢迎页及首页支持按主题配套，默认使用云谷遗迹。

- `src/config/exhibits.ts` 保存布展配置与图片登记。主题与首页的对应关系由 `src/config/welcomeEditions.ts` 管理。
- `src/config/updates.ts` 是更新日志的权威数据源：个人文章不会自动进入这里。首页只展示最新两条，更早的记录按年份归档。
- `src/content/articles/` 保存文章（Astro content collection，MDX）。原始文章另存于 `src/content/articles/_source/`。
- `src/config/articleThemes.ts` 管理文章配图分组（valley / dusk / moon → valley / dusk）；颜色由全站配色体系决定，不在这里切换。
- `src/config/colorSchemes.ts` 把三个欢迎场景映射到两套全站配色：`valley` → `cloud-valley`，`dusk` 与 `moon` → `warm-valley`。页面通过 `<html data-color-scheme="…">` 应用。
- `src/styles/themes.css` 保存两套全局 Design Tokens（云谷遗迹独立配色 A；山谷余晖与月夜共享配色 B）及字体、字标变量；所有组件颜色引用这里，不再各自硬编码。
- `src/styles/article.css` 保存 Design Reference A 的文章版式与统一文章组件样式，不定义颜色取值。
- `src/components/` 保存首屏、精选、近期更新等可复用模块。
- `src/pages/review/` 提供阶段验收页面。
- `public/images/` 保存首页临时图片。现有参考图来自首页概念图。换用独立图片时，在布展配置登记文件名即可，crop 字段只用于现有参考图。
- `public/fonts/misans/` 保存文章阅读页使用的 MiSans VF 网页字体，来源与许可见该目录的 `NOTICE.txt`。
- `public/audio/` 与 `public/images/` 中的媒体默认同源发布；构建时设置 `PUBLIC_MEDIA_BASE` 可切换媒体基础地址（例如 `https://media.rockyou.cn/`），留空则回退到站点同源资源。背景音乐、主题/展陈图片和文章配图统一经 `src/lib/media.ts` 生成地址；字体与 favicon 继续由站点自身发布。

从工程目录运行 `npm ci` 和 `npm run dev`。访问终端显示的本地地址，在 `/review/rock/` 和 `/review/music/` 之间切换。运行 `npm run build` 可生成 `dist/`。


## 欢迎页

首次从根地址进入会看到欢迎页。点击「进入个人站」后进入 `/home/`，同一浏览器下次访问根地址会直接进入首页。在 `/welcome/` 可返回当前欢迎页，底部可切换云谷遗迹、山谷余晖和蓝色月夜。通过 `src/config/welcomeEditions.ts` 的 `activeWelcome` 更换首次进入时显示的版本。新版本可登记独立的 Astro 页面组件，自行实现全页布局、效果和交互。像素场景的配色在 `src/config/welcome.ts`，每套欢迎场景通过 homeExhibit 关联对应的首页。

## 素材存放

云谷遗迹的公开 WebP 位于 public/images/themes/cloud-valley/。原始 PNG 在本地工程旁的独立素材库 ../rockyou网站素材/云谷遗迹/原始素材/，用于保留原始画质和后续制作。该素材库在当前 Git 仓库之外。

主题音乐在 public/audio/cloud-valley/，由 src/config/themeMusic.ts 配置。当前只有云谷遗迹的两首音乐，三个欢迎场景共用：欢迎页模板使用 `welcome.mp3`，所有内页模板（首页、文章、更新、review）使用 `home.mp3`。播放器现在覆盖全部模板，不再区分欢迎页与内页是否渲染。原始音乐与图片一同保存在独立素材库。

## 文章与更新

文章使用同一套模板与同一套全站配色规则：`/articles/<scene>/` 是列表，`/articles/<scene>/<slug>/` 是详情。`valley`（云谷遗迹）使用独立配色 A；`dusk`（山谷余晖）与 `moon`（蓝色月夜）共享配色 B，只在欢迎页保留各自背景图与氛围。根地址 `/articles/`、`/updates/` 默认使用 `activeWelcome` 场景。将来增加主题时，在 `welcomeEditions.ts` 增加场景，并在 `colorSchemes.ts` 补上映射；若需要新背景或配图，再调整欢迎页与 `articleThemes.ts`。

新增文章：在 `src/content/articles/` 放一个 MDX 文件，frontmatter 包含 `title`、`category`、`publishedAt`（发布日期）、可选的 `subtitle`、`eventDate`（事件日期，显示在标题后）、`eventLabel` / `eventSubtitle`（事件日期说明，可选）、`excerpt`（可选，用于文章列表摘要）、`coverAlt` 与 `themeImageMapping`（按文章配图分组列出配图）。配图放 `public/images/articles/<slug>/<theme>/`。正文中用 `<section class="article-section">` + `<h2><span class="section-number">01</span>…</h2>` 组织章节，`<aside class="article-questions">` 放问题，`<ArticleStatement>` 放独立重点句，`<blockquote class="article-highlight">` 放转折强调区，`<ArticleFigure name="…" alt="…" />` 插入图片，`<ArticleCoda>` 收束结尾。原始 .txt 原稿保存在 `_source/`。

新增更新：在 `src/config/updates.ts` 的 `updateEntries` 追加一条，最新两条与历史归档会自动重算。更新详情/归档页同样按场景生成：`/updates/<scene>/` 与 `/updates/<scene>/<slug>/`。
