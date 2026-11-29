# Publishing checklist

Run these from the repository root on your own machine.

```bash
# 0. Sanity
npm install && npm test

# 1. Set your GitHub login in all URLs
scripts/set-owner.sh <your-github-login>
npm run build
git add -A && git commit -s -m "chore: set repository owner"

# 2. Log in to GitHub (opens a browser; never paste tokens into chats)
gh auth login

# 3. Create the public repository and push
gh repo create <your-github-login>/trustdiff --public \
  --description "See what a pull request lets AI coding agents execute" \
  --source . --remote origin --push

# 4. Topics, Discussions, private vulnerability reporting
gh repo edit --add-topic ai-agents,security,mcp,claude-code,cursor,github-action,supply-chain,sarif
gh repo edit --enable-discussions
gh api -X PUT repos/<your-github-login>/trustdiff/private-vulnerability-reporting

# 5. Release + Action tags (after CI is green)
git tag -a v0.1.0 -m "v0.1.0" && git tag -f v0 && git push origin v0.1.0 && git push -f origin v0
gh release create v0.1.0 --title "trustdiff 0.1.0" --notes-file CHANGELOG.md

# 6. npm (optional; check the name first)
npm view trustdiff || echo "name looks free"
npm publish --access public
```

After publishing, verify in a browser: README renders, the Actions tab shows a green `ci`, the Release exists, and the example workflow works in a test repo.
