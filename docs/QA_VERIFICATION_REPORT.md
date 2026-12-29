# QA Verification Report

Verification performed honestly against the 15 requested areas. Items requiring bare-metal Linux hardware or a real GitHub Actions runner are explicitly marked as **Not Run in Sandbox**.

| # | Area | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 1 | OS boot (live USB/UEFI/BIOS) | Not Run in Sandbox | Requires GitHub Actions ISO build + Rufus/Ventoy USB boot on PC/VM |
| 2 | Login / logout & Lock Screen | Browser Verified (UI) | Lock Screen overlay opens from Top Bar & Control Center and unlocks cleanly |
| 3 | Desktop loading | Browser Verified | Dark-first obsidian default loads cleanly in headless Chromium (`1440x900`) |
| 4 | Application launcher (Dock & Spotlight) | Browser Verified | Dock icons, magnification, and Spotlight search/math/AI query verified |
| 5 | File manager | Browser Verified | Folder navigation, compat engine routing, Code IDE & Analyze AI buttons verified |
| 6 | Network connectivity (Linux stack) | Not Run in Sandbox | Browser API `/api/neuro-ai/status` verified; OS networking requires live ISO |
| 7 | Wi-Fi and Bluetooth | Not Run in Sandbox | Requires physical Linux hardware |
| 8 | Audio and display (PipeWire/Wayland) | Not Run in Sandbox | Requires physical Linux hardware / VM |
| 9 | Window management | Browser Verified | Open, focus, drag, minimize, maximize, restore, close verified |
| 10 | System settings | Browser Verified | Dark/Light, accents, glass/lite, dock sliders, offline mode, backup export, About verified |
| 11 | AI integration | Partially Verified | Express `/api/neuro-ai/status` & validated `/api/neuro-ai/chat` tested; live Gemini response requires `GEMINI_API_KEY` secret |
| 12 | Application installation (Store) | Browser Verified | Install/remove/Install All & starter packs update state and persist in `localStorage` |
| 13 | System updates (Updater UI) | Browser Verified | Check/update/rollback UI state machine works locally; live OTA disabled in USB remaster scripts |
| 14 | Restart and shutdown (OS power) | Not Run in Sandbox | Web desktop provides session lock & local workspace reset/backup; power control requires live ISO |
| 15 | Installer & ISO generation | Partially Verified | Unit tests for ISO-9660 build kit, Rust builder strings, workflow YAML, and `bash -n` pass; full 1.85 GiB ISO build requires GitHub Actions or WSL2/Ubuntu |
