# IH Editor Pro

Browser-based video background editor with two removal modes:
- AI person segmentation using MediaPipe Selfie Segmentation.
- Green-screen / chroma-key removal with adjustable key color and tolerance.

## Run locally
```bash
npm install
npm run dev
``

## Build
```bash
npm run build
``

Deploy on Cloudflare Pages or another static host:
- Build command: `npm run build`
- Output directory: `dist`

## Notes
- Video processing runs in the browser.
- The MediaPipe model files load from jsDelivr, so the first AI use requires internet access.
- Export uses browser MediaRecorder and WebM. MP4 export is not included in this starter.
- Results and performance depend on the browser and device.