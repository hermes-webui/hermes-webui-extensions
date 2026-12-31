"""One full inventory, printed as JSON. Runs as its own low-priority process: it walks
millions of files, and the page must stay answered meanwhile.

stderr carries the progress, one `done total label` line at a time.
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import places
import probe
import rules
from owners import Owners, births


def step(done: int, total: int, label: str) -> None:
    print(done, total, label, file=sys.stderr, flush=True)


def _common_repo(folder: str) -> str | None:
    code, out, _ = probe.git(folder, "rev-parse", "--path-format=absolute", "--git-common-dir")
    common = out.strip()
    return os.path.dirname(common) if code == 0 and common.endswith("/.git") else None


def find_repos(owners: Owners) -> list[str]:
    """Clones that have worktrees: those the sessions worked in, their neighbours, and those
    kept in a workspace that is only a folder of projects."""
    seeds = set(owners.workspaces)
    try:
        listed = json.loads((places.HERMES_HOME / "worktree_repos.json").read_text())
        seeds.update(r for r in listed.get("repos", []) if isinstance(r, str))
    except (OSError, ValueError, AttributeError):
        pass
    home = str(Path.home())
    parents = {os.path.dirname(s.rstrip("/")) for s in seeds}
    parents |= {s.rstrip("/") for s in seeds if not os.path.exists(os.path.join(s, ".git"))}
    parents -= {"", "/", home, os.path.dirname(home)}
    folders = {s for s in seeds if os.path.isdir(s)}
    for parent in parents:
        try:
            with os.scandir(parent) as entries:
                folders.update(e.path for e in entries if e.is_dir(follow_symlinks=False))
        except OSError:
            continue
    repos = set()
    for folder in folders:
        dot = os.path.join(folder, ".git")
        # A clone keeps its worktrees in .git/worktrees; a worktree has a .git *file*.
        if os.path.isdir(os.path.join(dot, "worktrees")):
            repos.add(os.path.realpath(folder))
        elif os.path.isfile(dot) or (folder in seeds and not os.path.isdir(dot)):
            repos.add(_common_repo(folder))
    return sorted(r for r in repos if r)


def find_worktrees(repos: list[str]) -> list[dict]:
    items = []
    for repo in repos:
        for tree in probe.worktrees(repo):
            if tree["path"].startswith(f"{places.SCRATCH}/"):
                continue  # part of a scratch folder: `work` tells what it holds
            items.append({"id": f"worktree:{tree['path']}", "kind": "worktree", "path": tree["path"],
                          "name": os.path.basename(tree["path"]), "repo": repo, "branch": tree["branch"],
                          "head": tree["head"], "lock": tree["lock"]})
    return items


def scratch_entries() -> tuple[list[os.DirEntry], list[os.DirEntry]]:
    """(entries with a name of their own, entries with a random one)."""
    named, anonymous = [], []
    try:
        entries = list(os.scandir(places.SCRATCH))
    except OSError:
        return named, anonymous
    for entry in entries:
        if places.RUNTIME.fullmatch(entry.name):
            continue
        (anonymous if places.ANONYMOUS.fullmatch(entry.name) else named).append(entry)
    return named, anonymous


def _scratch_item(path: str) -> dict:
    name = os.path.basename(path)
    return {"id": f"scratch:{name}", "kind": "scratch", "path": path, "name": name}


def session_items() -> list[dict]:
    """Per-session folders of the cache: their name is the session."""
    items = []
    try:
        for entry in os.scandir(places.BROWSER):
            if entry.is_dir(follow_symlinks=False) and places.SESSION_ID.fullmatch(entry.name):
                items.append({"id": f"browser:{entry.name}", "kind": "browser", "path": entry.path,
                              "name": "Browser workspace", "session": entry.name})
    except OSError:
        pass
    archives: dict[str, dict] = {}
    try:
        for entry in os.scandir(places.PRUNED):
            match = places.ARCHIVE.fullmatch(entry.name)
            if not match:
                continue
            sid, stat = match["sid"], entry.stat(follow_symlinks=False)
            item = archives.setdefault(sid, {
                "id": f"archive:{sid}", "kind": "archive", "path": f"{places.PRUNED}/{sid}_*",
                "name": "Archived tool output", "session": sid, "own": 0, "total": 0, "files": 0, "written": 0})
            size = stat.st_blocks * 512
            item["own"] += size
            item["total"] += size
            item["files"] += 1
            item["written"] = max(item["written"], stat.st_mtime)
    except OSError:
        pass
    return items + list(archives.values())


def _parent_item(path: str, known: dict[str, str]) -> str | None:
    while len(path) > 1:
        if path in known:
            return known[path]
        path = os.path.dirname(path)
    return None


def skill_mentions(names: list[str]) -> dict[str, list[str]]:
    """Skills whose scripts name a worktree: one taking it as its default breaks without it."""
    found: dict[str, set[str]] = {}
    if not names or not places.SKILLS.is_dir():
        return {}
    pattern = re.compile(r"(?<![\w.-])(" + "|".join(map(re.escape, sorted(names, key=len, reverse=True))) + r")(?![\w-])")
    for folder, _, files in os.walk(places.SKILLS):
        skill = os.path.relpath(folder, places.SKILLS).split("/")
        for name in files:
            file = os.path.join(folder, name)
            try:
                if name.endswith(".md") or os.path.getsize(file) > places.SMALL:
                    continue
                text = Path(file).read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            for hit in set(pattern.findall(text)):
                found.setdefault(hit, set()).add(skill[1] if len(skill) > 1 else skill[0])
    return {name: sorted(skills) for name, skills in found.items()}


def share_out(shared: dict, items: dict[str, dict]) -> list[dict]:
    """Hard-linked files, as `these folders together hold N bytes`.

    The bytes come back when the last name goes, so they are nobody's alone. Files that
    also have a name elsewhere never come back and are left out."""
    groups: dict[tuple[str, ...], int] = {}
    for size, names, seen in shared.values():
        if sum(seen.values()) < names:
            continue
        if len(seen) == 1:
            items[next(iter(seen))]["own"] += size
        else:
            key = tuple(sorted(seen))
            groups[key] = groups.get(key, 0) + size
    return [{"items": list(key), "bytes": size} for key, size in groups.items()]


def scan() -> dict:
    began = time.time()
    step(0, 1, "Reading sessions")
    owners = Owners()
    running = owners.running()
    trees = find_worktrees(find_repos(owners))
    named, anonymous = scratch_entries()
    items = trees + [_scratch_item(e.path) for e in named] + session_items()

    # Sizes. A worktree can sit inside another one: each is measured without the other.
    shared: dict = {}
    links: dict[str, set[str]] = {}
    stops = frozenset(i["path"] for i in trees)
    measured = [i for i in items if i["kind"] != "archive"]
    total = len(measured) + 2
    for at, item in enumerate(measured):
        step(at, total, item["name"])
        _measure(item, shared, links, stops)
    step(total - 2, total, "Temporary folders")
    temp = {"id": "temp:", "kind": "temp", "path": str(places.SCRATCH), "name": "Unnamed temporary folders",
            "own": 0, "total": 0, "files": 0, "entries": 0, "written": 0}
    for entry in anonymous:
        aside: dict = {}
        size = probe.Measure(aside, "").add(entry.path)
        if size.total >= places.SMALL or size.repos:  # a clone can hold work: it is shown by itself
            item = _scratch_item(entry.path)
            _measure(item, shared, links, stops)
            items.append(item)
        elif time.time() - _written(entry.path, size) > places.RECENT:
            temp["own"] += size.own
            temp["total"] += size.total
            temp["files"] += size.files
            temp["entries"] += 1
            temp["written"] = max(temp["written"], _written(entry.path, size))
    if temp["entries"]:
        items.append(temp)
    by_id = {i["id"]: i for i in items}
    groups = share_out(shared, by_id)

    # What is alive, before our own git processes go through every worktree.
    step(total - 1, total, "Processes, git and pull requests")
    paths = {i["path"]: i["id"] for i in items if i["kind"] not in ("archive", "temp")}
    for path, who in probe.holders(list(paths)).items():
        by_id[paths[path]]["holders"] = who
    for source, targets in links.items():
        for target in {_parent_item(t, paths) for t in targets} - {None, source}:
            by_id[target].setdefault("linked", []).append(by_id[source]["name"])
    for item in trees:
        inner = [t["name"] for t in trees if t["path"].startswith(item["path"] + "/")]
        if inner:
            item["contains"] = inner
    repos = sorted({t["repo"] for t in trees})
    with ThreadPoolExecutor(6) as pool:
        pulls = dict(zip(repos, pool.map(probe.pull_requests, repos)))
        defaults = dict(zip(repos, pool.map(probe.default_branch, repos)))
        for item, state in zip(trees, pool.map(lambda t: probe.tree_state(t["path"], defaults[t["repo"]]), trees)):
            item["git"] = state
            item["pull"] = probe.match_pull_request(item, state, pulls[item["repo"]], defaults[item["repo"]])
        scratch = [i for i in items if i["kind"] == "scratch"]
        for item, work in zip(scratch + trees, pool.map(lambda i: probe.nested_work(i, i.pop("repos")), scratch + trees)):
            if work:
                item["work"] = work
    for name, skills in skill_mentions([t["name"] for t in trees]).items():
        for item in trees:
            if item["name"] == name:
                item["skills"] = skills

    # Whose they are.
    folders = [i for i in items if "inode" in i]
    born = births([i["path"] for i in folders])
    for item in folders:
        item["born"] = born.get(item["path"], 0)
        if item["kind"] == "browser":
            continue  # named after its session
        if item["kind"] == "worktree":
            item["locked"] = probe.lock_reason(item["lock"], item["path"] in owners.trees)
        owner, users = owners.find(item["path"], item["born"], item["kind"] == "worktree")
        item["owner"], item["users"] = owner, users[:8]
    for item in items:
        if sid := item.pop("session", None):
            item["owner"] = {"session": owners.root(sid), "how": "metadata", "sub": owners.root(sid) != sid}
    sessions = {}
    for sid in {i["owner"]["session"] for i in items if i.get("owner")} | {u for i in items for u in i.get("users", [])}:
        sessions[sid] = owners.public(sid, running)

    now = time.time()
    for item in items:
        if item.get("owner"):
            session = sessions[item["owner"]["session"]]
            item["owner_running"], item["owner_gone"] = session["running"], session["gone"]
            item["owner_archived"] = session["archived"]
        if item["kind"] != "worktree":
            continue
        rules.judge(item, now)
    by_name = {t["name"]: t for t in trees}
    for item in items:
        if item["kind"] == "worktree":
            continue
        if named := item["kind"] == "scratch" and places.TREE_FOLDER and places.TREE_FOLDER.fullmatch(item["name"]):
            tree = by_name.get(named["tree"])
            item["tree"] = "gone" if tree is None else "finished" if tree["finished"] else "current"
            item["tree_name"] = named["tree"]
        rules.judge(item, now)
    return {"items": items, "groups": groups, "sessions": sessions,
            "at": now, "took": round(now - began, 1), "home": str(Path.home())}


def _measure(item: dict, shared: dict, links: dict, stops: frozenset[str]) -> None:
    size = probe.Measure(shared, item["id"]).add(item["path"], stops - {item["path"]})
    item.update(own=size.own, total=size.total, files=size.files, written=_written(item["path"], size))
    if size.foreign:
        item["foreign"] = True
    if size.mount or probe.mounts_under(item["path"]):
        item["mount"] = True
    if item["kind"] in ("scratch", "worktree"):
        item["repos"] = size.repos
    links[item["id"]] = size.links
    try:
        stat = os.lstat(item["path"])
        item["inode"] = [stat.st_dev, stat.st_ino]
    except OSError:
        pass


def _written(path: str, size: probe.Measure) -> float:
    """Last write. Unpacked archives carry the dates of their packer, future ones included."""
    try:
        folder = os.lstat(path).st_mtime
    except OSError:
        folder = 0
    return min(time.time(), max(size.newest, folder))


if __name__ == "__main__":
    os.nice(10)
    json.dump(scan(), sys.stdout)
