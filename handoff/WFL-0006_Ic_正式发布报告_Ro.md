# ROCKYOU WFL-0006 V1.1 · Ic 正式发布报告

- 日期：2026-12-31（北京时间）
- 机器：Ic（`D:\dsh-data\machine-id` 内容 `Ic`）
- 执行/发布负责人：Ro（Ic 端 DSH），网站所有者正式授权，本次唯一发布负责人
- 任务等级：L3（内部工程机制升级；网站所有者明确批准跳过访客系统更新公告）
- 结论：**已正式合入 main、已推送、GitHub Pages 成功、线上版本一致、发布边界与 release-state 已登记同步；无未完成发布项。**

## 1. 发布对象与结果（AGENTS 必报项）

| 项目 | 值 |
|---|---|
| 发布前基线 / 原线上版本 / 原 `origin/main` | `daf755293ddde569318bfe1577da9f558a2fc134` |
| 候选 SHA | `b5383eadc53a994cd8d7b400c40323f4c50eddda` |
| 正式最终 SHA / 正式 main | `b5383eadc53a994cd8d7b400c40323f4c50eddda`（候选即最终，无额外提交） |
| 候选父提交 | `daf7552…`；PR #1：`OPEN` → **`MERGED`**，`mergedAt=2026-12-31T15:00:34Z`（23:00:34 +08），`mergeCommit=b5383ea…` |
| 提交路径 | 正式流程 `check b5383ea… skip` 通过后，`git push origin b5383ea…:refs/heads/main`，仅快进 `daf7552..b5383ea`；未用 PR 合并按钮，未强推 |
| 公告决定 | **skip 系统更新公告**（网站所有者明确批准；`systemUpdates.json` 未改，系统条目仍为 3 条） |
| 发布前校验 | `release.mjs check b5383ea… skip` **PASS**；`verify-release` 只读通过；边界 daf7552 → 候选/最终 b5383ea；已审批稿 0 条；原个人历史条目未变 |
| 线上版本 | `https://rockyou.cn/version.json` → `b5383eadc53a994cd8d7b400c40323f4c50eddda` |
| GitHub Pages | run `52986513573`，`completed / success`；build job 23:01:00+08 success，deploy job 23:01:15+08 success；https://github.com/hellohellojpg-cell/rockyou/actions/runs/52986513573 |
| 发布登记 | 本地 `state.json` boundary daf7552 → b5383ea，`source=release-record`，`registeredAt=2026-12-31T23:03:43.518+08:00`，`approvedEntries=0` |
| release-state | 远端 tip `6ee5ca4c941f3ca5c690d907db375bb8664903a8`（`Register release b5383ea…`），由 `9813398…` 快进；本机 `release.mjs sync` 复核 `Shared release verified b5383ea…` |
| 回退点 | `daf755293ddde569318bfe1577da9f558a2fc134`（发布前 main、线上版本与原边界） |
| 本地 main 同步 | `D:\Rockyou网站\DSH\rockyou` 上 `git merge --ff-only origin/main`：`Updating b813495..b5383ea Fast-forward`；同步后 `HEAD=origin/main=b5383ea…`，工作区干净；`docs/release-grade.md` 与 `scripts/updates/grade.mjs` 在正式源码中存在 |
| 私有机密 | 本机 Ic 的 GitHub/R2 凭据、私有状态与草稿保留；未复制 Rock 的凭据、私有状态或固定路径；未改全局 Node/VPN/网络配置；未做任何 R2 上传/删除 |

候选改动：7 个文件，+117/−5（`AGENTS.md`、`README.md`、`docs/release-grade.md`、`scripts/updates/cli.mjs`、`scripts/updates/grade.mjs`、`scripts/updates/grade.test.mjs`、`scripts/updates/rules.mjs`）。`git show --stat` 与先前审核对象一致；执行前重新 fetch 核对候选 SHA、分支头、main、线上版本均未发生未审核变动。

## 2. 内部事实清单（代码/实测核对，非访客文案）

