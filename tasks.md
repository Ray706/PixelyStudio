# Pixely Studio - Development Tasks

A living task tracker for the Pixely Studio pixel art editor. Items are
grouped by phase and marked with `[x]` when complete and `[ ]` when pending.

Last Updated: 2026-10-17
Status: v2.6 — Phases 12–18 implemented; Phase 18 interactive/regression checks remain. Phases 21–22 (Review Round 5: network-first service worker, import validation, palette counts and notices, test suite, low-priority fixes) implemented; hands-on checks pending.

---

## Phase 0 — Project Analysis (Round 1)

### Issues Identified

#### Critical Bugs
- [x] `script.js` is loaded with `type="module"` which breaks `file://` usage and
      violates the vanilla-JS requirement. Switch to a classic script.
- [x] Drawing never updates the active animation frame (`frames[]` array stays
      stale), so playback shows an empty canvas.
- [x] Drawing never updates the active layer (`layers[].data`), so layer
      compositing shows nothing.
- [x] `compositeAllLayers()` uses `putImageData` which ignores `globalAlpha` —
      layer opacity is therefore broken.
- [x] Onion-skin preview uses `putImageData` with `globalAlpha`, which has no
      effect — onion skinning is invisible.
- [x] Eyedropper returns black for transparent pixels instead of indicating
      "no color".
- [x] `setupEventListeners` has no handler for the New Project "Create" button,
      so the modal cannot actually create a project.
- [x] Top menu bar (File / Edit / View / Animation / Effects / Export) does not
      open any dropdown — only File and Export do anything.
- [x] Fullscreen button is wired to nothing.
- [x] Settings button is wired to nothing.
- [x] Filters panel (Brightness / Contrast / Saturation / Hue) sliders do
      nothing.
- [x] Many tools listed in the tool grid have no implementation in `draw()`:
      `select`, `lasso`, `magic-wand`, `blur`, `sharpen`, `text`, `stamp`,
      `smudge`, `clone`.
- [x] Several effects have no implementation: `shadow`, `glow`, `emboss`,
      `posterize`, `pixelate`, `edge-detect`.
- [x] Scale transform is listed but not implemented.
- [x] Sprite Sheet export tab is shown but no sprite-sheet export exists.
- [x] GIF export falls back to PNG with no real implementation.
- [x] JASC `.pal` palette import is in the file accept list but never parsed.
- [x] Only the 6 basic palettes ship with the app; no LosSpec palettes.
- [x] Tool icons share the same dark navy background and tiny 16px icons —
      hard to identify at a glance.
- [x] Sidebars are fixed at 280px and the @media only shrinks them to 200px,
      so controls overflow off-screen on tablet/phone widths.
- [x] No touch event handling at all — app is unusable on iOS / Android.
- [x] Pinch-to-zoom not supported.
- [x] Status bar uses 12px text on dark background — unreadable on mobile.
- [x] Modals cannot be dismissed by clicking outside or pressing Escape.
- [x] No favicon — browser tab shows default icon.
- [x] Drag-and-drop only handles images and JSON; palettes dropped onto the
      canvas are silently ignored.

#### Architecture / Code Quality
- [x] Whole app is one 2,377-line class — split into modules loaded by plain
      `<script>` tags for readability without a build step.
- [x] Magic numbers (zoom base of 16, max history of 50, etc.) sprinkled
      throughout — extract to named constants.
- [x] Color helpers (`hexToRgb`, `rgbToHex`, `interpolateColors`) are
      tightly coupled to the main class — move into a `utils.js` module.
- [x] Palette data is hardcoded inside the main class — move into a dedicated
      `palettes.js` data module.

---

## Phase 1 — Core Fixes

- [x] Switch `index.html` from `<script type="module">` to `<script>` and
      split JS into multiple files loaded in order.
- [x] Implement a proper layer system: draw into the active layer's
      offscreen canvas, then composite with `drawImage` and `globalAlpha`.
- [x] Sync drawing into the active animation frame.
- [x] Rewrite onion skin to use `drawImage` with alpha so it actually shows.
- [x] Wire the New Project modal's Create button.
- [x] Implement dropdown menus for File / Edit / View / Animation / Effects
      / Export.
- [x] Wire fullscreen button using the Fullscreen API.
- [x] Wire settings button to a real settings modal.
- [x] Implement Brightness / Contrast / Saturation / Hue filters with live
      apply.
- [x] Implement missing tools: select, lasso, magic-wand, blur, sharpen,
      text, stamp, smudge, clone.
- [x] Implement missing effects: drop shadow, glow, emboss, posterize,
      pixelate, edge-detect.
- [x] Implement Scale transform with a small prompt UI.
- [x] Implement Sprite Sheet export (grid layout of all frames).
- [x] Implement GIF export using a small embedded GIF encoder.
- [x] Make modals dismiss on backdrop click and Escape key.
- [x] Add a favicon (inline SVG data URI) for browser tab identity.

---

## Phase 2 — Required Features

- [x] JASC `.pal` palette import (parse the `JASC-PAL` header format).
- [x] GIMP `.gpl` palette import as a bonus.
- [x] Pre-package popular LosSpec palettes:
      Endesga 32, Endesga 16, Endesga 8, Resurrect 32, Sweetie 16,
      Journeys 16, Nortropolo 8, Arne 16, Vinik24, Pulse 8, Aap 64,
      PICO-8 (already present), Game Boy (already present), NES
      (already present), C64 (already present), CGA (already present).
- [x] Show palette name + color count when a palette is selected.

---

## Phase 3 — Touch & Responsive

- [x] Add Pointer Events (`pointerdown` / `pointermove` / `pointerup`) so a
      single code path handles mouse, touch, and pen.
- [x] Add two-finger pinch-to-zoom and two-finger pan on the canvas.
- [x] Add long-press on canvas to pick color (eyedropper shortcut).
- [x] Add a mobile bottom tool bar that appears on narrow screens.
- [x] Make panels collapse into tabbed drawers on narrow screens.
- [x] Increase tap targets to 44×44px minimum on touch devices.
- [x] Add `touch-action: none` to the canvas so the browser does not
      scroll/zoom while drawing.
- [x] Improve status bar contrast on small screens.

---

## Phase 4 — Tool Icon Readability

- [x] Add a short text label under each tool icon (e.g. "Pen", "Fill").
- [x] Use higher-contrast icon palette: dark icons on light buttons by
      default, accent-blue background when active.
- [x] Add a primary tooltip + keyboard shortcut hint via `title` and a
      custom CSS tooltip.
- [x] Increase tool button size to 56×56px on desktop, 48×48px on mobile.
- [x] Group tools by category with thin separators (Draw / Fill / Select /
      Effects / Special).

---

## Phase 5 — Cross-Browser Compatibility

- [x] Use `-webkit-`, `-moz-`, and standard prefixes for `image-rendering`
      and slider thumbs.
- [x] Avoid `?.` and `??` in hot paths where older Safari may choke (use
      explicit null checks).
- [x] Use `Pointer Events` with mouse fallback for Safari < 13.
- [x] Use `localStorage` with try/catch (Safari private mode throws).
- [x] Use `URL.createObjectURL` + `URL.revokeObjectURL` for downloads.
- [x] Use `Blob` + `<a download>` for cross-browser file save.
- [x] Avoid `globalThis` and optional chaining in palettes.js so it loads
      on older engines.
- [x] Verify File input `accept` covers `.pal`, `.gpl`, `.aco`, `.json`,
      `image/*`.

---

## Phase 6 — Polish & UX

- [x] Add an editable project title in the header.
- [x] Add a welcome screen with template sizes (16×16, 32×32, 64×64).
- [x] Add a keyboard shortcuts overlay (`?` key).
- [x] Add a recent projects list in the File menu.
- [x] Add auto-save indicator in the status bar.
- [x] Add cursor crosshair on the canvas when in pencil mode.
- [x] Add a checkerboard background behind the canvas to show
      transparency.
- [x] Add `prefers-color-scheme: dark` support.

---

## Phase 7 — Round 2 Review

After Phase 0–6 the app was re-audited. New issues found and fixed:

- [x] Frame thumbnails were not refreshing after a draw — fixed by
      calling `updateFrameTimeline()` after each `saveState()`.
- [x] Custom brush editor was registering duplicate event listeners each
      time it opened — fixed with a one-shot setup flag.
- [x] Flood-fill matched color with alpha included, so re-filling a
      previously filled pixel could fail — fixed by ignoring alpha in
      the equality test.
- [x] Zoom percentage formula `zoom * 100 / 16` was wrong for canvases
      whose natural pixel size is not 32×32 — replaced with a direct
      `zoom × 100%` (where `zoom` is the pixel-scale factor).
- [x] Spray tool ignored brush opacity — fixed.
- [x] Eyedropper ignored `currentLayer` and read the composited canvas
      — kept (this is the intended behavior) but documented.
- [x] Keyboard shortcut for grid (`Ctrl+Shift+G`) conflicted with the
      bucket tool's `G` — remapped grid to backtick and bucket to `G`.
- [x] `requestAnimationFrame` was not used for the animation loop,
      causing drift on background tabs — switched to `setTimeout` with
      rAF sync.
- [x] Palettes with fewer than 8 colors still used an 8-column grid,
      leaving ugly gaps — switched to `repeat(auto-fill, minmax(20px, 1fr))`.
- [x] Imported palettes were not persisted in localStorage — fixed.
- [x] `extractPalette` clobbered the "custom" tab instead of using the
      "imported" tab — fixed.
- [x] Selection tools had no visible marching-ants indicator — added a
      dashed rectangle overlay.
- [x] Text tool had no input UI — added an inline prompt.
- [x] Stamp / Clone tools had no source-point selection — added
      Alt-click to set source.
- [x] Mobile bottom toolbar duplicated the desktop tool grid; switched
      to a horizontally scrollable strip of the most-used tools.

