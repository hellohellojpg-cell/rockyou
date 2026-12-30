# Windows R2 direct client. No parameters = anonymous HEAD only.
# Upload one new file: .\Invoke-R2-Direct.ps1 -Upload -File .\test.mp4 -Key tests/test.mp4
# Requires Python 3.10+, and the existing ROCKYOU credential helper and rclone.
[CmdletBinding(DefaultParameterSetName='Probe')]
param(
  [Parameter(Mandatory,ParameterSetName='Copy')][switch]$Upload,
  [Parameter(Mandatory,ParameterSetName='Copy')][string]$File,
  [Parameter(Mandatory,ParameterSetName='Copy')][string]$Key,
  [Parameter(Mandatory,ParameterSetName='Music')][switch]$BgmUpload,
  [Parameter(Mandatory,ParameterSetName='Remote')][string[]]$RcloneArgs,
  [Parameter(Mandatory,ParameterSetName='Public')][string]$PublicKey,
  [int]$InterfaceIndex=0
)
$ErrorActionPreference='Stop'
$root=$PSScriptRoot
$exe=Join-Path $root 'bin\rclone.exe'
$python=(Get-Command python.exe -CommandType Application | Select-Object -First 1).Source
if ($PSCmdlet.ParameterSetName -eq 'Copy' -and !$Upload) {throw 'Explicit -Upload required.'}
if ($RcloneArgs) {
  $op=$RcloneArgs[0]
  $paths=@()
  $count=@{ls=1;lsd=1;lsf=1;lsjson=1;lsl=1;size=1;md5sum=1;sha1sum=1;copy=2;copyto=2;check=2;deletefile=1}
  if (!$count.ContainsKey($op)) {throw 'Unsupported R2 action. No automatic fallback.'}
  foreach ($arg in ($RcloneArgs | Select-Object -Skip 1)) {
    if ($arg.StartsWith('-')) {
      if ($arg -cnotin @('--dry-run','--progress','--hash','--recursive','--stat','--files-only','--dirs-only','--one-way','--download','--checksum','--no-traverse','--ignore-existing','--immutable')) {throw 'Unsupported option.'}
      continue
    }
    if ($arg -cmatch '^rockyoumedia:rockyou-media(/|$)') {
      if ($arg -match '(^|/)\.{1,2}(/|$)|[\\\x00-\x1f]|//') {throw 'Invalid object path.'}
    } elseif ($arg -notmatch '^[A-Za-z]:[\\/]' -or $arg -match '^.:.*:') {throw 'Use absolute local paths or rockyoumedia:rockyou-media paths.'}
    $paths+=$arg
  }
  if ($paths.Count -ne $count[$op] -or !($paths -cmatch '^rockyoumedia:')) {throw 'Wrong R2 operands.'}
  if ($op -eq 'deletefile' -and $paths[0] -notmatch '^rockyoumedia:rockyou-media/.*[^/]$') {throw 'Only a specific object may be deleted.'}
  if ($op -in @('copy','copyto')) {
    if ($paths[1] -match '^rockyoumedia:rockyou-media/?$|^rockyoumedia:rockyou-media/bgm(/|$)') {throw 'Select a non-root destination. Use -BgmUpload for BGM.'}
    if ($RcloneArgs -notcontains '--immutable') {$RcloneArgs+=@('--immutable')}
  }
}
if ($BgmUpload) {
  $stage=(Get-Item -LiteralPath 'node_modules/.bgm').FullName
  if (!(Test-Path -LiteralPath (Join-Path $stage 'tracks.json') -PathType Leaf)) {throw 'Run the BGM scan first.'}
}
if ($Upload) {
  if ($Key -match '^bgm/') {throw 'Use -BgmUpload from the verified website checkout.'}
  $item=Get-Item -LiteralPath $File
  if ($item.PSIsContainer -or $item.PSProvider.Name -ne 'FileSystem' -or !(Test-Path -LiteralPath $exe -PathType Leaf)) {throw 'Expected one local file and installed rclone.'}
  if ($Key -match '(^|/)\.{1,2}(/|$)|^/|/$|//|[\\:\x00-\x1f]' -or !$Key.Trim()) {throw 'Invalid bucket-relative object key.'}
}
$cards=@(Get-NetAdapter -Physical | Where-Object {$_.Status -eq 'Up' -and (!$InterfaceIndex -or $_.ifIndex -eq $InterfaceIndex)} | Where-Object {Get-NetRoute -InterfaceIndex $_.ifIndex -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue})
if ($cards.Count -ne 1) {throw 'Select a single active physical adapter with -InterfaceIndex.'}
$idx=$cards[0].ifIndex
$local=@(Get-NetIPAddress -InterfaceIndex $idx -AddressFamily IPv4 -AddressState Preferred | Where-Object {!$_.SkipAsSource})
if ($local.Count -ne 1) {throw 'Expected one usable physical IPv4 address.'}
$dns=(Get-DnsClientServerAddress -InterfaceIndex $idx -AddressFamily IPv4).ServerAddresses | Select-Object -First 1
if (!$dns -or $dns -match '^(127\.|198\.1[89]\.)') {throw 'Physical DNS unavailable.'}
if ((Find-NetRoute -RemoteIPAddress $dns | Select-Object -First 1).InterfaceIndex -ne $idx) {throw 'DNS is not routed via the selected physical adapter.'}
. (Join-Path $root 'R2Credman.ps1')
try {
  $record=Get-R2StoredCredential -Target (Get-R2CredentialTarget) | ConvertFrom-Json
  if ($record.account_id -notmatch '^[0-9a-f]{32}$') {throw 'Invalid account.'}
  $endpoint="$($record.account_id).r2.cloudflarestorage.com"
  $ips=@(Resolve-DnsName $endpoint -Server $dns -Type A -DnsOnly -QuickTimeout -ErrorAction SilentlyContinue | Where-Object {$_.Type -eq 'A' -and $_.Section -eq 'Answer' -and $_.IPAddress} | ForEach-Object IPAddress | Select-Object -Unique)
  if (!$ips.Count) {throw 'No physical DNS result.'}
  $cfg=@{host=$endpoint;ips=$ips;idx=$idx;src=$local[0].IPAddress;upload=[bool]($Upload -or $BgmUpload -or $RcloneArgs)}
  if ($PublicKey -or $BgmUpload) {
    $cfg.media=@(Resolve-DnsName media.rockyou.cn -Server $dns -Type A -DnsOnly -QuickTimeout | Where-Object {$_.Type -eq 'A' -and $_.Section -eq 'Answer'} | ForEach-Object IPAddress)
    if ($PublicKey) {$cfg.public=$PublicKey}
  }
  if ($Upload -or $BgmUpload -or $RcloneArgs) {
    if (!$record.access_key_id -or !$record.secret_access_key) {throw 'Missing R2 credentials.'}
    if ($BgmUpload) {
      $cfg.stage=$stage; $cfg.curl=Join-Path $env:SystemRoot 'System32/curl.exe'
    } else {
      $cfg.exe=$exe
      if ($RcloneArgs) {$cfg.args=$RcloneArgs} else {$cfg.file=$item.FullName; $cfg.key=$Key}
    }
    $cfg.access=$record.access_key_id; $cfg.secret=$record.secret_access_key
  }
  $record=$null
  $worker=@'
import ipaddress, socket, struct, socketserver, threading, ssl, http.client
import json, sys, os, subprocess, select
c=json.loads(sys.stdin.buffer.read().decode('utf-8-sig'))
host=c['host']
ips=list(dict.fromkeys(c['ips']))
if not ips or any(not ipaddress.IPv4Address(i).is_global or ipaddress.IPv4Address(i).is_multicast for i in ips):
    sys.exit('Non-public DNS result. No fallback.')
def connect(ip):
    s=socket.socket(socket.AF_INET,socket.SOCK_STREAM)
    try:
        s.settimeout(6)
        s.setsockopt(socket.IPPROTO_IP,31,struct.pack('!I',c['idx'])) # Windows IP_UNICAST_IF
        s.bind((c['src'],0))
        s.connect((ip,443))
        if s.getsockname()[0]!=c['src']: raise OSError('source mismatch')
        return s
    except BaseException:
        s.close()
        raise
# This short-lived relay only accepts CONNECT for this account on port 443.
# TLS is end-to-end. The relay never receives the S3 keys over the network.
class Relay(socketserver.StreamRequestHandler):
    rbufsize=0
    def handle(self):
        a=self.request
        a.settimeout(8)
        try:
            req=self.rfile.readline(2048).split()
            if len(req)!=3 or req[:2]!=[b'CONNECT',(host+':443').encode()]:
                a.sendall(b'HTTP/1.1 403 Forbidden\r\n\r\n')
                return
            for _ in range(64):
                line=self.rfile.readline(4096)
                if line==b'\r\n': break
                if not line: return
            else: return
            with connect(self.server.ip) as b:
                a.sendall(b'HTTP/1.1 200 Connection Established\r\n\r\n')
                a.settimeout(120); b.settimeout(120)
                while True:
                    ready=select.select([a,b],[],[],180)[0]
                    if not ready: return
                    for src in ready:
                        data=src.recv(131072)
                        if not data: return
                        (b if src is a else a).sendall(data)
        except OSError: return
def run(server):
    port=server.server_address[1]
    ctx=ssl.create_default_context()
    for ip in ips:
        server.ip=ip
        conn=http.client.HTTPSConnection('127.0.0.1',port,timeout=12,context=ctx)
        conn.set_tunnel(host,443)
        try:
            conn.connect()
            cert=conn.sock.getpeercert()
            print('Ethernet ifIndex=%s %s -> %s:443 | %s | valid until %s' %
                  (c['idx'],c['src'],ip,conn.sock.version(),cert['notAfter']),flush=True)
            conn.request('HEAD','/',headers={'Host':host,'Connection':'close'})
            response=conn.getresponse()
            status=response.status
            print('Server:',response.getheader('Server','unknown'), 'Cloudflare edge:',bool(response.getheader('CF-Ray')))
            print('Unsigned HEAD /: HTTP',status,flush=True)
            if status not in (200,400,401,403,404,405): return 2
            break
        except ssl.SSLCertVerificationError as err:
            print('TLS rejected:',err.verify_message)
            return 2
        except (OSError,http.client.HTTPException) as err:
            print(ip,type(err).__name__)
        finally: conn.close()
    else: return 2
    def media_head(path):
        from urllib.parse import quote
        for addr in c['media']:
            if not ipaddress.IPv4Address(addr).is_global: continue
            public=http.client.HTTPSConnection('media.rockyou.cn',timeout=12,context=ctx)
            try:
                with connect(addr) as raw:
                    public.sock=ctx.wrap_socket(raw,server_hostname='media.rockyou.cn')
                    public.request('HEAD','/'+quote(path))
                    response=public.getresponse()
                    print('Direct media HEAD',response.status,response.getheader('Content-Length'),response.getheader('Content-Type'))
                    return response.status
            except ssl.SSLError: raise
            except OSError: continue
            finally: public.close()
        sys.exit('No direct media endpoint.')
    if 'public' in c: return 0 if media_head(c['public'])==200 else 2
    if not c['upload']:
        print('Probe only. No signed request or upload.')
        return 0
    env={k:v for k,v in os.environ.items() if not k.upper().startswith(('RCLONE_','AWS_')) and k.upper() not in ('HTTP_PROXY','HTTPS_PROXY','NO_PROXY','ALL_PROXY')}
    proxy='http://127.0.0.1:'+str(port)
    if 'stage' in c:
        import hashlib, pathlib, re
        stage=pathlib.Path(c['stage'])
        tracks=json.loads((stage/'tracks.json').read_text(encoding='utf-8-sig'))
        if not tracks or not all(re.fullmatch('[A-Za-z0-9]+',c[k]) for k in ('access','secret')):
            sys.exit('Missing queue or unsupported credential format.')
        for t in tracks:
            path=t['path']
            if not re.fullmatch(r'bgm/[a-z0-9-]+\.mp3',path): sys.exit('Unexpected BGM path.')
            digest=hashlib.sha256((stage/path).read_bytes()).hexdigest()
            if digest!=t['sha256'] or not path.endswith('-'+digest[:20]+'.mp3'):
                sys.exit('BGM content changed. Rescan first.')
        for t in tracks:
            path=t['path']
            check=media_head(path)
            if 200<=check<300:
                print('EXISTS',path)
                continue
            if check!=404: sys.exit('Public media check failed: '+str(check))
            cmd=[c['curl'],'--disable','--silent','--show-error','--proxy',proxy,
                 '--config','-','--aws-sigv4','aws:amz:auto:s3','-H','If-None-Match: *',
                 '-H','Content-Type: audio/mpeg','-H','x-amz-content-sha256: '+t['sha256'],
                 '-T',str(stage/path),'-o','NUL','-w','%{http_code}',
                 'https://'+host+'/rockyou-media/'+path]
            auth='user = '+chr(34)+c['access']+':'+c['secret']+chr(34)+chr(10)
            result=subprocess.run(cmd,input=auth.encode(),env=env,stdout=subprocess.PIPE)
            if result.returncode or result.stdout not in (b'200',b'201',b'412'):
                sys.exit('BGM upload failed. Verify remote state before retrying.')
            print(path,result.stdout.decode())
        print('Run node scripts/bgm.mjs verify before using the updated manifest.')
        return 0
    settings=dict(TYPE='s3',PROVIDER='Cloudflare',ENV_AUTH='false',ACCESS_KEY_ID=c['access'],
        SECRET_ACCESS_KEY=c['secret'],ENDPOINT='https://'+host,REGION='auto',ACL='private',
        NO_CHECK_BUCKET='true',FORCE_PATH_STYLE='true')
    env.update({'RCLONE_CONFIG_ROCKYOUMEDIA_'+k:v for k,v in settings.items()})
    env.update(HTTP_PROXY=proxy,HTTPS_PROXY=proxy)
    if 'args' in c:
        cmd=[c['exe'],*c['args'],'--config','NUL','--http-proxy',proxy]
        return subprocess.run(cmd,env=env,stdin=subprocess.DEVNULL).returncode
    args=[c['exe'],'copyto',c['file'],'rockyoumedia:rockyou-media/'+c['key'],
          '--config','NUL','--http-proxy',proxy,'--immutable','--no-traverse','--progress']
    return subprocess.run(args,env=env,stdin=subprocess.DEVNULL).returncode
with socketserver.ThreadingTCPServer(('127.0.0.1',0),Relay) as server:
    server.daemon_threads=True
    server.ip=ips[0]
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try: result=run(server)
    finally: server.shutdown()
sys.exit(result)
'@
  $OutputEncoding=[Text.UTF8Encoding]::new($false)
  $cfg | ConvertTo-Json -Compress | & $python -I -B -c $worker
  if ($LASTEXITCODE -ne 0) {throw "Direct R2 operation failed ($LASTEXITCODE). No VPN fallback."}
} finally {
  $record=$null; $cfg=$null
}
