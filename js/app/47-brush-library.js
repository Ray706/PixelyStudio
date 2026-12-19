/* Pixely Studio: brush library. Part 47 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.deleteBrushEditorLayer = function () {
        var doc = this.brushEditorDocument;
        if (!doc || doc.layers.length <= 1) { this.showToast('A brush needs at least one layer', 'warning'); return; }
        if (this.settings.confirmDeletions !== false && !window.confirm('Delete the active brush layer?')) return;
        this._saveBrushEditorHistory();
        doc.layers.splice(doc.activeLayer, 1);
        doc.frames.forEach(function (frame) { frame.canvases.splice(doc.activeLayer, 1); });
        doc.activeLayer = U.clamp(doc.activeLayer, 0, doc.layers.length - 1);
        this._markBrushEditorDirty();
        this.renderBrushEditor();
    };

    PixelArtStudio.prototype.addBrushEditorFrame = function () {
        var doc = this.brushEditorDocument;
        if (!doc) return;
        this._saveBrushEditorHistory();
        var frame = { name: 'Frame ' + (doc.frames.length + 1), duration: BRUSH_DEFAULT_FRAME_DURATION, canvases: [] };
        for (var i = 0; i < doc.layers.length; i++) frame.canvases.push(this._newBrushCanvas(doc.width, doc.height));
        doc.frames.push(frame);
        doc.activeFrame = doc.frames.length - 1;
        this._markBrushEditorDirty();
        this.renderBrushEditor();
    };

    PixelArtStudio.prototype.deleteBrushEditorFrame = function () {
        var doc = this.brushEditorDocument;
        if (!doc || doc.frames.length <= 1) { this.showToast('A brush needs at least one frame', 'warning'); return; }
        if (this.settings.confirmDeletions !== false && !window.confirm('Delete the active brush frame?')) return;
        this._saveBrushEditorHistory();
        doc.frames.splice(doc.activeFrame, 1);
        doc.activeFrame = U.clamp(doc.activeFrame, 0, doc.frames.length - 1);
        this._markBrushEditorDirty();
        this.renderBrushEditor();
    };

    PixelArtStudio.prototype._brushCaptureSource = function (canvas) {
        var selection = U.$('#brush-capture-selection');
        var region = selection && selection.checked && this.selection ? this.selection : null;
        if (!region) return { canvas: canvas, x: 0, y: 0, width: this.width, height: this.height };
        return { canvas: canvas, x: region.x, y: region.y, width: region.w, height: region.h };
    };

    PixelArtStudio.prototype._copyIntoBrushCanvas = function (source, target) {
        var scaleX = source.width > 0 ? 1 : 1;
        var sourceCanvas = document.createElement('canvas');
        sourceCanvas.width = source.width; sourceCanvas.height = source.height;
        sourceCanvas.getContext('2d').drawImage(source.canvas, source.x, source.y, source.width, source.height, 0, 0, source.width * scaleX, source.height);
        var offset = this._brushResizeOffset(source.width, source.height, target.width, target.height, 'center');
        var ctx = target.getContext('2d');
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(sourceCanvas, offset.x, offset.y);
    };

    PixelArtStudio.prototype.addCurrentLayerToBrush = function () {
        var doc = this.brushEditorDocument;
        var sourceCanvas = this.frames[this.currentFrame].canvases[this.currentLayer];
        if (!doc || !sourceCanvas) return;
        this._saveBrushEditorHistory();
        var source = this._brushCaptureSource(sourceCanvas);
        var layer = this.layers[this.currentLayer] || {};
        doc.layers.push({ name: layer.name || 'Imported Layer', visible: layer.visible !== false, opacity: layer.opacity == null ? 100 : layer.opacity });
        doc.frames.forEach(function (frame) {
            var target = this._newBrushCanvas(doc.width, doc.height);
            this._copyIntoBrushCanvas(source, target);
            frame.canvases.push(target);
        }, this);
        doc.activeLayer = doc.layers.length - 1;
        this._markBrushEditorDirty();
        this.renderBrushEditor();
        this.showToast('Current layer added to brush', 'success');
    };

    PixelArtStudio.prototype.addCurrentFrameToBrush = function () {
        var doc = this.brushEditorDocument;
        if (!doc) return;
        this._saveBrushEditorHistory();
        var sourceCanvas = this.renderCompositeCanvas(this.currentFrame);
        var source = this._brushCaptureSource(sourceCanvas);
        var frame = { name: 'Imported Frame ' + (doc.frames.length + 1), duration: this.frames[this.currentFrame].duration || BRUSH_DEFAULT_FRAME_DURATION, canvases: [] };
        for (var i = 0; i < doc.layers.length; i++) {
            var target = this._newBrushCanvas(doc.width, doc.height);
            this._copyIntoBrushCanvas(source, target);
            frame.canvases.push(target);
        }
        doc.frames.push(frame);
        doc.activeFrame = doc.frames.length - 1;
        this._markBrushEditorDirty();
        this.renderBrushEditor();
        this.showToast('Current frame added to brush', 'success');
    };

    PixelArtStudio.prototype.saveBrush = function () {
        var doc = this.brushEditorDocument;
        if (!doc) return;
        var nameInput = U.$('#brush-editor-name');
        doc.name = String(nameInput && nameInput.value || doc.name || 'Custom Brush').trim() || 'Custom Brush';
        var serialized = this._serializeBrushDocument(doc);
        var entry = {
            version: 2,
            name: serialized.name,
            width: serialized.width,
            height: serialized.height,
            document: serialized,
            dataUrl: serialized.dataUrl,
            thumbnail: serialized.thumbnail
        };
        this.customBrushes.push(entry);
        this.currentCustomBrushDocument = this._cloneBrushDocument(doc);
        this.currentCustomBrushDocument.name = doc.name;
        this._syncCurrentCustomBrush(this.currentCustomBrushDocument);
        this.persistCustomBrushes();
        this.renderBrushLibrary();
        this.closeModal('brush-editor-modal');
        this.showToast('Custom brush "' + doc.name + '" saved', 'success');
    };

    PixelArtStudio.prototype.exportBrushPNG = function () {
        if (!this.brushEditorDocument) return;
        var canvas = this._compositeBrushFrame(this.brushEditorDocument, this.brushEditorDocument.activeFrame);
        var dataUrl = canvas.toDataURL('image/png');
        var base64 = dataUrl.split(',')[1] || '';
        var bytes = atob(base64);
        var buffer = new Uint8Array(bytes.length);
        for (var i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
        var pngName = this.brushEditorDocument.name.replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'custom-brush';
        var self = this;
        addBinaryExportMetadata(new Blob([buffer], { type: 'image/png' }),
            this.getExportMetadata()).then(function (blob) {
            U.downloadBlob(blob, pngName + '.png');
            self.showToast('Brush PNG exported', 'success');
        }).catch(function (err) {
            console.error('Brush PNG metadata export failed:', err);
            U.downloadBlob(new Blob([buffer], { type: 'image/png' }), pngName + '.png');
            self.showToast('Brush PNG exported', 'success');
        });
    };

    PixelArtStudio.prototype.exportBrushJSON = function () {
        if (!this.brushEditorDocument) return;
        var data = this._serializeBrushDocument(this.brushEditorDocument);
        data.metadata = this.getExportMetadata();
        U.downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
            this.brushEditorDocument.name.replace(/[^a-z0-9_-]/gi, '_') + '.brush.json');
        this.showToast('Brush JSON exported', 'success');
    };

    // Load from file (.png or the complete versioned .brush.json document).
    PixelArtStudio.prototype.loadCustomBrush = function () {
        var inp = U.$('#import-brush');
        if (inp) inp.click();
    };

    PixelArtStudio.prototype.importBrushFile = function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var self = this;
        if (/\.json$/i.test(file.name) || file.type === 'application/json') {
            U.readFileAsText(file).then(function (text) {
                var data;
                try { data = JSON.parse(text); } catch (err) { throw new Error('Invalid brush JSON'); }
                return self._deserializeBrushDocument(data.document || data, file.name.replace(/\.brush\.json$|\.json$/i, ''));
            }).then(function (doc) {
                self._activateBrushDocument(doc, true);
                self.showToast('Brush "' + doc.name + '" loaded', 'success');
            }).catch(function (err) { self.showToast(err.message || 'Invalid brush JSON', 'error'); });
        } else if (file.type.indexOf('image/') === 0 || /\.(png|webp|gif)$/i.test(file.name)) {
            var reader = new FileReader();
            reader.onload = function () {
                self._loadBrushFromDataUrl(reader.result, file.name.replace(/\.[^.]+$/, ''));
            };
            reader.readAsDataURL(file);
        } else self.showToast('Unsupported brush file', 'error');
        e.target.value = '';
    };

    PixelArtStudio.prototype._activateBrushDocument = function (doc, persist) {
        this.currentCustomBrushDocument = doc;
        this._syncCurrentCustomBrush(doc);
        if (persist) {
            var serialized = this._serializeBrushDocument(doc);
            this.customBrushes.push({ version: 2, name: serialized.name, width: serialized.width, height: serialized.height, document: serialized, dataUrl: serialized.dataUrl, thumbnail: serialized.thumbnail });
            this.persistCustomBrushes();
            this.renderBrushLibrary();
        }
    };

    PixelArtStudio.prototype._loadBrushFromDataUrl = function (dataUrl, name) {
        var self = this;
        this._deserializeBrushDocument({ dataUrl: dataUrl, name: name }).then(function (doc) {
            self._activateBrushDocument(doc, true);
            self.showToast('Brush "' + doc.name + '" loaded', 'success');
        }).catch(function () { self.showToast('Brush image could not be loaded', 'error'); });
    };

    PixelArtStudio.prototype.clearCustomBrush = function () {
        this.currentCustomBrush = null;
        this.currentCustomBrushDocument = null;
        this._tintCache = {};
        this._tintCacheKeys = [];
        this.updateBrushPreview();
        this.showToast('Custom brush cleared', 'info');
    };

    PixelArtStudio.prototype.updateBrushPreview = function () {
        var preview = U.$('#brush-preview');
        if (!preview) return;
        var ctx = preview.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, preview.width, preview.height);
        if (this.currentCustomBrush) ctx.drawImage(this.currentCustomBrush, 0, 0, preview.width, preview.height);
    };

    PixelArtStudio.prototype._normalizeStoredBrush = function (brush) {
        if (!brush || typeof brush !== 'object') return null;
        if (brush.document && brush.document.version === 2) {
            return { version: 2, name: brush.name || brush.document.name || 'Custom Brush', width: brush.width || brush.document.width, height: brush.height || brush.document.height, document: brush.document, dataUrl: brush.dataUrl || brush.thumbnail || brush.document.dataUrl || brush.document.thumbnail, thumbnail: brush.thumbnail || brush.document.thumbnail || brush.dataUrl || brush.document.dataUrl };
        }
        if (brush.version === 2 && brush.frames) {
            return { version: 2, name: brush.name || 'Custom Brush', width: brush.width, height: brush.height, document: brush, dataUrl: brush.dataUrl || brush.thumbnail, thumbnail: brush.thumbnail || brush.dataUrl };
        }
        if (brush.dataUrl) return { version: 1, name: brush.name || 'Custom Brush', width: brush.width, height: brush.height, dataUrl: brush.dataUrl };
        return null;
    };

    PixelArtStudio.prototype.renderBrushLibrary = function () {
        var container = U.$('#brush-library');
        if (!container) return;
        U.clearChildren(container);
        var self = this;
        this.customBrushes = this.customBrushes.map(this._normalizeStoredBrush.bind(this)).filter(Boolean);
        this.customBrushes.forEach(function (brush, idx) {
            var div = document.createElement('div');
            div.className = 'brush-library-item';
            div.title = brush.name + ' (' + brush.width + ' × ' + brush.height + ')';
            div.setAttribute('role', 'button');
            div.setAttribute('tabindex', '0');
            div.setAttribute('aria-label', 'Brush ' + brush.name + ', ' + brush.width + ' by ' + brush.height);
            var img = document.createElement('img');
            img.src = brush.dataUrl || (brush.document && brush.document.dataUrl) || '';
            img.alt = '';
            img.style.width = '32px'; img.style.height = '32px'; img.style.imageRendering = 'pixelated';
            div.appendChild(img);
            var activate = function () {
                self._deserializeBrushDocument(brush.document || brush, brush.name).then(function (doc) {
                    self._activateBrushDocument(doc, false);
                    self.brushEditorLibraryIndex = idx;
                    self.showToast('Brush "' + doc.name + '" loaded', 'success');
                }).catch(function () { self.showToast('Brush could not be loaded', 'error'); });
            };
            div.addEventListener('click', activate);
            div.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
            div.addEventListener('contextmenu', function (e) {
                e.preventDefault();
                if (self.settings.confirmDeletions !== false && !window.confirm('Delete brush "' + brush.name + '"?')) return;
                self.customBrushes.splice(idx, 1);
                self.persistCustomBrushes();
                self.renderBrushLibrary();
                self.showToast('Brush deleted', 'info');
            });
            container.appendChild(div);
        });
    };

    PixelArtStudio.prototype.persistCustomBrushes = function () {
        this.customBrushes = this.customBrushes.map(this._normalizeStoredBrush.bind(this)).filter(Boolean);
        if (this.storage) {
            try { this.storage.setItem('pixelcraft_custom_brushes', JSON.stringify(this.customBrushes)); }
            catch (err) { this.showToast('Brush library could not fit in local storage; IndexedDB backup retained', 'warning'); }
        }
        this.saveIndexedDBRecord('libraries', { customPalettes: this.customPalettes, customBrushes: this.customBrushes });
    };

    PixelArtStudio.prototype.loadCustomBrushes = function () {
        if (!this.storage) return;
        try {
            var saved = this.storage.getItem('pixelcraft_custom_brushes');
            if (saved) {
                this.customBrushes = JSON.parse(saved).map(this._normalizeStoredBrush.bind(this)).filter(Boolean);
                var self = this;
                var legacy = this.customBrushes.map(function (brush, index) {
                    return { brush: brush, index: index };
                }).filter(function (item) { return item.brush.version !== 2; });
                if (legacy.length) {
                    Promise.all(legacy.map(function (item) {
                        return self._deserializeBrushDocument(item.brush, item.brush.name).then(function (doc) {
                            var data = self._serializeBrushDocument(doc);
                            self.customBrushes[item.index] = {
                                version: 2,
                                name: data.name,
                                width: data.width,
                                height: data.height,
                                document: data,
                                dataUrl: data.dataUrl,
                                thumbnail: data.thumbnail
                            };
                        });
                    })).then(function () {
                        self.persistCustomBrushes();
                        self.renderBrushLibrary();
                    }).catch(function () { /* a bad legacy entry remains readable as-is */ });
                }
            }
        } catch (err) { this.customBrushes = []; }
    };

    // ============================================================
    //  GRADIENT UI
    // ============================================================

    PixelArtStudio.prototype.addGradientStop = function () {
        this.gradientStops.push({ color: this.primaryColor, position: 0.5 });
        this.gradientStops.sort(function (a, b) { return a.position - b.position; });
        this.updateGradientUI();
    };

    PixelArtStudio.prototype.updateGradientUI = function () {
        var container = U.$('#gradient-stops-container');
        if (!container) return;
        U.clearChildren(container);
        var self = this;
        this.gradientStops.forEach(function (stop, idx) {
            var div = document.createElement('div');
            div.className = 'gradient-stop';
            var input = document.createElement('input');
            input.type = 'color';
            input.value = stop.color;
            input.setAttribute('aria-label', 'Gradient stop color ' + Math.round(stop.position * 100) + '%');
            input.addEventListener('change', function (e) { stop.color = e.target.value; });
            var span = document.createElement('span');
            span.textContent = Math.round(stop.position * 100) + '%';
            if (self.gradientStops.length > 2) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.textContent = '×';
                btn.title = 'Remove stop';
                btn.addEventListener('click', function () {
                    self.gradientStops.splice(idx, 1);
                    self.updateGradientUI();
                });
                div.appendChild(input); div.appendChild(span); div.appendChild(btn);
            } else {
                div.appendChild(input); div.appendChild(span);
            }
            container.appendChild(div);
        });
    };

    // ============================================================
    //  COLOR RAMP BUILDER
    // ============================================================

    PixelArtStudio.prototype.setRampKeyCount = function (count) {
        count = U.clamp(parseInt(count, 10) || 3, RAMP_MIN_KEY_COLORS, RAMP_MAX_KEY_COLORS);
        var defaults = [
            '#1d3557', '#e76f51', '#f4a261', '#2a9d8f',
            '#e9c46a', '#264653', '#606c38', '#283618',
            '#dda15e', '#bc6c25', '#3a0ca3', '#4361ee',
            '#4cc9f0', '#f72585', '#7209b7', '#4895ef'
        ];
        while (this.rampKeyColors.length < count) {
            this.rampKeyColors.push(defaults[this.rampKeyColors.length] || this.primaryColor);
        }
        this.rampKeyColors.length = count;
        var countInput = U.$('#ramp-key-count');
        if (countInput) countInput.value = count;
        this.updateRampUI();
    };