1. `docs/release-grade.md`（新增）确立 L1/L2/L3：仅换图/文字/原模板数据为 L1（免第二位 Agent 与无关回归）；局部交互 L2（另一 Agent 只读复核）；底层配置/解析/全局样式/路由/部署等 L3（独立完整复核、全站回归、隔离回退演练）；混合取最高；脚本只初筛、人工可逐项升/降档并留证。
2. `AGENTS.md` 新增 Rock/Ic 分级发布段：prepare 前执行 `grade.mjs origin/main HEAD --log`；Astra 离线时 DSH 可接管、无需等待指定模型；保留用户授权与 WFL-0005 完整流程；“GPT 起草”改为“指定 Agent 起草”。
3. `grade.mjs`（新增）按真实 diff 初筛：仅已知图片字段路径变化/公开图片可 L1；resolver/全局样式/未知文件保守 L3；局部组件/播放器 L2；混合取最高；`--log` 只允许 `origin/main HEAD` 的 live 干净运行，只向仓库外既有 `state.json` 同目录追加 `grade-ledger.jsonl`，不访问 R2、不自动发布。
4. `grade.test.mjs`（新增）覆盖 cover/ledger/resolver/mixed/player/dirty/ancestry；`updates:test` 75/0；本候选 `grade.mjs origin/main HEAD` 初筛 7 文件全部 L3、总 L3，人工复核维持 L3。
5. `README.md`、`cli.mjs`、`rules.mjs` 只做“GPT → 指定 Agent”的说明性改动，不影响指纹、审批、发布校验逻辑。
6. 本候选没有访客可感知的页面/样式/数据变化：候选构建与基线（隔离 revert 后 tree 与 daf7552 tree 字节相同）构建的 270 个产物文件，在归一化 `rockyou-build`/`?v=` 构建 SHA 引用后逐字节一致；线上核验也与此一致。
7. L3 非阻断建议（按所有者指示本轮不扩项，留待后续）：① `prepare/check` 不硬校验 grade-ledger，`--log` 只写初筛记录，最终证据需人工补记（本轮已补记）；② 路径型 L2 与 frontmatter 文章初筛可能高估/低估，需发布人逐行复核与人工升/降档；③ ledger 写入只校验目录位置与既有 `state.json`，未校验 state 归属。

## 3. L3 回归与隔离回退演练结果

全部使用 Node **v24.24.0**、npm 11.21.3，候选 worktree 干净（HEAD=b5383ea）。发布后已 fast-forward 的正式克隆 `D:\Rockyou网站\DSH\rockyou` 再次执行 `npm ci`、`node scripts/updates/grade.test.mjs`、`npm run build`，全部 PASS（117 页），工作区干净。

### 3.1 发布前全站回归（候选，`PUBLIC_MEDIA_BASE=https://media.rockyou.cn`）

| 项目 | 结果 |
|---|---|
| `npm ci` | PASS：added 204 packages，0 vulnerabilities |
| `node scripts/updates/grade.test.mjs` | PASS：`cover / ledger / resolver / mixed / player / dirty / ancestry` |
| `npm run updates:test` | **PASS 75 / FAIL 0** |
| `npm run check:handcraft` | PASS：正式数据 3 件作品（mangareader、underkeep、cert-pages），分类/精选计数正确，负例全部符合 |
| `node scripts/test-bgm.mjs` | PASS：0/1/2/8/30 × 100 rounds、replay、failure、migration |
| `npm run build` | **PASS：117 page(s) built** |
| 全站 HTTP 冒烟（`verify-dist.mjs`） | PASS：117 个 HTML 页面全部 200、标题非空、`rockyou-build` meta 正确；145 个站内目标全部 200；最小 13,595 / 最大 32,950 字节 HTML；270 个 dist 文件 |

说明：`updates:test` 中 4 个原先在 Rock 失败的检查依赖测试自行启动的 `127.0.0.1` HTTP 服务；Ic 正常网络下 75/75 全绿，确认 Rock 早先 71/4 是沙箱回环网络限制而非代码回归。

### 3.2 隔离回退演练

