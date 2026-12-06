# Profile Buttons

Profile Buttons adds a configurable row above the chat input. Select a profile to reopen its last chat, or its most recent eligible WebUI chat if the saved one is unavailable. Use the gear to choose which buttons appear and move them up or down. Drag with a mouse or hold a pill for half a second on a touch screen before dragging. Tab enters the toolbar; use Left/Right, Home or End to move, and Enter or Space to activate a control. Supports all Hermes WebUI languages and follows the selected language without a reload.

Hover an overflowing row to reveal its scroll thumb, or use the mouse wheel to scroll sideways. The thumb does not take up extra space, and the wheel returns to its normal behavior at the edges.

![Profile buttons above the chat input](screenshots/desktop.png)

![Profile button settings with move-up and move-down controls](screenshots/settings.png)

## Install and remove

In Hermes WebUI, open **Settings → Extensions → Profile Buttons**, install, then refresh the page. To turn it off or remove it, use the same extension card and refresh. This extension is for the standalone Hermes WebUI, not Hermes Desktop or Open WebUI.

## Permissions and data

The extension reads profile and session lists and uses WebUI’s existing controls to save drafts, switch profiles, and open or create chats. It rolls back failed chat loads if no newer navigation has taken over. If recovery fails, reselect the mounted chat from the sidebar, open another chat, or create a new chat. The composer stays locked until the chat and its draft are confirmed, including when a native chat selection supersedes a switch. Unverified drafts are hidden; slower switches show visible pending feedback without moving the composer. A healthy replacement chat does not wait for an obsolete request. After five seconds, a note above the row explains how to leave the wait without moving the composer. A newer chat remains protected until its active profile is confirmed. The source profile button can cancel an owned roster, profile-switch or new-chat request. Input resumes only after native recovery confirms the source chat. Already-created empty chats are not deleted by cancellation. The gear menu can open WebUI’s native profile creation form; it does not create a profile on its own. WebUI retains control of the conversations list in every mode.

Profile choices, ordering, and last chat IDs use extension-owned browser storage. A temporary load failure can open a fallback without replacing the remembered chat. There are no external requests, background services, sidecars, native hosts, or arbitrary filesystem access.

The gallery capabilities `sessions` and `session` denote `/api/sessions` and `/api/session`. The API declaration also includes calls delegated to WebUI’s native chat, draft, and profile controls, not additional runtime manifest permissions.

## Compatibility

Tested with Hermes WebUI `v0.52.732`, `exp-v0.52.773` and `exp-v0.52.776` in Chromium and Firefox. CDP touch gestures and forced classic scrollbars are checked in Chromium; Firefox narrow-view checks do not emulate a physical mobile browser. This extension needs the manifest loader, extension-owned storage and Configure API, and native profile/session navigation. It relies on internal WebUI helpers that may change between releases; the profile creation shortcut requires `openProfileCreate`. In enforced single-profile mode, the row and its editor are unavailable without changing other profiles' preferences. The row also yields to composer flyouts, including the handoff hint.

[Source and standalone releases](https://github.com/atosivanovai-creator/hermes-profile-buttons)
