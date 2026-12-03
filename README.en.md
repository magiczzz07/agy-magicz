# AGY MagicZ

[Tiếng Việt](README.md) | English

An isolated Antigravity distribution customized for **MagicZ** (Windows x64, macOS Apple Silicon / Intel, and Linux x64) featuring a Vietnamese management UI, native third-party OpenAI-compatible model connections, **MagicZ ChatGPT** sign-in, and multi-account Google / ChatGPT switching.

AGY MagicZ uses an isolated application identifier (`com.local.agy-magicz`), user data directory (`AGY MagicZ`), credential storage slot (`agy-mgz-001`), and `agy-magicz://` URL callback scheme so it never overwrites the original Antigravity or AGY Lab configuration.

> **Unofficial project.** AGY MagicZ is based on [agy-lab](https://github.com/Fanch-hui/agy-lab) (MIT License) and is not affiliated with Google, Antigravity, or OpenAI. This repository publishes only source code and local build scripts—no Antigravity binaries, `app.asar`, or prebuilt Electron archives are distributed.

## Local Build

Requires Python 3.11+, Node.js 22.12+, and `@electron/asar` (macOS also requires Xcode Command Line Tools).

1. Install dependencies:
   ```sh
   npm install
   ```
2. Download the Electron zip for your platform and `SHASUMS256.txt` from [Electron 44.9.1](https://github.com/electron/electron/releases/tag/v44.9.1), place them in `build/source/`, and rename the manifest to `electron-44.9.1-SHASUMS256.txt`.
3. Run the build script:

### Windows x64

```powershell
python scripts\build_app.py --source "$env:LOCALAPPDATA\Programs\antigravity"
```

Outputs to `dist\AGY MagicZ\AGY MagicZ.exe`.

### macOS

```sh
python3 scripts/build_app.py --source /Applications/Antigravity.app
```

### Linux x64

```sh
python3 scripts/build_app.py --source build/source/Antigravity-x64
```

## Attribution

- Derived from [agy-lab](https://github.com/Fanch-hui/agy-lab) by **Fanch-hui** under the MIT License ([LICENSE](LICENSE)).
