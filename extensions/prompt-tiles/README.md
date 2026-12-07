# Prompt Tiles

Configurable prompt tiles for the Hermes WebUI empty-chat screen. They replace
the three built-in starter suggestions with up to six tiles you define on the
server, each of which can optionally force-load a skill before it sends.

## What it does

- Renders up to six tiles on the empty-state ("new chat") screen.
- Each tile has a label, a tooltip, an icon, a prompt and a mode:
  - `send` — sends the prompt immediately, no confirmation.
  - `fill` — appends the tile text and the prompt to the composer and leaves the
    cursor at the end. The tile **label comes first**, the actual question below
    it, so the field never carries a contextless "Kurs (Nummer oder Name): ".
- Each tile may name a **skill**. When set, the tile loads that skill's content
  and forces it into the next turn (the same mechanism as the `/use <skill>`
  command), then appends or sends the prompt as the instruction.
- The forced-skill envelope is hidden in the transcript, so the chat bubble shows
  only your prompt.
- Tiles are read from a server-side `config.json`, so they survive WebUI updates
  and can differ per installation.

## Who it is for

Single-user and self-hosted Hermes WebUI installations where the same few tasks
come up every day (course images, quiz items, training texts, speaker notes …)
and you want them one click away instead of retyping the same prompt.

## Configuration

Copy `config.example.json` to `config.json` in the extension root and edit it:

```json
{
  "tiles": [
    {
      "label": "Moodle-Quiz erstellen",
      "tooltip": "Erzeugt Moodle-Quizfragen im Aiken-Format zum genannten Thema.",
      "icon": "list-todo",
      "skill": "moodle-quiz-generator",
      "prompt": "Thema und Anzahl der Fragen: ",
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
| `skill` | Optional skill name. Set = force that skill into the turn. |
| `tooltip` | Free-text hover hint. No automatic prompt preview. |
| `label_in_prompt` | Optional, default `true`: the label is written as the first line, the prompt below it. `false` sends/inserts the prompt alone. |
| `icon` | Lucide name from the WebUI's `static/icons.js` (65 icons, e.g. `image`, `file-text`, `list-todo`, `book-open`, `audio-lines`). Unknown names render without an icon. |
| `enabled` | Optional. `false` hides the tile. |

Keys starting with `_` are ignored — that is where the comments live, because
JSON does not allow real comments.

**Tile count:** zero to six tiles are shown. With more than six entries, only the
first six render. Zero entries leave the empty-state grid empty.

## Behaviour and safety

- **`send` fires immediately, without confirmation.** That is the point of the
  tile — but it also means one click starts an agent run, including tool calls.
  Only use `send` for prompts that are ready as written; keep `fill` for prompts
  that need input. The tooltip is the only pre-flight hint.
- **`fill` never destroys existing text.** The tile prompt is appended after one
  blank line and the caret is moved to the end.
- **`fill` + `skill`** sets the forced-skill directive while inserting the text,
  so it applies when you send the message yourself.
- **Missing skills are reported, never silent.** If the named skill cannot be
  loaded, the tile turns red, its tooltip states the reason, and no prompt is
  sent — you never get a run that silently lacks the skill.
- **A broken `config.json` leaves the core suggestions in place.** The tile
  feature degrades to the stock WebUI behaviour and shows one small notice
  instead of breaking the page. This includes a missing file.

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
| `GET /api/skills/content?name=…` | Reads the skill body when a tile names a skill. |
| Core `send()` (`static/messages.js`) | Submits the prompt through the normal composer path. |
| Core `li()` (`static/icons.js`) | Renders Lucide icons with the app's own markup. |
| Core `_forcedSkillDirectivePending` (`static/commands.js`) | The `/use <skill>` directive slot; set to force a skill into the next turn. |
| DOM `#emptyState .suggestion-grid` | Replaces the starter suggestions. |
| DOM `#msgInner .msg-row[data-role="user"]` | Hides the forced-skill envelope in the transcript. |

No WebUI setting or storage key is written. Nothing leaves the origin.

## Trust model and permissions

Trusted local code running in the WebUI origin against your authenticated
session, exactly like any WebUI extension. It reads configuration from its own
directory, calls one read-only skills endpoint, and can submit composer text.
It does not touch the filesystem, spawn processes, or contact other hosts.
Declared in `extension.json`: `webui_api.read: ["skills"]`,
`webui_api.write: ["chat"]`, `dom.mutates_core_views: true`,
`network_external: false`.

## Known limitations

- In `send` mode there is no confirmation step by design; a mis-click starts a
  run.
- The forced-skill envelope is hidden at render time, not removed from stored
  messages. Editing or re-sending such a message can surface the raw envelope.
- Tiles appear only on the empty-state screen, not above the composer in an
  ongoing conversation.
- The tile-to-skill binding relies on the core `/use` directive variable. If a
  future WebUI release renames it, tiles fall back to the reported-error path
  (`Skill … nicht gefunden oder nicht lesbar`) rather than sending a prompt that
  merely mentions the skill. The behaviour is checked on each WebUI update.
- One language only (German UI strings for the built-in notices).

## Compatibility

Tested against Hermes WebUI `958f135f5` (December 2026). Requires the extension
API surface `manifest-bundle` plus the `/api/skills/content` endpoint and the
`/use` directive mechanism. No version pin is claimed beyond that: both are
long-standing parts of the WebUI skill feature.

## Verification performed

- `node --check` on the shipped script.
- Unit checks for config normalisation (tile cap, missing labels, mode
  fallback) and for the envelope stripper (linear scan, no regex backtracking).
- Manual browser check on the reference installation: three tiles render in a
  3/2/1 responsive grid, `fill` appends with a blank line, `send` submits, a
  missing skill reports on the tile, and a broken `config.json` leaves the core
  suggestions untouched.

## License

MIT — see `LICENSE`.
