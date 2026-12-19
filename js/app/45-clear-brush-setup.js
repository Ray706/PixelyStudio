/* Pixely Studio: clear brush setup. Part 45 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.loadReferenceSplitSettings = function () {
        if (!this.storage) return;
        try {
            var value = this.storage.getItem('pixelcraft_reference_split');
            if (!value) return;
            var data = JSON.parse(value);
            this.referenceSplitMode = !!data.mode;
            this.referenceSplitter = U.clamp(Number(data.splitter) || 50, 25, 75);
            this.referenceOpacity = U.clamp(Number(data.opacity) || 30, 0, 100);
            this.referenceFitMode = data.fitMode === 'crop' ? 'crop' : 'fit';
            this.referenceZoom = U.clamp(Math.round(Number(data.zoom) || 1), 1, 16);
            var zoom = U.$('#reference-zoom');
            if (zoom) zoom.value = this.referenceZoom;
            var zoomOutput = U.$('#reference-zoom-value');
            if (zoomOutput) zoomOutput.textContent = this.referenceZoom + ':1';
            this.setReferenceSplitter(this.referenceSplitter);
        } catch (err) { /* ignore malformed layout preference */ }
    };

    PixelArtStudio.prototype.persistReferenceSplitSettings = function () {
        if (!this.storage) return;
        try {
            this.storage.setItem('pixelcraft_reference_split', JSON.stringify({
                mode: this.referenceSplitMode,
                splitter: this.referenceSplitter,
                opacity: this.referenceOpacity,
                fitMode: this.referenceFitMode,
                zoom: this.referenceZoom
            }));
        } catch (err) { /* ignore storage errors */ }
    };

    PixelArtStudio.prototype._clearSelectionPixelsFromContext = function (ctx) {
        if (!ctx || !this.selection) return false;
        var selection = this.selection;
        if (!this.selectionMask) {
            ctx.clearRect(selection.x, selection.y, selection.w, selection.h);
            return true;
        }
        var imageData = ctx.getImageData(selection.x, selection.y, selection.w, selection.h);
        var data = imageData.data;
        var count = selection.w * selection.h;
        for (var i = 0; i < count; i++) {
            if (!this.selectionMask[i]) continue;
            var pixel = i * 4;
            data[pixel] = 0;
            data[pixel + 1] = 0;
            data[pixel + 2] = 0;
            data[pixel + 3] = 0;
        }
        ctx.putImageData(imageData, selection.x, selection.y);
        return true;
    };

    PixelArtStudio.prototype.clearSelectionPixels = function () {
        if (!this.selection) return false;
        var ctx = this.getLayerCtx();
        if (!ctx || !this._clearSelectionPixelsFromContext(ctx)) return false;
        this.compositeAllLayers();
        this.saveState();
        this.updateFrameTimeline();
        this.showToast('Selected pixels cleared', 'info');
        return true;
    };

    PixelArtStudio.prototype.clearCanvas = function () {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        if (this.selection) this._clearSelectionPixelsFromContext(ctx);
        else ctx.clearRect(0, 0, this.width, this.height);
        this.compositeAllLayers();
        this.saveState();
        this.updateFrameTimeline();
        this.showToast('Canvas cleared', 'info');
    };

    PixelArtStudio.prototype.updateCursorPosition = function (x, y) {
        var el = U.$('#cursor-position');
        if (el) el.textContent = x + ', ' + y;
    };

    PixelArtStudio.prototype.updateMemoryUsage = function () {
        var el = U.$('#memory-usage');
        if (!el) return;
        var bytes = this.frames.length * this.layers.length * this.width * this.height * 4;
        var kb = (bytes / 1024).toFixed(1);
        el.textContent = 'Mem: ' + kb + 'KB';
    };

    // ============================================================
    //  CUSTOM BRUSH EDITOR + LIBRARY
    // ============================================================

    PixelArtStudio.prototype._clampBrushDimension = function (value) {
        return U.clamp(parseInt(value, 10) || BRUSH_DEFAULT_SIZE, BRUSH_MIN_SIZE, BRUSH_MAX_SIZE);
    };

    PixelArtStudio.prototype._newBrushCanvas = function (w, h) {
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').imageSmoothingEnabled = false;
        return canvas;
    };

    PixelArtStudio.prototype.createBrushDocument = function (width, height, name) {
        width = this._clampBrushDimension(width);
        height = this._clampBrushDimension(height);
        return {
            version: 2,
            name: String(name || 'Custom Brush'),
            width: width,
            height: height,
            layers: [{ name: 'Layer 1', visible: true, opacity: 100 }],
            frames: [{
                name: 'Frame 1',
                duration: BRUSH_DEFAULT_FRAME_DURATION,
                canvases: [this._newBrushCanvas(width, height)]
            }],
            activeLayer: 0,
            activeFrame: 0
        };
    };

    PixelArtStudio.prototype._cloneBrushDocument = function (source) {
        var self = this;
        var clone = {
            version: 2,
            name: source.name,
            width: source.width,
            height: source.height,
            layers: source.layers.map(function (layer) {
                return { name: layer.name, visible: layer.visible !== false, opacity: layer.opacity == null ? 100 : layer.opacity };
            }),
            frames: source.frames.map(function (frame) {
                return {
                    name: frame.name || 'Frame',
                    duration: Math.max(16, Number(frame.duration) || BRUSH_DEFAULT_FRAME_DURATION),
                    canvases: frame.canvases.map(function (canvas) {
                        var copy = self._newBrushCanvas(source.width, source.height);
                        copy.getContext('2d').drawImage(canvas, 0, 0);
                        return copy;
                    })
                };
            }),
            activeLayer: source.activeLayer || 0,
            activeFrame: source.activeFrame || 0
        };
        clone.activeLayer = U.clamp(clone.activeLayer, 0, clone.layers.length - 1);
        clone.activeFrame = U.clamp(clone.activeFrame, 0, clone.frames.length - 1);
        return clone;
    };

    PixelArtStudio.prototype._brushFrameCanvas = function (doc, frameIndex) {
        var frame = doc && doc.frames[frameIndex == null ? doc.activeFrame : frameIndex];
        return frame && frame.canvases ? frame.canvases : [];
    };

    PixelArtStudio.prototype._compositeBrushFrame = function (doc, frameIndex) {
        var output = this._newBrushCanvas(doc.width, doc.height);
        var ctx = output.getContext('2d');
        var canvases = this._brushFrameCanvas(doc, frameIndex);
        canvases.forEach(function (layerCanvas, index) {
            var layer = doc.layers[index] || {};
            if (layer.visible === false) return;
            ctx.save();
            ctx.globalAlpha = U.clamp(Number(layer.opacity == null ? 100 : layer.opacity) / 100, 0, 1);
            ctx.drawImage(layerCanvas, 0, 0);
            ctx.restore();
        });
        return output;
    };

    PixelArtStudio.prototype._syncCurrentCustomBrush = function (doc) {
        if (!doc) return;
        this.currentCustomBrushDocument = doc;
        this.currentCustomBrush = this._compositeBrushFrame(doc, doc.activeFrame);
        this._tintCache = {};
        this._tintCacheKeys = [];
        this.updateBrushPreview();
    };

    PixelArtStudio.prototype._serializeBrushDocument = function (doc) {
        var self = this;
        var active = this._compositeBrushFrame(doc, doc.activeFrame);
        return {
            version: 2,
            name: doc.name || 'Custom Brush',
            width: doc.width,
            height: doc.height,
            layers: doc.layers.map(function (layer) {
                return { name: layer.name, visible: layer.visible !== false, opacity: layer.opacity == null ? 100 : layer.opacity };
            }),
            frames: doc.frames.map(function (frame) {
                return {
                    name: frame.name || 'Frame',
                    duration: Math.max(16, Number(frame.duration) || BRUSH_DEFAULT_FRAME_DURATION),
                    layers: frame.canvases.map(function (canvas) { return canvas.toDataURL('image/png'); })
                };
            }),
            activeLayer: doc.activeLayer,
            activeFrame: doc.activeFrame,
            dataUrl: active.toDataURL('image/png'),
            thumbnail: active.toDataURL('image/png')
        };
    };

    PixelArtStudio.prototype._loadImageDataUrl = function (dataUrl) {
        return new Promise(function (resolve, reject) {
            var img = new Image();
            img.onload = function () { resolve(img); };
            img.onerror = function () { reject(new Error('Brush image could not be decoded')); };
            img.src = dataUrl;
        });
    };

    PixelArtStudio.prototype._deserializeBrushDocument = function (data, fallbackName) {
        var self = this;
        if (!data || typeof data !== 'object') return Promise.reject(new Error('Missing brush document'));
        if (data.version !== 2 || !Array.isArray(data.frames) || !Array.isArray(data.layers)) {
            if (!data.dataUrl) return Promise.reject(new Error('Unsupported brush document'));
            return this._loadImageDataUrl(data.dataUrl).then(function (img) {
                var requestedWidth = data.width == null ? img.width : Number(data.width);
                var requestedHeight = data.height == null ? img.height : Number(data.height);
                if (requestedWidth < BRUSH_MIN_SIZE || requestedHeight < BRUSH_MIN_SIZE ||
                    requestedWidth > BRUSH_MAX_SIZE || requestedHeight > BRUSH_MAX_SIZE ||
                    Math.floor(requestedWidth) !== requestedWidth || Math.floor(requestedHeight) !== requestedHeight ||
                    img.width < BRUSH_MIN_SIZE || img.height < BRUSH_MIN_SIZE ||
                    img.width > BRUSH_MAX_SIZE || img.height > BRUSH_MAX_SIZE) {
                    throw new Error('Brush dimensions must be between 1 and ' + BRUSH_MAX_SIZE + ' pixels');
                }
                var doc = self.createBrushDocument(
                    requestedWidth || img.width,
                    requestedHeight || img.height,
                    data.name || fallbackName || 'Imported Brush'
                );
                doc.frames[0].canvases[0].getContext('2d').drawImage(img, 0, 0, doc.width, doc.height);
                return doc;
            });
        }
        if (!data.frames.length || !data.layers.length ||
            data.frames.some(function (frame) {
                return !frame || !Array.isArray(frame.layers) || frame.layers.length !== data.layers.length;
            })) {
            return Promise.reject(new Error('Brush document is missing complete frame or layer data'));
        }
        var rawWidth = Number(data.width);
        var rawHeight = Number(data.height);
        if (!isFinite(rawWidth) || !isFinite(rawHeight) ||
            rawWidth < BRUSH_MIN_SIZE || rawHeight < BRUSH_MIN_SIZE ||
            rawWidth > BRUSH_MAX_SIZE || rawHeight > BRUSH_MAX_SIZE ||
            Math.floor(rawWidth) !== rawWidth || Math.floor(rawHeight) !== rawHeight) {
            return Promise.reject(new Error('Brush dimensions must be whole numbers from 1 to ' + BRUSH_MAX_SIZE));
        }
        var width = rawWidth;
        var height = rawHeight;
        var doc = {
            version: 2,
            name: String(data.name || fallbackName || 'Imported Brush'),
            width: width,
            height: height,
            layers: data.layers.map(function (layer, index) {
                return {
                    name: String(layer.name || 'Layer ' + (index + 1)),
                    visible: layer.visible !== false,
                    opacity: U.clamp(Number(layer.opacity == null ? 100 : layer.opacity), 0, 100)
                };
            }),
            frames: [],
            activeLayer: U.clamp(parseInt(data.activeLayer, 10) || 0, 0, Math.max(0, data.layers.length - 1)),
            activeFrame: 0
        };
        if (!doc.layers.length) doc.layers.push({ name: 'Layer 1', visible: true, opacity: 100 });
        var frameData = data.frames.length ? data.frames : [{ name: 'Frame 1', duration: BRUSH_DEFAULT_FRAME_DURATION, layers: [] }];
        var jobs = [];
        frameData.forEach(function (frame, frameIndex) {
            var canvases = [];
            doc.layers.forEach(function () {
                canvases.push(self._newBrushCanvas(width, height));
            });
            doc.frames.push({
                name: String(frame.name || 'Frame ' + (frameIndex + 1)),
                duration: Math.max(16, Number(frame.duration) || BRUSH_DEFAULT_FRAME_DURATION),
                canvases: canvases
            });
            frame.layers.forEach(function (url, layerIndex) {
                if (typeof url !== 'string' || !url || !canvases[layerIndex]) {
                    jobs.push(Promise.reject(new Error('Brush document contains missing layer data')));
                    return;
                }
                jobs.push(self._loadImageDataUrl(url).then(function (img) {
                    canvases[layerIndex].getContext('2d').drawImage(img, 0, 0, width, height);
                }));
            });
        });
        doc.activeFrame = U.clamp(parseInt(data.activeFrame, 10) || 0, 0, doc.frames.length - 1);
        return Promise.all(jobs).then(function () { return doc; });
    };

    PixelArtStudio.prototype._captureBrushEditorState = function () {
        var doc = this.brushEditorDocument;
        var self = this;
        return {
            width: doc.width,
            height: doc.height,
            name: doc.name,
            activeLayer: doc.activeLayer,
            activeFrame: doc.activeFrame,
            layers: doc.layers.map(function (layer) {
                return { name: layer.name, visible: layer.visible, opacity: layer.opacity };
            }),
            frames: doc.frames.map(function (frame) {
                return {
                    name: frame.name,
                    duration: frame.duration,
                    layers: frame.canvases.map(function (canvas) {
                        return canvas.getContext('2d').getImageData(0, 0, doc.width, doc.height);
                    })
                };
            })
        };
    };

    PixelArtStudio.prototype._restoreBrushEditorState = function (state) {
        var doc = this.createBrushDocument(state.width, state.height, state.name);
        doc.layers = state.layers.map(function (layer) {
            return { name: layer.name, visible: layer.visible !== false, opacity: layer.opacity == null ? 100 : layer.opacity };
        });
        doc.frames = state.frames.map(function (frame) {
            return {
                name: frame.name,
                duration: frame.duration,
                canvases: frame.layers.map(function (imageData) {
                    var canvas = document.createElement('canvas');
                    canvas.width = state.width;
                    canvas.height = state.height;
                    canvas.getContext('2d').putImageData(imageData, 0, 0);
                    return canvas;
                })
            };
        });
        doc.activeLayer = U.clamp(state.activeLayer || 0, 0, doc.layers.length - 1);
        doc.activeFrame = U.clamp(state.activeFrame || 0, 0, doc.frames.length - 1);
        this.brushEditorDocument = doc;
        this.renderBrushEditor();
    };

    PixelArtStudio.prototype._saveBrushEditorHistory = function () {
        if (!this.brushEditorDocument) return;
        if (this.brushEditorHistoryIndex < this.brushEditorHistory.length - 1) {
            this.brushEditorHistory = this.brushEditorHistory.slice(0, this.brushEditorHistoryIndex + 1);
        }
        this.brushEditorHistory.push(this._captureBrushEditorState());
        if (this.brushEditorHistory.length > 40) this.brushEditorHistory.shift();
        this.brushEditorHistoryIndex = this.brushEditorHistory.length - 1;
    };

    PixelArtStudio.prototype._markBrushEditorDirty = function () {
        this.brushEditorDirty = true;
        var status = U.$('#brush-editor-status');
        if (status) status.textContent = 'Unsaved changes';
    };

    PixelArtStudio.prototype._setBrushEditorValidation = function (message) {
        var el = U.$('#brush-editor-validation');
        if (el) el.textContent = message || '';
    };

    PixelArtStudio.prototype.undoBrushEditor = function () {
        if (this.brushEditorHistoryIndex <= 0) return;
        this.brushEditorHistoryIndex--;
        this._restoreBrushEditorState(this.brushEditorHistory[this.brushEditorHistoryIndex]);
        this._markBrushEditorDirty();
    };
