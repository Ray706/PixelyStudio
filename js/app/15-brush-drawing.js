/* Pixely Studio: brush drawing. Part 15 of 58; load order matters. */
'use strict';

    // ============================================================
    //  DRAWING ENGINE
    // ============================================================

    PixelArtStudio.prototype.drawAt = function (pos, e) {
        var color = (this.activeButton === 2) ? this.secondaryColor : this.primaryColor;
        var tool = this.currentTool;

        switch (tool) {
            case 'pencil': this.drawPencilStroke(pos.x, pos.y, color); break;
            case 'eraser': this.drawEraser(pos.x, pos.y); break;
            case 'bucket':
                this.floodFill(pos.x, pos.y, color);
                this.isDrawing = false;
                return;
            case 'eyedropper': this.pickColor(pos.x, pos.y); this.isDrawing = false; return;
            case 'color-picker': this.deletePickedColor(pos.x, pos.y); this.isDrawing = false; return;
            case 'marquee-color-picker': this.previewMarqueeColorSelection(this.startX, this.startY, pos.x, pos.y); return;
            case 'marquee-delete': this.previewMarqueeDelete(this.startX, this.startY, pos.x, pos.y); return;
            case 'marquee-zoom': this.previewMarqueeZoom(this.startX, this.startY, pos.x, pos.y); return;
            case 'line':
                this.restoreLayerSnapshot();
                this.previewLine(this.startX, this.startY, pos.x, pos.y, color);
                break;
            case 'rectangle':
                this.restoreLayerSnapshot();
                this.previewRect(this.startX, this.startY, pos.x, pos.y, color, false);
                break;
            case 'filled-rectangle':
                this.restoreLayerSnapshot();
                this.previewRect(this.startX, this.startY, pos.x, pos.y, color, true);
                break;
            case 'circle':
                this.restoreLayerSnapshot();
                this.previewCircle(this.startX, this.startY, pos.x, pos.y, color, false);
                break;
            case 'filled-circle':
                this.restoreLayerSnapshot();
                this.previewCircle(this.startX, this.startY, pos.x, pos.y, color, true);
                break;
            case 'select': this.previewSelect(this.startX, this.startY, pos.x, pos.y); return;
            case 'crop': this.previewCrop(this.startX, this.startY, pos.x, pos.y); return;
            case 'spray': this.spray(pos.x, pos.y, color); break;
            case 'blur': this.blurAt(pos.x, pos.y); break;
            case 'sharpen': this.sharpenAt(pos.x, pos.y); break;
            case 'gradient': this.drawGradientPixel(pos.x, pos.y); break;
            case 'pattern': this.drawPatternPixel(pos.x, pos.y); break;
            case 'stamp': this.stampAt(pos.x, pos.y); break;
            case 'smudge': this.smudgeAt(pos.x, pos.y, color); break;
            case 'clone': this.cloneAt(pos.x, pos.y); break;
            case 'move': this.moveSelectionPixels(pos.x, pos.y); break;
            case 'pan': return;
            case 'magic-wand': this.magicWandAt(pos.x, pos.y, e.shiftKey); this.isDrawing = false; return;
            case 'lasso': this.lassoAddPoint(pos.x, pos.y); return;
            case 'text': this.openTextModal(pos.x, pos.y); this.isDrawing = false; return;
        }
        this.compositeAllLayers();
    };

    PixelArtStudio.prototype.restoreLayerSnapshot = function () {
        if (this.layerSnapshotOnDrawStart) {
            var ctx = this.getLayerCtx();
            if (ctx) ctx.putImageData(this.layerSnapshotOnDrawStart, 0, 0);
        }
    };

    PixelArtStudio.prototype.drawPencil = function (x, y, color) {
        var self = this;
        var points = this.getSymmetryPoints(x, y);
        points.forEach(function (p) { self.drawBrushStamp(p.x, p.y, color); });
    };

    // Pencil stroke with an optional axis lock: "along X" keeps the stroke on
    // the row of the pixel where the press began, "along Y" on its column.
    // Pixels between pointer samples are filled so fast strokes stay connected.
    PixelArtStudio.prototype.drawPencilStroke = function (x, y, color) {
        var axis = this.pencilAxis;
        if (axis === 'free') { this.drawPencil(x, y, color); return; }
        var horizontal = axis === 'horizontal';
        if (horizontal) y = this.startY; else x = this.startX;
        var prev = this.pencilStrokeLast;
        var from = prev ? (horizontal ? prev.x : prev.y) : (horizontal ? x : y);
        var to = horizontal ? x : y;
        var dir = to >= from ? 1 : -1;
        var i = prev ? from + dir : from;
        for (; dir > 0 ? i <= to : i >= to; i += dir) {
            if (horizontal) this.drawPencil(i, y, color); else this.drawPencil(x, i, color);
        }
        this.pencilStrokeLast = { x: x, y: y };
    };

    PixelArtStudio.prototype.setPencilAxis = function (axis) {
        this.pencilAxis = axis === 'horizontal' || axis === 'vertical' ? axis : 'free';
        this.updatePencilToolLabels();
        this.selectTool('pencil');
    };

    // Shows the active draw mode in the pencil buttons' tooltips.
    PixelArtStudio.prototype.updatePencilToolLabels = function () {
        var suffix = { horizontal: ' — along X', vertical: ' — along Y' }[this.pencilAxis] || '';
        U.$$('.tool-btn[data-tool="pencil"], .mobile-tool[data-tool="pencil"]').forEach(function (b) {
            if (!b.dataset.baseTitle) b.dataset.baseTitle = b.title;
            b.title = suffix ? b.dataset.baseTitle.replace(/ — long-press.*$/, '') + suffix : b.dataset.baseTitle;
        });
    };

    PixelArtStudio.prototype.drawEraser = function (x, y) {
        var self = this;
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        var points = this.getSymmetryPoints(x, y);
        points.forEach(function (p) {
            self.drawBrushStampShape(ctx, p.x, p.y, '#000000', true);
        });
        ctx.restore();
    };

    PixelArtStudio.prototype.drawBrushStamp = function (x, y, color) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        if (this.currentCustomBrush) {
            this.drawCustomBrush(ctx, x, y, color);
            return;
        }
        this.drawBrushStampShape(ctx, x, y, color, false);
    };

    // Fixed: N-pixel brush now draws exactly N×N (was N+1 × N+1 for even sizes)
    PixelArtStudio.prototype.drawBrushStampShape = function (ctx, cx, cy, color, isEraser) {
        ctx.save();
        ctx.globalAlpha = (this.brushOpacity / 100);
        if (isEraser) {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = '#000000';
        } else {
            this._styleFill(ctx, color);
        }
        var targetData = this.colorTargetingEnabled && this.isColorTargetingTool(this.currentTool)
            ? ctx.getImageData(0, 0, this.width, this.height).data
            : null;
        var pressure = this.settings.pressure && this.pointerPressure > 0 ? this.pointerPressure : 1;
        var size = Math.max(1, Math.round(this.brushSize * pressure));
        if (size === 1) {
            if (cx >= 0 && cx < this.width && cy >= 0 && cy < this.height &&
                (!targetData || this.canEffectPixel(targetData, cx, cy))) {
                ctx.fillRect(cx, cy, 1, 1);
            }
            ctx.restore();
            return;
        }
        // For even sizes, top-left is cx - floor((size-1)/2); for odd, cx - floor(size/2)
        var half = Math.floor((size - 1) / 2);
        var startOffset = -half;
        var endOffset = size - 1 - half; // inclusive end
        for (var dy = startOffset; dy <= endOffset; dy++) {
            for (var dx = startOffset; dx <= endOffset; dx++) {
                var px = cx + dx, py = cy + dy;
                if (px < 0 || px >= this.width || py < 0 || py >= this.height) continue;
                var draw = false;
                switch (this.brushShape) {
                    case 'square': draw = true; break;
                    case 'circle':
                        // Distance from center (size-1)/2
                        var cdx = dx - (size - 1) / 2;
                        var cdy = dy - (size - 1) / 2;
                        draw = (cdx * cdx + cdy * cdy <= ((size - 1) / 2) * ((size - 1) / 2) + 0.01);
                        break;
                    case 'diamond': draw = (Math.abs(dx) + Math.abs(dy) <= half); break;
                    case 'cross': draw = (dx === 0 || dy === 0); break;
                    default: draw = true;
                }
                if (draw && (!targetData || this.canEffectPixel(targetData, px, py))) {
                    ctx.fillRect(px, py, 1, 1);
                }
            }
        }
        ctx.restore();
    };

    PixelArtStudio.prototype.drawCustomBrush = function (ctx, cx, cy, color) {
        var brush = this.currentCustomBrush;
        if (!brush) return;
        if (this.lastCustomBrushStamp &&
            U.distance(cx, cy, this.lastCustomBrushStamp.x, this.lastCustomBrushStamp.y) < this.customBrushSpacing) return;
        this.lastCustomBrushStamp = { x: cx, y: cy };
        // Scale by brushSize (1 = native size, 2 = 2×, etc.)
        var pressure = this.settings.pressure && this.pointerPressure > 0 ? this.pointerPressure : 1;
        var scale = Math.max(1, Math.round(this.brushSize * pressure));
        var halfW = 0;
        var halfH = 0;
        ctx.save();
        ctx.globalAlpha = (this.brushOpacity / 100);
        var tinted = this.getTintedBrush(color);
        var source = tinted;
        if (this.customBrushRotation || this.customBrushFlipX || this.customBrushFlipY) {
            var rotated = this.customBrushRotation === 90 || this.customBrushRotation === 270;
            var tw = rotated ? tinted.height : tinted.width;
            var th = rotated ? tinted.width : tinted.height;
            var transformed = document.createElement('canvas');
            transformed.width = tw; transformed.height = th;
            var tctx = transformed.getContext('2d');
            tctx.imageSmoothingEnabled = false;
            tctx.translate(tw / 2, th / 2);
            tctx.rotate(this.customBrushRotation * Math.PI / 180);
            tctx.scale(this.customBrushFlipX ? -1 : 1, this.customBrushFlipY ? -1 : 1);
            tctx.drawImage(tinted, -tinted.width / 2, -tinted.height / 2);
            source = transformed;
        }
        var drawW = source.width * scale;
        var drawH = source.height * scale;
        halfW = Math.floor(drawW / 2);
        halfH = Math.floor(drawH / 2);
        ctx.imageSmoothingEnabled = false;
        if (this.colorTargetingEnabled && this.isColorTargetingTool(this.currentTool)) {
            var tintedCtx = source.getContext('2d');
            var tintedData = tintedCtx.getImageData(0, 0, source.width, source.height).data;
            var targetData = ctx.getImageData(0, 0, this.width, this.height).data;
            ctx.globalCompositeOperation = 'source-over';
            for (var sy = 0; sy < source.height; sy++) {
                for (var sx = 0; sx < source.width; sx++) {
                    var sourceIndex = (sy * source.width + sx) * 4;
                    if (tintedData[sourceIndex + 3] === 0) continue;
                    var sourceColor = 'rgba(' + tintedData[sourceIndex] + ',' +
                        tintedData[sourceIndex + 1] + ',' + tintedData[sourceIndex + 2] + ',' +
                        (tintedData[sourceIndex + 3] / 255) + ')';
                    ctx.fillStyle = sourceColor;
                    for (var by = 0; by < scale; by++) {
                        for (var bx = 0; bx < scale; bx++) {
                            var px = cx - halfW + sx * scale + bx;
                            var py = cy - halfH + sy * scale + by;
                            if (px < 0 || px >= this.width || py < 0 || py >= this.height) continue;
                            if (this.canEffectPixel(targetData, px, py)) {
                                ctx.fillRect(px, py, 1, 1);
                            }
                        }
                    }
                }
            }
        } else {
            ctx.drawImage(source, cx - halfW, cy - halfH, drawW, drawH);
        }
        ctx.restore();
    };

    // LRU-bounded tint cache
    PixelArtStudio.prototype.getTintedBrush = function (color) {
        if (this._tintCache[color]) {
            // Move to end (most recent)
            var idx = this._tintCacheKeys.indexOf(color);
            if (idx >= 0) this._tintCacheKeys.splice(idx, 1);
            this._tintCacheKeys.push(color);
            return this._tintCache[color];
        }
        var brush = this.currentCustomBrush;
        var c = document.createElement('canvas');
        c.width = brush.width; c.height = brush.height;
        var ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(brush, 0, 0);
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, c.width, c.height);
        this._tintCache[color] = c;
        this._tintCacheKeys.push(color);
        // Evict oldest if over cap
        while (this._tintCacheKeys.length > TINT_CACHE_MAX) {
            var oldest = this._tintCacheKeys.shift();
            delete this._tintCache[oldest];
        }
        return c;
    };

    // ----- Shape previews (snapshot-restore pattern, no trail) -----
    PixelArtStudio.prototype.previewLine = function (x1, y1, x2, y2, color) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        this.drawLine(ctx, x1, y1, x2, y2, color);
    };

    PixelArtStudio.prototype.previewRect = function (x1, y1, x2, y2, color, filled) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        this.drawRect(ctx, x1, y1, x2, y2, color, filled);
    };

    PixelArtStudio.prototype.previewCircle = function (x1, y1, x2, y2, color, filled) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        this.drawCircle(ctx, x1, y1, x2, y2, color, filled);
    };

    PixelArtStudio.prototype.previewSelect = function (x1, y1, x2, y2) {
        var minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
        var minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
        this.selection = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
        this.selectionMask = null; // rectangle selection has no mask
        this.drawSelectionOverlay();
    };

    PixelArtStudio.prototype.previewCrop = function (x1, y1, x2, y2) {
        var minX = U.clamp(Math.min(x1, x2), 0, this.width - 1);
        var maxX = U.clamp(Math.max(x1, x2), 0, this.width - 1);
        var minY = U.clamp(Math.min(y1, y2), 0, this.height - 1);
        var maxY = U.clamp(Math.max(y1, y2), 0, this.height - 1);
        this.cropRect = {
            x: minX,
            y: minY,
            w: maxX - minX + 1,
            h: maxY - minY + 1
        };
        this.drawCropOverlay();
    };

    PixelArtStudio.prototype.drawCropOverlay = function () {
        var ctx = this.overlayCtx;
        var rect = this.cropRect;
        this.setOverlayTransform(ctx);
        ctx.clearRect(0, 0, this.width, this.height);
        if (!rect) return;

        // Dim the part that will be removed, while keeping the crop bounds
        // readable at any zoom level.
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        if (rect.y > 0) ctx.fillRect(0, 0, this.width, rect.y);
        if (rect.y + rect.h < this.height) {
            ctx.fillRect(0, rect.y + rect.h, this.width, this.height - rect.y - rect.h);
        }
        if (rect.x > 0) ctx.fillRect(0, rect.y, rect.x, rect.h);
        if (rect.x + rect.w < this.width) {
            ctx.fillRect(rect.x + rect.w, rect.y, this.width - rect.x - rect.w, rect.h);
        }
        ctx.lineWidth = 1 / this.zoom;
        ctx.setLineDash([1 / this.zoom, 1 / this.zoom]);
        ctx.lineDashOffset = this.marchingAntsOffset / this.zoom;
        ctx.strokeStyle = '#000000';
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
        ctx.lineDashOffset = (this.marchingAntsOffset + 0.5) / this.zoom;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
        ctx.restore();

        var info = U.$('#selection-info');
        if (info) info.textContent = 'Crop: ' + rect.w + '×' + rect.h;
        if (this.editorMode !== 'frames') this.renderFrameEditorViews();
    };

    PixelArtStudio.prototype.previewMarqueeColorSelection = function (x1, y1, x2, y2) {
        var minX = U.clamp(Math.min(x1, x2), 0, this.width - 1);
        var maxX = U.clamp(Math.max(x1, x2), 0, this.width - 1);
        var minY = U.clamp(Math.min(y1, y2), 0, this.height - 1);
        var maxY = U.clamp(Math.max(y1, y2), 0, this.height - 1);
        this.selection = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
        this.selectionMask = null;
        this.drawSelectionOverlay();
    };

    PixelArtStudio.prototype.previewMarqueeDelete = function (x1, y1, x2, y2) {
        this.previewMarqueeColorSelection(x1, y1, x2, y2);
    };

    PixelArtStudio.prototype.previewMarqueeZoom = function (x1, y1, x2, y2) {
        var minX = U.clamp(Math.min(x1, x2), 0, this.width - 1);
        var maxX = U.clamp(Math.max(x1, x2), 0, this.width - 1);
        var minY = U.clamp(Math.min(y1, y2), 0, this.height - 1);
        var maxY = U.clamp(Math.max(y1, y2), 0, this.height - 1);
        this.marqueeZoomRect = {
            x: minX,
            y: minY,
            w: maxX - minX + 1,
            h: maxY - minY + 1
        };
        this.drawMarqueeZoomOverlay();
    };
