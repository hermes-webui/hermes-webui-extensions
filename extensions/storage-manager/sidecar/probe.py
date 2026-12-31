"""What would be lost or broken by removing a folder. Used by the scan and, again, right
before a removal: what the page shows can be minutes old."""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
from pathlib import Path

import places

# No git process here has a reason to reach a remote: a partial clone would, to complete itself.
_ENV = {**os.environ, "GIT_OPTIONAL_LOCKS": "0", "GIT_TERMINAL_PROMPT": "0", "LC_ALL": "C",
        "GIT_NO_LAZY_FETCH": "1", "GIT_ALLOW_PROTOCOL": "none"}
MOST_CLONES = 40  # looked into per folder; the page says when there are more
_END = re.compile(r"[/\s\0\"':;,)\]}]|$")


def run(*args: str, timeout: float = 60, env: dict[str, str] | None = None) -> tuple[int, str, str]:
    try:
        done = subprocess.run(args, capture_output=True, text=True, errors="replace",
                              timeout=timeout, env={**_ENV, **(env or {})}, stdin=subprocess.DEVNULL)
    except (OSError, subprocess.TimeoutExpired) as error:
        return 127, "", str(error)
    return done.returncode, done.stdout, done.stderr


def git(path: str, *args: str, timeout: float = 60, env: dict[str, str] | None = None) -> tuple[int, str, str]:
    # A repository can name programs in its own config; `git status` runs them. The scratch
    # holds downloaded ones, so none of theirs may run (see also _without_filters).
    return run("git", "-c", "core.quotepath=false", "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null",
               "-C", path, *args, timeout=timeout, env=env)


# -- disk -------------------------------------------------------------------
class Measure:
    """One walk of a folder. Hard-linked files go to `shared`, keyed by inode, because
    removing one of their names frees nothing while another remains."""

    def __init__(self, shared: dict, key: str) -> None:
        self.shared, self.key = shared, key
        self.own = self.total = self.files = 0
        self.newest = 0.0
        self.foreign = self.mount = False
        self.repos: list[str] = []
        self.links: set[str] = set()

    def add(self, path: str, stops: frozenset[str] = frozenset()) -> "Measure":
        try:
            top = os.lstat(path)
        except OSError:
            return self
        self._count(top, not _is_dir(top))
        if not _is_dir(top):
            return self
        uid, stack = os.getuid(), [path]
        while stack:
            folder = stack.pop()
            try:
                entries = list(os.scandir(folder))
            except OSError:
                self.foreign = self.foreign or not os.access(folder, os.R_OK | os.X_OK)
                continue
            for entry in entries:
                try:
                    stat = entry.stat(follow_symlinks=False)
                except OSError:
                    continue
                if stat.st_uid != uid:
                    self.foreign = True
                if entry.name == ".git":
                    self.repos.append(folder)
                if entry.is_dir(follow_symlinks=False):
                    if stat.st_dev != top.st_dev:
                        self.mount = True
                        continue
                    if entry.path in stops:
                        continue
                    self._count(stat, False)
                    stack.append(entry.path)
                    continue
                self._count(stat, True)
                if entry.is_symlink():
                    try:
                        self.links.add(os.path.normpath(os.path.join(folder, os.readlink(entry.path))))
                    except OSError:
                        pass
        return self

    def _count(self, stat: os.stat_result, is_file: bool) -> None:
        size = stat.st_blocks * 512
        if is_file:
            self.files += 1
            self.newest = max(self.newest, stat.st_mtime)
        if is_file and stat.st_nlink > 1:
            seen = self.shared.setdefault((stat.st_dev, stat.st_ino), [size, stat.st_nlink, {}])[2]
            if self.key not in seen:
                self.total += size
            seen[self.key] = seen.get(self.key, 0) + 1
            return
        self.own += size
        self.total += size


def _is_dir(stat: os.stat_result) -> bool:
    return (stat.st_mode & 0o170000) == 0o040000


def mounts_under(path: str) -> bool:
    try:
        lines = Path("/proc/self/mountinfo").read_text().splitlines()
    except OSError:
        return False
    points = (line.split(" ")[4].replace("\\040", " ") for line in lines)
    return any(point == path or point.startswith(path + "/") for point in points)


# -- processes --------------------------------------------------------------
def _named_in(text: str, paths: list[str]) -> set[str]:
    found = set()
    for path in paths:
        at = text.find(path)
        while at >= 0:
            if _END.match(text, at + len(path)):
                found.add(path)
                break
            at = text.find(path, at + 1)
    return found


