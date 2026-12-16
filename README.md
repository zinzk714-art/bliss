# BLISS — Living Landscape

An experiment in bringing the classic Windows XP landscape to life with WebGL. No video loops, UI overlays or external dependencies.

## Features

- Moving clouds, gentle grass distortion and drifting shadows.
- Local system clock drives the light; scroll up/down to shift time by 30 minutes. Reload to reset.
- Autonomous rain, lightning and stars.
- Adaptive rendering resolution, targeting 30 FPS.

## Run locally

You need Python 3 and a WebGL-capable browser. Restore your local texture files first if you downloaded the source-only package:

```sh
python tools/import_legacy.py path/to/BLISS-Living-Landscape-v0.5.html
python tools/build.py
```

Open `dist/bliss.html` directly, or use `python -m http.server 8000` and visit `http://localhost:8000`. Press F11 for fullscreen.

## Structure

```text
index.html            Browser entry point
src/clock.js          Local time, scroll and weather
src/shaders.js        GLSL landscape rendering
src/main.js           WebGL initialization and render loop
src/style.css         Fullscreen presentation
assets/               Local texture files
tools/                Import and offline bundling
tests/                Clock and weather tests
```

Run `node tests/clock.test.cjs` to verify the time and weather logic.

## Notes

The sunrise/sunset schedule is artistic (05:00–07:00 and 16:30–18:30), not astronomical. Rendering uses layered textures and procedural effects, not volumetric clouds or individual grass blades. WebGL support and performance depend on hardware.

## Credits and rights

Inspired by *Bliss*, the Windows XP wallpaper photographed by Charles O’Rear. An unofficial fan experiment, not affiliated with Microsoft. The original photograph and derived texture files are not included in the public source package; no rights to redistribute them are asserted. The source code is licensed under the MIT License; see LICENSE.
