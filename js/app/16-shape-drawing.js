/* Pixely Studio: shape drawing. Part 16 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.drawMarqueeZoomOverlay = function () {
        var ctx = this.overlayCtx;
        var rect = this.marqueeZoomRect;
        this.setOverlayTransform(ctx);
        ctx.clearRect(0, 0, this.width, this.height);
        if (!rect) return;
        ctx.save();
        ctx.lineWidth = 1 / this.zoom;
        ctx.setLineDash([1 / this.zoom, 1 / this.zoom]);
        ctx.lineDashOffset = this.marchingAntsOffset / this.zoom;
        ctx.strokeStyle = '#000000';
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
        ctx.lineDashOffset = (this.marchingAntsOffset + 0.5) / this.zoom;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
        ctx.restore();
        if (this.editorMode !== 'frames') this.renderFrameEditorViews();
    };

    PixelArtStudio.prototype.drawSelectionOverlay = function () {
        var ctx = this.overlayCtx;
        this.setOverlayTransform(ctx);
        ctx.clearRect(0, 0, this.width, this.height);
        if (!this.selection) {
            if (this.editorMode !== 'frames') this.renderFrameEditorViews();
            return;
        }
        var s = this.selection;
        // Keep the full stroke inside the overlay. This is especially
        // important for Select All, whose bounds otherwise sit directly on
        // the canvas edge and get clipped away.
        var inset = 0.5 / Math.max(1, this.zoom);
        var x = s.x + inset;
        var y = s.y + inset;
        var w = Math.max(0, s.w - (inset * 2));
        var h = Math.max(0, s.h - (inset * 2));
        // Wand / lasso / color selections outline their real pixel shape
        // (cached per mask); rectangles keep the plain bounding box.
        var outline = this.getSelectionMaskOutline ? this.getSelectionMaskOutline() : null;
        if (outline) {
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(outline.tint, s.x, s.y);
            ctx.restore();
        }
        ctx.save();
        ctx.lineWidth = 1 / this.zoom;
        // Animated marching ants via lineDashOffset
        ctx.setLineDash([2 / this.zoom, 2 / this.zoom]);
        if (outline) ctx.translate(s.x, s.y);
        ctx.lineDashOffset = this.marchingAntsOffset / this.zoom;
        ctx.strokeStyle = '#000000';
        if (outline) ctx.stroke(outline.path); else ctx.strokeRect(x, y, w, h);
        // Offset the light pass by one dash so the border remains high
        // contrast on both light and dark artwork.
        ctx.lineDashOffset = (this.marchingAntsOffset + 2) / this.zoom;
        ctx.strokeStyle = '#ffffff';
        if (outline) ctx.stroke(outline.path); else ctx.strokeRect(x, y, w, h);
        ctx.restore();
        var info = U.$('#selection-info');
        if (info) info.textContent = 'Selection: ' + s.w + '×' + s.h;
        this.startMarchingAnts();
        if (this.editorMode !== 'frames') this.renderFrameEditorViews();
    };

    PixelArtStudio.prototype.startMarchingAnts = function () {
        if (this.marchingAntsRAF || this.marchingAntsPaused) return; // already running/paused
        var self = this;
        var lastFrameAt = 0;
        var step = function (timestamp) {
            if (!self.selection || self.marchingAntsPaused) {
                self.marchingAntsRAF = null;
                return;
            }
            // Keep the rAF loop pause-friendly and background-tab-safe, but
            // only advance the ants at a readable six frames per second.
            if (!lastFrameAt || timestamp - lastFrameAt >= MARCHING_ANTS_FRAME_MS) {
                lastFrameAt = timestamp;
                self.marchingAntsOffset = (self.marchingAntsOffset + 0.5) % 4;
                self.drawSelectionOverlay();
            }
            self.marchingAntsRAF = requestAnimationFrame(step);
        };
        this.marchingAntsRAF = requestAnimationFrame(step);
    };

    PixelArtStudio.prototype.pauseMarchingAnts = function () {
        this.marchingAntsPaused = true;
        if (this.marchingAntsRAF) {
            cancelAnimationFrame(this.marchingAntsRAF);
            this.marchingAntsRAF = null;
        }
    };

    PixelArtStudio.prototype.resumeMarchingAnts = function () {
        this.marchingAntsPaused = false;
        if (this.selection) this.startMarchingAnts();
    };

    PixelArtStudio.prototype.clearOverlay = function () {
        this.setOverlayTransform(this.overlayCtx);
        this.overlayCtx.clearRect(0, 0, this.width, this.height);
        // Overlay clearing is also used to remove temporary previews. Keep
        // the user's committed selection visible after those previews end.
        if (this.selection && !this.marchingAntsPaused && this.currentTool !== 'crop') {
            this.drawSelectionOverlay();
        } else if (this.editorMode !== 'frames') {
            this.renderFrameEditorViews();
        }
    };

    // ----- Bresenham line -----
    PixelArtStudio.prototype.drawLine = function (ctx, x1, y1, x2, y2, color) {
        var dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
        var sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1;
        var err = dx - dy;
        var x = x1, y = y1;
        ctx.save();
        ctx.globalAlpha = this.brushOpacity / 100;
        this._styleFill(ctx, color);
        while (true) {
            this.plotPixel(ctx, x, y, color);
            if (x === x2 && y === y2) break;
            var e2 = 2 * err;
            if (e2 > -dy) { err -= dy; x += sx; }
            if (e2 < dx) { err += dx; y += sy; }
        }
        ctx.restore();
    };

    // Perf: use single fillRect for filled rectangles
    PixelArtStudio.prototype.drawRect = function (ctx, x1, y1, x2, y2, color, filled) {
        var minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
        var minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
        ctx.save();
        ctx.globalAlpha = this.brushOpacity / 100;
        this._styleFill(ctx, color);
        if (filled) {
            // Clip to canvas bounds
            var cx = Math.max(0, minX), cy = Math.max(0, minY);
            var cw = Math.min(this.width - 1, maxX) - cx + 1;
            var ch = Math.min(this.height - 1, maxY) - cy + 1;
            if (cw > 0 && ch > 0) ctx.fillRect(cx, cy, cw, ch);
        } else {
            for (var x = minX; x <= maxX; x++) {
                this.plotPixel(ctx, x, minY, color);
                this.plotPixel(ctx, x, maxY, color);
            }
            for (var y = minY; y <= maxY; y++) {
                this.plotPixel(ctx, minX, y, color);
                this.plotPixel(ctx, maxX, y, color);
            }
        }
        ctx.restore();
    };

    PixelArtStudio.prototype.plotPixel = function (ctx, x, y, color) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
        if (this.brushSize > 1) {
            this.drawBrushStampShape(ctx, x, y, color, false);
        } else {
            ctx.fillRect(x, y, 1, 1);
        }
    };

    // Perf: scanline fill for filled circles
    PixelArtStudio.prototype.drawCircle = function (ctx, x1, y1, x2, y2, color, filled) {
        var radius = Math.max(1, Math.round(U.distance(x1, y1, x2, y2)));
        var cx = x1, cy = y1;
        ctx.save();
        ctx.globalAlpha = this.brushOpacity / 100;
        this._styleFill(ctx, color);
        if (filled) {
            // Scanline fill
            for (var y = -radius; y <= radius; y++) {
                var dx = Math.floor(Math.sqrt(Math.max(0, radius * radius - y * y)));
                var py = cy + y;
                if (py < 0 || py >= this.height) continue;
                var lx = Math.max(0, cx - dx);
                var rx = Math.min(this.width - 1, cx + dx);
                if (rx >= lx) ctx.fillRect(lx, py, rx - lx + 1, 1);
            }
        } else {
            // Bresenham outline
            var x = 0, yr = radius, d = 3 - 2 * radius;
            while (x <= yr) {
                this.plotPixel(ctx, cx + x, cy + yr, color);
                this.plotPixel(ctx, cx - x, cy + yr, color);
                this.plotPixel(ctx, cx + x, cy - yr, color);
                this.plotPixel(ctx, cx - x, cy - yr, color);
                this.plotPixel(ctx, cx + yr, cy + x, color);
                this.plotPixel(ctx, cx - yr, cy + x, color);
                this.plotPixel(ctx, cx + yr, cy - x, color);
                this.plotPixel(ctx, cx - yr, cy - x, color);
                if (d < 0) { d = d + 4 * x + 6; }
                else { d = d + 4 * (x - yr) + 10; yr--; }
                x++;
            }
        }
        ctx.restore();
    };

    // Run full-canvas pixel work in small row batches. Yielding between
    // batches keeps pointer input, painting, and modal controls responsive on
    // large canvases while preserving deterministic pixel results.
    PixelArtStudio.prototype.runPixelRows = function (label, totalRows, processRows, onComplete) {
        var self = this;
        var token = ++this.pixelJobToken;
        var totalPixels = this.width * this.height;
        var row = 0;
        var started = totalPixels >= PIXEL_JOB_PROGRESS_MIN;
        this.pixelJobRunning = true;
        if (started) this.showToast(label + '…', 'info');

        function nextBatch() {
            if (token !== self.pixelJobToken) return;
            var end = Math.min(totalRows, row + PIXEL_JOB_CHUNK_ROWS);
            processRows(row, end);
            row = end;
            if (row < totalRows) {
                if (started && row % (PIXEL_JOB_CHUNK_ROWS * 8) === 0) {
                    self.showToast(label + '… ' + Math.round(row * 100 / totalRows) + '%', 'info');
                }
                setTimeout(nextBatch, 0);
                return;
            }
            self.pixelJobRunning = false;
            if (onComplete) onComplete();
        }
        setTimeout(nextBatch, 0);
    };

    PixelArtStudio.prototype.finishPixelEdit = function (message) {
        this.compositeAllLayers();
        this.updateMemoryUsage();
        this.saveState();
        this.updateFrameTimeline();
        this.updateLayersList();
        if (message) this.showToast(message, 'success');
    };

    // ----- Flood fill (with selection restriction) -----
    PixelArtStudio.prototype.floodFill = function (startX, startY, fillColor) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        if (startX < 0 || startX >= this.width || startY < 0 || startY >= this.height) return;
        // If selection active and click is outside it, ignore
        if (this.selection && !this._inSelection(startX, startY)) return;
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var w = this.width, h = this.height;
        var startIdx = (startY * w + startX) * 4;
        var targetR = data[startIdx], targetG = data[startIdx + 1],
            targetB = data[startIdx + 2], targetA = data[startIdx + 3];
        if (this.colorTargetingEnabled && !this.isEffectColor(this.getPixelColorKey(data, startIdx))) {
            return;
        }
        var fillR = 0, fillG = 0, fillB = 0;
        var fillA = this._isTransparent(fillColor) ? 0 : Math.round((this.brushOpacity / 100) * 255);
        if (!this._isTransparent(fillColor)) {
            var fillRGB = U.hexToRgb(fillColor);
            fillR = fillRGB[0]; fillG = fillRGB[1]; fillB = fillRGB[2];
        }
        if (targetR === fillR && targetG === fillG && targetB === fillB && targetA === fillA) return;

        var stack = [[startX, startY]];
        var visited = new Uint8Array(w * h);
        var changed = 0;
        var self = this;
        this.pixelJobRunning = true;
        function processBatch() {
            var processed = 0;
            while (stack.length && processed < 4000) {
                var pt = stack.pop();
                var x = pt[0], y = pt[1];
                if (x < 0 || x >= w || y < 0 || y >= h) continue;
                var idx = y * w + x;
                if (visited[idx]) continue;
                if (self.selection && !self._inSelection(x, y)) continue;
                visited[idx] = 1;
                var i = idx * 4;
                if (data[i] !== targetR || data[i + 1] !== targetG ||
                    data[i + 2] !== targetB || data[i + 3] !== targetA) continue;
                data[i] = fillR; data[i + 1] = fillG; data[i + 2] = fillB; data[i + 3] = fillA;
                changed++;
                stack.push([x + 1, y]); stack.push([x - 1, y]);
                stack.push([x, y + 1]); stack.push([x, y - 1]);
                processed++;
            }
            if (stack.length) {
                setTimeout(processBatch, 0);
                return;
            }
            self.pixelJobRunning = false;
            if (!changed) return;
            ctx.putImageData(imageData, 0, 0);
            self.finishPixelEdit('Fill applied');
            self.pendingPixelCommit = false;
        }
        setTimeout(processBatch, 0);
    };

    PixelArtStudio.prototype._inSelection = function (x, y) {
        if (!this.selection) return true;
        var s = this.selection;
        if (x < s.x || x >= s.x + s.w || y < s.y || y >= s.y + s.h) return false;
        if (this.selectionMask) {
            return this.selectionMask[(y - s.y) * s.w + (x - s.x)] === 1;
        }
        return true;
    };

    // ----- Eyedropper: reads active layer (with Alt for composite) -----
    PixelArtStudio.prototype.pickColor = function (x, y, fromComposite) {
        var sourceCtx = (fromComposite) ? this.ctx : this.getLayerCtx();
        if (!sourceCtx) sourceCtx = this.ctx;
        var pixel = this.sampleCanvasPixel(sourceCtx, x, y);
        if (!pixel) return;
        if (pixel.a === 0) {
            this.setPrimaryColor(TRANSPARENT);
            this.showToast('Picked: transparent', 'info');
            return;
        }
        var hex = U.rgbToHex(pixel.r, pixel.g, pixel.b);
        this.setPrimaryColor(hex);
        this.addRecentColor(hex);
        this.showToast('Picked: ' + hex, 'info');
    };
