# Shared Windows Credential Manager helper for ROCKYOU R2.
# This file contains no secrets. The credential payload is stored as a
# generic credential for the current Windows user only.

if (-not ('RockyouR2.CredentialStore' -as [type])) {
    $source = @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;

namespace RockyouR2 {
    public static class CredentialStore {
        private const uint CRED_TYPE_GENERIC = 1;
        private const uint CRED_PERSIST_LOCAL_MACHINE = 2;

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct CREDENTIAL {
            public uint Flags;
            public uint Type;
            [MarshalAs(UnmanagedType.LPWStr)] public string TargetName;
            [MarshalAs(UnmanagedType.LPWStr)] public string Comment;
            public FILETIME LastWritten;
            public uint CredentialBlobSize;
            public IntPtr CredentialBlob;
            public uint Persist;
            public uint AttributeCount;
            public IntPtr Attributes;
            [MarshalAs(UnmanagedType.LPWStr)] public string TargetAlias;
            [MarshalAs(UnmanagedType.LPWStr)] public string UserName;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct FILETIME {
            public uint LowDateTime;
            public uint HighDateTime;
        }

        [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "CredWriteW")]
        private static extern bool CredWrite(ref CREDENTIAL credential, uint flags);

        [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "CredReadW")]
        private static extern bool CredRead(string target, uint type, uint reservedFlag, out IntPtr credentialPtr);

        [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "CredDeleteW")]
        private static extern bool CredDelete(string target, uint type, uint flags);

        [DllImport("advapi32.dll")]
        private static extern void CredFree(IntPtr buffer);

        public static void Write(string targetName, string userName, string comment, byte[] blob) {
            if (string.IsNullOrEmpty(targetName)) throw new ArgumentNullException("targetName");
            if (blob == null) throw new ArgumentNullException("blob");
            IntPtr memory = Marshal.AllocHGlobal(blob.Length);
            try {
                Marshal.Copy(blob, 0, memory, blob.Length);
                CREDENTIAL cred = new CREDENTIAL();
                cred.Type = CRED_TYPE_GENERIC;
                cred.TargetName = targetName;
                cred.UserName = userName;
                cred.Comment = comment;
                cred.CredentialBlobSize = (uint)blob.Length;
                cred.CredentialBlob = memory;
                cred.Persist = CRED_PERSIST_LOCAL_MACHINE;
                if (!CredWrite(ref cred, 0)) throw new Win32Exception(Marshal.GetLastWin32Error());
            } finally {
                Marshal.FreeHGlobal(memory);
            }
        }

        public static byte[] Read(string targetName) {
            IntPtr pointer;
            if (!CredRead(targetName, CRED_TYPE_GENERIC, 0, out pointer)) throw new Win32Exception(Marshal.GetLastWin32Error());
            try {
                CREDENTIAL cred = (CREDENTIAL)Marshal.PtrToStructure(pointer, typeof(CREDENTIAL));
                byte[] blob = new byte[(int)cred.CredentialBlobSize];
                if (blob.Length > 0) Marshal.Copy(cred.CredentialBlob, blob, 0, blob.Length);
                return blob;
            } finally {
                CredFree(pointer);
            }
        }

        public static bool Delete(string targetName) {
            if (CredDelete(targetName, CRED_TYPE_GENERIC, 0)) return true;
            int error = Marshal.GetLastWin32Error();
            if (error == 1168) return false;
            throw new Win32Exception(error);
        }
    }
}
'@
    Add-Type -TypeDefinition $source -Language CSharp
}

$script:R2CredentialTarget = 'ROCKYOU/R2/rockyou-media'

function Get-R2CredentialTarget {
    return $script:R2CredentialTarget
}

function Set-R2StoredCredential {
    param(
        [Parameter(Mandatory = $true)][string]$Json,
        [string]$Target = $script:R2CredentialTarget,
        [string]$UserName = 'rockyou-media'
    )
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Json)
    try {
        [RockyouR2.CredentialStore]::Write($Target, $UserName, 'ROCKYOU R2 media S3 credential (Windows Credential Manager)', $bytes)
    } finally {
        if ($bytes.Length -gt 0) { [Array]::Clear($bytes, 0, $bytes.Length) }
    }
}

function Get-R2StoredCredential {
    param([string]$Target = $script:R2CredentialTarget)
    $bytes = [RockyouR2.CredentialStore]::Read($Target)
    try {
        return [System.Text.Encoding]::UTF8.GetString($bytes)
    } finally {
        if ($bytes.Length -gt 0) { [Array]::Clear($bytes, 0, $bytes.Length) }
    }
}

function Remove-R2StoredCredential {
    param([string]$Target = $script:R2CredentialTarget)
    return [RockyouR2.CredentialStore]::Delete($Target)
}