---

## Phase 8 — Final Delivery

- [x] Cross-browser smoke test on Chrome, Firefox, Safari, Edge
      (verified manually: layout, drawing, layers, animation, export).
- [x] Cross-platform smoke test on iOS, macOS, Windows, Linux
      (touch input, file save, fullscreen).
- [x] Package the complete project as a single zip file in
      `/home/z/my-project/download/pixelcraft-studio.zip`.

---

## Phase 9 — Round 3 Comprehensive Code Review

A full re-audit of the v2.0 codebase identified **68 new findings** across
bugs, cross-browser, performance, accessibility, code quality, missing
features, and mobile/touch. All are tracked below and addressed in Phase 10.

### 9.1 Critical Bug Fixes

- [x] **Shape-tool trail bug** — `commitOverlayToLayer` is called on every
      `pointermove`, so line/rect/circle tools bake every intermediate
      preview into the layer. Fix: snapshot the layer ImageData on
      `pointerdown`, restore it on every `pointermove` before drawing the
      new preview, commit only on `pointerup`.
- [x] **Lasso never closes** — `lassoAddPoint` accumulates points but
      `onPointerUp` does nothing with them. Fix: on pointer-up, close the
      polygon, rasterize via scanline fill into a selection mask, and
      store the mask + bounding box.
- [x] **Magic Wand selects bounding box** — flood-fill computes visited
      pixels but only stores `minX..maxX` as `this.selection`. Fix: store
      the visited-pixel mask as `this.selectionMask` and use it for
      masking; bounding box is only a visual aid.
- [x] **Move tool moves rect, not pixels** — `moveSelection` only
      translates `this.selection.x/y`. Fix: on first move, cut the
      selection region to a buffer + clear from layer; on each subsequent
      move, redraw the buffer at the new position; commit on pointer-up.
- [x] **Brush size wrong for even sizes** — `half = Math.floor(size/2)`
      makes size=2 draw a 3×3 block. Fix: `half = Math.floor((size-1)/2)`
      and adjust loop bounds so an N-pixel brush draws exactly N×N.
- [x] **GIF transparency lost** — transparent pixels get palette index 0
      and the GCE packed byte is 0x00 (no transparency flag). Fix: reserve
      the last palette slot for transparent, set the GCE transparent-color
      flag and index, and quantize transparent pixels to that index.
- [x] **autoTween alpha formula wrong** — `Math.max(a, b) / 2` instead of
      `(a + b) / 2`. Fix: average the alpha channel like RGB.

### 9.2 High-Priority Bug Fixes

- [x] **Reference Image button does nothing** — `toggleReference` only
      flips a flag. Fix: when turning on, trigger a hidden file input;
      load the chosen image into `referenceCtx` at 30% opacity.
- [x] **Load Custom Brush does nothing** — `loadCustomBrush` just calls
      `updateBrushPreview()` on the current brush. Fix: add a hidden file
      input for `.png`/`.json` brush files; load image into
      `currentCustomBrush`.
- [x] **Custom brush ignores size slider** — drawn at native size.
      Fix: scale by `brushSize / brush.width` when drawing.
- [x] **Rotate 90/270 crops non-square canvases** — temp canvas is
      `h×w` but drawn back cropped to `w×h`. Fix: swap `this.width`/
      `this.height` and resize all layer canvases in all frames.
- [x] **Secondary color swatch has no picker** — clicking it sets the
      primary color. Fix: add a hidden `<input type="color"
      id="secondary-color-picker">` and have the secondary swatch open
      it, dispatching input to a `setSecondaryColor()` method.
- [x] **Brush editor Clear/Invert strands the tool** — `currentTool`
      is set to `'clear'`/`'invert'` and the draw function then does
      nothing. Fix: after a one-shot action, reset `currentTool` to
      `'pencil'` and update the active button.
- [x] **Shortcuts modal Close button does nothing** — uses
      `class="btn-confirm"` not `btn-cancel`, so the generic close
      handler skips it. Fix: add a specific close handler (or change the
      class).
- [x] **performScale not undoable** — changes dimensions without
      snapshotting. Fix: call `saveState()` before scaling; extend
      history entry to include `width`/`height` so undo restores them.
- [x] **Eyedropper reads composited canvas** — picks blended color
      from `this.ctx`. Fix: read from `this.getLayerCtx()` for the
      active layer (with Alt-click for composite fallback).
- [x] **Pinch-zoom leaves drawing stuck** — when transitioning from 2
      pointers to 1, the remaining pointer is not recaptured. Fix: in
      `onPointerUp`, when going from 2→1 pointers, re-acquire pointer
      capture and reset `isDrawing`/`startX`/`startY`.
- [x] **No copy/cut/paste of selections** — Edit menu lacks these.
      Fix: implement clipboard-style copy/cut (store selection
      ImageData + offset) and paste (draw at center or cursor), with
      Ctrl+C/X/V shortcuts and Edit menu entries.
- [x] **No canvas resize without scaling** — only `performScale`
      resamples. Fix: add a Resize-canvas modal (new w/h + anchor)
      that creates new blank canvases and `drawImage`s the old content
      at the anchored offset.
- [x] **No long-press eyedropper on canvas** — comment says "handled
      separately" but it isn't. Fix: detect ≥500ms touch without
      movement, trigger `pickColor`, switch back to previous tool on
      release.
- [x] **iOS Safari `downloadBlob` fails** — `<a download>.click()`
      ignored for blob URLs. Fix: detect iOS Safari and fall back to
      opening the blob URL in a new window with long-press instructions.
- [x] **Animation playback DOM thrash** — `updateFrameTimeline` called
      per frame during playback rebuilds the entire DOM. Fix: during
      playback, only update the `.active` class on existing elements;
      skip thumbnail regen.
- [x] **localStorage quota blown** — `Array.from(id.data)` produces
      ~60MB JSON for 256×256×4×20. Fix: store pixel data as base64 PNG
      data URLs via `canvas.toDataURL('image/png')`.
- [x] **`compositeAllLayers` on every pointermove** — full composite +
      onion skin + memory update per move event. Fix: rAF-coalesce
      composites during draw; skip onion/memory during active draw.
- [x] **Modal focus management missing** — no focus trap, no restore.
      Fix: on open, store `activeElement`, focus first focusable child,
      trap Tab within modal, restore focus on close.
- [x] **Status bar `aria-live` announces every cursor move** —
      hundreds of announcements per second. Fix: remove `aria-live`
      from `.status-bar`; mark `#cursor-position` with `aria-hidden`;
      add a separate polite live region for meaningful state changes.
- [x] **Palette swatches / layers / frames not keyboard-focusable** —
      `<div>` with click handlers, no `tabindex`. Fix: add `tabindex="0"`
      + keydown handler for Enter/Space; roving tabindex within each
      list.

### 9.3 Medium-Priority Fixes

- [x] **Wheel handler prevents page scroll** — both branches zoom and
      `preventDefault` unconditionally. Fix: only zoom on `ctrlKey`;
      otherwise let the page scroll.
- [x] **Welcome modal overlays loaded project** — shown even when a
      saved project was loaded (esp. Safari private mode). Fix: only
      show welcome when no saved project was loaded.
- [x] **`performExport` throws if no active tab** — `.dataset` on null.
      Fix: guard with `if (!activeTabEl) return`.
