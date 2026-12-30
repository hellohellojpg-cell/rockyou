# ROCK → IC 交接 · 全部 R2 操作默认直连

仓库 hellohellojpg-cell/rockyou，交接分支 handoff/r2-direct-20261230。按 ROCK 给出的完整交接 SHA 取件。仅交接，禁止整支合入 main。规范提交 b2a32ffc3834865527fe7dbf6455ddb628198951 只改 AGENTS.md。IC 接手者先读交接版 AGENTS.md。核对 origin/main，另建本地开发分支，仅摘取规范提交。已包含同等规范时不要重复摘取。不得推送 main、发布或变更 VPN。

## 任务范围

在 IC 本机仓库外安装便携脚本，保留原上传工具。只做无写入验收。只在有项目 R2 权限的 Windows 本机进行。缺少条件时回报缺项并交给 ROCK 执行 R2 操作。不得复制他机凭据。不要在聊天、Git 或命令行中填写密钥。

## 取件与安装

在 IC 的网站 Git 仓库根目录、PowerShell 中分段执行。任何 Git 命令报错立即停止。使用原有可信的 r2-auth 目录，里面需要有 R2Credman.ps1、bin\rclone.exe 和本机 Windows 凭据。另需 Python 3.10+，BGM 使用系统 curl.exe 和项目 Node 24。非 Windows 机器不能直接运行此脚本。

~~~powershell
$ErrorActionPreference='Stop'
$rev=Read-Host '粘贴 ROCK 提供的 40 位交接 SHA'
if ($rev -notmatch '^[0-9a-f]{40}$') {throw 'SHA 格式错误'}
git fetch origin main handoff/r2-direct-20261230
if ($LASTEXITCODE -or (git rev-parse origin/handoff/r2-direct-20261230) -ne $rev) {throw '交接版本不符'}
git show "${rev}:AGENTS.md"
git diff --stat origin/main...$rev
$auth=Get-Item -LiteralPath (Read-Host 'IC 本机已有的仓库外 r2-auth 完整目录')
foreach ($name in @('R2Credman.ps1','bin\rclone.exe')) {
  if (!(Test-Path -LiteralPath (Join-Path $auth.FullName $name) -PathType Leaf)) {throw "缺少 $name"}
}
$tmp=Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $tmp | Out-Null
git archive --format=zip "--output=$tmp\direct.zip" $rev handoff/r2-direct/Invoke-R2-Direct.ps1
if ($LASTEXITCODE) {throw '取件失败'}
Expand-Archive -LiteralPath "$tmp\direct.zip" -DestinationPath $tmp
$src="$tmp\handoff\r2-direct\Invoke-R2-Direct.ps1"
$sha='652FD38DBD267B798449C90C903DD76AB4A4666CB1317AB12CF6564236F83176'
if ((Get-FileHash $src).Hash -ne $sha) {throw '文件校验失败'}
$direct=Join-Path $auth.FullName 'Invoke-R2-Direct.ps1'
if (!(Test-Path -LiteralPath $direct)) {[IO.File]::Copy($src,$direct,$false)}
if ((Get-FileHash $direct).Hash -ne $sha) {throw '已有其他版本，请先核对差异'}
~~~

只在 IC 本地新工作树接入规范，不切换当前工作区。若 origin/main 尚无本条规范，执行以下命令。发生冲突时保留现场，回报协调者。

~~~powershell
git worktree add -b docs/ic-r2-direct-20261230 ../rockyou-ic-r2-direct origin/main
if ($LASTEXITCODE) {throw '创建工作树失败'}
git -C ../rockyou-ic-r2-direct cherry-pick b2a32ffc3834865527fe7dbf6455ddb628198951
if ($LASTEXITCODE) {throw '核对规范冲突'}
git -C ../rockyou-ic-r2-direct diff --stat origin/main...HEAD
~~~

## 只读验收，完成即停

~~~powershell
& $direct
$key='bgm/sun-1-12d9db23dbd7ca8cd3fc.mp3'
& $direct -PublicKey $key
& $direct -RcloneArgs @('lsjson',"rockyoumedia:rockyou-media/$key",'--stat','--hash')
~~~

预期 TLS 校验通过。匿名根路径 HEAD 可能为 400，仅表示收到响应。公开对象 HEAD 应为 200。对照签名对象查询，确认 IsDir 为 false 且字节数与公开对象一致。多物理网卡时在每次调用增加 -InterfaceIndex 和 IC 自己的网卡编号。直连失败不得改 VPN、跳过证书验证或自动退回旧入口。

回传给 ROCK 的内容包括交接 SHA、规范候选 SHA、脚本哈希一致与否、TLS 结果、公开 HEAD 状态、签名对象字节数、是否有阻塞和确认未写入 R2。不得回传 IP、账号 ID、密钥、本机路径或原始错误日志。

## 后续任务用法，以下不属于本次验收

- 普通素材使用 & $direct -Upload -File $本地文件 -Key $新对象路径。路径使用新版本或摘要，保持旧引用可回退。
- 其他对象操作用 -RcloneArgs 传字符串数组。可用 ls、lsd、lsf、lsjson、lsl、size、md5sum、sha1sum、check、copy、copyto 和 deletefile。远端限 rockyoumedia:rockyou-media，文件系统路径用绝对路径。复制默认 immutable。删除仅限已明确授权的具体对象。未支持的操作不能自行绕开直连。
- BGM 先按 BGM.md 扫描并核对差异，在网站根目录运行 & $direct -BgmUpload，随后执行 node scripts/bgm.mjs verify 并核对清单。访客侧播放测试仍按原流程。不得把临时代理、工具或凭据放进网站或 CI。
- 保留旧工具作明确授权的备用入口。原有脚本不会被全局拦截。未合入主线前，每次跨机交接都要在任务书写明 R2 全部直连和规范提交号。
