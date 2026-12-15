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

- **Disable:** turn off the built-in RTL chat toggle. That is immediate
  and needs no reload: every CSS rule is scoped under the toggle class,
  and the script watches it — turning it off restores the original `dir`
  attribute state on chat blocks and the composer, and turning it back
  on classifies them again. Toggling the extension itself off under
  Settings → Extensions stops it from loading on the next page load;
  hard-reload once after using that switch (an already-loaded script
  cannot unload itself, it only stays inert while the built-in toggle
  is off).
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
  chat blocks inside a `.msg-body` (never elsewhere in the shell) and on
  the composer, where `dir` follows the draft's first strong character.
  A `dir` attribute this extension changes is recorded with its original
  state and restored on toggle-off (see Disable above); values written
  later by anything else are left alone. Records are also released —
  after restoring the original — when their node leaves the transcript
  (removal or replacement), so discarded replacement generations are
  not retained.
- One debounced `MutationObserver` on the document body — childList
  (including text-node additions/removals) and characterData — so
  streaming replies are classified as they arrive, and replacing the
  chat root on a session switch does not leave later messages
  unclassified. A `pageshow`/`visibilitychange` rescan covers pages
  restored from the back/forward cache. Plus a class observer
  on `<html>`/`<body>` for the built-in RTL toggle and `input`/`focusin`
  listeners for the composer draft. No observers are attached to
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
- The composer follows the draft's first strong character on `input`,
  `change` and focus. A draft restored purely by assigning `.value` with
  no subsequent event or focus keeps the previous direction until the
  next interaction.

## Compatibility and verification

- Tested against current WebUI `master` (v0.52.7xx era) using the
  `manifest-bundle` capability and the built-in `chat-content-rtl`
  toggle from PR #1721. No new WebUI APIs are required.
- Verified in a real browser at desktop and 390px widths: per-block
  `dir` attributes, right-side list markers including nested lists,
  right blockquote rules, LTR table column order, and the bundled
  Vazirmatn font loading from the WebUI origin.
- Covered by `scripts/test-persian-rtl.mjs` (jsdom) in this repository.
  The fixture loads the Core `.chat-content-rtl` rules ahead of this
  extension's stylesheet and asserts computed `direction`/`text-align`
  for both mixed-language polarities (English block in an RTL body and
  Persian block in an LTR body), composer first-strong direction in both
  directions, text-node streaming updates (append, `appendData`,
  replacement, removal including removal to empty), the toggle-off
  restoration and re-enable path (preset matching/overwritten values,
  later external writers, reparented and detached nodes), protected
  output (code-block and CSV descendants carrying a preset `dir`),
  first-strong edge cases (digit/punctuation prefixes, directional
  marks, supplementary-plane letters), and negative cases outside
  `.msg-body`. List and
  blockquote geometry uses logical properties; jsdom has no layout
  engine for those, so they are asserted as stylesheet contract there.

## License

Code: MIT (standalone source repository). Font: SIL OFL 1.1, see
`assets/fonts/OFL.txt`.
