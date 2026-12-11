#!/usr/bin/env python3
"""Packaged Custom Branding through real Settings on shipped and proposed v1 cores.

Uses disposable state, real HTTP/auth/ETags and Chromium/Firefox. External
requests are blocked; no chat is sent. Screenshots prove page/viewport behavior,
not physical phones, installed PWA launcher refresh or OS notifications.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import io
import json
import subprocess
import sys
import tempfile
from contextlib import contextmanager
from pathlib import Path

import browser_smoke as harness
from PIL import Image
from playwright.sync_api import sync_playwright

PASSWORD = "disposable-browser-test"
CORE_SKINS = (
    "default", "ares", "catppuccin", "charizard", "codex", "geist-contrast",
    "github", "graphite", "hepburn", "mono", "neon", "neon-paint",
    "neon-soft", "nous", "poseidon", "sienna", "sisyphus", "slate",
    "terracotta", "verdigris", "zeus",
)


def configure(page):
    page.wait_for_function("()=>!!window.HermesCustomBrandingExtension")
    page.wait_for_function("""() => typeof window.HermesExtensionSettings?._configureStateForExtension === 'function'
      && window.HermesExtensionSettings._configureStateForExtension('custom-branding').available""")
    page.locator('button[data-panel="settings"]').first.click()
    page.locator('#settingsMenu button[data-settings-section="extensions"]').click()
    page.locator('button[data-extensions-tab="installed"]').click()
    trigger = page.locator(
        '#extensionsInstalled [data-extension-configure-id="custom-branding"]'
    )
    trigger.click()
    page.locator(".hwx-branding-picker").wait_for()
    return trigger


def visible_bounds(page):
    assert page.locator(".hwx-branding-picker").evaluate("""e => {
      const r=e.getBoundingClientRect();
      return r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight;
    }""")


def save_contrast_samples(page):
    button = page.locator(".hwx-branding-btn--primary")
    original = page.evaluate("""() => ({
      dark: document.documentElement.classList.contains('dark'),
      skin: document.documentElement.getAttribute('data-skin')
    })""")

    def set_theme(dark, skin):
        page.evaluate("""({dark, skin}) => {
          const root = document.documentElement;
          root.classList.toggle('dark', dark);
          if (skin === null) root.removeAttribute('data-skin');
          else root.setAttribute('data-skin', skin);
          window.__hwxContrastWait = {started: performance.now(), snapshot: null, stable: 0};
        }""", {"dark": dark, "skin": skin})
        page.wait_for_function("""() => {
          const state = window.__hwxContrastWait;
          const button = document.querySelector('.hwx-branding-btn--primary');
          if (!state || !button) return false;
          const style = getComputedStyle(button);
          const snapshot = style.color + '|' + style.backgroundColor;
          const list = value => value.split(',').map(part => {
            const text = part.trim();
            return text.endsWith('ms') ? parseFloat(text) : parseFloat(text) * 1000;
          });
          const durations = list(style.transitionDuration);
          const delays = list(style.transitionDelay);
          const transitionMs = Math.max(0, ...durations.map((duration, index) =>
            duration + (delays[index % delays.length] || 0)));
          if (snapshot === state.snapshot) state.stable += 1;
          else { state.snapshot = snapshot; state.stable = 0; }
          return performance.now() - state.started >= transitionMs + 40 && state.stable >= 2;
        }""", timeout=1500, polling=50)

    def measure(skin, mode, hovered):
        return button.evaluate("""(button, state) => {
      const color = value => {
        const parts = value.match(/[\\d.]+/g).map(Number);
        return {rgb: parts.slice(0, 3), alpha: parts.length > 3 ? parts[3] : 1};
      };
      const composite = (front, back) => {
        const alpha = front.alpha + back.alpha * (1 - front.alpha);
        if (!alpha) return {rgb: [0, 0, 0], alpha: 0};
        return {rgb: front.rgb.map((v, i) => (v * front.alpha + back.rgb[i] * back.alpha * (1 - front.alpha)) / alpha), alpha};
      };
      const composeLayers = layers => layers.slice().reverse().reduce(
        (back, front) => composite(front, back), {rgb: [255, 255, 255], alpha: 1});
      const probe = composeLayers([color('rgba(255, 0, 0, .5)'), color('rgb(0, 0, 0)')]);
      if (Math.abs(probe.rgb[0] - 127.5) > .01 || probe.rgb[1] !== 0 || probe.rgb[2] !== 0) {
        throw new Error('RGBA compositing order regression: ' + JSON.stringify(probe));
      }
      const luminance = value => value.map(channel => {
        channel /= 255;
        return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
      }).reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
      const style = getComputedStyle(button);
      const layers = [];
      for (let node = button; node && node !== document; node = node.parentElement) {
        layers.push(color(getComputedStyle(node).backgroundColor));
      }
      const background = composeLayers(layers);
      const foreground = composite(color(style.color), background);
      const a = luminance(foreground.rgb), b = luminance(background.rgb);
      return {skin: state.skin, mode: state.mode, hovered: state.hovered,
        text: style.color, background: background.rgb,
        ratio: (Math.max(a, b) + .05) / (Math.min(a, b) + .05)};
    }""", {"skin": skin, "mode": mode, "hovered": hovered})

    def wait_for_button_transition():
        page.evaluate("""() => {
          const button = document.querySelector('.hwx-branding-btn--primary');
          const style = getComputedStyle(button);
          const values = text => text.split(',').map(part => {
            const value = part.trim();
            return value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000;
          });
          const durations = values(style.transitionDuration);
          const delays = values(style.transitionDelay);
          const transitionMs = Math.max(0, ...durations.map((duration, index) =>
            duration + (delays[index % delays.length] || 0)));
          window.__hwxContrastWait = {started: performance.now(), snapshot: null, stable: 0, transitionMs};
        }""")
        page.wait_for_function("""() => {
          const state = window.__hwxContrastWait;
          const button = document.querySelector('.hwx-branding-btn--primary');
          const style = getComputedStyle(button);
          const snapshot = style.color + '|' + style.backgroundColor;
          if (snapshot === state.snapshot) state.stable += 1;
          else { state.snapshot = snapshot; state.stable = 0; }
          return performance.now() - state.started >= state.transitionMs + 40 && state.stable >= 2;
        }""", timeout=1500, polling=50)

    samples = []
    try:
        for skin in CORE_SKINS:
            for dark, mode in ((False, "light"), (True, "dark")):
                set_theme(dark, None if skin == "default" else skin)
                samples.append(measure(skin, mode, False))
                button.hover()
                wait_for_button_transition()
                samples.append(measure(skin, mode, True))
                page.mouse.move(0, 0)
                wait_for_button_transition()
    finally:
        set_theme(original["dark"], original["skin"])
    if len(samples) != len(CORE_SKINS) * 4:
        raise AssertionError(f"expected {len(CORE_SKINS) * 4} contrast samples, got {len(samples)}")
    return samples


def focus_ring_pixel_samples(page, engine, evidence):
    button = page.get_by_role("button", name="Save", exact=True)
    page.locator("#hwxSharedName").fill("Focus ring pixel check")
    original = page.evaluate("""() => ({
      dark: document.documentElement.classList.contains('dark'),
      skin: document.documentElement.getAttribute('data-skin')
    })""")
    skins = ("default", "terracotta", "catppuccin", "geist-contrast", "graphite", "sienna")
    samples = []

    try:
        for skin, dark in [(skin, False) for skin in skins] + [("default", True), ("geist-contrast", True)]:
            page.evaluate("""({dark, skin}) => {
              const root = document.documentElement;
              root.classList.toggle('dark', dark);
              if (skin === 'default') root.removeAttribute('data-skin');
              else root.setAttribute('data-skin', skin);
            }""", {"dark": dark, "skin": skin})
            page.keyboard.press("Tab")
            button.evaluate("element => element.focus()")
            assert button.evaluate("element => element.matches(':focus-visible')"), (
                engine, skin, dark, "Save did not enter :focus-visible"
            )
            bounds = button.bounding_box()
            assert bounds is not None
            separator = page.locator(".hwx-branding-destructive").bounding_box()
            assert separator is not None
            screenshot_path = evidence / f"{engine}-focus-{skin}-{'dark' if dark else 'light'}.png"
            screenshot = page.screenshot(path=str(screenshot_path), animations="disabled")
            pixels = Image.open(io.BytesIO(screenshot)).convert("RGB")
            mid_x = round(bounds["x"] + bounds["width"] / 2)
            mid_y = round(bounds["y"] + bounds["height"] / 2)
            coords = {
                "left": (round(bounds["x"] - 3), mid_y, round(bounds["x"] - 6), mid_y),
                "right": (round(bounds["x"] + bounds["width"] + 3), mid_y,
                          round(bounds["x"] + bounds["width"] + 6), mid_y),
                "top": (mid_x, round(bounds["y"] - 3), mid_x, round(bounds["y"] - 6)),
                "bottom": (mid_x, round(bounds["y"] + bounds["height"] + 3), mid_x,
                           round(bounds["y"] + bounds["height"] + 6)),
            }

            def luminance(rgb):
                channels = [v / 255 for v in rgb]
                linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
                          for v in channels]
                return sum(value * weight for value, weight in zip(linear, (.2126, .7152, .0722)))

            edges = {}
            for side, (rx, ry, bx, by) in coords.items():
                ring = pixels.getpixel((rx, ry))
                backdrop = pixels.getpixel((bx, by))
                a, b = luminance(ring), luminance(backdrop)
                ratio = (max(a, b) + .05) / (min(a, b) + .05)
                assert ratio >= 3, (engine, skin, dark, side, ring, backdrop, ratio)
                edges[side] = {"ring_rgb": ring, "backdrop_rgb": backdrop, "pixel_contrast": ratio}
            sep_x = round(separator["x"] + separator["width"] / 2)
            sep_y = round(separator["y"])
            separator_pixel = pixels.getpixel((sep_x, sep_y))
            separator_backdrop = pixels.getpixel((sep_x, min(pixels.height - 1, sep_y + 3)))
            samples.append({"engine": engine, "skin": skin, "mode": "dark" if dark else "light",
                            "edges": edges, "separator_rgb": separator_pixel,
                            "separator_backdrop_rgb": separator_backdrop})
            print("FOCUS RING PIXELS", json.dumps(samples[-1]), flush=True)
    finally:
        page.evaluate("""({dark, skin}) => {
          const root = document.documentElement;
          root.classList.toggle('dark', dark);
          if (skin === null) root.removeAttribute('data-skin');
          else root.setAttribute('data-skin', skin);
        }""", original)
        button.evaluate("element => element.blur()")

    return samples


def shot(page, evidence, label, width):
    page.set_viewport_size({"width": width, "height": 900 if width == 1440 else 664})
    page.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))")
    if "-before-" not in label:
        visible_bounds(page)
    page.screenshot(path=str(evidence / f"{label}-{width}.png"), animations="disabled")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--core-dir", required=True, type=Path)
    p.add_argument("--legacy-core-dir", required=True, type=Path)
    p.add_argument("--artifact", required=True, type=Path)
    p.add_argument("--before-artifact", type=Path)
    p.add_argument("--evidence-dir", required=True, type=Path)
    args = p.parse_args()
    evidence = args.evidence_dir.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    stream = io.BytesIO()
    Image.new("RGBA", (512, 512), (34, 120, 190, 255)).save(stream, "PNG")
    image = stream.getvalue()
    results = {
        "status": "failed",
        "engines": [],
        "checks": [],
        "save_contrast": [],
        "focus_ring_pixels": [],
        "cache": "Fresh contexts, service workers blocked, browser HTTP cache disabled by request routing",
        "artifact_sha256": hashlib.sha256(args.artifact.read_bytes()).hexdigest(),
        "core_sha": subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=args.core_dir, text=True
        ).strip(),
        "legacy_core_sha": subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=args.legacy_core_dir, text=True
        ).strip(),
    }
    original = harness._sanitized_environment

    @contextmanager
    def server(core, artifact, state, label, authenticated=True):
        def environment(**kwargs):
            env = original(**kwargs)
            if authenticated:
                env["HERMES_WEBUI_PASSWORD"] = PASSWORD
            env.pop("HERMES_WEBUI_EXTENSION_MANIFEST", None)
            # The real installer checks hash, extracts and tracks the generated zip.
            installer = """import hashlib,sys
