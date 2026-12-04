# Profile Buttons

Profile Buttons adds a configurable row above the chat input. Select a profile to reopen its last chat, or its most recent eligible WebUI chat if the saved one is unavailable. Use the gear to choose which buttons appear and move them up or down. Drag with a mouse, or press and hold a pill on a touch screen before dragging. Supports all Hermes WebUI languages and follows the selected language without a reload.

![Profile buttons above the chat input](screenshots/desktop.png)

![Profile button settings with move-up and move-down controls](screenshots/settings.png)

## Install and remove

In Hermes WebUI, open **Settings → Extensions → Profile Buttons**, install, then refresh the page. To turn it off or remove it, use the same extension card and refresh. This extension is for the standalone Hermes WebUI, not Hermes Desktop or Open WebUI.

## Permissions and data

The extension reads profile and session lists and uses WebUI’s existing controls to save drafts, switch profiles, and open or create chats. It rolls back a failed switch if the original chat is still mounted and no newer navigation has taken over. The gear menu can open WebUI’s native profile creation form; it does not create a profile on its own. WebUI retains control of the conversations list in every mode.

Profile choices, ordering, and last chat IDs use extension-owned browser storage. There are no external requests, background services, sidecars, native hosts, or arbitrary filesystem access.

## Compatibility

Tested with Hermes WebUI `v0.52.732` and `df51ba7e8` in Chromium. This extension needs the manifest loader, extension-owned storage and Configure API, and native profile/session navigation. It relies on internal WebUI helpers that may change between releases; the profile creation shortcut requires `openProfileCreate`. The row stays hidden in enforced single-profile mode and temporarily yields to open composer flyouts.

[Source and standalone releases](https://github.com/atosivanovai-creator/hermes-profile-buttons)
