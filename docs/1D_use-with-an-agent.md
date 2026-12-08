# 1D Use it with an AI coding agent

You need Node 22 or newer. No packages to install.

## Install
**Claude Code:** copy the `skill/` folder to `~/.claude/skills/milkdesign/` (on Windows, `C:\Users\<you>\.claude\skills\milkdesign\`).

**Codex or another agent:** copy the folder into that tool's skills folder. Check its documentation for the exact location. The checker runs anywhere Node runs.

## First run
The first time you use a verb on a new machine, the agent asks five questions and saves the answers to `~/.milkdesign/0A_owner.json`: screenshot sizes, your approve and commit phrases, default locale, whether an em or en dash in client copy is a suggestion or a block, and your default lane.

## Then say
```
milk start          # new site
milk storyboard     # the plan, with real copy
milk build          # after you approve
milk check          # run the checker
milk review         # fresh reviewer
milk ready          # ship check
```
Say just `milk` and the agent offers the next three sensible steps.

## Optional: run the checker after every edit
Add this to your Claude Code settings so a block is caught the moment a file is written:
```json
{ "hooks": { "PostToolUse": [ { "matcher": "Write|Edit|MultiEdit",
  "hooks": [ { "type": "command",
  "command": "node <path-to>/milkdesign/scripts/milkcheck/3A_milkcheck.mjs --hook" } ] } ] } }
```
It only checks `.html`, `.htm` and `.css`, only reports blocks, and only runs inside a project that has a `.milkdesign/0B_milkdesign.json`.

## Rebrand it for yourself
`node scripts/4F_rename.mjs --dry-run --name "<New Name>" --verb <word>` previews the rename. Run again without `--dry-run` to apply it.

## Privacy
No script uses the network. No telemetry. No account. Owner settings and the portfolio registry stay in `~/.milkdesign/` on your machine.
