# Securely enter ROCKYOU R2 credentials.
# Run: pwsh -NoProfile -File "<path>\Set-R2Credential.ps1"
# Credentials are written only to Windows Credential Manager (current user).
# No secret is written to a file, log, report, or command line.

[CmdletBinding()]
param(
    [switch]$Remove,
    [string]$AccountId = ''
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'R2Credman.ps1')
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$target = Get-R2CredentialTarget

if ($Remove) {
    $answer = [System.Windows.Forms.MessageBox]::Show(
        "Remove the saved ROCKYOU R2 credential from Windows Credential Manager?`r`n`r`nTarget: $target",
        'ROCKYOU R2 credential',
        [System.Windows.Forms.MessageBoxButtons]::YesNo,
        [System.Windows.Forms.MessageBoxIcon]::Question
    )
    if ($answer -ne [System.Windows.Forms.DialogResult]::Yes) { return }
    if (Remove-R2StoredCredential -Target $target) {
        [void][System.Windows.Forms.MessageBox]::Show('Credential removed.', 'ROCKYOU R2 credential', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information)
    } else {
        [void][System.Windows.Forms.MessageBox]::Show('No saved ROCKYOU R2 credential was found.', 'ROCKYOU R2 credential', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information)
    }
    return
}

$form = New-Object System.Windows.Forms.Form
$form.Text = 'ROCKYOU R2 media credential'
$form.ClientSize = New-Object System.Drawing.Size(540, 245)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.TopMost = $true

$note = New-Object System.Windows.Forms.Label
$note.Text = 'Stored only in Windows Credential Manager for this Windows user. Do not paste these values into chat, files, or reports.'
$note.Location = New-Object System.Drawing.Point(18, 12)
$note.Size = New-Object System.Drawing.Size(500, 34)
$form.Controls.Add($note)

$accountLabel = New-Object System.Windows.Forms.Label
$accountLabel.Text = 'Cloudflare Account ID (32 hex, not a secret):'
$accountLabel.Location = New-Object System.Drawing.Point(18, 52)
$accountLabel.AutoSize = $true
$form.Controls.Add($accountLabel)

$accountBox = New-Object System.Windows.Forms.TextBox
$accountBox.Location = New-Object System.Drawing.Point(18, 72)
$accountBox.Size = New-Object System.Drawing.Size(500, 24)
$accountBox.MaxLength = 64
if (-not [string]::IsNullOrWhiteSpace($AccountId)) {
    $accountBox.Text = $AccountId.Trim()
}
$form.Controls.Add($accountBox)

$accessLabel = New-Object System.Windows.Forms.Label
$accessLabel.Text = 'Access Key ID:'
$accessLabel.Location = New-Object System.Drawing.Point(18, 102)
$accessLabel.AutoSize = $true
$form.Controls.Add($accessLabel)

$accessBox = New-Object System.Windows.Forms.TextBox
$accessBox.Location = New-Object System.Drawing.Point(18, 122)
$accessBox.Size = New-Object System.Drawing.Size(500, 24)
$accessBox.MaxLength = 256
$accessBox.UseSystemPasswordChar = $true
$form.Controls.Add($accessBox)

$secretLabel = New-Object System.Windows.Forms.Label
$secretLabel.Text = 'Secret Access Key:'
$secretLabel.Location = New-Object System.Drawing.Point(18, 152)
$secretLabel.AutoSize = $true
$form.Controls.Add($secretLabel)

$secretBox = New-Object System.Windows.Forms.TextBox
$secretBox.Location = New-Object System.Drawing.Point(18, 172)
$secretBox.Size = New-Object System.Drawing.Size(500, 24)
$secretBox.MaxLength = 512
$secretBox.UseSystemPasswordChar = $true
$form.Controls.Add($secretBox)

$save = New-Object System.Windows.Forms.Button
$save.Text = 'Save to Credential Manager'
$save.Location = New-Object System.Drawing.Point(300, 205)
$save.Size = New-Object System.Drawing.Size(130, 28)
$form.Controls.Add($save)

$cancel = New-Object System.Windows.Forms.Button
$cancel.Text = 'Cancel'
$cancel.Location = New-Object System.Drawing.Point(438, 205)
$cancel.Size = New-Object System.Drawing.Size(80, 28)
$cancel.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
$form.Controls.Add($cancel)

$form.AcceptButton = $save
$form.CancelButton = $cancel

$save.Add_Click({
    $account = $accountBox.Text.Trim()
    $accessKeyId = $accessBox.Text.Trim()
    $secret = $secretBox.Text.Trim()

    if ($account -notmatch '^[0-9a-fA-F]{32}$') {
        [void][System.Windows.Forms.MessageBox]::Show('Account ID should be 32 hexadecimal characters.', 'ROCKYOU R2 credential', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Warning)
        return
    }
    if ([string]::IsNullOrWhiteSpace($accessKeyId) -or [string]::IsNullOrWhiteSpace($secret)) {
        [void][System.Windows.Forms.MessageBox]::Show('Access Key ID and Secret Access Key are required.', 'ROCKYOU R2 credential', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Warning)
        return
    }

    $form.DialogResult = [System.Windows.Forms.DialogResult]::OK
    $form.Close()
})

$result = $form.ShowDialog()
if ($result -ne [System.Windows.Forms.DialogResult]::OK) {
    $form.Dispose()
    return
}

$account = $accountBox.Text.Trim()
$accessKeyId = $accessBox.Text.Trim()
$secret = $secretBox.Text.Trim()
$payload = [ordered]@{
    schema = 'rockyou-r2-s3-v1'
    bucket = 'rockyou-media'
    account_id = $account
    access_key_id = $accessKeyId
    secret_access_key = $secret
} | ConvertTo-Json -Compress

$accountBox.Text = ''
$accessBox.Text = ''
$secretBox.Text = ''
$form.Dispose()

try {
    Set-R2StoredCredential -Json $payload -Target $target
    [void][System.Windows.Forms.MessageBox]::Show(
        "Saved to Windows Credential Manager.`r`n`r`nTarget: $target`r`n`r`nKeep rclone installed and use the rclone wrapper to call it without writing secrets to disk.",
        'ROCKYOU R2 credential',
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Information
    )
} catch {
    [void][System.Windows.Forms.MessageBox]::Show(
        "Failed to save the credential: $($_.Exception.Message)",
        'ROCKYOU R2 credential',
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Error
    )
} finally {
    $payload = $null
    $secret = $null
    $accessKeyId = $null
    $account = $null
}
