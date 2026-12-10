# Interactive MCQ Widget

Interactive MCQ Widget turns optioned questions (`A–E` and Bengali `ক–ঙ`) and numbered drill prompts inside assistant replies into clickable option buttons with a batch **Submit Answers** bar—while preserving KaTeX math inside options.

## What It Does

- Detects both single-select and multi-select MCQ option blocks inside `.msg-body` (avoiding user messages, code blocks, and tables).
- Supports inline option lists (`A) ... B) ...`) and multiline/list option blocks while keeping KaTeX equations intact.
- Adds short text inputs for numbered drill prompts without A–E options.
- Collects selections per message and submits a clean summary (`My MCQ Answers -> Q1: B, Q2: A+C`) through `#msg` + `#sendBtn`.

## Capabilities

- `manifest-bundle`

## Install And Uninstall

- **Gallery:** Open **Settings → Extensions → Gallery**, locate **Interactive MCQ Widget**, and click **Install**.
- **Disable / Uninstall:** Toggle off in **Settings → Extensions → Installed** or click **Uninstall** in Gallery.

## Trust And Permissions

- **DOM surfaces:** Scopes observers to `#messages` and enhances `.msg-body` elements in assistant replies; disconnects observers during DOM updates to prevent feedback loops.
- **No external network calls, no storage writes, no sidecar, no backend API routes.**

## Compatibility

Tested against Hermes WebUI `manifest-bundle` extensions (`v0.52.786`).
