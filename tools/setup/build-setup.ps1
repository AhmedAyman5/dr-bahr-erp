#Requires -Version 5.1
<#
.SYNOPSIS
  Builds AXON-Setup-<version>.exe (Inno Setup) from Mazen's release zip + the PostgreSQL 17 installer.

.DESCRIPTION
  1. checks the inputs: the release zip, the PostgreSQL 17 installer, ISCC.exe (Inno Setup 7, else 6),
  2. cleans staging\ and extracts the zip into staging\package (must have installer\install.ps1
     and frontend\index.html; a zip with one top folder is unwrapped),
  3. the install guide: INSTALL_AR.md from the package when it has one, else -InstallGuide
     (default: backend-w10\doc\INSTALL_AR.md) -> staging\guide\INSTALL_AR.md (skipped when missing),
  4. the images from src\assets\axon-logo.png: staging\axon.ico (PNG sizes 16-256),
     staging\axon-small.png and staging\axon-wizard.png (the wizard's pictures),
  5. runs ISCC on AXON-Setup.iss -> output\AXON-Setup-<version>.exe, prints its size + SHA256.
  Nothing in the release package is changed. Messages are English on purpose (PowerShell 5.1
  reads a .ps1 without a BOM as ANSI).

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File tools\setup\build-setup.ps1
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File tools\setup\build-setup.ps1 -ReleaseZip D:\drba7r-1.4.0-win-x64.zip -Version 1.4.0
#>
[CmdletBinding()]
param(
    # Default: the newest backend-w10\release\drba7r-*-win-x64.zip next to this repo.
    [string]$ReleaseZip,
    # Default: the newest tools\setup\vendor\postgresql-17*.exe.
    [string]$PostgresInstaller,
    [string]$Version = '1.4.0',
    # Default: Inno Setup 7 (Program Files, then the registry), then Inno Setup 6, then PATH.
    [string]$Iscc,
    # Used only when the package has no INSTALL_AR.md.
    [string]$InstallGuide
)

$ErrorActionPreference = 'Stop'
$Here = $PSScriptRoot
$Repo = (Resolve-Path -LiteralPath (Join-Path $Here '..\..')).Path
$Staging = Join-Path $Here 'staging'
$Output = Join-Path $Here 'output'
$Logo = Join-Path $Repo 'src\assets\axon-logo.png'

function Step([string]$Message) { Write-Host "==> $Message" -ForegroundColor Cyan }

function Get-Newest {
    param([string]$Folder, [string]$Filter)
    if (-not (Test-Path -LiteralPath $Folder)) { return $null }
    return Get-ChildItem -LiteralPath $Folder -Filter $Filter -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
}

function Find-Iscc {
    $candidates = @(
        'C:\Program Files (x86)\Inno Setup 7\ISCC.exe',
        'C:\Program Files\Inno Setup 7\ISCC.exe'
    )
    # Inno Setup installed elsewhere (e.g. D:\Apps): its uninstall entry has the folder.
    $keys = @('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
        'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*')
    $entries = @(Get-ItemProperty -Path $keys -ErrorAction SilentlyContinue |
            Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.DisplayName -like 'Inno Setup*' -and $_.PSObject.Properties['InstallLocation'] -and $_.InstallLocation })
    foreach ($major in @('7', '6')) {
        foreach ($entry in $entries) {
            if ($entry.DisplayName -like "Inno Setup $major*") { $candidates += (Join-Path $entry.InstallLocation 'ISCC.exe') }
        }
        if ($major -eq '7') {
            $candidates += 'C:\Program Files (x86)\Inno Setup 6\ISCC.exe'
            $candidates += 'C:\Program Files\Inno Setup 6\ISCC.exe'
        }
    }
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
    }
    $onPath = Get-Command -Name 'ISCC.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($onPath) { return $onPath.Source }
    return $null
}

# ---------- images ----------

Add-Type -AssemblyName System.Drawing

# The logo's mark without most of its white padding (a 16 px icon must still show it).
function Get-LogoCrop {
    param([Drawing.Image]$Source)
    $side = [int]($Source.Width * 0.74)
    return New-Object Drawing.Rectangle ([int](($Source.Width - $side) / 2)), ([int](($Source.Height - $side) / 2)), $side, $side
}

