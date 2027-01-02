# OpenRouter Upstream Provider

Shows **which OpenRouter upstream provider (host) served the latest API call** of the open
session — `ModelRun`, `Pareto`, `Relace`, `DeepInfra`, etc. OpenRouter routes one model id
across several downstream hosts and re-rolls the host per request, so this is the answer to
"who actually served that completion?".

Hermes core already writes the serving host on every API-call log line as
`upstream=<Provider>` (OpenRouter's `provider` field). This extension surfaces that value
in the chat UI.

## What You Get

- A small ⚡ chip in the composer toolbar, right after the model chip (before the
  reasoning chip), showing the provider of the most recent call.
- Tooltip: last call number, provider breakdown over the recent calls in the log window
  (`Pareto ×58, ModelRun ×40`), and the timestamp of the value shown.
- Click the chip to refresh immediately; it re-reads every 15 s while the tab is visible.
- Hidden when the open session has no `upstream=` line in the log window (e.g. the route is
  not OpenRouter, or the session is old enough that its calls fell out of the tail).

![Upstream provider chip in the composer toolbar](screenshots/upstream-chip.png)

## Who It Is For

Users on OpenRouter who want visibility into provider routing — watching for a slow or
banned host, confirming which host serves a pinned `provider_routing` config, or checking
that cache-friendly calls stay on the same host.

## Install

1. In Hermes WebUI: **Settings → Extensions →** install **OpenRouter Upstream Provider**
   (the gallery install verifies the artifact sha256 and loads the manifest); or
2. Manually: copy this directory to `~/.hermes/webui/extensions/upstream-provider/` and add
   its id under `installed` in `~/.hermes/webui/extension-install-manifest.json`.
3. **Reload the page** (F5). No WebUI restart, no Hermes config change.

## Disable And Uninstall

- **Disable:** Settings → Extensions → toggle off (or add the id to `disabled_extensions` in
  `~/.hermes/webui/extension-state.json`); reload the page.
- **Uninstall:** Settings → Extensions → Uninstall, or delete
  `~/.hermes/webui/extensions/upstream-provider/` and its entry in
  `~/.hermes/webui/extension-install-manifest.json`; reload the page.

Nothing leaves behind state on disk: the extension stores nothing.

## WebUI APIs And DOM Surfaces Used

- **Read:** `GET /api/logs?file=agent&tail=1000` (same-origin, existing browser session
  cookie) — the active profile's `logs/agent.log` tail. Lines are filtered to the open
  session id, then matched against
  `[<session_id>] … API call #N: … upstream=<Provider>`.
- **Read (non-API):** the `S` globals `static/ui.js` already keeps (`S.session.session_id`,
  with `/session/<id>` in `location.pathname` as the fallback).
- **DOM:** inserts one extension-owned `<button id="upstreamProviderChip">` into the
  composer toolbar (after `.composer-model-wrap`). It mutates no other core element and
  reads no other core state.
- No navigation, no `localStorage`, no settings, no sidecar, no native host, no external
  network.

## Trust Model And Permissions

Same trust as any WebUI extension: it runs in the WebUI origin with the logged-in user's
session authority. What it actually does is small and auditable:

- `fetch('/api/logs?file=agent&tail=1000', {credentials:'same-origin'})` every 15 s
  (skipped while the tab is hidden) and on click.
- Parses those lines with one regex; renders text with `textContent` / a static inline SVG.
- Writes only one DOM node.

`permissions.network_external` is `false` — every request is same-origin. `dom.owned` and
`dom.mutates_core_views` are `true` because the chip is inserted into the composer toolbar.

## Limitations

- The value is only as fresh as the log tail: the extension reads the **last 1000 lines** of
  `agent.log`. If a session's calls have scrolled past that window, the chip hides instead
  of showing a stale provider; the tooltip says "last 1000 log lines" so the window is
  explicit.
- `tail` is one of the WebUI's fixed options (100/200/500/1000); the endpoint reads and
  splits up to 4 MB of log per call, which is why it polls at 15 s rather than every
  second.
- Shows the route's `upstream=` value as core logs it; it does not call the OpenRouter
  `/api/v1/generation` API (that would need the account key in the browser — deliberately
  not done).
- Provider names come from OpenRouter responses; a route that reports no provider shows
  nothing (the chip is hidden).
- Hidden immediately after switching sessions until the next refresh picks up the new
  session id (first refresh fires ~0.3 s after navigation, then at 1.5 s, 5 s, and every
  15 s).

## Compatibility And Verification

Tested against Hermes WebUI on `nesquena/hermes-webui` main (Jan 2026): extension loader
with manifest bundles (`capabilities: manifest-bundle`), injected suffix
`/extensions/upstream-provider/assets/upstream-provider.{js,css}`, and the `/api/logs`
endpoint (`tail` whitelist 100/200/500/1000). Needs WebUI with the delivered extensions
feature (tag injection + `/api/logs`); no newer API surface than manifest bundles.

Manual verification:

1. Install and reload with a session open that ran on an OpenRouter route.
2. The chip shows the provider from the last `API call #N` line of that session in
   **System → Logs → agent.log** (same file, filter on `upstream=`).
3. Click the chip: tooltip refreshes with the current call number and breakdown.
4. Switch to a session without `upstream=` lines (old or non-OpenRouter): the chip hides.
5. DevTools → Network shows only `GET /api/logs?file=agent&tail=1000` (same-origin), no
   other requests.

Known WebUI interaction: when the model chip label is very long and the viewport is narrow,
the chip wraps with the rest of the toolbar (no special handling); the chip is
`text-overflow: ellipsis` past 170 px.
