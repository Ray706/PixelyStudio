# Pixely Studio

A professional browser-based mobile-first pixel art editor. No build step, no server, no database — just open `index.html` in any modern browser.

![Editor screenshot](docs/screenshots/IMG_0930.jpeg)

## Quick Start

1. Download or clone this folder.
2. Open `index.html` in Chrome, Firefox, Safari, or Edge.
3. Start drawing.

For iOS / Android: open the URL in Safari / Chrome mobile, then "Add to Home Screen" for a fullscreen, app-like experience.

## File Layout

```
pixelcraft/
├── index.html      - Main HTML structure with all UI panels
├── styles.css      - All styling (responsive + dark mode + touch-friendly)
├── palettes.js     - Pre-packaged palettes (Lospec + classic consoles),
│                     file-backed palette loading, and JASC PAL / GIMP GPL /
│                     JSON palette parsers.
├── palettes/       - Additional JASC PAL palette assets loaded at runtime,
│   └── lospec/     - 365 bundled Lospec palettes plus their manifest.
├── utils.js        - Color math, DOM helpers, file I/O, canvas helpers.
├── palette-extractor.js
│                   - MIT-adapted median-cut palette extraction.
├── gifEncoder.js   - Minimal GIF89a encoder (no dependencies).
├── zip.js          - Minimal ZIP writer for sprite-sheet packaging.
├── js/app/         - The PixelArtStudio editor, split into numbered files
│                     that load in order (tools, layers, frames, export…).
├── vendor/         - Local copies of outside libraries (Font Awesome).
├── tasks.md        - Development task tracker (see for change history).
└── README.md       - This file.
```

### Palette extraction attribution

