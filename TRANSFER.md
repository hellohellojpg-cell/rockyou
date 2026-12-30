# 03A Rock → Ic 此刻交接
豆包暂停新增开发，不等复修完工。先保存编辑器，检查 feat/ry-20261230-03a 相对远端 3eaab0bf7c7746bceca5148d835fe9481197ec31 的工作区、暂存区、未跟踪及忽略的必要文件。只提交本任务已有源码、必要配置模板、依赖锁和可提交资源。半成品允许 WIP，原样保留。禁止 git add 全目录、强推、重置、清理、合 main 或发布。禁止凭据、私有配置、机器路径、构建物、未公开原件和大媒体进 Git。
先推送开发分支并用 git ls-remote origin refs/heads/feat/ry-20261230-03a 核对 HEAD。没有变更不造空提交。确认本任务无未提交源码。
再查 REVISION.md、ARTWORK.md 所需素材。已传 R2 列出 URL、大小和已验结果，不重复上传。已授权的网页成品如仅在本地，用 Invoke-R2-Direct.ps1 直连交付，失败停止，不回退 VPN。重点核对 TIDE-note-v2.webp、NO03-note-hat.webp、两张 banner、两套封面和盘标。未分离不临时赶工。仅本地且无法远程恢复的必要文件单独列明，提醒用户关机前转移。
将脱敏交接清单写入 handoff/RY-20261230-03 分支 ROCK-STATUS.md，保留既有任务书，不混进开发分支。写明远端完整 SHA、完成/未完、素材对应、构建是否已验、阻点、下一步。不能写报告时直接回传。回复是否可关机，不要自行关机。
Ic 收到交接后 fetch，核对完整 SHA，从已确认的 A 提交另开 feat/ry-20261230-03b。读 AGENTS.md 及交接分支任务书，以 REVISION.md 和 ARTWORK.md 最新定稿为准，先续完 A 再执行 IC.md。不要假设 Rock 的 localhost 可用。保留预览审核，不上线。