# WB 收尾发布 · RY-20261231-01
用户已确认 4322 端口新版合并公告《把唱片翻过来看看》，批准按本次预览发布。串行执行。只针对以下记录：
- 正式边界和公告候选 f943cde0fae23eb5eb25f263ca48f6b653026bb8
- d-delayed-f943cde0-f943cde0
- sha256:790b6c815248acbd52d5b1ec43cebe282a7f55c1556f6b7bb0d45d551c581bff
- 工具提交 fe835c788ad7bdcc693a1b394e44a21cbfcdd479
先读 AGENTS.md，备份私有状态，fetch，核对线上、main、release-state、草稿与指纹。保留原工作树。原开发分支含 TASK.md，禁止整支合并。先从上述正式边界新开工具分支，单独摘取 fe835c7，只允许 scripts/updates 下 cli.mjs、lib.mjs、test.mjs。验证延后发布、重复 slug、过期边界、篡改及原流程。先推送纯工具候选并回读 SHA。
为保留已审指纹，先发布公告，再整合工具。在正式边界的干净公告工作树使用已测试工具的独立副本，核实 CLI 指向正确仓库，按原流程 show、核对本次指纹、approve、check publish。候选到公告正式提交只能有 src/config/systemUpdates.json 一项变化，严禁夹带工具或任务书。确认新增仅 turn-the-record 一条，旧公告和个人动态原样。若工具不支持隔离执行，停止并报告，不绕校验。正常快进推送，确认 Pages、线上版本、三主题公告与 release.mjs record 同步成功。
公告发布完成后从新 main 另开分支仅摘取上述工具改动，测试通过按独立维护发布 prepare、check skip、部署、record，不产生第二条公告。任何边界、预览内容或指纹不符停止并报告；不重置、不强推、不泄露私有状态。交回两次正式 SHA、公告 URL、共享记录与未验项。