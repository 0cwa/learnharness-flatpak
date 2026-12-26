# LearnHarness Flatpak

An unofficial x86_64 Linux package of [LearnHarness](https://github.com/amosblomqvist/learnharness). The package uses the upstream Electron AppImage and its bundled local server. Report packaging problems [here](https://github.com/0cwa/learnharness-flatpak/issues) and application problems [upstream](https://github.com/amosblomqvist/learnharness/issues).

## Install and update

Install from the signed [Flatpak repository](https://0cwa.github.io/learnharness-flatpak/).

```sh
flatpak install --user https://0cwa.github.io/learnharness-flatpak/learnharness.flatpakref
flatpak run io.github._0cwa.LearnHarness
```

To add the remote explicitly and install from it, run

```sh
flatpak remote-add --user --if-not-exists learnharness https://0cwa.github.io/learnharness-flatpak/learnharness.flatpakrepo
flatpak install --user learnharness io.github._0cwa.LearnHarness
```

Update through your software center or run `flatpak update --user io.github._0cwa.LearnHarness`. Flatpak manages application updates. LearnHarness still manages community plugin updates. Standalone bundles and checksums are available from [Releases](https://github.com/0cwa/learnharness-flatpak/releases).

## Sandbox and providers

Use the file picker for imports. Only grant folders you intend to share. A path typed into the app does not grant filesystem access. On Wayland sessions, `startlearnharness` launches Electron with `--ozone-platform=wayland`; otherwise it uses `x11`.

### Default permissions

These are all `finish-args` in [`io.github._0cwa.LearnHarness.yml`](io.github._0cwa.LearnHarness.yml) (enforced by [`scripts/check-flatpak-security.py`](scripts/check-flatpak-security.py)):

| Permission | Why |
|---|---|
| `--device=dri` | GPU rendering and graphics acceleration |
| `--socket=wayland` | Native Wayland display |
| `--socket=fallback-x11` | X11 display when no Wayland session is available |
| `--socket=pulseaudio` | Audio (for dictation) |
| `--share=ipc` | Shared memory for X11 and Electron |
| `--share=network` | Model providers and the bundled loopback server |
| `--env=GTK_USE_PORTAL=1` | Portal-based file picker instead of broad filesystem access |
| `--persist=.local/bin` | Sandbox-local CLI executables (appended to `PATH` by [`startlearnharness`](startlearnharness)) |
| `--persist=.claude` | Claude Code state (exported as `CLAUDE_CONFIG_DIR`) |
| `--persist=.gemini` | Antigravity/Gemini state |

### Left out by default

| Omitted | How it works instead |
|---|---|
| Home directory and broad host filesystems | Use the portal file picker or grant per-folder `--filesystem` overrides |
| Host command execution (`org.freedesktop.Flatpak`) | Not granted |
| Session and system D-Bus policies | None declared; rejected by [`scripts/check-flatpak-security.py`](scripts/check-flatpak-security.py) |
| Host SSH/GPG agents and host keyrings | Not granted |
| Host `~/.local/bin`, `~/.claude`, and `~/.gemini` | Separate app-private `--persist` directories under `~/.var/app/io.github._0cwa.LearnHarness/` |
| Host CLI installs, logins, and MCP dependencies | Install compatible standalone Linux executables inside the sandbox |

### Data paths

All persistent app state lives under `~/.var/app/io.github._0cwa.LearnHarness/`; other sandbox `$HOME` paths are discarded on exit. Back up this directory with the app closed—it may contain credentials. The profile is separate from other LearnHarness installations.

| Path | Purpose |
|---|---|
| `~/.var/app/io.github._0cwa.LearnHarness/config/` | `XDG_CONFIG_HOME`; Electron profile and app state live in `config/LearnHarness/` (`data/` with `chats/`, `plugins/`, and `settings.json`; `logs/`; and credential files such as `auth.json`) |
| `~/.var/app/io.github._0cwa.LearnHarness/data/` | `XDG_DATA_HOME` |
| `~/.var/app/io.github._0cwa.LearnHarness/cache/` | `XDG_CACHE_HOME` |
| `~/.var/app/io.github._0cwa.LearnHarness/.local/state/` | `XDG_STATE_HOME` (created and persisted by Flatpak on demand) |
| `~/.var/app/io.github._0cwa.LearnHarness/.local/bin/` | `--persist=.local/bin`; optional `claude` or `agy` executables (appended to `PATH`) |
| `~/.var/app/io.github._0cwa.LearnHarness/.claude/` | `--persist=.claude`; exported as `CLAUDE_CONFIG_DIR` |
| `~/.var/app/io.github._0cwa.LearnHarness/.gemini/` | `--persist=.gemini` |

Use a provider key or configure a local OpenAI-compatible endpoint in Settings → Providers. Include the full base path, for example `http://127.0.0.1:11434/v1`. On-device dictation requires a separate model download.

Claude Code and Antigravity are optional (host installs are not inherited; see [Left out by default](#left-out-by-default) and [Data paths](#data-paths)). Put compatible standalone Linux executables named `claude` or `agy` in `~/.var/app/io.github._0cwa.LearnHarness/.local/bin/`, mark them executable and restart. Sign in separately inside the sandbox. CLI tools and local MCP servers must bring any dependencies missing from the runtime. Only install trusted plugins and tools, which can access app data.

## Build and test

Use Flatpak Builder with Flathub configured, the Freedesktop 26.08 SDK, Platform and Electron2 BaseApp. Source checks use Python 3 and Node.js 24 or newer.

```sh
just check
just build-bundle
bash tests/check-publication.sh installed learnharness-x86_64.flatpak
```

Run the installed check in a disposable account. It installs and removes the bundle, checks the permissions, loads native modules and runs a practice session against a loopback fixture across two server starts.

## Maintenance

The scheduled workflow checks stable upstream releases every six hours. It requires the exact x86_64 filename and GitHub SHA-256 digest, updates the manifest and AppStream history together, and tests the candidate before pushing the commit and tag atomically. An unexpected Electron shell layout fails the build for manual review.

For a new deployment, select GitHub Actions as the Pages source, configure repository secrets `FLATPAK_GPG_PRIVATE_KEY` (armored signing key) and `FLATPAK_GPG_KEY_ID` (fingerprint), then set the repository variable `PUBLISH_FLATPAK_REPO=true`. Signing runs separately from the build. If publication fails after tagging, rerun the release workflow for that tag and the Pages workflow on main.

LearnHarness is licensed under AGPL-3.0-only. The manifest identifies the exact upstream release. Its [corresponding source](https://github.com/amosblomqvist/learnharness/tags) and the [packaging changes](patches/patch-shell.py) are available for rebuilding.