- 隔离分支/worktree：`drill/wfl-0006-rollback-20261231`（仅本地，**未推送**），路径 `D:\Rockyou网站\DSH\rockyou-wfl-0006-rollback-drill`（演练后移除工作树，保留本地分支引用）。
- 在该分支对候选执行 `git revert --no-edit HEAD`，生成回退演练提交 **`6510216c0b01ae3f0dfe955fb7abe91d7c5c0d42`**（7 files changed, 5 insertions(+), 117 deletions(-)）。
- 回退后 `HEAD^{tree}` = `daf755293ddde569318bfe1577da9f558a2fc134^{tree}` = `dc87bfe4e4a62dc7ecbec687efdcd99b2b67ffc9`，`git diff daf7552 HEAD` 为空（完全回到发布前源码）。
- 演练 worktree 内重新 `npm ci` PASS、`npm run build` PASS（117 页）、全站 HTTP 冒烟 PASS（117 HTML + 145 站内目标，0 failures）。
- 候选 dist 与回退 dist 比较：均为 270 个文件，路径集合相同；归一化构建 SHA 引用（`rockyou-build` meta、`?v=<short-sha>`、`version.json`）后 **270/270 文件 SHA-256 一致，0 差异**。这证明回退后产物回到基线，也证明本候选不改变访客站点内容。
- 实际线上回退（本轮未触发）：按规则在最新 main 新分支逆序 revert、复核、获得授权后再发布；禁止强推、保留媒体与历史。

## 4. 线上版本与功能核验

- PR #1 状态：**MERGED**，`mergeCommit=b5383eadc53a994cd8d7b400c40323f4c50eddda`，`mergedAt=2026-12-31T15:00:34Z`。
- GitHub Actions：run 52986513573 `completed / success`，head=`b5383ea…`；build、deploy job 均 success；工作流为 Deploy ROCKYOU to GitHub Pages（push main）。
- `https://rockyou.cn/version.json`（带时间戳请求）返回 `b5383ea…`，与正式 main、本地候选 `dist/version.json` 一致。
- 线上全站核验（`verify-live.mjs`）：抓取全部 **117 个 HTML 页面**，全部 HTTP 200、标题非空、`rockyou-build` meta 等于 b5383ea…：
  - 108 页与本地候选构建逐字节一致；
  - 9 页（`/music-cinema/dusk|moon|valley/music/...`）仅 Windows 本地 CRLF 与 Linux CI LF 的换行差异（归一化后完全一致）；
  - 失败 0。首页 `/`、`/home/`、`/welcome/`、`/articles/`、`/updates/`、`/handcraft/` 均核验为 200 并与本地构建一致。
- 未做真实浏览器交互回归：本候选没有改访客代码/样式/数据，且站内 HTTP 全页、内部链接/资源、基线等价比对全部通过；按“相关全站回归”执行，不夸大为浏览器端功能实测。已知的 BGM 浏览器偶发时序观察项与本次无关。

## 5. 发布登记与 release-state 同步

- 登记前：本机 `state.json` boundary `daf7552…`，远端 release-state tip `9813398…`，线上/main 均 `daf7552…`。
- `release.mjs record b5383ea…` 首次：CLI 的 `fetchOnlineVersion` 在 `https://rockyou.cn/version.json?t=…` 瞬时 `FAIL：fetch failed`；**state 未改、远端未改**（boundary 仍 daf7552，releases 16，release-state 仍 9813398）。
- 确认同一 URL 可达后**仅重试一次**：成功。输出：边界 daf7552 → b5383ea；候选 b5383ea（已审；最终仅含已审 systemUpdates 数据差异，实际 0 条）；线上 version b5383ea；发布前校验复用通过（已审 0 条 + 边界原有 3 条；原历史未变）；`Local record saved`。
- 自动 `sync(dir,true)`：`9813398..6ee5ca4` → release-state 远端 fast-forward 至 `6ee5ca4c941f3ca5c690d907db375bb8664903a8`（`Register release b5383eadc53a994cd8d7b400c40323f4c50eddda`，2026-12-31 23:03:58 +0800）。
- 登记后 `state.json`：boundary b5383ea，source release-record，candidate b5383ea，onlineVersion b5383ea，registeredAt 2026-12-31T23:03:43.518+0800，approvedEntries 0，releases **17**；last row previousBoundary daf7552 → commit b5383ea。原有 3 个 drafts（含旧草稿与本轮 `d-daf75529-b5383ead` no-public-change）保留；未执行 init/force。
- 再次 `release.mjs sync` 复核：`Shared release verified b5383eadc53a994cd8d7b400c40323f4c50eddda`，exit 0。本机历史备份 `state.json.1798723621541.bak` 仍在。
- `grade-ledger.jsonl`：初筛记录（time 2026-12-31T14:59:38.466Z，base daf7552，candidate b5383ea，level 3，status 待核验）+ 最终补记（time 2026-12-31T15:04:52.671Z，finalLevel 3，status 已验收，publisher Ro (Ic DSH)，独立审核/测试/用户决定/finalSha/Pages/登记/回退点）。共 2 条，均可 JSON 解析。

