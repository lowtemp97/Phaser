"""Run after npm run build with Python Playwright and CHROME set to Chromium."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory="dist"))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME"), args=[
        "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    page = browser.new_page(viewport={"width":360, "height":800}, has_touch=True)
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("https://**", lambda route: route.abort())
    page.add_init_script("window.confirm = () => false")
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    record = page.locator("#recordBtn")
    label = page.locator("#recordBtnLabel")
    layers = page.locator(".layer-arm-btn")
    def finish(ms, next_label):
        expect(label).to_contain_text("Stop")
        page.wait_for_timeout(ms)
        page.locator("#stopAllBtn").tap()
        expect(label).to_have_text(next_label)
        expect(page.locator("#autoSaveStatus")).to_contain_text("Saved")

    record.tap()
    finish(900, "Overdub 2")
    record.tap()
    finish(1050, "Overdub 3")
    layers.first.tap()
    expect(label).to_have_text("Replace 1")
    timings = page.locator(".layer-sub-line")
    previous = timings.all_text_contents()[:2]
    record.tap()
    page.locator("#keepTake").tap()
    expect(label).to_have_text("Replace 1")
    assert timings.all_text_contents()[:2] == previous
    for duration in [2000, 1200]:
        record.tap()
        page.locator("#startReplacement").tap()
        finish(duration, "Overdub 3")
        now = timings.all_text_contents()[:2]
        assert now[0] != previous[0] and now[1] == previous[1], (previous, now)
        print(previous, "->", now)
        previous = now
        layers.first.tap()
    assert not errors, errors