function New-ScaledBitmap {
    param([Drawing.Image]$Source, [Drawing.Rectangle]$From, [int]$Width, [int]$Height, [Drawing.Rectangle]$To, [Drawing.Color]$Back)
    $bitmap = New-Object Drawing.Bitmap $Width, $Height, ([Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    $attributes = New-Object Drawing.Imaging.ImageAttributes
    try {
        $graphics.Clear($Back)
        $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::HighQuality
        $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.CompositingQuality = [Drawing.Drawing2D.CompositingQuality]::HighQuality
        # no gray halo on the edges
        $attributes.SetWrapMode([Drawing.Drawing2D.WrapMode]::TileFlipXY)
        $graphics.DrawImage($Source, $To, $From.X, $From.Y, $From.Width, $From.Height, [Drawing.GraphicsUnit]::Pixel, $attributes)
    } finally {
        $attributes.Dispose()
        $graphics.Dispose()
    }
    return $bitmap
}

function Get-PngBytes {
    param([Drawing.Bitmap]$Bitmap)
    $stream = New-Object IO.MemoryStream
    try {
        $Bitmap.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
        return , $stream.ToArray()
    } finally { $stream.Dispose() }
}

# An .ico that embeds one PNG per size (Windows Vista and later read it).
function New-IcoFile {
    param([Drawing.Image]$Source, [string]$Target, [int[]]$Sizes)
    $crop = Get-LogoCrop $Source
    $pngs = @()
    foreach ($size in $Sizes) {
        $bitmap = New-ScaledBitmap -Source $Source -From $crop -Width $size -Height $size -To (New-Object Drawing.Rectangle 0, 0, $size, $size) -Back ([Drawing.Color]::White)
        try { $pngs += , (Get-PngBytes $bitmap) } finally { $bitmap.Dispose() }
    }
    $file = [IO.File]::Create($Target)
    $writer = New-Object IO.BinaryWriter($file)
    try {
        $writer.Write([UInt16]0)               # reserved
        $writer.Write([UInt16]1)               # 1 = icon
        $writer.Write([UInt16]$Sizes.Count)
        $offset = 6 + 16 * $Sizes.Count
        for ($i = 0; $i -lt $Sizes.Count; $i++) {
            $side = $Sizes[$i]
            if ($side -ge 256) { $side = 0 }   # 0 means 256
            $writer.Write([byte]$side)         # width
            $writer.Write([byte]$side)         # height
            $writer.Write([byte]0)             # colors in the palette
            $writer.Write([byte]0)             # reserved
            $writer.Write([UInt16]1)           # color planes
            $writer.Write([UInt16]32)          # bits per pixel
            $writer.Write([UInt32]$pngs[$i].Length)
            $writer.Write([UInt32]$offset)
            $offset += $pngs[$i].Length
        }
        foreach ($png in $pngs) { $writer.Write($png) }
    } finally {
        $writer.Dispose()
        $file.Dispose()
    }
}

function New-WizardImages {
    param([Drawing.Image]$Source, [string]$SmallTarget, [string]$LargeTarget)
    $crop = Get-LogoCrop $Source
    $back = ([Drawing.Bitmap]$Source).GetPixel(2, 2)
    # small: top corner of every page (147 px = Inno's own size)
    $small = New-ScaledBitmap -Source $Source -From $crop -Width 147 -Height 147 -To (New-Object Drawing.Rectangle 0, 0, 147, 147) -Back $back
    try { $small.Save($SmallTarget, [Drawing.Imaging.ImageFormat]::Png) } finally { $small.Dispose() }
    # large: the welcome / finished pages (164 x 314 at 100 %, drawn at 200 %)
    $full = New-Object Drawing.Rectangle 0, 0, $Source.Width, $Source.Height
    $large = New-ScaledBitmap -Source $Source -From $full -Width 328 -Height 628 -To (New-Object Drawing.Rectangle 4, 154, 320, 320) -Back $back
    try { $large.Save($LargeTarget, [Drawing.Imaging.ImageFormat]::Png) } finally { $large.Dispose() }
}

# ---------- main ----------

try {
    if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "-Version must look like 1.4.0 (got '$Version')." }

    Step 'Inputs'
    if (-not $ReleaseZip) {
        $newest = Get-Newest -Folder (Join-Path $Repo '..\backend-w10\release') -Filter 'drba7r-*-win-x64.zip'
        if (-not $newest) { throw 'No release zip found in ..\backend-w10\release (drba7r-*-win-x64.zip): build it with the backend''s release.ps1, or pass -ReleaseZip.' }
        $ReleaseZip = $newest.FullName
    }
    if (-not (Test-Path -LiteralPath $ReleaseZip -PathType Leaf)) { throw "Release zip not found: $ReleaseZip" }
    $ReleaseZip = (Resolve-Path -LiteralPath $ReleaseZip).Path

    if (-not $PostgresInstaller) {
        $newest = Get-Newest -Folder (Join-Path $Here 'vendor') -Filter 'postgresql-17*.exe'
        if (-not $newest) { throw 'No PostgreSQL 17 installer in tools\setup\vendor (postgresql-17.x-windows-x64.exe from enterprisedb.com), or pass -PostgresInstaller.' }
        $PostgresInstaller = $newest.FullName
    }
    if (-not (Test-Path -LiteralPath $PostgresInstaller -PathType Leaf)) { throw "PostgreSQL installer not found: $PostgresInstaller" }
    $PostgresInstaller = (Resolve-Path -LiteralPath $PostgresInstaller).Path
    if ((Split-Path -Leaf $PostgresInstaller) -notlike 'postgresql-17*.exe') { throw "Not a PostgreSQL 17 installer: $PostgresInstaller" }

    if (-not $Iscc) { $Iscc = Find-Iscc }
    if (-not $Iscc -or -not (Test-Path -LiteralPath $Iscc -PathType Leaf)) { throw 'ISCC.exe not found: install Inno Setup 7 (or 6), or pass -Iscc <path to ISCC.exe>.' }
    if (-not (Test-Path -LiteralPath $Logo -PathType Leaf)) { throw "Logo not found: $Logo" }

    Write-Host "    release zip: $ReleaseZip"
    Write-Host "    PostgreSQL:  $PostgresInstaller"
    Write-Host "    ISCC:        $Iscc"
    Write-Host "    version:     $Version"

    Step "Clean $Staging"
    if (Test-Path -LiteralPath $Staging) { Remove-Item -LiteralPath $Staging -Recurse -Force }
    New-Item -ItemType Directory -Path $Staging | Out-Null

    Step 'Extract the release zip'
    $extract = Join-Path $Staging 'extract'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($ReleaseZip, $extract)
    $root = $extract
    if (-not (Test-Path -LiteralPath (Join-Path $root 'installer\install.ps1'))) {
        # release.ps1 zips the folder drba7r-<version>-win-x64 itself
        $folders = @(Get-ChildItem -LiteralPath $extract -Directory)
        if ($folders.Count -eq 1) { $root = $folders[0].FullName }
    }
    $Package = Join-Path $Staging 'package'
    Move-Item -LiteralPath $root -Destination $Package
    if (Test-Path -LiteralPath $extract) { Remove-Item -LiteralPath $extract -Recurse -Force }
    foreach ($required in @('installer\install.ps1', 'installer\uninstall.ps1', 'installer\backup-now.ps1', 'frontend\index.html')) {
        if (-not (Test-Path -LiteralPath (Join-Path $Package $required) -PathType Leaf)) { throw "The release zip has no $required (rebuild it with release.ps1 -FrontendDir <frontend dist>)." }
    }
    $packageVersion = 'unknown'
    if (Test-Path -LiteralPath (Join-Path $Package 'VERSION')) { $packageVersion = (Get-Content -LiteralPath (Join-Path $Package 'VERSION') -TotalCount 1).Trim() }
    Write-Host "    package version (VERSION file): $packageVersion"

    Step 'Install guide'
    $guide = Get-ChildItem -LiteralPath $Package -Filter 'INSTALL_AR.md' -File -Recurse -Depth 2 -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($guide) { $guidePath = $guide.FullName } else {
        if (-not $InstallGuide) { $InstallGuide = Join-Path $Repo '..\backend-w10\doc\INSTALL_AR.md' }
        $guidePath = $null
        if (Test-Path -LiteralPath $InstallGuide -PathType Leaf) { $guidePath = (Resolve-Path -LiteralPath $InstallGuide).Path }
    }
    if ($guidePath) {
        New-Item -ItemType Directory -Path (Join-Path $Staging 'guide') | Out-Null
        Copy-Item -LiteralPath $guidePath -Destination (Join-Path $Staging 'guide\INSTALL_AR.md')
        Write-Host "    $guidePath"
    } else {
        Write-Warning 'No INSTALL_AR.md found: the setup will have no guide shortcut.'
    }

    Step 'Icon + wizard images'
    $source = [Drawing.Image]::FromFile($Logo)
    try {
        New-IcoFile -Source $source -Target (Join-Path $Staging 'axon.ico') -Sizes @(16, 20, 24, 32, 40, 48, 64, 128, 256)
        New-WizardImages -Source $source -SmallTarget (Join-Path $Staging 'axon-small.png') -LargeTarget (Join-Path $Staging 'axon-wizard.png')
    } finally { $source.Dispose() }

    Step 'ISCC'
    if (-not (Test-Path -LiteralPath $Output)) { New-Item -ItemType Directory -Path $Output | Out-Null }
    & $Iscc "/DAppVersion=$Version" "/DPgInstaller=$PostgresInstaller" (Join-Path $Here 'AXON-Setup.iss')
    if ($LASTEXITCODE -ne 0) { throw "ISCC failed (exit $LASTEXITCODE)." }

    $exe = Join-Path $Output "AXON-Setup-$Version.exe"
    if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw "ISCC finished but $exe is missing." }
    $hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
    $size = (Get-Item -LiteralPath $exe).Length
    Write-Host ''
    Write-Host ('Setup:  {0} ({1:N0} MB, {2:N0} bytes)' -f $exe, ($size / 1MB), $size) -ForegroundColor Green
    Write-Host "SHA256: $hash"
    exit 0
} catch {
    Write-Host "BUILD FAILED: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
