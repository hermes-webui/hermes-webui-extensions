# Storage

Agent sessions leave folders behind: git worktrees, clones and test data in the scratch
directory, archived tool output, browser workspaces. This extension adds a page to Hermes
WebUI that lists them under the session that made them, says what removing each one frees,
and removes the ones you pick.

It is for people who run Hermes on their own Linux machine and let it work in git
repositories.

![The Storage page: folders grouped by session, each with its branch, its verdict and what removing it frees](screenshots/desktop-dark.png)

The screenshots show a made-up project.

## The page

A rail button opens it. Each session is a heading (click it to open the session) with its
folders under it:

| Kind | Where |
|---|---|
| Worktree | every linked worktree of the clones the sessions worked in, wherever it sits |
| Scratch | entries of `~/.hermes/cache/scratch` |
| Tool output | `cache/pruned`: outputs archived when a session's history was compacted |
| Browser | `cache/browser-use/workspace/<session>` |

The clone itself is never listed. Click a folder for its path, dates, pull request,
uncommitted files, processes, and the other sessions that used it.

![A worktree opened: path, dates, session, size, pull request, uncommitted and ignored files](screenshots/desktop-light.png)

**Sizes are what comes back.** Folders often share packages by hard links, so ten folders of
10 GB can free far less than 100. A file with another name elsewhere is not counted, and
files shared inside a selection are counted once the selection holds all of them.

**Which session.** Hermes does not record who made a folder, so the scan looks in
`state.db` for the command that named it right before it appeared. Subagents count as the
session that sent them. When only a later mention or a `mktemp` template tells, the page
says *probably*; when nothing does, the folder is under *No session found*.

On a phone, the filters become a menu above the list:

<img src="screenshots/phone.png" width="300" alt="The Storage page on a phone">

### Verdicts

- **Safe to remove**: a clean worktree whose pull request is merged or closed, or whose
  commits are in the default branch; a scratch folder nobody wrote to for a day (Hermes
  prunes those by itself in time); the cache of a deleted or archived session.
- **Needs a look**: uncommitted files, commits on no branch, a clone inside the folder with
  uncommitted files, unpushed commits on any branch or a stash, something written less than
  an hour ago, a session at work right now, a symbolic link from another folder, a skill
  script that names the worktree.
- **In use**: a process works in it, something is mounted in it, it is locked (by a running
  Hermes, or by you with `git worktree lock`), or it holds another worktree. These cannot be
  selected.
- Everything else has nothing to lose, but nothing says it is finished.

### Removing

The confirmation names what would be lost:

<img src="screenshots/confirm.png" width="460" alt="Confirmation listing the folders, the branches that stay, the uncommitted files and commits that would be lost, and an ignored .env file">

The sidecar then checks each folder again, and keeps it, with the reason on its line, if
anything changed since the scan. A worktree goes through `git worktree remove` and its
branch always stays. Everything git ignores goes with it: the confirmation names ignored
files such as a local `.env`, but not what ignored folders (`node_modules`, `bin`) hold.

Each removal is written to `~/.hermes/webui/storage-manager/removed.jsonl`, with the commit
for a worktree: `git worktree add <path> <branch>` brings one back. Other folders do not
come back.

## Install

1. In **Settings → Extensions → Gallery**, install **Storage**. The files go to
   `~/.hermes/webui/extensions/storage-manager/`.
2. Start the sidecar, as the user who runs Hermes WebUI:

   ```bash
   mkdir -p ~/.config/systemd/user
   cp ~/.hermes/webui/extensions/storage-manager/sidecar/hermes-storage-manager.service ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now hermes-storage-manager
   ```

   Without systemd: `cd ~/.hermes/webui/extensions/storage-manager/sidecar && /usr/bin/python3 -S sidecar.py`
3. In **Settings → Extensions → Diagnostics → Loopback sidecars**, click **Approve proxy
   consent** on the Storage row. The WebUI must have a password: it refuses to reach a
   token-v1 sidecar without one.
4. Reload the page. The WebUI needs no restart.

After an update from the gallery: `systemctl --user restart hermes-storage-manager`.

## Disable, uninstall

Turning the extension off in Settings → Extensions hides the page. The sidecar then idles.

To take everything out, uninstall it there, then:

```bash
systemctl --user disable --now hermes-storage-manager
rm ~/.config/systemd/user/hermes-storage-manager.service
systemctl --user daemon-reload
rm -r ~/.hermes/webui/storage-manager    # the last scan and the list of what was removed
```

## Sidecar

- Listens on `127.0.0.1:17811` only, on the canonical scaffold with `proxy_auth: token-v1`:
  every route but `/health` needs the token the WebUI adds through its proxy.
- Needs Python 3.10 or later (standard library only), `git`, and the usual `stat` and `rm`.
  Uses `gh` for the state of pull requests and `podman` for files a rootless container left,
  when they are there.
- Works only when asked: opening the page with a scan older than ten minutes, the *Scan
  again* button, a removal. A scan is a separate process at low priority. One of 295 folders
  and 1.5 million files took 18 to 29 seconds. It is given up after 15 minutes without
  progress, on a dead network mount for instance.
