# RZA Map Animation Studio

A browser-based map animation starter project for documentary visuals.

## Run it

1. Download and unzip the project.
2. Open the project folder in VS Code.
3. Start a local server (recommended):
   - Install the VS Code extension **Live Server**, then right-click `index.html` → **Open with Live Server**.
   - Or run `python -m http.server 8000` from this folder and open `http://localhost:8000`.
4. Keep an internet connection active. The app loads D3 and geographical GeoJSON data from public CDNs/GitHub.

Opening `index.html` directly with `file://` may block data requests in some browsers. Use a local server instead.

## Features

- World country outlines.
- India states / union territories dataset selector.
- Highlight a selected country or state.
- Coordinate-based animated route preview.
- Title and subtitle overlays.
- 16:9, 9:16 and 1:1 canvas layouts.
- WebM recording using the browser's MediaRecorder API.
- Zoom, fit, play, pause and restart controls.

## Route coordinates

Enter `longitude, latitude` (not latitude first).

Examples:
- New Delhi: `77.2090, 28.6139`
- Mumbai: `72.8777, 19.0760`
- Hyderabad: `78.4867, 17.3850`
- Dhaka: `90.4125, 23.8103`

## Data sources and accuracy

- World country GeoJSON: `datasets/geo-countries` GitHub repository (Natural Earth-derived).
- India state GeoJSON: `datameet/maps` GitHub repository.
- D3.js for map drawing.

Public map datasets can change, be simplified, or have licensing/attribution requirements. Check each source's current terms and verify boundaries—especially disputed borders—before publishing documentary content. The app does not provide authoritative legal boundary determinations.

## Export notes

- Export creates a `.webm` file.
- Desktop Chrome / Edge generally provide the most reliable MediaRecorder support.
- Some mobile browsers do not support canvas recording.
- If your editor does not accept WebM, convert it to MP4 with a trusted video converter.
- The export records the canvas animation; browser UI and the dark preview frame are not included.

## Current limitations

This is a functional starter studio, not a full GIS editor. It currently supports one highlighted feature and one route per scene. It does not yet include multi-scene timelines, editable keyframes, custom shapefile uploads, voiceover, or native MP4 encoding.
