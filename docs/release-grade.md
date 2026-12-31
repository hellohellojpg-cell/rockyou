# WFL-0006 V1.1 分级发布 · Rock / Ic

在仓库根目录操作。仓库版本为双机共同依据。每次只有一台机器的一名发布负责人，通常为协调者，Astra 离线时 DSH 可接管。各 Agent 串行工作，先读 AGENTS.md。任务写明目标、允许范围、验证与停点。开发任务交分支即停，只有发布负责人操作私有记录。无需特定模型签字。

## 看实际差异，取最高等级

|等级|适用范围|发布前证据|
|---|---|---|
|L1|只换题图、封面、背景图或既有图片引用，改文字，按原模板增补文章、BGM、视频或作品数据|发布人核对差异、路径、内容和构建，预览受影响页面，媒体按专项规范实测。免第二位 Agent 和无关回归|
|L2|局部尺寸、排版、组件、播放器行为|另一个 Agent 只读检查差异及针对性回归，记录结论|
|L3|底层配置、解析、全局样式、路由、缓存、依赖、权限、部署、删除或影响不明|独立完整复核，执行相关全站回归，在隔离分支演练回退和构建|

脚本只能初筛。发布人逐行检查完整差异及新增文件，排除凭据、私有原件和活动代码。仅原模板数据或图片路径因文件类型被高估时，逐项记录字段和依据后按 L1；不得把执行逻辑、配置结构、外部嵌入或删除混入。更换图片保留旧对象。图片加解析改动为 L3。代码变化重新判级。无法确定或缺证时暂停。

## Ic 首次接入与换机

1. 在本机既有正式克隆检查 origin 为 hellohellojpg-cell/rockyou、工作区干净，git fetch origin。在本地 main 上 git merge --ff-only origin/main，分叉即停。核对 HEAD 与 origin/main 相同且包含本规则。让各执行者从该仓库根目录开始，外层入口只引用仓库 AGENTS.md。禁止搬运另一机器的凭据和私有草稿。
2. 使用 Git 和 Node 24，运行 node scripts/updates/grade.test.mjs 及 npm run updates:test。按 AGENTS.md 核对本机已有仓库外私有状态，执行 node scripts/updates/release.mjs sync，确认 boundary、线上 version.json 与最新 main 一致。缺可信边界时先恢复，禁止重建空历史。记录机器、SHA、测试及同步结果。权限单独验证，读通不代表可写。
3. 每轮候选基于最新 origin/main，工作区干净。在 prepare 前执行 node scripts/updates/grade.mjs origin/main HEAD --log。只在既有私有目录追加 grade-ledger.jsonl，按候选 SHA 补记发布人、最终等级及理由、测试、独立复核、用户决定、正式 SHA、Pages、登记及回退点。历史演练只传两个提交，不加 --log。跨机传脱敏交接，正式发布边界以 release-state 为准。
4. npm run build 后按 AGENTS.md 完整执行 WFL-0005。用户可一次确认“跳过系统公告，批准本次上线”。公告另审，发布前再次核对基线和授权，check 失败停止。Pages 和线上验证成功后 record，登记成功而同步失败仅重试 sync。禁止强推、绕过保护或同时发布。
5. 异常冻结发布，在最新 main 新分支逆序 revert 本次提交，合并提交核实主线，冲突停止。重建预览、复核、另获授权再发布。保留原媒体与历史。

涉及 R2 的任务书须附仓库 AGENTS.md 完整直连条款。Rock 使用工作区 DSH/r2-auth/Invoke-R2-Direct.ps1，Ic 使用本机仓库外 r2-auth/Invoke-R2-Direct.ps1。首次或换网先无参检测，失败即停，报告实际脚本。严禁代理回退。BGM 按 BGM.md 用 -BgmUpload。此分级检查不访问 R2。
