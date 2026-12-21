# ViolaApex 0.3.0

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

Run `node tests/smoke.cjs` and `node tests/coaching.cjs` with Node 22+ for logic checks using simulated browser storage, import, print and cache interfaces. No Node installation is needed to use the app. For releases, also verify installation, offline reload, workout recovery, print layout and backup round-trip on the target device. Change the cache version in sw.js when changing cached assets.

## Trainer workspace

The dashboard shows a selectable week, classes, scheduled workouts, client counts, check-ins and reviews. Use the Progress button for personal logs and calculators. Client workouts appear in the corresponding profile. Program weeks start on the program start date and cover seven days each.

1. Under Clients, create a profile using a name or alias. Assign an independent copy of a personal template or build a new plan for the client. Editing one copy leaves the original and other clients’ copies intact.
2. In Plans, select a week to see its sessions. Duplicate a week with optional load or set changes, or preview a draft split. The drafts use fixed templates and require coaching review. Changing a phase leaves existing sets in place.
3. In Workout Builder, use the arrows on mobile or drag the numbered handle on desktop. Individual sets support warm-ups, working sets and back-offs. Shared letters in A1/A2 or B1/B2 advance in exercise order by round. Use Substitute to retain your prescription when swapping exercises. Undo and redo apply within the open workout.
4. Use the Library region map, pattern and plane filters and editable movement notes. Suggested metadata is partial. The app does not verify external demonstration videos.
5. Record screening completion, observations and measurements under a profile. Review progress and export a print report. The intake tracker does not administer the official PAR-Q+ or determine medical eligibility.

## Live classes

Select + Class, choose a date and time, then optionally use Tue + Thu. The six starter stations are editable. Select a workout to populate stations from its exercises. Check attendance each time. In rotation mode the large display follows the first slot, with other starting stations listed below. With rotation off the group works together. Round recovery replaces the final station break. The total excludes the five-second countdown.

Use TV display before mirroring and stop mirroring before exiting. It shows slot numbers and station titles, so keep names out of titles. Audio and wake lock depend on device support. Keep the app foregrounded. If the browser suspends timers, the app catches up from absolute deadlines. Save results as a draft to return to the timer, or save and end the session. Previous results are editable under All classes.

## Client exchange and data handling

The coach and [client portal](./client.html) use separate IndexedDB databases on the same origin. This is a local workflow with no sign-in, identity verification or automatic synchronization. Separation is for convenience, not access control. Use a private device, one editing tab, and a trusted origin. Other scripts hosted on the same origin may access browser storage. Do not use shared devices for sensitive information.

From a profile, open Client portal & feedback, export one plan, review the file and send it privately to the intended client. The export includes session names, exercises, targets and links. It omits contact information, photos, assessments and private notes. On their own device, clients open client.html, import the file, log workouts and export results. Results include the client's session notes. Verify the sender before importing into that profile. Session IDs prevent duplicate logging. Export results before changing the assigned program.

Full backups and client files are unencrypted. Use client aliases where possible, obtain permission before storing photos and keep backups private. Photos increase storage usage. Deleting a profile removes its linked data on this device, leaving independent templates, exports and older backups unchanged. Existing 0.1.0 databases and backups open with empty coaching collections. Export a backup before upgrading. Close older tabs and reopen online to activate the new service worker.