## 6. Ic 各 Agent 规则入口接入

| Agent/入口 | 处理 | 结果 |
|---|---|---|
| DSH 全局规则 `D:\dsh-data\AGENTS.md` | 已存在 ROCKYOU 默认读取规则：任务涉及 rockyou 时先读该仓库根 `AGENTS.md`，发布流程以它为准，私有状态由指定发布负责人操作；**无需重复写入**，核对正式仓库 main 已含 AGENTS 指向 `docs/release-grade.md` | 已接入（原有入口有效） |
| Codex 全局 `C:\Users\Administrator\.codex\AGENTS.md`（9 行→18 行） | 追加 `## ROCKYOU 正式仓库入口（WFL-0006 V1.1）`：唯一正式工程 `D:\Rockyou网站\DSH\rockyou`；先读仓库根 `AGENTS.md` 再按其入口读 `docs/release-grade.md`；判级/发布用正式仓库 `scripts/updates/grade.mjs`、`release.mjs`；旧 workspaces/交接分支旧 AGENTS 不能替代；保留各机凭据/私有状态 | 已接入，备份 `AGENTS.md.bak-wfl0006-20261231-2305`；UTF-8 无 BOM，原内容字节完整保留 |
| Codex home `D:\ChatGPT_Codex_Data\codex-home\AGENTS.md`（96 行→105 行，`CODEX_HOME` 当前指向此） | 同上追加同一指针段 | 已接入，备份 `AGENTS.md.bak-wfl0006-20261231-2305`；UTF-8 无 BOM，原内容字节完整保留 |
| 旧 Codex ROCKYOU 工作副本（`rockyou`、`rockyou-ic-1226`、`rockyou-ic-r2-direct`、`rockyou-bgm01`、`ry03b`、`ry04`、`rockyou-m04`、`rockyou-root-redirect`） | 只读检查；不写入旧仓库、不切换分支、不清理未提交修改；其中 `ry04` 的 3 个未提交文件、`rockyou-bgm01` ahead 2、`rockyou-ic-r2-direct` ahead1/behind1 均原样保留 | 历史工程与未提交修改保留；全局入口明确其旧 AGENTS 非正式规则源 |
| Grok Bot（已安装，`D:\GrokWorkspace` 有普通目录） | 未发现 ROCKYOU 专用工作区或 AGENTS 入口机制；不臆造配置文件 | 不适用/未接入（无 ROCKYOU 工作区） |
| WorkBuddy / 豆包 | Ic 本机未发现本地客户端工作区 | 不适用 |

未复制规则正文到多份：外层入口只做指针；规则正文唯一来自正式仓库 `AGENTS.md` 与 `docs/release-grade.md`。未复制 Rock 的路径/凭据/私有草稿。

## 7. DSH 独立发布能力验收结论

**通过。** 本轮由 Ic 端 DSH（Ro）以唯一发布负责人身份，未依赖 Astra 再次审核、未借用 Rock 凭据或代操作，独立完整完成：独立技术审核（前置轮）→ L3 全站回归与隔离回退演练 → `grade --log` → `prepare`（草稿 `d-daf75529-b5383ead`，status `no-public-change`，待核 0、已排除 7）→ 再次 fetch 与 `check … skip` → 仅快进推送 main → 等待 Pages 成功 → 线上 117 页核验 → `record` + release-state 同步 → Agent 入口接入 → 报告/handoff。GitHub 账号权限、Pages 流程、本地 Node 24、回环 HTTP 均实际使用成功；`record` 的首次瞬时 fetch 失败经一次重试恢复且未写脏状态。结论限于本轮授权范围与 Ic 本机环境；R2 写权限不在本轮发布范围内（前期只做过匿名无参直连探测，未做写操作）。

## 8. Rock 端下次开机同步说明

完整脱敏说明在 GitHub 分支 **`handoff/WFL-0006-Ic-20261231`** 的 `handoff/WFL-0006-Ic-20261231.md`（commit `a3fb5e8091d980656cc8a38e52c296e2d3120ece`；未合入 main），同时保存在 Ic 本地 `D:\Rockyou网站\00_协同报告\WFL-0006_Rock下次开机同步说明.md`。要点：

