#!/usr/bin/env bash
# Replace the OWNER placeholder with your GitHub user or org before publishing.
# Usage: scripts/set-owner.sh your-github-login
set -euo pipefail
owner="${1:?usage: scripts/set-owner.sh <github-login>}"
[[ "$owner" =~ ^[A-Za-z0-9-]+$ ]] || { echo "invalid login" >&2; exit 2; }
files=$(grep -rl --exclude-dir=node_modules --exclude-dir=.git "quptey/trustdiff" . || true)
for f in $files; do sed -i.bak "s#quptey/trustdiff#${owner}/trustdiff#g" "$f" && rm -f "$f.bak"; done
echo "Updated: $files"
echo "Now run: npm run build && git commit -am 'chore: set repository owner'"
