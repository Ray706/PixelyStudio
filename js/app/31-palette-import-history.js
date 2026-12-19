/* Pixely Studio: palette import history. Part 31 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.addImportedPalette = function (palette) {
        if (!palette || !Array.isArray(palette.colors) || !palette.colors.length) return;
        var baseKey = 'imported_' + Date.now();
        var key = baseKey;
        var suffix = 1;
        while (this.customPalettes[key]) key = baseKey + '_' + suffix++;
        this.customPalettes[key] = palette;
        this.populatePaletteSelect();
        this.setSelect(U.$('#palette-select'), key);
        this.loadPalette(key);
        this.persistCustomPalettes();
        this.showToast('Palette "' + palette.name + '" imported (' + palette.colors.length + ' colors)', 'success');
    };

    PixelArtStudio.prototype.persistCustomPalettes = function () {
        if (this.storage) {
            try { this.storage.setItem('pixelcraft_custom_palettes', JSON.stringify(this.customPalettes)); }
            catch (err) { /* ignore quota errors */ }
        }
        this.saveIndexedDBRecord('libraries', {
            customPalettes: this.customPalettes,
            customBrushes: this.customBrushes
        });
    };

    PixelArtStudio.prototype.loadCustomPalettes = function () {
        if (!this.storage) return;
        try {
            var saved = this.storage.getItem('pixelcraft_custom_palettes');
            if (saved) this.customPalettes = JSON.parse(saved) || {};
        } catch (err) { this.customPalettes = {}; }
    };

    PixelArtStudio.prototype.extractPalette = function () {
        var imageData = this.ctx.getImageData(0, 0, this.width, this.height);
        var countInput = U.$('#palette-extract-count');
        var rawCount = countInput ? String(countInput.value).trim() : '';
        var requestedCount = rawCount === '' ? DEFAULT_PALETTE_EXTRACT_COLORS : Number(rawCount);
        var targetColors = isFinite(requestedCount)
            ? Math.floor(requestedCount)
            : DEFAULT_PALETTE_EXTRACT_COLORS;
        targetColors = U.clamp(
            targetColors,
            MIN_PALETTE_EXTRACT_COLORS,
            MAX_PALETTE_EXTRACT_COLORS
        );
        if (countInput) countInput.value = targetColors;
        var colors = (PaletteExtractor && PaletteExtractor.extract)
            ? PaletteExtractor.extract(imageData, targetColors).map(function (color) {
                return U.rgbToHex(color.r, color.g, color.b);
            })
            : [];
        if (colors.length === 0) { this.showToast('No colors found', 'warning'); return; }
        var key = 'extracted_' + Date.now();
        this.customPalettes[key] = { name: 'Extracted ' + new Date().toLocaleTimeString(), colors: colors };
        this.populatePaletteSelect();
        this.setSelect(U.$('#palette-select'), key);
        this.loadPalette(key);
        this.persistCustomPalettes();
        this.showToast('Extracted ' + colors.length + ' colors', 'success');
    };

    // ============================================================
    //  HISTORY (Undo / Redo) — complete project snapshots
    // ============================================================

    PixelArtStudio.prototype._captureAllCanvasData = function () {
        var self = this;
        var previous = this._historyCanvasCache;
        var next = new WeakMap();
        var allFrames = this.frames.map(function (frame) {
            return frame.canvases.map(function (canvas) {
                if (!canvas) return null;
                var current = canvas.getContext('2d').getImageData(0, 0, self.width, self.height);
                var cached = previous && previous.get(canvas);
                var data = cached && self._imageDataEquals(cached, current) ? cached : current;
                next.set(canvas, data);
                return data;
            });
        });
        this._historyCanvasCache = next;
        return allFrames;
    };

    PixelArtStudio.prototype._imageDataEquals = function (a, b) {
        if (!a || !b || a.width !== b.width || a.height !== b.height ||
            !a.data || !b.data || a.data.length !== b.data.length) return false;
        for (var i = 0; i < a.data.length; i++) {
            if (a.data[i] !== b.data[i]) return false;
        }
        return true;
    };

    PixelArtStudio.prototype._captureLayerData = function () {
        return this.layers.map(function (layer) {
            return {
                name: layer.name,
                visible: layer.visible !== false,
                opacity: layer.opacity == null ? 100 : layer.opacity,
                color: normalizeLayerColor(layer.color)
            };
        });
    };

    PixelArtStudio.prototype._historyBytes = function () {
        var seen = new Set();
        var bytes = 0;
        var addImageData = function (imageData) {
            if (!imageData || !imageData.data || seen.has(imageData)) return;
            seen.add(imageData);
            bytes += imageData.data.byteLength;
        };
        this.history.forEach(function (entry) {
            if (entry.allFrames) {
                entry.allFrames.forEach(function (frame) {
                    frame.forEach(addImageData);
                });
            } else {
                addImageData(entry.data);
            }
        });
        return bytes;
    };

    PixelArtStudio.prototype._trimHistoryForSave = function () {
        var maxEntries = Math.max(1, Number(this.maxHistory) || DEFAULT_HISTORY);
        while (this.history.length > 1 &&
            (this.history.length > maxEntries || this._historyBytes() > MAX_HISTORY_BYTES)) {
            this.history.shift();
            this.historyIndex = Math.max(-1, this.historyIndex - 1);
        }
    };

    PixelArtStudio.prototype.saveState = function (options) {
        this.ensureFrameLayerConsistency();
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        if (this.historyIndex < this.history.length - 1) {
            this.history = this.history.slice(0, this.historyIndex + 1);
        }
        var allFrames = this._captureAllCanvasData();
        var snapshot = allFrames[this.currentFrame] &&
            allFrames[this.currentFrame][this.currentLayer];
        if (!snapshot) snapshot = ctx.getImageData(0, 0, this.width, this.height);
        this.history.push({
            frame: this.currentFrame,
            layer: this.currentLayer,
            width: this.width,
            height: this.height,
            data: snapshot,
            // A history entry must be self-contained. Storing only the active
            // layer means undoing an edit after switching layers can restore
            // pixels into the wrong layer and leave the other layers changed.
            // Keep the complete canvas tree and layer metadata together so a
            // restore is an atomic project-state change. The `options`
            // argument remains accepted for callers that explicitly document
            // a full-project operation.
            allFrames: allFrames,
            frameNames: this.frames.map(function (frame) {
                return frame.name || null;
            }),
            frameNumbers: this.frames.map(function (frame) { return frame.defaultNumber || null; }),
            frameIds: this.frames.map(function (frame) { return frame.id; }),
            gridPlacements: this.gridPlacements.slice(),
            frameBookmarks: this.normalizeFrameBookmarks().slice(),
            layers: this._captureLayerData(),
            guides: this.guides.map(function (guide) {
                return {
                    id: guide.id,
                    orientation: guide.orientation,
                    position: guide.position
                };
            })
        });
        this.historyIndex = this.history.length - 1;
        this._trimHistoryForSave();
        var status = U.$('#file-status');
        if (status) status.textContent = 'Modified';
    };

    PixelArtStudio.prototype.openHistoryModal = function () {
        this.renderHistoryPanel();
        this.openModal('history-modal');
    };

    PixelArtStudio.prototype.renderHistoryPanel = function () {
        var list = U.$('#history-list');
        if (!list) return;
        U.clearChildren(list);
        if (!this.history.length) {
            var empty = document.createElement('p');
            empty.textContent = 'No history yet.';
            list.appendChild(empty);
            return;
        }
        var self = this;
        for (var i = this.history.length - 1; i >= 0; i--) {
            (function (historyIndex) {
                var snap = self.history[historyIndex];
                var button = document.createElement('button');
                button.type = 'button';
                button.className = 'history-entry' + (historyIndex === self.historyIndex ? ' active' : '');
                button.setAttribute('role', 'listitem');
                button.setAttribute('aria-label', 'History step ' + (historyIndex + 1) +
                    (historyIndex === self.historyIndex ? ', current' : ''));
                var thumb = document.createElement('canvas');
                thumb.width = 32; thumb.height = 32;
                var tctx = thumb.getContext('2d');
                tctx.imageSmoothingEnabled = false;
                if (snap.data) tctx.putImageData(snap.data, 0, 0);
                var label = document.createElement('span');
                label.className = 'history-entry-label';
                label.textContent = 'Step ' + (historyIndex + 1) + ' · Frame ' +
                    (snap.frame + 1) + ' · Layer ' + (snap.layer + 1) +
                    ' · ' + snap.width + '×' + snap.height;
                button.appendChild(thumb);
                button.appendChild(label);
                button.addEventListener('click', function () {
                    self.historyIndex = historyIndex;
                    self._restoreHistoryEntry(snap);
                    self.renderHistoryPanel();
                });
                list.appendChild(button);
            })(i);
        }
    };

    PixelArtStudio.prototype.undo = function () {
        if (this.historyIndex <= 0) { this.showToast('Nothing to undo', 'info'); return; }
        this.historyIndex--;
        this._restoreHistoryEntry(this.history[this.historyIndex]);
    };

    PixelArtStudio.prototype.redo = function () {
        if (this.historyIndex >= this.history.length - 1) { this.showToast('Nothing to redo', 'info'); return; }
        this.historyIndex++;
        this._restoreHistoryEntry(this.history[this.historyIndex]);
    };

    PixelArtStudio.prototype._restoreHistoryEntry = function (snap) {
        if (!snap) return;
        this.guides = Array.isArray(snap.guides) ? snap.guides.map(function (guide) {
            return {
                id: guide.id,
                orientation: guide.orientation,
                position: guide.position
            };
        }) : [];
        if (snap.allFrames) {
            this.width = snap.width;
            this.height = snap.height;
            this.normalizeGuidePositions();
            if (snap.layers && snap.layers.length) {
                this.layers = snap.layers.map(function (layer) {
                    return {
                        name: layer.name || 'Layer',
                        visible: layer.visible !== false,
                        opacity: layer.opacity == null ? 100 : layer.opacity,
                        color: normalizeLayerColor(layer.color)
                    };
                });
            }
            var restoredCache = new WeakMap();
            var self = this;
            this.frames = snap.allFrames.map(function (frameData, frameIdx) {
                return {
                    id: snap.frameIds && snap.frameIds[frameIdx] ? snap.frameIds[frameIdx] : self.createFrameId(),
                    name: snap.frameNames && snap.frameNames[frameIdx] ? snap.frameNames[frameIdx] : null,
                    defaultNumber: snap.frameNumbers && isFrameNumber(snap.frameNumbers[frameIdx]) ? snap.frameNumbers[frameIdx] : null,
                    canvases: frameData.map(function (imageData) {
                        if (!imageData) return null;
                        var c = document.createElement('canvas');
                        c.width = snap.width;
                        c.height = snap.height;
                        var ctx = c.getContext('2d');
                        ctx.imageSmoothingEnabled = false;
                        ctx.putImageData(imageData, 0, 0);
                        restoredCache.set(c, imageData);
                        return c;
                    })
                };
            });
            this._historyCanvasCache = restoredCache;
            this.gridPlacements = Array.isArray(snap.gridPlacements) ? snap.gridPlacements.slice() : [];
            this.normalizeFrameViewState();
            this.currentFrame = Math.max(0, Math.min(snap.frame, this.frames.length - 1));
            this.currentLayer = Math.max(0, Math.min(snap.layer, this.layers.length - 1));
            if (Array.isArray(snap.frameBookmarks)) {
                this.frameBookmarks = snap.frameBookmarks.slice();
                this.normalizeFrameBookmarks();
                this.persistFrameBookmarks();
            }
            // Select the snapshot's active frame before normalizing slots.
            // Otherwise consistency repair can create a fallback canvas in
            // the previously active frame and mutate the restored snapshot.
            this.ensureFrameLayerConsistency();
            this.resizeCanvas(snap.width, snap.height);
            this.updateCanvasSize();
            this.compositeAllLayers();
            this.updateLayersList();
            this.updateFrameTimeline();
            return;
        }
        // Restore dimensions if changed
        if (snap.width !== this.width || snap.height !== this.height) {
            this.resizeCanvas(snap.width, snap.height);
            this.updateCanvasSize();
        } else this.normalizeGuidePositions();
        if (snap.frame !== this.currentFrame) this.loadFrame(snap.frame, false);
        if (snap.layer !== this.currentLayer) this.currentLayer = snap.layer;
        var ctx = this.getLayerCtx();
        this._historyCanvasCache = new WeakMap();
        if (ctx) {
            ctx.putImageData(snap.data, 0, 0);
            var restoredCanvas = this.frames[this.currentFrame] &&
                this.frames[this.currentFrame].canvases[this.currentLayer];
            if (restoredCanvas) this._historyCanvasCache.set(restoredCanvas, snap.data);
        }
        this.compositeAllLayers();
        this.updateLayersList();
        this.updateFrameTimeline();
        this.renderGuides();
    };

    // ============================================================
    //  LAYERS
    // ============================================================

    PixelArtStudio.prototype.addLayer = function () {
        this.ensureFrameLayerConsistency();
        var newLayer = { name: 'Layer ' + (this.layers.length + 1), visible: true, opacity: 100, color: DEFAULT_LAYER_COLOR };
        var hasSelectedLayer = Number.isInteger(this.currentLayer) &&
            this.currentLayer >= 0 && this.currentLayer < this.layers.length;
        var insertAt = hasSelectedLayer ? this.currentLayer + 1 : this.layers.length;
        var newCanvas = this.createLayerCanvas();
        // Capture the untouched project before changing layer structure so
        // undo can always recover a large animation as one atomic operation.
        this.saveState();
        this.layers.splice(insertAt, 0, newLayer);
        this.frames.forEach(function (frame) {
            frame.canvases.splice(insertAt, 0, null);
        });
        this.frames[this.currentFrame].canvases[insertAt] = newCanvas;
        this.currentLayer = insertAt;
        this.updateLayersList();
        this.compositeAllLayers();
        this.saveState();
        this.showToast('Layer added', 'success');
    };
