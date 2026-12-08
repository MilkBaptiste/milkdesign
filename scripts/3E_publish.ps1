# Run only after the owner approves. Pushes the local weekly commits to GitHub.
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo
node scripts/3C_scrub.mjs
if ($LASTEXITCODE -ne 0) { Write-Host 'Scrub failed, not pushing.'; exit 2 }
git push origin HEAD
if ($LASTEXITCODE -eq 0) { Remove-Item (Join-Path $repo '.pending-publish') -ErrorAction SilentlyContinue }
