"""Check the production shell after an offline restart in a fresh browser profile."""

import os, shutil, http.server, functools, threading
from playwright.sync_api import sync_playwright, expect

server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0),
    functools.partial(http.server.SimpleHTTPRequestHandler, directory="dist"),
)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.getenv("CHROME") or shutil.which("chromium")
    )
    a = b.new_page()
    a.route("https://**", lambda r: r.abort())
    errors = []
    a.on("pageerror", lambda e: errors.append(str(e)))
    a.on("console", lambda msg: print(msg.text) if msg.type == "error" else None)
    a.goto(f"http://127.0.0.1:{server.server_port}/")
    a.evaluate("async()=>{await navigator.serviceWorker.ready}")
    a.reload()
    a.wait_for_function("()=>navigator.serviceWorker.controller!==null")
    a.locator("#sparkTitleInput").fill("Offline check")
    a.locator("#lyricsTextarea").fill("G C D")
    a.locator("#captureQuickSaveBtn").click()
    expect(a.locator("#autoSaveStatus")).to_have_text("Saved locally")
    a.context.set_offline(True)
    a.reload()
    a.locator("[data-workspace=forge]").first.click(timeout=4000)
    assert a.locator(".sketch-card").count() == 36 and not errors, errors
    print("Offline Forge loaded")
    a.locator("[data-workspace=sparks]").first.click()
    a.locator(".take-row").filter(has_text="Offline check").get_by_text("Reopen").click()
    expect(a.locator("#lyricsTextarea")).to_have_value("G C D")
    assert a.evaluate("""async () => {
      await document.fonts.ready;
      return [...document.fonts].filter(face => face.status === 'loaded').length === 3;
    }""")
    assert not errors, errors
    print("Saved Spark and local fonts available offline")
