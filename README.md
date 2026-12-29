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
- `public/audio/` 与 `public/images/` 中的媒体默认同源发布；构建时设置 `PUBLIC_MEDIA_BASE` 可切换媒体基础地址（例如 `https://media.rockyou.cn/`），留空则回退到站点同源资源。背景音乐、主题/展陈图片、文章配图和手作图片统一经 `src/lib/media.ts` 生成地址；字体与 favicon 继续由站点自身发布。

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

### 系统更新草稿与审核入稿

系统更新（`category: '网站更新'`）走单独的审核链：草稿与内部证据放在仓库外的私有 `--state-dir`（例如任务目录的 `private/`），**不进站点构建、不进 Git**；仓库里的 `src/config/systemUpdates.json` 只保存显式入稿的已审条目。原个人条目仍在 `updates.ts` 的 `personalUpdateEntries` 中原样保留；`updateEntries` 是两者合并，按日期倒序；同日固定为个人条目原顺序在前、系统入稿顺序在后。slug 全局重复、白名单外字段或非法文案会让构建失败（`src/config/systemUpdates.ts`）。

```powershell
# 首次登记已核实发布边界（之后默认 draft 从它到干净 HEAD）
node scripts/updates/cli.mjs init --state-dir <私有目录> --base <已上线提交>

node scripts/updates/cli.mjs draft --state-dir <私有目录>                         # 默认：边界 → 干净 HEAD
node scripts/updates/cli.mjs draft --state-dir <私有目录> --base <SHA> --head <SHA> # 显式范围（要求祖先；历史回放不可入稿）
node scripts/updates/cli.mjs show --state-dir <私有目录> --draft <id> [--json]    # 打印当前指纹；人工改稿后指纹会变
node scripts/updates/cli.mjs import-copy --state-dir <私有目录> --draft <id> --file <人工稿.md|.json>
node scripts/updates/cli.mjs preview --state-dir <私有目录> --draft <id>          # 隔离构建，不写生产数据
node scripts/updates/cli.mjs approve --state-dir <私有目录> --draft <id> --fingerprint <指纹> --confirm
node scripts/updates/cli.mjs verify-release --state-dir <私有目录> --candidate <候选提交> --commit <最终提交>
node scripts/updates/cli.mjs release-record --state-dir <私有目录> --commit <上线提交> --candidate <候选提交> --check-url https://rockyou.cn/version.json
```

- **文案分工（04A）**：程序只提取 base→head 的净变化、去重、排除内部噪声、标注待核项、保存版本/证据；**不自动生成访客文案，也不按路径套用上线模板**。执行 Agent 核对代码与实测并输出内部事实清单；GPT 起草标题/摘要/正文；用户预览后最终确认。净变化里没有可用的分类命中时，人工稿照常通过 `import-copy` 导入。
- `scripts/updates/rules.mjs` 只保留排除项（部署、依赖、文档、测试、日志自身、内部维护）。未排除的净变化文件全部进 `pending-review` 待核工作稿；**空稿不可发布**（`approve` / `preview` 都会拒绝）。同日顺序、个人条目独立、slug 全局唯一与纯文本白名单校验保持不变。
- 可编辑/可导入的人工稿在 `--state-dir/drafts/<id>.md`（或 `--file` 指定 JSON 数组 / `{entries:[...]}` / 同格式 Markdown）。`import-copy` 只接受 6 个白名单字段的合法条目，绑定 `base + head + 文案` 的 `sha256` 指纹并设置 `copyOrigin: manual`；没有导入人工稿的草稿（含旧自动模板草稿）只能回看，不能 `approve`。`show` 会重新解析并显示当前指纹、是否人工改稿。
- `approve` 只在指纹一致、`base` 仍是发布边界、`HEAD` 仍是草稿候选且工作区干净时，才写本地 `src/config/systemUpdates.json`；脚本不执行 commit / push / 部署。改文（Markdown/系统数据）或改代码后旧批准即失效。
- **发布前**（本地提交之后、push 之前）运行 `verify-release`：核对边界→候选、已审指纹/快照、最终 `systemUpdates.json` 的内容等于「边界原数据 + 已审批稿」、原个人历史条目未删改，候选→最终只允许多出 `src/config/systemUpdates.json`；未审批直接加条目、审批后改一句、删历史、候选夹带修改都会被拒绝。没有公告的普通发布路径（无 entered 草稿，数据与历史均未变）可通过。`release-record` 复用同一校验核心，另加线上 `version.json` 核对后才推进边界；任一失败不改边界。
- 隔离预览把草稿条目注入独立 `--outDir` 的 Astro 构建（`ROCKYOU_UPDATE_PREVIEW=1` 仅该子进程生效），普通 `npm run build` 不读取草稿。自测：`npm run updates:test`（临时 Git 仓库与夹具，不碰正式数据；含空稿、未知功能人工稿、改稿后旧批准失效与一致性负例）。
- 不要提交私有 `state-dir`、草稿或证据；如需迁移只迁移脱敏后的 state/发布记录与回退说明。

