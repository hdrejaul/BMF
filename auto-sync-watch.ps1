# Auto-Sync Watcher for Manobota (BMF)
# Automatically commits uncommitted edits AND pushes any unpushed commits to GitHub.

$repoPath = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repoPath

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  Manobota (BMF) Auto-Sync Watcher Active" -ForegroundColor Green
Write-Host "  Watching: $repoPath" -ForegroundColor Gray
Write-Host "  Target:   https://hdrejaul.github.io/Bashgari.Manobotar.Feriwala/" -ForegroundColor Gray
Write-Host "  Press Ctrl+C to stop." -ForegroundColor Yellow
Write-Host "==================================================" -ForegroundColor Cyan

while ($true) {
    $status = git status --porcelain
    if ($status) {
        $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
        Write-Host "[$timestamp] Edited files detected! Committing..." -ForegroundColor Yellow
        git add .
        git commit -m "Auto-sync update ($timestamp)" | Out-Null
    }

    $unpushed = git log origin/main..main --oneline 2>$null
    if ($unpushed -or $LASTEXITCODE -ne 0) {
        $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
        Write-Host "[$timestamp] Pushing updates to GitHub..." -ForegroundColor Yellow
        git push -u origin main
        if ($LASTEXITCODE -eq 0) {
            Write-Host "[$timestamp] Pushed to GitHub! Live site will update in 1-2 mins." -ForegroundColor Green
        } else {
            Write-Host "[$timestamp] Push failed. Check internet or GitHub login." -ForegroundColor Red
        }
    }

    Start-Sleep -Seconds 5
}
