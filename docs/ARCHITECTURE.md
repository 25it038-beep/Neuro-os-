# NEURO OS Architecture & Source Analysis

**Product Name:** NEURO OS  
**Company:** HS AI Solutions  
**Tagline:** *Intelligence That Powers Possibility.*

## Overview
NEURO OS is a source-level rebranding and functional extension of the upstream `gleam-os` desktop architecture (MIT License, Copyright (c) 2026 GleamOS Contributors). It consists of three coordinated layers:

1. **Interactive Web Desktop (`src/`)** — React 19, TypeScript, Vite 8, Tailwind CSS v4.
   - Shell chrome: `TopBar.tsx`, `Dock.tsx`, `WindowFrame.tsx`, `ControlCenter.tsx`, `SpotlightOverlay.tsx`, `LockScreen.tsx`, `AppIcons.tsx`.
   - Preserved applications: `FilesApp`, `StoreApp`, `IsoBuilderApp`, `WallpaperApp`, `WebAppsApp`, `BenchApp`, `ClipboardApp`, `TerminalApp`, `UpdaterApp`, `SettingsApp`, `WelcomeApp`, `WebAppViewer`.
   - New modular NEURO modules: `NeuroAiApp.tsx` (NEURO AI Assistant) and `NeuroCodeApp.tsx` (NEURO Code IDE).
   - Pure logic modules (unit-tested): `src/utils/osEngine.ts`, `src/utils/iso9660.ts`, `src/utils/neuroAi.ts`, `src/utils/rustBuilder.ts`, `src/utils/zip.ts`.
   - Persistence keys (`localStorage`): `neuro-os-state-v1` (backward compatible settings/store/dock/clipboard/updater/ISO config), `neuro-files-v1` (editable virtual workspace files), `neuro-profile-v1` (local HS AI workspace profile & offline toggle).

2. **Full-Stack NEURO AI Proxy (`server.ts`)** — Express + `@google/genai` Interactions API (`gemini-helium`, `store: false`).
   - `GET /api/neuro-ai/status`: Reports whether `GEMINI_API_KEY` is configured on the server without exposing credentials.
   - `POST /api/neuro-ai/chat`: Accepts validated prompt, conversation history, live desktop context, and optional document content. Returns `{ reply, action, model }` with strict schema validation and allowlisted desktop actions.
   - Propagates real HTTP error codes when the key is missing or upstream fails (never simulates AI responses).

3. **USB-Only Live ISO Remaster Pipeline**
   - `rebrand-neuro-usb.sh`: Bash/Python hybrid ISO remastering script (with Debian 13 `/etc/os-release` relative symlink fix, `source /boot/grub/config.cfg`, USB-Only Live Lock, and `chmod 0644` output).
   - `neuro-rs/`: Zero-dependency pure Rust ISO builder (`src/main.rs`) and native `neuro` CLI (`src/bin/neuro.rs`), synced with the `os-release` symlink fix, intermediate disk cleanup, and Rufus/Ventoy `xorriso` flags.
   - `.github/workflows/build-neuro-usb-iso.yml`: Node 24 native GitHub Actions workflow (`actions/checkout@v7`, `softprops/action-gh-release@v3`) with runner disk cleanup and 2 GiB release asset validation.
