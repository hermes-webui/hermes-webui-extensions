# Rohini Focus

Rohini Focus is a pair of low-glare editorial focus skins for long study, coding, and reading sessions in Hermes WebUI:

- **Rohini Vellum** (`rohini-vellum`, light scheme): Warm vellum parchment (`#F6F2E8`) with deep ink contrast (`#1E1B16`) and muted amber accent (`#A86814`).
- **Tapas Obsidian** (`tapas-obsidian`, dark scheme): Warm obsidian charcoal (`#151412`) with parchment text (`#EAE2D3`) and soft gold accent (`#CFA052`).

## How It Works

Uses the core `window.registerHermesSkin(descriptor)` capability (`scheme: 'light' | 'dark'`) with allowlisted CSS design tokens only—no custom CSS overrides or core DOM mutations.

## Capabilities

- `manifest-bundle`

## Install And Select

1. Install **Rohini Focus** from **Settings → Extensions → Gallery**.
2. Open **Settings → Appearance → Skin** and pick **Rohini Vellum** or **Tapas Obsidian**.

## Disable And Uninstall

Select another skin in **Settings → Appearance**, then disable or uninstall **Rohini Focus** in **Settings → Extensions**.

## Trust And Permissions

- Uses only `window.registerHermesSkin(...)` with sanitized design tokens (`registers_skin: true`).
- Does not modify DOM outside core's native skin registration (`dom.owned: false`, `dom.mutates_core_views: false`).
- Zero storage writes, zero network calls, zero sidecars.

## Compatibility

Tested against Hermes WebUI `registerHermesSkin` (`scheme` support, `v0.52.786`).
