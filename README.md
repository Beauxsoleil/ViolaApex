# ViolaApex 0.1.0

A zero-build, local-first workout programming Progressive Web App. It runs as a static site and can be published directly with GitHub Pages.

## Run locally

Serve the repository over HTTP (service workers and installation require HTTPS or localhost), or enable GitHub Pages for the repository root. Opening `index.html` directly as a `file://` URL will not enable offline caching.

## Features

- Dashboard, programs, weekly OPT-oriented phase selection, and workout builder
- Starter exercise database, search, muscle filter, favorites, custom movements, and optional community exercise import
- Live set logging, rest countdown, workout history, volume totals, and calculators
- Printable program/workout layouts and JSON backup/restore
- PWA manifest and service-worker caching for offline use after first successful load

Application state is stored in IndexedDB on the device. Back it up regularly; clearing browser/site data can remove it. Optional exercise import and outbound demonstration searches require internet access. The OPT templates are editable programming references and ViolaApex is not affiliated with or endorsed by NASM.

## Publish and install

In repository Settings → Pages choose Deploy from a branch, main, / (root). Save and wait for the published link. Open it in Safari, use Share → Add to Home Screen and launch once online. Install before entering your training data, as browser and installed app storage may differ. Close and reopen offline to verify the cache.

Start with Create Program. Expand Periodization to set each week, then create a workout, select a week and add exercises. Matching letters such as A1 and A2 mark supersets. Set rest to zero where you want to move directly to the next exercise. Phase changes preserve existing prescriptions. Use Export Program PDF to open the system print dialog.

Use Settings → Export Full Backup regularly. JSON backups include live sessions and trainer information. Keep them private. Restoring replaces the current database. There is no automatic cloud sync.

## Checks

Run `node tests/smoke.cjs` with Node 22+ for logic checks using simulated browser storage, import, print and cache interfaces. No Node installation is needed to use the app. For releases, also verify installation, offline reload, workout recovery, print layout and backup round-trip on the target device. Change the cache version in sw.js when changing cached assets.