def holders(paths: list[str]) -> dict[str, list[dict]]:
    """The processes that work in a folder: cwd, open or mapped file, command line or
    environment (a test run's HOME is only visible there)."""
    scratch = f"{places.SCRATCH}/"
    # Thousands of scratch entries: found by shape, all at once. The rest, names with a
    # space included, one by one.
    in_scratch = re.compile(re.escape(scratch) + r"[^/\s\0\"':;,)\]}]+")
    wanted = {p for p in paths if in_scratch.fullmatch(p)}
    others = [p for p in paths if p not in wanted]
    found: dict[str, dict[int, str]] = {}
    for pid in filter(str.isdigit, os.listdir("/proc")):
        if int(pid) == os.getpid():
            continue
        base = f"/proc/{pid}"
        seen: list[str] = []
        for link in ("cwd", "exe"):
            try:
                seen.append(os.readlink(f"{base}/{link}"))
            except OSError:
                pass
        try:
            for fd in os.listdir(f"{base}/fd"):
                try:
                    seen.append(os.readlink(f"{base}/fd/{fd}"))
                except OSError:
                    pass
        except OSError:
            pass
        for name in ("cmdline", "environ", "maps"):
            try:
                with open(f"{base}/{name}", "rb") as handle:
                    text = handle.read().decode("utf-8", "replace")
            except OSError:
                continue
            if name == "environ":
                # A shell keeps where it has been: that is not where it is.
                text = "\0".join(v for v in text.split("\0") if not v.startswith(("OLDPWD=", "PWD=")))
            seen.append(text)
        text = "\0".join(seen)
        hit = {m.group(0) for m in in_scratch.finditer(text)} & wanted if scratch in text else set()
        hit |= _named_in(text, others)
        if hit:
            try:
                comm = Path(f"{base}/comm").read_text().strip()
            except OSError:
                continue
            for path in hit:
                found.setdefault(path, {})[int(pid)] = comm
    return {path: [{"pid": pid, "name": name} for pid, name in sorted(pids.items())]
            for path, pids in found.items()}


# -- git --------------------------------------------------------------------
def worktrees(repo: str) -> list[dict]:
    """Every linked worktree of a repository whose folder exists (the first entry is the
    clone itself, which is never offered)."""
    code, out, _ = git(repo, "worktree", "list", "--porcelain")
    trees = []
    for block in out.split("\n\n")[1:] if code == 0 else []:
        tree = {"path": "", "head": "", "branch": None, "lock": None}
        for line in block.splitlines():
            key, _, value = line.partition(" ")
            if key == "worktree":
                tree["path"] = value
            elif key == "HEAD":
                tree["head"] = value
            elif key == "branch":
                tree["branch"] = value.removeprefix("refs/heads/")
            elif key == "locked":
                tree["lock"] = value or "locked"
        if tree["path"] and os.path.isdir(tree["path"]):
            trees.append(tree)
    return trees


def default_branch(repo: str) -> str | None:
    code, out, _ = git(repo, "symbolic-ref", "-q", "--short", "refs/remotes/origin/HEAD")
    if code == 0 and out.strip():
        return out.strip()
    for guess in ("origin/main", "origin/master"):
        if git(repo, "rev-parse", "-q", "--verify", f"refs/remotes/{guess}")[0] == 0:
            return guess
    return None


def lock_reason(lock: str | None, webui_made: bool) -> str | None:
    """Why the lock of a worktree holds, or None when it does not (any more).

    Hermes locks the worktrees it makes with its pid. For one the WebUI made, that is the
    server itself: alive for days, whatever the session does. Any other lock is somebody's
    `git worktree lock`, which means what it says."""
    if not lock:
        return None
    hermes = re.fullmatch(r"hermes pid=(\d+)", lock)
    if not hermes:
        return lock
    return None if webui_made or not os.path.isdir(f"/proc/{hermes[1]}") else f"a running Hermes ({hermes[1]})"


def tree_state(path: str, default: str | None) -> dict:
    """What a worktree holds that git would not give back."""
    code, status, error = git(path, "status", "--porcelain", "--ignored", "--ignore-submodules=none")
    if code != 0:
        return {"broken": (error.strip().splitlines() or ["git status failed"])[-1]}
    # Worktrees Hermes put inside this one: `contains` tells about them.
    status = status.replace("?? .worktrees/\n", "")
    head = git(path, "rev-parse", "HEAD")[1].strip()
    detached = git(path, "symbolic-ref", "-q", "HEAD")[0] != 0
    count = lambda *refs: int(git(path, "rev-list", "--count", "HEAD", "--not", *refs)[1].strip() or 0)
    changed = [line[3:] for line in status.splitlines() if not line.startswith("!! ")]
    # Ignored folders are build output; an ignored file can be a hand-written `.env`.
    ignored = [line[3:] for line in status.splitlines() if line.startswith("!! ") and not line.endswith("/")]
    return {
        "changed": len(changed),
        "files": changed[:20],
        "ignored": len(ignored),
        "ignored_files": ignored[:20],
        "digest": hashlib.sha1("\0".join([head, *changed, "", *ignored]).encode()).hexdigest(),
        "head": head,
        # A branch outlives its worktree. Commits of a detached HEAD do not.
        "orphans": count("--branches", "--remotes", "--tags") if detached else 0,
        "local": count("--remotes"),
        "merged": default if default and git(path, "merge-base", "--is-ancestor", "HEAD", default)[0] == 0 else None,
        "upstream": git(path, "rev-parse", "--abbrev-ref", "@{u}")[1].strip().partition("/")[2] or None,
    }


