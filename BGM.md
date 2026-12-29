# ROCKYOU 全站背景音乐 V2.0 维护与验收

Made by ROCKYOU · https://rockyou.cn/

从仓库根目录操作。把 `<素材目录>` 换成本次完整的授权 BGM 源目录，把 `<浏览器路径>` 换成本机 Chrome 或 Edge 可执行文件。使用 Node 24、FFmpeg（含 libmp3lame）和支持 AWS SigV4 的 curl。新音频只暂存在忽略目录，不提交音频、环境文件或私有状态。

## 本地维护

```powershell
npm ci
node scripts/bgm.mjs scan "<素材目录>"
node scripts/bgm.mjs diff
node scripts/test-bgm.mjs
npm run check:handcraft
```

扫描递归读取 WAV、MP3、M4A、FLAC、OGG，另读仓库内两首旧曲。按解码为 48 kHz 双声道 PCM 的 SHA-256 去掉完全相同的声音。不同有损编码的近似重复需人工试听。标题只去末扩展名，规范化标题决定新曲 ID，同名更换音源保留 ID，改名按删增处理。旧曲固定为 sun-1、sun-2。非 MP3 输出 192 kbps MP3。对象名包含文件摘要，核对 ADD、UPDATE、KEEP 和 UNLIST。UNLIST 只影响清单。扫描的暂存清单在 `node_modules/.bgm/tracks.json`，重新运行 npm ci 后需重扫。

## 八曲本地预览

在未设置 CI 和 PUBLIC_MEDIA_BASE 的本地 PowerShell 运行。预览仅绑定本机回环地址。此构建的 dist 含本机试听文件，严禁上传或发布。

```powershell
$env:BGM_LOCAL_PREVIEW='1'
npm run build
Remove-Item Env:BGM_LOCAL_PREVIEW
node scripts/bgm.mjs preview
npm run preview -- --host 127.0.0.1 --port 4371
```

另一终端执行以下命令。浏览器测试切换自动播放策略，覆盖拦截、连续导航、轮播、恢复、媒体互斥、模拟断网、全失败、禁用存储和窄屏。测试截图保存在暂存目录。独立作品页的媒体取决于已有作品资源配置。

```powershell
npm install --prefix node_modules/.bgm --ignore-scripts --no-audit --no-fund playwright-core@1.66.1
$env:CHROME_PATH='<浏览器路径>'
node scripts/test-bgm-browser.mjs
```

## R2 与正式清单

仅已获授权的维护者执行。核对完整差异和音源后，在当前进程安全注入 R2_ACCOUNT_ID、AWS_ACCESS_KEY_ID、AWS_SECRET_ACCESS_KEY。仅使用 rockyou-media 对象读写凭据。不要将密钥写入命令历史。校验浏览器的安装及 CHROME_PATH 同上。

```powershell
node scripts/bgm.mjs upload
node scripts/bgm.mjs verify
git diff -- src/config/bgm.json
$env:PUBLIC_MEDIA_BASE='https://media.rockyou.cn'
npm run build
```

upload 先查公开对象地址，已存在则跳过，缺失才对 bgm/ 发条件 PUT，禁止覆盖、删除或公开列桶。verify 逐首核对 206、Content-Range、audio/mpeg、完整文件 SHA-256 和浏览器进度，全部通过才写入 src/config/bgm.json。若公网还没生效，保留旧清单并稍后重验。正式构建通过 mediaUrl 使用静态清单，不扫描 R2。当前清单保留两首已公开旧地址，八曲需完成上述检查后再交审核。

## 升级与回退

从已核实的正式提交保留备份分支，备份当前清单及发布负责人保管的既有发布记录。候选替换 ThemeMusic、SiteHeader、欢迎页两套模板及其动画生命周期、SiteLayout、header.css、themeMusic.ts 和 README，新增 bgm.ts、bgmQueue.ts、bgm.json、本说明和三个 bgm 脚本。无需更换依赖锁、作品媒体、旧 MP3、用户偏好或发布状态。沿用旧 enabled、volume 键，V2 状态独立存储，同源同一浏览器有效。浏览器可拒绝有声自动播放。禁用存储后仅当前页面会话有效。

合入前先按 AGENTS.md 复核候选和发布边界。检查首次播放、启程和切主题、点选与暂停记忆、作品互斥及版本保护。仅撤回歌单时恢复备份清单后重新构建验收。撤回功能时在独立分支反向提交本次代码差异，重跑构建和手作检查，按原发布审核流程处理。不得清空浏览器存储、删除 R2 旧对象、覆盖私有状态或强推。
