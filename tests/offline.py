"""Check the production shell after an offline restart in a fresh browser profile."""

import os, shutil, http.server, functools, threading
from playwright.sync_api import sync_playwright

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
    a.context.set_offline(True)
    a.reload()
    a.locator("[data-workspace=forge]").first.click(timeout=4000)
    assert a.locator(".sketch-card").count() == 36 and not errors, errors
    print("Offline Forge loaded")
