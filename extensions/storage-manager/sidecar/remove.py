"""Removing one item, after asking again whether it may go."""
from __future__ import annotations

import json
import os
import time

import places
import probe
import rules
from owners import Owners, births


SINCE = {"broken": "git can no longer read it", "changed": "it has uncommitted files", "orphans": "it has commits on no branch",
         "work": "a clone inside has unpushed work", "recent": "something was just written in it",
         "running": "its session is working", "foreign": "it holds files of a container"}


class Refused(Exception):
    """The item stays. The message is for the user."""


def remove(item: dict, accepted: list[str]) -> None:
    """Removes `item`, as the scan the user looked at described it. `accepted` are the reasons
    they were shown and agreed to; anything new since then refuses."""
    if places.READONLY:
        raise Refused("the sidecar runs read-only")
    if item["kind"] == "temp":
        return _remove_temp()
    if item["kind"] == "archive":
        return _remove_archive(item, accepted)
    fresh = _look_again(item)
    blocks = [c for c in rules.BLOCKS if c in fresh["reasons"]]
    if "process" in blocks:
        raise Refused("in use by " + ", ".join(f"{h['name']} ({h['pid']})" for h in fresh["holders"][:4]))
    if blocks:
        raise Refused({"mount": "something is mounted inside", "contains": "another worktree sits inside",
                       "locked": f"locked: {fresh.get('locked')}"}[blocks[0]])
    new = [c for c in fresh["reasons"] if c not in accepted]
    if new:
        raise Refused(f"since the scan, {' and '.join(SINCE.get(c, c) for c in new)}; scan again and look")
    # Same reasons, other losses: they agreed to lose what the scan had found, not this.
    if fresh.get("git", {}).get("digest") != item.get("git", {}).get("digest"):
        raise Refused("its files or commits changed since the scan; scan again and look")
    if (fresh.get("work") or []) != (item.get("work") or []):
        raise Refused("a clone inside changed since the scan; scan again and look")
    if item["kind"] == "worktree":
        _remove_worktree(fresh)
    else:
        _remove_folder(item["path"])
    if os.path.lexists(item["path"]):
        raise Refused("some files could not be removed")


def _look_again(item: dict) -> dict:
    path = item["path"]
    inside = {"scratch": places.SCRATCH, "browser": places.BROWSER}.get(item["kind"])
    if inside is not None and os.path.dirname(path) != str(inside):
        raise Refused("not a Hermes cache folder")
    try:
        stat = os.lstat(path)
    except OSError:
        raise Refused("already gone") from None
    # Inode numbers are reused: a folder made after the scan can have the same one.
    if [stat.st_dev, stat.st_ino] != item.get("inode") or births([path]).get(path, 0) != item.get("born", 0):
        raise Refused("another folder took its place since the scan; scan again first")
    fresh = {k: item[k] for k in ("id", "kind", "path", "name", "repo", "branch", "skills", "linked", "owner")
             if k in item}
    size = probe.Measure({}, "").add(path)
    fresh["written"] = min(time.time(), max(size.newest, stat.st_mtime))
    fresh["foreign"] = size.foreign
    fresh["mount"] = size.mount or probe.mounts_under(path)
    fresh["holders"] = probe.holders([path]).get(path)
    owners = Owners()
    fresh["owner_running"] = bool(item.get("owner")) and item["owner"]["session"] in owners.running()
    if item["kind"] == "worktree":
        listed = probe.worktrees(item["repo"])
        tree = next((t for t in listed if t["path"] == path), None)
        if tree is None:
            raise Refused("git no longer lists it as a worktree")
        fresh["contains"] = [t["path"] for t in listed if t["path"].startswith(path + "/")]
        fresh["lock"] = tree["lock"]
        fresh["locked"] = probe.lock_reason(tree["lock"], path in owners.trees)
        fresh["branch"] = tree["branch"]
        fresh["git"] = probe.tree_state(path, None)
    if item["kind"] in ("worktree", "scratch"):
        fresh["work"] = probe.nested_work(item, size.repos)
    fresh["reasons"] = rules.reasons(fresh)
    return fresh


def _remove_worktree(item: dict) -> None:
    path, repo = item["path"], item["repo"]
    if item["lock"]:
        probe.git(repo, "worktree", "unlock", path)
    # --force: what it would have refused for is what the user has just agreed to lose,
    # and a tree with submodules is refused without it even when clean.
    code, _, error = probe.git(repo, "worktree", "remove", "--force", path, timeout=1800)
    if code != 0 and os.path.isdir(path):
        _remove_folder(path)
        code, _, error = probe.git(repo, "worktree", "remove", "--force", path)
    if code != 0:
        raise Refused((error.strip().splitlines() or ["git worktree remove failed"])[-1])


def _remove_folder(path: str) -> None:
    rm = ("rm", "-rf", "--one-file-system", "--", path)
    if probe.run(*rm, timeout=1800)[0] == 0:
        return
    # Read-only folders (a Bazel or Go cache), then files a rootless container left. Only the
    # folders are opened: a hard-linked file has its mode in common with its other names.
    if not os.path.islink(path):
        _open(path)
        for folder, inside, _ in os.walk(path):
            for name in inside:
                _open(os.path.join(folder, name))
    if probe.run(*rm, timeout=1800)[0] != 0:
        probe.run("podman", "unshare", *rm, timeout=1800)


def _open(folder: str) -> None:
    try:
        if not os.path.islink(folder):
            os.chmod(folder, 0o700)
    except OSError:
        pass  # somebody else's: the next attempt is for those


def _remove_archive(item: dict, accepted: list[str]) -> None:
    if "running" not in accepted and item["owner"]["session"] in Owners().running():
        raise Refused(f"since the scan, {SINCE['running']}; scan again and look")
    sid = item["owner"]["session"] if not item["owner"]["sub"] else item["id"].partition(":")[2]
    for entry in list(os.scandir(places.PRUNED)):
        match = places.ARCHIVE.fullmatch(entry.name)
        # Not what the session archived since the scan.
        if match and match["sid"] == sid and entry.stat(follow_symlinks=False).st_mtime <= item["written"]:
            os.unlink(entry.path)


def _remove_temp() -> None:
    old, now = [], time.time()
    for entry in os.scandir(places.SCRATCH):
        if places.RUNTIME.fullmatch(entry.name) or not places.ANONYMOUS.fullmatch(entry.name):
            continue
        size = probe.Measure({}, "").add(entry.path)
        try:
            written = max(size.newest, entry.stat(follow_symlinks=False).st_mtime)
        except OSError:
            continue
        if size.total < places.SMALL and not size.repos and not size.mount and now - written > places.RECENT:
            old.append(entry.path)
    busy = probe.holders(old)
    idle = [p for p in old if p not in busy]
    for start in range(0, len(idle), 500):
        probe.run("rm", "-rf", "--one-file-system", "--", *idle[start:start + 500], timeout=600)


def record(item: dict, freed: int) -> None:
    """A removed worktree comes back with `git worktree add <path> <head>`."""
    places.JOURNAL.parent.mkdir(parents=True, exist_ok=True)
    line = {"at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "kind": item["kind"], "path": item["path"],
            "freed": freed, "session": (item.get("owner") or {}).get("session")}
    if item["kind"] == "worktree":
        line.update(repo=item["repo"], branch=item["branch"], head=item["head"])
    with open(places.JOURNAL, "a", encoding="utf-8", opener=lambda p, flags: os.open(p, flags, 0o600)) as handle:
        handle.write(json.dumps(line, ensure_ascii=False) + "\n")