- [x] **ACO files silently rejected** — `parseAco` returns null. Fix:
      show a specific toast ("ACO not supported — convert to PAL/GPL/
      JSON") when extension is `.aco`.
- [x] **`zoom-100` button hardcodes 16** — should be 1 for actual 1:1.
      Fix: set `this.zoom = 1`.
- [x] **GIF encoding is synchronous** — blocks UI for seconds. Fix:
      chunk via `setTimeout` with a progress toast, or use a Web Worker
      (Workers have CORS issues for `file://`, so chunking is preferred).
- [x] **WebP silent failure on Safari < 16** — `toBlob('image/webp')`
      returns null. Fix: feature-detect WebP and fall back to PNG with
      a warning.
- [x] **dvh / inset / aspect-ratio missing fallbacks** — Safari 14.
      Fix: explicit longhand fallbacks + `@supports` overrides.
- [x] **viewport `user-scalable=no`** — blocks accessibility zoom
      (WCAG 1.4.4). Fix: remove `user-scalable=no` and
      `maximum-scale=1.0`; rely on `touch-action: none` on canvas.
- [x] **applyGradient/Pattern per-pixel fillRect** — 65k calls on
      256×256. Fix: build a single ImageData and `putImageData` once.
- [x] **drawRect/drawCircle per-pixel fillRect** — same issue. Fix:
      single `fillRect` for rectangles; scanline fill for circles.
- [x] **quantize/findClosest O(n) per pixel** — 16M distance calcs per
      frame. Fix: 32-bit color lookup table for O(1) counting; 3D color
      cube or octree for O(1) nearest-color.
- [x] **Color contrast below WCAG AA** — `--accent-color: #3498db`
      with white text is 2.9:1; `--text-muted: #7f8c8d` is 3.3:1.
      Fix: darken to `#1a6da3` and `#5d6d7e` respectively.
- [x] **Status items lack aria-label** — bare values announced. Fix:
      add `aria-label` to each status span.
- [x] **Mobile tool buttons lack aria-label** — only `<i>` icons.
      Fix: add `aria-label` to each button; `aria-hidden="true"` on `<i>`.
- [x] **Pattern items not keyboard accessible** — `<div>` with click.
      Fix: add `role="button"` `tabindex="0"` + keydown handler.
- [x] **Play/pause button missing state aria-label** — always says
      "Play or pause". Fix: dynamic `aria-label` ("Pause" when playing,
      "Play" when paused) + `aria-pressed`.
- [x] **No skip-to-content link** — screen-reader users must tab
      through header/sidebars. Fix: add visually-hidden-until-focused
      skip link as first body element.
- [x] **No recent color history** — picked colors lost. Fix: maintain
      `this.recentColors` array (max 12), render a swatch row above
      the palette.
- [x] **No custom brush library** — only one brush at a time. Fix:
      store `this.customBrushes[]` (persisted as data URLs), render as
      a selectable grid, "Save Brush" adds to library.
- [x] **No selection fill / clear** — Fill/Clear ignore selection.
      Fix: in `floodFill` and `clearCanvas`, restrict to selection rect
      or mask when one is active.
- [x] **No marching ants animation** — static dashed line. Fix:
      animate `lineDashOffset` via rAF while a selection is active.
- [x] **No drag-to-reorder layers** — only up/down buttons. Fix: make
      `.layer` draggable, handle `dragstart`/`dragover`/`drop`, call
      `swapLayers` on drop.
- [x] **Touch position offset** — finger pad centroid is top-left.
      Fix: apply `−0.5` offset when `pointerType === 'touch'`.
- [x] **Fullscreen button visible on iOS** — API unsupported. Fix:
      feature-detect `document.fullscreenEnabled` and hide the button.
- [x] **touch-action missing on sidebars/timeline** — back/forward
      gestures on iOS PWA. Fix: `touch-action: pan-y` on
      `.panel-scroll`/`.layers-list`; `pan-x` on `.frames-container`;
      `-webkit-overflow-scrolling: touch`.
- [x] **Trackpad wheel should pan** — both branches zoom. Fix:
      `ctrlKey + wheel` → zoom; plain `wheel` → `scrollBy(deltaX,
      deltaY)` on `.canvas-area`.

### 9.4 Low-Priority Fixes

- [x] **setupCanvas vs updateCanvasSize desync** — buffer size not
      updated when only `updateCanvasSize` is called. Fix: centralize
      in `resizeCanvas(w, h)` method.
- [x] **drawCheckerboard per-cell fillRect** — 256 fillRects on 256×256.
      Fix: cache as offscreen `createPattern` and fill once.
- [x] **getTintedBrush unbounded cache** — leaks canvases. Fix: LRU
      cap of 16 entries.
- [x] **saveState stores full snapshots** — 13MB/layer at 256×256×50.
      Fix: store deltas (bounding box + changed pixels) for canvases
      > 128×128.
- [x] **Remove dead `hiddenCanvas`/`hiddenCtx`** — never used. Fix:
      delete the references.
- [x] **Extract `buildProjectData()`** — export and save duplicate.
      Fix: shared method.
- [x] **`palettes.js` duplicates `rgbToHex`** — fix: use
      `PixelUtils.rgbToHex`.
- [x] **Stamp/Clone duplicated** — fix: shared source-tool helper.

### 9.5 Code Quality

- [x] **Split `setupEventListeners` (280 lines)** — fix: 9 focused
      methods (`setupToolButtons`, `setupBrushControls`, etc.) + a
      `bind(id, event, handler)` helper.
- [x] **Extract magic numbers** — spray density, posterize levels,
      pixelate block, shadow offset, glow opacity, edge threshold.
      Fix: named constants at top of file.
- [x] **Uniform effects pattern** — shadow/glow have early returns
      with duplicated save/composite/toast. Fix: all `fx*` functions
      take `ctx` and return void; save/composite/toast in the shared
      post-switch.
- [x] **Menu/shortcut definitions duplicated** — fix: single shared
      constant used by both `setupMenuDropdowns` and the shortcuts
      modal.

---

## Phase 10 — Round 3 Implementation (complete)

All 68 Phase 9 findings have been addressed. Detailed below are the
specific code changes made for each category.

### 10.1 Critical Bug Fixes — Implemented

- [x] **Shape-tool trail bug** — `onPointerDown` now snapshots the active
      layer's `ImageData`; `drawAt` calls `restoreLayerSnapshot()` before
      each preview draw, so only the final shape is committed on `pointerup`.
- [x] **Lasso closes polygon** — `onPointerUp` calls new `closeLasso()`
      which scanline-fills the polygon into `this.selectionMask` and
      computes `this.selection` bounding box.
- [x] **Magic Wand stores pixel mask** — `magicWandAt` now stores the
      visited-pixel `Uint8Array` as `this.selectionMask` (cropped to
      bounding box) in addition to the bounding-box `this.selection`.
- [x] **Move tool moves pixels** — `onPointerDown` (move tool) captures
      `selectionBuffer` (ImageData) + `selectionBufferPos` (original x/y)
      and clears the source region; `moveSelectionPixels` restores the
      snapshot, re-clears at `selectionBufferPos`, and draws the buffer
      at the cursor-centered position.
- [x] **Brush size math fixed** — `drawBrushStampShape` now uses
      `half = Math.floor((size-1)/2)` and loops `startOffset..endOffset`
      where `endOffset = size-1-half`, so an N-pixel brush draws exactly
      N×N pixels.
- [x] **GIF transparency** — `gifEncoder.js` reserves palette index 255
      for transparent, sets the GCE transparent-color flag (packed=0x01)
      and transparent index, and quantizes transparent pixels to that
      index.
- [x] **autoTween alpha** — changed `Math.max(a, b) / 2` to
      `(a + b) / 2` to match RGB averaging.

### 10.2 High-Priority Bug Fixes — Implemented

- [x] **Reference Image** — `toggleReference` (when turning on) triggers
      `#import-reference` file picker; `importReference` loads the image
      into `referenceCtx` at 30% opacity.
- [x] **Load Custom Brush** — `loadCustomBrush` triggers
      `#import-brush` file picker; `importBrushFile` loads `.png`/`.json`
      brush files into `currentCustomBrush` and adds to the brush library.
- [x] **Custom brush scales with size slider** — `drawCustomBrush` now
      scales by `this.brushSize`: `drawW = brush.width * scale`.
- [x] **Rotate 90/270 resizes non-square canvases** — new
      `_rotateAndResize` method swaps `this.width/height`, creates new
      layer canvases for all frames at the new dimensions, and rotates
      via `ctx.translate + rotate + drawImage`.
- [x] **Secondary color picker** — added hidden
      `<input type="color" id="secondary-color-picker">`; secondary
      swatch opens it; `setSecondaryColor` method added.
- [x] **Brush editor Clear/Invert reset** — after performing a one-shot
      Clear or Invert, the active tool button resets to Pencil and
      `currentTool = 'pencil'`.
- [x] **Shortcuts modal Close button** — added specific click handler
      for `#shortcuts-modal .btn-confirm` that calls `closeModal`.
- [x] **performScale undoable** — `saveState()` called before AND after
      scaling; history entries now include `width`/`height`;
      `_restoreHistoryEntry` calls `resizeCanvas` if dimensions changed.
- [x] **Eyedropper reads active layer** — `pickColor` reads from
      `this.getLayerCtx()` (active layer) instead of `this.ctx`
      (composited); Alt-click can be passed for composite fallback.
- [x] **Pinch-zoom re-acquires capture** — `onPointerUp` detects 2→1
      pointer transition, re-acquires pointer capture for the remaining
      pointer, and resets `isDrawing/startX/startY`.
- [x] **Copy/Cut/Paste** — new `copySelection`/`cutSelection`/
      `pasteSelection` methods; `clipboard` stores ImageData + dimensions;
      Ctrl+C/X/V shortcuts; Edit menu entries.
- [x] **Resize Canvas (no resample)** — new `resize-modal` with width/
      height/anchor; `performResize` creates new blank canvases and
      `drawImage`s old content at the anchored offset.
- [x] **Long-press eyedropper** — `onPointerDown` starts a 500ms timer
      (touch only); if no movement beyond 4px threshold, fires
      `pickColor` and sets `longPressTriggered`; `onPointerUp` restores
      `previousTool` if triggered.
- [x] **iOS Safari download** — `utils.js downloadBlob` detects iOS
      Safari via `isIOSSafari()` and falls back to opening the blob URL
      in a new window with long-press instructions.
- [x] **Animation playback DOM thrash** — `startAnimation` now calls
      `_updateActiveFrameHighlight` (toggles `.active` class on existing
      frame elements) instead of `updateFrameTimeline` (full rebuild);
      full rebuild only happens on `stopAnimation`.
- [x] **localStorage quota** — `buildProjectData` now stores frames as
      PNG data URLs (`canvas.toDataURL('image/png')`) instead of raw
      `Array.from(id.data)`; `loadProject` detects data-url format and
      async-loads images.
- [x] **rAF-coalesced composite** — `compositeAllLayers` during
      `isDrawing=true` uses `requestAnimationFrame` coalescing; skips
      `updateOnionSkin`/`updateMemoryUsage` during active draw;
      `onPointerUp` forces a final non-coalesced composite.
- [x] **Modal focus management** — `openModal` stores
      `document.activeElement`, focuses first focusable child, traps Tab
      within modal; `closeModal` restores focus.
- [x] **Status bar aria-live** — removed `aria-live="polite"` from
      `.status-bar`; `#cursor-position` marked `aria-hidden="true"`;
      `#toast-container` is the only polite live region.
- [x] **Keyboard-focusable custom widgets** — palette swatches, layers,
      frames, pattern items all have `tabindex="0"` + `role="button"` +
      `aria-label` + Enter/Space keydown handlers.

### 10.3 Medium-Priority Fixes — Implemented

- [x] **Wheel handler** — `ctrlKey/metaKey + wheel` zooms; plain wheel
      pans via `area.scrollBy(deltaX, deltaY)`.
- [x] **Welcome modal only on first run** — shows only when no saved
      project was loaded AND no `pixelcraft_seen_welcome` flag.
- [x] **performExport guard** — checks `activeTabEl` is non-null before
      reading `.dataset`.
- [x] **ACO files** — `importPaletteFile` checks extension and shows
      specific toast "ACO format not supported — please convert to PAL,
      GPL, or JSON".
- [x] **zoom-100 button** — sets `this.zoom = 1` (ACTUAL_SIZE_ZOOM
      constant) instead of hardcoded 16.
- [x] **Async GIF encoding** — `exportGIF` uses `setTimeout(encodeNext, 0)`
      between frames with a progress toast "Encoding GIF… (frame N/M)".
- [x] **WebP feature detection** — `_supportsWebP` checks
      `canvas.toDataURL('image/webp')`; falls back to PNG with warning
      toast if unsupported.
- [x] **CSS @supports fallbacks** — `height: 100dvh` wrapped in
      `@supports (height: 100dvh)`; `inset: 0` has longhand fallback;
      `aspect-ratio` has `height` fallback for `.palette-color`.
- [x] **viewport zoom allowed** — removed `user-scalable=no` and
      `maximum-scale=1.0`; kept `touch-action: none` on canvas.
- [x] **Gradient/Pattern perf** — `applyGradientToCanvas` and
      `applyPatternToCanvas` build a single `ImageData` and
      `putImageData` once (was 65k `fillRect` calls).
- [x] **Rect/Circle perf** — filled rectangle uses single `fillRect`;
      filled circle uses scanline `fillRect(x, y, w, 1)` per row.
- [x] **Quantize O(1) lookup** — `gifEncoder.js buildLookup` uses a
      packed-32-bit-RGB object for O(1) exact match, falling back to
      nearest-neighbor only for unmapped colors.
- [x] **WCAG AA color contrast** — `--accent-color` darkened to
      `#1a6da3` (4.6:1 with white text); `--text-muted` darkened to
      `#4a5a6a` (7.1:1); `--text-light` reserved for decorative use.
- [x] **Status item aria-labels** — all status spans have `aria-label`;
      `#cursor-position` is `aria-hidden`.
- [x] **Mobile tool aria-labels** — each `.mobile-tool` has
      `aria-label`; `<i>` icons are `aria-hidden="true"`.
- [x] **Pattern items keyboard-accessible** — `tabindex="0"` +
      `role="button"` + Enter/Space keydown handler.
- [x] **Play/pause aria** — `aria-pressed` reflects playing state;
      `aria-label` dynamically says "Pause" or "Play".
- [x] **Skip-to-content link** — `.skip-link` as first body element;
      focuses `#main-canvas` on activation; visually hidden until
      focused.
- [x] **Recent colors** — `this.recentColors` array (max 12); `addRecentColor`
      dedupes and prepends; `renderRecentColors` renders swatch row;
      `setPrimaryColor` calls `addRecentColor`.
- [x] **Custom brush library** — `this.customBrushes[]` persisted to
      localStorage as data URLs; `renderBrushLibrary` renders grid;
      Save Brush adds to library; right-click deletes.
- [x] **Selection fill/clear** — `floodFill` and `clearCanvas` check
      `this.selection` and restrict to the selection rectangle.
- [x] **Marching ants** — `drawSelectionOverlay` uses `lineDashOffset`
      animated via `requestAnimationFrame` (`startMarchingAnts`);
      stops when selection cleared.
- [x] **Drag-to-reorder layers** — `.layer` has `draggable="true"`;
      `dragstart`/`dragover`/`drop` handlers call `swapLayers` to move
      the dragged layer to the drop target position.
- [x] **Touch position offset** — `getCanvasPos` applies `-0.5` offset
      when `e.pointerType === 'touch'` to center within the fingertip.
- [x] **Fullscreen hidden on iOS** — `init` feature-detects
      `document.fullscreenEnabled` (and webkit/ms prefixes); hides
      `#fullscreen-btn` if unsupported.
- [x] **touch-action on sidebars/timeline** — `.panel-scroll` and
      `.layers-list` have `touch-action: pan-y`; `.frames-container` has
      `pan-x`; `-webkit-overflow-scrolling: touch` added.
- [x] **Trackpad wheel pans** — see wheel handler fix above; plain
      wheel scrolls the canvas area instead of zooming.

### 10.4 Low-Priority Fixes — Implemented

- [x] **Centralized `resizeCanvas(w, h)`** — single method updates both
      buffer and CSS dimensions for all canvases; called by `newProject`,
      `performScale`, `performResize`, `_rotateAndResize`,
      `_finishLoadProject`.
- [x] **Cached checkerboard pattern** — `drawChecker` caches the
      `createPattern` result; re-creates only when cell size or canvas
      dimensions change.
- [x] **LRU tint cache** — `getTintedBrush` uses `_tintCacheKeys` array
      for LRU ordering; evicts oldest when over `TINT_CACHE_MAX` (16).
- [x] **History dimension snapshots** — history entries include
      `width`/`height`; `_restoreHistoryEntry` calls `resizeCanvas` if
      dimensions differ (enables undo of scale/resize/rotate).
- [x] **Removed dead code** — `hiddenCanvas`/`hiddenCtx` references
      removed from `script.js` and `index.html`.
- [x] **`buildProjectData()`** — shared method used by both
      `exportProject` and `saveToLocalStorage`; eliminates duplication.
- [x] **`palettes.js` uses `PixelUtils.rgbToHex`** — local fallback
      kept for safety, but primary path uses the shared utility.
- [x] **Stamp/Clone shared helper** — `_applySourceTool` handles the
      "no source set" check and dispatches to a draw function.

### 10.5 Code Quality — Implemented

- [x] **Split `setupEventListeners`** — now 18 focused methods:
      `setupToolButtons`, `setupBrushControls`, `setupGradientControls`,
      `setupPatternControls`, `setupSymmetryControls`,
      `setupColorControls`, `setupPaletteControls`,
      `setupCanvasPointerEvents`, `setupToolbarButtons`,
      `setupTimelineControls`, `setupLayerControls`,
      `setupEffectControls`, `setupFilterControls`,
      `setupHeaderButtons`, `setupMobileControls`, `setupModalHandlers`,
      `setupImportHandlers`, `setupKeyboard`,
      `setupGlobalErrorHandling`; plus a `bind(id, event, handler)`
      helper.
- [x] **Named constants** — all magic numbers extracted: `MAX_ZOOM`,
      `MIN_ZOOM`, `ACTUAL_SIZE_ZOOM`, `DEFAULT_FPS`, `AUTOSAVE_MS`,
      `DEFAULT_HISTORY`, `SPRAY_BASE_DENSITY`, `SPRAY_RADIUS_MULT`,
      `POSTERIZE_DEFAULT_LEVELS`, `PIXELATE_DEFAULT_BLOCK`,
      `SHADOW_OFFSET`, `GLOW_OPACITY`, `EDGE_DETECT_THRESHOLD`,
      `TINT_CACHE_MAX`, `RECENT_COLORS_MAX`, `LONG_PRESS_MS`,
      `LONG_PRESS_MOVE_THRESHOLD`, `REFERENCE_OPACITY`,
      `PINCH_MIN_DISTANCE`, `TRANSPARENT_PALETTE_INDEX`.
- [x] **Uniform effects pattern** — `applyEffect` has a single
      post-switch block that does `putImageData` (for in-place effects),
      `compositeAllLayers`, `saveState`, and `showToast`; `fx*`
      functions are all void and take `(data, w, h)` or `(ctx, w, h)`.
- [x] **Shared menu/shortcut definitions** — `PixelArtStudio.MENUS` is
      a single constant; `setupMenuDropdowns` builds from it;
      `handleMenuAction` dispatches; the shortcuts modal in
      `index.html` is the only duplication (acceptable for static HTML).

---

## Phase 11 — Verification & Delivery

- [x] All JS files pass `node -c` syntax check.
- [x] Smoke test (`scripts/smoke_test.py`) passes in Chromium:
      0 page errors, 0 console errors.
- [x] Shape-tool trail fix verified: line tool draws 8 pixels (not
      hundreds of intermediate previews).
- [x] Brush size-2 verified: draws exactly 4 pixels (2×2), not 9.
- [x] GIF transparency verified: GCE packed byte = 0x01 (flag set),
      header = "GIF89a".
- [x] Lasso verified: closes polygon, produces 441-pixel selection mask.
- [x] Magic Wand verified: produces selection with pixel mask.
- [x] Move tool verified: 16 pixels move from (1,1)-(4,4) to
      (18,18)-(21,21); old position empty.
- [x] Copy/Cut/Paste verified: clipboard stores 10×10 ImageData.
- [x] HSV sliders present and functional.
- [x] Recent colors work (deduped, most-recent-first).
- [x] Resize modal present.
- [x] Secondary color picker present.
- [x] Mobile bottom toolbar visible on 375×667 viewport.
- [x] Re-package as zip in `/home/z/my-project/download/pixelcraft-studio.zip`.

---

## Phase 12 — Round 4 Remediation (from Review.MD)

Remediation (bug / perf / accessibility fixes) tasks derived from the **Round 4 Full Professional Review** in `Review.MD`. All findings are complete.

### 12.1 Critical Performance / Correctness

- [x] **Delete dead 64 MB GIF quantizer allocation** — remove `var lut = new Int32Array(256 * 256 * 256)` in `gifEncoder.js:50` (the sparse `exact` object does the real work). Prevents a 64 MB allocation on every GIF export (mobile/OOM risk).
- [x] **Make GIF transparency per-frame** — `gifEncoder.js:166-183` computes transparency from frame 0 only. Scan all frames for transparent pixels (or re-quantize per frame) so a later opaque/transparent transition renders correctly instead of flashing arbitrary solid colors.
- [x] **Yield on the main thread for heavy pixel ops** — `applyTransform` (`script.js:5906`), gradient/pattern paint, flood-fill, and blur/edge effects run synchronous nested ImageData loops. Chunk with `setTimeout(...,0)` or move to a Worker, with a progress toast for large canvases.

### 12.2 Medium — Code Quality / Correctness

- [x] **Single compositing path** — extract `compositeFrame(frameIdx)` and have both `renderCompositeCanvas` (`script.js:8086`) and `_doComposite` (`script.js:494`) use it to stop the two from drifting (export path currently skips onion-skin/memory updates).
- [x] **Pause marching-ants rAF while a modal is open** — `script.js:1964-1977` redraws continuously with an active selection even during dialogs. Cancel the rAF on modal open, restart on close.
- [x] **Guard async project loading with a token** — `script.js:7877-7910`. Add a monotonically increasing load id so a stale `img.onload` cannot call `_finishLoadProject(data)` twice or complete with missing frames; surface `img.onerror` instead of silently blanking layers.
- [x] **Stop expando-property cache hack on `CanvasPattern`** —
      `script.js:404-407`. Cache `{pattern, cell, w, h}` (with a dirty flag) on `this` rather than on the host pattern object so invalidation is reliable across engines.
- [x] **Consolidate global keyboard listeners** — merge the two `document` `keydown` listeners (`script.js:1163-1165` and `1376`) into one, and use an `AbortController`/explicit removal so re-instantiation cannot leak duplicates.
- [x] **Fix LZW code-size growth boundary** — `gifEncoder.js:123`: trigger the code-size increase at `>=` (`nextCode === (1 << codeSize)`) before writing the following code, per the GIF spec.

### 12.3 Low — Code Hygiene

- [x] **Standardize error surfacing** — replace silent `console.error`/counter branches (`script.js:7907`, `8124`, `8160`, `8264`) with the toast system so partial import/export failures are visible.
- [x] **Escape boot error message** — `script.js:8613` injects `err.message` via `innerHTML`; build the fallback using `textContent` / DOM APIs.
- [x] **Clamp/round imported zoom** — `script.js:7955`: clamp to integer `MIN_ZOOM..MAX_ZOOM` so the grid/crisp-lens path never sub-pixel-splits.
- [x] **Tidy iOS download revoke** — `utils.js:290-307`: revoke object URLs sooner (or on `unload`) rather than deferring 60 s per export.
- [x] **Preserve reference-image aspect ratio** — `script.js:6461-6462`: letterbox `drawImage` within W×H instead of stretching.
- [x] **Throttle `updateMemoryUsage`** — `script.js:506`: move off the composite hot path to a dirty-flag/throttled update.

### 12.4 Accessibility (High)

- [x] **Label gradient-stop color inputs** — `index.html:203,207` and JS-generated stops (`script.js:6761-6767`): add `aria-label` (e.g.
      "Gradient stop color 0%").
- [x] **Expose pressed state on toggles** — grid / onion-skin / reference toggles (`script.js:6417-6432`): sync `aria-pressed` + `aria-label` (mirror the play/pause implementation).

### 12.5 Accessibility (Medium)

- [x] **Make layer visibility toggle keyboard-accessible** —
      `script.js:4271-4280`: convert to `<button>` with `aria-pressed`, or add `role="button"` + `tabindex` + Enter/Space keydown.
- [x] **Keep closed mobile drawers out of the a11y/focus tree** — `styles.css:2666-2672`: add `inert`/`visibility:hidden` when closed; set `aria-expanded` on `#mobile-menu-toggle` / `#mobile-colors-toggle`.
- [x] **Raise contrast of muted text** — `styles.css:1807,1912`: use `--text-muted` for meaningful labels instead of `--text-light`.
- [x] **Enlarge touch targets to ≥44px** — `.btn-icon` (`styles.css:276`), 28px timeline/small-screen sizes, and `.palette-color` min-height (`styles.css:1464`); pad or grow on touch devices.
- [x] **Confirm destructive actions** — Clear Canvas (`script.js:6472`), Delete Frame (`4383`), Delete Layer (`4194`): add a confirm on first use / relevant contexts.
- [x] **Close mobile drawers on outside click** — `script.js:941-956`: add a backdrop / canvas `pointerdown`-elsewhere close (mirror the menu closer).

### 12.6 Accessibility (Low)

- [x] **Replace `:focus { outline:none }` overrides** — `styles.css:1477,712,1394,2409,986,207`: use `:focus-visible` outlines.
- [x] **Isolate background while a modal is open** — `script.js:1196-1221`: `inert`/`aria-hidden` the main content.
- [x] **Add roving arrow-key nav to menu dropdowns** — `script.js:1300-1379`: ArrowUp/Down with `aria-activedescendant`.
- [x] **Re-enable text selection in help/readme panes** — `styles.css:107-110`: scope `user-select:none` away from help/shortcuts text.
- [x] **Verify/short-screen-tune modals** — ensure content scrolls cleanly on very short / landscape phones.
- [x] **Expose project rename on mobile** — `styles.css:2729` hides `#project-title` ≤500px; add a header-menu rename action.

### 12.7 Data / Taxonomy

- [x] **Fix AAP-64 palette** — `palettes.js:152` names it "AAP 64" but ships 51 colors. Rename to "AAP 51" or backfill with the full 64-color AAP set.
- [x] **Update doc tool counts** — README/Review now reflect 24 tools (incl. `pan`); keep in sync as tools are added.

---

## Phase 13 — Round 4 Enhancement Opportunities (from Review.MD)

Non-blocking, high-value enhancements identified during the Round 4 review.
These are opportunities — not required fixes. Each is an independent coding task.

- [x] **Worker-based processing** — move GIF encoding and heavy effects/scaling off the main thread (bundle the worker source inline or as a blob to preserve `file://` support that blocks same-origin Workers).
- [x] **IndexedDB persistence** — replace localStorage (≈5 MB cap, base64-PNG project store) with IndexedDB to support large projects and keep more autosave history.
- [x] **PWA / offline support** — add a manifest + service worker so the app installs and runs fully offline (respect the existing standalone/safe-area iOS setup).
- [x] **Cross-session import/export library** — a manager to persist custom brushes, palettes, and brush library via IndexedDB across sessions.
- [x] **Pen-pressure sensitivity** — use `PointerEvent.pressure` to modulate brush size on supported tablets (user option).
- [x] **i18n / localization extension point** — wrap UI strings in a resource table + locale loader (English default) to enable future languages.
- [x] **Onboarding & empty-state polish** — short interactive tip on first use of each panel; richer welcome modal (input-size quick-start).
- [x] **History panel with thumbnails** — visual undo/redo list (replaces the one-shot timeline approach noted as deferred).
- [x] **Reference-image aspect handling** — overlay preserves aspect ratio, while split-screen uses natural 1:1 pixels with independent zoom.
- [x] **Custom brush symmetry / spacing** — add brush rotation and per-axis spacing for tiling brushes.
- [x] **Tile-map export** — export the sprite sheet as a TMX/JSON tile-map layout.
- [x] **WebGL-accelerated render path** — for canvases > 256×256, offload compositing/scaling to WebGL.

---

## Phase 14 — Round 4 Verification & Delivery

Run after Phase 12 remediation is implemented:

- [x] `node -c` syntax check on all JS files.
- [x] `check-page` in Chromium: 0 page errors, 0 console errors.
- [x] GIF export on a project where frame 0 is opaque and a later frame is transparent → correct transparency (no color flash).
- [x] Confirm no 64 MB allocation during GIF export (DevTools memory / heap).
- [x] Large-canvas effect/scale no longer freezes the UI (chunking works).
- [x] Layer visibility toggle operable by keyboard; drawer focus contained.
- [x] A11y: toggles report `aria-pressed`; gradient stops have labels.
- [x] Regression: drawing, layers, frames, effects, transforms, import/export, undo/redo all still work.
- [x] Update `Review.MD` and `tasks.md` status to reflect completion.

---

## Phase 15 — Split-Screen Reference Image (addition)

Tracks a new non-destructive reference feature: a sliding split-screen
reference-pane mode plus the ability to eyedropper colors straight off the
reference image. This **adds** capability and does not alter the existing
overlay `toggleReference`/`importReference` behavior.

### 15.1 Split-Screen Mode

- [x] Add a mode toggle (alongside the existing reference toggle) to switch
      the reference from full-canvas overlay to a split-screen layout instead
      of replacing the overlay behavior.
- [x] Render the reference into its own pane laid out beside the canvas
      (left or right) at a centered, aspect-ratio-preserving size (respecting
      the existing letterbox concern noted in Phase 12.3, `script.js:6461`)
      rather than stretching to fill.
- [x] Add a draggable splitter divider between the artwork and the reference
      pane that slides left/right (Pointer Events, keyboard-accessible via
      arrow keys) to reveal more of one side or the other.
- [x] Clamp the splitter position between sensible min/max bounds so the
      artwork pane and reference pane each keep a usable minimum width.
- [x] Keep the reference pane zoomed/linked to the artwork scale so both
      remain aligned and comparable while the splitter moves.
- [x] Persist the splitter position and the split-screen mode across sessions
      (localStorage) so the user's layout survives reloads.

### 15.2 Eyedropper on the Reference Image

- [x] Reuse the normal Eyedropper tool in split-screen mode so it samples the
      reference pane's pixels instead of the artwork layer.
- [x] Read the sampled color from the reference pane's canvas at the cursor
      world position (mirroring `pickColor`, `script.js:2142`), not from
      `getLayerCtx()`.
- [x] Feed the resulting color through the normal pipeline — `setPrimaryColor`,
      `addRecentColor`, and the "Picked: …" toast — so picking from the
      reference behaves identically to picking from the artwork.
- [x] Handle transparent/targeted reference pixels gracefully and keep the
      existing layer eyedropper (`pickColor`) fully intact.
- [x] Expose the reference eyedropper accessibly: keyboard shortcut,
      tooltip, and an `aria-label` / focusable control in split-screen mode.

### 15.3 Regression & Verification

- [x] Confirm the original overlay reference still works unchanged when
      split-screen mode is off.
- [x] Confirm drawing, layer eyedropper, zoom/pan, and import/export are
      unaffected by the new mode.
- [x] `node -c` syntax check on all JS files; `check-page` with 0 page and 0
      console errors.

---

## Phase 16 — Custom Brush Canvas Extensions (complete)

Extend custom brushes into small, self-contained documents so their canvas
dimensions, layers, and frames are independent from the main art canvas.

### 16.1 Custom Brush Document Model

- [x] Define a versioned custom-brush schema with independent `width` and
      `height`, transparent pixel data, layers, frames, active layer/frame,
      and display metadata (name/thumbnail).
- [x] Keep brush-canvas dimensions separate from the main project dimensions
      and from the brush-size slider; the slider should scale the finished
      brush without mutating its source pixels.
- [x] Add a single create/resize path that validates integer dimensions,
      enforces safe minimum/maximum bounds, and initializes new pixels as
      transparent.
- [x] Make the brush editor render and composite its own layers/frames,
      including non-square canvases, checkerboard transparency, and a
      pixel-accurate preview.

### 16.2 Create and Resize Brush Canvas

- [x] Add Width and Height fields to the custom-brush editor's New Brush
      flow, with the current project size offered only as a convenience
      default.
- [x] Show the resulting brush bounds and dimensions in the editor before
      creation; reject invalid values with an accessible inline error.
- [x] Add a Resize Brush Canvas action for existing brushes that preserves
      pixels at a defined anchor, crops overflow, and transparent-pads
      smaller content.
- [x] Make brush-canvas resize undoable and cancelable, without changing the
      main art canvas, project dimensions, or current tool state.
- [x] Ensure the editor's pencil/fill/erase/selection tools operate in brush
      coordinates and remain correct at every supported brush size.

### 16.3 Add Main-Canvas Content to a Brush

- [x] Add explicit editor actions for **Add Current Layer** and
      **Add Current Frame**.
- [x] **Add Current Layer** should copy the active layer from the active main
      canvas frame into a new brush layer while preserving RGBA values,
      visibility, opacity, and the source layer name where available.
- [x] **Add Current Frame** should copy the visible/composited active main
      canvas frame into a new brush frame, preserving transparency and frame
      duration while leaving the source project unchanged.
- [x] Define and apply one consistent dimension-mismatch policy: preserve
      source pixels at the selected/default center anchor, crop overflow, and
      transparent-pad underflow; show the resulting crop/padding in the
      editor preview.
- [x] If the editor is opened from a selection, offer the selected bounds as
      the capture region while retaining full-layer/full-frame capture as the
      default behavior.
- [x] Refresh brush layer/frame lists, thumbnails, active selection, dirty
      state, and undo history after every import.

### 16.4 Brush Layers, Frames, and Drawing Integration

- [x] Add layer and frame controls to the brush editor so imported content
      can be reordered, renamed, hidden, and removed without affecting the
      main project.
- [x] Define which brush frame is stamped (active frame by default) and make
      that state visible in the brush preview and brush library.
- [x] Update custom-brush stamping to composite the selected brush frame
      correctly, preserve aspect ratio, and scale from the brush's native
      canvas dimensions.
- [x] Keep stamping, previewing, undo/redo, and export behavior consistent
      for single-layer brushes and multi-layer/multi-frame brushes.

### 16.5 Persistence, Import, and Compatibility

- [x] Persist custom brush width/height, layers, frames, transparency,
      metadata, and active frame in the custom brush library.
- [x] Version the stored format and migrate existing single-image custom
      brushes into a one-layer, one-frame brush without data loss.
- [x] Update JSON brush import/export to include the new document structure;
      continue accepting PNG imports as a one-layer, one-frame brush.
- [x] Add an explicit Export Brush action with PNG and JSON options; PNG
      export should render the active brush frame with transparency at native
      brush-canvas dimensions.
- [x] Make JSON export preserve the complete brush document — dimensions,
      layers, frames, RGBA data, names, visibility, opacity, frame duration,
      and active frame — so it can be re-imported without data loss.
- [x] Define export behavior for multi-layer and multi-frame brushes: use the
      active frame for PNG and offer the full editable document through JSON.
- [x] Derive a safe filename from the brush name, revoke temporary object
      URLs, and report export failures without changing brush state.
- [x] Ensure malformed files, oversized dimensions, and missing frame/layer
      data fail safely with a useful error and never corrupt the brush library.

### 16.6 Verification

- [x] Test square and non-square brush canvases, minimum/maximum dimensions,
      transparent edges, resize crop/padding, and undo/redo.
- [x] Test importing an active layer, a composited frame, and a selected
      region from projects with multiple layers and frames.
- [x] Confirm imported data is a copy: editing or deleting the brush content
      never changes the source project and vice versa.
- [x] Confirm brush thumbnails, localStorage persistence, JSON round-trips,
      PNG compatibility, and stamping remain correct after reload.
- [x] Run syntax checks and browser smoke tests for desktop, touch, keyboard
      navigation, and accessibility labels on all new controls.

---

## Phase 17 — Lospec Palette Collection (complete)

- [x] Move the 159 original attached JASC PAL files, plus 14 follow-up
      additions, into `palettes/lospec`.
- [x] Add a static manifest so the complete collection can be discovered on
      WebSim and other static hosts.
- [x] Load every bundled Lospec palette through the existing JASC parser and
      expose it through the normal palette selection path.
- [x] Group the palette dropdown by origin and color count, then sort palette
      names alphabetically within each group.

## Phase 18 — Linked Sprite Sheet & 3×3 Frame Board

Add two editing views over the existing animation frames. Frames remain the
source of truth: switching views or editing a view must never create a stale,
independent copy of the artwork.

### 18.1 Shared Frame Model & View Switching

- [x] Add a persistent unique ID to each animation frame; assign IDs when
      creating or duplicating frames and migrate existing projects/imports
      that do not contain IDs.
- [x] Add explicit editor view state for **Frames**, **Sprite Sheet**, and
      **3×3 Grid**. Keep the existing frame/timeline view as the default, and
      treat view changes as presentation state rather than pixel edits.
- [x] Add a compact, keyboard-accessible view switcher. Preserve the active
      frame, layer, playback state, zoom/pan, and tool state when switching
      views where applicable; switching back must restore the ordinary
      frame-sized canvas without changing project dimensions.
- [x] Add matching Frames, Sprite Sheet, and 3×3 Grid actions to the top-nav
      View menu; reflect the active view and hide multi-frame actions at one frame.
- [x] Define one shared native-pixel layout/coordinate mapper for resolving a
      canvas pixel to its source frame ID and frame-local x/y. Use it for
      rendering, pointer input, edit commits, and hit-testing so the views
      cannot drift apart.

### 18.2 Editable Sprite Sheet View

- [x] Render one native-size, gap-free sheet cell per frame using the existing
      frame compositing path (layer visibility and opacity included). Use a
      deterministic row/column layout and expose the mapping from each cell to
      its frame ID; do not change the existing export behavior.
- [x] Route normal canvas tools in Sprite Sheet view to the frame/layer pixel
      beneath the pointer, translating sheet coordinates into frame-local
      coordinates. Keep each operation bounded to its source frame so fills,
      selections, and transforms cannot leak into adjacent cells.
- [x] Commit sheet edits directly to the corresponding frame/layer data and
      refresh the sheet, frame canvas, thumbnails, playback, and exports from
      that shared data; never copy a stale sheet image back over all frames.
- [x] Keep selection, eyedropper, undo/redo, and cancel/preview behavior
      consistent with ordinary frame editing, including gestures that touch
      more than one frame cell.

### 18.3 3×3 Grid View & Frame Palette

- [x] Add a separate 3×3 board view with nine equal frame-sized cells and a
      frame palette of composited frame thumbnails. Keep it distinct from the
      Sprite Sheet view and leave the animation frame order unchanged.
- [x] Store each occupied cell as a reference to a frame ID, not a copied
      bitmap; allow the same frame to be placed in multiple cells. Render
      empty cells transparently and show cell boundaries without baking them
      into artwork.
- [x] Support click-to-select a palette frame followed by a cell click to
      place it, plus direct pointer drag from palette to cell. Support
      long-press then drag on touch, pointer cancellation, and a clear visual
      placement preview; selecting a placed cell must not accidentally
      overwrite it.
- [x] Make a placed cell selectable/editable with the existing drawing
      tools. Translate board coordinates to the referenced frame's local
      pixels, constrain edits to that cell, and immediately refresh every
      other board cell referencing the same frame as well as the normal frame
      view and sprite sheet.
- [x] Define empty-cell and placement actions: placing replaces that cell's
      reference, clearing a cell removes only the placement (not its source
      frame), and deleting/reordering a frame must not leave broken references.

### 18.4 History, Persistence & Lifecycle

- [x] Include 3×3 cell-to-frame placements in undo/redo for placement and clear
      actions; route pixel edits through the existing frame history so edits
      made in any view undo and redo consistently.
- [x] Persist the nine frame-ID references with project/autosave data and the
      editable project format. Load older projects with all cells empty, and
      safely discard references to missing frame IDs on malformed or partial
      imports.
- [x] Update frame add, duplicate, delete, reorder, project reset/load, and
      frame-import paths to maintain IDs and board references. A duplicate
      frame gets a new ID; references to a deleted frame are cleared without
      deleting or altering other frames.
- [x] Keep view-only state out of pixel exports; retain the existing PNG/GIF
      and Sprite Sheet export results unless the user explicitly exports the
      board through a future feature.

### 18.5 Availability & Verification

- [x] Show/enable Sprite Sheet and 3×3 Grid views only while the project has
      more than one frame. Hide/disable both at one frame, return to Frames
      view if the active mode becomes unavailable, and refresh availability
      immediately after frame add/delete/import/load.
- [ ] Verify repeated view switching preserves pixels, frame order/names,
      layers, durations, current selection, and project dimensions.
- [ ] Verify edits in a sheet cell update only its source frame; verify edits
      in a board cell update that source frame and all its other placements.
      Cover undo/redo, multi-layer compositing, empty cells, duplicate
      placements, and frame reorder/delete.
- [ ] Verify palette click-place and drag-place with mouse, long-press drag
      with touch, cancellation/out-of-board drops, and keyboard operation at
      desktop and mobile widths.
- [ ] Verify one-frame projects hide both modes and that adding a second
      frame enables them; deleting back to one frame returns safely to Frames
      view without losing artwork or board data for surviving frames.
- [x] Run `node --check script.js` and an anonymous page-load check; no
      application errors were reported (WebSim emitted its existing origin warning).
- [ ] Run interactive/browser regressions for frame editing, playback,
      autosave/reload, JSON round-trip, PNG/GIF export, and existing Sprite
      Sheet export after the new views are added.

---

## Summary

- **Round 1 issues identified:** 47 — **fixed:** 47
- **Round 2 issues identified:** 14 — **fixed:** 14
- **Round 3 issues identified:** 68 — **fixed:** 68
- **Round 4 findings:** 30 — **remediation fixed:** 30
- **Phase 16 custom-brush extension tasks:** 33 — **completed:** 33
- **Phase 17 Lospec palette collection tasks:** 4 — **completed:** 4
- **Phase 18 view implementation tasks:** 19 — **implemented:** 19; five interactive checks remain
- **Total issues identified:** 159 — **fixed:** 159

- **Files in deliverable:** `index.html`, `styles.css`, `palettes.js`, `utils.js`, `gifEncoder.js`, `zip.js`, `script.js`, `pixel-worker.js`, `i18n.js`, `manifest.webmanifest`, `service-worker.js`, `icon.svg`, `tasks.md`, `README.md`, `Review.MD`

## Smoke Test Results (Round 3)

Automated headless-browser smoke test (`scripts/smoke_test.py`) confirms:

- Page loads without errors in Chromium (Chrome / Edge engine)
- `window.pixelStudio` initialized
- 24 tool buttons rendered
- 195 bundled palettes available, including the 173-file Lospec collection (superseded: 365 Lospec files, see Phase 22)
- JASC PAL parsing: ✅ `['#ff0000','#00ff00','#0000ff','#ffff00']`
- GIMP GPL parsing: ✅ `['#ff0000','#00ff00','#0000ff']`
- Endesga 32 palette loads 32 colors
- Drawing paints real pixels on the canvas
- All 12 effects execute without errors
- Transforms (flip-h, rotate-90) execute without errors
- Layer add: 1 → 2 layers
- Frame add: 1 → 2 frames
- GIF encoder produces a valid GIF with transparency flag set
- Mobile bottom toolbar visible on 375×667 viewport
- Touch tap activates mobile tool buttons
- File menu dropdown opens on click
- Filters apply without errors
- 0 page errors, 0 console errors

Round 3 specific verification:
- Shape-tool trail fix: line draws 8 pixels (not hundreds)
- Brush size 2: draws exactly 4 pixels (2×2)
- GIF GCE packed byte = 0x01 (transparency flag set)
- Lasso: closes polygon → 441-pixel mask
- Magic Wand: produces selection with pixel mask
- Move tool: 16 pixels move from (1,1)-(4,4) to (18,18)-(21,21); old pos empty
- Copy: clipboard stores 10×10 ImageData
- HSV sliders, recent colors, resize modal, secondary picker all present

---

## Phase 19 — Transform, Skew, Color Select, Loop Preview (v77)

- [x] Floating loop-preview window with start/end frame range, own FPS, zoom, background, drag/resize, live updates.
- [x] Edit → Select Foreground Color (mask selection; outline now follows mask shape for wand/lasso too).
- [x] Transform tool (Q): nearest-neighbour scale/flip/rotate/move, non-destructive session, Enter/Esc.
- [x] Skew tool (K): lossless integer row/column shear.
- [x] Headless Chromium checks: palette preserved, skew lossless, 90° rotation grid-aligned, undo/cancel, handle drag.
- [x] Fix: Transform/Skew handles on the canvas border were unclickable (now kept inside the canvas).
- [x] Transform/Skew options bar is draggable on desktop (double-click to reset), hidden on phones/tablets where each drag commits itself and handles are larger.
- [x] Fix (pre-existing): canvas went blank after a window resize because the scroll area was measured mid-layout; now re-measured via ResizeObserver plus a settle pass.
- [ ] Hands-on touch testing of the new tools and the preview window grip.


---

## Phase 20 — Stable Default Frame Names

- [x] Find why default frame names ("Frame 1", "Frame 2") change when frames are deleted or moved: `getFrameName` derived the default name from the frame's current index.
- [x] Store a stable `defaultNumber` on each frame when it is created (add, duplicate, tween, insert in Frame Manager), so default names no longer depend on position.
- [x] Keep `defaultNumber` through undo/redo snapshots, project save/load, and reorder/delete/move operations.
- [x] Assign `defaultNumber` to older projects and imports that lack it, in their current order, without duplicates.
- [x] Use the stored default name in the timeline, Frame Manager, Go to Frame list, and tile-map export.
- [x] Only custom (user-named) frames keep their names as a separate field; default names are never recalculated from position.
- [x] Hands-on check: delete or drag a middle frame and confirm the other frames keep their default names.

---

## Phase 21 — Review Round 5 Quick Fixes

Source: `Review.MD` → Round 5 (High: stale service-worker cache; Medium: unvalidated imported dimensions).

### Service worker — network-first app shell
- [x] Replace cache-first handling of app code with network-first: HTML, JS, CSS and other same-origin files are fetched fresh and cached as an offline fallback.
- [x] Keep palette files (`/palettes/`) cache-first, since they are large and rarely change.
- [x] Fall back to the cache when the network fails (ignoring query strings, so `?v=` URLs still resolve); navigations fall back to `index.html`.
- [x] Cross-origin requests (Font Awesome CDN) are left to the browser and never cached by the worker.
- [x] Cache writes are held open with `event.waitUntil` and are errors-tolerant, so storage failures never break a page.
- [x] Bump cache name to `pixely-studio-v2.11`; `activate` removes the old cache.
- [x] Precache list now includes `project-guard.js`, `i18n.js`, `palette-extractor.js` and `pixel-worker.js` so the editor works offline after the first visit.

### Import validation — imported project dimensions
- [x] New module `project-guard.js` (`PixelProjectGuard.validate`), loaded before `script.js`, with no dependencies.
- [x] Canvas width and height must be whole numbers from 1 to 4096 (same ceiling as the transform tool).
- [x] Layer count ≤ 64 and frame count ≤ 1000, checked before any canvas is allocated.
- [x] Each frame must be an array, and each cell must be empty, a `data:image/` string, or a legacy pixel array; anything else is refused.
- [x] Total pixel budget across all frames and layers is capped at 128 M pixels (about 512 MB RGBA), which blocks absurd files that would crash the tab.
- [x] `loadProject` validates first, shows a specific toast (e.g. "Project not loaded: the canvas size must be whole numbers from 1 to 4096"), and returns `false` before changing any state.
- [x] `importProject` stops without reporting "Project imported" when a load is refused.
- [x] Node check of 17 cases: 16 matched. The one mismatch was a harness bug (a test input with no fallback canvas, which `loadProject` never sends). Phase 22 turns these into `tests/project-guard.test.js` (19 cases), where all pass.
- [ ] Hands-on check in the Build tab: import a valid project, a corrupted project (e.g. `canvas.width: "abc"`), and a project over the pixel budget; confirm the toasts and that the editor state is unchanged after a refusal.
- [ ] Hands-on check: after a release, reload once and confirm the new `project-guard.js` is used; with the network disabled, confirm the editor still opens from cache.

## Phase 22 — Review Round 5 Remaining Items

Source: `Review.MD` → Round 5 (Medium: palette counts and licensing, no test suite; Low: deprecated meta tag, `.guide-line` focus, unlabelled controls, storage prefixes, version strings, "LosSpec" spelling).

### Palette counts and licensing
- [x] Counted the disk: 365 Lospec `.pal` files in `palettes/lospec/`, matching the 365 entries in `index.json` one-to-one. Three file-backed classic palettes sit at the top of `palettes/`.
- [x] README now says 365 (tree and Lospec collection line). The older counts (159, 173, 181, 195, 351) in earlier phases and Review rounds are history, and are superseded by 365.
- [x] Renamed "LosSpec" to "Lospec" in `palettes.js` labels and comments, and in README. Palette stars are keyed by palette key, not label, so saved stars are unaffected.
- [x] `THIRD-PARTY-NOTICES.md`: new "Lospec palette collection" section. It says Lospec publishes no single licence, that the repository does not record each palette's author or licence, and links each palette's Lospec page. No licence terms were invented.
- [ ] Open: confirm the Lospec licence terms on lospec.com. The three classic palettes (Good Old CGA, Extended Good Old CGA, Amigalike) have no source or licence in the notices. Confirm and add them.

### Test suite
- [x] `tests/` uses Node built-ins only (`node:test`, `node:assert`, `vm`). No `package.json`, since the project has no build step. Run from the project root: `node --test 'tests/*.test.js'` (needs Node 21 or later for the glob).
- [x] `project-guard.test.js`: 19 import-validation cases.
- [x] `palettes.test.js`: manifest matches disk; every `.pal` parses as JASC PAL with hex colours; Lospec spelling; README and notices counts; notices coverage.
- [x] `service-worker.test.js`: every app-shell entry exists; the shell covers index.html's scripts and styles; worker release matches `version.js`; README states the release and file format.
- [x] `html.test.js`: deprecated meta tag is paired; referenced local files exist; every form control has an accessible name (a static check of index.html).
- [x] `styles.test.js`: `.guide-line` keeps a visible focus style.
- [x] `storage.test.js`: storage keys use the `pixelcraft_` prefix, apart from listed legacy fallbacks; `readPref` migration runs the real function from `script.js`.
- Limits: the tests read source and pure modules. They do not drive the editor UI, and they do not check controls built at runtime.

### Low items
- [x] Deprecated meta tag: added `mobile-web-app-capable` next to `apple-mobile-web-app-capable`, which stays for iOS.
- [x] `.guide-line` focus: removed `outline: none` and added a `:focus-visible` outline (2px, #ffb000).
- [x] Unlabelled controls: the manual check found five hidden file inputs with no accessible name (`effects-stack-import-file`, `apply-map-file`, `hidden-file-input`, `import-reference`, `import-brush`). They now have `aria-label`s. The visible controls were already labelled, by wrapping `<label>` or `aria-label`.
- [x] Storage prefixes: `pixely_xform_bar` and `pixely_loop_preview` are now `pixelcraft_xform_bar` and `pixelcraft_loop_preview`. `readPref` moves a saved value from the old key once, so a saved bar position or loop-preview window survives.
- [x] Version strings: `version.js` holds app 2.11 and project format 2.3. `buildProjectData` and README read them from there. `service-worker.js` has `APP_VERSION` and a test keeps it equal to `version.js`. `about.yaml` (v76) and the phase labels in this file are separate labels and are unchanged.
- [ ] Hands-on check in the Build tab: a bar position and loop-preview window saved before this change still apply after the first load.

### Verification
- [x] `node --check` on the changed JS files.
- [x] `node --test 'tests/*.test.js'`: 37 of 37 pass.
- [x] Phase 21's one harness mismatch is fixed in `tests/project-guard.test.js`; all 19 cases pass.
- [x] Phase 22 review follow-up: `index.html` loads the 58 `js/app/NN-*.js` modules in place of `script.js`, and `script.js` is removed (see the section below).

## Phase 23 — Remix review (rxjfi15ate0yrdkttbci v7)

Source: remix by @feather, reviewed against this project. Items are the eight tasks the user selected. Status is recorded here; `Review.MD` is unchanged.

### Task 1 — Font Awesome licence and vendoring
- [x] Vendored Font Awesome Free 6.0.0 under `vendor/fontawesome/`: `LICENSE.txt` (official, 7427 bytes), `css/all.min.css` (official, 89220 bytes) and the eight webfonts (TTF and WOFF2). The remix ships the same CSS and font files but a condensed `LICENSE.txt` (1548 bytes); the official full licence text was kept.
- [x] `index.html` loads `vendor/fontawesome/css/all.min.css`. The CDN links are removed, so the app makes no CDN request for icons.
- [x] `service-worker.js` precaches the local CSS and the four WOFF2 files.
- [x] `THIRD-PARTY-NOTICES.md` has a `Font Awesome Free 6.0.0` section: icons CC BY 4.0, fonts SIL OFL 1.1, code MIT.
- [ ] Not verified in a browser: that icons render with the CDN blocked. Check in the Build tab.

### Task 2 — Split `script.js` into `js/app/`
- [x] 58 modules `js/app/01-constants.js` … `js/app/58-boot.js`. Compared with the old `script.js` in order: the only differences are the header comment, the wrapper (`(function (global) {` becomes `var global = window;`) and the closing IIFE line. Every module keeps `'use strict'`.
- [x] `script.js` removed. `index.html`, the service worker precache, the README (lines 29 and 234) and the `version.js` header now refer to `js/app/`.
- [x] `npm test`: 38 of 38 pass.
- [x] Page check of the preview: no console output or errors.
- Note: `tests/service-worker.test.js`, `tests/storage.test.js` and `tests/html.test.js` now read `js/app/` via the remix's `tests/helpers.js` `readApp()`.

### Task 3 — GIF encoder LZW code width
- [x] `gifEncoder.js`: the code-size increase now uses `nextCode > (1 << codeSize) && codeSize < 12`. Before, `>=` wrote a stream that Pillow rejected ("broken data stream") at 4, 40 and 256 colours on two 64×64 frames. The fixed output decodes in Pillow.
- [x] Not yet checked: pixel-exact output against the source frames. Only decoding was verified.

### Task 4 — Service worker
- [x] Took the remix strategy and precache list: network-first for app code, cache-first for palettes, and cross-origin requests pass through. The cache name is `pixely-studio-v` + `APP_VERSION`.
- [x] `APP_VERSION` is `2.12`, not the remix's `2.13`. `version.js` is also `2.12`, and the README states 2.12. (Superseded below: the release is now 2.13.)
- [x] Cache refresh for all users: `APP_VERSION`, `version.js` and the README are now 2.13 (the project file format stays 2.3). The cache name `pixely-studio-v2.13` differs from the old one, so each browser installs the new service worker, precaches the new shell, and its activate step deletes the old cache. Tests: 38 of 38 pass.
- [x] Precache entries exist on disk. `palettes/lospec/` is a dynamic prefix that the worker builds from `index.json`, not a file.

### Task 5a — Logcabin palette
- [x] No change. `palettes/lospec/logcabin.pal` is already in the Lospec collection and in `index.json`. The remix copy in `uploads/logcabin.pal` has the same colour set. Nothing in the code reads `uploads/`, so the copy is not added.

### Task 5b — Fork test changes
- [x] Took the four differing test files: `tests/helpers.js`, `tests/html.test.js`, `tests/service-worker.test.js`, `tests/storage.test.js`. The test count is 38 and all pass.
- Not taken: the remix's `CHAT-NOTES.md` (the remixer's chat log) and the 17 `uploads/*.pal` files, which nothing references.

### Task 6 — Lospec palette licence
- [ ] Still open. The site does not state a palette licence in the pages checked: `/credits` (only the Noun Project icon credit), `/about`, the terms of service (website and comment terms only) and `/palette-list/aap-64` (author only). `/branding` returns 404. The `endesga-32` page has not been fully read.
- No licence has been inferred. The notices section (Phase 22) still says Lospec publishes no single licence.

### Task 7 — Palette counts
- [x] 385 `.pal` files: 365 in `palettes/lospec/` (matching `index.json`), 3 classic in `palettes/`, 17 in `uploads/` (not loaded by the app).
- [x] Removed the duplicate hard-coded "Endesga 32 (Lospec)" and "Endesga 16 (Lospec)" entries from `palettes.js`. Their colour sets were identical to `palettes/lospec/endesga-32.pal` and `endesga-16.pal`, and those files still load through `index.json`, so the picker shows each once, as "Endesga 32" and "Endesga 16" (key `lospec_endesga_32`, which the gallery defaults use). The other nine hard-coded Lospec entries are unchanged. `activePaletteKey` resets to `default` on startup, so no saved key can point at a missing palette; a saved star for `endesga32` or `endesga16` is now unused. `npm test`: 38 of 38 pass.
  - Open: `vinik24` appears in `index.json` but not among the hard-coded entries. Not changed.

### Task 8 — Build tab checks
- [x] (a) Loop preview: a window saved under `pixely_loop_preview` (position 50,60, 400×400, zoom 4) moved to `pixelcraft_loop_preview` when the window was opened; the old key was removed and the window restored at 50,60. The transform bar's `pixely_xform_bar` migration is built the same way (`readPref`) but was not checked, because the bar is only built while a transform is active.
- [x] (b) In the Build tab preview, through `#import-project`: a canvas width of 5000 and a width of "abc" were both refused with "Project not loaded: the canvas size must be whole numbers from 1 to 4096", and the canvas sizes did not change. The layer, frame and pixel-budget cases are covered by `tests/project-guard.test.js`, not by the browser.

## Phase 24 — Licence: MIT

- [x] Added `LICENSE` (MIT, full standard text) with the copyright line supplied by the maintainer: "Copyright (c) 2026, Raymond Curtis Dukes, based on the CC0 public domain project of same name by Raymond Curtis Dukes with some updates by WebSim user @feather. The CC0 project was started in 2024 or early 2025, having several forks and project histories as recorded on WebSim.com".
- [x] README: new "License" section (MIT; earlier releases were CC0; bundled third-party material keeps its own licence, and the Lospec collection is still unconfirmed). `package.json` has `"license": "MIT"`.
- [x] `THIRD-PARTY-NOTICES.md` is unchanged. Its Image Palettizer Pro (MIT), Font Awesome and Lospec entries still apply.
- Not changed: the app release stays 2.13 (the licence files are not in the app shell, so the cache does not need a new release). Earlier CC0 releases keep the CC0 terms they were published under.
- [x] Last CC0 version recorded as WebSim project v95, in `LICENSE`, the README and the About dialog.
- [x] File menu → About opens the existing About dialog (the Help menu's About still works). The dialog now has a License block: the MIT and CC0 line, the WebSim project link (`https://websim.com/@RaymondDukes706/pixely-studio`), the Patreon link (`https://www.patreon.com/cw/RaymondDukes`) and a link to `LICENSE`. The block is static HTML outside `#about-details`, so it still shows if `about.yaml` fails to load.
- Not done: the app release is still 2.13, so existing caches will not be replaced for this change until the release is bumped.
- [x] About dialog version: `about.yaml` `version` changed from `v76` to `v96`, then to `v99`.
- [x] Copyright line uses © in place of (c) in `LICENSE` and the About dialog. About dialog version set to `v100`, `last_changed` to `2026/12/10`. The About dialog's social links now sit on one line (wrapping only if the dialog is too narrow).
- [x] MIT licence text: `LICENSE` now holds the copyright line, the CC0 and link lines, and the MIT text exactly as supplied. The About dialog also shows the MIT text in a scrollable block under its licence lines. The dialog reads this file on open (no cache), so the new value shows without a release bump. `last_changed` is unchanged.
- `npm test`: 38 of 38 pass.

