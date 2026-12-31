"""From facts to a verdict. The page shows it, and the removal asks for it again.

blocked    something works in the folder, or removing it would take something else along
review     removing it loses work, or may pull it from under someone: needs an explicit yes
removable  nothing is lost and nothing needs it any more
kept       nothing would be lost, but nothing says it is finished either
"""
from __future__ import annotations

import time

import places

BLOCKS = ("process", "mount", "contains", "locked")
CONFIRMS = ("broken", "changed", "orphans", "work", "recent", "running", "linked", "skills", "foreign")


def reasons(item: dict, now: float | None = None) -> dict:
    """code -> what the page needs to explain it."""
    now = now or time.time()
    git, found = item.get("git") or {}, {}
    if item.get("holders"):
        found["process"] = item["holders"]
    if item.get("mount"):
        found["mount"] = True
    if item.get("contains"):
        found["contains"] = item["contains"]
    if item.get("locked"):
        found["locked"] = item["locked"]
    if git.get("broken"):
        found["broken"] = git["broken"]
    if git.get("changed"):
        found["changed"] = {"count": git["changed"], "files": git["files"]}
    if git.get("orphans"):
        found["orphans"] = git["orphans"]
    if item.get("work"):
        found["work"] = item["work"]
    if item["kind"] in ("worktree", "scratch") and now - item["written"] < places.RECENT:
        found["recent"] = item["written"]
    if item.get("owner_running"):
        found["running"] = True
    if item.get("linked"):
        found["linked"] = item["linked"]
    if item.get("skills"):
        found["skills"] = item["skills"]
    if item.get("foreign"):
        found["foreign"] = True
    return found


def finished(item: dict, now: float | None = None) -> str | None:
    """Why nothing needs the folder any more, or None when nothing says so."""
    now = now or time.time()
    kind, pull = item["kind"], item.get("pull")
    if kind == "worktree":
        if pull and pull["state"] in ("MERGED", "CLOSED"):
            return pull["state"].lower()
        if pull and pull["state"] == "OPEN":
            return None
        return "in-default" if (item.get("git") or {}).get("merged") else None
    if kind == "temp":
        return "temp"
    if item.get("owner_gone"):
        return "session-gone"
    if kind == "scratch":
        if item.get("tree") in ("gone", "finished"):
            return f"tree-{item['tree']}"
        return "idle" if now - item["written"] > places.SCRATCH_IDLE else None
    return "session-archived" if item.get("owner_archived") else None


def judge(item: dict, now: float | None = None) -> None:
    item["reasons"] = reasons(item, now)
    item["finished"] = finished(item, now)
    if any(code in item["reasons"] for code in BLOCKS):
        item["verdict"] = "blocked"
    elif item["reasons"]:
        item["verdict"] = "review"
    else:
        item["verdict"] = "removable" if item["finished"] else "kept"
