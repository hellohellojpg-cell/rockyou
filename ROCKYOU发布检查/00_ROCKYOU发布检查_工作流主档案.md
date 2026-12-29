# ROCKYOU发布检查 · WFL-0005
V1.0 · 2026-12-29 · 迁移等级 C · 已进入 main
基线 577574b311c945d76cb8e4fb2fd1d3e909b69dd2，候选与正式提交 b81349505ac85ef97828650ad4ffbe0f01d3fb32。本轮仅新增 AGENTS.md、scripts/updates/release.mjs，跳过公告。Ro 原机制 57/57；最终双文件隔离模拟 prepare 和 check skip 通过。未连接私人状态库，未执行本机登记。部署以 Pages 和线上版本为准。
恢复时取上述正式提交的完整源码和依赖锁，Node 24，npm ci，按 AGENTS.md 连接仓库外已核实状态目录（环境变量也用绝对路径）。每轮取干净候选执行 node scripts/updates/release.mjs prepare，按 README 人工审核入稿或跳过，最终执行 node scripts/updates/release.mjs check <候选完整SHA> publish 或 skip。失败停止。用户授权推送后核对 Pages 和 version.json，再用原 CLI release-record 登记。验收用 npm run updates:test 和隔离状态副本，禁止重置真实边界。回退通过新提交撤回上述两文件，保留发布历史。
