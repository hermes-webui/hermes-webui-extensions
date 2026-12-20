# Changelog

## 0.4.6

- Give the Tower launcher its own row in the composer so it does not overlap Send or its tooltip.

- Keep the failure indicator when Core settles a turn before the next display update; focus the rendered decision card when jumping to it by keyboard.

- Keep native prompt controls and typing intact after jumping to a prompt; Escape closes the dock from its launcher.
- Recognize Core’s renamed root profile and compressed parent lineage. Show only recorded sessions and observable WebUI streaming, not inferred outcomes.
- Show unavailable telemetry after a current read times out, resync Plan from Core, and retain a terminal failure after settlement.

## 0.4.5

- Release monitored event handlers and pending reads when Core disables or removes Tower.
- Retire telemetry owned by a previous chat, profile, source or turn.
- Centralize Core integration and recover focus when a focused instrument disappears.
- Stop the retained runtime after confirmed disable or removal.

## 0.4.3

- Ignore retired event sources and preserve focus when switching chats.
- Reduce redundant timeline layout work and refresh the synthetic gallery captures.

Notable changes are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and releases use Semantic Versioning.

## [0.4.2] - 2026-12-13

Initial public release.

### Added
- Desktop dock and phone dialog with sortable, foldable cards.
- Model and context telemetry, USD chat spend and quota countdowns with forecasts.
- Delegated agent slots, a Thoughts timeline with Focus and integrated Plan progress.
- Colour and motion cues for active work, pending input and local alerts, with reduced-motion support.