- Keeps its answers under the 512 KiB of the proxy. With thousands of folders the smallest
  are left out, and the page says how many.

| Route | |
|---|---|
| `GET /api/state` | last scan, free disk space, running work |
| `GET /api/progress` | the same without the scan |
| `POST /api/scan` | starts a scan |
| `POST /api/remove` | `{"at": <scan time>, "items": [{"id", "accept": [reasons]}]}` |

It removes only what the last scan listed, and refuses a list made from an older one.

**What it reads:**

- `~/.hermes/state.db` (read-only) and the WebUI session index: titles, dates, folders, and
  the commands and messages of the sessions, searched for folder names
- the list of repositories in `~/.hermes/worktree_repos.json`, the clones the sessions worked
  in, and the folders beside them
- the Hermes cache folders listed above
- the scripts under `~/.hermes/skills`, searched for worktree names
- of every process you own, `/proc/<pid>/{cwd,exe,fd,cmdline,environ,maps,comm}`, searched
  for folder paths. Only the name and the pid leave the sidecar.

**What it writes:** `scan.json` and `removed.jsonl` in `~/.hermes/webui/storage-manager/`.
Python may also keep its bytecode in the `__pycache__` of the installed sidecar.

**Settings**, through `systemctl --user edit hermes-storage-manager`:

```ini
[Service]
# The page shows everything and removes nothing.
Environment=STORAGE_MANAGER_READONLY=1
# Scratch folders named after a worktree are judged along with it: finished when it is.
Environment="STORAGE_MANAGER_TREE_FOLDER=home-of-(?P<tree>.+)"
```

## Trust and permissions

The page script runs with your WebUI session, like every extension. It only calls its own
sidecar, through the same-origin proxy, and stores nothing in the browser.

Anyone who can log into the WebUI sees the names and paths of these folders, the titles of
the sessions and the names of the processes at work in them, and can remove the folders.
They can already ask the agent to.

The token keeps out other users of the machine and sandboxed processes that only have the
network. It does not stop a program that runs as you, which could read the token, or delete
the files itself.

Network: `gh pr list`, once per GitHub repository and scan, with your `gh` login. Nothing
else. Without `gh`, a branch counts as finished only when its commits are in the default
branch.

The scratch directory holds things agents downloaded, and a git repository can name programs
in its own configuration for `git status` to run. The sidecar turns those off (`fsmonitor`,
hooks, clean filters defined in the repository, lazy fetches). Filters from your own git
configuration, such as LFS, still run.

## WebUI surfaces used

- A manifest bundle and the token-v1 sidecar proxy.
- Its own DOM: a button in `.rail` and one in `.sidebar-nav` (`data-panel="x-storage-manager"`),
  a `.panel-view` in the sidebar, and `#mainStorageManager` in `main.main`, shown by the class
  `showing-x-storage-manager`.
- Opening the page first runs Core's `switchPanel('chat')`, so that the panel you come from
  stops its own work.
- It wraps `switchPanel`, `newSession`, `loadSession` and `syncAppTitlebar`, so that leaving
  the page puts the core views back.
- While the page is open, Enter outside of a control does nothing. Core would read it as
  *Allow once* for an approval waiting in the chat, which this page covers.
- Used when they exist: `showConfirmDialog`, `showToast`, `closeMobileSidebar`,
  `toggleSidebar`, `expandSidebar`, `switchSettingsSection`, `renderSessionListFromCache`.

A change of the rail, of `switchPanel` or of the main view classes may need one here.

## Limits

- Linux only (`/proc`, `stat -c %W`). The WebUI and the sidecar must share the machine: a
  WebUI in a bridge-networked container cannot reach it.
- Only one Hermes home, the one in `HERMES_HOME` (`~/.hermes` by default). Profiles have
  their own and are not scanned.
- Needs a Hermes whose `state.db` has `sessions.last_activity_at` and `session_turn_leases`.
- Processes of other users are not seen: a container run by root that mounts a folder does
  not mark it as in use.
- "Merged" compares with the last fetched `origin`; the pull request state is live.
- A bare repository in the scratch directory is not looked into. Of the clones inside one
  folder, the first 40 are, and the page says how many were not.

## Compatibility and verification

Checked in Chromium against Hermes WebUI `exp-v0.52.806` (`1ce6d01`), at 1280×820 and
390 px wide, light and dark: opening and leaving the page, the session link, a removal with
one folder changed after the scan, Enter with an approval card showing. Text has at least
4.5:1 contrast on the 21 skins of Core, light and dark. On touch screens every control is
44 px, except the links inside text. The sidecar runs on Ubuntu 24.04; its tests pass with
Python 3.10 to 3.14.

```bash
python3 scripts/test-storage-manager.py          # the sidecar
node --test scripts/test-storage-manager-ui.mjs  # the page, in jsdom
```

The first is end to end on a throwaway home: real repositories, hard links, a process sitting
in a folder, repositories set up to run a program, the HTTP server and its token.
