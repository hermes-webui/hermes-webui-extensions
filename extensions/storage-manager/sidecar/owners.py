"""Which session made a folder.

Nothing on disk records it: most worktrees come from a `git worktree add` typed by an
agent, scratch folders from a `mkdir`. The history does. Every tool call is in state.db
with its time, so the maker is the session whose command named the folder right before
the folder appeared.
"""
from __future__ import annotations

import json
import re
import sqlite3
import subprocess
import time
from pathlib import Path

import places

BEFORE = 2 * 3600        # a script can run this long before it writes the folder
SLACK = 5                # clock granularity between the message and the mkdir
AFTER = 3600             # first mention of a folder nobody named before it existed; later ones
                         # are often a cleanup listing what it found
AFTER_TREE = 24 * 3600   # a worktree is named in full by whoever works in it
TOO_COMMON = 25          # a bare name used by more sessions than this identifies nothing


def births(paths: list[str]) -> dict[str, float]:
    """Creation times. os.stat has none on Linux before Python 3.15; stat(1) does."""
    found: dict[str, float] = {}
    for start in range(0, len(paths), 200):
        batch = paths[start:start + 200]
        out = subprocess.run(["stat", "-c", "%W %n", "--", *batch], capture_output=True, text=True).stdout
        for line in out.splitlines():
            when, _, path = line.partition(" ")
            if when.isdigit() and when != "0":
                found[path] = float(when)
    return found


def _read_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


