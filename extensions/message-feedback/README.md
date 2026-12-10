# Message Feedback

Message Feedback adds a compact 5-emoji response feedback group (`👍` Like, `👎` Dislike, `❤️` Love, `😕` Confused, `🤨` Skeptical) into assistant message footers and persists your selection per conversation locally in your browser.

## What It Does

- Appends feedback toggle buttons into `[data-extension-message-actions]` inside `.msg-foot .msg-actions` on assistant turns.
- Clicking a selected reaction clears it; clicking another reaction switches the active reaction cleanly (`aria-pressed="true"`).
- Stores reactions per session ID and message index using `HermesExtensionSettings.storageForExtension('message-feedback')` with `localStorage` fallback (`hermes-webui-message-feedback-v1`).

## Capabilities

- `manifest-bundle`

## Install And Uninstall

- **Gallery:** Open **Settings → Extensions → Gallery**, locate **Message Feedback**, and click **Install**.
- **Disable / Uninstall:** Toggle off in **Settings → Extensions → Installed** or click **Uninstall** in Gallery.

## Trust And Permissions

- **DOM surfaces:** Scopes a `MutationObserver` to `#messages` and inserts reaction buttons into `[data-extension-message-actions]`, disconnecting during DOM writes.
- **Storage:** Owned browser storage (`hermes-webui-message-feedback-v1` / `storageForExtension('message-feedback')`) only.
- **No external network calls, no backend API routes, no sidecar.**

## Compatibility

Tested against Hermes WebUI `manifest-bundle` extensions (`v0.52.786`).
