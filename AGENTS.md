# ROCKYOU 工程交付

每轮任务书明确要求阅读本文件。各执行者独立分支，默认串行。开工先 git fetch origin，基于最新 origin/main。开发者交付改前、改后、访客影响、测试证据与未验证项。仅发布负责人操作下列私有状态，其他执行者交给负责人整合。

## Rock / Ic 分级发布 WFL-0006 V1.1

所有执行者先读 [分级规则](docs/release-grade.md)。发布人在 prepare 前运行 node scripts/updates/grade.mjs origin/main HEAD --log，记录实际等级与证据。仅换题图 L1 免交叉审核，局部行为 L2 独立复核，底层配置 L3 完整审核。Astra 不可用时由 DSH 接管，无需等待指定模型。不得跳过用户授权及以下流程。

## 一次配置
发布克隆使用 Node 24。核对仓库外既有 state.json 的 boundary.commit 与线上 version.json、origin/main 一致。若不符先核查上次部署及登记，执行 node scripts/updates/release.mjs sync 核对远端正式记录（prepare 和 check 也自动执行）。只允许从既有已核实边界顺序补齐，保留本地草稿及备份。release-state 限发布负责人追加，不合入 main，不写入私有文件或未发布内容，不得强制初始化或跳过历史。用 git config --local rockyou.updateState "<私有目录绝对路径>" 配置此克隆，或使用 ROCKYOU_UPDATE_STATE 环境变量。原 CLI 不读取 git config，调用时显式传 --state-dir 或设置同一环境变量。多机交接先核验发布记录，勿提交私有目录。

## 每轮交付
1. 在干净整合候选执行 node scripts/updates/release.mjs prepare。记录完整候选 SHA 和草稿 ID，结合差异与实测提交事实清单，待核不等于已实现。只做内部维护也要报告。不得自动套写文案。
2. 指定 Agent 起草，用户决定发公告或跳过。发公告依 README 使用 import-copy、show、preview，用户确认具体预览后才 approve 并单独提交公告。跳过不改系统条目。个人动态独立。代码或稿件改变重新审核。
3. 用户明确授权上线后，本地生成最终提交，保留候选祖先关系。再次 git fetch origin，在最终提交执行 node scripts/updates/release.mjs check <完整候选SHA> publish 或将 publish 换为 skip。失败停止，校验通过后仅推送该最终提交，禁止强推。本脚本不自动推送，不能替代人工授权。
4. 等待 Pages 成功，核实线上页面，在最终提交执行 node scripts/updates/release.mjs record <候选完整SHA>。内部调用原 release-record 后自动追加 release-state。已登记但同步失败只重试 node scripts/updates/release.mjs sync，不重复部署。
5. 报告必须列出基线、候选、事实清单、公告决定、校验结果、正式 SHA、线上版本、登记结果及回退点。未发布项写待执行。缺项不视作发布完成。

## GitHub 跨机交接（2026-12-29）
后续 ROCKYOU 任务默认由协调者在 handoff/<任务号> 写脱敏任务书并回读，给接手者仓库、分支、文件、提交号。执行者先读取指定版本和本规范，核对最新 origin/main 后另开开发分支。交接分支不合入 main。交回候选提交与脱敏验收报告位置，不能推送时由负责人代交。仅写任务书不代表 Agent 已启动。
可使用已有 Git 客户端或连接器。取任务只需仓库可读，回传才需相应写权限。已公开媒体走 media.rockyou.cn 与清单，无需 Cloudflare 管理权限。新素材由持有原件和对应 R2 授权的执行者上传并回传清单。缺素材先用已有资源验证，缺权限移交对应步骤。禁止提交凭据、私有状态、未公开原件或本机敏感信息。

## 任务书范围控制
协调者给 DSH、WorkBuddy、豆包等非 Codex 执行者派单时，按单一目标拆小任务，明确四项：本次要做、允许改动范围、最小必要验证、完成即停的交付条件。只在涉及发布时执行发布流程。审核默认只读，建议不实施，局部检查不扩成全站回归。发现范围外问题简记影响，另报协调者，不自行扩项；遇阻说明已完成项、阻点和最小下一步，其他独立项照常完成。Codex 可按任务需要自主安排工程量，仍遵守用户指定范围和上线授权。

## R2 直连规范（ROCK、IC 和所有执行者）

所有项目开发侧 R2 操作默认使用仓库外 r2-auth 目录中的 Invoke-R2-Direct.ps1。包括图片、音视频、文章附件、安装包、背景音乐等全部素材的上传，以及列目录、查元数据、下载、复制、校验、清理和公开媒体对象检查。每台机器使用自己的凭据和物理网卡。脚本无参数只检测，首次使用或换网后先检测。禁止为此改 VPN、全局代理、路由、DNS 或 hosts。不要把凭据、工具目录或未公开原件提交到网站。

- 常规新文件用 -Upload -File 和 -Key。路径带版本或内容摘要，保留旧对象。其他 R2 操作用 -RcloneArgs，公开对象用 -PublicKey。BGM 按 BGM.md 扫描、核对差异后，在站点根目录用 -BgmUpload 替代普通 upload 步骤，保留条件写入和原 verify、清单与浏览器验收。不要用普通上传覆盖 bgm/。
- 直连失败、缺工具、缺授权或操作尚未支持时停止该步骤，核对远端状态后补齐或交给已配置机器。保留 Invoke-R2.ps1 等旧入口，仅在用户明确指定备用方式时使用。禁止自动退回 VPN。删除、覆盖、上线必须另有相应任务授权，不能由本规范推定。
- 上传后核对对象路径、大小、摘要和公开访问，音视频验证 Range 与播放。交接仅传脱敏清单与结果。网站访客、浏览器实测、构建和发布沿用原流程，禁止把本机直连工具接入客户端或 CI。所有跨机任务书注明本条。

音乐与光影上架按 [媒体检查规范](docs/media-check.md) 执行。RY-20261230-03 的双面设计仅定制 RY-001 至 RY-003，其他作品无对应素材时隐藏入口。
