# DSH GitHub (dsh-github)

A native plugin for the [dsh-go](https://github.com/ccch1mneyyy/dsh-Go) phone app: **handle GitHub from your phone** — create repos, push code, and fork + clone anyone's project. One entry: All features → Plugins → GitHub repos.

## What it does

| Where | What |
|---|---|
| Plus-panel tools | **Add repo**: fork (optional) + clone any public project; **Setup**: paste a GitHub token to connect |
| Repo panel | Account, new repo, add repo (fork + clone), current repo, my repos (tap to switch or clone), local working copies, sync, push, refresh |

## Shen knowledge base (merged in 0.2.0)

The former standalone `local-shen` plugin is now part of this one: the repo panel has a
"Shen knowledge base" block that pushes `~/.dsh/.agent-presets/self-evolving` to the private
`owner/shen-plan` repository, and pulls it back on a new device.

| Action | Effect |
|---|---|
| Push | Sends `memory.md`, `PLAN-shen.md`, `USAGE.md`, `ledger/`, `traces/`, `gaps/`, `eval/`, `migrate/`, `sources/`; skips `sync/` (holds token source), `__pycache__`, `.bak`, logs |
| Pull | Restores those entries from the repo |
| Create | Creates the private repo only if missing, otherwise reuses it |

Push goes through the same Git Data API path: no Python, no local `git`.

## Install

Requires the dsh-go phone app (local engine) and dsh ≥ 0.2.1-rc.2. **No local `git` needed**: pull, push and clone all go through the Git Data API on `api.github.com`.

```sh
git clone https://github.com/manke5201314-svg/dsh-github.git
dsh plugin --profile web add ./dsh-github
```

Then restart the engine once from the app's Engine screen (or reopen the app).

## Getting started

1. On github.com → Settings → Developer settings → Personal access tokens, create a token with `repo` scope.
2. Open the plugin's repo panel and paste the token into "Setup", then save.
3. From then on: type a repo name in the composer and tap **New repo**; or open a local project and tap **Push**; or use **Add repo** in the plus panel with someone's repo URL.

Local working copies default to `/sdcard/DeepSeek/github` and can be changed in the panel.

## Privacy and security

- The GitHub token lives only in `$DSH_HOME/dsh-go/plugin-data/dsh-go-github/config.json` (mode 600, survives plugin upgrades). It never appears in views, toasts, or logs, and is never sent anywhere except `api.github.com`.
- Network requests go only to `api.github.com`; git operations use the local `git`.
- The composer/clipboard is read only when you tap a button (repo name and repo URL), never conversation content.

## Known limits

- Bring your own GitHub token (classic with `repo`, or fine-grained with Contents read/write + Administration read).
- The token must be configured before anything else works; otherwise the strip shows "offline".
- Cloning/pushing large repos depends on the phone's network; operations show a pending state.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT
