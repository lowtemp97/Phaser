"""Check the built Capture deck and save optional screenshots under evidence/."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright, expect


server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory="dist"))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME"))
    page = browser.new_page(has_touch=True)
    page.route("https://**", lambda r: r.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    expect(page.locator("#sparkTitleInput")).to_have_value("Untitled Spark")
    expect(page.locator("#lyricsTextarea")).to_have_value("")
    arms = page.locator(".layer-arm-btn")
    expect(arms).to_have_count(4)
    for width, height in [(1280, 800), (800, 1280), (360, 800), (320, 640)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(350)
        if os.getenv("CAPTURE_SCREENSHOTS"):
            page.screenshot(path=Path("evidence/capture") / f"{width}.png")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert page.locator("#recordBtn").bounding_box()["y"] < height - 160
        for element in page.locator(".transport-primary-row button, .lumen-toolbar button, .top-bar button:visible").all():
            box = element.bounding_box()
            assert box and 0 <= box["x"] <= width - box["width"] + 1, (width, box)
    arms.last.tap()
    expect(page.locator("#recordBtnLabel")).to_have_text("Record 4")
    page.locator("#allTakes").tap()
    expect(arms).to_have_count(1)
    page.locator("#allTakes").tap()
    expect(arms).to_have_count(4)
    assert not errors, errors
    browser.close()
server.shutdown()
