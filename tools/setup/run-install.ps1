#Requires -Version 5.1
<#
.SYNOPSIS
  AXON setup: runs Mazen's installer\install.ps1 without any prompt (called by AXON-Setup.exe).

.DESCRIPTION
  AXON-Setup.exe (Inno Setup) extracts the release package + the PostgreSQL 17
  installer to a temp setup folder, writes the passwords to a file in its own
  temp folder ({tmp}, only this user), then runs this script hidden:
    1. reads the password file and deletes it AT ONCE (again in finally),
    2. turns the passwords into SecureStrings,
    3. calls <Package>\installer\install.ps1 with every value it would ask for
       (-AdminUsername, -AdminPassword, -BackupCopyDir always, -PostgresPassword
       when PostgreSQL 17 is already installed), so install.ps1 never prompts,
    4. writes -ResultFile: line 1 = the exit code, then the last lines of
       install.ps1's output (the setup shows its error message from them),
       and the whole output to C:\DrBa7r\logs\axon-setup-<date>.log.
  The passwords are never written to a log, the console or the result file
  (install.ps1 never prints them either). Exit code = install.ps1's, 1 on any
  exception. install.ps1 is called as it is: this script changes nothing in it.

  Password file (UTF-8): line 1 = the administrator password, line 2 = the
  password of the PostgreSQL user "postgres" (only when PostgreSQL 17 is
  already installed, else empty).

  Messages are English on purpose (PowerShell 5.1 reads a .ps1 without a BOM as ANSI).

.EXAMPLE
  powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File run-install.ps1 -PasswordFile C:\Temp\is-1.tmp\axon-secret.txt -AdminUsername owner -PostgresInstaller C:\ProgramData\AXON\setup-1.4.0\postgresql-17.12-4-windows-x64.exe -Package C:\ProgramData\AXON\setup-1.4.0\package
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$PasswordFile,
    [Parameter(Mandatory = $true)][string]$AdminUsername,
    # Empty = no second copy. Always passed on to install.ps1 (else it would ask).
    [string]$BackupCopyDir = '',
    [switch]$AllowNetwork,
    [Parameter(Mandatory = $true)][string]$PostgresInstaller,
    # The extracted release zip (has installer\install.ps1).
    [Parameter(Mandatory = $true)][string]$Package,
    # Where the setup reads the result (exit code + the last output lines).
    [string]$ResultFile,
    # Where the whole output is kept (install.ps1 logs there too).
    [string]$LogDir = 'C:\DrBa7r\logs'
)

$ErrorActionPreference = 'Stop'
$TailSize = 40

$exitCode = 1
$output = New-Object System.Collections.Generic.List[string]

function Remove-PasswordFile {
    if ($PasswordFile -and (Test-Path -LiteralPath $PasswordFile)) {
        Remove-Item -LiteralPath $PasswordFile -Force -ErrorAction SilentlyContinue
    }
}

# A SecureString built char by char (the plain text is never logged).
function New-SecureText {
    param([string]$Text)
    $secure = New-Object Security.SecureString
    foreach ($c in $Text.ToCharArray()) { $secure.AppendChar($c) }
    $secure.MakeReadOnly()
    return $secure
}

function Save-Lines {
    param([string]$Path, [string[]]$Lines)
    [IO.File]::WriteAllLines($Path, $Lines, (New-Object Text.UTF8Encoding($false)))
}

try {
    if (-not (Test-Path -LiteralPath $PasswordFile -PathType Leaf)) { throw 'The password file is missing.' }
    $secretLines = [IO.File]::ReadAllLines($PasswordFile, (New-Object Text.UTF8Encoding($false)))
    Remove-PasswordFile
    if ($secretLines.Count -lt 1 -or -not $secretLines[0]) { throw 'The password file is empty.' }
    $adminPassword = New-SecureText $secretLines[0]
    $postgresPassword = $null
    if ($secretLines.Count -ge 2 -and $secretLines[1]) { $postgresPassword = New-SecureText $secretLines[1] }
    $secretLines = $null

    $install = Join-Path $Package 'installer\install.ps1'
    if (-not (Test-Path -LiteralPath $install -PathType Leaf)) { throw "Not found: $install" }

    $arguments = @{
        PostgresInstaller = $PostgresInstaller
        AdminUsername     = $AdminUsername
        AdminPassword     = $adminPassword
        BackupCopyDir     = $BackupCopyDir
    }
    if ($postgresPassword) { $arguments['PostgresPassword'] = $postgresPassword }
    if ($AllowNetwork) { $arguments['AllowNetwork'] = $true }

    # Every stream (Write-Host included) is kept as text for the result file.
    $global:LASTEXITCODE = 1
    $lines = & $install @arguments *>&1
    foreach ($line in @($lines)) { $output.Add("$line") }
    if ($null -ne $LASTEXITCODE) { $exitCode = [int]$LASTEXITCODE }
} catch {
    $output.Add("SETUP WRAPPER FAILED: $($_.Exception.Message)")
    $exitCode = 1
} finally {
    Remove-PasswordFile
    $adminPassword = $null
    $postgresPassword = $null

    $tail = @($output | Select-Object -Last $TailSize)
    if ($ResultFile) {
        try { Save-Lines -Path $ResultFile -Lines (@([string]$exitCode) + $tail) } catch { }
    }
    try {
        if (-not (Test-Path -LiteralPath $LogDir)) { New-Item -ItemType Directory -Path $LogDir -Force | Out-Null }
        $logFile = Join-Path $LogDir ('axon-setup-' + (Get-Date -Format 'yyyy-MM-dd-HHmmss') + '.log')
        Save-Lines -Path $logFile -Lines (@("AXON setup: install.ps1 exit code $exitCode") + $output.ToArray())
    } catch { }
}
exit $exitCode
