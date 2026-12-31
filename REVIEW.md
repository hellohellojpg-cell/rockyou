# RY-20261231-02 首轮复修
WB 在 feat/ry-20261231-02-autoplay 的 ab05496 上串行小修。只改 galleryPlayer.ts，必要时补局部样式。保留原任务边界。
1. applyWorkDoc 替换 h1 后 heading 已离开 DOM，heading.after 插入的版本栏不可见。用新标题或固定容器。验证潮汐→风及风→谢谢→潮汐→风，摇滚民谣两键可见、可切换，记忆正确。
2. showLoop 对 SVG 写 .hidden 无法可靠反映为属性。改用 toggleAttribute 配合明确的隐藏样式。三模式逐一核对实际可见图标恰好一个，和提示一致。
3. isReadingNotes 因 document.hidden 直接返回 false，会在切到其他标签时丢失原手记。隐藏前保存阅读状态，连续换两首保留原文和位置，返回显示实际曲名，点击提示同步最新手记和播放区。勿阻塞音频。
构建并提交原开发分支。交回 SHA、可用预览链接和上述结果，附原任务真实后台连续两次自然曲终、BGM 无抢声的测试证据，模拟与未测单列。不合 main 不发布。