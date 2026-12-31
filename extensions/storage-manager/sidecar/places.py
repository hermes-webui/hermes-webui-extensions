"""Where things live, and which scratch names belong to Hermes itself."""
from __future__ import annotations

import os
import re
import sys
from pathlib import Path


def _env_dir(name: str, default: Path) -> Path:
    raw = os.getenv(name)
    return (Path(raw).expanduser() if raw else default).resolve()


HERMES_HOME = _env_dir("HERMES_HOME", Path.home() / ".hermes")
WEBUI = _env_dir("HERMES_WEBUI_STATE_DIR", HERMES_HOME / "webui")
CACHE = HERMES_HOME / "cache"
SCRATCH = CACHE / "scratch"
PRUNED = CACHE / "pruned"
BROWSER = CACHE / "browser-use" / "workspace"
SKILLS = HERMES_HOME / "skills"
STATE_DB = HERMES_HOME / "state.db"
DATA = WEBUI / "storage-manager"
SCAN_FILE = DATA / "scan.json"
JOURNAL = DATA / "removed.jsonl"
READONLY = os.getenv("STORAGE_MANAGER_READONLY") == "1"

RECENT = 3600            # written less than an hour ago: someone may still be at it
SCRATCH_IDLE = 24 * 3600  # Hermes prunes a scratch entry by itself after this long
SMALL = 1 << 20

# Runtime files of a live Hermes (RPC sockets, kernels, shell snapshots) and of .NET
# processes. Hermes cleans them up itself; they are never listed nor touched.
RUNTIME = re.compile(
    r"\.(?!org\.chromium\.).*|hermes_(?:kernel|rpc)_.*|hermes-(?:snap|dm)-.*|claude-directsdk-.*"
    r"|clr-debug-pipe-.*|dotnet-diagnostic-.*"
)
# Names made by mkdtemp/mktemp, a build or a browser: nothing in them says who made them.
ANONYMOUS = re.compile(
    r"tmp[a-z0-9_]{8}|tmp\.[A-Za-z0-9]{10}|(?:MSBuildTemp)?[A-Za-z0-9]{6}|\.?org\.chromium\.Chromium\..+"
)


def _tree_folder() -> re.Pattern | None:
    """Scratch folders that belong to a worktree, for whoever names them after it: the
    isolated HOME of its test runs, say. A regex on the whole name, `tree` being the worktree."""
    raw = os.getenv("STORAGE_MANAGER_TREE_FOLDER")
    try:
        pattern = re.compile(raw) if raw else None
    except re.error as error:
        print(f"STORAGE_MANAGER_TREE_FOLDER is ignored: {error}", file=sys.stderr)
        return None
    if pattern and "tree" not in pattern.groupindex:
        print("STORAGE_MANAGER_TREE_FOLDER is ignored: it has no (?P<tree>...)", file=sys.stderr)
        return None
    return pattern


TREE_FOLDER = _tree_folder()
# `<session>_<UTC stamp>_<tool>_…`: tool output archived when a history was compacted.
ARCHIVE = re.compile(r"(?P<sid>.+?)_\d{8}T\d{6}Z_.+")
SESSION_ID = re.compile(r"[0-9a-f]{12}|\d{8}_\d{6}_[0-9a-f]{6}")