1. 判机：`D:\dsh-data\machine-id` 必须为 `Rock`。
2. 在 Rock 自己的正式克隆 `git fetch origin`，核对 `origin/main` 已含/超过 `b5383ea…`；本地 main 干净时 `git merge --ff-only origin/main`，分叉即停；保留既有本地修改和历史。
3. 重读新 AGENTS 与 `docs/release-grade.md`；发布/脚本/规则以正式仓库为准。
4. 用 Rock 自己的 Node 24、自己的 `rockyou.updateState`/`ROCKYOU_UPDATE_STATE` 与自己的仓库外私有状态，执行 `node scripts/updates/release.mjs sync`；预期从 `origin/release-state` 顺序补齐并显示 `Shared release verified …`（含本次 `previousBoundary=daf7552 → commit=b5383ea`）；**禁止** init/force/跳历史/手工改 boundary；任何 mismatch/unknown boundary 即停并报告。绝不复制 Ic 的 state/drafts/路径/凭据。
5. Rock 本机 DSH/Codex 等 Agent 外层入口只引用 Rock 自己的正式仓库根 `AGENTS.md`；旧工作副本/交接分支的旧 AGENTS 不作规则源。
6. 可选复跑：`node scripts/updates/grade.test.mjs`、`npm run updates:test`（应 75/0）、`npm run build`；若 `updates:test` 仍遇 127.0.0.1 HTTP 失败，按沙箱回环网络问题处理，不改代码。
7. 本轮无需 R2 操作。

## 9. 未完成事项及风险

- **发布项：无未完成。** main、PR 合并状态、Pages、线上 version/页面、发布边界、release-state、Agent 入口、报告与 handoff 均已完成。
- Rock 端同步（fast-forward 与它自己的 release-state sync）只能在 Rock 本机执行，本轮已交付 handoff；属跨机待接手动作，不是本轮发布失败。
- 三个非阻断改进建议按所有者指示留待后续，不扩项（见第 2 节第 7 条）。
- R2 写权限未在本轮验证（本轮不涉及、未做任何 R2 媒体操作）；前期 Ic 无参直连探测通过（匿名 HEAD，仅证明直连/TLS 可达）。
- 非阻断环境事实：9 个线上音乐页与本地 Windows 构建仅有 CRLF/LF 归一化差异；`record` 首次瞬时 fetch 失败后一次重试成功；均不影响内容/登记完整性。未做真实浏览器互动回归（无访客代码改动，已有全站 HTTP/产物等价比对覆盖）。
- 本地保留：`drill/wfl-0006-rollback-20261231` 仅本地回退演练分支（未推送）；`handoff/WFL-0006-Ic-20261231` 本地与远端分支（handoff 已推送、未合入 main）；`state.json.1798723621541.bak` 等私有备份保留。

## 10. 证据

- 报告：`D:\Rockyou网站\00_协同报告\WFL-0006_Ic_正式发布报告_Ro.md`
- 证据目录：`D:\Rockyou网站\00_协同报告\WFL-0006_Ic_正式发布证据\`（npm-ci.log、check-handcraft.log、test-bgm.log、grade-test.log、updates-test.log、build-candidate.log、smoke-candidate.log、dist-compare.log、rollback-*.log、smoke-rollback.log、live-verify.log、grade.log、prepare.log、check.log、push.log、pages-run.json、pr-after.json、local-main-ff.log、record-attempt1.log、record.log、sync-verify.log、handoff-*.log、grade-ledger-final-entry.json、post-release-npm-ci.log、post-release-grade-test.log、post-release-formal-build.log、final-state.txt 等）
- 远端 handoff：`origin/handoff/WFL-0006-Ic-20261231`（commit a3fb5e80…，未合入 main）
- 私有状态：`D:\Rockyou网站\DSH\rockyou-release-state\state.json`（boundary b5383ea，releases 17）、`grade-ledger.jsonl`（2 条）、`state.json.1798723621541.bak`
- 本地私有绑定：`git config --local rockyou.updateState = D:\Rockyou网站\DSH\rockyou-release-state`（仅 Ic 本地，不提交）
