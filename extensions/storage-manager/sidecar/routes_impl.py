"""storage-manager routes. The scaffold has checked the WebUI token before any of them runs.

  GET  /api/state      last scan (items, shared bytes, sessions), disk, running work
  GET  /api/progress   the same without the scan
  POST /api/scan       starts a scan
  POST /api/remove     {"at": time of the scan shown, "items": [{"id", "accept": [reason codes]}]}
"""
from __future__ import annotations

import json

import store

BUDGET = 448 * 1024  # the WebUI proxy refuses an answer above 512 KiB


def _asked(body: bytes) -> tuple[list[dict], float] | None:
    try:
        sent = json.loads(body or b"{}")
        asked = [{"id": i["id"], "accept": [str(code) for code in i.get("accept") or []]} for i in sent["items"]]
        at = sent["at"]
    except (ValueError, KeyError, TypeError, AttributeError):
        return None
    unique = {a["id"] for a in asked if isinstance(a["id"], str)}
    return (asked, at) if asked and len(unique) == len(asked) else None


def _within_budget(state: dict, encode) -> tuple:
    """The answer, without the smallest items when all of them do not fit."""
    answer = encode(state)
    result = state["result"]
    if len(answer[2]) <= BUDGET or not result:
        return answer
    items = sorted(result["items"], key=lambda i: -i["total"])
    keep = len(items)
    while keep and len(answer[2]) > BUDGET:
        keep = min(keep - 1, keep * BUDGET // len(answer[2]))
        shown, left = items[:keep], items[keep:]
        ids = {i["id"] for i in shown}
        names = {s for i in shown for s in [(i.get("owner") or {}).get("session"), *i.get("users", [])]}
        answer = encode({**state, "result": {
            **result, "items": shown, "left_out": {"items": len(left), "bytes": sum(i["own"] for i in left)},
            "sessions": {k: v for k, v in result["sessions"].items() if k in names},
            # Shared bytes an unseen folder also holds do not come back with the seen ones.
            "groups": [g for g in result["groups"] if ids.issuperset(g["items"])]}})
    return answer


def register(app) -> None:
    @app.route("GET", "/api/state")
    def state(req):
        packed = "gzip" in (req.headers.get("Accept-Encoding") or "")
        return _within_budget(store.state(), app.gzip_json if packed else app.json)

    @app.route("GET", "/api/progress")
    def progress(req):
        return app.json(store.progress())

    @app.route("POST", "/api/scan")
    def scan(req):
        started = store.start_scan()
        return app.json({"started": started}, status=202 if started else 409)

    @app.route("POST", "/api/remove")
    def remove(req):
        asked = _asked(req.body)
        if asked is None:
            return app.json({"error": "bad request"}, status=400)
        problem = store.start_removal(*asked)
        return app.json({"error": problem} if problem else {"started": True}, status=409 if problem else 202)


def start_background(app) -> None:
    store.load()
