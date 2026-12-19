/* ============================================================
   project-guard.js - Validates imported project JSON before any
   canvas is allocated. Exposes `PixelProjectGuard` on `window`.
   Classic <script>, no build step, works from file://.

   Limits are safety ceilings, not editing limits: they stop absurd
   or corrupted files from exhausting memory and crashing the tab.
   ============================================================ */

(function (global) {
    'use strict';

    var MAX_DIMENSION = 4096;            // matches the transform tool's size cap
    var MAX_LAYERS = 64;
    var MAX_FRAMES = 1000;
    var MAX_PIXEL_BUDGET = 128 * 1024 * 1024; // pixels across all layer canvases (~512 MB RGBA)
    var DATA_URL_PREFIX = 'data:image/';

    function isWholeNumberInRange(value, min, max) {
        return typeof value === 'number' && isFinite(value) &&
            value % 1 === 0 && value >= min && value <= max;
    }

    function fail(message) {
        return { ok: false, error: message };
    }

    // `fallbackCanvas` supplies the current size for legacy files without a canvas block.
    function validate(data, fallbackCanvas) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
            return fail('the file is not a project');
        }

        var canvas = data.canvas || fallbackCanvas;
        if (!canvas) return fail('the canvas size is missing');
        if (!isWholeNumberInRange(canvas.width, 1, MAX_DIMENSION) ||
            !isWholeNumberInRange(canvas.height, 1, MAX_DIMENSION)) {
            return fail('the canvas size must be whole numbers from 1 to ' + MAX_DIMENSION);
        }

        if (data.layers != null) {
            if (!Array.isArray(data.layers)) return fail('the layer list is malformed');
            if (data.layers.length > MAX_LAYERS) return fail('the project has more than ' + MAX_LAYERS + ' layers');
        }

        var frameCount = 1;
        var layerCount = Array.isArray(data.layers) ? data.layers.length : 0;
        if (data.frames != null) {
            if (!Array.isArray(data.frames)) return fail('the frame list is malformed');
            if (data.frames.length > MAX_FRAMES) return fail('the project has more than ' + MAX_FRAMES + ' frames');
            frameCount = Math.max(1, data.frames.length);
            for (var f = 0; f < data.frames.length; f++) {
                var frame = data.frames[f];
                if (!Array.isArray(frame)) return fail('frame ' + (f + 1) + ' is malformed');
                if (frame.length > MAX_LAYERS) return fail('frame ' + (f + 1) + ' has more than ' + MAX_LAYERS + ' layers');
                layerCount = Math.max(layerCount, frame.length);
                for (var l = 0; l < frame.length; l++) {
                    var cell = frame[l];
                    var isLegacyPixels = Array.isArray(cell);
                    var isPng = typeof cell === 'string' && cell.indexOf(DATA_URL_PREFIX) === 0;
                    if (cell != null && !isLegacyPixels && !isPng) {
                        return fail('frame ' + (f + 1) + ', layer ' + (l + 1) + ' holds unreadable image data');
                    }
                }
            }
        }

        layerCount = Math.max(1, layerCount);
        var pixels = frameCount * layerCount * canvas.width * canvas.height;
        if (pixels > MAX_PIXEL_BUDGET) {
            return fail('the project is too large to open safely in this browser');
        }

        return { ok: true };
    }

    global.PixelProjectGuard = {
        validate: validate,
        MAX_DIMENSION: MAX_DIMENSION,
        MAX_PIXEL_BUDGET: MAX_PIXEL_BUDGET
    };
})(window);
