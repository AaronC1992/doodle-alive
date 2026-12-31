# Doodle Alive 0.2

[![Play Now](./play-now.svg)](https://aaronc1992.github.io/doodle-alive/)

Play the browser demo with no installation. The app processes drawings and saves them locally; only the hosting service receives normal web requests.

Turn a paper drawing into a swimmer using its own pixels. The app runs in plain JavaScript and Canvas with no installs, accounts, remote services, tracking or uploads.

## Preview

From this folder run `node server.mjs` and open http://localhost:5178/ in a modern browser. If the project server is already running, just refresh the page. The server listens on loopback only. Use the same address each time to see your saved drawings.

1. **Bring your drawing.** On the aquarium screen, tap Try a fish, Photos (JPG, PNG or WebP up to 25 MB), or Camera (rear camera on compatible mobile browsers). Leave plain paper around the drawing. If the preview needs adjustment, tap Fix picture. Turn in quarter turns or straighten by up to 45° either way. Drag a box on the top photo to crop. Full photo removes the crop. Turning also resets the crop.
2. **Lift it off the paper.** The preview shows the original and cutout side by side. In Fix picture, slide left to keep faint lines or right to remove more shadows. Checks mean clear space. Erase and Restore change which source pixels show through. Brush size is the diameter in screen pixels. Undo steps back up to 12 strokes. Brush edits lock framing and paper removal. Undo back to the start or confirm Reset edits to unlock. Replacing an edited picture asks first. Choose whether the head in the cutout faces left or right before releasing or saving. The sample is already set to face right. Save is optional.
3. **Watch it swim.** Tap Let it swim! or release a saved picture from My drawings. Last drawing reopens the most recent preview. Fix facing corrects which end is the head if necessary. Fish automatically turn to face the direction they travel. The choice stays with that swimmer through turns. Tap for a ripple, pause, resume, tap the swimmer count to manage, remove one or clear the tank. Up to eight swimmers can play at once. Reduced motion keeps the scene still. The animation loop stops when paused, empty or set to reduced motion.

## Privacy and storage

Only Save drawing writes to IndexedDB. Each entry is a trimmed PNG and a head-direction setting with a numeric key. Older saved PNGs still load. Erased pixels are cleared, and no source file or camera metadata is stored by the app. Check the preview before saving because any visible background will be included. A device camera or photo picker may keep its own copy independently.

My drawings holds up to 24 cutouts in this browser profile on this device and origin. Changing browser, port or even switching between localhost and 127.0.0.1 opens separate storage. No cloud sync or backup. Browser cleanup, storage eviction or closing a private session may erase saves. If storage is unavailable or full, play still works. Unreadable entries can be deleted. Delete and Clear collection ask before removing saves. Clearing the tank leaves saves alone. Refreshing clears the tank and unsaved editor state.

## How extraction works

Working images and rotated frames are capped at 1024 pixels on the longest side. Browser image loading can still use extra memory for the original file. On opaque paper, the app compares local brightness and color against border samples and an interpolated grid of upper-quartile brightness estimates. A four-neighbor flood removes only connected paper, keeping white inside closed outlines. The mask uses original colors at working resolution. Sources with fully transparent pixels use their alpha directly. Blank or ambiguous results can leave release disabled.

This works best on plain, evenly lit paper. Strong shadow edges, textured tables, open outlines, faint strokes and perspective distortion can need a closer crop, manual edits or another photo. There is no object recognition. Swim motion bends strips along the horizontal axis, assuming a side view.

## Checks

Run `node --test cutout.test.mjs` for the original five extraction cases plus shaded pencil, crayon, blank gradients, transparent artwork and mask checks.

With the server running and existing Playwright and Chrome available, run `node browser-check.cjs`. The optional check uses a fresh headless Chrome profile, localhost and synthetic uploads. It covers touch and mouse input, resizing, editing, motion, saved drawings, corrupt data and storage failures. It does not operate a physical camera. If using the bundled Node runtime with Playwright alongside it, PowerShell can locate the existing modules with

```powershell
$env:NODE_PATH = Join-Path (Split-Path (Split-Path (Get-Command node).Source)) 'node_modules'
node browser-check.cjs
```