### 版本检测

`src/components/VersionCheck.astro` 只输出 `rockyou-build` 与检测脚本；`src/pages/version.json.ts` 输出构建版本（`GITHUB_SHA` 优先，否则 `git rev-parse HEAD`）。`src/lib/versionCheck.ts` 会在页面切换、回焦、`pageshow`、可见性变化、`online` 与每 10 分钟检查，60 秒节流、15 秒空闲保护；播放音视频、选字、弹窗、聚焦输入框/展开控件、近期输入时不强刷，安全空闲后带一次性 `_ry` 参数重载并恢复滚动位置。`sessionStorage` 的 `rockyou:upgrade` 记录重试与滚动，`seen` / `latest` 防止旧响应覆盖待更新状态；自然导航到别的构建会作废旧 pending；同一旧版本连续两次被观察到才按「正式回退」接受（单次旧响应不降级）。重试 URL 的 `_rt` 每次递增以绕开上一次部署时差的旧 HTML 缓存。这些键只在标签页会话内有效，不影响站点 HTTP 缓存策略。

## 手作

手作栏目统一入口为 `/handcraft/{scene}/`（`scene` 为 `valley` / `dusk` / `moon`；`/handcraft/` 使用 `activeWelcome`）。页面：精选首页、`/all/` 全部作品、`/software/` `/localization/` `/mods/` `/experiments/` 四个分类、`/handcraft/{scene}/{slug}/` 作品详情。全部作品和分类计数由 `handcraftWorks` 实时汇总，空分类自动显示「浏览已有作品 ↗」。

### 数据在哪里

- **唯一数据源**：`src/config/handcraft.ts`。分类定义 `handcraftCategories`（四个固定分类、编号、中英文名、逐行引言、横幅）；`handcraftAll` 是全部作品卡；作品 `handcraftWorks`（定稿顺序 `mangareader` → `underkeep`）；固定文案 `handcraftCopy`。组件只读 `handcraftWorks` / `handcraftCategories` / helper，不复制文案。
- 页面与路由 helper 在 `src/lib/paths.ts`（`handcraftIndexPath`、`handcraftCollectionPath`、`handcraftWorkPath`）；页面在 `src/pages/handcraft/`；导航入口在 `src/components/SiteHeader.astro` 的「手作」链接。
- 页面外层用 `src/layouts/HandcraftLayout.astro` 包 `SiteLayout`。其中 `html:has(.handcraft) .shell{width:100%}` 与 `.handcraft{width:100%}` 是手作专属的宽度集成修正：`warm-valley` 的 `.shell` 上限（78rem）比 `cloud-valley`（88rem）小，没有这段修正时 dusk/moon 在 1440 会只有 1280 宽；不要删除。
- 展示与放大组件、手作样式在 `src/components/handcraft/` 与 `src/styles/handcraft.css`（WorkBuddy 负责；样式的龙藏体只用于分类横幅引言）。
- 定稿图片的源文件保留在 `public/images/handcraft/`（横幅 `categories/`：`software.png` `localization.png` `mods.png` `experiments.png` `all.png`；首图 `hero.png`；详情截图 `screenshots/`）；线上经 `mediaUrl()` 使用 `https://media.rockyou.cn/images/handcraft/...` 原 key 加 `?v=` 版本。图片字节不得随意替换或压缩；「保留定稿图序，不自动追加或替换」。
- `题图/木偶初醒，蝶落指尖.png` 与上一层五张补充截图未进入定稿图序，不用于页面。

