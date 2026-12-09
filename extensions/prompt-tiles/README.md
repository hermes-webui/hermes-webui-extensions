# Prompt Tiles

Configurable prompt tiles for the Hermes WebUI empty-chat screen. They replace
the three built-in starter suggestions with up to six tiles you define on the
server, each of which can optionally force-load a skill before it sends.

## What it does

- Renders up to six tiles on the empty-state ("new chat") screen.
- Each tile has a label, a tooltip, an icon, a prompt and a mode:
  - `fill` — appends the tile text and the prompt to the composer and leaves the
    cursor at the end. The tile **label comes first**, the actual question below
    it, so the field never carries a contextless question on its own.
  - `send` — sends the prompt immediately, no confirmation. If the composer
    already holds text or staged attachments, the tile falls back to `fill`
    instead of overwriting them.
- Each tile may name a **skill**. When set, the tile loads that skill's content
  and forces it into the next turn (the same mechanism as the `/use <skill>`
  command), then appends or sends the prompt as the instruction.
- A tile that names a skill on a blank screen creates the chat first, so the
  directive is bound to that chat — it can never leak into another conversation.
- Tiles are read from a server-side `config.json`, so they survive WebUI updates
  and can differ per installation.

## Who it is for

Single-user and self-hosted Hermes WebUI installations where the same few tasks
come up every day (worksheets, quiz items, summaries, speaker notes …) and you
want them one click away instead of retyping the same prompt.

## Configuration

Copy `config.example.json` to `config.json` in the extension root and edit it:

```json
{
  "tiles": [
    {
      "label": "Explain a file",
      "tooltip": "Reads a file and explains what it does, in plain language.",
      "icon": "file-text",
      "prompt": "Which file should I explain? ",
      "mode": "fill"
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `label` | Tile text. Keep it short (~24 chars); long labels wrap. |
| `prompt` | Sent (`mode: send`) or appended (`mode: fill`). With `skill` set, this is the instruction handed to the skill. |
| `mode` | `send` or `fill`. Missing or unknown values fall back to `fill`. |
| `skill` | Optional skill name that exists on your installation. Set = force that skill into the turn. A name that does not exist shows an error on the tile instead of sending. |
| `tooltip` | Free-text hover hint. No automatic prompt preview. |
| `label_in_prompt` | Optional, default `true`: the label is written as the first line, the prompt below it. `false` sends/inserts the prompt alone. |
| `icon` | Lucide name from the WebUI's `static/icons.js` (65 icons, e.g. `image`, `file-text`, `list-todo`, `book-open`, `audio-lines`). Unknown names render without an icon. |
| `enabled` | Optional. `false` skips the tile: it renders nothing and does not count toward the six. |
| `show_even_if_hidden` | Optional, top level, default `false`. See "The hide-suggestions setting" below. |

Keys starting with `_` are ignored — that is where the comments live, because
JSON does not allow real comments.

**Tile count:** zero to six tiles are shown. With more than six entries, only the
first six render. An explicit `{"tiles": []}` leaves the grid empty on purpose, and
so does a list in which every tile carries `"enabled": false`.

## Behaviour and safety

- **`send` fires immediately, without confirmation.** That is the point of the
  tile — but it also means one click starts an agent run, including tool calls.
  Only use `send` for prompts that are ready as written; keep `fill` for prompts
  that need input. Send tiles carry a small arrow marker so they are recognisable
  on touch, where the tooltip never shows.
- **A draft or staged attachment is never destroyed.** When the composer is not
  empty, a `send` tile behaves like `fill`.
- **`fill` never destroys existing text.** The tile prompt is appended after one
  blank line and the caret is moved to the end.
- **`fill` + `skill`** arms the forced-skill directive while inserting the text,
  so it applies when you send the message yourself.
- **Missing skills are reported, never silent.** If the named skill cannot be
  loaded, the tile turns red, its tooltip states the reason, and no prompt is
  sent — you never get a run that silently lacks the skill.
- **A broken `config.json` leaves the core suggestions in place.** The tile
  feature degrades to the stock WebUI behaviour and shows one small notice.
- **No `config.json` at all is not an error.** A fresh gallery install keeps the
  core suggestions, logs one debug line, and shows no notice.

### The hide-suggestions setting

Core's "hide new-chat suggestions" setting hides this grid on purpose — it
exists to avoid accidental taps, which is exactly the risk of a `send` tile. The
extension respects the setting by default. If you want the tiles visible anyway,
set `"show_even_if_hidden": true` in `config.json`; that also overrides the
setting's CSS for this grid only.

## Installation

### Manual (any installation)

1. Copy this directory to `<webui-state-dir>/extensions/prompt-tiles/`
   (e.g. `~/.hermes/webui/extensions/prompt-tiles/`).
2. Create `config.json` from `config.example.json`.
3. Register the extension the way your installation loads non-gallery
   extensions — either through the gallery, or via
   `HERMES_WEBUI_EXTENSION_DIR` + `HERMES_WEBUI_EXTENSION_MANIFEST` in the WebUI
   service environment.
4. Reload the WebUI tab.

The extension ships as a static script/style pair; no build step, no sidecar, no
restart-specific state.

### From the gallery

Settings → Extensions → Gallery → Install. The gallery artifact never contains
`config.json`, so your tiles are not overwritten by an update and not deleted by
an uninstall.

## Disable and uninstall

- **Disable:** Settings → Extensions → toggle this extension off. The three core
  suggestions return on the next page load.
- **Uninstall:** remove the extension directory (gallery installs: use Uninstall).
  Your `config.json` is not tracked by the installer, so back it up or delete it
  deliberately.

## WebUI APIs and DOM surfaces used

| Surface | Use |
| --- | --- |
| `GET /api/skills/content?name=…` | Reads the skill body when a tile names a skill. Resolved against `document.baseURI`, so a subpath mount keeps working. |
| Core `send()` (`static/messages.js`) | Submits the prompt through the normal composer path, `send` mode only. |
| Core `newSession()` | Creates the chat before a skill directive is armed (only on a blank screen). |
| Core `li()` (`static/icons.js`) | Renders Lucide icons with the app's own markup. |
| Core `_forcedSkillDirectivePending` (`static/commands.js`) | The `/use <skill>` directive slot; set to force a skill into the next turn. Only a directive this extension armed is ever cleared. |
| DOM `#emptyState .suggestion-grid` | Replaces the starter suggestions. |

