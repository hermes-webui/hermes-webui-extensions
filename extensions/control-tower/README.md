# Control Tower

Watch a Hermes WebUI chat’s context, costs, delegated work and live reasoning without leaving the composer.

![Working, Needs you and Stalled in a synthetic chat](screenshots/states.png)

## Why another dashboard?

Flightdeck focuses on live agent instruments and receipts. Tower pairs a continuous reasoning timeline with context and compression telemetry and distinct signals for stalled turns and pending input.

## Features

- Dock beside chat on desktop, or open a dialog on narrow screens.
- See model, context pressure, last-turn tools and timing, chat spend and subscription quota. Two reporting providers share one row; one uses the full row.
- Read provider-visible reasoning by turn and step. Scroll back without losing your place, jump to the latest step or open Focus. An optional Plan strip shows the current item and completion count.
- See recorded delegated sessions and which have an observable WebUI stream in numbered slots. Neither state reports completion or failure.
- Fold cards by selecting their headings. Drag a grip, or press Alt+Up or Alt+Down on the grip to reorder.

## What the colours mean

Squint at the left rail first, then look at card lamps for the source. Status text and accessible labels carry the same information.

| Signal | Meaning |
| --- | --- |
| Grey rail | Idle |
| Full green rail | Working: output arriving or a tool is active |
| Amber rail | No recent output |
| Violet rail | Approval, clarification or a supported Decision Card needs you |
| Full red rail | Stalled: no output for 2 min, or one tool running 10 min without fresh output (defaults) |
| Red tail on an idle rail | A visible card has a local alert; check its red header |
| Card lamps | Green is healthy or active; amber is caution; red is an alert; grey is inactive |

## Install

- **Gallery:** Once listed, open **Settings → Extensions → Gallery** and choose Control Tower.
- **Manual:** Put the `control-tower` entry in the configured extension directory. For a standalone bundle, set `HERMES_WEBUI_EXTENSION_MANIFEST` to `control-tower/manifest.json` relative to `HERMES_WEBUI_EXTENSION_DIR`. For a shared bundle, add its entry and rebase the asset paths relative to that bundle. Reload after changing the loader configuration.
- Enable the sections you want in **Settings → Extensions → Installed → Control Tower**, save, and select **Tower** by the composer. All sections start off.

## Settings

| Key | Default | Meaning |
| --- | --- | --- |
| `model` | `false` | Show the serving route, context pressure and available turn telemetry. |
| `spend` | `false` | Show the current chat’s Core list-price estimate in USD. |
| `quota` | `false` | Track Claude and Codex quotas side by side, or full width when only one reports an allowance. |
| `agents` | `false` | Show delegated sessions for the current chat in a numbered grid. |
| `thoughts` | `false` | Show full provider-visible reasoning as Core receives it, with a Focus view. |
| `agent_slots` | `12` | Number of slots in the Agents grid (1–24). Defaults to 12. |
| `accent` | `green` | Use Control Tower’s green indicators or follow the active theme. |
| `card_order` | `model,agents,thoughts` | Comma-separated card IDs: model, agents, thoughts. |
| `quota_forecast` | `true` | Store a short local allowance history while Quotas is enabled to estimate risk before reset. |
| `compress_amber` | `2` | Compression count at which the caution lamp turns amber. |
| `compress_red` | `3` | Compression count at which the hand-off warning turns red. |
| `stallAmber` | `45` | Seconds without observed output before showing No output. |
| `stallRed` | `120` | Seconds without observed output before showing Stalled. |
| `tool_stall` | `600` | Seconds for one tool to run without new output before turning red. Minimum positive value 60; 0 disables it. |
| `plan` | `false` | Show a compact plan strip inside Thoughts when the current chat has a plan. |

## Privacy & data