class Owners:
    def __init__(self) -> None:
        self.db = None
        if places.STATE_DB.is_file():
            self.db = sqlite3.connect(f"file:{places.STATE_DB}?mode=ro", uri=True, timeout=10)
        self.rows: dict[str, dict] = {}
        for row in self._all("select id, title, source, parent_session_id, archived,"
                             " coalesce(last_activity_at, started_at), cwd from sessions"):
            self.rows[row[0]] = {"title": row[1], "source": row[2], "parent": row[3],
                                 "archived": bool(row[4]), "last": row[5] or 0, "cwd": row[6]}
        # The WebUI keeps its own title for a session: the one shown in its sidebar.
        self.trees: dict[str, str] = {}
        self.workspaces: set[str] = {r["cwd"] for r in self.rows.values() if r["cwd"]}
        for entry in _read_json(places.WEBUI / "sessions" / "_index.json") or []:
            sid = entry.get("session_id")
            if not sid:
                continue
            row = self.rows.setdefault(sid, {"title": None, "source": "webui", "parent": None,
                                             "archived": False, "last": 0, "cwd": None})
            row["title"] = entry.get("title") or row["title"]
            row["archived"] = row["archived"] or bool(entry.get("archived"))
            row["last"] = max(row["last"], entry.get("last_message_at") or 0)
            if entry.get("worktree_path"):
                self.trees[entry["worktree_path"]] = sid
            if entry.get("workspace"):
                self.workspaces.add(entry["workspace"])

    def _all(self, sql: str, *args) -> list[tuple]:
        # An unreadable database must stop the scan: taken for an empty one, it would turn
        # every session into a deleted one and its folders into rubbish.
        return self.db.execute(sql, args).fetchall() if self.db else []

    # -- sessions -----------------------------------------------------------
    def root(self, sid: str) -> str:
        """The conversation the user opened, for a subagent or a continued session."""
        seen = set()
        while sid not in seen and (self.rows.get(sid) or {}).get("parent"):
            seen.add(sid)
            sid = self.rows[sid]["parent"]
        return sid

    def running(self) -> set[str]:
        leases = self._all("select conversation_id from session_turn_leases where expires_at > ?", time.time())
        return {self.root(sid) for (sid,) in leases}

    def public(self, sid: str, running: set[str]) -> dict:
        row = self.rows.get(sid)
        if row is None:
            return {"title": None, "gone": self.db is not None, "archived": False, "running": False, "last": 0}
        return {"title": row["title"] or "Untitled", "gone": False, "archived": row["archived"],
                "running": sid in running, "last": row["last"]}

    # -- who named it -------------------------------------------------------
    def _hits(self, column: str, phrases: list[str], pattern: re.Pattern) -> list[tuple[str, float]]:
        match = "{%s} : (%s)" % (column, " OR ".join('"%s"' % p for p in phrases))
        rows = self._all(
            f"select m.session_id, m.timestamp, m.{column} from messages_fts f"
            " join messages m on m.id = f.rowid where messages_fts match ? order by m.timestamp", match)
        return [(sid, when) for sid, when, text in rows if text and pattern.search(text)]

    @staticmethod
    def _words(name: str) -> str:
        return " ".join(re.findall(r"[^\W_]+", name))

    @staticmethod
    def _exact(name: str) -> re.Pattern:
        return re.compile(r"(?<![\w.-])" + re.escape(name) + r"(?![\w-]|\.\w)")

    def named(self, name: str, column: str = "tool_calls") -> list[tuple[str, float]]:
        words = self._words(name)
        if not words:
            return []
        hits = self._hits(column, [words], self._exact(name))
        if len({sid for sid, _ in hits}) <= TOO_COMMON:
            return hits
        # "probe" or "fast" is said everywhere: only count it as a scratch path.
        path = re.compile(r"(?:scratch|TMPDIR|SCRATCH_DIR|TMP|TEMP)\W{1,4}" + re.escape(name) + r"(?![\w-]|\.\w)")
        return self._hits(column, [f"{root} {words}" for root in ("scratch", "TMPDIR", "DIR", "TMP", "TEMP")], path)

    @staticmethod
    def _before(hits, born: float, reach: float = BEFORE):
        near = [h for h in hits if born - reach <= h[1] <= born + SLACK]
        return near[-1] if near else None

    @staticmethod
    def _after(hits, born: float, reach: float):
        return next((h for h in hits if born < h[1] <= born + reach), None)

    def find(self, path: str, born: float, tree: bool = False) -> tuple[dict | None, list[str]]:
        """(maker, every conversation whose commands named it, latest first)."""
        name = path.rsplit("/", 1)[-1]
        hits = self.named(name)
        latest: dict[str, float] = {}
        for sid, when in hits:
            latest[self.root(sid)] = when
        users = sorted(latest, key=latest.get, reverse=True)

        def maker(hit, how):
            return {"session": self.root(hit[0]), "how": how, "sub": self.root(hit[0]) != hit[0]}

        if path in self.trees:
            return maker((self.trees[path],), "metadata"), users
        if not born:
            return (maker(hits[0], "first") if hits else None), users
        if hit := self._before(hits, born):
            return maker(hit, "command"), users
        if named := places.TREE_FOLDER and places.TREE_FOLDER.fullmatch(name):
            if hit := self._before(self.named(named["tree"]), born, 24 * 3600):
                return maker(hit, "tree"), users
        if hit := self._after(hits, born, AFTER_TREE if tree else AFTER):
            return maker(hit, "first"), users
        # mktemp templates: the command says `maze-XXXXXX`, the folder is `maze-eqTVY5`.
        stem = re.fullmatch(r"(.{2,}[-.])[A-Za-z0-9]{4,10}", name)
        if stem:
            pattern = re.compile(r"(?<![\w.-])" + re.escape(stem[1]) + r"(?:X{3,}|[\"'`{$\\])")
            makers = [h for h in self._hits("tool_calls", [self._words(stem[1])], pattern) if h[1] <= born + SLACK]
            # A script that holds the template is written once and run for days: far from
            # its writing, only a template no other session uses still tells.
            if makers and (born - makers[-1][1] < 120 or len({self.root(h[0]) for h in makers}) == 1):
                return maker(makers[-1], "template"), users
        if hit := self._after(self.named(name, "content"), born, AFTER):
            return maker(hit, "output"), users
        return None, users