def _without_filters(folder: str) -> dict[str, str]:
    """Turns off the clean filters a repository defines itself: `status` runs them. Through
    the environment, because `-c` cuts a filter name that holds a `=`."""
    _, out, _ = git(folder, "config", "--list", "--includes", "--show-scope", "--name-only", "-z")
    fields = out.split("\0")
    names = {key.rpartition(".")[0] for scope, key in zip(fields[::2], fields[1::2])
             if scope in ("local", "worktree") and key.startswith("filter.")}
    off = [(f"{name}.{key}", value) for name in sorted(names)
           for key, value in (("clean", ""), ("process", ""), ("required", "false"))]
    env = {"GIT_CONFIG_COUNT": str(len(off))}
    for n, (key, value) in enumerate(off):
        env[f"GIT_CONFIG_KEY_{n}"], env[f"GIT_CONFIG_VALUE_{n}"] = key, value
    return env


def _published(folder: str, ask) -> bool:
    """Whether HEAD needs no asking: no commit yet, a tag that was checked out, or the commit
    its project pins a submodule to. A shallow clone has no remote branch that would tell."""
    head = ask("rev-parse", "-q", "--verify", "HEAD")[1].strip()
    if not head or ask("for-each-ref", "--count=1", "--points-at", head, "refs/tags")[1]:
        return True
    parent = ask("rev-parse", "--show-superproject-working-tree")[1].strip()
    return bool(parent) and git(parent, "ls-files", "-s", "--", folder)[1].startswith(f"160000 {head} ")


def nested_work(item: dict, folders: list[str]) -> list[dict]:
    """Clones inside a folder that hold work found nowhere else. (A worktree itself is
    `tree_state`'s; a scratch folder can be one, made from a clone that lives elsewhere.)"""
    top = item["path"]
    folders = sorted((f for f in folders if f != top or item["kind"] == "scratch"), key=lambda p: (p.count("/"), p))
    found = []
    for folder in folders[:MOST_CLONES]:
        quiet = _without_filters(folder)
        ask = lambda *args: git(folder, *args, env=quiet)
        code, common, _ = ask("rev-parse", "--path-format=absolute", "--git-common-dir")
        # A submodule is asked about by itself, with its own filters off.
        failed, status, _ = ask("status", "--porcelain", "--ignore-submodules=dirty")
        if code or failed:
            found.append({"path": folder, "unread": True})
            continue
        common = common.strip()
        inside = common.startswith(f"{top}/") or ("/worktrees/" in common and "/modules/" in common)
        head = [] if _published(folder, ask) else ["HEAD"]
        if inside:  # everything in it goes: the other branches and the stash too
            refs, known = [*head, "--branches"], ["--remotes"]
        else:       # a worktree of a clone that stays, with its branches
            refs, known = head, ["--branches", "--remotes", "--tags"]
        commits = int(ask("rev-list", "--count", *refs, "--not", *known)[1].strip() or 0) if refs else 0
        stashes = len(ask("rev-list", "--walk-reflogs", "refs/stash", "--")[1].splitlines()) if inside else 0
        changed = len(status.splitlines())
        if changed or commits or stashes:
            found.append({"path": folder, "changed": changed, "commits": commits, "stashes": stashes})
    if len(folders) > MOST_CLONES:
        found.append({"path": top, "unread": True, "more": len(folders) - MOST_CLONES})
    return found


def pull_requests(repo: str) -> list[dict]:
    """Pull requests of a GitHub clone through gh; an empty list when it cannot say."""
    origin = git(repo, "remote", "get-url", "origin")[1].strip()
    slug = re.search(r"github\.com[:/]([^/]+/[^/]+?)(?:\.git)?$", origin)
    if not slug:
        return []
    code, out, _ = run("gh", "pr", "list", "-R", slug[1], "--state", "all", "--limit", "500",
                       "--json", "number,state,headRefName,headRefOid,isCrossRepository,title,url", timeout=40)
    try:
        return json.loads(out) if code == 0 else []
    except ValueError:
        return []


def match_pull_request(tree: dict, state: dict, pulls: list[dict], default: str | None) -> dict | None:
    # Forks open pull requests from a branch named like our default one.
    names = {tree["branch"], state.get("upstream")} - {None, (default or "").partition("/")[2]}
    number = re.search(r"\bpr-?(\d+)", f"{tree['branch'] or ''} {tree['path'].rsplit('/', 1)[-1]}")
    rank = {"OPEN": 0, "MERGED": 1, "CLOSED": 2}
    for wanted in (lambda p: number and p["number"] == int(number[1]),
                   lambda p: p["headRefName"] in names and not p["isCrossRepository"],
                   lambda p: p["headRefOid"] == tree["head"] and not state.get("merged")):
        found = sorted(filter(wanted, pulls), key=lambda p: (rank.get(p["state"], 3), -p["number"]))
        if found:
            return {k: found[0][k] for k in ("number", "state", "title", "url")}
    return None
