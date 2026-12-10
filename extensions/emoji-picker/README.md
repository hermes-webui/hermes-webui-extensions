# Emoji Picker

Emoji Picker is a lightweight Hermes WebUI extension that adds a categorized emoji popover button (and `Alt+E` keyboard shortcut) to the message composer with keyword search and local recent-emoji history.

## What It Does

- Adds an **Insert Emoji** (`😊`) button into the composer toolbar without editing core WebUI templates.
- Supports **`Alt+E`** to toggle the popover and **`Escape`** to close and return focus to `#msg`.
- Includes 4 curated categories (*Smileys*, *Hands*, *Symbols*, *Study & Tech*) plus a *Recent* tab backed by browser storage.
- Inserts the chosen emoji directly at the composer cursor position and dispatches an `input` event so WebUI autosize and send controls stay in sync.

## Capabilities

- `manifest-bundle`

## Install From Gallery Or Local Testing

- **Gallery:** Open **Settings → Extensions → Gallery**, locate **Emoji Picker**, and click **Install**.
- **Local testing:**

```bash
cd /path/to/hermes-webui
HERMES_WEBUI_EXTENSION_DIR=/path/to/hermes-webui-extensions/extensions/emoji-picker \
HERMES_WEBUI_EXTENSION_MANIFEST=manifest.json \
./start.sh
```

## Disable And Uninstall

- Open **Settings → Extensions → Installed**, toggle **Emoji Picker** off, or click **Uninstall** in the Gallery tab.

## WebUI Surfaces & Permissions

- **DOM surfaces:** Mounts one toolbar button inside the composer (`#composerBox` / `.composer-controls`) and appends `#hermesEmojiPopover` to `document.body`; writes `#msg` value on user selection.
- **Storage:** Stores up to 16 recently used emojis under `hermes-webui-recent-emojis` (preferring `HermesExtensionSettings.storageForExtension('emoji-picker')` with `localStorage` fallback).
- **No external network / no sidecar / no backend API calls.**

## Compatibility

Tested against Hermes WebUI `manifest-bundle` extensions (`v0.52.786`).
