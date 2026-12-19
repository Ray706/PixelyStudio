/* Pixely Studio: constants. Part 1 of 58; load order matters. */
'use strict';
/* ============================================================
   Pixely Studio main application (v2.2 + v77 features)
   Vanilla JS, no modules, no build step. Split across js/app/.
   Loaded as a classic <script> after palettes.js, utils.js,
   and gifEncoder.js.

   Architecture:
   - Single PixelArtStudio class with clear sections.
   - Layer model: each (frame, layer) pair stays at native resolution;
     the viewport composites only its visible section into the display canvases.
   - High zoom: section-sized display buffers are replaced as the user scrolls,
     while edits are written directly to the native layer canvases.
   - History: complete project snapshots so undo/redo can move between
     edits made on different frames and layers without mixing their data.
   - Pointer Events: one code path handles mouse, touch, and pen,
     with two-finger pinch-to-zoom for touch.
   - Selection model: this.selection = {x,y,w,h} bounding box;
     this.selectionMask = Uint8Array (1 = inside) for lasso/wand.
   ============================================================ */

var global = window;

    // Read a saved preference. If only the pre-rename key exists, copy it
    // to the current key once and drop the old one.
    function readPref(storage, key, legacyKey) {
        var value = storage.getItem(key);
        if (value !== null || !legacyKey) return value;
        var legacy = storage.getItem(legacyKey);
        if (legacy !== null) {
            storage.setItem(key, legacy);
            storage.removeItem(legacyKey);
        }
        return legacy;
    }

    var U = global.PixelUtils;
    var PP = global.PixelPalettes;
    var PaletteExtractor = global.PixelPaletteExtractor;

    // ---------- Named constants (no magic numbers) ----------
    var MAX_ZOOM = 64; // 6400%; display buffers are limited to the viewport section
    var MIN_ZOOM = 1;
    var ACTUAL_SIZE_ZOOM = 1;
    var OVERLAY_MAX_PX = 5000000; // bounds the selection overlay to about 20 MB
    var MIN_MARQUEE_ZOOM_SIZE = 16;
    var DEFAULT_FPS = 12;
    var AUTOSAVE_MS = 30000;
    var DEFAULT_HISTORY = 50;
    var MAX_HISTORY_BYTES = 32 * 1024 * 1024;
    var SPRAY_BASE_DENSITY = 20;
    var SPRAY_RADIUS_MULT = 2;
    var POSTERIZE_DEFAULT_LEVELS = 4;
    var PIXELATE_DEFAULT_BLOCK = 2;
    var SHADOW_OFFSET = 1;
    var GLOW_OPACITY = 0.4;
    var EDGE_DETECT_THRESHOLD = 50;
    var TINT_CACHE_MAX = 16;
    var RECENT_COLORS_MAX = 12;
    var LONG_PRESS_MS = 500;
    var LONG_PRESS_MOVE_THRESHOLD = 4;
    var REFERENCE_OPACITY = 0.3;
    var PINCH_MIN_DISTANCE = 10;
    var MARCHING_ANTS_FPS = 6;
    var MARCHING_ANTS_FRAME_MS = 1000 / MARCHING_ANTS_FPS;
    var TRANSPARENT_PALETTE_INDEX = 255; // last slot reserved
    var TRANSPARENT = 'transparent'; // sentinel color for the palette swatch
    var PIXEL_JOB_CHUNK_ROWS = 12;
    var PIXEL_JOB_PROGRESS_MIN = 50000;
    var BRUSH_MIN_SIZE = 1;
    var BRUSH_MAX_SIZE = 512;
    var BRUSH_DEFAULT_SIZE = 16;
    var BRUSH_DEFAULT_FRAME_DURATION = 100;
    var RAMP_MIN_KEY_COLORS = 2;
    var RAMP_MAX_KEY_COLORS = 16;
    var DEFAULT_PALETTE_EXTRACT_COLORS = 64;
    var MIN_PALETTE_EXTRACT_COLORS = 1;
    var MAX_PALETTE_EXTRACT_COLORS = 256;
    var DEFAULT_LAYER_COLOR = '#3498db';
    var DEFAULT_PALETTE_SHAPE_LIGHTNESS_RANGES = [
        { min: 0, max: 0.25, target: 0.125 },
        { min: 0.25, max: 0.5, target: 0.375 },
        { min: 0.5, max: 0.75, target: 0.625 },
        { min: 0.75, max: 1, target: 0.875 }
    ];
    var DEFAULT_PALETTE_SHAPE_CHROMA_RANGES = [
        { min: 0, max: 0.1, target: 0.05 },
        { min: 0.1, max: 0.2, target: 0.15 },
        { min: 0.2, max: 0.3, target: 0.25 },
        { min: 0.3, max: 0.4, target: 0.35 }
    ];

    // Keep every palette-conversion workflow on the same dithering catalog.
    // These values are consumed by Import Image, Open Image, Apply Current
    // Palette, and Scale Canvas. Keeping the catalog here prevents one modal
    // from silently falling behind when a new algorithm is added.
    var PALETTE_DITHER_OPTIONS = [
        { value: 'none', label: 'None' },
        { value: 'bayer4', label: 'Bayer 4×4' },
        { value: 'bayer8', label: 'Bayer 8×8' },
        { value: 'error-diffusion', label: 'Smooth Error Diffusion' },
        { value: 'floyd-steinberg', label: 'Floyd-Steinberg' },
        { value: 'atkinson', label: 'Atkinson' },
        { value: 'jarvis-judice-ninke', label: 'Jarvis-Judice-Ninke' },
        { value: 'stucki', label: 'Stucki' },
        { value: 'burkes', label: 'Burkes' },
        { value: 'sierra', label: 'Sierra' },
        { value: 'sierra-lite', label: 'Sierra Lite' }
    ];

    var PALETTE_DITHER_SELECTOR = '[data-dither-control]';

    function normalizeLayerColor(value) {
        var color = String(value == null ? '' : value).trim();
        return /^#[0-9a-f]{6}$/i.test(color) ? color : DEFAULT_LAYER_COLOR;
    }

    // Quote/escape a string for use as a YAML plain scalar.
    function yamlScalar(value) {
        var s = String(value == null ? '' : value);
        if (/[\n\r:#'"]/.test(s) || s !== s.trim() || /^[\s\-?]/.test(s) || /^[0-9]/.test(s)) {
            if (s.indexOf('"') >= 0) return "'" + s.replace(/'/g, "''") + "'";
            return "'" + s + "'";
        }
        return s;
    }

    // The exporter writes a deliberately small YAML dialect. Keep the
    // importer dependency-free, but accept quoted names and optional per-frame
    // width/height fields so hand-edited metadata remains useful.
    function parseYamlScalar(value) {
        var raw = String(value == null ? '' : value).trim();
        if (!raw) return '';
        if (raw.charAt(0) === '"' && raw.charAt(raw.length - 1) === '"') {
            try { return JSON.parse(raw); } catch (err) { return raw.substring(1, raw.length - 1); }
        }
        if (raw.charAt(0) === "'" && raw.charAt(raw.length - 1) === "'") {
            return raw.substring(1, raw.length - 1).replace(/''/g, "'");
        }
        if (/^(true|false)$/i.test(raw)) return raw.toLowerCase() === 'true';
        if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(raw)) return Number(raw);
        return raw;
    }

    function removeYamlComment(value) {
        var quote = null;
        for (var i = 0; i < value.length; i++) {
            var ch = value.charAt(i);
            if ((ch === '"' || ch === "'") && (!i || value.charAt(i - 1) !== '\\')) {
                if (!quote) quote = ch;
                else if (quote === ch) quote = null;
            } else if (ch === '#' && !quote && (i === 0 || /\s/.test(value.charAt(i - 1)))) {
                return value.substring(0, i).trim();
            }
        }
        return value.trim();
    }

    function parseSpriteSheetYaml(text) {
        var metadata = { frames: [] };
        var inFrames = false;
        var current = null;
        String(text || '').replace(/\r/g, '').split('\n').forEach(function (line) {
            var content = removeYamlComment(line);
            if (!content) return;
            var indent = (line.match(/^\s*/) || [''])[0].length;
            var listMatch = content.match(/^-\s*(.*)$/);
            if (listMatch && indent >= 2) {
                if (current) metadata.frames.push(current);
                current = {};
                content = listMatch[1].trim();
                if (!content) return;
            }
            var pair = content.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
            if (!pair) return;
            var key = pair[1];
            var value = parseYamlScalar(pair[2]);
            if (indent >= 2 && (inFrames || current)) {
                if (!current) current = {};
                current[key] = value;
            } else if (key === 'frames') {
                inFrames = true;
            } else {
                metadata[key] = value;
            }
        });
        if (current) metadata.frames.push(current);
        return metadata;
    }
