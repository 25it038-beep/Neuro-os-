# License & Attribution Notice

## NEURO OS Transformation
- **Product Name:** NEURO OS  
- **Company:** HS AI Solutions  
- **Tagline:** *Intelligence That Powers Possibility.*

## Upstream Attribution (MIT License)
Portions of the underlying architecture, desktop interaction concepts, and the Debian 13 live USB compatibility runtime referenced by `rebrand-neuro-usb.sh` and `neuro-rs/src/main.rs` originate from the upstream `gleam-os` project (`Spidermonkey1234/gleam-os`), distributed under the **MIT License**:

> Copyright (c) 2026 GleamOS Contributors.  
> Rebranded and extended as NEURO OS by HS AI Solutions.

Both `rebrand-neuro-usb.sh` and `neuro-rs/src/main.rs` write this attribution notice into `/usr/share/doc/neuro-os/UPSTREAM-LICENSE.txt` inside every remastered USB ISO image, and the web desktop surfaces it inside **Settings → About NEURO OS**.

## Change Management Summary
- Original `localStorage` state key (`neuro-os-state-v1`) is preserved for backward compatibility.
- NEURO-specific modules are isolated in separate files (`server.ts`, `src/utils/neuroAi.ts`, `src/components/LockScreen.tsx`, `src/components/apps/NeuroAiApp.tsx`, `src/components/apps/NeuroCodeApp.tsx`).
- No proprietary third-party API keys or secrets are committed to the repository.