Control Tower reads Core’s current chat state and makes same-origin reads to `/api/provider/quota`, `/api/sessions` and `/api/extensions/status`. The session endpoint returns a collection; Tower filters in the browser to the current chat and profile. Core can refresh provider data under its normal quota policy. The extension makes no direct off-origin requests and sends no messages or drafts. It has no helper process or arbitrary filesystem access.

Core-managed settings store preferences. Extension-owned storage holds `folded:*` and `quota:*` (bounded samples per window). It stores no history or reasoning. Chat Spend is Core’s estimate at USD list prices for this chat; allowance is account-wide, not attributed to the chat.

## Performance

No continuous repaint loop runs with the dock closed. When open, the dock checks state Core does not expose through events, and refreshes quotas and delegated sessions only when needed. CSS animates active indicators; these animations stop or pause when reduced motion is enabled or the tab is hidden.

## Accessibility

Tabs reach controls and agent slots have state labels. Escape closes the dock from the Tower launcher or the dock, and closes the phone dialog. Jumping to a native prompt focuses its label without answering it. Use Alt+Up/Down on a card grip to reorder. Reduced motion keeps the colour and text cues and suppresses kinetic effects. Plan details are available by hovering or focusing its row.

## Compatibility and limitations

The 0.4.6 follow-up was tested in Chromium on Hermes WebUI Core `c9ee242ccbd9` using synthetic data. The older gallery workflow pin `b1c2bea92ee8` was checked for read-only rendering and telemetry only; it is not a supported baseline for the native prompt keyboard assertions. See [the opt-in regression runner](../../scripts/control-tower-browser/test-control-tower-browser.md). Requires manifest bundles, Core-owned storage, native extension settings and the Core turn lifecycle API. Other browsers and live provider billing were not tested. Only reasoning and progress that Core can see are shown. A running tool shares the ordinary green Working state and is excluded from the no-output timer. The separate tool warning turns red only after a single call exceeds the configured duration without new output. Quota forecasts are estimates, and stalled means the tab has not observed output, not that the server has failed. Screenshots use synthetic data.

### Core integration

The compatibility adapter reads the active session and loading state, flight and stream references, approval and clarify state, reasoning effort, compression and background activity. It anchors to Core’s chat and composer, and optionally reads the settled decision card and steer indicator. It uses scoped settings, storage and turn lifecycle subscriptions. No private stream is created. Missing flight information during a busy turn shows Unavailable rather than a stall.

While the dock is open it checks Core’s extension status approximately every four seconds (suspended in a hidden tab). Confirmed removal or disable detaches the dock and stops that page’s runtime; reload after re-enabling. A failed status request is not treated as a confirmed removal.

## Disable or uninstall

Turn all sections off or disable the extension in Settings. For a manual entry, remove its loader registration and reload. Gallery users can use **Uninstall** in Extensions. Preferences can persist depending on the Core removal options; use its extension settings reset and owned-data clear controls where available. Core’s own chat history is unaffected.

## Background

Control Tower grew out of a private dashboard: live thinking on 19 Nov 2026, streaming keyword highlights on 25 Nov, and working-state animation and spend tracking on 26 Nov.
In December 2026 it was rewritten from scratch as a single modular, opt-in gallery add-on.

## Credits

- [Hermes WebUI](https://github.com/nesquena/hermes-webui), by nesquena and contributors, for the extension API, styling tokens and telemetry surfaces. Control Tower calls those interfaces; it does not vendor Core code.
- [Hermes WebUI Extensions](https://github.com/hermes-webui/hermes-webui-extensions) contributors for the gallery and entry contract.
- [Flightdeck](https://github.com/hermes-webui/hermes-webui-extensions/tree/main/extensions/flightdeck) for dashboard inspiration; no code or assets are bundled. The gallery’s [OpenCode Go Usage](https://github.com/hermes-webui/hermes-webui-extensions/tree/main/extensions/opencode-go-usage) is related quota-display work, not a code source.
- See [NOTICE](NOTICE.md) for asset provenance.

[Changelog](CHANGELOG.md) · [MIT License](LICENSE)