The Extract action uses an adapted median-cut algorithm based on the
MIT-licensed **Image Palettizer Pro** by RaymondDukes706. Pixely adds
frequency weighting, transparent-pixel handling, and stable first-seen
ordering around the adapted RGB box-splitting logic. See
[`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) for the full notice and
license text.

## Features

### Drawing Tools (26)
Pencil, Eraser, Fill Bucket, Eyedropper, Color Picker Delete, Line, Rectangle, Filled Rectangle, Circle, Filled Circle, Rectangle Select, Lasso, Magic Wand, Spray, Blur, Sharpen, Text, Gradient, Pattern, Stamp, Smudge, Clone, Move, Transform, Skew, Pan.

### Transform & Skew (palette-safe)
- **Transform (`Q`)**: scale (drag handles; opposite edge anchors; drag past it to flip), rotate (yellow knob, snap 90°/45°/15°/1°/free), flip and 90° buttons, numeric W/H/angle, optional lock ratio and whole-number scale.
- **Skew (`K`)**: drag the diamond handles on the edges (top/bottom shear horizontally, left/right shear vertically) or type Skew X / Skew Y.
- Both work on the selection (including wand / lasso / color selections) or, with no selection, the whole active layer. Pixels are never blended: every output pixel is an exact copy of a source pixel, so no new colors appear. Skew only shifts whole rows/columns, so it is fully lossless.
- The options bar can be dragged anywhere on desktop (double-click it to reset). On phones and tablets it is hidden, handles are larger, and each drag applies itself as one undo step.
- Edits are a non-destructive session until applied: **Enter** / Apply commits one undo step, **Esc** / Cancel restores. Arrow keys nudge.

### Select Foreground Color
Edit → **Select Foreground Color** selects every pixel of the foreground swatch color on the active layer (the transparent swatch selects empty pixels). Mask selections now outline their real shape.

### Loop Preview Window
Animation → **Loop Preview Window** (or the film button on the timeline) opens a floating, draggable, resizable window that loops a chosen **Start → End** frame range at its own FPS (follows the project FPS until changed). It stays live while you edit. Includes step buttons, "set to current frame" buttons, integer zoom and background choice.

### Gradient & Pattern Tools
- **Gradient:** horizontal / vertical / both / radial, animated live preview with draggable color stops. Color interpolation spaces: OKLab, HSV, Linear-RGB, sRGB.
- **Pattern:** dots, lines, diagonal, crosshatch, checkers, waves — with foreground/background colors and scale.

### Symmetry Modes
Draw, fill, or erase symmetrically across the canvas: None, X-Mirror, Y-Mirror, Both, or Radial — useful for character sprites and tiles.

### Color Targeting
The Colors panel includes a Target Colors tab where you can build a list from palette swatches or by picking pixels from the canvas. When enabled, Pencil, Fill Bucket, and Eraser only affect pixels whose colors are in the list.

### Recent Colors
A persistent row of the last 12 picked/used colors sits above the palette for quick re-selection and iteration.

### Color Palettes (Pre-packaged)
- Default 32
- Game Boy, NES, C64, CGA, ZX Spectrum, Apple II, PICO-8
- **Lospec:** Endesga 32, Endesga 16, Endesga 8, Resurrect 32, Sweetie 16, Journeys 16, Arne 16, Vinik24, Nortropolo 8, Pulse 8, AAP 51
- **Lospec collection:** 365 additional JASC PAL palettes are bundled in
  `palettes/lospec`. They are discovered from `palettes/lospec/index.json`
  and grouped in the palette dropdown by origin, color count, and name.
- **Palette Gallery:** Compare four non-destructive palette previews for the
  selected frame and layer in a quadrant or tabbed layout, with nearest-neighbor
  zoom and mouse/touch panning.
- **File-backed palettes:** Good Old CGA, Extended Good Old CGA, Amigalike

### Palette Import
- **JASC PAL** (`.pal`) — Photoshop / Paint Shop Pro format
- **GIMP GPL** (`.gpl`) — GIMP palette format
- **JSON** (`.json`) — `{ name, colors: ["#rrggbb", ...] }` or arrays

### Palette Manager
Create, rename, delete, star-favorite, reorder, and quantize custom palettes. Imported palettes persist across sessions.

### Color Picker
Full editing modes — RGB, HSV/HSLA, CMYKA, and OKLCH — with hex input, alpha, and a dedicated secondary-color picker. Swap primary/secondary with `X`.

### Custom Brushes
Create independent custom-brush documents in the brush editor. Each brush has
its own bounded width/height, transparent multi-layer and multi-frame model,
frame durations, layer visibility/opacity, selection-aware pencil/fill/erase
editing, anchored crop/pad resizing, undo/redo, and a pixel-accurate preview.
Add the active layer or composited frame from the main canvas (optionally using
the active selection), then save the document to the persisted **brush
library**. Export the active frame as a native-size transparent PNG or export
the complete editable document as JSON. Existing single-image PNG/JSON brush
records are migrated to the versioned one-layer/one-frame format, and the
brush-size slider scales the finished brush without mutating its source.

### Reference Image
Toggle an on-canvas reference overlay (default 30% opacity) to trace or match against an imported image without affecting your artwork.

### Selection & Editing
- Copy / Cut / Paste selections (Ctrl+C/X/V)
- Resize the canvas without resampling (anchor offsets)
- Animated marching-ants selection outline
- Selection-aware fill and clear
- Drag-to-reorder layers

![Editor screenshot](docs/screenshots/IMG_1305.jpeg)
![Editor screenshot](docs/screenshots/IMG_1306.jpeg)

### Animation
- Multi-frame timeline with thumbnails
- Switch between individual-frame and linked, editable sprite-sheet views
- Separate 3×3 frame board with click/drag placement from a frame palette; edits stay linked to their source frames
- Sprite-sheet and 3×3 board views appear when the project has multiple frames
- Play / pause / stop / prev / next
- Add / duplicate / delete frame
- Auto-tween (averages two frames)
- Reverse frames
- Adjustable FPS (1–60)
- Onion skinning (1–5 frames, adjustable opacity)

### Layers
- Add / duplicate / delete / merge down / move up / move down
- Per-layer visibility toggle
- Per-layer opacity
- Live layer thumbnails

### Effects (12)
Noise, Dither, Outline, Drop Shadow, Glow, Emboss, Invert, Desaturate, Sepia, Posterize, Pixelate, Edge Detect. An **effects stack / macro** lets you record a sequence of effects and replay it repeatedly (one-shot or looped), with YAML import/export of recorded stacks.

### Effects: Apply To Scope & Color Targeting
Effects can target the active layer, a frame, or the whole project, and can be **color-targeted** to only affect matching colors (or everything but).

### Transforms
Flip H, Flip V, Rotate 90° / 180° / 270°, Scale (nearest-neighbor or bicubic
with active palette mapping and Bayer 4×4, Bayer 8×8, Smooth Error Diffusion,
Floyd-Steinberg, Atkinson, Jarvis-Judice-Ninke, Stucki, Burkes, Sierra, or
Sierra Lite dithering).

The same complete dithering catalog is available when importing an image,
opening an image, applying the current palette, or scaling the canvas, so a
workflow change does not remove an algorithm choice.

### Filters
Brightness, Contrast, Saturation, Hue — live preview, apply or reset.

### Export
- **PNG** (1×–16× scale, transparent / white / black background)
- **Animated GIF** (encoded in-browser, no server)
- **WebP** (1×–16× scale)
- **Sprite Sheet** (configurable columns/rows, all frames) — exported with a matching YAML sidecar (frame names + positions) packed into a single `.zip` for later re-import
- **Project JSON** (full project state, re-importable)

### Import
- PNG / JPG / WebP / GIF images (auto-fits to canvas; options for posterize / color-map / dither / place mode)
- Project JSON
- Palette files (`.pal`, `.gpl`, `.json`)
- Re-import exported spritesheets with their YAML metadata (restores frame names and positions)
- Slice spritesheets into animation frames with configurable sprite width and height (left-to-right, top-to-bottom)
- Reference image (overlay, no canvas change)
- Custom brush `.png` / `.json`
- Drag-and-drop any of the above onto the canvas

### Persistence
- Auto-save every 30 seconds to `localStorage`
- Project title in header is editable
- Custom palettes persisted across sessions
- Settings persisted across sessions

### Cross-Platform / Cross-Browser
- **Browsers:** Chrome, Chromium, Firefox, Safari, Edge (current versions)
- **OS:** iOS, macOS, Windows, Linux
- **Input:** Mouse, touch, pen (via Pointer Events)
- Two-finger pinch-to-zoom on touch devices
- Long-press on palette color sets secondary color
- Mobile bottom toolbar for quick tool access
- Sidebars collapse into tabbed drawers on narrow screens

### Accessibility
- ARIA labels on all interactive elements
- Keyboard navigation for all features
- High-contrast mode (dark mode) — auto-detects system preference, can override in Settings
- Focus-visible outlines
- Reduced-motion media query respected

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Pencil | `P` |
| Eraser | `E` |
| Fill Bucket | `G` |
| Eyedropper | `I` |
| Color Picker Delete | `D` |
| Line | `L` |
| Rectangle | `R` |
| Circle | `C` |
| Select | `S` |
| Magic Wand | `W` |
| Text | `T` |
| Move | `M` |
| Transform | `Q` |
| Skew | `K` |
| Undo | `Ctrl+Z` |
| Redo | `Ctrl+Y` or `Ctrl+Shift+Z` |
| Save | `Ctrl+S` |
| New Project | `Ctrl+N` |
| Export | `Ctrl+E` |
| Select All | `Ctrl+A` |
| Zoom In | `Ctrl++` |
| Zoom Out | `Ctrl+-` |
| Fit to View | `Ctrl+0` |
| Toggle Grid | `` ` `` (backtick) |
| Play / Pause | `Space` |
| Swap Colors | `X` |
| Clear Canvas | `Shift+Delete` |
| Shortcuts Help | `?` |
| Close Modal / Deselect | `Esc` |

Press `?` in the app to see this list at any time.

## Architecture Notes

- **No build step.** All JavaScript is loaded as classic `<script>` tags in dependency order; the editor itself is the numbered files in `js/app/`. See `index.html` for the exact order.
- **No CDNs.** The one outside library, Font Awesome, is copied into `vendor/fontawesome/`.
- **Single class** (`PixelArtStudio`) with clear sections for canvas setup, event listeners, drawing engine, tools, layers, frames, effects, transforms, filters, history, palette, import/export, persistence, settings, and keyboard.
- **Layer model:** each `(frame, layer)` pair has its own native-resolution offscreen `<canvas>`; an offscreen document-sized composite serves pixel tools and exports.
- **High zoom:** the visible canvas stack contains only the scroll-sized section being edited. Scrolling redraws the next section from native layer data, avoiding a zoom-sized backing buffer for the full image.
- **History:** complete project snapshots at each `saveState()` call, including all frame/layer canvases and layer metadata. Unchanged canvas buffers are shared between entries to keep memory use bounded, while undo/redo restores the exact project state without mixing layers.
- **Pointer Events** are used for all canvas input. Multi-touch is tracked via a `Map` of pointer IDs, enabling two-finger pinch-to-zoom.

## Browser Compatibility Notes

- **Sfare:** uses `-webkit-backdrop-filter`, `-webkit-touch-callout`,
  `-webkit-tap-highlight-color`, and `-webkit-overflow-scrolling` where
  appropriate. Pointer Events are supported on Safari 13+.
- **Firefox:** `image-rendering: -moz-crisp-edges` for pixel-perfect scaling. Slider thumbs use `::-moz-range-thumb`.
- **Chrome / Edge / Chromium:** standard properties.
- **iOS Safari:** `viewport-fit=cover` and `env(safe-area-inset-*)` ensure the app respects notches and home indicators. `apple-mobile-web-app-capable` enables standalone mode when added to home screen.
- **localStorage** is wrapped in try/catch — Safari private mode throws on write attempts, so the app degrades gracefully (auto-save is skipped).

## Development
Pixely Studio has been available for public download since September 2026 through WebSim.com. The predecessor Palettizer projects have been available for download under MIT license since at least 2025.

Pixely Studio is based on the PixelCraft Studio project (2025, by Raymond Curtis Dukes), and Image Palettizer Pro (2025, Raymond Curtis Dukes) {which itself is based on Image Palettizer (2025?, Raymond Curtis Dukes), Image Palettizer n2 (2025?, Raymond Curtis Dukes), and another "Image Palettizer" project (2024?, Raymond Curtis Dukes).} 

The first palettizer project is probably from 2024 or 2023, likely loaded from Codex manually. I don't believe any of the original code survived subsequent revisions.

Some early development dates may have been lost or overwritten prior to 2025 since there have been some platform migrations and upgrades on WebSim, which was the primary repository and hosting platform prior to December 2026.

Many different AI were utilized during development of the palettizer functionality, probably starting with Codex or ChatGPT, then the bulk of the Pixel Craft coding by Anthropic Claude 3.5 and later, prior to using Google Gemini models, and finally WebSim Agent versions (without model information) during recent development of Pixely Studio.

https://websim.com/@RaymondDukes706/pixely-studio
https://websim.com/@RaymondDukes706/pixely-studio-2
https://websim.com/@RaymondDukes706/pixely-studio-3
https://websim.com/@RaymondDukes706/pixely-studio-4

https://websim.com/@RaymondDukes706/pixelcraft-studio-professional-pixel-art-editor-2
https://websim.com/@RaymondDukes706/pixelcraft-studio-professional-pixel-art-editor

https://websim.com/@RaymondDukes706/image-palettizer-pro
https://websim.com/@RaymondDukes706/image-palettizer-4
https://websim.com/@RaymondDukes706/image-palettizer-3
https://websim.com/@RaymondDukes706/image-palettizer-2

## License

Pixely Studio releases from v97 onward, including this v100 release, are licensed under the MIT License. See [`LICENSE`](LICENSE) for the full text and copyright notice.

- WebSim project: https://websim.com/@RaymondDukes706/pixely-studio
- Patreon: https://www.patreon.com/cw/RaymondDukes

Bundled third-party material keeps its own licence. See [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md), including the Lospec palette collection, whose licence is not yet confirmed.

## Version

App release 2.13; project file format 2.3 (both in `version.js`). See `tasks.md` for the full change log and audit history. The WebSim project is v100. Additional revisions exist in forked Premium and Pro versions, but all revisions have been merged back in before v96.

The Pixely Studio change log listing changes since 2026/09/07 is available at: 
https://www.patreon.com/RaymondDukes/posts/pixely-studio-168907131

The prompt and project history can be found at:
https://websim.com/@RaymondDukes706/pixely-studio

Hosted at:
https://PixelyStudio.on.websim.com


Enhancements covered in this document that are often not obvious at first glance: gradient & pattern tools, symmetry modes, custom brush library + editor, reference image overlay, palette manager (star/reorder/quantize), OKLCH/HSV color picker, recent colors, effects stack / macro recorder, effects scope (layer/frame/project) + color targeting, copy/cut/paste, resize-without-scaling, marching-ants selection, drag-to-reorder layers, and ZIP-packed sprite-sheet export (PNG + YAML sidecar).
