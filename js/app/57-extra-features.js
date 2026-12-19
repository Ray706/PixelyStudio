/* Pixely Studio: extra features. Part 57 of 58; load order matters. */
'use strict';

    // ============================================================
    //  v77 ADDITIONS
    //   1. Select Foreground Color (Edit menu)
    //   2. Transform + Skew tools (nearest-neighbour only, palette-safe)
    //   3. Floating loop-preview window (start frame -> end frame)
    //
    //  Existing prototype methods are wrapped (not edited) wherever a
    //  hook is needed, so the original method bodies stay untouched.
    // ============================================================
    (function installV77Features() {
        var P = PixelArtStudio.prototype;

        function el(tag, className, text) {
            var node = document.createElement(tag);
            if (className) node.className = className;
            if (text !== undefined && text !== null) node.textContent = text;
            return node;
        }

        function wrap(name, fn) {
            var original = P[name];
            if (typeof original !== 'function') return;
            P[name] = function () {
                return fn.call(this, original, Array.prototype.slice.call(arguments));
            };
        }

        // ----------------------------------------------------------
        //  1. SELECT FOREGROUND COLOR
        // ----------------------------------------------------------
        // Selects every pixel on the ACTIVE layer whose color matches the
        // foreground swatch (exact RGB match, any non-zero alpha). If the
        // foreground is the transparent swatch, every fully transparent
        // pixel is selected instead. The result replaces the selection and
        // is stored as a bounding box + pixel mask, exactly like the Magic
        // Wand, so Move / Fill / Cut / Copy / Delete all respect it.
        P.selectPixelsOfPrimaryColor = function () {
            if (this.xform) this.finishXform(true);
            var ctx = this.getLayerCtx();
            if (!ctx) return;
            var w = this.width, h = this.height;
            var wantClear = this._isTransparent(this.primaryColor);
            var hex = String(this.primaryColor || '');
            if (!wantClear && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) {
                this.showToast('The foreground color is not a solid swatch color', 'warning');
                return;
            }
            var rgb = wantClear ? null : U.hexToRgb(hex);
            var data = ctx.getImageData(0, 0, w, h).data;
            var hits = new Uint8Array(w * h);
            var minX = w, minY = h, maxX = -1, maxY = -1, count = 0;
            for (var y = 0; y < h; y++) {
                for (var x = 0; x < w; x++) {
                    var i = (y * w + x) * 4;
                    var match = wantClear
                        ? data[i + 3] === 0
                        : (data[i + 3] > 0 && data[i] === rgb[0] && data[i + 1] === rgb[1] && data[i + 2] === rgb[2]);
                    if (!match) continue;
                    hits[y * w + x] = 1;
                    count++;
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
            var label = wantClear ? 'transparent' : hex.toLowerCase();
            if (!count) {
                this.showToast('No pixels of ' + label + ' on this layer', 'info');
                return;
            }
            var bw = maxX - minX + 1, bh = maxY - minY + 1;
            var mask = new Uint8Array(bw * bh);
            for (var yy = 0; yy < bh; yy++) {
                for (var xx = 0; xx < bw; xx++) {
                    mask[yy * bw + xx] = hits[(minY + yy) * w + (minX + xx)];
                }
            }
            this.selection = { x: minX, y: minY, w: bw, h: bh };
            this.selectionMask = (count === bw * bh) ? null : mask;
            this.selectionPoints = null;
            this.marchingAntsOffset = 0;
            this.marchingAntsPaused = false;
            this.drawSelectionOverlay();
            this.showToast('Selected ' + count + ' pixel' + (count === 1 ? '' : 's') + ' of ' + label, 'success');
        };

        // Mask outline + tint used by drawSelectionOverlay so that wand,
        // lasso and color selections show their real shape (not just the
        // bounding box). Cached per mask object.
        P.getSelectionMaskOutline = function () {
            var s = this.selection, m = this.selectionMask;
            if (!s || !m || m.length !== s.w * s.h || s.w * s.h > 1500000) return null;
            var c = this._maskOutlineCache;
            if (c && c.mask === m && c.w === s.w && c.h === s.h) return c;
            var w = s.w, h = s.h;
            function on(x, y) { return x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1; }
            var path = new Path2D();
            var x, y, start;
            for (y = 0; y <= h; y++) {
                start = -1;
                for (x = 0; x <= w; x++) {
                    var edge = x < w && (on(x, y) !== on(x, y - 1));
                    if (edge && start < 0) start = x;
                    else if (!edge && start >= 0) { path.moveTo(start, y); path.lineTo(x, y); start = -1; }
                }
            }
            for (x = 0; x <= w; x++) {
                start = -1;
                for (y = 0; y <= h; y++) {
                    var vedge = y < h && (on(x, y) !== on(x - 1, y));
                    if (vedge && start < 0) start = y;
                    else if (!vedge && start >= 0) { path.moveTo(x, start); path.lineTo(x, y); start = -1; }
                }
            }
            var tint = document.createElement('canvas');
            tint.width = w; tint.height = h;
            var tctx = tint.getContext('2d');
            var img = tctx.createImageData(w, h);
            for (var i = 0; i < m.length; i++) {
                if (!m[i]) continue;
                img.data[i * 4] = 74; img.data[i * 4 + 1] = 158; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = 70;
            }
            tctx.putImageData(img, 0, 0);
            this._maskOutlineCache = { mask: m, w: w, h: h, path: path, tint: tint };
            return this._maskOutlineCache;
        };

        // ----------------------------------------------------------
        //  2. TRANSFORM + SKEW
        // ----------------------------------------------------------
        // Pixel-integrity rules (the whole point of this section):
        //  * Nothing is ever blended. Every output pixel is an exact copy of
        //    one source pixel (RGBA), so no new colors can appear.
        //  * Transform = inverse-mapped nearest-neighbour sampling at pixel
        //    centers (scale, flip, rotate, move).
        //  * Skew = forward integer row/column shifts. Every source pixel
        //    lands on exactly one destination pixel (no holes, no merges),
        //    so a skew is completely lossless.
        //  * Pixels are written with replace semantics: alpha > 0 overwrites,
        //    alpha 0 leaves the layer untouched. No alpha blending.
        // The transform is a non-destructive "session": the lifted pixels
        // are always re-sampled from the untouched original, so dragging a
        // handle out and back restores the sprite exactly. Apply (Enter or
        // the bar button) writes one undo step; Cancel (Esc) restores.

        var XFORM_HANDLE_PX = 9;     // handle size in screen px
        var XFORM_KNOB_PX = 20;      // rotate-knob distance in screen px
        var XFORM_SKEW_LIMIT_PAD = 64;

        P.isXformTool = function (tool) { return tool === 'transform' || tool === 'skew'; };

        // Phones and tablets (small screens or touch-only devices): no options
        // bar, bigger handles, and every drag commits itself on release.
        P.xformIsCompact = function () {
            var mm = window.matchMedia;
            return !!mm && (mm.call(window, '(max-width: 900px)').matches ||
                mm.call(window, '(hover: none) and (pointer: coarse)').matches);
        };

        P.xformPx = function () {
            return this.xformIsCompact() ? { handle: 20, knob: 34 } : { handle: XFORM_HANDLE_PX, knob: XFORM_KNOB_PX };
        };

        function quarterTurns(angle) {
            var n = Math.round(angle / 90);
            return Math.abs(angle - n * 90) < 1e-6 ? n : null;
        }

        function skewRow(st, i) {
            if (st.sh <= 1) return Math.round(st.skT);
            return Math.round(st.skT + (st.skB - st.skT) * i / (st.sh - 1));
        }

        function skewCol(st, u, width) {
            if (width <= 1) return Math.round(st.skL);
            return Math.round(st.skL + (st.skR - st.skL) * u / (width - 1));
        }

        function skewExtents(st) {
            var amin = Infinity, amax = -Infinity;
            for (var i = 0; i < st.sh; i++) {
                var a = skewRow(st, i);
                if (a < amin) amin = a;
                if (a > amax) amax = a;
            }
            return { amin: amin, amax: amax, wi: st.sw + amax - amin };
        }

        P.xformDefaultState = function (mode, tgt) {
            return {
                mode: mode, sx: tgt.x, sy: tgt.y, sw: tgt.w, sh: tgt.h,
                ox: 0, oy: 0,
                rect: { x: tgt.x, y: tgt.y, w: tgt.w, h: tgt.h },
                flipX: false, flipY: false, angle: 0,
                skT: 0, skB: 0, skL: 0, skR: 0
            };
        };

        P.xformIdleTarget = function () {
            var ctx = this.getLayerCtx();
            if (!ctx) return null;
            if (this.selection) {
                var s = this.selection;
                var x = Math.max(0, s.x), y = Math.max(0, s.y);
                var w = Math.min(this.width, s.x + s.w) - x;
                var h = Math.min(this.height, s.y + s.h) - y;
                if (w <= 0 || h <= 0) return null;
                var mask = (this.selectionMask && this.selectionMask.length === s.w * s.h &&
                    x === s.x && y === s.y && w === s.w && h === s.h) ? this.selectionMask : null;
                return { x: x, y: y, w: w, h: h, mask: mask, fromSelection: true };
            }
            var key = this.currentFrame + ':' + this.currentLayer + ':' + this.width + 'x' + this.height;
            var cache = this._xformIdleCache;
            if (!cache || cache.key !== key) {
                cache = this._xformIdleCache = { key: key, bounds: this.getLayerContentBounds(ctx) };
            }
            var b = cache.bounds;
            if (!b) return null;
            return { x: b.x, y: b.y, w: b.w, h: b.h, mask: null, fromSelection: false };
        };

        P.xformIdleState = function () {
            var tgt = this.xformIdleTarget();
            return tgt ? this.xformDefaultState(this.currentTool, tgt) : null;
        };

        // A session whose canvas, frame or project size no longer matches
        // (project replaced, canvas resized...) is dropped without writing.
        P.xformValidate = function () {
            var s = this.xform;
            if (!s) return false;
            var frame = this.frames[s.frame];
            if (!frame || frame.canvases[s.layer] !== s.canvas ||
                s.base.width !== this.width || s.base.height !== this.height) {
                this.xform = null;
                this.xformDrag = null;
                this.xformSyncBar();
                return false;
            }
            return true;
        };

        P.xformState = function () {
            if (this.xform && this.xformValidate()) return this.xform;
            return this.xformIdleState();
        };

        // Lift the pixels to transform into a session (once).
        P.xformBegin = function () {
            if (this.xform && this.xformValidate()) return true;
            if (this.editorMode !== 'frames') return false;
            var ctx = this.getLayerCtx();
            if (!ctx) return false;
            var tgt = this.xformIdleTarget();
            if (!tgt) { this.showToast('Nothing to transform on this layer', 'info'); return false; }
            var w = this.width, h = this.height;
            var snap = ctx.getImageData(0, 0, w, h);
            var base = new ImageData(new Uint8ClampedArray(snap.data), w, h);
            var bw = tgt.w, bh = tgt.h;
            var src = new Uint8ClampedArray(bw * bh * 4);
            var region = new Uint8Array(bw * bh);
            for (var y = 0; y < bh; y++) {
                for (var x = 0; x < bw; x++) {
                    var i = y * bw + x;
                    if (tgt.mask && tgt.mask[i] !== 1) continue;
                    region[i] = 1;
                    var gi = ((tgt.y + y) * w + (tgt.x + x)) * 4;
                    src[i * 4] = base.data[gi];
                    src[i * 4 + 1] = base.data[gi + 1];
                    src[i * 4 + 2] = base.data[gi + 2];
                    src[i * 4 + 3] = base.data[gi + 3];
                    base.data[gi] = base.data[gi + 1] = base.data[gi + 2] = base.data[gi + 3] = 0;
                }
            }
            var s = this.xformDefaultState(this.currentTool, tgt);
            s.frame = this.currentFrame;
            s.layer = this.currentLayer;
            s.canvas = this.frames[this.currentFrame].canvases[this.currentLayer];
            s.snap = snap;
            s.base = base;
            s.src = src;
            s.region = region;
            s.hadSelection = !!tgt.fromSelection;
            s.origSelection = this.selection ? { x: this.selection.x, y: this.selection.y, w: this.selection.w, h: this.selection.h } : null;
            s.origMask = this.selectionMask;
            s.dest = null;
            this.xform = s;
            return true;
        };

        P.xformIsIdentity = function (s) {
            return s.ox === 0 && s.oy === 0 && !s.flipX && !s.flipY &&
                Math.abs(s.angle) < 1e-9 &&
                s.rect.x === s.sx && s.rect.y === s.sy && s.rect.w === s.sw && s.rect.h === s.sh &&
                s.skT === 0 && s.skB === 0 && s.skL === 0 && s.skR === 0;
        };

        // Centre used by the transform math. For quarter turns with an odd
        // (w + h) the footprint would land half a pixel off-grid, so the
        // centre is nudged by half a pixel to keep it pixel-aligned.
        function transformCenter(s) {
            var r = s.rect;
            var cx = r.x + r.w / 2, cy = r.y + r.h / 2;
            var q = quarterTurns(s.angle);
            if (q !== null && Math.abs(q) % 2 === 1 && (r.w + r.h) % 2 === 1) { cx += 0.5; cy += 0.5; }
            return { x: cx, y: cy };
        }

        P.xformComputeTransform = function (s, out) {
            var W = this.width, H = this.height;
            var r = s.rect, sw = s.sw, sh = s.sh;
            var fx = (r.w / sw) * (s.flipX ? -1 : 1);
            var fy = (r.h / sh) * (s.flipY ? -1 : 1);
            var th = s.angle * Math.PI / 180;
            var cos = Math.cos(th), sin = Math.sin(th);
            var c = transformCenter(s);
            var hw = r.w / 2, hh = r.h / 2;
            var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(function (p) {
                var px = c.x + p[0] * cos - p[1] * sin;
                var py = c.y + p[0] * sin + p[1] * cos;
                if (px < minX) minX = px;
                if (px > maxX) maxX = px;
                if (py < minY) minY = py;
                if (py > maxY) maxY = py;
            });
            var x0 = Math.max(0, Math.floor(minX + 1e-6)), x1 = Math.min(W, Math.ceil(maxX - 1e-6));
            var y0 = Math.max(0, Math.floor(minY + 1e-6)), y1 = Math.min(H, Math.ceil(maxY - 1e-6));
            var dw = x1 - x0, dh = y1 - y0;
            if (dw <= 0 || dh <= 0) return { x: 0, y: 0, w: 0, h: 0, mask: null, full: false };
            var mask = new Uint8Array(dw * dh);
            var count = 0;
            var data = out.data, src = s.src, region = s.region;
            for (var Y = y0; Y < y1; Y++) {
                for (var X = x0; X < x1; X++) {
                    var qx = X + 0.5 - c.x, qy = Y + 0.5 - c.y;
                    var ux = qx * cos + qy * sin;
                    var uy = -qx * sin + qy * cos;
                    var ix = Math.floor(ux / fx + sw / 2 + 1e-9);
                    var iy = Math.floor(uy / fy + sh / 2 + 1e-9);
                    if (ix < 0 || ix >= sw || iy < 0 || iy >= sh) continue;
                    var si = iy * sw + ix;
                    if (!region[si]) continue;
                    mask[(Y - y0) * dw + (X - x0)] = 1;
                    count++;
                    if (src[si * 4 + 3] === 0) continue;
                    var di = (Y * W + X) * 4;
                    data[di] = src[si * 4];
                    data[di + 1] = src[si * 4 + 1];
                    data[di + 2] = src[si * 4 + 2];
                    data[di + 3] = src[si * 4 + 3];
                }
            }
            return { x: x0, y: y0, w: dw, h: dh, mask: mask, full: count === dw * dh };
        };

        P.xformComputeSkew = function (s, out) {
            var W = this.width, H = this.height;
            var sw = s.sw, sh = s.sh;
            var ext = skewExtents(s);
            var ox = s.sx + s.ox, oy = s.sy + s.oy;
            var bmin = Infinity, bmax = -Infinity, u;
            for (u = 0; u < ext.wi; u++) {
                var bb = skewCol(s, u, ext.wi);
                if (bb < bmin) bmin = bb;
                if (bb > bmax) bmax = bb;
            }
            var ux0 = ox + ext.amin, ux1 = ox + ext.amin + ext.wi;           // [ux0, ux1)
            var uy0 = oy + Math.min(0, bmin), uy1 = oy + sh + Math.max(0, bmax);
            var x0 = Math.max(0, ux0), x1 = Math.min(W, ux1);
            var y0 = Math.max(0, uy0), y1 = Math.min(H, uy1);
            var dw = x1 - x0, dh = y1 - y0;
            if (dw <= 0 || dh <= 0) return { x: 0, y: 0, w: 0, h: 0, mask: null, full: false };
            var mask = new Uint8Array(dw * dh);
            var count = 0;
            var data = out.data, src = s.src, region = s.region;
            for (var i = 0; i < sh; i++) {
                var a = skewRow(s, i);
                for (var j = 0; j < sw; j++) {
                    var si = i * sw + j;
                    if (!region[si]) continue;
                    var uu = j + a - ext.amin;
                    var X = ox + j + a;
                    var Y = oy + i + skewCol(s, uu, ext.wi);
                    if (X < x0 || X >= x1 || Y < y0 || Y >= y1) continue;
                    mask[(Y - y0) * dw + (X - x0)] = 1;
                    count++;
                    if (src[si * 4 + 3] === 0) continue;
                    var di = (Y * W + X) * 4;
                    data[di] = src[si * 4];
                    data[di + 1] = src[si * 4 + 1];
                    data[di + 2] = src[si * 4 + 2];
                    data[di + 3] = src[si * 4 + 3];
                }
            }
            return { x: x0, y: y0, w: dw, h: dh, mask: mask, full: count === dw * dh };
        };

        P.xformRender = function () {
            var s = this.xform;
            if (!s || !this.xformValidate()) return;
            var ctx = s.canvas.getContext('2d');
            var out = new ImageData(new Uint8ClampedArray(s.base.data), this.width, this.height);
            var dest = s.mode === 'skew' ? this.xformComputeSkew(s, out) : this.xformComputeTransform(s, out);
            ctx.putImageData(out, 0, 0);
            s.dest = dest;
            if (s.hadSelection) {
                if (dest.w > 0 && dest.h > 0) {
                    this.selection = { x: dest.x, y: dest.y, w: dest.w, h: dest.h };
                    this.selectionMask = dest.full ? null : dest.mask;
                } else {
                    this.selection = null;
                    this.selectionMask = null;
                }
            }
            this.compositeAllLayers();
            if (this.selection) this.drawSelectionOverlay(); else this.clearOverlay();
            this.xformSyncBar();
        };

        // Apply the session's current parameters via fn, then re-render.
        P.xformEdit = function (fn) {
            if (this.editorMode !== 'frames') return;
            if (this.xform && !this.xformValidate()) return;
            if (this.xform && (this.xform.frame !== this.currentFrame || this.xform.layer !== this.currentLayer)) {
                this.finishXform(true);
            }
            if (!this.xformBegin()) return;
            fn(this.xform);
            this.xformRender();
        };

        P.finishXform = function (commit) {
            var s = this.xform;
            if (!s) return;
            var valid = this.xformValidate();
            this.xform = null;
            this.xformDrag = null;
            this.isDrawing = false;
            if (!valid) return;
            var ctx = s.canvas.getContext('2d');
            var identity = this.xformIsIdentity(s);
            if (commit && !identity) {
                this._xformCommitting = true;
                try { this.saveState(); } finally { this._xformCommitting = false; }
                this.updateFrameTimeline();
                this.updateLayersList();
                this.compositeAllLayers();
                this.showToast(s.mode === 'skew' ? 'Skew applied' : 'Transform applied', 'success');
            } else {
                ctx.putImageData(s.snap, 0, 0);
                if (s.hadSelection) {
                    this.selection = s.origSelection ? { x: s.origSelection.x, y: s.origSelection.y, w: s.origSelection.w, h: s.origSelection.h } : null;
                    this.selectionMask = s.origMask;
                }
                this.compositeAllLayers();
            }
            this._xformIdleCache = null;
            if (this.selection) this.drawSelectionOverlay(); else this.clearOverlay();
            this.xformSyncBar();
        };

        // ---- geometry shared by drawing and hit-testing ----
        P.xformGeometry = function (st) {
            var zoom = Math.max(1, this.zoom || 1);
            var geo = { poly: [], handles: [], knob: null, center: null };
            function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
            if (st.mode === 'skew') {
                var ext = skewExtents(st);
                var ox = st.sx + (st.ox || 0), oy = st.sy + (st.oy || 0);
                var wi = Math.max(1, ext.wi);
                var map = function (jc, ic) {
                    var a = st.skT + (st.skB - st.skT) * (ic / st.sh);
                    var u = jc + a - ext.amin;
                    var b = st.skL + (st.skR - st.skL) * (u / wi);
                    return { x: ox + jc + a, y: oy + ic + b };
                };
                var tl = map(0, 0), tr = map(st.sw, 0), br = map(st.sw, st.sh), bl = map(0, st.sh);
                geo.poly = [tl, tr, br, bl];
                var t = mid(tl, tr), b2 = mid(bl, br), l = mid(tl, bl), r2 = mid(tr, br);
                geo.handles = [
                    { id: 'top', x: t.x, y: t.y }, { id: 'bottom', x: b2.x, y: b2.y },
                    { id: 'left', x: l.x, y: l.y }, { id: 'right', x: r2.x, y: r2.y }
                ];
                geo.center = mid(mid(tl, tr), mid(bl, br));
                this.xformClampHandles(geo);
                return geo;
            }
            var r = st.rect;
            var c = transformCenter(st);
            var th = st.angle * Math.PI / 180, cos = Math.cos(th), sin = Math.sin(th);
            var hw = r.w / 2, hh = r.h / 2;
            var toGlobal = function (lx, ly) { return { x: c.x + lx * cos - ly * sin, y: c.y + lx * sin + ly * cos }; };
            geo.poly = [toGlobal(-hw, -hh), toGlobal(hw, -hh), toGlobal(hw, hh), toGlobal(-hw, hh)];
            var ids = [['nw', -1, -1], ['n', 0, -1], ['ne', 1, -1], ['e', 1, 0], ['se', 1, 1], ['s', 0, 1], ['sw', -1, 1], ['w', -1, 0]];
            ids.forEach(function (d) {
                var p = toGlobal(d[1] * hw, d[2] * hh);
                geo.handles.push({ id: d[0], x: p.x, y: p.y, hx: d[1], hy: d[2] });
            });
            var px = this.xformPx();
            var knob = toGlobal(0, -hh - px.knob / zoom);
            var margin = (px.handle / 2 + 1) / zoom;
            if (knob.x < margin || knob.y < margin || knob.x > this.width - margin || knob.y > this.height - margin) {
                knob = toGlobal(0, -hh + px.knob / zoom);       // no room above: tuck the knob inside the shape
            }
            geo.knob = { id: 'rot', x: knob.x, y: knob.y };
            geo.center = c;
            this.xformClampHandles(geo);
            return geo;
        };

        // Handles that sit on the canvas border would be half outside the
        // canvas element (where it receives no pointer events), so keep every
        // handle fully inside the canvas.
        P.xformClampHandles = function (geo) {
            var zoom = Math.max(1, this.zoom || 1);
            var inset = (this.xformPx().handle / 2 + 1) / zoom;
            var maxX = Math.max(inset, this.width - inset), maxY = Math.max(inset, this.height - inset);
            var all = geo.handles.slice();
            if (geo.knob) all.push(geo.knob);
            all.forEach(function (hd) {
                hd.x = Math.min(Math.max(hd.x, inset), maxX);
                hd.y = Math.min(Math.max(hd.y, inset), maxY);
            });
        };

        P.xformHitTest = function (st, fx, fy) {
            var geo = this.xformGeometry(st);
            var zoom = Math.max(1, this.zoom || 1);
            var shortest = st.mode === 'skew' ? Math.min(st.sw, st.sh) : Math.min(st.rect.w, st.rect.h);
            var tol = Math.max(0.45, Math.min(this.xformPx().handle / zoom, shortest / 2.5));
            var best = null, bestD = Infinity;
            var candidates = geo.handles.slice();
            if (geo.knob) candidates.unshift(geo.knob);
            candidates.forEach(function (hd) {
                var d = Math.hypot(hd.x - fx, hd.y - fy);
                if (d <= tol && d < bestD) { best = hd.id; bestD = d; }
            });
            if (best) return best;
            var inside = false, p = geo.poly;
            for (var i = 0, j = p.length - 1; i < p.length; j = i++) {
                if (((p[i].y > fy) !== (p[j].y > fy)) &&
                    (fx < (p[j].x - p[i].x) * (fy - p[i].y) / (p[j].y - p[i].y) + p[i].x)) inside = !inside;
            }
            return inside ? 'move' : null;
        };

        // Unclamped, fractional canvas position (frames view only).
        P.xformFloatPos = function (e) {
            var surface = this.getPointerSurface(e);
            var rect = surface.getBoundingClientRect();
            var section = this.viewSection || { x: 0, y: 0 };
            return {
                x: section.x + (e.clientX - rect.left) / this.zoom,
                y: section.y + (e.clientY - rect.top) / this.zoom
            };
        };

        P.drawXformHandles = function () {
            if (!this.isXformTool(this.currentTool) || this.editorMode !== 'frames') return;
            if (this.xform && !this.xformValidate()) return;
            var s = this.xform;
            if (s && (s.frame !== this.currentFrame || s.layer !== this.currentLayer)) return;
            var st = s || this.xformIdleState();
            if (!st) return;
            var geo = this.xformGeometry(st);
            var ctx = this.overlayCtx;
            this.setOverlayTransform(ctx);
            var u = 1 / Math.max(1, this.zoom);
            ctx.save();
            ctx.lineJoin = 'miter';
            ctx.beginPath();
            geo.poly.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
            ctx.closePath();
            ctx.lineWidth = 3 * u; ctx.strokeStyle = '#000000'; ctx.stroke();
            ctx.lineWidth = 1 * u; ctx.strokeStyle = '#ffffff'; ctx.stroke();
            var hs = this.xformPx().handle * u;
            if (geo.knob) {
                var top = geo.handles[1];       // 'n' handle
                ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(geo.knob.x, geo.knob.y);
                ctx.lineWidth = 3 * u; ctx.strokeStyle = '#000000'; ctx.stroke();
                ctx.lineWidth = 1 * u; ctx.strokeStyle = '#ffffff'; ctx.stroke();
                ctx.beginPath(); ctx.arc(geo.knob.x, geo.knob.y, hs * 0.55, 0, Math.PI * 2);
                ctx.fillStyle = '#ffd34a'; ctx.fill();
                ctx.lineWidth = 1.5 * u; ctx.strokeStyle = '#000000'; ctx.stroke();
            }
            var skew = st.mode === 'skew';
            geo.handles.forEach(function (hd) {
                ctx.beginPath();
                if (skew) {
                    ctx.moveTo(hd.x, hd.y - hs * 0.7); ctx.lineTo(hd.x + hs * 0.7, hd.y);
                    ctx.lineTo(hd.x, hd.y + hs * 0.7); ctx.lineTo(hd.x - hs * 0.7, hd.y);
                    ctx.closePath();
                } else {
                    ctx.rect(hd.x - hs / 2, hd.y - hs / 2, hs, hs);
                }
                ctx.fillStyle = skew ? '#ffd34a' : '#ffffff'; ctx.fill();
                ctx.lineWidth = 1.5 * u; ctx.strokeStyle = '#000000'; ctx.stroke();
            });
            ctx.restore();
        };

        // ---- pointer interaction ----
        P.xformSnapParams = function (s) {
            return {
                rect: { x: s.rect.x, y: s.rect.y, w: s.rect.w, h: s.rect.h },
                flipX: s.flipX, flipY: s.flipY, angle: s.angle,
                ox: s.ox, oy: s.oy, skT: s.skT, skB: s.skB, skL: s.skL, skR: s.skR
            };
        };

        P.xformPointerDown = function (e) {
            if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return true;
            if (this.editorMode !== 'frames') {
                this.showToast('Transform and Skew work in the Frames view', 'info');
                return true;
            }
            if (this.xform && this.xformValidate() &&
                (this.xform.frame !== this.currentFrame || this.xform.layer !== this.currentLayer)) {
                this.finishXform(true);
            }
            var st = this.xformState();
            if (!st) { this.showToast('Nothing to transform on this layer', 'info'); return true; }
            var fp = this.xformFloatPos(e);
            var hit = this.xformHitTest(st, fp.x, fp.y);
            if (!hit) return true;
            if (!this.xformBegin()) return true;
            var s = this.xform;
            // Keep the session's mode in step with the active tool.
            this.xformDrag = {
                handle: hit, fx: fp.x, fy: fp.y, pointerId: e.pointerId,
                start: this.xformSnapParams(s),
                startAngleToPointer: null,
                lastKey: ''
            };
            if (hit === 'rot') {
                var c = transformCenter(s);
                this.xformDrag.startAngleToPointer = Math.atan2(fp.y - c.y, fp.x - c.x);
            }
            try { this.getPointerSurface(e).setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            this.isDrawing = true;
            return true;
        };

        function roundAngle(a, step) {
            if (!step) return a;
            return Math.round(a / step) * step;
        }

        function normAngle(a) {
            a = ((a % 360) + 360) % 360;
            return a > 180 ? a - 360 : a;
        }

        function snapScale(size, srcSize) {
            var r = size / srcSize;
            var snapped = r >= 1 ? Math.round(r) : 1 / Math.max(1, Math.round(1 / r));
            return Math.max(1, Math.round(srcSize * snapped));
        }

        P.xformPointerMove = function (e) {
            var s = this.xform, d = this.xformDrag;
            if (!s || !d || !this.xformValidate()) return;
            var fp = this.xformFloatPos(e);
            var st = d.start, dx = fp.x - d.fx, dy = fp.y - d.fy;
            var opts = this.xformOpts;
            var lim = Math.max(this.width, this.height) + XFORM_SKEW_LIMIT_PAD;
            function clampSkew(v) { return Math.max(-lim, Math.min(lim, Math.round(v))); }

            if (d.handle === 'move') {
                var mx = Math.round(dx), my = Math.round(dy);
                if (s.mode === 'skew') { s.ox = st.ox + mx; s.oy = st.oy + my; }
                else { s.rect.x = st.rect.x + mx; s.rect.y = st.rect.y + my; }
            } else if (s.mode === 'skew') {
                if (d.handle === 'top') s.skT = clampSkew(st.skT + dx);
                else if (d.handle === 'bottom') s.skB = clampSkew(st.skB + dx);
                else if (d.handle === 'left') s.skL = clampSkew(st.skL + dy);
                else if (d.handle === 'right') s.skR = clampSkew(st.skR + dy);
            } else if (d.handle === 'rot') {
                var c0 = { x: st.rect.x + st.rect.w / 2, y: st.rect.y + st.rect.h / 2 };
                var now = Math.atan2(fp.y - c0.y, fp.x - c0.x);
                var deg = st.angle + (now - d.startAngleToPointer) * 180 / Math.PI;
                var step = e.shiftKey ? 15 : opts.angleSnap;
                s.angle = normAngle(roundAngle(deg, step));
            } else {
                this.xformScaleDrag(s, st, d.handle, fp, e.shiftKey || opts.lock);
            }
            var key = JSON.stringify(this.xformSnapParams(s));
            if (key === d.lastKey) return;
            d.lastKey = key;
            this.xformRender();
        };

        // Edge / corner scaling in the rectangle's own (rotated) axes. The
        // opposite edge stays anchored; dragging past it flips the content.
        P.xformScaleDrag = function (s, st, handle, fp, lockAspect) {
            var dirs = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };
            var dir = dirs[handle];
            if (!dir) return;
            var hx = dir[0], hy = dir[1];
            var th = st.angle * Math.PI / 180, cos = Math.cos(th), sin = Math.sin(th);
            var c0 = { x: st.rect.x + st.rect.w / 2, y: st.rect.y + st.rect.h / 2 };
            var hw = st.rect.w / 2, hh = st.rect.h / 2;
            var px = fp.x - c0.x, py = fp.y - c0.y;
            var lx = px * cos + py * sin, ly = -px * sin + py * cos;     // pointer in local axes
            var ax = -hx * hw, ay = -hy * hh;                             // anchored local point
            var newW = st.rect.w, newH = st.rect.h, dirX = 0, dirY = 0;
            if (hx !== 0) {
                dirX = (lx - ax) * hx >= 0 ? hx : -hx;                    // side of the anchor the pointer is on
                newW = Math.max(1, Math.round(Math.abs(lx - ax)));
            }
            if (hy !== 0) {
                dirY = (ly - ay) * hy >= 0 ? hy : -hy;
                newH = Math.max(1, Math.round(Math.abs(ly - ay)));
            }
            if (hx !== 0 && hy !== 0 && lockAspect) {
                var ratio = st.rect.w / st.rect.h;
                if (newW / st.rect.w > newH / st.rect.h) newH = Math.max(1, Math.round(newW / ratio));
                else newW = Math.max(1, Math.round(newH * ratio));
            }
            if (this.xformOpts.snapInt) {
                if (hx !== 0) newW = snapScale(newW, s.sw);
                if (hy !== 0) newH = snapScale(newH, s.sh);
            }
            var minLX = -hw, maxLX = hw, minLY = -hh, maxLY = hh;
            if (hx !== 0) { var ex = ax + dirX * newW; minLX = Math.min(ax, ex); maxLX = Math.max(ax, ex); }
            if (hy !== 0) { var ey = ay + dirY * newH; minLY = Math.min(ay, ey); maxLY = Math.max(ay, ey); }
            var clx = (minLX + maxLX) / 2, cly = (minLY + maxLY) / 2;
            var gcx = c0.x + clx * cos - cly * sin, gcy = c0.y + clx * sin + cly * cos;
            s.rect.w = newW; s.rect.h = newH;
            s.rect.x = Math.round(gcx - newW / 2);
            s.rect.y = Math.round(gcy - newH / 2);
            s.flipX = (hx !== 0 && dirX !== hx) ? !st.flipX : st.flipX;
            s.flipY = (hy !== 0 && dirY !== hy) ? !st.flipY : st.flipY;
        };

        P.xformPointerUp = function () {
            this.xformDrag = null;
            this.isDrawing = false;
            var s = this.xform;
            if (s && this.xformValidate()) {
                if (this.xformIsIdentity(s)) this.finishXform(false);
                else if (this.xformIsCompact()) this.finishXform(true);   // no Apply button on small screens
            }
            this.xformSyncBar();
            this.compositeAllLayers();
        };

        P.xformHover = function (e) {
            if (this.editorMode !== 'frames') return;
            var st = this.xformState();
            var cursor = 'default';
            if (st) {
                var fp = this.xformFloatPos(e);
                var hit = this.xformHitTest(st, fp.x, fp.y);
                var map = {
                    rot: 'grab', move: 'move', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize',
                    nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize',
                    top: 'ew-resize', bottom: 'ew-resize', left: 'ns-resize', right: 'ns-resize'
                };
                cursor = hit ? map[hit] : 'default';
            }
            if (this._xformCursor !== cursor) {
                this._xformCursor = cursor;
                this.canvas.style.cursor = cursor;
            }
        };

        // ---- options bar (floating, position:fixed over the canvas area) ----
        P.ensureXformBar = function () {
            if (this.xformBar) return this.xformBar;
            var self = this;
            var bar = el('div', 'xform-bar');
            bar.id = 'xform-bar';
            bar.setAttribute('role', 'toolbar');
            bar.setAttribute('aria-label', 'Transform options');
            bar.hidden = true;
            var refs = {};
            function num(id, label, min, max, step, onChange) {
                var wrapL = el('label', 'xform-field');
                wrapL.appendChild(el('span', null, label));
                var input = document.createElement('input');
                input.type = 'number'; input.id = id; input.min = min; input.max = max; input.step = step;
                input.addEventListener('change', function () { onChange(parseFloat(input.value)); });
                input.addEventListener('keydown', function (ev) {
                    if (ev.key === 'Enter') { ev.preventDefault(); input.blur(); self.finishXform(true); }
                    ev.stopPropagation();
                });
                wrapL.appendChild(input);
                refs[id] = input;
                return wrapL;
            }
            function btn(id, text, title, onClick, cls) {
                var b = el('button', 'xform-btn' + (cls ? ' ' + cls : ''), text);
                b.type = 'button'; b.id = id; b.title = title; b.setAttribute('aria-label', title);
                b.addEventListener('click', onClick);
                refs[id] = b;
                return b;
            }
            function check(id, label, key) {
                var wrapL = el('label', 'xform-check');
                var input = document.createElement('input');
                input.type = 'checkbox'; input.id = id;
                input.addEventListener('change', function () { self.xformOpts[key] = input.checked; });
                wrapL.appendChild(input);
                wrapL.appendChild(el('span', null, label));
                refs[id] = input;
                return wrapL;
            }
            var grip = el('span', 'xform-grip', '⠿');
            grip.setAttribute('aria-hidden', 'true');
            bar.appendChild(grip);
            var title = el('span', 'xform-title', 'Transform');
            title.id = 'xform-title';
            refs.title = title;
            bar.appendChild(title);
            try {
                var savedPos = this.storage && readPref(this.storage, 'pixelcraft_xform_bar', 'pixely_xform_bar');
                if (savedPos) {
                    var sp = JSON.parse(savedPos);
                    if (isFinite(sp.x) && isFinite(sp.y)) this.xformBarPos = { x: sp.x, y: sp.y };
                }
            } catch (err) { /* ignore */ }
            // Drag the bar by any non-interactive part of it.
            bar.addEventListener('pointerdown', function (e) {
                if (e.button !== undefined && e.button !== 0) return;
                if (e.target.closest('input, select, button, label')) return;
                var rect = bar.getBoundingClientRect();
                var startX = e.clientX, startY = e.clientY, ox = rect.left, oy = rect.top;
                bar.setPointerCapture(e.pointerId);
                bar.classList.add('dragging');
                function move(ev) {
                    self.xformBarPos = { x: ox + (ev.clientX - startX), y: oy + (ev.clientY - startY) };
                    self.positionXformBar();
                }
                function up() {
                    bar.removeEventListener('pointermove', move);
                    bar.removeEventListener('pointerup', up);
                    bar.removeEventListener('pointercancel', up);
                    bar.classList.remove('dragging');
                    try { if (self.storage && self.xformBarPos) self.storage.setItem('pixelcraft_xform_bar', JSON.stringify(self.xformBarPos)); } catch (err) { /* ignore */ }
                }
                bar.addEventListener('pointermove', move);
                bar.addEventListener('pointerup', up);
                bar.addEventListener('pointercancel', up);
                e.preventDefault();
            });
            // Double-click the title to put the bar back at its default spot.
            bar.addEventListener('dblclick', function (e) {
                if (e.target.closest('input, select, button, label')) return;
                self.xformBarPos = null;
                try { if (self.storage) self.storage.removeItem('pixelcraft_xform_bar'); } catch (err) { /* ignore */ }
                self.positionXformBar();
            });

            var tGroup = el('div', 'xform-group');
            refs.tGroup = tGroup;
            tGroup.appendChild(num('xf-w', 'W', 1, 4096, 1, function (v) { self.xformSetSize(v, null); }));
            tGroup.appendChild(num('xf-h', 'H', 1, 4096, 1, function (v) { self.xformSetSize(null, v); }));
            tGroup.appendChild(check('xf-lock', 'Lock ratio', 'lock'));
            tGroup.appendChild(num('xf-angle', 'Angle', -180, 180, 1, function (v) {
                if (!isFinite(v)) return;
                self.xformEdit(function (s) { s.angle = normAngle(v); });
            }));
            var snapWrap = el('label', 'xform-field');
            snapWrap.appendChild(el('span', null, 'Snap'));
            var snapSel = document.createElement('select');
            snapSel.id = 'xf-angle-snap';
            [['90', '90°'], ['45', '45°'], ['15', '15°'], ['1', '1°'], ['0', 'Free']].forEach(function (o) {
                var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1]; snapSel.appendChild(opt);
            });
            snapSel.value = '15';
            snapSel.addEventListener('change', function () { self.xformOpts.angleSnap = parseFloat(snapSel.value) || 0; });
            snapWrap.appendChild(snapSel);
            refs.snap = snapSel;
            tGroup.appendChild(snapWrap);
            tGroup.appendChild(btn('xf-flip-h', 'Flip H', 'Flip horizontally', function () { self.xformEdit(function (s) { s.flipX = !s.flipX; }); }));
            tGroup.appendChild(btn('xf-flip-v', 'Flip V', 'Flip vertically', function () { self.xformEdit(function (s) { s.flipY = !s.flipY; }); }));
            tGroup.appendChild(btn('xf-rot-l', '⟲ 90°', 'Rotate 90° counter-clockwise', function () { self.xformEdit(function (s) { s.angle = normAngle(s.angle - 90); }); }));
            tGroup.appendChild(btn('xf-rot-r', '⟳ 90°', 'Rotate 90° clockwise', function () { self.xformEdit(function (s) { s.angle = normAngle(s.angle + 90); }); }));
            tGroup.appendChild(check('xf-int', 'Whole-number scale', 'snapInt'));
            bar.appendChild(tGroup);

            var sGroup = el('div', 'xform-group');
            refs.sGroup = sGroup;
            sGroup.appendChild(num('xf-skx', 'Skew X', -4096, 4096, 1, function (v) {
                if (!isFinite(v)) return;
                v = Math.round(v);
                self.xformEdit(function (s) { s.skB = -Math.floor(v / 2); s.skT = v + s.skB; });
            }));
            sGroup.appendChild(num('xf-sky', 'Skew Y', -4096, 4096, 1, function (v) {
                if (!isFinite(v)) return;
                v = Math.round(v);
                self.xformEdit(function (s) { s.skL = -Math.floor(v / 2); s.skR = v + s.skL; });
            }));
            bar.appendChild(sGroup);

            bar.appendChild(btn('xf-reset', 'Reset', 'Reset all changes', function () {
                self.xformEdit(function (s) {
                    s.rect = { x: s.sx, y: s.sy, w: s.sw, h: s.sh };
                    s.flipX = false; s.flipY = false; s.angle = 0;
                    s.ox = 0; s.oy = 0; s.skT = 0; s.skB = 0; s.skL = 0; s.skR = 0;
                });
            }));
            bar.appendChild(btn('xf-apply', 'Apply', 'Apply (Enter)', function () { self.finishXform(true); }, 'xform-primary'));
            bar.appendChild(btn('xf-cancel', 'Cancel', 'Cancel (Esc)', function () { self.finishXform(false); }));
            var hint = el('span', 'xform-hint');
            hint.id = 'xf-hint';
            refs.hint = hint;
            bar.appendChild(hint);

            document.body.appendChild(bar);
            window.addEventListener('resize', function () { self.positionXformBar(); });
            this.xformBar = bar;
            this.xformRefs = refs;
            return bar;
        };

        P.xformSetSize = function (w, h) {
            if (w !== null && !isFinite(w)) return;
            if (h !== null && !isFinite(h)) return;
            var self = this;
            this.xformEdit(function (s) {
                if (s.mode !== 'transform') return;
                var nw = w === null ? s.rect.w : Math.max(1, Math.min(4096, Math.round(w)));
                var nh = h === null ? s.rect.h : Math.max(1, Math.min(4096, Math.round(h)));
                if (self.xformOpts.lock) {
                    var ratio = s.sw / s.sh;
                    if (w !== null) nh = Math.max(1, Math.round(nw / ratio));
                    else nw = Math.max(1, Math.round(nh * ratio));
                }
                if (self.xformOpts.snapInt) {
                    if (w !== null) nw = snapScale(nw, s.sw);
                    if (h !== null) nh = snapScale(nh, s.sh);
                }
                var cx = s.rect.x + s.rect.w / 2, cy = s.rect.y + s.rect.h / 2;
                s.rect.w = nw; s.rect.h = nh;
                s.rect.x = Math.round(cx - nw / 2);
                s.rect.y = Math.round(cy - nh / 2);
            });
        };

        P.xformSyncBar = function () {
            var visible = this.isXformTool(this.currentTool) && !this.xformIsCompact();
            if (!visible && !this.xformBar) return;
            var bar = this.ensureXformBar();
            bar.hidden = !visible;
            if (!visible) return;
            var r = this.xformRefs;
            var tool = this.currentTool;
            r.title.textContent = tool === 'skew' ? 'Skew' : 'Transform';
            r.tGroup.hidden = tool !== 'transform';
            r.sGroup.hidden = tool !== 'skew';
            var s = this.xform && this.xformValidate() ? this.xform : null;
            var st = s || this.xformIdleState();
            var active = !!s;
            r['xf-apply'].disabled = !active;
            r['xf-cancel'].disabled = !active;
            r['xf-reset'].disabled = !active;
            var enabled = !!st && this.editorMode === 'frames';
            ['xf-w', 'xf-h', 'xf-angle', 'xf-skx', 'xf-sky', 'xf-flip-h', 'xf-flip-v', 'xf-rot-l', 'xf-rot-r'].forEach(function (id) {
                if (r[id]) r[id].disabled = !enabled;
            });
            function setVal(id, v) { if (r[id] && document.activeElement !== r[id]) r[id].value = v; }
            if (st) {
                if (tool === 'transform') {
                    setVal('xf-w', st.rect.w); setVal('xf-h', st.rect.h);
                    setVal('xf-angle', Math.round(st.angle * 100) / 100);
                } else {
                    setVal('xf-skx', st.skT - st.skB);
                    setVal('xf-sky', st.skR - st.skL);
                }
            }
            r['xf-lock'].checked = !!this.xformOpts.lock;
            r['xf-int'].checked = !!this.xformOpts.snapInt;
            r.snap.value = String(this.xformOpts.angleSnap);
            r.hint.textContent = this.editorMode !== 'frames' ? 'Switch to Frames view'
                : !st ? 'Nothing to transform on this layer'
                : tool === 'skew' ? 'Drag a diamond to shear · pixels only shift, never resample'
                    : 'Drag handles to scale · yellow knob rotates · Shift = lock ratio';
            this.positionXformBar();
        };

        P.positionXformBar = function () {
            var bar = this.xformBar;
            if (!bar || bar.hidden) return;
            var area = U.$('#canvas-area');
            if (!area) return;
            var rect = area.getBoundingClientRect();
            bar.style.maxWidth = Math.max(240, Math.min(window.innerWidth - 16, rect.width - 16)) + 'px';
            var br = bar.getBoundingClientRect();
            var bw = Math.ceil(br.width), bh = Math.ceil(br.height);
            var pos = this.xformBarPos;
            var x = pos ? pos.x : rect.left + (rect.width - bw) / 2;
            var y = pos ? pos.y : rect.bottom - bh - 8;
            x = Math.min(Math.max(0, x), Math.max(0, window.innerWidth - bw));
            y = Math.min(Math.max(0, y), Math.max(0, window.innerHeight - bh));
            bar.style.left = x + 'px';
            bar.style.top = y + 'px';
        };

        // ----------------------------------------------------------
        //  3. LOOP PREVIEW WINDOW
        // ----------------------------------------------------------
        var LP_STORAGE_KEY = 'pixelcraft_loop_preview';
        var LP_LEGACY_KEY = 'pixely_loop_preview';
        var LP_MIN_W = 220, LP_MIN_H = 200;

        P.lpState = function () {
            if (!this.loopPreview) {
                this.loopPreview = {
                    el: null, open: false, playing: true,
                    start: 1, end: 1, endAuto: true,
                    idx: 0, fps: this.fps || 12, fpsLinked: true,
                    zoom: 'auto', bg: 'checker',
                    x: null, y: null, w: 300, h: 340,
                    lastTick: 0, raf: 0, refs: {}
                };
                try {
                    var saved = this.storage && readPref(this.storage, LP_STORAGE_KEY, LP_LEGACY_KEY);
                    if (saved) {
                        var p = JSON.parse(saved);
                        var lp = this.loopPreview;
                        if (isFinite(p.x)) lp.x = p.x;
                        if (isFinite(p.y)) lp.y = p.y;
                        if (isFinite(p.w)) lp.w = Math.max(LP_MIN_W, p.w);
                        if (isFinite(p.h)) lp.h = Math.max(LP_MIN_H, p.h);
                        if (p.zoom) lp.zoom = String(p.zoom);
                        if (p.bg) lp.bg = String(p.bg);
                    }
                } catch (err) { /* ignore corrupt prefs */ }
            }
            return this.loopPreview;
        };

        P.lpSave = function () {
            var lp = this.lpState();
            try {
                if (this.storage) {
                    this.storage.setItem(LP_STORAGE_KEY, JSON.stringify({
                        x: lp.x, y: lp.y, w: lp.w, h: lp.h, zoom: lp.zoom, bg: lp.bg
                    }));
                }
            } catch (err) { /* storage unavailable */ }
        };

        P.toggleLoopPreview = function () {
            var lp = this.lpState();
            if (lp.open) this.closeLoopPreview(); else this.openLoopPreview();
        };

        P.openLoopPreview = function () {
            var lp = this.lpState();
            if (!lp.el) this.lpBuild();
            lp.open = true;
            lp.el.hidden = false;
            if (lp.fpsLinked) lp.fps = this.fps || 12;
            if (lp.endAuto) lp.end = this.frames.length;
            lp.start = Math.min(Math.max(1, lp.start), this.frames.length);
            lp.end = Math.min(Math.max(lp.start, lp.end), this.frames.length);
            lp.idx = Math.min(Math.max(lp.idx, lp.start - 1), lp.end - 1);
            lp.lastTick = 0;
            this.lpPlace();
            this.lpSyncControls();
            this.lpRender();
            this.lpStartLoop();
            var btn = U.$('#open-loop-preview');
            if (btn) btn.setAttribute('aria-pressed', 'true');
        };

        P.closeLoopPreview = function () {
            var lp = this.lpState();
            lp.open = false;
            if (lp.el) lp.el.hidden = true;
            if (lp.raf) cancelAnimationFrame(lp.raf);
            lp.raf = 0;
            this.lpSave();
            var btn = U.$('#open-loop-preview');
            if (btn) btn.setAttribute('aria-pressed', 'false');
        };

        P.lpBuild = function () {
            var self = this;
            var lp = this.lpState();
            var root = el('div', 'loop-preview');
            root.id = 'loop-preview';
            root.setAttribute('role', 'dialog');
            root.setAttribute('aria-label', 'Loop preview');
            root.hidden = true;
            var refs = lp.refs;

            var bar = el('div', 'lp-titlebar');
            bar.appendChild(el('span', 'lp-title', 'Loop Preview'));
            refs.readout = el('span', 'lp-readout', '');
            refs.readout.setAttribute('aria-live', 'off');
            bar.appendChild(refs.readout);
            var close = el('button', 'lp-close', '×');
            close.type = 'button'; close.title = 'Close preview'; close.setAttribute('aria-label', 'Close loop preview');
            close.addEventListener('click', function () { self.closeLoopPreview(); });
            bar.appendChild(close);
            root.appendChild(bar);

            var stage = el('div', 'lp-stage');
            refs.stage = stage;
            var canvas = document.createElement('canvas');
            canvas.className = 'lp-canvas';
            canvas.setAttribute('aria-label', 'Animation loop preview');
            refs.canvas = canvas;
            refs.ctx = canvas.getContext('2d');
            refs.ctx.imageSmoothingEnabled = false;
            stage.appendChild(canvas);
            root.appendChild(stage);

            var controls = el('div', 'lp-controls');
            function numField(label, key, onChange) {
                var wrapL = el('label', 'lp-field');
                wrapL.appendChild(el('span', null, label));
                var input = document.createElement('input');
                input.type = 'number'; input.step = '1';
                input.addEventListener('change', function () { onChange(parseInt(input.value, 10)); });
                input.addEventListener('keydown', function (ev) { ev.stopPropagation(); });
                wrapL.appendChild(input);
                refs[key] = input;
                return wrapL;
            }
            function smallBtn(text, title, onClick, key) {
                var b = el('button', 'lp-btn', text);
                b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
                b.addEventListener('click', onClick);
                if (key) refs[key] = b;
                return b;
            }
            var row1 = el('div', 'lp-row');
            row1.appendChild(smallBtn('⏯', 'Play / pause the loop', function () { self.lpTogglePlay(); }, 'play'));
            row1.appendChild(smallBtn('◀', 'Previous frame in range', function () { self.lpStep(-1); }));
            row1.appendChild(smallBtn('▶', 'Next frame in range', function () { self.lpStep(1); }));
            row1.appendChild(numField('FPS', 'fps', function (v) {
                if (!isFinite(v)) return;
                lp.fps = Math.max(1, Math.min(60, v));
                lp.fpsLinked = false;
                self.lpSyncControls();
            }));
            controls.appendChild(row1);

            var row2 = el('div', 'lp-row');
            row2.appendChild(numField('Start', 'start', function (v) {
                if (!isFinite(v)) { self.lpSyncControls(); return; }
                self.lpSetRange(v, null);
            }));
            row2.appendChild(smallBtn('⇤', 'Set start to the current frame', function () { self.lpSetRange(self.currentFrame + 1, null); }));
            row2.appendChild(numField('End', 'end', function (v) {
                if (!isFinite(v)) { self.lpSyncControls(); return; }
                self.lpSetRange(null, v);
            }));
            row2.appendChild(smallBtn('⇥', 'Set end to the current frame', function () { self.lpSetRange(null, self.currentFrame + 1); }));
            controls.appendChild(row2);

            var row3 = el('div', 'lp-row');
            var zoomWrap = el('label', 'lp-field');
            zoomWrap.appendChild(el('span', null, 'Zoom'));
            var zoomSel = document.createElement('select');
            [['auto', 'Fit'], ['1', '1×'], ['2', '2×'], ['3', '3×'], ['4', '4×'], ['6', '6×'], ['8', '8×'], ['12', '12×'], ['16', '16×']].forEach(function (o) {
                var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1]; zoomSel.appendChild(opt);
            });
            zoomSel.addEventListener('change', function () { lp.zoom = zoomSel.value; self.lpApplyZoom(); self.lpSave(); });
            zoomWrap.appendChild(zoomSel);
            refs.zoom = zoomSel;
            row3.appendChild(zoomWrap);
            var bgWrap = el('label', 'lp-field');
            bgWrap.appendChild(el('span', null, 'BG'));
            var bgSel = document.createElement('select');
            [['checker', 'Checker'], ['dark', 'Dark'], ['light', 'Light'], ['gray', 'Gray']].forEach(function (o) {
                var opt = document.createElement('option'); opt.value = o[0]; opt.textContent = o[1]; bgSel.appendChild(opt);
            });
            bgSel.addEventListener('change', function () { lp.bg = bgSel.value; self.lpApplyBg(); self.lpSave(); });
            bgWrap.appendChild(bgSel);
            refs.bg = bgSel;
            row3.appendChild(bgWrap);
            controls.appendChild(row3);
            root.appendChild(controls);

            var grip = el('div', 'lp-grip');
            grip.title = 'Drag to resize';
            grip.setAttribute('aria-hidden', 'true');
            root.appendChild(grip);

            // Drag by title bar (mouse, touch, pen)
            bar.addEventListener('pointerdown', function (e) {
                if (e.target === close) return;
                var startX = e.clientX, startY = e.clientY;
                var rect = root.getBoundingClientRect();
                var ox = rect.left, oy = rect.top;
                bar.setPointerCapture(e.pointerId);
                bar.classList.add('dragging');
                function move(ev) {
                    lp.x = ox + (ev.clientX - startX);
                    lp.y = oy + (ev.clientY - startY);
                    self.lpPlace();
                }
                function up() {
                    bar.removeEventListener('pointermove', move);
                    bar.removeEventListener('pointerup', up);
                    bar.removeEventListener('pointercancel', up);
                    bar.classList.remove('dragging');
                    self.lpSave();
                }
                bar.addEventListener('pointermove', move);
                bar.addEventListener('pointerup', up);
                bar.addEventListener('pointercancel', up);
                e.preventDefault();
            });
            // Resize by corner grip
            grip.addEventListener('pointerdown', function (e) {
                var startX = e.clientX, startY = e.clientY, sw0 = lp.w, sh0 = lp.h;
                grip.setPointerCapture(e.pointerId);
                function move(ev) {
                    lp.w = Math.max(LP_MIN_W, sw0 + (ev.clientX - startX));
                    lp.h = Math.max(LP_MIN_H, sh0 + (ev.clientY - startY));
                    self.lpPlace();
                    self.lpApplyZoom();
                }
                function up() {
                    grip.removeEventListener('pointermove', move);
                    grip.removeEventListener('pointerup', up);
                    grip.removeEventListener('pointercancel', up);
                    self.lpSave();
                }
                grip.addEventListener('pointermove', move);
                grip.addEventListener('pointerup', up);
                grip.addEventListener('pointercancel', up);
                e.preventDefault();
            });
            root.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') { e.stopPropagation(); self.closeLoopPreview(); }
            });
            window.addEventListener('resize', function () { if (lp.open) { self.lpPlace(); self.lpApplyZoom(); } });

            document.body.appendChild(root);
            lp.el = root;
            this.lpApplyBg();
        };

        P.lpPlace = function () {
            var lp = this.lpState();
            if (!lp.el) return;
            var vw = window.innerWidth, vh = window.innerHeight;
            var w = Math.min(lp.w, vw - 8), h = Math.min(lp.h, vh - 8);
            if (lp.x === null || lp.y === null) {
                lp.x = Math.max(8, vw - w - 280);
                lp.y = Math.max(56, Math.round(vh * 0.14));
            }
            lp.x = Math.min(Math.max(0, lp.x), Math.max(0, vw - 80));
            lp.y = Math.min(Math.max(0, lp.y), Math.max(0, vh - 40));
            lp.el.style.width = w + 'px';
            lp.el.style.height = h + 'px';
            lp.el.style.left = lp.x + 'px';
            lp.el.style.top = lp.y + 'px';
        };

        P.lpApplyBg = function () {
            var lp = this.lpState();
            if (!lp.refs.stage) return;
            lp.refs.stage.setAttribute('data-bg', lp.bg);
        };

        P.lpApplyZoom = function () {
            var lp = this.lpState();
            var refs = lp.refs;
            if (!refs.canvas || !refs.stage) return;
            var z;
            if (lp.zoom === 'auto') {
                var aw = refs.stage.clientWidth - 16, ah = refs.stage.clientHeight - 16;
                z = Math.max(1, Math.floor(Math.min(aw / this.width, ah / this.height)));
            } else {
                z = Math.max(1, parseInt(lp.zoom, 10) || 1);
            }
            refs.canvas.style.width = (this.width * z) + 'px';
            refs.canvas.style.height = (this.height * z) + 'px';
        };

        P.lpSyncControls = function () {
            var lp = this.lpState();
            var r = lp.refs;
            if (!r.start) return;
            var n = this.frames.length;
            r.start.min = 1; r.start.max = n; r.start.value = lp.start;
            r.end.min = 1; r.end.max = n; r.end.value = lp.end;
            r.fps.min = 1; r.fps.max = 60; r.fps.value = lp.fps;
            r.zoom.value = lp.zoom;
            r.bg.value = lp.bg;
            r.play.textContent = lp.playing ? '⏸' : '▶︎';
            r.play.setAttribute('aria-pressed', lp.playing ? 'true' : 'false');
        };

        P.lpSetRange = function (start, end) {
            var lp = this.lpState();
            var n = this.frames.length;
            if (start !== null) {
                lp.start = Math.min(Math.max(1, start), n);
                if (lp.start > lp.end) lp.end = lp.start;
            }
            if (end !== null) {
                lp.end = Math.min(Math.max(1, end), n);
                lp.endAuto = (lp.end === n);
                if (lp.end < lp.start) lp.start = lp.end;
            }
            lp.idx = Math.min(Math.max(lp.idx, lp.start - 1), lp.end - 1);
            lp.lastTick = 0;
            this.lpSyncControls();
            this.lpRender();
        };

        // Called whenever the frame list may have changed.
        P.lpSyncRange = function () {
            var lp = this.loopPreview;
            if (!lp || !lp.open) return;
            var n = this.frames.length;
            if (lp.endAuto) lp.end = n;
            lp.end = Math.min(Math.max(1, lp.end), n);
            lp.start = Math.min(Math.max(1, lp.start), lp.end);
            lp.idx = Math.min(Math.max(lp.idx, lp.start - 1), lp.end - 1);
            this.lpSyncControls();
            this.lpRender();
        };

        P.lpTogglePlay = function () {
            var lp = this.lpState();
            lp.playing = !lp.playing;
            lp.lastTick = 0;
            this.lpSyncControls();
        };

        P.lpStep = function (dir) {
            var lp = this.lpState();
            lp.playing = false;
            var lo = lp.start - 1, hi = lp.end - 1;
            var next = lp.idx + dir;
            if (next > hi) next = lo;
            if (next < lo) next = hi;
            lp.idx = next;
            this.lpSyncControls();
            this.lpRender();
        };

        P.lpRender = function () {
            var lp = this.loopPreview;
            if (!lp || !lp.open || !lp.refs.canvas) return;
            var canvas = lp.refs.canvas;
            if (canvas.width !== this.width || canvas.height !== this.height) {
                canvas.width = this.width;
                canvas.height = this.height;
                lp.refs.ctx = canvas.getContext('2d');
                lp.refs.ctx.imageSmoothingEnabled = false;
                this.lpApplyZoom();
            }
            var lo = lp.start - 1, hi = lp.end - 1;
            lp.idx = Math.min(Math.max(lp.idx, lo), hi);
            if (!this.frames[lp.idx]) return;
            this.compositeFrame(lp.idx, lp.refs.ctx);
            lp.refs.readout.textContent = 'Frame ' + (lp.idx + 1) + ' (' + (lp.idx - lo + 1) + '/' + (hi - lo + 1) + ')';
        };

        P.lpStartLoop = function () {
            var self = this;
            var lp = this.lpState();
            if (lp.raf) cancelAnimationFrame(lp.raf);
            var tick = function (ts) {
                if (!lp.open) { lp.raf = 0; return; }
                lp.raf = requestAnimationFrame(tick);
                if (!lp.playing) return;
                var interval = 1000 / Math.max(1, lp.fps);
                if (!lp.lastTick) { lp.lastTick = ts; return; }
                var dt = ts - lp.lastTick;
                if (dt < interval) return;
                lp.lastTick = ts - (dt % interval);
                var lo = lp.start - 1, hi = lp.end - 1;
                lp.idx = lp.idx >= hi || lp.idx < lo ? lo : lp.idx + 1;
                self.lpRender();
            };
            lp.raf = requestAnimationFrame(tick);
        };

        // ----------------------------------------------------------
        //  HOOKS (wrap existing methods)
        // ----------------------------------------------------------
        P.xform = null;
        P.xformDrag = null;
        P.xformOpts = { lock: false, snapInt: false, angleSnap: 15 };

        wrap('selectTool', function (orig, args) {
            var tool = args[0];
            if (this.xform && !(this.isXformTool(tool) && tool === this.xform.mode)) this.finishXform(true);
            this.xformDrag = null;
            this._xformIdleCache = null;
            this._xformCursor = null;
            var result = orig.apply(this, args);
            if (this.isXformTool(tool)) {
                if (this.editorMode !== 'frames') this.showToast('Transform and Skew work in the Frames view', 'info');
            }
            this.xformSyncBar();
            return result;
        });

        wrap('drawSelectionOverlay', function (orig, args) {
            var result = orig.apply(this, args);
            this.drawXformHandles();
            return result;
        });

        wrap('clearOverlay', function (orig, args) {
            var result = orig.apply(this, args);
            if (!(this.selection && !this.marchingAntsPaused && this.currentTool !== 'crop')) this.drawXformHandles();
            return result;
        });

        wrap('saveState', function (orig, args) {
            // Any other operation that records history bakes an open session
            // (its pixels are already in the layer), so drop it.
            if (this.xform && !this._xformCommitting) {
                this.xform = null;
                this.xformDrag = null;
                this.xformSyncBar();
            }
            this._xformIdleCache = null;
            var result = orig.apply(this, args);
            this.lpSyncRange();
            return result;
        });

        wrap('undo', function (orig, args) {
            if (this.xform) { this.finishXform(false); return; }
            return orig.apply(this, args);
        });
        wrap('redo', function (orig, args) {
            if (this.xform) { this.finishXform(false); return; }
            return orig.apply(this, args);
        });
        wrap('_restoreHistoryEntry', function (orig, args) {
            if (this.xform) this.finishXform(false);
            this._xformIdleCache = null;
            var result = orig.apply(this, args);
            this.xformSyncBar();
            this.lpSyncRange();
            return result;
        });
        wrap('resizeCanvas', function (orig, args) {
            this.xform = null;
            this.xformDrag = null;
            this._xformIdleCache = null;
            var result = orig.apply(this, args);
            this.xformSyncBar();
            if (this.loopPreview && this.loopPreview.open) { this.lpApplyZoom(); this.lpRender(); }
            return result;
        });
        wrap('updateFrameTimeline', function (orig, args) {
            var result = orig.apply(this, args);
            this.lpSyncRange();
            return result;
        });
        wrap('_doComposite', function (orig, args) {
            var result = orig.apply(this, args);
            var lp = this.loopPreview;
            if (lp && lp.open && !lp.playing) this.lpRender();
            return result;
        });
        wrap('setEditorMode', function (orig, args) {
            if (this.xform) this.finishXform(true);
            var result = orig.apply(this, args);
            this.xformSyncBar();
            return result;
        });
        // A window resize can fire while the layout (sidebars, drawers) is still
        // animating, so the scroll host is briefly measured tiny (e.g. 40x40)
        // and the visible section collapses to a couple of pixels. Nothing
        // re-measures once the layout settles, which left the canvas blank
        // until an undo/redo forced a redraw. Re-measure when the host really
        // changes size and once more shortly after the last resize.
        var originalUpdateViewportSize = P.updateViewportSize;
        P.updateViewportSize = function () {
            var self = this;
            var result = originalUpdateViewportSize.apply(this, arguments);
            if (window.ResizeObserver) {
                if (!this._viewportObserver) {
                    this._viewportObserver = new ResizeObserver(function () { self.scheduleViewportResize(); });
                    var area = U.$('#canvas-area');
                    if (area) this._viewportObserver.observe(area);
                }
                var host = this.getCanvasScrollHost && this.getCanvasScrollHost();
                if (host && host !== this._viewportObservedHost) {
                    this._viewportObservedHost = host;
                    this._viewportObserver.observe(host);
                }
            }
            clearTimeout(this._viewportSettleTimer);
            this._viewportSettleTimer = setTimeout(function () {
                self._viewportSettleTimer = null;
                originalUpdateViewportSize.call(self);
            }, 350);
            return result;
        };

        wrap('zoomIn', function (orig, args) { var r = orig.apply(this, args); this.xformSyncBar(); return r; });
        wrap('zoomOut', function (orig, args) { var r = orig.apply(this, args); this.xformSyncBar(); return r; });
        wrap('scheduleViewportResize', function (orig, args) { var r = orig.apply(this, args); this.positionXformBar(); return r; });

        wrap('onPointerDown', function (orig, args) {
            var e = args[0];
            if (this.xformDrag && this.pointers.size >= 1) { this.xformDrag = null; this.isDrawing = false; }
            if (this.isXformTool(this.currentTool) && this.pointers.size === 0 && !this.colorTargetPickerActive) {
                this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
                this.xformPointerDown(e);
                return;
            }
            return orig.apply(this, args);
        });

        wrap('onPointerMove', function (orig, args) {
            var e = args[0];
            if (this.isXformTool(this.currentTool) && this.pointers.size <= 1) {
                if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
                var p0 = this.getCanvasPos(e);
                this.updateCursorPosition(p0.x, p0.y);
                if (this.xformDrag) this.xformPointerMove(e); else this.xformHover(e);
                return;
            }
            return orig.apply(this, args);
        });

        wrap('onPointerUp', function (orig, args) {
            var e = args[0];
            if (this.isXformTool(this.currentTool) && this.pointers.size <= 1 && this.pointers.has(e.pointerId)) {
                try {
                    var surface = this.getPointerSurface(e);
                    if (surface.hasPointerCapture(e.pointerId)) surface.releasePointerCapture(e.pointerId);
                } catch (err) { /* already released */ }
                this.pointers.delete(e.pointerId);
                if (this.xformDrag) this.xformPointerUp(e);
                return;
            }
            return orig.apply(this, args);
        });

        wrap('handleKeyboard', function (orig, args) {
            var e = args[0];
            var tag = e.target && e.target.tagName;
            var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
            var modalOpen = !!U.$('.modal.show');
            if (!typing && !modalOpen) {
                var key = (e.key || '').toLowerCase();
                var ctrl = e.ctrlKey || e.metaKey;
                if (this.isXformTool(this.currentTool) && !ctrl && !e.altKey) {
                    if (this.xform && key === 'enter') { e.preventDefault(); this.finishXform(true); return; }
                    if (this.xform && key === 'escape') { e.preventDefault(); this.finishXform(false); return; }
                    var step = e.shiftKey ? 8 : 1;
                    var arrows = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] };
                    if (arrows[key] && this.editorMode === 'frames' && this.xformState()) {
                        e.preventDefault();
                        var mv = arrows[key];
                        this.xformEdit(function (s) {
                            if (s.mode === 'skew') { s.ox += mv[0]; s.oy += mv[1]; }
                            else { s.rect.x += mv[0]; s.rect.y += mv[1]; }
                        });
                        return;
                    }
                }
                if (!ctrl && !e.altKey && !e.shiftKey) {
                    if (key === 'q') { this.selectTool('transform'); return; }
                    if (key === 'k') { this.selectTool('skew'); return; }
                }
            }
            return orig.apply(this, args);
        });

        // Timeline button
        var origSetupTimeline = P.setupTimelineControls;
        P.setupTimelineControls = function () {
            var result = origSetupTimeline.apply(this, arguments);
            var self = this;
            this.bind('open-loop-preview', 'click', function () { self.toggleLoopPreview(); });
            this.bind('fps-input', 'input', function () {
                var lp = self.loopPreview;
                if (lp && lp.fpsLinked) { lp.fps = self.fps || 12; self.lpSyncControls(); }
            });
            return result;
        };
    })();