The extension writes no settings or storage keys itself; Core saves drafts and
sessions as usual when a tile fills or sends. Nothing leaves the origin.

## Trust model and permissions

Trusted local code running in the WebUI origin against your authenticated
session, exactly like any WebUI extension. It reads configuration from its own
directory, calls one read-only skills endpoint, can create and open a chat, and
can submit composer text. It does not touch the filesystem, spawn processes, or
contact other hosts. Declared in `extension.json`:
`webui_api.read: ["skills"]`, `webui_api.write: ["chat"]`,
`webui_navigation: true` (a tile on a blank screen creates the chat),
`dom.mutates_core_views: true`, `network_external: false`.

## Known limitations

- In `send` mode there is no confirmation step by design; a mis-click starts a
  run.
- **A skill turn shows the skill text in the transcript after a reload**, exactly
  as Core's own `/use` turns do. Hiding the envelope for every turn belongs in
  Core — it already has `_stripForcedSkillEnvelope`, used today only for
  dedupe — not in an extension that would have to rewrite rendered messages.
- Tiles appear only on the empty-state screen, not above the composer in an
  ongoing conversation.
- The tile-to-skill binding relies on the core `/use` directive variable. If a
  future WebUI release renames it, tiles fall back to the reported-error path
  rather than sending a prompt that merely mentions the skill.
- The built-in notices are English only.

## Compatibility

Tested against Hermes WebUI `958f135f5` and `d49955dce` (December 2026), and
reviewed against Core master `3deba09`. Requires the extension API surface
`manifest-bundle` plus the `/api/skills/content` endpoint and the `/use`
directive slot.

## Verification performed

- `node --test scripts/test-prompt-tiles.mjs` — nineteen cases in `node:vm` against
  DOM stubs, no browser and no network:
  - config normalisation: six-tile cap, empty labels dropped, `mode` fallback,
    `label_in_prompt` default, `enabled: false` skipped;
  - composed prompt: label above the question, opt-out respected;
  - wrong-shape config (`tiles` not an array, top-level array, `null`, a list of
    strings, `[null]`, tiles without labels) keeps the core suggestions and
    reports a problem;
  - an empty or all-disabled list empties the grid on purpose, without a notice;
  - a missing `config.json` keeps the seeded core buttons and reports nothing;
  - the render path produces tiles and marks the grid, without duplicating on
    reload; `show_even_if_hidden` lifts the hide-suggestions class;
  - an unbuildable tile never wipes the grid;
  - a skill tile on a blank screen creates the chat and binds the directive to it,
    resolving the skills URL against `document.baseURI`;
  - a tile without a skill leaves a foreign directive alone;
  - a missing skill reports on the tile without creating a chat;
  - a chat switch while a skill is still loading drops the click: nothing is
    armed, nothing is sent, no prompt lands in the other chat;
  - a sidebar click made before Core switches the session (the preload hook) drops
    the click too, so the chat the user opened is not replaced by a new one;
  - a send tile with a draft fills instead of sending.
- `validate-extensions.mjs` and `scan-extension-safety.mjs` pass.

## License

MIT — see `LICENSE`.
