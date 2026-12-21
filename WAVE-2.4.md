# Phaser Wave 2.4 • Antigravity handoff

Start with index.html and public/js/app.js on phaser/wave-2.4. Use the live source tree. Bundled reference archives and older briefs in public/ predate this release.

Use Node 24 and npm 11. The lockfile uses legacy peer resolution because the original esbuild and Vite peer ranges conflict.

    npm ci --legacy-peer-deps
    npm run dev

For the hosted build run npm run build. Serve dist at the origin root over HTTPS. The build inserts the generated entry script into the offline cache list. Keep the existing private origin for updates so browser-local Sparks stay accessible. Coordinate deployment with the owner. GitHub pushes alone do not update the private site.

    node --test tests/*.mjs
    npm run lint
    python tests/check.py repeat
    python tests/offline.py

The browser checks require Python Playwright and Chromium (set CHROME to its executable). Run them after building. For tests/compare.py, first populate evidence/before from the separate checkpoint test artifacts. The inherited compact.test.mjs assertion expects Record 2 and receives Overdub 2 on both the base and this branch. Lint is tsc --noEmit with limited JS coverage.

Forge cards and spotlight now live in public/js/forge-view.js. PhaserApp owns selection, recording, session transitions and persistence. Keep the 1.2.0 Spark contract. Next verify real capture interruptions, overdub timing and failed saves before moving more UI code.
