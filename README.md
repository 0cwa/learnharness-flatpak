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

The app uses Wayland with X11 fallback, graphics acceleration, audio for dictation, and networking for model providers and the loopback server. Use the file picker for imports. Only grant folders you intend to share. A path typed into the app does not grant filesystem access.

The profile is separate from other LearnHarness installations. Back up `~/.var/app/io.github._0cwa.LearnHarness/` with the app closed. This directory may contain credentials. The package does not mount your home directory or expose host command execution.

Use a provider key or configure a local OpenAI-compatible endpoint in Settings → Providers. Include the full base path, for example `http://127.0.0.1:11434/v1`. On-device dictation requires a separate model download.

Claude Code and Antigravity are optional. Host installations and logins are not inherited. Put compatible standalone Linux executables named `claude` or `agy` in `~/.var/app/io.github._0cwa.LearnHarness/.local/bin/`, mark them executable and restart. Sign in separately inside the sandbox. CLI tools and local MCP servers must bring any dependencies missing from the runtime. Only install trusted plugins and tools, which can access app data.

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

For a new deployment, select GitHub Actions as the Pages source, configure repository secrets `FLATPAK_GPG_PRIVATE_KEY` (armored signing key) and `FLATPAK_GPG_KEY_ID` (fingerprint), then set `PUBLISH_FLATPAK_REPO=true`. Signing runs separately from the build. If publication fails after tagging, rerun the release workflow for that tag and the Pages workflow on main.

LearnHarness is licensed under AGPL-3.0-only. The manifest identifies the exact upstream release. Its [corresponding source](https://github.com/amosblomqvist/learnharness/tags) and the [packaging changes](patches/patch-shell.py) are available for rebuilding.
