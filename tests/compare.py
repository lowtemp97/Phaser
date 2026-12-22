"""Compare a new run against the original unmodified browser suites and export."""

from pathlib import Path
import json
import sys
from zipfile import ZipFile

before = Path("evidence/before")
after = Path("evidence") / sys.argv[1]
for mode in ["release", "pads", "heavy"]:

    def read(folder):
        text = (folder / (mode + ".txt")).read_text()
        assert text.startswith("PASS")
        return json.loads(text.split("\n", 1)[1])["results"]

    a, b = read(before), read(after)
    assert [r["name"] for r in a] == [r["name"] for r in b]
    print(mode)
    for key in ["peak", "atRelease", "jump"]:
        delta = max(abs(x[key] - y[key]) for x, y in zip(a, b))
        print(key, max(r[key] for r in a), max(r[key] for r in b), "max change", delta)
with ZipFile(before / "fixture.zip") as a, ZipFile(after / "fixture.zip") as b:
    assert a.namelist() == b.namelist()
    for name in a.namelist():
        if name.endswith((".wav", ".mid")):
            assert a.read(name) == b.read(name), name
            print(name, "identical")
for image in before.glob("*.png"):
    print(
        image.name,
        "identical"
        if image.read_bytes() == (after / image.name).read_bytes()
        else "review",
    )
