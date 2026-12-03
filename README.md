# AGY MagicZ

English | [Tiếng Việt](README.vi.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Platforms](https://img.shields.io/badge/Platforms-Windows%20x64%20%7C%20macOS%20%7C%20Linux%20x64-informational)
![Electron](https://img.shields.io/badge/Electron-44.9.1-47848F)
![Node.js](https://img.shields.io/badge/Node.js-22.12%2B-339933)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB)

**AGY MagicZ** is an isolated, locally built Antigravity distribution customized for **MagicZ** on **Windows x64**, **macOS (Apple Silicon & Intel)**, and **Linux x64**. It brings native **OpenAI-compatible third-party models**, **MagicZ ChatGPT** integration, **Orchestrator Planner/Executor routing**, **multi-account Google & ChatGPT switching**, and a **Vietnamese management UI**—all without touching or overwriting your original Antigravity installation.

> [!WARNING]
> **Unofficial Community Project.** AGY MagicZ is based on [agy-lab](https://github.com/Fanch-hui/agy-lab) (MIT License) and is not affiliated with Google, Antigravity, or OpenAI. This repository publishes only source code and local build scripts—no Antigravity executables, `app.asar`, icons, or prebuilt Electron archives are distributed. Build your copy locally from an official Antigravity installation you legitimately obtained, and review applicable Terms of Service before using experimental subscription sharing.

---

## Table of Contents

- [Screenshots](#screenshots)
- [Key Features](#key-features)
- [Isolation Architecture](#isolation-architecture)
- [Supported Platforms & Requirements](#supported-platforms--requirements)
- [Local Build Guide](#local-build-guide)
- [Detailed Usage Guide](#detailed-usage-guide)
  - [1. Opening Accounts & Model Connections](#1-opening-accounts--model-connections)
  - [2. Connecting OpenAI-Compatible Models (API Key)](#2-connecting-openai-compatible-models-api-key)
  - [3. Connecting MagicZ ChatGPT (Experimental)](#3-connecting-magicz-chatgpt-experimental)
  - [4. Using Models in Chat & Orchestrator](#4-using-models-in-chat--orchestrator)
  - [5. Managing Multiple Google Accounts](#5-managing-multiple-google-accounts)
  - [6. Syncing Conversation History & Shared Rules/Skills](#6-syncing-conversation-history--shared-rulesskills)
  - [7. WSL Workspaces & SSH Remote Hosts](#7-wsl-workspaces--ssh-remote-hosts)
- [Diagnostics & Troubleshooting](#diagnostics--troubleshooting)
- [Security, Privacy & Account Risk Notes](#security-privacy--account-risk-notes)
- [Development & Testing](#development--testing)
- [Attribution & License](#attribution--license)

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/assets/model-picker.png" alt="AGY MagicZ Model Picker with MagicZ ChatGPT and Thinking Effort levels" />
      <br />
      <sub><strong>Native Model Picker</strong> — <code>MagicZ ChatGPT</code> models alongside official Gemini &amp; Claude models with per-model Thinking Effort levels</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/assets/orchestrator-settings.jpg" alt="Orchestrator Settings with MagicZ ChatGPT Executor Model" />
      <br />
      <sub><strong>Orchestrator Settings</strong> — Assign any <code>MagicZ ChatGPT</code> or third-party model as Planner or Executor</sub>
    </td>
  </tr>
</table>

---

## Key Features

- **Native Third-Party OpenAI-Compatible Models**: Connect any OpenAI-compatible provider (OpenAI, DeepSeek, xAI, OpenRouter, local vLLM/LM Studio/Ollama, etc.) via `/chat/completions` or `/responses`, configure context windows (`8K`–`10M`), customize `reasoning_effort` levels, and probe tool calling before use.
- **MagicZ ChatGPT Integration**: Authorize your ChatGPT account via browser OAuth, fetch available models, switch between multiple ChatGPT accounts with zero restart, and use them directly inside the native model picker.
- **Full Orchestrator Compatibility**: Mix and match official Google models and third-party / `MagicZ ChatGPT` models across turns or assign them to **Orchestrator Model** (Planner) and **Executor Model** roles.
- **Multi-Account Google Management**: Store multiple Google accounts encrypted via OS credential storage, import Refresh Tokens (bare `1//...` tokens or JSON exports), and switch accounts cleanly with automatic language server reload.
- **Vietnamese Management Interface**: Tray menu items, dialogs, status/error messages, and the **Tài khoản & Kết nối Mô hình** (*Accounts & Model Connections*) window are fully localized in Vietnamese.
- **Strict Side-by-Side Isolation**: Separate App ID, user data folder, URL callback scheme, and OS credential slot so AGY MagicZ runs safely alongside original Antigravity.

---

## Isolation Architecture

AGY MagicZ can be installed and launched **side-by-side** with the official Antigravity app (and even AGY Lab) without overwriting settings or login sessions:

| Component | Official Antigravity | AGY MagicZ |
| :--- | :--- | :--- |
| **Product / Display Name** | `Antigravity` | `AGY MagicZ` |
| **App / Bundle ID** | `com.google.antigravity` | `com.local.agy-magicz` |
| **URL Callback Scheme** | `antigravity://` | `agy-magicz://` |
| **User Data Directory (Windows)** | `%APPDATA%\Antigravity` | `%APPDATA%\AGY MagicZ` |
| **User Data Directory (macOS)** | `~/Library/Application Support/Antigravity` | `~/Library/Application Support/AGY MagicZ` |
| **User Data Directory (Linux)** | `~/.config/Antigravity` | `~/.config/AGY MagicZ` |
| **OS Credential Slot** | Default `antigravity` slot | Isolated `agy-mgz-001` (`gemini:agy-mgz-001`) |
| **Conversation History** | Native `~/.gemini/antigravity` | **Separate** by default (optional **Synced** toggle) |
| **Global Rules & Skills** | `~/.gemini/GEMINI.md` & `~/.gemini/config/skills` | Symlinked to `~/.gemini` on startup so edits sync |

---

## Supported Platforms & Requirements

| Platform | Supported Official Antigravity Versions | Build Output |
| :--- | :--- | :--- |
| **Windows x64** | `2.35.1`, `2.35.2`, `2.36.0` | `dist\AGY MagicZ\AGY MagicZ.exe` |
| **macOS Apple Silicon (`arm64`)** | `2.35.1`, `2.35.2`, `2.36.0` | `dist/AGY MagicZ.app` |
| **macOS Intel (`x64`)** | `2.36.0` | `dist/AGY MagicZ.app` |
| **Linux x64** *(Experimental)* | `2.36.0` | `dist/AGY MagicZ/AGY MagicZ` |

**Build Prerequisites:**
- **Python 3.11+**
- **Node.js 22.12+** (with `npm`)
- **macOS builds only:** Xcode Command Line Tools (`clang`, `codesign`)
- **Official Antigravity** installation (or extracted Linux tarball) matching one of the supported SHA-256 verified versions above
- **Electron v44.9.1** release archive + checksum manifest

---

## Local Build Guide

### Step 1: Clone & Install Build Tools

```sh
git clone https://github.com/magiczzz07/agy-magicz.git
cd agy-magicz
npm install
```

### Step 2: Download Verified Electron 44.9.1 Assets

1. Open the official [Electron v44.9.1 Release](https://github.com/electron/electron/releases/tag/v44.9.1) page.
2. Download `SHASUMS256.txt` and the archive for your target platform:
   - **Windows x64**: `electron-v44.9.1-win32-x64.zip`
   - **macOS Apple Silicon**: `electron-v44.9.1-darwin-arm64.zip`
   - **macOS Intel**: `electron-v44.9.1-darwin-x64.zip`
   - **Linux x64**: `electron-v44.9.1-linux-x64.zip`
3. Place both files inside `build/source/` and rename `SHASUMS256.txt` to `electron-44.9.1-SHASUMS256.txt`:

```text
agy-magicz/
└── build/
    └── source/
        ├── electron-44.9.1-SHASUMS256.txt
        └── electron-v44.9.1-win32-x64.zip   # (or darwin-arm64 / darwin-x64 / linux-x64)
```

### Step 3: Build for Your Platform

#### Windows x64

```powershell
python scripts\build_app.py --source "$env:LOCALAPPDATA\Programs\antigravity"
```

- **Output:** `dist\AGY MagicZ\AGY MagicZ.exe`
- **Optional provenance check against an official Google-signed NSIS installer:**
  ```powershell
  python scripts\build_app.py --source "$env:LOCALAPPDATA\Programs\antigravity" --installer C:\path\to\Antigravity-x64.exe
  ```
- **Optional WSL / SSH remote support (2.36.0 only):** Download the official Linux x64 language server (`language_server-linux-x64`) and pass `--linux-server`:
  ```powershell
  python scripts\build_app.py --source "$env:LOCALAPPDATA\Programs\antigravity" --linux-server C:\path\to\language_server-linux-x64
  ```

#### macOS (Apple Silicon & Intel)

```sh
python3 scripts/build_app.py --source /Applications/Antigravity.app
```

- **Output:** `dist/AGY MagicZ.app`
- Verifies Google's official code signature on the source app, patches `app.asar` and `language_server`, builds the native launcher (`AGYMagicZLauncher`), and applies local ad-hoc signatures.
- Add `--linux-server /path/to/language_server-linux-x64` for SSH remote host support.

#### Linux x64 *(Experimental)*

Download and extract the official `Antigravity.tar.gz` (`2.36.0`), then build:

```sh
tar -xzf build/source/Antigravity.tar.gz -C build/source
python3 scripts/build_app.py --source build/source/Antigravity-x64
"dist/AGY MagicZ/AGY MagicZ"
```

> [!NOTE]
> On Ubuntu 24.04+ with AppArmor user-namespace restrictions, if startup fails with `No usable sandbox`, configure an AppArmor profile with `userns,` for your trusted executable path (do not bypass with `--no-sandbox`).

#### Common Build Flags

| Flag | Description |
| :--- | :--- |
| `--source <path>` | Path to the official Antigravity installation |
| `--output <path>` | Custom output path inside `dist/` (existing directories are never overwritten) |
| `--linux-server <path>` | Bundle verified `language_server-linux-x64` for WSL (Windows) and SSH remote hosts |
| `--no-ssh` | Disable SSH remote host support at build time |
| `--zh <path>` | Optional checkout of `antigravity-zh` to bundle Chinese translation for the core Antigravity IDE UI |

---

## Detailed Usage Guide

### 1. Opening Accounts & Model Connections

After launching **AGY MagicZ** and signing in with Google in the main window:
- **Windows / Linux (with system tray)**: Right-click the **AGY MagicZ** tray icon → **Tài khoản & Kết nối Mô hình…**
- **macOS**: Open the top application menu **AGY MagicZ → Tài khoản & Kết nối Mô hình…**
- **Linux (GNOME without tray)**: Right-click **AGY MagicZ** in the app launcher → **Tài khoản & Kết nối Mô hình…** (or launch with `--agy-magicz-open-connections`).

### 2. Connecting OpenAI-Compatible Models (API Key)

In the **Thêm mô hình** (*Add Models*) section:
1. **URL gốc API**: Enter the provider's base URL (e.g., `https://api.openai.com/v1`, `https://api.deepseek.com/v1`, `https://api.x.ai/v1`, or `http://127.0.0.1:1234/v1`).
   - External endpoints **must use HTTPS**. Plaintext HTTP is permitted only for `localhost`, loopback, and private/LAN ranges (`10.x`, `172.16–31.x`, `192.168.x`, `169.254.x`, `fc00::/7`, `fe80::/10`, single-label hosts, `.local`, `.internal`, `.home.arpa`).
2. **API Key**: Enter your key (can be left blank for local servers).
3. Click **Lấy danh sách mô hình** (*Fetch Models*), filter/select the models you want, and click **Thêm mô hình đã chọn** (*Add Selected Models*).
4. **Restart AGY MagicZ** so the language server loads the newly registered models into the picker.

Under **Mô hình đã thêm** (*Added Models*), each connection lets you configure:
- **Ngữ cảnh** (`8K`–`10M` tokens) — takes effect after restarting AGY MagicZ.
- **Định dạng API** (`Chat` `/chat/completions` or `Responses` `/responses`) — applies from the next request (official OpenAI & MagicZ ChatGPT auto-select this).
- **Suy luận** (`None`, `Minimal`, `Low`, `Medium`, `High`, `Xhigh`, `Max`) — controls `reasoning_effort` levels shown in the model picker; click **Khôi phục tự động nhận diện** to revert to auto-detection.
- **Kiểm tra hội thoại** / **Kiểm tra công cụ** — verifies basic text generation and tool-calling round-trips before using a model in agent tasks.

### 3. Connecting MagicZ ChatGPT (Experimental)

1. Under **MagicZ ChatGPT**, click **Đăng nhập với ChatGPT** (*Sign in with ChatGPT*).
2. Complete authorization in your browser and allow subscription sharing, then return to AGY MagicZ.
3. Click **Lấy mô hình MagicZ ChatGPT**, check the models you want, and click **Thêm mô hình đã chọn**.
4. **Restart AGY MagicZ**. Added models appear in the model menu as `<model> · MagicZ ChatGPT` with their supported Thinking Effort levels.
5. **Multiple ChatGPT Accounts**: Click **Thêm tài khoản ChatGPT** to add another account (switch accounts in your browser first before authorizing). Click **Chuyển** on any row to switch active quota immediately with **no restart required**.

### 4. Using Models in Chat & Orchestrator

- Select any added model directly in the bottom-left **Model** dropdown (and choose its **Thinking effort** level if enabled).
- Open **Settings → Models → Orchestrator Settings** to assign third-party or `MagicZ ChatGPT` models as either **Orchestrator Model** or **Executor Model**.
- File edits, terminal commands, and tool approvals remain handled safely by Antigravity's native runtime.

### 5. Managing Multiple Google Accounts

Under **Tài khoản Google** (*Google Accounts*):
- **Remember Current**: Any Google account signed into the main window is automatically captured and marked **Hiện tại** (*Current*).
- **Add Another Account**: Click **Thêm tài khoản Google** — AGY MagicZ saves the current session, logs out the main window cleanly, and lets you sign in with another Google account.
- **Import Refresh Token**: Click **Nhập Refresh Token** and paste either a single `1//...` refresh token (with email) or a JSON export from Antigravity account managers (`{ accounts: [...] }`, array, or object).
- **Switch / Remove**: Click **Chuyển** (*Switch*) to reload the language server and main window into that account, or **Xóa** (*Remove*) to forget it locally.

> [!IMPORTANT]
> **Do not use the main window's built-in Sign Out button when switching accounts.** Signing out inside the main window revokes the Google refresh token on Google's side. Always use **Thêm tài khoản Google** or **Chuyển** in **Tài khoản & Kết nối Mô hình**.

### 6. Syncing Conversation History & Shared Rules/Skills

- **Global Rules & Skills**: On startup, AGY MagicZ symlinks `~/.gemini/GEMINI.md`, `~/.gemini/skills`, and `~/.gemini/config/skills` to your original `~/.gemini` copy so rules and skills stay synchronized automatically.
- **Conversation History Mode**: Under **Lịch sử hội thoại → Với Antigravity gốc**:
  - **Độc lập** *(Default)*: Keeps AGY MagicZ conversations separate from original Antigravity (`*.lab-local` backup preserved when toggling). Both apps can run simultaneously without conflict.
  - **Đồng bộ**: Symlinks `conversations`, `brain`, `annotations`, and `presence` directories to original Antigravity. **Do not run both apps at the same time while Synced**—AGY MagicZ will warn you on startup if the original app is running.

### 7. WSL Workspaces & SSH Remote Hosts

- Requires building with `--linux-server /path/to/language_server-linux-x64` (`2.36.0`).
- **WSL (Windows 11 22H2+)**: Enable mirrored networking in `%UserProfile%\.wslconfig`:
  ```ini
  [wsl2]
  networkingMode=mirrored
  ```
  Then run `wsl --shutdown` and reopen AGY MagicZ so the WSL language server can reach the Windows model proxy. (Note: Google multi-account switching is not supported inside WSL workspaces.)
- **SSH Remote Hosts**: AGY MagicZ installs its patched Linux server under `~/.agy-lab-hub-server` and `~/.agy-lab/gemini` on the host, keeping `~/.antigravity-hub-server` and `~/.gemini` untouched. Requires `AllowTcpForwarding` on the SSH host and `curl` or `wget` for the forward verification check.

---

## Diagnostics & Troubleshooting

From the tray / application menu:
- **Hiển thị Danh sách Yêu cầu Đám mây** (*Show Cloud Request Inventory*): Opens the request inventory JSON showing paths, query parameter keys, status codes, prompt-cache hit stats, and structural schemas—never headers, tokens, or message bodies.
- **Xuất Chẩn đoán Mô hình** (*Export Model Diagnostics*): Exports the live model catalog returned by `GetUserStatus` from the language server to inspect why a model or effort level is hidden or filtered.

**Common Issues:**
- **Newly added models don't appear in the model picker**: Restart AGY MagicZ completely (the language server reads the model catalog on startup).
- **Build fails with SHA-256 mismatch**: Ensure your original Antigravity installation is an unmodified official `2.35.1`, `2.35.2`, or `2.36.0` build and that `electron-44.9.1-SHASUMS256.txt` matches your downloaded Electron zip.
- **Account switching not working on Linux**: Ensure a Secret Service provider offering the `login` collection and system Python 3 libsecret bindings (`python3-gi`, `gir1.2-secret-1`) are installed.

---

## Security, Privacy & Account Risk Notes

- **Credential Storage**: API keys, ChatGPT OAuth tokens, saved Google account copies, and SSH forward tokens are encrypted via Electron `safeStorage` (Windows DPAPI, macOS Keychain, Linux Secret Service). On Linux without a keyring (`basic_text`), AGY MagicZ displays an explicit weak-storage alert.
- **Traffic Routing**: Only requests for your selected third-party / `MagicZ ChatGPT` models are routed to the configured provider; official Google models and quota checks go straight to Google without mixing headers.
- **Account Risk Notice**:
  - **API Key connections** carry minimal risk (standard provider API calls).
  - **Google accounts**: Avoid rapid rotation or bulk importing of many refresh tokens.
  - **MagicZ ChatGPT**: Uses an experimental subscription-sharing OAuth flow; OpenAI may restrict or revoke access if deemed incompatible with their Terms of Service. Consider using secondary accounts if you want zero risk to a primary account.
- See [SECURITY.md](SECURITY.md) for security boundaries and vulnerability reporting instructions.

---

## Development & Testing

Run the Node.js and Python test suites from the repository root:

```sh
npm test
python -m unittest discover -s test -p "test_*.py"
```

> On Windows, 2 POSIX-specific unit tests in `npm test` (`linux-desktop.test.cjs` and `ssh-proxy.test.cjs` file mode checks) are expected to fail because they assert Unix paths and `0o600` POSIX permissions; all 132 cross-platform Node tests and all 53 Python tests pass.

---

## Attribution & License

- Built on top of [agy-lab](https://github.com/Fanch-hui/agy-lab) by **Fanch-hui**.
- Licensed under the **MIT License** — see [LICENSE](LICENSE).
