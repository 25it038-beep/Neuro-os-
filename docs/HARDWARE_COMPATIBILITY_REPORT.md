# Hardware Compatibility Report

**Scope notice:** This environment runs inside an unprivileged Linux gVisor sandbox without root access, physical USB devices, `xorriso`, `mksquashfs`, or QEMU/KVM. **No physical bare-metal boot or hardware driver testing was performed inside this sandbox.**

## Verified in Browser / Node Runtime
- **Responsive Web Desktop UI**: Tested in headless Chromium (`1440x900`) — dark-first theme, windowing, Dock, Top Bar, Control Center, Lock Screen, Files, Settings, NEURO AI, NEURO Code IDE, and ISO Builder render and interact cleanly.
- **Unit Logic**: Pure TypeScript modules (`osEngine.ts`, `iso9660.ts`, `neuroAi.ts`) verified via `node:test`.
- **Script Syntax**: `rebrand-neuro-usb.sh` syntax verified with `bash -n` (prior turn).

## Target Linux USB Hardware (Requires External Build & Hardware Test)
The ISO remaster pipeline targets `x86_64` Debian 13 (Trixie) live USB systems via the verified upstream `gleam-os-1.2.6-amd64.iso` base image. Real testing on physical hardware or VM must be performed after building via GitHub Actions (`.github/workflows/build-neuro-usb-iso.yml`) or WSL2/Ubuntu:

| Subsystem | Build Configuration | Hardware Test Status |
| --- | --- | --- |
| UEFI + Legacy BIOS Hybrid Boot | GRUB2 (`efi.img`) + ISOLINUX (`isolinux.bin`) via `xorriso` | **Untested on physical PC** |
| USB Persistence | `persistence` boot flag (requires ext4 partition labeled `persistence`) | **Untested on physical USB** |
| Wi-Fi & Bluetooth | Firmware packages retained from upstream base ISO | **Untested on physical hardware** |
| Audio (PipeWire) | Retained from upstream base ISO | **Untested on physical hardware** |
| Display / GPU (Intel, AMD, NVIDIA) | Includes Safe Graphics / Legacy GPU (`nomodeset`, `nouveau.atomic=0`) entries | **Untested on physical hardware** |
| Storage & USB-Only Lock | Removes internal disk installer `.desktop` launchers | **Untested on live USB session** |
| GitHub Actions ISO Build | Node 24 native actions + `os-release` symlink fix applied | **Pending user workflow re-run** |
