#!/usr/bin/env python3
"""End-to-end test of the sidecar on a throwaway Hermes home: real git repositories, real
hard links, a real process sitting in a folder, the real HTTP server with its token.

    python3 scripts/test-storage-manager.py

Runs in its own repository (sidecar/) and in the gallery (extensions/storage-manager/sidecar/).
"""
from __future__ import annotations

import io
import json
import os
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
import unittest.mock
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SIDECAR = next(p for p in (ROOT / "extensions" / "storage-manager" / "sidecar", ROOT / "sidecar") if p.is_dir())
TOKEN = "test-token-0123456789abcdef"
MAKER, OTHER, BUSY, CHILD = "aaaaaaaaaaaa", "bbbbbbbbbbbb", "cccccccccccc", "20260101_000000_abcdef"
OLD = time.time() - 3 * 24 * 3600


def sh(*args: str, cwd: Path | None = None) -> str:
    return subprocess.run(args, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


def age(path: Path, when: float = OLD) -> None:
    for folder, _, files in os.walk(path):
        for name in files:
            os.utime(os.path.join(folder, name), (when, when), follow_symlinks=False)
        os.utime(folder, (when, when))
    os.utime(path, (when, when), follow_symlinks=False)


class Home:
    def __init__(self, root: Path) -> None:
        self.root, self.home = root, root / "home" / ".hermes"
        self.scratch = self.home / "cache" / "scratch"
        self.webui = self.home / "webui"
        self.code = root / "home" / "code"
        for folder in (self.scratch, self.home / "cache" / "pruned", self.webui / "sessions",
                       self.webui / "sidecar-auth", self.code):
            folder.mkdir(parents=True)
        os.environ.update(HOME=str(root / "home"), GIT_CONFIG_NOSYSTEM="1", GIT_AUTHOR_NAME="t",
                          GIT_AUTHOR_EMAIL="t@t", GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@t")
        self._database()
        self._repository()
        self._scratch()

    def _database(self) -> None:
        self.db = sqlite3.connect(self.home / "state.db")
        self.db.executescript("""
            create table sessions (id text primary key, title text, source text, parent_session_id text,
                archived integer default 0, last_activity_at real, started_at real, cwd text);
            create table messages (id integer primary key, session_id text, timestamp real, content text, tool_calls text);
            create virtual table messages_fts using fts5(content, tool_calls);
            create table session_turn_leases (conversation_id text, expires_at real);""")
        code = str(self.code)  # a workspace that only holds the clone
        self.db.executemany("insert into sessions values (?,?,?,?,?,?,?,?)", [
            (MAKER, "Maker", "webui", None, 0, OLD, OLD, code), (OTHER, "Other", "webui", None, 0, OLD, OLD, code),
            (BUSY, "Busy", "webui", None, 0, OLD, OLD, code), (CHILD, "Child", "subagent", MAKER, 0, OLD, OLD, code)])
        self.db.execute("insert into session_turn_leases values (?, ?)", (BUSY, time.time() + 3600))
        self.db.commit()

    def says(self, session: str, command: str = "", output: str = "", at: float | None = None) -> None:
        calls = json.dumps([{"function": {"name": "terminal", "arguments": json.dumps({"command": command})}}]) if command else None
        row = self.db.execute("insert into messages (session_id, timestamp, content, tool_calls) values (?,?,?,?)",
                              (session, at or time.time(), output, calls))
        self.db.execute("insert into messages_fts (rowid, content, tool_calls) values (?,?,?)", (row.lastrowid, output, calls))
        self.db.commit()

    def tree(self, name: str, *extra: str, by: str = MAKER) -> Path:
        path = self.code / name
        self.says(by, f"git worktree add ../{name}")
        sh("git", "worktree", "add", *(extra or ("-b", name)), str(path), cwd=self.code / "proj")
        return path

    def _repository(self) -> None:
        origin, proj = self.root / "origin.git", self.code / "proj"
        sh("git", "init", "-q", "--bare", "-b", "main", str(origin))
        sh("git", "clone", "-q", str(origin), str(proj))
        (proj / "a.txt").write_text("a\n")
        (proj / ".gitignore").write_text("bin/\n.env\n")
        sh("git", "add", ".", cwd=proj)
        sh("git", "commit", "-qm", "one", cwd=proj)
        sh("git", "push", "-q", "origin", "HEAD:main", cwd=proj)
        sh("git", "remote", "set-head", "origin", "main", cwd=proj)

        merged = self.tree("proj-merged")
        (merged / "bin").mkdir()
        (merged / "bin" / "big").write_bytes(os.urandom(3 << 20))
        (self.tree("proj-dirty") / "a.txt").write_text("changed\n")
        local = self.tree("proj-local", by=CHILD)
        (local / "b.txt").write_text("b\n")
        sh("git", "add", ".", cwd=local)
        sh("git", "commit", "-qm", "local", cwd=local)
        sh("git", "worktree", "lock", "--reason", "kept for the demo", str(self.tree("proj-locked")), cwd=proj)
        (self.tree("proj-secret") / ".env").write_text("KEY=1")
        lost = self.tree("proj-lost", "--detach")
        (lost / "c.txt").write_text("c\n")
        sh("git", "add", ".", cwd=lost)
        sh("git", "commit", "-qm", "lost", cwd=lost)
        self.tree("proj-used")
        self.tree("proj-fresh")
        self.tree("proj-running", by=BUSY)
        outer = self.tree("proj-outer")
        inner = outer / ".worktrees" / "hermes-inner"
        sh("git", "worktree", "add", "-b", "hermes/inner", str(inner), cwd=self.code / "proj")
        sh("git", "worktree", "lock", "--reason", f"hermes pid={os.getpid()}", str(inner), cwd=self.code / "proj")
        (self.webui / "sessions" / "_index.json").write_text(json.dumps(
            [{"session_id": OTHER, "title": "Its sidebar title", "worktree_path": str(inner)}]))
        for tree in self.code.iterdir():
            if tree.name not in ("proj", "proj-fresh"):
                age(tree)

    def _scratch(self) -> None:
        one, two = self.scratch / "home-one", self.scratch / "home-two"
        self.says(MAKER, "mkdir -p ~/.hermes/cache/scratch/home-one")
        one.mkdir()
        self.says(OTHER, "cp -al home-one $TMPDIR/home-two")
        two.mkdir()
        (one / "shared").write_bytes(os.urandom(2 << 20))
        os.link(one / "shared", two / "shared")
        (one / "pinned").write_bytes(os.urandom(4 << 20))
        os.link(one / "pinned", self.root / "elsewhere")
        (two / "alone").write_bytes(os.urandom(1 << 20))

        self.says(MAKER, 'work=$(mktemp -d "$TMPDIR/maze-XXXXXX")')
        (self.scratch / "maze-aB3dE9").mkdir()
        tree_home = self.scratch / "home-of-proj-gone"
        self.says(OTHER, "suite.sh ../proj-gone")
        tree_home.mkdir()

        locked = self.scratch / "readonly"
        (locked / "deep").mkdir(parents=True)
        (locked / "deep" / "file").write_text("x")
        self.kept = self.root / "kept-by-link"
        self.kept.mkdir()
        (self.kept / "precious").write_text("x")
        (self.scratch / "a-link").symlink_to(self.kept)

        clone = self.scratch / "a-clone"
        sh("git", "clone", "-q", str(self.root / "origin.git"), str(clone))
        (clone / "note").write_text("unsaved")
        # Its current branch is pushed and clean: the work is on another one and in the stash.
        aside = self.scratch / "b-clone"
        sh("git", "clone", "-q", str(self.root / "origin.git"), str(aside))
        sh("git", "switch", "-qc", "side", cwd=aside)
        (aside / "side.txt").write_text("side\n")
        sh("git", "add", ".", cwd=aside)
        sh("git", "commit", "-qm", "side", cwd=aside)
        sh("git", "switch", "-q", "main", cwd=aside)
        (aside / "a.txt").write_text("stashed\n")
        sh("git", "stash", "-q", cwd=aside)
        # Downloaded repositories whose config names a program, which `git status` would run.
        self.ran = self.root / "ran"
        for name, key in (("trap-monitor", "core.fsmonitor"), ("trap-filter", "filter.a=b.clean")):
            trap = self.scratch / name
            sh("git", "clone", "-q", str(self.root / "origin.git"), str(trap))
            sh("git", "config", key, f"touch {self.ran}; cat", cwd=trap)
            (trap / ".git" / "info" / "attributes").write_text("* filter=a=b\n")
        # Downloads without a remote branch: a tag, and the pinned commit of a submodule.
        sh("git", "tag", "v1", cwd=self.code / "proj")
        sh("git", "push", "-q", "origin", "v1", cwd=self.code / "proj")
        sh("git", "clone", "-q", "--depth", "1", "-b", "v1", f"file://{self.root / 'origin.git'}", str(self.scratch / "at-tag"))
        parent = self.scratch / "with-module"
        sh("git", "clone", "-q", str(self.root / "origin.git"), str(parent))
        sh("git", "-c", "protocol.file.allow=always", "submodule", "add", "-q", str(self.root / "origin.git"), "module", cwd=parent)
        module = parent / "module"
        (module / "m.txt").write_text("m\n")
        sh("git", "checkout", "-q", "--detach", cwd=module)
        sh("git", "add", ".", cwd=module)
        sh("git", "commit", "-qm", "pinned", cwd=module)
        sh("git", "add", ".", cwd=parent)
        sh("git", "commit", "-qm", "pin", cwd=parent)
        many = self.scratch / "many"
        for n in range(42):
            sh("git", "clone", "-q", str(self.root / "origin.git"), str(many / f"{n:02}"))
        nameless = self.scratch / "tmp.AbCdEfGhIj"
        sh("git", "clone", "-q", str(self.root / "origin.git"), str(nameless))
        (nameless / "note").write_text("unsaved")
        for name in ("wsroBy", "tmpge0beom5", "hermes_kernel_ab12cd34", "claude-directsdk-90242jen"):
            (self.scratch / name).mkdir()
        (self.scratch / "hermes-snap-1d59cedf72fc.sh").write_text("alive")
        for entry in self.scratch.iterdir():
            age(entry)
        os.chmod(locked / "deep", 0o500)
        (self.scratch / "tmpabcdefgh").mkdir()  # fresh: somebody may be using it

        for n, sid in enumerate((MAKER, MAKER, "dddddddddddd")):
            (self.home / "cache" / "pruned" / f"{sid}_20261214T020616Z_terminal_{n}.json").write_text("{}")


class Sidecar(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.root = Path(tempfile.mkdtemp(prefix="storage-test-")).resolve()
        cls.fake = Home(cls.root)
        cls.dir = cls.root / "sidecar"
        shutil.copytree(SIDECAR, cls.dir, ignore=shutil.ignore_patterns("__pycache__"))
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            cls.port = probe.getsockname()[1]
        (cls.dir / "sidecar.json").write_text(json.dumps({"id": "storage-manager", "port": cls.port, "proxy_auth": "token-v1"}))
        spaced = cls.fake.scratch / "two words"
        spaced.mkdir()
        cls.used = [subprocess.Popen(["sleep", "600"], cwd=folder) for folder in (cls.fake.code / "proj-used", spaced)]
        env = {**os.environ, "STORAGE_MANAGER_TREE_FOLDER": "home-of-(?P<tree>.+)", "HERMES_HOME": str(cls.fake.home), "HERMES_WEBUI_STATE_DIR": str(cls.fake.webui)}
        cls.server = subprocess.Popen([sys.executable, "-S", "sidecar.py"], cwd=cls.dir, env=env)
        for _ in range(100):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{cls.port}/health", timeout=1)
                break
            except OSError:
                time.sleep(0.05)

    @classmethod
    def tearDownClass(cls) -> None:
        for process in (cls.server, *cls.used):
            process.kill()
            process.wait()
        cls.fake.db.close()
        subprocess.run(["chmod", "-R", "u+rwX", str(cls.root)])
        shutil.rmtree(cls.root)

    def call(self, method: str, path: str, body=None, token: str | None = TOKEN) -> tuple[int, dict]:
        request = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", method=method,
                                         data=json.dumps(body).encode() if body is not None else None)
        if token:
            request.add_header("X-Hermes-Sidecar-Token", token)
        try:
            with urllib.request.urlopen(request, timeout=10) as answer:
                return answer.status, json.load(answer)
        except urllib.error.HTTPError as error:
            return error.code, json.load(error)

    def settle(self) -> dict:
        for _ in range(600):
            state = self.call("GET", "/api/state")[1]
            if not state["scan"]["running"] and not state["job"]["running"]:
                return state
            time.sleep(0.05)
        self.fail("still running")

    def scan(self) -> dict:
        self.assertEqual(self.call("POST", "/api/scan")[0], 202)
        state = self.settle()
        self.assertIsNone(state["scan"]["error"])
        self.items = {i["name"]: i for i in state["result"]["items"]}
        self.at = state["result"]["at"]
        return state["result"]

    def remove(self, *names: str, accept=()) -> dict:
        asked = [{"id": self.items[n]["id"], "accept": list(accept)} for n in names]
        status, answer = self.call("POST", "/api/remove", {"at": self.at, "items": asked})
        self.assertEqual(status, 202, answer)
        return {s["name"]: s for s in self.settle()["job"]["steps"]}

    # Named so that they run in this order: each removal changes the ground for the next.
    def test_1_token(self) -> None:
        token = self.fake.webui / "sidecar-auth" / "storage-manager.token"
        self.assertEqual(self.call("GET", "/api/state")[0], 503)
        token.write_text(TOKEN)
        self.assertEqual(self.call("GET", "/api/state", token=None)[0], 401)
        self.assertEqual(self.call("POST", "/api/remove", {"items": []}, token="wrong")[0], 401)
        self.assertEqual(self.call("GET", "/api/state")[0], 200)

    def test_2_scan(self) -> None:
        result = self.scan()
        verdicts = {n: i["verdict"] for n, i in self.items.items()}
        self.assertEqual(verdicts["proj-merged"], "removable")
        self.assertEqual(verdicts["proj-local"], "kept")
        self.assertEqual(self.items["proj-local"]["git"]["local"], 1)
        self.assertEqual(self.items["proj-dirty"]["reasons"]["changed"], {"count": 1, "files": ["a.txt"]})
        self.assertEqual(self.items["proj-lost"]["reasons"], {"orphans": 1})
        self.assertIn("process", self.items["proj-used"]["reasons"])
        self.assertIn("process", self.items["two words"]["reasons"])
        self.assertIn("recent", self.items["proj-fresh"]["reasons"])
        self.assertIn("running", self.items["proj-running"]["reasons"])
        self.assertEqual(self.items["proj-outer"]["reasons"], {"contains": ["hermes-inner"]})
        self.assertNotIn("locked", self.items["hermes-inner"]["reasons"], "the WebUI's own pid is no sign of work")
        self.assertNotIn("proj", self.items, "the clone itself is never offered")
        self.assertEqual(self.items["proj-locked"]["reasons"], {"locked": "kept for the demo"}, "somebody's own lock")
        self.assertEqual(self.items["proj-secret"]["git"]["ignored_files"], [".env"])
        self.assertEqual(self.items["proj-merged"]["git"]["ignored"], 0, "an ignored folder is build output")
        self.assertIn("work", self.items["a-clone"]["reasons"])
        aside = self.items["b-clone"]["work"][0]
        self.assertEqual((aside["changed"], aside["commits"], aside["stashes"]), (0, 1, 1))
        self.assertNotIn("work", self.items["at-tag"])
        self.assertEqual([w["path"].rpartition("/")[2] for w in self.items["with-module"]["work"]], ["with-module"], "the module is as pinned")
        self.assertNotIn("work", self.items["trap-filter"])
        self.assertFalse(self.fake.ran.exists(), "a scan runs nothing a scanned repository asks for")
        self.assertEqual(self.items["many"]["work"][-1]["more"], 2, "what was not looked at is said")
        self.assertEqual(self.items["home-of-proj-gone"]["finished"], "tree-gone")
        self.assertFalse([n for n in self.items if n.startswith(("hermes_", "hermes-snap", "claude-"))])
        self.assertEqual(self.items["Unnamed temporary folders"]["entries"], 2)
        self.assertIn("work", self.items["tmp.AbCdEfGhIj"]["reasons"], "a small nameless folder can hold work")

        owner = lambda name: (self.items[name]["owner"] or {}).get("session")
        self.assertEqual(owner("proj-merged"), MAKER)
        self.assertEqual(owner("proj-local"), MAKER, "a subagent's folder belongs to the conversation that sent it")
        self.assertEqual(owner("proj-running"), BUSY)
        self.assertEqual(owner("hermes-inner"), OTHER)
        self.assertEqual(owner("home-two"), OTHER)
        self.assertEqual(owner("maze-aB3dE9"), MAKER)
        self.assertEqual(owner("home-of-proj-gone"), OTHER)
        self.assertEqual(result["sessions"][OTHER]["title"], "Its sidebar title")
        self.assertTrue(result["sessions"]["dddddddddddd"]["gone"])

        one, two = self.items["home-one"], self.items["home-two"]
        self.assertEqual([(g["items"], g["bytes"] >> 20) for g in result["groups"]], [([one["id"], two["id"]], 2)])
        self.assertEqual((one["own"] >> 20, one["total"] >> 20), (0, 6), "a name elsewhere keeps the bytes")
        self.assertEqual((two["own"] >> 20, two["total"] >> 20), (1, 3))

    def test_3_refusals(self) -> None:
        self.scan()
        code = self.fake.code
        steps = self.remove("proj-used", "proj-dirty", "proj-lost", "proj-outer", "proj-running", "proj-locked", "a-clone", "b-clone")
        self.assertEqual({s["state"] for s in steps.values()}, {"kept"}, steps)
        self.assertIn("in use by sleep", steps["proj-used"]["why"])
        for name in ("proj-used", "proj-dirty", "proj-lost", "proj-outer", "proj-running", "proj-locked"):
            self.assertTrue((code / name).is_dir(), name)
        # Accepting a reason that blocks does not lift it.
        self.assertEqual(self.remove("proj-used", accept=["process"])["proj-used"]["state"], "kept")
        # The files the user agreed to lose are no longer the ones that are there.
        (code / "proj-dirty" / "new.txt").write_text("written after the scan")
        age(code / "proj-dirty")
        self.assertIn("changed since the scan", self.remove("proj-dirty", accept=["changed"])["proj-dirty"]["why"])
        clone = self.fake.scratch / "a-clone"
        (clone / "more").write_text("written after the scan")
        age(clone)
        self.assertIn("a clone inside changed", self.remove("a-clone", accept=["work"])["a-clone"]["why"])
        (clone / "more").unlink()
        age(clone)
        # Clean at the scan, modified since.
        (code / "proj-merged" / "a.txt").write_text("late")
        self.assertIn("since the scan, it has uncommitted files", self.remove("proj-merged")["proj-merged"]["why"])
        sh("git", "checkout", "a.txt", cwd=code / "proj-merged")
        age(code / "proj-merged")
        # Same name, another folder.
        shutil.rmtree(self.fake.scratch / "maze-aB3dE9")
        (self.fake.scratch / "keep-inode").mkdir()
        (self.fake.scratch / "maze-aB3dE9").mkdir()
        self.assertIn("another folder", self.remove("maze-aB3dE9")["maze-aB3dE9"]["why"])
        self.assertEqual(self.call("POST", "/api/remove", {"at": self.at, "items": [{"id": "scratch:../../state.db"}]})[0], 409)
        self.assertEqual(self.call("POST", "/api/remove", {"at": self.at, "items": []})[0], 400)
        stale = {"at": self.at - 1, "items": [{"id": self.items["proj-local"]["id"]}]}
        self.assertIn("older scan", self.call("POST", "/api/remove", stale)[1]["error"])
        self.assertFalse((self.fake.webui / "storage-manager" / "removed.jsonl").exists(), "nothing went, nothing is recorded")

    def test_4_removals(self) -> None:
        self.scan()
        scratch, code, proj = self.fake.scratch, self.fake.code, self.fake.code / "proj"
        head = self.items["proj-local"]["head"]
        pinned = scratch / "readonly" / "deep" / "pinned"
        os.chmod(pinned.parent, 0o700)
        os.link(self.fake.kept / "precious", pinned)
        os.chmod(pinned, 0o400)
        age(scratch / "readonly")
        os.chmod(pinned.parent, 0o500)
        self.scan()
        steps = self.remove("proj-merged", "proj-local", "readonly", "a-link", "Unnamed temporary folders")
        self.assertEqual({s["state"] for s in steps.values()}, {"removed"}, steps)
        self.assertEqual(sh("git", "rev-parse", "proj-local", cwd=proj), head, "the branch outlives its worktree")
        self.assertNotIn("proj-merged ", sh("git", "worktree", "list", cwd=proj))
        self.assertTrue((self.fake.kept / "precious").exists(), "a link goes, its target stays")
        self.assertEqual((self.fake.kept / "precious").stat().st_mode & 0o777, 0o400, "the mode of a hard-linked file is shared")
        self.assertFalse((scratch / "wsroBy").exists())
        self.assertTrue((scratch / "tmpabcdefgh").exists(), "a fresh temporary folder stays")
        self.assertTrue((scratch / "tmp.AbCdEfGhIj" / "note").exists(), "it does not go with the nameless ones")
        self.assertTrue((scratch / "hermes-snap-1d59cedf72fc.sh").exists())
        self.assertTrue((scratch / "hermes_kernel_ab12cd34").exists())

        steps = self.remove("proj-dirty", accept=["changed"])
        self.assertEqual(steps["proj-dirty"]["state"], "removed", steps)
        # The outer worktree goes once the inner one has, in one request.
        steps = self.remove("proj-outer", "hermes-inner")
        self.assertEqual({s["state"] for s in steps.values()}, {"removed"}, steps)
        self.assertIn("hermes/inner", sh("git", "branch", cwd=proj), "every branch stays")

        # The shared bytes become the last holder's, and come back with it.
        self.remove("home-one")
        result = self.settle()["result"]
        two = next(i for i in result["items"] if i["name"] == "home-two")
        self.assertEqual((two["own"] >> 20, result["groups"]), (3, []))
        self.remove("home-two")
        self.assertEqual(self.settle()["job"]["freed"] >> 20, 3)

        archive = next(i for i in result["items"] if i["id"] == f"archive:{MAKER}")
        self.items["mine"] = archive
        lease = ("insert into session_turn_leases values (?, ?)", (MAKER, time.time() + 3600))
        self.fake.db.execute(*lease)
        self.fake.db.commit()
        self.assertIn("its session is working", self.remove("mine")[archive["name"]]["why"])
        self.fake.db.execute("delete from session_turn_leases where conversation_id = ?", (MAKER,))
        self.fake.db.commit()
        late = self.fake.home / "cache" / "pruned" / f"{MAKER}_20261214T030000Z_terminal_9.json"
        late.write_text("archived after the scan")
        os.utime(late, (time.time() + 5,) * 2)
        self.assertEqual(self.remove("mine")[archive["name"]]["state"], "removed")
        self.assertEqual(sorted(p.name[:12] for p in late.parent.iterdir()), [MAKER, "dddddddddddd"])
        self.assertTrue(late.exists())
        late.unlink()

        lines = [json.loads(l) for l in (self.fake.webui / "storage-manager" / "removed.jsonl").read_text().splitlines()]
        self.assertEqual(next(l for l in lines if l["path"].endswith("proj-local"))["head"], head)
        self.assertEqual((self.fake.webui / "storage-manager" / "removed.jsonl").stat().st_mode & 0o777, 0o600)
        # What a rescan finds is what the page was already showing.
        before = {i["id"] for i in self.settle()["result"]["items"]}
        self.assertEqual({i["id"] for i in self.scan()["items"]}, before)

    def test_5_unreadable_database(self) -> None:
        """Taken for an empty one, it would make every session look deleted."""
        before = self.settle()["result"]["at"]
        database = self.fake.home / "state.db"
        database.rename(database.with_suffix(".aside"))
        database.write_bytes(b"not a database" * 100)
        self.assertEqual(self.call("POST", "/api/scan")[0], 202)
        state = self.settle()
        self.assertIn("not a database", state["scan"]["error"])
        self.assertEqual(state["result"]["at"], before, "the last good scan stays")


class Failures(unittest.TestCase):
    """What the server does when the machine does not follow, without starting it."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.root = Path(tempfile.mkdtemp(prefix="storage-test-"))
        with unittest.mock.patch.dict(os.environ, HERMES_HOME=str(cls.root), HERMES_WEBUI_STATE_DIR=str(cls.root)):
            sys.path.insert(0, str(SIDECAR))
            sys.dont_write_bytecode = True
            import routes_impl
            import store
        cls.routes, cls.store = routes_impl, store

    @classmethod
    def tearDownClass(cls) -> None:
        shutil.rmtree(cls.root)

    def test_answer_fits_the_proxy(self) -> None:
        items = [{"id": f"scratch:{n}", "own": n, "total": n, "users": [f"s{n}"], "path": os.urandom(400).hex()} for n in range(3000)]
        result = {"items": items, "at": 1, "sessions": {f"s{n}": {} for n in range(3000)},
                  "groups": [{"items": ["scratch:2998", "scratch:2999"], "bytes": 5}, {"items": ["scratch:0", "scratch:2999"], "bytes": 7}]}
        encode = lambda state: (200, {}, json.dumps(state).encode())
        body = self.routes._within_budget({"result": result}, encode)[2]
        sent = json.loads(body)["result"]
        self.assertLess(len(body), 512 * 1024)
        self.assertGreater(len(body), 300 * 1024, "no more is dropped than needed")
        self.assertEqual(sent["items"][0]["id"], "scratch:2999", "the largest stay")
        self.assertEqual(sent["left_out"]["items"] + len(sent["items"]), 3000)
        self.assertEqual(sent["groups"], [{"items": ["scratch:2998", "scratch:2999"], "bytes": 5}])
        self.assertEqual(len(sent["sessions"]), len(sent["items"]))
        self.assertNotIn("left_out", json.loads(self.routes._within_budget({"result": {**result, "items": items[:5]}}, encode)[2])["result"])

    def test_no_thread_left(self) -> None:
        with unittest.mock.patch.object(self.store.threading.Thread, "start", side_effect=RuntimeError("can't start new thread")):
            self.store.start_scan()
            self.assertEqual((self.store.SCAN["running"], self.store.SCAN["error"]), (False, "can't start new thread"))
            self.store.RESULT = {"at": 1, "items": [{"id": "a", "name": "a"}]}
            self.assertEqual(self.store.start_removal([{"id": "a", "accept": []}], 1), "can't start new thread")
            self.assertFalse(self.store.JOB["running"])

    def test_full_disk(self) -> None:
        """The state of the machine on which one most needs this page."""
        scanned = {"at": 2, "items": [], "groups": [], "sessions": {}}
        child = unittest.mock.Mock(stdout=io.StringIO(json.dumps(scanned)), stderr=io.StringIO(), returncode=0)
        child.wait.return_value = child.poll.return_value = 0
        self.store.SCAN["running"] = True
        with unittest.mock.patch.object(self.store.subprocess, "Popen", return_value=child), \
                unittest.mock.patch.object(Path, "write_text", side_effect=OSError(28, "No space left on device")):
            self.store._scan()
        self.assertEqual((self.store.SCAN["running"], self.store.SCAN["error"], self.store.RESULT["at"]), (False, None, 2))

    def test_stalled_scan(self) -> None:
        script = self.root / "scan.py"
        script.write_text("import sys, time\nprint('3 9 /mnt/dead', file=sys.stderr, flush=True)\ntime.sleep(60)\n")
        with unittest.mock.patch.object(self.store, "__file__", str(self.root / "store.py")), \
                unittest.mock.patch.object(self.store, "STALLED", 0.5):
            self.store._scan()
        self.assertFalse(self.store.SCAN["running"])
        self.assertIn("/mnt/dead", self.store.SCAN["error"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
