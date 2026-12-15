$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$backupRoot = Join-Path (Split-Path -Parent $repoRoot) 'roxtech-online-backup-latest'
$bundlePath = Join-Path $backupRoot 'roxtech-website-repo.bundle'
$liveHtmlPath = Join-Path $backupRoot 'live-homepage-snapshot.html'
$infoPath = Join-Path $backupRoot 'BACKUP_INFO.txt'

New-Item -ItemType Directory -Force -Path $backupRoot | Out-Null

# Mirror all repository files except transient/install directories and previously generated snapshots inside $backupRoot
& robocopy $repoRoot $backupRoot /MIR /XD ".git" "node_modules" ".wrangler" /XF "roxtech-website-repo.bundle" "live-homepage-snapshot.html" "BACKUP_INFO.txt" /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null
if ($LASTEXITCODE -ge 8) {
  throw "robocopy failed with exit code $LASTEXITCODE"
}

# Reset exit code from robocopy (robocopy returns 1/2/3 on success)
$global:LASTEXITCODE = 0

# Export complete Git repository bundle (all branches, commits, tags)
$tmpBundle = "$bundlePath.tmp"
if (Test-Path $tmpBundle) { Remove-Item -Force $tmpBundle }
& git -C $repoRoot bundle create $tmpBundle --all
if ($LASTEXITCODE -ne 0) {
  throw "git bundle create failed with exit code $LASTEXITCODE"
}
Move-Item -Force $tmpBundle $bundlePath

# Best-effort snapshot of currently served live HTML (falls back silently if offline/sandboxed)
$liveCaptured = $false
try {
  $curlCmd = Get-Command curl.exe -ErrorAction SilentlyContinue
  if ($curlCmd) {
    $tmpHtml = "$liveHtmlPath.tmp"
    & curl.exe -4 -fsSL --compressed --max-time 15 "https://roxtech.online/" -o $tmpHtml 2>$null
    if ($LASTEXITCODE -eq 0 -and (Test-Path $tmpHtml) -and (Get-Item $tmpHtml).Length -gt 1024) {
      Move-Item -Force $tmpHtml $liveHtmlPath
      $liveCaptured = $true
    } elseif (Test-Path $tmpHtml) {
      Remove-Item -Force $tmpHtml -ErrorAction SilentlyContinue
    }
  }
} catch {
  # Ignore network errors when syncing offline or inside sandboxed Git hooks
}
$global:LASTEXITCODE = 0

$commitHash = (& git -C $repoRoot rev-parse HEAD 2>$null)
$commitSubject = (& git -C $repoRoot log -1 --pretty=%s 2>$null)
$branchName = (& git -C $repoRoot rev-parse --abbrev-ref HEAD 2>$null)
$timestamp = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz')

@(
  "RoxTech Automatic Website Backup"
  "Updated: $timestamp"
  "Source Repo: $repoRoot"
  "Backup Folder: $backupRoot"
  "Branch: $branchName"
  "Latest Commit: $commitHash"
  "Commit Message: $commitSubject"
  "Git Bundle: roxtech-website-repo.bundle"
  "Live Homepage Snapshot Captured: $liveCaptured"
) | Set-Content -Path $infoPath -Encoding UTF8

Write-Output "Backup synced to $backupRoot (commit $commitHash)"
