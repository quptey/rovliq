# Installation

## Requirements

- **Node.js 20 or newer** (tested on 20, 22 and 24 in CI). Node 18 is end-of-life and not supported.
- **git** on `PATH` for `diff` / `scan --base` (any git version that supports `ls-files`, `ls-tree -l` and `cat-file --batch`; tested with git 2.4x). `scan` without `--base` works without git.
- No runtime npm dependencies.

## Option 1 — GitHub Action (recommended for teams)

See [github-action.md](github-action.md). Nothing to install; the Action runs the committed `dist/` with the runner's Node.js.

## Option 2 — run straight from GitHub

```bash
npx --yes github:quptey/rovliq scan
npx --yes github:quptey/rovliq scan --base main
```

npm downloads the repository at the default branch; `dist/` is committed, so no build step runs on your machine. Pin a release for reproducibility: `npx --yes github:quptey/rovliq#v0.2.0 scan`.

## Option 3 — from source

```bash
git clone https://github.com/quptey/rovliq
cd rovliq
npm ci
npm run build
node dist/cli.js --help
# optional: put `rovliq` on your PATH
npm link
```

## Option 4 — npm registry

Published as [`@quptey/rovliq`](https://www.npmjs.com/package/@quptey/rovliq) (binaries `rovliq` and the legacy alias `trustdiff`):

```bash
npm install -g @quptey/rovliq
rovliq --version
# or without installing
npx --yes @quptey/rovliq scan --base main
```

Do not install the unscoped npm package `trustdiff`: it is an **unrelated project** by another author (the reason this project was renamed; see [NAMING.md](../NAMING.md)).

## Platforms

| Platform | Status |
|---|---|
| Linux (ubuntu-latest) | CI on Node 20, 22, 24 |
| Windows (windows-latest) | CI on Node 22; also developed and tested locally on Windows 11 / Node 24 |
| macOS (macos-latest) | CI on Node 22 |

The symlink end-to-end test is skipped on Windows (creating symlinks needs extra privileges there); symlink handling is covered on Linux and macOS.

## Verify the install

```bash
rovliq --version
rovliq rules
```

## Uninstall

Nothing is written outside the directories you pass and the report files you request. Remove the clone (or `npm unlink`), and delete `.github/workflows/rovliq.yml` if you added the Action.