### 新增一件作品

1. 把截图放进 `public/images/handcraft/screenshots/`（文件名小写英文，不要含中文空格），也可以复用已有截图。图注、alt 须据实写。
2. 在 `src/config/handcraft.ts` 的 `handcraftWorks` 追加一条 `HandcraftWork`（字段见下，照抄 `mangareader` 的结构改值）：
   - `slug`：稳定小写 kebab（`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`），不得为 `all`、四分类 id；用了就不再改（会影响旧链接）。`number` 同一栏目内唯一，如 `'03'`。
   - `category`：只能是 `software` / `localization` / `mods` / `experiments` 之一（未知分类会让构建失败）。
   - `featuredOrder`（可选，非负整数，越小越优先）与 `firstOnline`（`YYYY-MM-DD` 或 `null`）：精选先取有 `featuredOrder` 的，其余按 `firstOnline` 倒序补足，最多 3 条；日期未知就写 `null`（不能把文件时间当上线日期，也不推测首发日期）。同分时保持数组顺序。
   - 文案：`title` `subtitle` `excerpt`（首页精选段落）`summary`（详情开头）`actionLabel`（按钮文案）`instructions`（操作说明）。
   - `cover`：`{ kind: 'image', src, alt }` 或 `{ kind: 'paper', eyebrow, note }`（无图时可用印刷字卡样式）。
   - `screenshots`：按定稿顺序写 `{ src, alt, caption }`，数组顺序就是页面图序。
   - `release`：可空。`null` 表示发行信息未核实，只预览；有值时必须填全 `version` `compatibility` `sizeBytes` `sha256`（小写 64 位）`notes`（更新记录）`source`（来源核验）和 `downloadUrl`（官方 R2 直链）；缺一项构建失败。`downloadUrl` 只接受 `https://media.rockyou.cn/downloads/handcraft/<slug>/<文件名>.zip`，不得用外部域名、查询串或跨作品目录；详情页显示琥珀「立即下载」按钮。发行 ZIP 不入 Git。
3. 在 `public/images/handcraft/` 放好引用到的资源（`src` 要经 `img()` 走 `mediaUrl()` 与 `asset()` 生成最终 URL，像现有条目一样用 `img('/images/handcraft/screenshots/xxx.png')`）。
4. `npm run build`。模块加载时 `validateHandcraftData()` 会自动校验重复 slug、未知分类、失效资源、发行信息缺失等；任何一条不过会直接中止构建并给出具体路径。
5. 构建后本地 `npm run preview` 检查三场景与列表/计数/详情；得到批准前不要推送、合并或发布。

### 现有两条的版本依据

- **MangaReader** `1.1.3`：Windows 10 / 11 · x64 · 免安装，62321755 字节，SHA256 `a598b095…5519231`。来源为包内《说明与许可/使用与升级说明.md》（Made by ROCKYOU · https://rockyou.cn/）；`firstOnline` 未知（null）。
- **Underkeep** 非官方中文补丁 `v0.8.1-MiSans`：Windows Steam 1.0.8 · Build 27473172，33622938 字节，SHA256 `f1780003…86fd91d`。来源为包内《使用与升级说明.txt》《非官方中文汉化及版权声明.md》《manifest.json》《validation.json》；新增安装.bat / 回退.bat 入口，更新资源校验与备份兼容性，汉化内容和字体未变，支持从 v0.8 按说明升级回退；包内说明「已在游戏资源副本验证安装与回退，尚未进游戏逐屏检查」，不得写成实机逐屏已验；`firstOnline` 未知（null）。
- 两项的版本、大小、SHA256 与 SZ-20261229-01 12 月 29 日任务书补充一致（实测校验通过）。发行包本身不进 Git。

### 常用命令

```powershell
npm ci
npm run check:handcraft   # 只校验数据：正式数据 + 重复 slug/未知分类/失效资源/发行信息缺失 四个负例
npm run build             # 校验数据并生成静态页（校验失败会中止）
npm run preview           # 预览 dist/（默认 http://localhost:4321）
npm run dev               # 本地开发
```