from pathlib import Path
from api import extensions
payload=Path(sys.argv[1]).read_bytes()
extensions._safe_download=lambda *_args:payload
extensions.install_extension('custom-branding','https://hermes-webui.github.io/hermes-webui-extensions/artifacts/test.zip',hashlib.sha256(payload).hexdigest())
"""
            result = subprocess.run(
                [sys.executable, "-c", installer, str(artifact.resolve())],
                cwd=core,
                env=env,
                capture_output=True,
                check=False,
                text=True,
            )
            if result.returncode:
                raise RuntimeError(result.stderr)
            # Keep screenshots comparable and suppress unrelated setup prompts.
            settings = Path(env["HERMES_WEBUI_STATE_DIR"]) / "settings.json"
            value = json.loads(settings.read_text()) if settings.exists() else {}
            value.update(language="en", theme="dark")
            settings.write_text(json.dumps(value))
            return env

        (state / "extension-root").mkdir(parents=True, exist_ok=True)
        harness._sanitized_environment = environment
        proc = log = None
        try:
            proc, log, url, _ = harness._start_server(
                core_dir=core.resolve(),
                extension_root=state / "extension-root",
                manifest_relative="manifest.json",
                state_root=state,
                log_path=evidence / (label + ".log"),
                requested_port=0,
            )
            yield url
        finally:
            harness._terminate(proc, log)
            harness._sanitized_environment = original

    def context(browser, url, auth=True):
        c = browser.new_context(
            service_workers="block",
            locale="en-US",
            viewport={"width": 1440, "height": 900},
        )
        harness._install_network_guards(c)
        c.add_init_script(
            "localStorage.setItem('hermes-lang','en'); localStorage.setItem('hermes-theme','dark');"
        )
        if auth:
            assert c.request.post(
                url + "/api/auth/login", data={"password": PASSWORD}
            ).ok
        return c

    def api(c, url, patch=None):
        get = c.request.get(url + "/api/instance-branding")
        assert get.ok
        if patch is None:
            return get.json()
        r = c.request.post(
            url + "/api/instance-branding",
            headers={"If-Match": get.headers["etag"]},
            data=patch,
        )
        assert r.ok, (r.status, r.text())
        return r.json()

    try:
        with (
            tempfile.TemporaryDirectory(prefix="branding-review-") as temporary,
            sync_playwright() as pw,
        ):
            root = Path(temporary)
            for engine in ("chromium", "firefox"):
                browser = getattr(pw, engine).launch()
                results["engines"].append({"name": engine, "version": browser.version})
                try:
                    # Before/after use identical core, theme, language, image and viewports.
                    artifacts = [("after", args.artifact)]
                    if args.before_artifact and engine == "chromium":
                        artifacts.insert(0, ("before", args.before_artifact))
                    for label, artifact in artifacts:
                        with server(
                            args.legacy_core_dir,
                            artifact,
                            root / f"{engine}-{label}-legacy",
                            f"{engine}-{label}-legacy",
                        ) as url:
                            c = context(browser, url)
                            c.add_init_script(
                                "localStorage.setItem('hermes-ext-custom-branding-logo', "
                                + json.dumps(
                                    "data:image/png;base64,"
                                    + base64.b64encode(image).decode()
                                )
                                + ");"
                            )
                            page = c.new_page()
                            requests = []
                            page.on(
                                "request",
                                lambda r, events=requests: events.append(r.url),
                            )
                            page.goto(url, wait_until="domcontentloaded")
                            page.wait_for_function(
                                "()=>!!window.HermesCustomBrandingExtension"
                            )
                            if label == "after":
                                assert not any(
                                    "/api/instance-branding" in u for u in requests
                                )
                            configure(page)
                            if label == "after":
                                page.get_by_role(
                                    "button", name="Change personal logo", exact=True
                                ).wait_for()
                                assert page.locator(
                                    ".hwx-branding-preview-logo img"
                                ).is_visible()
                                assert (
                                    page.locator(
                                        ".hwx-branding-picker input[type=text]"
                                    ).count()
                                    == 0
                                )
                                assert (
                                    "Shared"
                                    not in page.locator(
                                        ".hwx-branding-picker"
                                    ).inner_text()
                                )
                                page.locator(
                                    ".hwx-branding-picker input[type=file]"
                                ).first.set_input_files(
                                    {
                                        "name": "personal.png",
                                        "mimeType": "image/png",
                                        "buffer": image,
                                    }
                                )
                                page.locator(
                                    ".hwx-branding-preview-logo img"
                                ).wait_for()
                                assert page.locator(
                                    ".hwx-branding-preview-logo img"
                                ).is_visible()
                                page.get_by_role(
                                    "button", name="Change personal logo", exact=True
                                ).wait_for()
                            for width in (1440, 390):
                                page.locator('.hwx-branding-picker').get_by_role(
                                    "button", name="Close", exact=True
                                ).click()
                                page.set_viewport_size(
                                    {
                                        "width": width,
                                        "height": 900 if width == 1440 else 664,
                                    }
                                )
                                with page.expect_response(
                                    lambda r: "/api/instance-branding" in r.url
                                ):
                                    page.locator(
                                        '[data-extension-configure-id="custom-branding"]'
                                    ).click()
                                shot(page, evidence, f"{engine}-{label}-legacy", width)
                            if label == "after":
                                trigger = page.locator(
                                    '[data-extension-configure-id="custom-branding"]'
                                )
                                page.keyboard.press("Escape")
                                assert page.locator(".hwx-branding-picker").count() == 0
                                assert page.locator("#extensionsInstalled").is_visible()
                                assert trigger.evaluate("e=>e===document.activeElement")
                                results["checks"].append(
                                    engine
                                    + ": shipped core real Configure, personal upload preview, no load probe, Escape/focus"
                                )
                            c.close()
                    # Real proposed API, manager, two HTTP mutations in one Save.
                    state_root = root / (engine + "-v1")
                    with server(
                        args.core_dir, args.artifact, state_root, engine + "-v1"
                    ) as url:
                        c = context(browser, url)
                        page = c.new_page()
                        page.goto(url, wait_until="domcontentloaded")
                        configure(page)
                        for width, height in ((1440, 900), (390, 664), (390, 480)):
                            page.set_viewport_size({"width": width, "height": height})
                            page.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))")
                            visible_bounds(page)
                            geometry = page.evaluate("""() => {
                              const trigger = document.querySelector('[data-extension-configure-id="custom-branding"]');
                              const picker = document.querySelector('.hwx-branding-picker');
                              const a = trigger.getBoundingClientRect(), p = picker.getBoundingClientRect();
                              return {triggerBottom:a.bottom, top:p.top, height:p.height, viewport:innerHeight};
                            }""")
                            if geometry["triggerBottom"] + 6 + geometry["height"] <= height - 8:
                                assert geometry["top"] >= geometry["triggerBottom"] + 5, geometry
                        page.set_viewport_size({"width": 1440, "height": 900})
                        page.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))")
                        contrasts = save_contrast_samples(page)
                        results["save_contrast"].extend(contrasts)
                        print("SAVE CONTRAST", json.dumps(contrasts), flush=True)
                        assert all(sample["ratio"] >= 4.5 for sample in contrasts), contrasts
                        ring_pixels = focus_ring_pixel_samples(page, engine, evidence)
                        results["focus_ring_pixels"].extend(ring_pixels)
                        initial_manifest = c.request.get(url + "/manifest.json").json()
                        page.locator("#hwxSharedName").fill("Team Console")
                        page.get_by_label("Remove this name").check()
                        page.locator("[data-shared-image]").set_input_files(
                            {
                                "name": "instance.png",
                                "mimeType": "image/png",
                                "buffer": image,
                            }
                        )
                        page.locator("[data-shared-enabled]").check()
                        page.once("dialog", lambda dialog: dialog.accept())
                        with page.expect_navigation(wait_until="domcontentloaded"):
                            page.get_by_role("button", name="Save", exact=True).click()
                        assert api(c, url)["effective"]["active"]
                        # A fresh context proves actual initial shared identity, not DOM-only replacement.
                        fresh = context(browser, url)
                        check = fresh.new_page()
                        check.goto(url, wait_until="domcontentloaded")
                        assert (
                            check.evaluate(
                                "window.__HERMES_INSTANCE_BRANDING__.effective.name"
                            )
                            == "Team Console"
                        )
                        assert "/branding/" in check.locator(
                            ".empty-logo img"
                        ).get_attribute("src")
                        manifest = fresh.request.get(url + "/manifest.json").json()
                        assert manifest["name"] == "Team Console"
                        assert manifest["short_name"] == "Team Console"
                        for key in ("id", "scope", "start_url"):
                            assert manifest.get(key) == initial_manifest.get(key)
                        assert [s["url"] for s in manifest["shortcuts"]] == [
                            s["url"] for s in initial_manifest["shortcuts"]
                        ]
                        for icon in manifest["icons"]:
                            assert icon["purpose"] == "any"
                        effective = check.evaluate(
                            "window.__HERMES_INSTANCE_BRANDING__.effective"
                        )
                        for key in (
                            "favicon_32",
                            "icon_192",
                            "icon_512",
                            "apple_touch_icon",
                            "favicon_ico",
                        ):
                            asset = fresh.request.get(url + "/" + effective[key])
                            assert asset.ok
                            assert asset.headers["content-type"].startswith("image/")
                            assert asset.headers["x-content-type-options"] == "nosniff"
                        check.evaluate(
                            'window.HermesCustomBrandingExtension.setLogo("data:image/png;base64,YQ=="); window.HermesCustomBrandingExtension.setFavicon("data:image/png;base64,YQ==")'
                        )
                        assert "/branding/" in check.locator(
                            ".empty-logo img"
                        ).get_attribute("src")
                        assert (
                            check.locator("link[data-hwx-branding-favicon]").count()
                            == 0
                        )
                        check.evaluate(
                            "window.HermesCustomBrandingExtension.clearLogo();window.HermesCustomBrandingExtension.clearFavicon()"
                        )
                        assert (
                            check.evaluate(
                                'localStorage.getItem("hermes-ext-custom-branding-logo")'
                            )
                            is None
                        )
                        fresh.close()
                        configure(page)
                        for width in (1440, 390):
                            shot(page, evidence, engine + "-after-manager", width)
                        assert page.locator(".hwx-branding-personal-note").is_visible()
                        assert page.locator(".hwx-branding-picker button").evaluate_all(
                            "es=>es.every(e=>e.getBoundingClientRect().height>=44)"
                        )
                        # Keep name draft across Escape, reopen via the real Configure button.
                        page.locator("#hwxSharedName").fill("Unsaved draft")
                        page.keyboard.press("Escape")
                        page.locator(
                            '[data-extension-configure-id="custom-branding"]'
                        ).click()
                        assert (
                            page.locator("#hwxSharedName").input_value()
                            == "Unsaved draft"
                        )
                        # An actual other-client write changes the server ETag while this draft is open.
                        api(c, url, {"instance_name": "Other owner"})
                        page.get_by_role("button", name="Save", exact=True).click()
                        page.locator(".hwx-branding-save-status").filter(
                            has_text="Changed elsewhere"
                        ).wait_for()
                        for width, height in ((1440, 900), (390, 664), (390, 480)):
                            page.set_viewport_size({"width": width, "height": height})
                            status = page.locator(".hwx-branding-save-status")
                            recovery = page.get_by_role(
                                "button", name="Refresh shared settings", exact=True
                            )
                            assert status.evaluate("(e)=>e.parentElement.matches('.hwx-branding-section--shared')")
                            order = page.evaluate("""() => {
                              const section = document.querySelector('.hwx-branding-section--shared');
                              const save = section.querySelector('.hwx-branding-btn--primary');
                              const status = section.querySelector('.hwx-branding-save-status');
                              const recovery = [...section.querySelectorAll('button')].find(e=>e.textContent==='Refresh shared settings');
                              const rect = e => { const r=e.getBoundingClientRect(); return {top:r.top,bottom:r.bottom}; };
                              return {saveBeforeStatus:!!(save.compareDocumentPosition(status)&Node.DOCUMENT_POSITION_FOLLOWING),
                                statusBeforeRecovery:!!(status.compareDocumentPosition(recovery)&Node.DOCUMENT_POSITION_FOLLOWING),
                                saveDisabled:save.disabled,recoveryDisabled:recovery.disabled,
                                save:rect(save),status:rect(status),recovery:rect(recovery),
                                picker:rect(document.querySelector('.hwx-branding-picker'))};
                            }""")
                            assert order["saveBeforeStatus"] and order["statusBeforeRecovery"], order
                            assert order["saveDisabled"] and not order["recoveryDisabled"], order
                            save = page.locator('.hwx-branding-btn--primary')
                            for state_name in ("rest", "hover"):
                                if state_name == "hover":
                                    save.hover()
                                else:
                                    page.mouse.move(0, 0)
                                opacity = save.evaluate("e=>getComputedStyle(e).opacity")
                                assert opacity == "1", (engine, state_name, opacity)
                            recovery.scroll_into_view_if_needed()
                            recovery.focus()
                            page.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))")
                            visible_bounds(page)
                            boxes = page.evaluate("""() => {
                              const s=document.querySelector('.hwx-branding-section--shared');
                              const picker=document.querySelector('.hwx-branding-picker').getBoundingClientRect();
                              const rect=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom};};
                              const status=rect(s.querySelector('.hwx-branding-save-status'));
                              const recovery=rect([...s.querySelectorAll('button')].find(e=>e.textContent==='Refresh shared settings'));
                              return {save:rect(s.querySelector('.hwx-branding-btn--primary')),
                                status,recovery,
                                statusVisible:status.top>=picker.top&&status.bottom<=picker.bottom,
                                recoveryVisible:recovery.top>=picker.top&&recovery.bottom<=picker.bottom};
                            }""")
                            assert boxes["save"]["top"] < boxes["status"]["top"] < boxes["recovery"]["top"], boxes
                            assert boxes["statusVisible"] and boxes["recoveryVisible"], boxes
                            page.get_by_role("dialog", name="Custom Branding").get_by_role(
                                "button", name="Close", exact=True
                            ).focus()
                            page.keyboard.press("Tab")
                            assert recovery.evaluate("e=>e===document.activeElement")
                        page.set_viewport_size({"width": 1440, "height": 900})
                        page.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))")
                        assert (
                            page.locator("#hwxSharedName").input_value()
                            == "Unsaved draft"
                        )
                        for width in (1440, 390):
                            shot(page, evidence, engine + "-after-conflict", width)
                        page.get_by_role(
                            "button", name="Refresh shared settings", exact=True
                        ).click()
                        page.wait_for_function(
                            '()=>!document.querySelector("#hwxSharedName").disabled'
                        )
                        assert (
                            page.locator("#hwxSharedName").input_value()
                            == "Unsaved draft"
                        )
                        assert api(c, url)["config"]["instance_name"] == "Other owner"
                        page.locator("#hwxSharedName").fill("Team Console")
                        with page.expect_navigation(wait_until="domcontentloaded"):
                            page.get_by_role("button", name="Save", exact=True).click()
                        # Real provider toggle and native fallback remain covered.
                        assert c.request.post(
                            url + "/api/extensions/toggle",
                            data={"id": "custom-branding", "enabled": False},
                        ).ok
                        assert not api(c, url)["effective"]["active"]
                        assert c.request.post(
                            url + "/api/extensions/toggle",
                            data={"id": "custom-branding", "enabled": True},
                        ).ok
                        assert api(c, url)["effective"]["active"]
                        results["checks"].append(
                            engine
                            + ": real image/name/enable Save, fresh shared shell/manifest, real 412 draft/refresh, bounds/touch, provider toggle"
                        )
                        c.close()
                    # Same real persisted shared state, authentication disabled: no manager authority.
                    with server(
                        args.core_dir,
                        args.artifact,
                        state_root,
                        engine + "-non-manager",
                        authenticated=False,
                    ) as url:
                        c = context(browser, url, False)
                        page = c.new_page()
                        page.goto(url, wait_until="domcontentloaded")
                        configure(page)
                        assert api(c, url)["can_manage"] is False
                        assert page.locator("#hwxSharedName").count() == 0
                        assert (
                            "sign in as owner"
                            in page.locator(".hwx-branding-picker").inner_text()
                        )
                        assert (
                            page.locator(
                                ".app-titlebar-icon[role=button],.empty-logo[role=button]"
                            ).count()
                            == 0
                        )
                        for width in (1440, 390):
                            shot(page, evidence, engine + "-after-non-manager", width)
                        results["checks"].append(
                            engine
                            + ": real non-manager shared projection without form/brand triggers"
                        )
                        c.close()
                    with server(
                        args.core_dir, args.artifact, state_root, engine + "-reset"
                    ) as url:
                        c = context(browser, url)
                        page = c.new_page()
                        page.goto(url, wait_until="domcontentloaded")
                        configure(page)
                        page.locator("[data-shared-enabled]").uncheck()
                        with page.expect_navigation(wait_until="domcontentloaded"):
                            page.get_by_role("button", name="Save", exact=True).click()
                        assert not api(c, url)["effective"]["active"]
                        configure(page)
                        page.once("dialog", lambda dialog: dialog.accept())
                        with page.expect_navigation(wait_until="domcontentloaded"):
                            page.get_by_role(
                                "button", name="Reset shared branding…", exact=True
                            ).click()
                        assert not api(c, url)["effective"]["name"]
                        results["checks"].append(
                            engine
                            + ": manifest identity/asset MIME/personal priority, disable/reset"
                        )
                        c.close()
                finally:
                    browser.close()
            results["status"] = "passed"
    finally:
        harness._sanitized_environment = original
        (evidence / "result.json").write_text(json.dumps(results, indent=2) + "\n")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
