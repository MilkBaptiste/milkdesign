# Weekly MilkDesign growth job. Folds new inbox entries into the docs, scrubs, scans, commits locally.
# Never pushes. Pushing is a separate step the owner approves (scripts/3E_publish.ps1).
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo
$log = Join-Path $repo '.weekly.log'
function Log($m) { Add-Content -Path $log -Value ("{0} {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm'), $m) }

$inbox = Join-Path $repo '2A_learnings-inbox.md'
$growth = Join-Path $repo 'docs/1G_growth.md'
$marker = '<!-- new entries go below this line -->'
$text = Get-Content $inbox -Raw
$idx = $text.IndexOf($marker)
if ($idx -lt 0) { Log 'inbox marker missing, stopping'; exit 1 }
$head = $text.Substring(0, $idx + $marker.Length)
$new = $text.Substring($idx + $marker.Length).Trim()
$count = ([regex]::Matches($new, '(?m)^### ')).Count

if ($count -gt 0) {
  Add-Content -Path $growth -Value ("`r`n" + $new + "`r`n")
  Set-Content -Path $inbox -Value ($head + "`r`n") -NoNewline
  Log "folded $count entries"
} else { Log 'no new entries' }

node scripts/3B_gen-rules-doc.mjs | Out-Null
node scripts/3C_scrub.mjs
if ($LASTEXITCODE -ne 0) {
  Log 'scrub FAILED, rolling back working changes and not committing'
  git checkout -- . 2>$null
  exit 2
}

git add -A
$changed = git status --porcelain
if (-not $changed) { Log 'nothing to commit'; exit 0 }
git commit -q -m "Weekly design notes: $count new" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`nClaude-Session: https://claude.ai/code/session_019A2NbTw5AeDzVQqNnwxcfM"
Set-Content -Path (Join-Path $repo '.pending-publish') -Value ("{0} {1} new notes" -f (Get-Date -Format 'yyyy-MM-dd'), $count)
Log "committed locally, $count notes, waiting for owner approval to push"
