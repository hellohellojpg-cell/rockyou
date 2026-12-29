# Ic Codex｜BGM-01 审核收尾
审核候选 4ad2fc4，队列测试通过。仅补齐八曲正式清单和验收证据。继续 feature/ic-bgm-01，不合并交接分支，不改视觉，不发布 main。
1. 核对原八曲暂存与源文件，按 BGM.md 运行 diff。已有 R2 对象先验证，缺失时仅增量上传授权文件到 rockyou-media/bgm/。若无写权限或源文件，仅报告缺口，不跨盘搜索，不传凭据。
2. 运行 node scripts/bgm.mjs verify，逐首通过后提交 src/config/bgm.json。核对文件名曲名、正式路径和去重结果。禁止用本地预览清单替代。
3. 设置 PUBLIC_MEDIA_BASE=https://media.rockyou.cn 构建，使用真实清单抽验自动播放及受限时手动开启、启程不中断、刷新续播、作品互斥。交接分支回传 BGM-02-result.md，列候选 SHA、曲名/路径、验证结果、未测项及更新事实。原证据能复用则不重跑无关测试。完成即停。