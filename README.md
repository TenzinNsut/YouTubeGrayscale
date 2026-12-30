# YouTube Grayscale

A lightweight Manifest V3 browser extension for Chrome, Edge, and Brave that turns YouTube thumbnails, videos, and Shorts grayscale using declarative CSS and nested toggles.

## Features

- **Master ON/OFF toggle** — Pause or resume all filtering immediately while keeping your nested preferences intact.
- **Independent nested target toggles**:
  - **Thumbnails** (default: ON) — Home, subscriptions, search, watch sidebar, playlists, inline hover previews, chapter thumbnails, notifications, scrub preview tooltips, and end-screen cards.
    - **Hover to reveal color** (default: OFF) — Smoothly restores color when hovering over a thumbnail or Shorts card.
  - **Video Player** (default: OFF) — Main watch player, theater/fullscreen, miniplayer, and Ambient Mode (`#cinematics`) glow. Controls, scrubber, and captions stay unaffected.
  - **Shorts** (default: ON) — Shorts feed cards, shelves, and the `/shorts/*` vertical video player.
- **Intensity slider (`0–100%`)** — Fine-tune grayscale strength with live updates across all open YouTube tabs.
- **Minimal permissions & zero dependencies** — Uses only `storage` permission on `*://*.youtube.com/*`, with no background service worker and no build step.

## Install (Load Unpacked)

1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder (`YouTubeGrayscaleExtention`).
4. Open [YouTube](https://www.youtube.com) and click the **YT Grayscale** icon in your toolbar to configure toggles and intensity.

## Development & Tests

Run the automated test suite and syntax checks (requires Node.js):

```powershell
node --test tests/settings.test.js
node --check src/settings.js; node --check src/content.js; node --check popup/popup.js
```

## Project Structure

- `manifest.json` — Manifest V3 configuration
- `src/settings.js` — Shared defaults, sanitization, status formatting, and `chrome.storage.sync` helpers
- `src/content.js` — `document_start` script applying root attributes and live change sync
- `src/content.css` — Declarative CSS rules keyed on `html[data-ytgs-*]` and `--ytgs-intensity`
- `popup/` — Nested toggle popup UI (`popup.html`, `popup.css`, `popup.js`)
- `icons/` — Monochrome PNG icons (`16×16`, `48×48`, `128×128`)
- `tests/settings.test.js` — Automated unit, manifest, icon, and CSP hygiene tests
