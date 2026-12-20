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

Application state is stored in browser local storage on the device. Back it up regularly; clearing browser/site data can remove it. Optional exercise import and outbound demonstration searches require internet access. The OPT templates are editable programming references and ViolaApex is not affiliated with or endorsed by NASM.
