/* Pixely Studio: adjustments zoom. Part 44 of 58; load order matters. */
'use strict';

    // ============================================================
    //  FILTERS
    // ============================================================

    PixelArtStudio.prototype.applyAdjustmentsToContext = function (ctx, settings) {
        if (!ctx) return false;
        settings = settings || {};
        var b = Number(settings.brightness) || 0;
        var c = Number(settings.contrast) || 0;
        var s = Number(settings.saturation) || 0;
        var h = Number(settings.hue) || 0;
        if (b === 0 && c === 0 && s === 0 && h === 0) return false;
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var contrastF = (259 * (c + 255)) / (255 * (259 - c));
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;
            var r = data[i], g = data[i + 1], bl = data[i + 2];
            r += b * 2.55; g += b * 2.55; bl += b * 2.55;
            r = contrastF * (r - 128) + 128;
            g = contrastF * (g - 128) + 128;
            bl = contrastF * (bl - 128) + 128;
            var gray = 0.299 * r + 0.587 * g + 0.114 * bl;
            r = gray + (r - gray) * (1 + s / 100);
            g = gray + (g - gray) * (1 + s / 100);
            bl = gray + (bl - gray) * (1 + s / 100);
            if (h !== 0) {
                var hsl = U.rgbToHsl(r, g, bl);
                hsl[0] = (hsl[0] + h) % 360;
                if (hsl[0] < 0) hsl[0] += 360;
                var rgb = U.hslToRgb(hsl[0], hsl[1], hsl[2]);
                r = rgb[0]; g = rgb[1]; bl = rgb[2];
            }
            data[i] = U.clamp(r, 0, 255);
            data[i + 1] = U.clamp(g, 0, 255);
            data[i + 2] = U.clamp(bl, 0, 255);
        }
        ctx.putImageData(imageData, 0, 0);
        return true;
    };

    PixelArtStudio.prototype.applyFilters = function () {
        var b = parseInt(U.$('#brightness').value, 10) || 0;
        var c = parseInt(U.$('#contrast').value, 10) || 0;
        var s = parseInt(U.$('#saturation').value, 10) || 0;
        var h = parseInt(U.$('#hue').value, 10) || 0;
        if (b === 0 && c === 0 && s === 0 && h === 0) { this.showToast('No filters to apply', 'info'); return; }
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        this.applyAdjustmentsToContext(ctx, {
            brightness: b,
            contrast: c,
            saturation: s,
            hue: h
        });
        this.compositeAllLayers();
        this.saveState();
        this.recordLastEffect('adjustments', {
            brightness: b,
            contrast: c,
            saturation: s,
            hue: h
        });
        this.resetFilters();
        this.showToast('Adjustments applied', 'success');
    };

    PixelArtStudio.prototype.resetFilters = function () {
        ['brightness', 'contrast', 'saturation', 'hue'].forEach(function (name) {
            var input = U.$('#' + name); if (input) input.value = 0;
            var val = U.$('#' + name + '-val'); if (val) val.textContent = 0;
        });
    };

    // ============================================================
    //  ZOOM / VIEW
    // ============================================================

    PixelArtStudio.prototype.getMaxZoom = function () {
        return MAX_ZOOM;
    };

    PixelArtStudio.prototype.zoomIn = function () {
        var nextZoom = Math.min(this.zoom * 2, this.getMaxZoom());
        if (nextZoom === this.zoom) return;
        this.zoom = nextZoom;
        this.updateCanvasSize();
    };
    PixelArtStudio.prototype.zoomOut = function () {
        var nextZoom = Math.max(Math.floor(this.zoom / 2), MIN_ZOOM);
        if (nextZoom === this.zoom) return;
        this.zoom = nextZoom;
        this.updateCanvasSize();
    };
    PixelArtStudio.prototype.zoomFit = function () {
        var area = this.getCanvasScrollHost();
        if (!area) return;
        var viewWidth = this.width;
        var viewHeight = this.height;
        if (this.editorMode === 'spritesheet') {
            var sheetLayout = this.getSpriteSheetLayout();
            viewWidth = sheetLayout.width;
            viewHeight = sheetLayout.height;
        } else if (this.editorMode === 'grid3x3') {
            viewWidth *= 3;
            viewHeight *= 3;
        }
        var maxW = area.clientWidth - 40;
        var maxH = area.clientHeight - 40;
        var sx = maxW / viewWidth;
        var sy = maxH / viewHeight;
        this.zoom = U.clamp(Math.floor(Math.min(sx, sy)), MIN_ZOOM, this.getMaxZoom());
        if (this.editorMode !== 'frames') {
            this.editorViewPan[this.editorMode] = { x: 0, y: 0 };
            area.scrollLeft = 0;
            area.scrollTop = 0;
        }
        this.updateCanvasSize();
        if (this.editorMode !== 'frames') this.applyEditorViewPan(this.editorMode);
    };

    PixelArtStudio.prototype.zoomToMarquee = function (rect) {
        if (!rect || rect.w < MIN_MARQUEE_ZOOM_SIZE || rect.h < MIN_MARQUEE_ZOOM_SIZE) return;
        var area = this.getCanvasScrollHost();
        if (!area) return;

        // Leave a small, consistent breathing room around the selected area.
        var availableWidth = Math.max(1, area.clientWidth - 40);
        var availableHeight = Math.max(1, area.clientHeight - 40);
        var fittedZoom = Math.floor(Math.min(
            availableWidth / rect.w,
            availableHeight / rect.h
        ));
        this.zoom = U.clamp(fittedZoom, MIN_ZOOM, this.getMaxZoom());
        this.updateCanvasSize();

        // Keep the selected region under the viewport center after the
        // canvas is resized. Bounding rectangles work for both the regular
        // canvas area and layouts with an inner split pane.
        if (!this.canvas) return;
        var areaRect = area.getBoundingClientRect();
        var canvasRect = this.canvas.getBoundingClientRect();
        var section = this.viewSection || { x: 0, y: 0 };
        var centerX = canvasRect.left + (rect.x - section.x + rect.w / 2) * this.zoom;
        var centerY = canvasRect.top + (rect.y - section.y + rect.h / 2) * this.zoom;
        var nextLeft = area.scrollLeft + centerX - (areaRect.left + area.clientWidth / 2);
        var nextTop = area.scrollTop + centerY - (areaRect.top + area.clientHeight / 2);
        area.scrollLeft = U.clamp(nextLeft, 0, Math.max(0, area.scrollWidth - area.clientWidth));
        area.scrollTop = U.clamp(nextTop, 0, Math.max(0, area.scrollHeight - area.clientHeight));
    };

    PixelArtStudio.prototype.toggleGrid = function () {
        this.showGrid = !this.showGrid;
        var btn = U.$('#grid-toggle');
        if (btn) {
            btn.classList.toggle('active', this.showGrid);
            btn.setAttribute('aria-pressed', String(this.showGrid));
        }
        this.drawGrid();
    };

    PixelArtStudio.prototype.toggleOnionSkin = function () {
        this.showOnionSkin = !this.showOnionSkin;
        var btn = U.$('#onion-skin');
        if (btn) {
            btn.classList.toggle('active', this.showOnionSkin);
            btn.setAttribute('aria-pressed', String(this.showOnionSkin));
        }
        this.updateOnionSkin();
    };

    PixelArtStudio.prototype.toggleReference = function () {
        this.showReference = !this.showReference;
        var btn = U.$('#reference-toggle');
        if (btn) {
            btn.classList.toggle('active', this.showReference);
            btn.setAttribute('aria-pressed', String(this.showReference));
        }
        if (!this.showReference) {
            this.referenceCtx.clearRect(0, 0, this.width, this.height);
            return;
        }
        // Trigger file picker to load a reference image
        var inp = U.$('#import-reference');
        if (inp) inp.click();
    };

    PixelArtStudio.prototype.importReference = function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) {
            // User cancelled — turn reference off
            this.showReference = false;
            var btn = U.$('#reference-toggle');
            if (btn) {
                btn.classList.remove('active');
                btn.setAttribute('aria-pressed', 'false');
            }
            return;
        }
        if (!file.type.startsWith('image/')) {
            this.showToast('Not an image', 'error');
            return;
        }
        var self = this;
        var img = new Image();
        img.onload = function () {
            self.referenceImage = img;
            self.renderReferenceOverlay();
            self.renderReferenceSplit();
            if (self.referenceSplitMode) {
                var layout = U.$('#split-reference-layout');
                var splitButton = U.$('#reference-split-toggle');
                if (layout) layout.classList.add('split-active');
                if (splitButton) {
                    splitButton.classList.add('active');
                    splitButton.setAttribute('aria-pressed', 'true');
                }
                self.setReferenceSplitter(self.referenceSplitter);
            }
            self.showToast('Reference image loaded', 'success');
            URL.revokeObjectURL(img.src);
        };
        img.onerror = function () { self.showToast('Failed to load reference', 'error'); };
        img.src = URL.createObjectURL(file);
        e.target.value = '';
    };

    PixelArtStudio.prototype.setReferenceSplitter = function (value) {
        this.referenceSplitter = U.clamp(Number(value) || 50, 25, 75);
        var layout = U.$('#split-reference-layout');
        if (layout) layout.style.setProperty('--reference-split', this.referenceSplitter + '%');
        if (this.referenceSplitMode) this.scheduleViewportResize();
    };

    PixelArtStudio.prototype.renderReferenceSplit = function () {
        var canvas = this.referenceSplitCanvas;
        var ctx = this.referenceSplitCtx;
        if (!canvas || !ctx || !this.referenceImage) return;
        var img = this.referenceImage;
        var sourceW = img.naturalWidth || img.width;
        var sourceH = img.naturalHeight || img.height;
        // Keep the split reference at true 1:1 backing-pixel resolution. CSS
        // zoom changes its display size without resampling or distorting it.
        if (canvas.width !== sourceW) canvas.width = sourceW;
        if (canvas.height !== sourceH) canvas.height = sourceH;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, sourceW, sourceH);
        ctx.globalAlpha = 1;
        ctx.drawImage(img, 0, 0, sourceW, sourceH);
        canvas.style.width = Math.max(1, Math.round(sourceW * this.referenceZoom)) + 'px';
        canvas.style.height = Math.max(1, Math.round(sourceH * this.referenceZoom)) + 'px';
    };

    PixelArtStudio.prototype.setReferenceZoom = function (value) {
        this.referenceZoom = U.clamp(Math.round(Number(value) || 1), 1, 16);
        var zoomInput = U.$('#reference-zoom');
        if (zoomInput) zoomInput.value = String(this.referenceZoom);
        var zoomOutput = U.$('#reference-zoom-value');
        if (zoomOutput) zoomOutput.textContent = this.referenceZoom + ':1';
        this.renderReferenceSplit();
    };

    PixelArtStudio.prototype.onReferencePointerDown = function (e) {
        if (!this.referenceSplitMode) return;
        if ((this.currentTool === 'eyedropper' || this.currentTool === 'color-picker') &&
            e.target === this.referenceSplitCanvas) return;
        var pane = U.$('#reference-split-pane');
        if (!pane) return;
        e.preventDefault();
        this.referencePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { pane.setPointerCapture(e.pointerId); } catch (err) { /* Safari may reject after handoff */ }
        if (this.referencePointers.size === 2) {
            var points = Array.from(this.referencePointers.values());
            this.referencePinchStartDist = U.distance(points[0].x, points[0].y, points[1].x, points[1].y);
            this.referencePinchStartZoom = this.referenceZoom;
            this.referencePanStart = null;
        } else if (this.currentTool === 'pan') {
            this.referencePanStart = {
                x: e.clientX, y: e.clientY,
                scrollLeft: pane.scrollLeft, scrollTop: pane.scrollTop
            };
        }
    };

    PixelArtStudio.prototype.onReferencePointerMove = function (e) {
        if (!this.referencePointers.has(e.pointerId)) return;
        this.referencePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        var pane = U.$('#reference-split-pane');
        if (!pane) return;
        if (this.referencePointers.size === 2 && this.referencePinchStartDist > 10) {
            var points = Array.from(this.referencePointers.values());
            var dist = U.distance(points[0].x, points[0].y, points[1].x, points[1].y);
            this.setReferenceZoom(this.referencePinchStartZoom * dist / this.referencePinchStartDist);
            e.preventDefault();
        } else if (this.referencePointers.size === 1 && this.currentTool === 'pan' && this.referencePanStart) {
            pane.scrollLeft = this.referencePanStart.scrollLeft - (e.clientX - this.referencePanStart.x);
            pane.scrollTop = this.referencePanStart.scrollTop - (e.clientY - this.referencePanStart.y);
            e.preventDefault();
        }
    };

    PixelArtStudio.prototype.onReferencePointerUp = function (e) {
        this.referencePointers.delete(e.pointerId);
        if (this.referencePointers.size < 2) this.referencePinchStartDist = 0;
        if (!this.referencePointers.size) this.referencePanStart = null;
    };

    PixelArtStudio.prototype.renderReferenceOverlay = function () {
        if (!this.referenceCtx) return;
        var section = this.viewSection || { x: 0, y: 0, w: this.width, h: this.height };
        this.referenceCtx.clearRect(0, 0, section.w, section.h);
        if (!this.referenceImage || !this.showReference) return;
        var img = this.referenceImage;
        var scale = this.referenceFitMode === 'crop'
            ? Math.max(this.width / Math.max(1, img.width), this.height / Math.max(1, img.height))
            : Math.min(this.width / Math.max(1, img.width), this.height / Math.max(1, img.height));
        var drawW = Math.max(1, Math.round(img.width * scale));
        var drawH = Math.max(1, Math.round(img.height * scale));
        var drawX = Math.floor((this.width - drawW) / 2);
        var drawY = Math.floor((this.height - drawH) / 2);
        this.referenceCtx.globalAlpha = this.referenceOpacity / 100;
        this.referenceCtx.drawImage(img, drawX - section.x, drawY - section.y, drawW, drawH);
        this.referenceCtx.globalAlpha = 1;
    };

    PixelArtStudio.prototype.toggleReferenceSplit = function () {
        if (!this.referenceImage) {
            this.showToast('Load a reference image first', 'info');
            this.toggleReference();
            return;
        }
        this.referenceSplitMode = !this.referenceSplitMode;
        var layout = U.$('#split-reference-layout');
        var button = U.$('#reference-split-toggle');
        if (layout) layout.classList.toggle('split-active', this.referenceSplitMode);
        if (button) {
            button.classList.toggle('active', this.referenceSplitMode);
            button.setAttribute('aria-pressed', String(this.referenceSplitMode));
        }
        this.setReferenceSplitter(this.referenceSplitter);
        this.renderReferenceSplit();
        this.scheduleViewportResize();
        this.persistReferenceSplitSettings();
        this.showToast(this.referenceSplitMode ? 'Split reference pane enabled' : 'Split reference pane disabled', 'info');
    };

    PixelArtStudio.prototype.pickReferenceColor = function (x, y) {
        var canvas = this.referenceSplitCanvas;
        var pixel = this.sampleCanvasPixel(this.referenceSplitCtx, x, y);
        if (!canvas || !pixel) return;
        if (pixel.a === 0) {
            this.setPrimaryColor(TRANSPARENT);
            this.showToast('Picked: transparent from reference', 'info');
            return;
        }
        var hex = U.rgbToHex(pixel.r, pixel.g, pixel.b);
        this.setPrimaryColor(hex);
        this.addRecentColor(hex);
        this.showToast('Picked from reference: ' + hex, 'info');
    };
