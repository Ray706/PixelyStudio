/* Pixely Studio: text symmetry picking. Part 19 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.pasteSelection = function () {
        if (!this.clipboard) { this.showToast('Nothing to paste', 'info'); return; }
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        // An active selection is the paste destination. Align the pasted
        // pixels with its top-left corner; otherwise keep the existing
        // centered-paste behavior.
        var px = this.selection
            ? this.selection.x
            : Math.floor((this.width - this.clipboard.w) / 2);
        var py = this.selection
            ? this.selection.y
            : Math.floor((this.height - this.clipboard.h) / 2);
        var tmp = document.createElement('canvas');
        tmp.width = this.clipboard.w; tmp.height = this.clipboard.h;
        tmp.getContext('2d').putImageData(this.clipboard.data, 0, 0);
        ctx.drawImage(tmp, px, py);
        // Select the pasted region so the user can move it
        this.selection = { x: px, y: py, w: this.clipboard.w, h: this.clipboard.h };
        this.selectionMask = null;
        this.drawSelectionOverlay();
        this.compositeAllLayers();
        this.saveState();
        this.showToast('Pasted ' + this.clipboard.w + '×' + this.clipboard.h, 'info');
    };

    PixelArtStudio.prototype.openTextModal = function (x, y) {
        this._textPos = { x: x, y: y };
        var input = U.$('#text-input-value');
        if (input) input.value = '';
        this.openModal('text-input-modal');
        if (input) setTimeout(function () { input.focus(); }, 50);
    };

    PixelArtStudio.prototype.performTextInsert = function () {
        var text = (U.$('#text-input-value') || {}).value || '';
        var size = parseInt((U.$('#text-input-size') || {}).value, 10) || 8;
        if (!text) { this.closeModal('text-input-modal'); return; }
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        ctx.save();
        this._styleFill(ctx, this.primaryColor);
        ctx.globalAlpha = this.brushOpacity / 100;
        ctx.font = size + 'px monospace';
        ctx.textBaseline = 'top';
        ctx.fillText(text, this._textPos.x, this._textPos.y);
        ctx.restore();
        this.compositeAllLayers();
        this.saveState();
        this.closeModal('text-input-modal');
        this.showToast('Text added', 'success');
    };

    // ----- Symmetry -----
    PixelArtStudio.prototype.getSymmetryPoints = function (x, y) {
        var pts = [{ x: x, y: y }];
        switch (this.symmetryMode) {
            case 'horizontal':
                pts.push({ x: this.width - 1 - x, y: y }); break;
            case 'vertical':
                pts.push({ x: x, y: this.height - 1 - y }); break;
            case 'both':
                pts.push({ x: this.width - 1 - x, y: y });
                pts.push({ x: x, y: this.height - 1 - y });
                pts.push({ x: this.width - 1 - x, y: this.height - 1 - y });
                break;
            case 'radial':
                var cx = this.width / 2, cy = this.height / 2;
                var angle = Math.atan2(y - cy, x - cx);
                var dist = U.distance(x, y, cx, cy);
                for (var i = 1; i < 8; i++) {
                    var a = angle + (Math.PI * 2 * i) / 8;
                    pts.push({
                        x: Math.round(cx + Math.cos(a) * dist),
                        y: Math.round(cy + Math.sin(a) * dist)
                    });
                }
                break;
        }
        return pts;
    };

    // ============================================================
    //  TOOL SELECTION
    // ============================================================

    PixelArtStudio.prototype.selectTool = function (tool) {
        var previousTool = this.currentTool;
        if (previousTool === 'pan' || previousTool === 'marquee-zoom') {
            this.cancelPanZoomInteraction();
        }
        this.currentTool = tool;
        if (tool !== 'marquee-zoom') this.marqueeZoomRect = null;
        this.cropRect = null;
        if (tool === 'crop') {
            // A previous selection's marching-ants loop would otherwise
            // repaint over the crop bounds while the user drags.
            this.pauseMarchingAnts();
            this.clearOverlay();
        } else if (previousTool === 'crop') {
            this.resumeMarchingAnts();
        }
        this.setColorPickGridSuppressed(
            this.isColorPickingTool(tool) || this.colorTargetPickerActive
        );
        U.$$('.tool-btn').forEach(function (b) {
            b.classList.toggle('active', b.dataset.tool === tool ||
                (tool === 'marquee-color-picker' && b.dataset.tool === 'color-picker') ||
                (tool === 'marquee-delete' && b.dataset.tool === 'eraser'));
        });
        U.$$('.mobile-tool').forEach(function (b) {
            if (b.dataset.tool === 'undo' || b.dataset.tool === 'redo') return;
            b.classList.toggle('active', b.dataset.tool === tool ||
                (tool === 'marquee-color-picker' && b.dataset.tool === 'color-picker') ||
                (tool === 'marquee-delete' && b.dataset.tool === 'eraser'));
        });
        var label = tool;
        var active = document.querySelector('.tool-btn[data-tool="' + tool + '"]');
        if (tool === 'marquee-color-picker') label = 'Marquee Color Select & Delete';
        if (tool === 'marquee-delete') label = 'Marquee Delete';
        if (active) label = active.title || tool;
        var info = U.$('#current-tool-info');
        if (info) info.textContent = label;
        this.canvas.style.cursor = (tool === 'eyedropper' || tool === 'color-picker' ||
            tool === 'marquee-color-picker' || tool === 'marquee-delete' || tool === 'marquee-zoom') ? 'crosshair' :
            (tool === 'bucket') ? 'cell' :
            (tool === 'move') ? 'move' :
            (tool === 'pan') ? 'grab' :
                (tool === 'select' || tool === 'crop' || tool === 'lasso' || tool === 'magic-wand') ? 'crosshair' :
                    this.settings.cursorCrosshair ? 'crosshair' : 'default';
        if (this.referenceSplitCanvas) {
            this.referenceSplitCanvas.style.cursor = (tool === 'eyedropper' || tool === 'color-picker')
                ? 'crosshair' : tool === 'pan' ? 'grab' : 'default';
        }
        this.updateEditorSurfaceCursor();
        if (!this.isShapeTool(tool) || previousTool === 'crop') this.clearOverlay();
    };

    // ============================================================
    //  COLOR
    // ============================================================

    PixelArtStudio.prototype.isColorPickingTool = function (tool) {
        return tool === 'eyedropper' ||
            tool === 'color-picker' ||
            tool === 'marquee-color-picker';
    };

    // The grid is a separate display-only canvas, but hiding it while a
    // picker is active prevents the user from confusing grid lines with
    // artwork. Keep showGrid untouched so the user's preference is restored
    // exactly when the picker exits.
    PixelArtStudio.prototype.setColorPickGridSuppressed = function (suppressed) {
        suppressed = !!suppressed;
        if (suppressed) {
            if (this.colorPickGridSuppressed) return;
            this.colorPickGridSuppressed = true;
            this.colorPickGridWasVisible = !!this.showGrid;
            if (this.colorPickGridWasVisible && this.gridCanvas) {
                this.gridCanvas.style.visibility = 'hidden';
            }
            return;
        }
        if (!this.colorPickGridSuppressed) return;
        this.colorPickGridSuppressed = false;
        if (this.colorPickGridWasVisible && this.gridCanvas) {
            this.gridCanvas.style.visibility = '';
            this.drawGrid();
        }
        this.colorPickGridWasVisible = false;
    };

    // Native <input type="color"> dialogs may provide a screen eyedropper.
    // Hide the display grid for that entire native-picker interaction, then
    // restore it on selection, cancel, focus return, or the next page input.
    PixelArtStudio.prototype.prepareNativeColorPicker = function (input) {
        if (!input) return;
        if (this.nativeColorPickerCleanup) this.nativeColorPickerCleanup();

        var self = this;
        var cleanedUp = false;
        var cleanup = function () {
            if (cleanedUp) return;
            cleanedUp = true;
            input.removeEventListener('change', cleanup);
            window.removeEventListener('focus', cleanup);
            document.removeEventListener('pointerdown', cleanup, true);
            document.removeEventListener('keydown', cleanup, true);
            if (self.nativeColorPickerCleanup === cleanup) {
                self.nativeColorPickerCleanup = null;
            }
            self.setColorPickGridSuppressed(
                self.isColorPickingTool(self.currentTool) || self.colorTargetPickerActive
            );
        };
        this.nativeColorPickerCleanup = cleanup;
        input.addEventListener('change', cleanup);
        window.addEventListener('focus', cleanup);
        document.addEventListener('pointerdown', cleanup, true);
        document.addEventListener('keydown', cleanup, true);
        this.setColorPickGridSuppressed(true);
    };

    // Sample one integer backing-canvas pixel. getImageData reads the source
    // buffer directly, so CSS zoom, image-rendering, and display overlays
    // cannot introduce interpolation or grid colors into the result.
    PixelArtStudio.prototype.sampleCanvasPixel = function (ctx, x, y) {
        if (!ctx || !ctx.canvas) return null;
        var px = Math.floor(Number(x));
        var py = Math.floor(Number(y));
        if (!isFinite(px) || !isFinite(py) ||
            px < 0 || py < 0 || px >= ctx.canvas.width || py >= ctx.canvas.height) {
            return null;
        }
        var smoothing = ctx.imageSmoothingEnabled;
        var data;
        try {
            // Sampling itself is buffer-based, but keeping this context
            // nearest-neighbour-safe also protects callers that redraw before
            // sampling a source canvas.
            ctx.imageSmoothingEnabled = false;
            data = ctx.getImageData(px, py, 1, 1).data;
        } finally {
            ctx.imageSmoothingEnabled = smoothing;
        }
        return { r: data[0], g: data[1], b: data[2], a: data[3] };
    };

    PixelArtStudio.prototype._isTransparent = function (color) { return color === TRANSPARENT; };

    // Applies a fill color to the layer ctx, using destination-out (erase)
    // when the color is transparent so users can draw/fill with transparency.
    PixelArtStudio.prototype._styleFill = function (ctx, color) {
        if (this._isTransparent(color)) {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = '#000000';
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = color;
        }
    };

    // Renders a checkerboard background onto a swatch div's element background.
    PixelArtStudio.prototype._setSwatchBackground = function (el, color) {
        if (!el) return;
        if (this._isTransparent(color)) {
            el.style.background = '';
            el.style.backgroundColor = 'transparent';
            el.style.backgroundImage = '';
            el.classList.add('transparent-swatch');
        } else {
            el.classList.remove('transparent-swatch');
            // Set both properties so the live color is reflected even when
            // a browser preserves a prior background-image/shorthand value
            // from the checkerboard state.
            el.style.background = color;
            el.style.backgroundColor = color;
            el.style.backgroundImage = 'none';
        }
    };

    PixelArtStudio.prototype.setPrimaryColor = function (hex, options) {
        options = options || {};
        var normalized = this._isTransparent(hex) ? TRANSPARENT : String(hex || '').toLowerCase();
        this.primaryColor = normalized;
        this._setSwatchBackground(U.$('#primary-color'), normalized);
        var ch = U.$('#color-hex'); if (ch) ch.textContent = this._isTransparent(normalized) ? 'HEX: Transparent' : 'HEX: ' + normalized.toUpperCase();
        if (this._isTransparent(normalized)) return;
        var cp = U.$('#color-picker'); if (cp) cp.value = normalized;
        this.syncColorSliders(normalized, options);
        this.addRecentColor(normalized);
    };

    PixelArtStudio.prototype.setSecondaryColor = function (hex) {
        this.secondaryColor = hex;
        this._setSwatchBackground(U.$('#secondary-color'), hex);
        var scp = U.$('#secondary-color-picker'); if (scp && !this._isTransparent(hex)) scp.value = hex;
    };

    PixelArtStudio.prototype.swapColors = function () {
        var tmp = this.primaryColor;
        this.primaryColor = this.secondaryColor;
        this.secondaryColor = tmp;
        this._setSwatchBackground(U.$('#primary-color'), this.primaryColor);
        this._setSwatchBackground(U.$('#secondary-color'), this.secondaryColor);
        var cp = U.$('#color-picker'); if (cp && !this._isTransparent(this.primaryColor)) cp.value = this.primaryColor;
        var scp = U.$('#secondary-color-picker'); if (scp && !this._isTransparent(this.secondaryColor)) scp.value = this.secondaryColor;
        if (!this._isTransparent(this.primaryColor)) this._syncHSVSliders(this.primaryColor);
    };

    PixelArtStudio.prototype.addRecentColor = function (hex) {
        // Dedupe
        var idx = this.recentColors.indexOf(hex);
        if (idx >= 0) this.recentColors.splice(idx, 1);
        this.recentColors.unshift(hex);
        if (this.recentColors.length > RECENT_COLORS_MAX) this.recentColors.length = RECENT_COLORS_MAX;
        this.renderRecentColors();
    };

    PixelArtStudio.prototype.renderRecentColors = function () {
        var container = U.$('#recent-colors');
        if (!container) return;
        U.clearChildren(container);
        var self = this;
        this.recentColors.forEach(function (color) {
            var div = document.createElement('div');
            div.className = 'palette-color recent-color';
            div.style.backgroundColor = color;
            div.title = color;
            div.setAttribute('role', 'button');
            div.setAttribute('tabindex', '0');
            div.setAttribute('aria-label', 'Recent color ' + color);
            div.addEventListener('click', function () { self.setPrimaryColor(color); });
            div.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); self.setPrimaryColor(color); }
            });
            container.appendChild(div);
        });
    };

    // ============================================================
    //  COLOR TARGETING
    // ============================================================

    PixelArtStudio.prototype.setPaletteTab = function (tabName) {
        var activeTab = tabName === 'targets' ? 'targets' : (tabName === 'ramp' ? 'ramp' : 'palette');
        U.$$('.palette-tab').forEach(function (tab) {
            var selected = tab.dataset.paletteTab === activeTab;
            tab.classList.toggle('active', selected);
            tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        });
        U.$$('[data-palette-panel]').forEach(function (panel) {
            panel.hidden = panel.dataset.palettePanel !== activeTab;
        });
    };

    PixelArtStudio.prototype.normalizeEffectColor = function (color) {
        if (this._isTransparent(color)) return TRANSPARENT;
        if (typeof color !== 'string') return null;
        var value = color.trim().toLowerCase();
        return /^#[0-9a-f]{6}$/.test(value) ? value : null;
    };

    PixelArtStudio.prototype.getPixelColorKey = function (data, index) {
        if (data[index + 3] === 0) return TRANSPARENT;
        return U.rgbToHex(data[index], data[index + 1], data[index + 2]).toLowerCase();
    };

    PixelArtStudio.prototype.isEffectColor = function (color) {
        var normalized = this.normalizeEffectColor(color);
        return normalized !== null && this.effectColors.indexOf(normalized) >= 0;
    };

    PixelArtStudio.prototype.isColorTargetingTool = function (tool) {
        return tool === 'pencil' || tool === 'bucket' || tool === 'eraser';
    };

    PixelArtStudio.prototype.canEffectPixel = function (data, x, y) {
        if (!this.colorTargetingEnabled) return true;
        var index = (y * this.width + x) * 4;
        return this.isEffectColor(this.getPixelColorKey(data, index));
    };

    PixelArtStudio.prototype.setColorTargetingEnabled = function (enabled) {
        enabled = !!enabled;
        if (enabled && !this.effectColors.length) {
            this.showToast('Add at least one target color first', 'info');
            return;
        }
        this.colorTargetingEnabled = enabled;
        this.updateColorTargetingUI();
        this.showToast(enabled ? 'Color targeting enabled' : 'Color targeting disabled', 'info');
    };
