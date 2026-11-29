# Profile Buttons

Profile Buttons adds a configurable row above the chat input for people who work across multiple Hermes profiles. Click a profile to reopen its last chat, or its most recent non-empty WebUI chat if there is no saved one. Use the gear to choose which buttons appear, and drag them to reorder. The extension follows the WebUI language without a reload: Russian for Russian WebUI, English for all other languages.

![Profile buttons above the chat input](screenshots/desktop.png)

[English settings](screenshots/settings.png)

## Install and remove

In Hermes WebUI, open **Settings → Extensions → Profile Buttons**, install, then refresh the page. To turn it off or remove it, use the same extension card and refresh. This extension is for the standalone Hermes WebUI, not Hermes Desktop or Open WebUI.

## Permissions and data

The extension runs with the permissions of the signed-in WebUI session. It reads the profile and session lists and uses WebUI’s own navigation to save drafts, switch profiles, and open an existing chat. If no eligible chat exists, WebUI handles the new-chat fallback. The gear menu can open WebUI’s native profile creation form; it does not create a profile on its own. In single-profile sidebar view, the extension hides rows that WebUI identifies as belonging to a different profile. It does not change the session owner or affect the All profiles view.

Profile choices, ordering, and last chat IDs use extension-owned browser storage. There are no external requests, background services, sidecars, native hosts, or arbitrary filesystem access.

## Compatibility

Tested with Hermes WebUI `v0.52.732` in Chromium, including desktop and mobile viewports. This extension needs the manifest loader, extension-owned storage and Configure API, and the native profile/session navigation and composer/sidebar surfaces. It relies on internal WebUI helpers that may change between releases; the profile creation shortcut requires `openProfileCreate`. The row stays hidden in WebUI’s enforced single-profile mode.

[Source and standalone releases](https://github.com/atosivanovai-creator/hermes-profile-buttons)
