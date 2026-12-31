"""The last scan, the scan in progress and the removals in progress."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

import places
import remove

STALLED = 900  # seconds without progress: a dead network mount, say. The scan is given up.
LOCK = threading.RLock()
RESULT: dict | None = None
SCAN = {"running": False, "done": 0, "total": 0, "label": "", "error": None}
JOB: dict = {"running": False, "id": 0, "steps": []}


def load() -> None:
    global RESULT
    try:
        RESULT = json.loads(places.SCAN_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        RESULT = None


def _save() -> None:
    """Keeps the result for the next start. Not being able to (a full disk is why one opens
    this page) must not stop a scan or a removal: the result stays in memory."""
    fresh = places.SCAN_FILE.with_suffix(".tmp")
    try:
        places.DATA.mkdir(parents=True, exist_ok=True)
        fresh.write_text(json.dumps(RESULT), encoding="utf-8")
        os.chmod(fresh, 0o600)
        os.replace(fresh, places.SCAN_FILE)
    except OSError as problem:
        print(f"the scan could not be saved: {problem}", file=sys.stderr)


def _start(target, *args) -> str | None:
    """Starts a worker; when the system has no thread left, says so instead of raising."""
    try:
        threading.Thread(target=target, args=args, daemon=True).start()
    except RuntimeError as problem:
        return str(problem)
    return None


def progress() -> dict:
    with LOCK:
        disk = shutil.disk_usage(places.HERMES_HOME)
        return {"scan": dict(SCAN), "job": json.loads(json.dumps(JOB)), "at": (RESULT or {}).get("at"),
                "disk": {"total": disk.total, "free": disk.free}, "readonly": places.READONLY}


def state() -> dict:
    with LOCK:
        return {**progress(), "result": RESULT}


# -- scan -------------------------------------------------------------------
def start_scan() -> bool:
    with LOCK:
        if SCAN["running"] or JOB["running"]:
            return False
        SCAN.update(running=True, done=0, total=0, label="Starting", error=None)
        if problem := _start(_scan):
            SCAN.update(running=False, error=problem)
    return True


def _scan() -> None:
    global RESULT
    error, output, child = None, "", None
    try:
        child = subprocess.Popen([sys.executable, "-S", str(Path(__file__).with_name("scan.py"))],
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        tail: list[str] = []
        heard = [time.monotonic()]

        def follow() -> None:
            for line in child.stderr:
                heard[0] = time.monotonic()
                done, _, rest = line.strip().partition(" ")
                total, _, label = rest.partition(" ")
                if done.isdigit() and total.isdigit():
                    SCAN.update(done=int(done), total=int(total), label=label)
                else:
                    tail.append(line.strip())

        def watch() -> None:
            while child.poll() is None:
                if time.monotonic() - heard[0] > STALLED:
                    tail.append(f"no progress for {STALLED // 60} minutes at {SCAN['label']}")
                    child.kill()
                    return
                time.sleep(1)

        reader = threading.Thread(target=follow, daemon=True)
        reader.start()
        threading.Thread(target=watch, daemon=True).start()
        with child.stdout:
            output = child.stdout.read()
        code = child.wait()
        reader.join(5)
        child.stderr.close()
        if code != 0:
            error = tail[-1] if tail else f"the scan stopped with code {child.returncode}"
        fresh = json.loads(output) if error is None else None
    except (OSError, ValueError, RuntimeError) as problem:
        error, fresh = str(problem), None
        if child is not None:
            child.kill()
    with LOCK:
        if fresh is not None:
            RESULT = fresh
            _save()
        SCAN.update(running=False, error=error)


# -- removal ----------------------------------------------------------------
def start_removal(asked: list[dict], at: float) -> str | None:
    """None when it started, else why not. `at` is the scan the user was looking at."""
    with LOCK:
        if JOB["running"] or SCAN["running"]:
            return "a scan or a removal is already running"
        if RESULT is None:
            return "nothing was scanned yet"
        if at != RESULT["at"]:
            return "the page shows an older scan; reload it"
        known = {i["id"]: i for i in RESULT["items"]}
        if any(a["id"] not in known for a in asked):
            return "an item is no longer in the last scan; reload the page"
        JOB.update(running=True, id=JOB["id"] + 1, freed=0,
                   steps=[{"id": a["id"], "name": known[a["id"]]["name"], "state": "waiting"} for a in asked])
        if problem := _start(_remove, asked, known):
            JOB.update(running=False, steps=[])
            return problem
    return None


def _remove(asked: list[dict], known: dict[str, dict]) -> None:
    try:
        # A worktree inside another goes first, or the outer one refuses.
        order = sorted(range(len(asked)), key=lambda n: -known[asked[n]["id"]]["path"].count("/"))
        for at in order:
            step, item = JOB["steps"][at], known[asked[at]["id"]]
            step["state"] = "removing"
            try:
                remove.remove(item, asked[at]["accept"])
            except remove.Refused as reason:
                step.update(state="kept", why=str(reason))
                continue
            except Exception as problem:  # one bad item must not hide the fate of the others
                step.update(state="kept", why=f"{type(problem).__name__}: {problem}")
                continue
            with LOCK:
                freed = _forget(item)
                JOB["freed"] += freed
                _save()
            step["state"] = "removed"
            try:
                remove.record(item, freed)
            except OSError as problem:
                print(f"{item['path']} was removed but not written down: {problem}", file=sys.stderr)
    finally:
        JOB["running"] = False


def _forget(item: dict) -> int:
    """Takes the item out of the result; the bytes that came back with it."""
    freed, groups = item["own"], []
    RESULT["items"] = [i for i in RESULT["items"] if i["id"] != item["id"]]
    left = {i["id"]: i for i in RESULT["items"]}
    for group in RESULT["groups"]:
        names = [n for n in group["items"] if n != item["id"]]
        if not names:
            freed += group["bytes"]
        elif len(names) == 1:
            left[names[0]]["own"] += group["bytes"]
        else:
            groups.append({"items": names, "bytes": group["bytes"]})
    RESULT["groups"] = groups
    for other in RESULT["items"]:
        for key in ("contains", "linked"):
            if item["name"] in other.get(key, []):
                other[key].remove(item["name"])
                remove.rules.judge(other)
    return freed
