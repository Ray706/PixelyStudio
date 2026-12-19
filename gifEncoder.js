/* ============================================================
   gifEncoder.js - Minimal GIF89a encoder (v2.1)
   Exposes `GIFEncoder` on `window`.
   Vanilla JS, no build, no dependencies.

   v2.1 fix: proper transparency support via a reserved palette
   slot + the Graphic Control Extension transparent-color flag.
   ============================================================ */

(function (global) {
    'use strict';

    var TRANSPARENT_INDEX = 255; // reserved palette slot

    // ---------- Median-cut color quantizer with transparency ----------
    function quantize(imageData, maxColors) {
        var data = imageData.data;
        // Build a frequency map keyed by packed RGB
        var freq = {};
        var hasTransparent = false;
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) { hasTransparent = true; continue; }
            var packed = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
            freq[packed] = (freq[packed] || 0) + 1;
        }
        // Sort colors by frequency (most popular first)
        var arr = Object.keys(freq).map(function (k) {
            var p = parseInt(k, 10);
            return [((p >> 16) & 0xff), ((p >> 8) & 0xff), (p & 0xff), freq[k]];
        });
        arr.sort(function (a, b) { return b[3] - a[3]; });

        // Reserve one slot for transparent if needed
        var paletteLimit = hasTransparent ? maxColors - 1 : maxColors;
        var palette = arr.slice(0, paletteLimit).map(function (c) {
            return [c[0], c[1], c[2]];
        });
        // Pad to maxColors
        while (palette.length < maxColors) palette.push([0, 0, 0]);
        // If transparent needed, the LAST slot (index 255) is reserved
        if (hasTransparent) {
            palette[TRANSPARENT_INDEX] = [0, 0, 0]; // transparent "color"
        }
        return { palette: palette, hasTransparent: hasTransparent };
    }

    // Quantize the complete animation so transparency and representative
    // colors are known before any frame is indexed. A palette built from only
    // frame 0 cannot represent a transparent pixel introduced later.
    function quantizeFrames(frames, maxColors) {
        var freq = {};
        var hasTransparent = false;
        for (var f = 0; f < frames.length; f++) {
            var data = frames[f].pixels;
            for (var i = 0; i < data.length; i += 4) {
                if (data[i + 3] === 0) {
                    hasTransparent = true;
                    continue;
                }
                var packed = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
                freq[packed] = (freq[packed] || 0) + 1;
            }
        }
        var arr = Object.keys(freq).map(function (k) {
            var p = parseInt(k, 10);
            return [((p >> 16) & 0xff), ((p >> 8) & 0xff), (p & 0xff), freq[k]];
        });
        arr.sort(function (a, b) { return b[3] - a[3]; });
        var paletteLimit = hasTransparent ? maxColors - 1 : maxColors;
        var palette = arr.slice(0, paletteLimit).map(function (c) {
            return [c[0], c[1], c[2]];
        });
        while (palette.length < maxColors) palette.push([0, 0, 0]);
        if (hasTransparent) palette[TRANSPARENT_INDEX] = [0, 0, 0];
        return { palette: palette, hasTransparent: hasTransparent };
    }

    // Build a 32-bit → index lookup table for O(1) exact matches,
    // falling back to nearest-neighbor for unmapped colors.
    function buildLookup(palette, hasTransparent) {
        // Use a plain object for sparse storage
        var exact = Object.create(null);
        for (var i = 0; i < palette.length; i++) {
            if (hasTransparent && i === TRANSPARENT_INDEX) continue;
            var p = palette[i];
            var key = (p[0] << 16) | (p[1] << 8) | p[2];
            if (exact[key] === undefined) exact[key] = i;
        }
        return {
            exact: exact,
            find: function (r, g, b) {
                var key = (r << 16) | (g << 8) | b;
                if (exact[key] !== undefined) return exact[key];
                // Nearest-neighbor fallback
                var best = 0, bestDist = Infinity;
                for (var j = 0; j < palette.length; j++) {
                    if (j === TRANSPARENT_INDEX && hasTransparent) continue;
                    var p = palette[j];
                    var dr = r - p[0], dg = g - p[1], db = b - p[2];
                    var d = dr * dr + dg * dg + db * db;
                    if (d < bestDist) { bestDist = d; best = j; }
                }
                return best;
            }
        };
    }

    // ---------- Bit writer ----------
    function BitWriter() {
        this.bytes = [];
        this.bitBuf = 0;
        this.bitCount = 0;
    }
    BitWriter.prototype.writeBits = function (value, bits) {
        this.bitBuf |= (value << this.bitCount);
        this.bitCount += bits;
        while (this.bitCount >= 8) {
            this.bytes.push(this.bitBuf & 0xff);
            this.bitBuf >>= 8;
            this.bitCount -= 8;
        }
    };
    BitWriter.prototype.flush = function () {
        if (this.bitCount > 0) {
            this.bytes.push(this.bitBuf & 0xff);
            this.bitBuf = 0;
            this.bitCount = 0;
        }
    };

    // ---------- LZW encoder for GIF ----------
    function lzw(pixels, colorCount) {
        var clearCode = colorCount;
        var endCode = colorCount + 1;
        var nextCode = colorCount + 2;
        var codeSize = Math.max(2, Math.ceil(Math.log2(colorCount + 2)));
        var dict = {};
        for (var i = 0; i < colorCount; i++) dict[String.fromCharCode(i)] = i;

        var writer = new BitWriter();
        writer.writeBits(clearCode, codeSize);

        var prefix = '';
        for (var j = 0; j < pixels.length; j++) {
            var c = String.fromCharCode(pixels[j]);
            var combined = prefix + c;
            if (dict[combined] !== undefined) {
                prefix = combined;
            } else {
                writer.writeBits(dict[prefix], codeSize);
                if (nextCode < 4096) {
                    dict[combined] = nextCode++;
                    // The decoder adds each entry one code later than we do, so
                    // widen only once the newest code no longer fits.
                    if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
                } else {
                    writer.writeBits(clearCode, codeSize);
                    dict = {};
                    for (var k = 0; k < colorCount; k++) dict[String.fromCharCode(k)] = k;
                    nextCode = colorCount + 2;
                    codeSize = Math.max(2, Math.ceil(Math.log2(colorCount + 2)));
                }
                prefix = c;
            }
        }
        if (prefix !== '') writer.writeBits(dict[prefix], codeSize);
        writer.writeBits(endCode, codeSize);
        writer.flush();
        return writer.bytes;
    }

    // ---------- GIFEncoder ----------
    function GIFEncoder() {
        this.width = 0;
        this.height = 0;
        this.frames = [];
        this.delay = 100;
        this.repeat = 0;
        this.paletteInfo = null; // { palette, hasTransparent, lookup }
        this._out = [];
    }

    GIFEncoder.prototype.setRepeat = function (r) { this.repeat = r; };
    GIFEncoder.prototype.setDelay = function (ms) { this.delay = ms; };
    GIFEncoder.prototype.setSize = function (w, h) { this.width = w; this.height = h; };

    GIFEncoder.prototype.start = function () {
        this._out = [];
        this._writeString('GIF89a');
    };

    GIFEncoder.prototype.addFrame = function (ctx) {
        var w = ctx.canvas.width, h = ctx.canvas.height;
        var imageData = ctx.getImageData(0, 0, w, h);
        this.addFrameData(imageData.data, w, h);
    };

    GIFEncoder.prototype.addFrameData = function (pixels, w, h) {
        if (!this.width) { this.width = w; this.height = h; }
        // Keep a copy until finish() so the palette is built from every
        // frame, including transparent pixels introduced after frame 0.
        this.frames.push({
            pixels: new Uint8ClampedArray(pixels),
            width: w,
            height: h,
            delay: this.delay
        });
    };

    GIFEncoder.prototype.finish = function () {
        if (!this.width || !this.height) { this.width = 1; this.height = 1; }
        if (!this.paletteInfo && this.frames.length) {
            var q = quantizeFrames(this.frames, 256);
            this.paletteInfo = {
                palette: q.palette,
                hasTransparent: q.hasTransparent,
                lookup: buildLookup(q.palette, q.hasTransparent)
            };
        }
        if (!this.paletteInfo) {
            this.paletteInfo = {
                palette: [[0, 0, 0]],
                hasTransparent: false,
                lookup: buildLookup([[0, 0, 0]], false)
            };
        }
        var palette = this.paletteInfo.palette;
        var hasTransparent = this.paletteInfo.hasTransparent;

        this._out = [];
        this._writeString('GIF89a');
        this._writeShort(this.width);
        this._writeShort(this.height);

        var paletteSize = palette.length;
        var gctSize = Math.max(0, Math.ceil(Math.log2(paletteSize)) - 1);
        var gctFlag = 1;
        // packed: GCT flag | color resolution | sort | GCT size
        this._out.push(0xf0 | (gctSize << 4) | gctSize);
        this._out.push(TRANSPARENT_INDEX); // background color index (transparent)
        this._out.push(0); // pixel aspect ratio

        var tableLen = 1 << (gctSize + 1);
        for (var i = 0; i < tableLen; i++) {
            var c = palette[i] || [0, 0, 0];
            this._out.push(c[0], c[1], c[2]);
        }

        // Netscape Application Block (looping)
        if (this.repeat >= 0) {
            this._out.push(0x21, 0xff);
            // Application extensions begin with the identifier length.
            // Omitting it makes decoders consume the rest of the file as
            // application data, so the image appears blank or broken.
            this._out.push(11);
            this._writeString('NETSCAPE2.0');
            this._out.push(3, 1);
            this._writeShort(this.repeat & 0xffff);
            this._out.push(0);
        }

        for (var f = 0; f < this.frames.length; f++) {
            var frame = this.frames[f];
            var pixels = frame.pixels;
            var indices = new Uint8Array(frame.width * frame.height);
            var frameHasTransparent = false;
            for (var p = 0, j = 0; p < pixels.length; p += 4, j++) {
                if (pixels[p + 3] === 0 && hasTransparent) {
                    indices[j] = TRANSPARENT_INDEX;
                    frameHasTransparent = true;
                } else {
                    indices[j] = this.paletteInfo.lookup.find(
                        pixels[p], pixels[p + 1], pixels[p + 2]
                    );
                }
            }
            // Graphic Control Extension — transparency is per frame. This
            // prevents an opaque frame from unnecessarily carrying the flag,
            // while preserving transparent pixels in any later frame.
            // packed: disposal method (2 = restore to background so each
            // frame clears the previous one) | user input=0 | transp. flag
            var dispose = 2;
            var gcePacked = (dispose << 2) | (frameHasTransparent ? 0x01 : 0x00);
            this._out.push(0x21, 0xf9, 4);
            this._out.push(gcePacked);
            // Delay is stored in 1/100-second (centisecond) units. `this.delay`
            // is in milliseconds, so convert here.
            this._writeShort(Math.max(1, Math.round(frame.delay / 10)));
            this._out.push(frameHasTransparent ? TRANSPARENT_INDEX : 0);
            this._out.push(0); // block terminator

            // Image Descriptor
            this._out.push(0x2c);
            this._writeShort(0);
            this._writeShort(0);
            this._writeShort(this.width);
            this._writeShort(this.height);
            this._out.push(0x00); // no local color table

            var minCodeSize = Math.max(2, gctSize + 1);
            this._out.push(minCodeSize);
            var compressed = lzw(indices, 1 << (gctSize + 1));
            var pos = 0;
            while (pos < compressed.length) {
                var chunk = compressed.slice(pos, pos + 255);
                this._out.push(chunk.length);
                for (var k = 0; k < chunk.length; k++) this._out.push(chunk[k]);
                pos += 255;
            }
            this._out.push(0);
        }

        this._out.push(0x3b);
    };

    GIFEncoder.prototype._writeString = function (s) {
        for (var i = 0; i < s.length; i++) this._out.push(s.charCodeAt(i) & 0xff);
    };
    GIFEncoder.prototype._writeShort = function (v) {
        this._out.push(v & 0xff, (v >> 8) & 0xff);
    };

    GIFEncoder.prototype.stream = function () {
        var bytes = this._out;
        return {
            bytes: bytes,
            getData: function () { return bytes; },
            getBytes: function () { return bytes; }
        };
    };

    global.GIFEncoder = GIFEncoder;

})(typeof window !== 'undefined' ? window : this);
