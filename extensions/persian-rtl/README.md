# Persian RTL (Vazirmatn)

RTL layout for Hermes WebUI chat messages and the composer. Built for
Persian; Arabic and Hebrew text follow the same rules.

Turn this on together with the built-in **Settings → Preferences →
Right-to-left chat layout** toggle. The built-in toggle flips the chat
row, but on its own it leaves list markers clipped on the left,
blockquotes on the wrong edge, and Markdown table columns reversed.
This extension fixes that block geometry and adds a self-hosted
Vazirmatn font. The sidebar, settings and workspace panels are untouched.

## Screenshots

Synthetic fixture (static HTML + the real WebUI stylesheet). Desktop
before/after, plus a 390px narrow pass with a nested list and a wide
table:

![Desktop before](screenshots/persian-rtl-before-desktop.png)
![Desktop after](screenshots/persian-rtl-after-desktop.png)
![Narrow before](screenshots/persian-rtl-before-narrow.png)
![Narrow after](screenshots/persian-rtl-after-narrow.png)

## Installation

1. Install from **Settings → Extensions** (one-click gallery install).
2. Turn on **Settings → Preferences → Right-to-left chat layout**.
3. Hard-reload the page once (Cmd+Shift+R / Ctrl+Shift+R).

No restart is required; the assets load on the next app-shell render.
Manual/advanced install (including a locally licensed font such as
IranSansX) is documented in the standalone source repository:
https://github.com/mortezabahmani/hermes-webui-persian-rtl

## Disable and uninstall

- **Disable:** toggle the extension off under Settings → Extensions, or
  turn off the built-in RTL chat toggle. Either stops the RTL styling.
- **Uninstall:** use the extension's Uninstall action under
  Settings → Extensions. That removes the installed files and the
  registration; hard-reload once afterwards.

## Font

Bundled: **Vazirmatn** variable font (`assets/fonts/`), self-hosted under
the SIL Open Font License 1.1 (see `assets/fonts/OFL.txt`). No font CDN and
no runtime network requests. Licensed fonts are never bundled here; the
standalone installer can point an instance at a locally licensed font.

## APIs and DOM surfaces used

- Reads text content of `.msg-body` blocks and sets `dir` attributes on
  chat blocks and the composer (`dir="auto"`).
- One debounced `MutationObserver` scoped to the chat root, so streaming
  replies are classified as they arrive. No observers are attached to
  application state, and DOM writes do not re-trigger classification
  loops (direction is only written when it changes).
- CSS variables: reads/writes `--font-conversation` and its own
  `--persian-rtl-font` for chat typography.

No WebUI API reads or writes, no navigation hooks, no storage keys.

## Trust model and permissions

- DOM: mutates core chat views (direction attributes, chat font). Declared
  as `dom.mutates_core_views: true` in `extension.json`.
- Storage: none (`storage.owned: false`, no shared keys).
- Network: none (`network_external: false`); the font is self-hosted.
- Filesystem: serves only its own bundled assets.
- Sidecar / native host: none. No ports, no localhost services.

## Known limitations

- Direction is decided per rendered block from letter counts. A block
  that is mostly Latin technical prose with a short Persian tail can
  still resolve LTR; that is deliberate, so code-heavy answers keep
  their natural reading order.
- Only the chat area is affected. Full-shell RTL (sidebar, settings,
  panels) is a separate, larger change and is not attempted here.
- Wide Markdown tables keep LTR column order by design; on very narrow
  screens their headers wrap instead of scrolling the page.

## Compatibility and verification

- Tested against current WebUI `master` (v0.52.7xx era) using the
  `manifest-bundle` capability and the built-in `chat-content-rtl`
  toggle from PR #1721. No new WebUI APIs are required.
- Verified in a real browser at desktop and 390px widths: per-block
  `dir` attributes, right-side list markers including nested lists,
  right blockquote rules, LTR table column order, and the bundled
  Vazirmatn font loading from the WebUI origin.
- Covered by `scripts/test-persian-rtl.mjs` (jsdom) in this repository.

## License

Code: MIT (standalone source repository). Font: SIL OFL 1.1, see
`assets/fonts/OFL.txt`.
