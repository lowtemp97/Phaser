import os, tempfile, shutil, pathlib

web = tempfile.TemporaryDirectory()
shutil.copytree("dist", web.name, dirs_exist_ok=True)
shutil.copytree("tests", web.name + "/tests")
import http.server, threading, functools

server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 8091),
    functools.partial(http.server.SimpleHTTPRequestHandler, directory=web.name),
)
threading.Thread(target=server.serve_forever, daemon=True).start()
from playwright.sync_api import sync_playwright
import json, sys

d = pathlib.Path("evidence") / sys.argv[1]
d.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.getenv("CHROME") or shutil.which("chromium"),
        args=["--no-sandbox"],
    )
    a = b.new_page()
    errors = []
    a.on("pageerror", lambda e: (errors.append(str(e)), print("error", e, flush=True)))
    a.route("https://**", lambda r: r.abort())
    for t in ["release", "pads", "heavy"]:
        a.goto("http://127.0.0.1:8091/tests/forge-" + t + ".html")
        a.wait_for_function(
            "()=>/PASS|FAIL/.test(document.body.innerText)", timeout=120000
        )
        s = a.locator("pre").inner_text()
        (d / (t + ".txt")).write_text(s)
        assert s.startswith("PASS"), s[:250]
        print(
            s.splitlines()[0],
            max(x["peak"] for x in json.loads(s.split("\n", 1)[1])["results"]),
        )
    rows = a.evaluate("async()=> (await import('/tests/stress.js')).stress()")
    (d / "stress.json").write_text(json.dumps(rows, indent=2))
    a.route(
        "**/js/app.js",
        lambda r: r.fulfill(
            content_type="application/javascript",
            body=pathlib.Path("dist/js/app.js")
            .read_text()
            .replace("new PhaserApp();", "window.app=new PhaserApp();"),
        ),
    )
    a.goto("http://127.0.0.1:8091/")
    a.wait_for_timeout(500)
    print(a.locator(".sketch-card").count())
    a.evaluate("""async()=>{
 const s=app.spark;
 s.title='Fixture';
 s.audio.sampleRate=48000;
 s.playedMidiNotes=[{midi:64,velocity:90,startMs:100,durationMs:300}];
 for(let i=0;i<2;i++){
 const pcm=Float32Array.from({length:48000-i*12000},(_,j)=>.25*Math.sin(j*(i+1)*Math.PI/120));
 Object.assign(s.layers[i],{name:i?'Melody':'Rhythm',pcmFloat32:pcm,gain:i?.7:.8,sampleRate:48000,bitDepth:24,durationMs:pcm.length/48});
 }
 await app.store.saveSpark(app._buildSerializableSparkRecord());
 (await app._prepareSpark(s.id))();
 }""")
    with a.expect_download(timeout=3000) as event:
        a.evaluate("app._exportDawZip()")
    event.value.save_as(d / "fixture.zip")
    for w, h in [(360, 800), (800, 1280), (1280, 800)]:
        a.set_viewport_size(dict(width=w, height=h))
        for view in ["capture", "play", "forge"]:
            a.evaluate(
                "v=>document.querySelector('[data-workspace='+v+']').click()", view
            )
            a.wait_for_timeout(350)
            a.screenshot(path=d / f"{view}-{w}.png", animations="disabled")
    a.evaluate("""()=>{let calls=0;const old=app._selectForgeSketch.bind(app);app._selectForgeSketch=s=>{calls++;old(s)};
 for(let i=0;i<5;i++)app._renderForgeSketches();
 document.querySelectorAll('.sketch-card')[1].click();
 if(calls!==1||document.querySelectorAll('.sketch-card')[1].getAttribute('aria-selected')!=='true')throw Error('selection')}""")
    assert not errors, errors
    import zipfile, wave, io, math

    with zipfile.ZipFile(d / "fixture.zip") as z:
        manifest = json.loads(z.read("session.phaser.json"))
        assert "Rhythm" in str(manifest) and "Melody" in str(manifest)
        assert bytes([0x90, 64, 90]) in z.read("midi/fixture_keyboard.mid")
        for name in z.namelist():
            if name.endswith(".mid"):
                assert z.read(name).startswith(b"MThd")
            if name.endswith(".wav"):
                with wave.open(io.BytesIO(z.read(name))) as wav:
                    assert wav.getframerate() == 48000 and wav.getsampwidth() == 3
                    n = 2 if "layer_2" in name else 1
                    assert wav.getnframes() == (36000 if n == 2 else 48000)
                    raw = wav.readframes(wav.getnframes())
                    if "layer" in name:
                        err = max(
                            abs(
                                int.from_bytes(raw[i : i + 3], "little", signed=True)
                                / 8388608
                                - 0.25 * math.sin(i // 3 * n * math.pi / 120)
                            )
                            for i in range(0, len(raw), 3)
                        )
                        print(name, err)
                        assert err < 5e-7
