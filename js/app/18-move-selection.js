/* Pixely Studio: move selection. Part 18 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.smudgeAt = function (x, y, color) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var data = ctx.getImageData(Math.max(0, x - 1), Math.max(0, y - 1), 3, 3).data;
        var avg = [0, 0, 0, 0];
        for (var i = 0; i < data.length; i += 4) {
            avg[0] += data[i]; avg[1] += data[i + 1]; avg[2] += data[i + 2]; avg[3] += data[i + 3];
        }
        avg[0] /= 9; avg[1] /= 9; avg[2] /= 9; avg[3] /= 9;
        ctx.save();
        ctx.globalAlpha = (this.brushOpacity / 100) * 0.5;
        ctx.fillStyle = 'rgba(' + Math.round(avg[0]) + ',' + Math.round(avg[1]) + ',' + Math.round(avg[2]) + ',' + (avg[3] / 255) + ')';
        ctx.fillRect(x, y, this.brushSize, this.brushSize);
        ctx.restore();
    };

    PixelArtStudio.prototype.cloneAt = function (x, y) {
        this._applySourceTool(x, y, this.cloneSource, function (ctx, x, y, src) {
            var dx = x - this.lastX, dy = y - this.lastY;
            var sx = src.x, sy = src.y;
            var size = Math.max(1, this.brushSize);
            var half = Math.floor((size - 1) / 2);
            // Sample from composited canvas (so clone works across layers)
            var data = this.ctx.getImageData(Math.max(0, sx - half), Math.max(0, sy - half), size, size);
            var tmp = document.createElement('canvas');
            tmp.width = size; tmp.height = size;
            tmp.getContext('2d').putImageData(data, 0, 0);
            ctx.save();
            ctx.globalAlpha = this.brushOpacity / 100;
            ctx.drawImage(tmp, x - half, y - half);
            ctx.restore();
            this.cloneSource = { x: sx + dx, y: sy + dy };
        });
    };

    // ----- Move tool: drag a selection or the active layer's content -----
    PixelArtStudio.prototype.getLayerContentBounds = function (ctx) {
        if (!ctx) return null;
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var minX = this.width, minY = this.height;
        var maxX = -1, maxY = -1;
        for (var y = 0; y < this.height; y++) {
            for (var x = 0; x < this.width; x++) {
                if (data[(y * this.width + x) * 4 + 3] === 0) continue;
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
        if (maxX < 0 || maxY < 0) return null;
        return {
            x: minX,
            y: minY,
            w: maxX - minX + 1,
            h: maxY - minY + 1
        };
    };

    PixelArtStudio.prototype.beginMoveDrag = function (pos) {
        var ctx = this.getLayerCtx();
        if (!ctx) return false;

        var bounds = null;
        var mode = 'layer';
        // An existing selection still takes priority when the drag starts
        // inside it. This preserves the selection workflow while also
        // allowing a direct drag on unselected layer content.
        if (this.selection && this._inSelection(pos.x, pos.y)) {
            bounds = {
                x: this.selection.x,
                y: this.selection.y,
                w: this.selection.w,
                h: this.selection.h
            };
            mode = 'selection';
        } else {
            var pixel = ctx.getImageData(pos.x, pos.y, 1, 1).data;
            if (pixel[3] === 0) return false;
            bounds = this.getLayerContentBounds(ctx);
            if (!bounds) return false;
        }

        var buffer = ctx.getImageData(bounds.x, bounds.y, bounds.w, bounds.h);
        var bufferCanvas = document.createElement('canvas');
        bufferCanvas.width = bounds.w;
        bufferCanvas.height = bounds.h;
        bufferCanvas.getContext('2d').putImageData(buffer, 0, 0);

        this.moveDragState = {
            mode: mode,
            sourceX: bounds.x,
            sourceY: bounds.y,
            width: bounds.w,
            height: bounds.h,
            startX: pos.x,
            startY: pos.y,
            bufferCanvas: bufferCanvas
        };
        // Keep these fields populated for compatibility with the existing
        // pointer/cancel cleanup paths and any saved debugging state.
        this.selectionBuffer = buffer;
        this.selectionBufferPos = { x: bounds.x, y: bounds.y };

        // The snapshot lets every pointermove start from the untouched layer,
        // preventing trails or stale pixels when the pointer changes
        // direction during a drag.
        if (mode === 'selection') {
            ctx.clearRect(bounds.x, bounds.y, bounds.w, bounds.h);
        } else {
            ctx.clearRect(0, 0, this.width, this.height);
        }
        return true;
    };

    PixelArtStudio.prototype.moveSelectionPixels = function (x, y) {
        var drag = this.moveDragState;
        if (!drag || !drag.bufferCanvas) return;

        // Restore the untouched layer before drawing the buffer at its new
        // position. The pointer delta is relative to the original press, so
        // the content stays under the point the user grabbed.
        this.restoreLayerSnapshot();
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var dx = x - drag.startX;
        var dy = y - drag.startY;
        var nx = U.clamp(drag.sourceX + dx, 0, this.width - drag.width);
        var ny = U.clamp(drag.sourceY + dy, 0, this.height - drag.height);

        if (drag.mode === 'selection') {
            ctx.clearRect(drag.sourceX, drag.sourceY, drag.width, drag.height);
        } else {
            ctx.clearRect(0, 0, this.width, this.height);
        }
        ctx.drawImage(drag.bufferCanvas, nx, ny);

        if (drag.mode === 'selection' && this.selection) {
            this.selection.x = nx;
            this.selection.y = ny;
            this.selection.w = drag.width;
            this.selection.h = drag.height;
            this.drawSelectionOverlay();
        }
    };

    PixelArtStudio.prototype.selectAll = function () {
        this.selection = { x: 0, y: 0, w: this.width, h: this.height };
        this.selectionMask = null;
        this.selectionPoints = null;
        this.marchingAntsOffset = 0;
        this.marchingAntsPaused = false;
        this.drawSelectionOverlay();
    };

    PixelArtStudio.prototype.deselect = function () {
        this.selection = null;
        this.selectionMask = null;
        this.selectionPoints = null;
        this.marqueeZoomRect = null;
        this.clearOverlay();
        var info = U.$('#selection-info'); if (info) info.textContent = '';
        if (this.marchingAntsRAF) {
            cancelAnimationFrame(this.marchingAntsRAF);
            this.marchingAntsRAF = null;
        }
        this.marchingAntsPaused = false;
    };

    PixelArtStudio.prototype.moveSelection = function (x, y) {
        // Legacy rect-only move (not used by Move tool; kept for completeness)
        if (!this.selection) return;
        var dx = x - this.lastX, dy = y - this.lastY;
        this.selection.x = U.clamp(this.selection.x + dx, 0, this.width - this.selection.w);
        this.selection.y = U.clamp(this.selection.y + dy, 0, this.height - this.selection.h);
        this.drawSelectionOverlay();
    };

    PixelArtStudio.prototype.lassoAddPoint = function (x, y) {
        if (!this.selectionPoints) this.selectionPoints = [];
        this.selectionPoints.push({ x: x, y: y });
        // Draw line on overlay
        if (this.selectionPoints.length > 1) {
            var prev = this.selectionPoints[this.selectionPoints.length - 2];
            this.setOverlayTransform(this.overlayCtx);
            this.overlayCtx.strokeStyle = '#fff';
            this.overlayCtx.lineWidth = 1 / this.zoom;
            this.overlayCtx.beginPath();
            this.overlayCtx.moveTo(prev.x, prev.y);
            this.overlayCtx.lineTo(x, y);
            this.overlayCtx.stroke();
        }
    };

    // Close lasso polygon and rasterize to mask (called on pointerup for lasso)
    PixelArtStudio.prototype.closeLasso = function () {
        if (!this.selectionPoints || this.selectionPoints.length < 3) {
            this.selectionPoints = null;
            return;
        }
        // Compute bounding box
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        this.selectionPoints.forEach(function (p) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        });
        minX = Math.max(0, minX); minY = Math.max(0, minY);
        maxX = Math.min(this.width - 1, maxX); maxY = Math.min(this.height - 1, maxY);
        var w = maxX - minX + 1, h = maxY - minY + 1;
        if (w <= 0 || h <= 0) { this.selectionPoints = null; return; }

        // Rasterize polygon to mask via scanline fill
        var mask = new Uint8Array(w * h);
        var pts = this.selectionPoints;
        var n = pts.length;
        for (var y = 0; y < h; y++) {
            var py = minY + y;
            var intersections = [];
            for (var i = 0; i < n; i++) {
                var p1 = pts[i], p2 = pts[(i + 1) % n];
                var y1 = p1.y, y2 = p2.y;
                if ((y1 <= py && py < y2) || (y2 <= py && py < y1)) {
                    var t = (py - y1) / (y2 - y1);
                    var ix = p1.x + t * (p2.x - p1.x);
                    intersections.push(ix);
                }
            }
            intersections.sort(function (a, b) { return a - b; });
            for (var k = 0; k + 1 < intersections.length; k += 2) {
                var x1 = Math.max(0, Math.ceil(intersections[k] - minX));
                var x2 = Math.min(w - 1, Math.floor(intersections[k + 1] - minX));
                for (var xx = x1; xx <= x2; xx++) mask[y * w + xx] = 1;
            }
        }
        this.selection = { x: minX, y: minY, w: w, h: h };
        this.selectionMask = mask;
        this.selectionPoints = null;
        this.drawSelectionOverlay();
    };

    // Magic wand: store pixel mask + bounding box
    PixelArtStudio.prototype.magicWandAt = function (x, y, additive) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var w = this.width, h = this.height;
        var startIdx = (y * w + x) * 4;
        var targetR = data[startIdx], targetG = data[startIdx + 1],
            targetB = data[startIdx + 2], targetA = data[startIdx + 3];
        var stack = [[x, y]];
        var visited = new Uint8Array(w * h);
        var minX = x, maxX = x, minY = y, maxY = y;
        var mask = new Uint8Array(w * h);
        while (stack.length) {
            var pt = stack.pop();
            var px = pt[0], py = pt[1];
            if (px < 0 || px >= w || py < 0 || py >= h) continue;
            var idx = py * w + px;
            if (visited[idx]) continue;
            visited[idx] = 1;
            var i = idx * 4;
            if (data[i] !== targetR || data[i + 1] !== targetG ||
                data[i + 2] !== targetB || data[i + 3] !== targetA) continue;
            mask[idx] = 1;
            if (px < minX) minX = px; if (px > maxX) maxX = px;
            if (py < minY) minY = py; if (py > maxY) maxY = py;
            stack.push([px + 1, py]); stack.push([px - 1, py]);
            stack.push([px, py + 1]); stack.push([px, py - 1]);
        }
        // Crop mask to bounding box
        var bw = maxX - minX + 1, bh = maxY - minY + 1;
        var cropped = new Uint8Array(bw * bh);
        for (var yy = 0; yy < bh; yy++) {
            for (var xx = 0; xx < bw; xx++) {
                cropped[yy * bw + xx] = mask[(minY + yy) * w + (minX + xx)];
            }
        }
        this.selection = { x: minX, y: minY, w: bw, h: bh };
        this.selectionMask = cropped;
        this.drawSelectionOverlay();
        this.showToast('Selected region: ' + bw + '×' + bh, 'info');
    };

    // ----- Fill / Copy / Cut / Paste -----
    PixelArtStudio.prototype.fillSelectionOrLayer = function () {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var color = this.primaryColor;
        if (this._isTransparent(color)) {
            if (this.selection) this._clearSelectionPixelsFromContext(ctx);
            else ctx.clearRect(0, 0, this.width, this.height);
        } else if (!this.selection) {
            ctx.save();
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(0, 0, this.width, this.height);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, this.width, this.height);
            ctx.restore();
        } else if (!this.selectionMask) {
            var rect = this.selection;
            ctx.save();
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(rect.x, rect.y, rect.w, rect.h);
            ctx.fillStyle = color;
            ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
            ctx.restore();
        } else {
            var selection = this.selection;
            var imageData = ctx.getImageData(selection.x, selection.y, selection.w, selection.h);
            var data = imageData.data;
            var rgb = U.hexToRgb(color);
            var count = selection.w * selection.h;
            for (var i = 0; i < count; i++) {
                if (!this.selectionMask[i]) continue;
                var pixel = i * 4;
                data[pixel] = rgb[0];
                data[pixel + 1] = rgb[1];
                data[pixel + 2] = rgb[2];
                data[pixel + 3] = 255;
            }
            ctx.putImageData(imageData, selection.x, selection.y);
        }
        this.compositeAllLayers();
        this.saveState();
        this.updateFrameTimeline();
        this.showToast(this.selection ? 'Selection filled' : 'Layer filled', 'success');
    };

    // ----- Copy / Cut / Paste -----
    PixelArtStudio.prototype.copySelection = function () {
        if (!this.selection) { this.showToast('No selection to copy', 'info'); return; }
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        this.clipboard = {
            data: ctx.getImageData(this.selection.x, this.selection.y, this.selection.w, this.selection.h),
            w: this.selection.w,
            h: this.selection.h
        };
        this.showToast('Copied ' + this.selection.w + '×' + this.selection.h, 'info');
    };

    PixelArtStudio.prototype.cutSelection = function () {
        if (!this.selection) { this.showToast('No selection to cut', 'info'); return; }
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        this.clipboard = {
            data: ctx.getImageData(this.selection.x, this.selection.y, this.selection.w, this.selection.h),
            w: this.selection.w,
            h: this.selection.h
        };
        ctx.clearRect(this.selection.x, this.selection.y, this.selection.w, this.selection.h);
        this.compositeAllLayers();
        this.saveState();
        this.showToast('Cut ' + this.selection.w + '×' + this.selection.h, 'info');
    };
