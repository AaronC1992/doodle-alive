# Doodle Alive 0.3

[![Play Now](./play-now.svg)](https://aaronc1992.github.io/doodle-alive/)

Play the browser demo with no installation. The app processes drawings and saves them locally; only the hosting service receives normal web requests.

Bring six kinds of sea creatures to life using the original pixels of your own drawings. The app runs in plain JavaScript and Canvas with no installs, accounts, remote services, tracking or uploads.

## Install and play offline

On the live HTTPS page, tap Install Doodle Alive. If the browser does not offer an install prompt, use its Install app/Add to home screen menu; on iPhone or iPad, use Safari Share > Add to Home Screen. The first successful online visit prepares the app files for offline play. The shortcut and saved drawings are managed by your browser/device. The service worker caches only this game's static shell and does not upload or cache user photos. When adding or renaming app modules, update the asset list in sw.js and bump its cache version.

## Preview

From this folder run `node server.mjs` and open http://localhost:5178/ in a modern browser. If the project server is already running, just refresh the page. The server listens on loopback only. Use the same address each time to see your saved drawings.

1. **Bring your drawing.** On the aquarium screen, tap Try a drawing (select any of the six practice creatures), Photos (JPG, PNG or WebP up to 25 MB), or Camera (rear camera on compatible mobile browsers). Leave plain paper around the drawing. If needed, tap Fix picture, then Rotate to reveal quarter turns, straightening and rectangular crop controls. Full photo removes the crop; turning resets it.
2. **Lift it off the paper.** In Fix picture, adjust Remove paper, trace a closed outline using Cut out and Finish cut, or use Eraser and Restore to remove or recover source pixels. Adjust brush size, remove tiny flecks when offered, undo up to 12 changes, or confirm Reset edits to unlock framing. An unsuccessful automatic cutout can still be rescued manually. Select or confirm the illustrated creature type and, for fish, shark and sea turtle, choose which way the head faces. Save is optional.
3. **Watch it swim.** Tap Let it swim! or release from My drawings. The original drawing moves like the selected creature: fish, shark, jellyfish, octopus, starfish or sea turtle. Last drawing reopens the latest preview. Tap a creature for a ripple; pause, resume, correct facing for directional swimmers, or open the swimmer count to manage or clear the tank. Up to eight mixed creatures can play. Reduced motion keeps the scene still.

## Privacy and storage

Only Save drawing writes to IndexedDB. Each entry contains a trimmed PNG, creature type and head-direction setting with a numeric key. Older saved PNGs and prior entries still load as fish. Erased pixels are cleared, and no source file or camera metadata is stored by the app. Check the preview before saving because any visible background will be included. A device camera or photo picker may keep its own copy independently.

My drawings holds up to 24 cutouts in this browser profile on this device and origin. Changing browser, port or even switching between localhost and 127.0.0.1 opens separate storage. No cloud sync or backup. Browser cleanup, storage eviction or closing a private session may erase saves. If storage is unavailable or full, play still works. Unreadable entries can be deleted. Delete and Clear collection ask before removing saves. Clearing the tank leaves saves alone. Refreshing clears the tank and unsaved editor state.

## How extraction works

Working images and rotated frames are capped at 1024 pixels on the longest side. Browser image loading can still use extra memory for the original file. On opaque paper, the app compares local brightness and color against border samples and an interpolated grid of upper-quartile brightness estimates. A four-neighbor flood removes only connected paper, keeping white inside closed outlines. The mask uses original colors at working resolution. Sources with fully transparent pixels use their alpha directly. Blank or ambiguous results can leave release disabled.

This works best on plain, evenly lit paper. Strong shadow edges, textured tables, open outlines, faint strokes and perspective distortion can need a closer crop, manual edits or another photo. The local silhouette-based classifier suggests one of six supported sea creatures, or asks the player to choose if inconclusive. Recognition is heuristic and may be wrong with real drawings. Each category uses distinct procedural movement, preserving the source artwork.

## Short encounters

Fish can trail turtles or peek at waving octopuses. A nearby shark takes priority over following or schooling. Sharks sometimes race briefly in open water, cruise in parallel or bank past each other. Jellyfish pulse together and shy away from turtles. Turtles can paddle together, slow for a jellyfish or escort a fish. Low octopuses bow to starfish, who greet visitors from the sand and rock with neighbors.

Each swimmer picks a nearby partner from the previous frame, then takes its own break. Heading, depth, space at the wall and individual timing affect which encounters appear. The effects share the tank's 26-slot pool.

## Checks

With `node server.mjs` running on localhost port 5178, run `node tank-check.cjs` for the mixed tank and `node social-check.cjs` for repeatable synthetic encounters. The latter exposes starting positions only in the test browser and advances the tank frame clock manually. Screenshots go in `test-results/social`.

Run "node pwa-check.cjs" with the existing Chrome and Playwright to verify Chromium installability, icons, isolated Pages-path offline caching and saved drawings.

Run `npm test` for extraction, warm paper, faint marks, transparency, cleanup, recognition, motion and bounds checks.

With the server running and existing Playwright and Chrome available, run `node browser-check.cjs`. The optional check uses a fresh headless Chrome profile, localhost and synthetic uploads. It covers touch and mouse input, resizing, editing, motion, saved drawings, corrupt data and storage failures. It does not operate a physical camera. If using the bundled Node runtime with Playwright alongside it, PowerShell can locate the existing modules with

```powershell
$env:NODE_PATH = Join-Path (Split-Path (Split-Path (Get-Command node).Source)) 'node_modules'
node browser-check.cjs
```
