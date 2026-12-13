GEMINI IMAGE STUDIO
===================
A private, in-browser image editor for images you made with Gemini (or any image).
Plain HTML/CSS/JS. No build step, no backend, no API keys, no external requests.

FEATURES
- Upload from gallery/files or drag and drop
- Preview with before/after slider
- Crop (sliders + aspect presets), resize (px or %), rotate and flip
- Brightness, contrast, saturation
- Export PNG or JPEG (with quality), optional provenance note (.json)
- Original is never modified; "Download original" and "Reset all edits" included

RUN LOCALLY
Open index.html in a browser, or run:  python3 -m http.server  and visit localhost:8000

DEPLOY TO GITHUB PAGES
1. Create a repository and upload ALL files in this folder (keep assets/ and .nojekyll).
2. Settings > Pages > Source: "Deploy from a branch", branch main, folder /(root).
3. Open https://<username>.github.io/<repo>/

FILES
index.html, style.css, script.js, assets/icon.svg, README.txt, .nojekyll

PROVENANCE AND SYNTHID
- Keep attribution when you share AI-generated images; follow platform disclosure rules.
- This tool does NOT remove, bypass, detect or disable SynthID or any invisible watermark.
  Editing, resizing or re-saving an image makes no such claim and gives no such guarantee.
- Exports are re-encoded by the browser, so EXIF and C2PA content credentials are not
  carried over. The optional .provenance.json records source file, edits and attribution.

PRIVACY
All processing happens on your device. Images are never uploaded.

NOTES
Very large images are limited to about 50 megapixels on export; phones may need less.
