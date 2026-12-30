# Run rclone for the ROCKYOU media bucket using credentials read from
# Windows Credential Manager. No secret is written to disk or passed as a
# command-line argument. Environment variables are set only for this process
# and restored before exit.
#
# Examples (after rclone is installed and the credential is saved):
#   .\Invoke-R2.ps1 lsd rockyoumedia:rockyou-media
#   .\Invoke-R2.ps1 copy .\public\audio rockyoumedia:rockyou-media/audio

[CmdletBinding()]
param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$RcloneArgs
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'R2Credman.ps1')

if (-not $RcloneArgs -or $RcloneArgs.Count -eq 0) {
    Write-Host 'Usage: Invoke-R2.ps1 <rclone arguments>'
    Write-Host 'Example: Invoke-R2.ps1 lsd rockyoumedia:rockyou-media'
    exit 2
}

$target = Get-R2CredentialTarget
try {
    $json = Get-R2StoredCredential -Target $target
} catch {
    Write-Error "No ROCKYOU R2 credential found in Windows Credential Manager. Run Set-R2Credential.ps1 first."
    exit 2
}

try {
    $data = $json | ConvertFrom-Json
} catch {
    Write-Error 'The stored ROCKYOU R2 credential is not in the expected JSON format. Re-enter it with Set-R2Credential.ps1.'
    exit 2
}

$accountId = [string]$data.account_id
$accessKeyId = [string]$data.access_key_id
$secret = [string]$data.secret_access_key

if ([string]::IsNullOrWhiteSpace($accountId) -or
    [string]::IsNullOrWhiteSpace($accessKeyId) -or
    [string]::IsNullOrWhiteSpace($secret)) {
    Write-Error 'The stored ROCKYOU R2 credential is incomplete. Re-enter it with Set-R2Credential.ps1.'
    exit 2
}

$rclonePath = Join-Path $PSScriptRoot 'bin\rclone.exe'
if (-not (Test-Path -LiteralPath $rclonePath)) {
    $rcloneCommand = Get-Command rclone -ErrorAction SilentlyContinue
    if ($rcloneCommand) { $rclonePath = $rcloneCommand.Source }
}
if (-not (Test-Path -LiteralPath $rclonePath)) {
    Write-Error 'rclone was not found in PATH. Install rclone only after approval, then run this wrapper again.'
    exit 3
}

$envMap = @{
    'RCLONE_CONFIG_ROCKYOUMEDIA_TYPE'            = 's3'
    'RCLONE_CONFIG_ROCKYOUMEDIA_PROVIDER'        = 'Cloudflare'
    'RCLONE_CONFIG_ROCKYOUMEDIA_ENV_AUTH'        = 'false'
    'RCLONE_CONFIG_ROCKYOUMEDIA_ACCESS_KEY_ID'   = $accessKeyId
    'RCLONE_CONFIG_ROCKYOUMEDIA_SECRET_ACCESS_KEY' = $secret
    'RCLONE_CONFIG_ROCKYOUMEDIA_ENDPOINT'        = "https://$accountId.r2.cloudflarestorage.com"
    'RCLONE_CONFIG_ROCKYOUMEDIA_REGION'          = 'auto'
    'RCLONE_CONFIG_ROCKYOUMEDIA_ACL'             = 'private'
    'RCLONE_CONFIG_ROCKYOUMEDIA_NO_CHECK_BUCKET' = 'true'
}

$previous = @{}
foreach ($name in $envMap.Keys) {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
    [Environment]::SetEnvironmentVariable($name, [string]$envMap[$name], 'Process')
}

try {
    & $rclonePath @RcloneArgs
    $exitCode = $LASTEXITCODE
} finally {
    foreach ($name in $envMap.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
    }
    $envMap = $null
    $previous = $null
    $json = $null
    $data = $null
    $secret = $null
    $accessKeyId = $null
}

exit $exitCode
