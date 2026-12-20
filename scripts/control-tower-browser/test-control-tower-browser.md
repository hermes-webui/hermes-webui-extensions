# Control Tower browser regression (opt-in)

Run from a fresh gallery checkout with the patch applied. Use a clean local Hermes WebUI Core export at the selected revision, Python 3.12 with the gallery’s already-provisioned `tests/compatibility/requirements.txt` environment, Node on `PATH`, and an already-provisioned Playwright Chromium (or set `TOWER_CHROMIUM` to an existing Chrome executable). Run from a disposable working directory using a blank `HOME` and sanitized environment. The command does not fetch, install, or activate an extension on an existing host.

```sh
python -B "$GALLERY/scripts/control-tower-browser/test-control-tower-browser.py" \
  --core "$CORE" --core-pin c9ee242ccbd9c9cec467e7f243a940f636f4dff3
```

`--core-pin` labels the caller’s verified export; it does not authenticate an archive. The test serves the gallery entry’s assets in a temporary loopback Core instance with stub Agent state. The pre-import fence rejects process launch and non-loopback sockets; browser routes block off-origin requests and intercept synthetic prompt responses without accepting them. No provider or tools are used. `--entry` can point to an alternate disposable entry for red/green comparison. Append test method names for a focused run. On a host with long temporary paths, set a short `TMPDIR` pointing to scratch storage.

The older gallery workflow revision `b1c2bea92ee8369797d051a0e0789968bd351343` runs only the read-only render and telemetry subset. Native keyboard and composition assertions apply only to `c9ee242ccbd9c9cec467e7f243a940f636f4dff3`; the older revision has pre-existing Core prompt key handling differences. Synthetic composition and narrow viewport coverage are not device IME or touch tests. This runner is not enrolled in the gallery workflow and does not change its Core pin.
