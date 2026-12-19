/* Pixely Studio: brush editor. Part 46 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.redoBrushEditor = function () {
        if (this.brushEditorHistoryIndex >= this.brushEditorHistory.length - 1) return;
        this.brushEditorHistoryIndex++;
        this._restoreBrushEditorState(this.brushEditorHistory[this.brushEditorHistoryIndex]);
        this._markBrushEditorDirty();
    };

    PixelArtStudio.prototype._brushEditorActiveCanvas = function () {
        var doc = this.brushEditorDocument;
        return doc && doc.frames[doc.activeFrame] && doc.frames[doc.activeFrame].canvases[doc.activeLayer];
    };

    PixelArtStudio.prototype._brushEditorPosition = function (e) {
        var canvas = U.$('#brush-editor');
        var rect = canvas.getBoundingClientRect();
        return {
            x: U.clamp(Math.floor((e.clientX - rect.left) * canvas.width / rect.width), 0, canvas.width - 1),
            y: U.clamp(Math.floor((e.clientY - rect.top) * canvas.height / rect.height), 0, canvas.height - 1)
        };
    };

    PixelArtStudio.prototype._brushPointInSelection = function (x, y) {
        var selection = this.brushEditorSelection;
        return !selection || (x >= selection.x && y >= selection.y &&
            x < selection.x + selection.w && y < selection.y + selection.h);
    };

    PixelArtStudio.prototype._brushEditorDraw = function (x, y) {
        var canvas = this._brushEditorActiveCanvas();
        if (!canvas || !this._brushPointInSelection(x, y)) return;
        var ctx = canvas.getContext('2d');
        if (this.brushEditorTool === 'eraser') {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillRect(x, y, 1, 1);
            ctx.restore();
        } else if (this.brushEditorTool === 'pencil') {
            ctx.fillStyle = '#000000';
            ctx.fillRect(x, y, 1, 1);
        } else if (this.brushEditorTool === 'fill') {
            this._brushEditorFloodFill(x, y);
        }
        this.renderBrushEditor();
    };

    PixelArtStudio.prototype._brushEditorFloodFill = function (x, y) {
        var canvas = this._brushEditorActiveCanvas();
        if (!canvas) return;
        var ctx = canvas.getContext('2d');
        var image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        var data = image.data;
        var start = (y * canvas.width + x) * 4;
        var target = [data[start], data[start + 1], data[start + 2], data[start + 3]];
        var replacement = [0, 0, 0, 255];
        if (target[0] === replacement[0] && target[1] === replacement[1] &&
            target[2] === replacement[2] && target[3] === replacement[3]) return;
        var queue = [{ x: x, y: y }];
        var seen = {};
        while (queue.length) {
            var p = queue.pop();
            if (p.x < 0 || p.y < 0 || p.x >= canvas.width || p.y >= canvas.height ||
                !this._brushPointInSelection(p.x, p.y)) continue;
            var key = p.x + ',' + p.y;
            if (seen[key]) continue;
            seen[key] = true;
            var at = (p.y * canvas.width + p.x) * 4;
            if (data[at] !== target[0] || data[at + 1] !== target[1] ||
                data[at + 2] !== target[2] || data[at + 3] !== target[3]) continue;
            data[at] = replacement[0]; data[at + 1] = replacement[1];
            data[at + 2] = replacement[2]; data[at + 3] = replacement[3];
            queue.push({ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y },
                { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 });
        }
        ctx.putImageData(image, 0, 0);
    };

    PixelArtStudio.prototype.renderBrushEditor = function () {
        var doc = this.brushEditorDocument;
        var canvas = U.$('#brush-editor');
        if (!doc || !canvas) return;
        canvas.width = doc.width;
        canvas.height = doc.height;
        var composite = this._compositeBrushFrame(doc, doc.activeFrame);
        var ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, doc.width, doc.height);
        ctx.drawImage(composite, 0, 0);
        if (this.brushEditorSelection) {
            ctx.save();
            ctx.strokeStyle = '#1a6da3';
            ctx.setLineDash([1, 1]);
            ctx.strokeRect(this.brushEditorSelection.x + 0.5, this.brushEditorSelection.y + 0.5,
                this.brushEditorSelection.w - 1, this.brushEditorSelection.h - 1);
            ctx.restore();
        }
        var width = U.$('#brush-editor-width');
        var height = U.$('#brush-editor-height');
        var name = U.$('#brush-editor-name');
        var dimensions = U.$('#brush-editor-dimensions');
        if (width) width.value = doc.width;
        if (height) height.value = doc.height;
        if (name && document.activeElement !== name) name.value = doc.name;
        if (dimensions) dimensions.textContent = doc.width + ' × ' + doc.height;
        this.renderBrushEditorLists();
    };

    PixelArtStudio.prototype.renderBrushEditorLists = function () {
        var doc = this.brushEditorDocument;
        var self = this;
        var layers = U.$('#brush-editor-layers');
        var frames = U.$('#brush-editor-frames');
        if (!doc || !layers || !frames) return;
        U.clearChildren(layers);
        doc.layers.forEach(function (layer, index) {
            var row = document.createElement('div');
            row.className = 'brush-editor-list-item' + (index === doc.activeLayer ? ' active' : '');
            row.setAttribute('role', 'listitem');
            var select = document.createElement('button');
            select.className = 'btn-small';
            select.textContent = index + 1;
            select.title = 'Edit layer ' + (index + 1);
            select.setAttribute('aria-label', 'Edit brush layer ' + (index + 1));
            select.addEventListener('click', function () {
                doc.activeLayer = index; self.brushEditorSelection = null; self.renderBrushEditor();
            });
            var name = document.createElement('input');
            name.type = 'text'; name.value = layer.name; name.setAttribute('aria-label', 'Layer name');
            name.addEventListener('change', function () { layer.name = name.value.trim() || 'Layer ' + (index + 1); self._markBrushEditorDirty(); });
            var vis = document.createElement('button');
            vis.className = 'btn-small';
            vis.textContent = layer.visible === false ? '◌' : '●';
            vis.title = layer.visible === false ? 'Show layer' : 'Hide layer';
            vis.setAttribute('aria-pressed', layer.visible !== false ? 'true' : 'false');
            vis.addEventListener('click', function () { layer.visible = layer.visible === false; self._markBrushEditorDirty(); self.renderBrushEditor(); });
            var up = document.createElement('button');
            up.className = 'btn-small'; up.textContent = '↑'; up.title = 'Move layer up';
            up.setAttribute('aria-label', 'Move layer up');
            up.disabled = index === 0;
            up.addEventListener('click', function () { self.moveBrushEditorLayer(index, -1); });
            var down = document.createElement('button');
            down.className = 'btn-small'; down.textContent = '↓'; down.title = 'Move layer down';
            down.setAttribute('aria-label', 'Move layer down');
            down.disabled = index === doc.layers.length - 1;
            down.addEventListener('click', function () { self.moveBrushEditorLayer(index, 1); });
            row.appendChild(select); row.appendChild(name); row.appendChild(vis);
            row.appendChild(up); row.appendChild(down); layers.appendChild(row);
        });
        U.clearChildren(frames);
        doc.frames.forEach(function (frame, index) {
            var row = document.createElement('div');
            row.className = 'brush-editor-list-item' + (index === doc.activeFrame ? ' active' : '');
            row.setAttribute('role', 'listitem');
            var select = document.createElement('button');
            select.className = 'btn-small'; select.textContent = index + 1;
            select.setAttribute('aria-label', 'Edit brush frame ' + (index + 1));
            select.addEventListener('click', function () { doc.activeFrame = index; self.brushEditorSelection = null; self.renderBrushEditor(); });
            var name = document.createElement('input');
            name.type = 'text'; name.value = frame.name; name.setAttribute('aria-label', 'Frame name');
            name.addEventListener('change', function () { frame.name = name.value.trim() || 'Frame ' + (index + 1); self._markBrushEditorDirty(); });
            var duration = document.createElement('input');
            duration.type = 'number'; duration.min = '16'; duration.max = '60000'; duration.value = frame.duration;
            duration.setAttribute('aria-label', 'Frame duration in milliseconds');
            duration.addEventListener('change', function () { frame.duration = Math.max(16, parseInt(duration.value, 10) || BRUSH_DEFAULT_FRAME_DURATION); self._markBrushEditorDirty(); });
            var up = document.createElement('button');
            up.className = 'btn-small'; up.textContent = '↑'; up.title = 'Move frame up';
            up.setAttribute('aria-label', 'Move frame up');
            up.disabled = index === 0;
            up.addEventListener('click', function () { self.moveBrushEditorFrame(index, -1); });
            var down = document.createElement('button');
            down.className = 'btn-small'; down.textContent = '↓'; down.title = 'Move frame down';
            down.setAttribute('aria-label', 'Move frame down');
            down.disabled = index === doc.frames.length - 1;
            down.addEventListener('click', function () { self.moveBrushEditorFrame(index, 1); });
            row.appendChild(select); row.appendChild(name); row.appendChild(duration);
            row.appendChild(up); row.appendChild(down); frames.appendChild(row);
        });
    };

    PixelArtStudio.prototype.moveBrushEditorLayer = function (index, delta) {
        var doc = this.brushEditorDocument;
        var next = index + delta;
        if (!doc || next < 0 || next >= doc.layers.length) return;
        this._saveBrushEditorHistory();
        var layer = doc.layers.splice(index, 1)[0];
        doc.layers.splice(next, 0, layer);
        doc.frames.forEach(function (frame) {
            var canvas = frame.canvases.splice(index, 1)[0];
            frame.canvases.splice(next, 0, canvas);
        });
        if (doc.activeLayer === index) doc.activeLayer = next;
        else if (doc.activeLayer === next) doc.activeLayer = index;
        this._markBrushEditorDirty();
        this.renderBrushEditor();
    };

    PixelArtStudio.prototype.moveBrushEditorFrame = function (index, delta) {
        var doc = this.brushEditorDocument;
        var next = index + delta;
        if (!doc || next < 0 || next >= doc.frames.length) return;
        this._saveBrushEditorHistory();
        var frame = doc.frames.splice(index, 1)[0];
        doc.frames.splice(next, 0, frame);
        if (doc.activeFrame === index) doc.activeFrame = next;
        else if (doc.activeFrame === next) doc.activeFrame = index;
        this._markBrushEditorDirty();
        this.renderBrushEditor();
    };

    PixelArtStudio.prototype._setupBrushEditor = function (canvas) {
        var self = this;
        U.$$('.brush-editor-tool').forEach(function (button) {
            button.addEventListener('click', function () {
                self.brushEditorTool = button.dataset.tool;
                U.$$('.brush-editor-tool').forEach(function (item) { item.classList.toggle('active', item === button); });
                if (self.brushEditorTool === 'clear' || self.brushEditorTool === 'invert') {
                    var active = self._brushEditorActiveCanvas();
                    if (!active) return;
                    self._saveBrushEditorHistory();
                    var ctx = active.getContext('2d');
                    if (self.brushEditorTool === 'clear') {
                        if (self.brushEditorSelection) ctx.clearRect(self.brushEditorSelection.x, self.brushEditorSelection.y, self.brushEditorSelection.w, self.brushEditorSelection.h);
                        else ctx.clearRect(0, 0, active.width, active.height);
                    } else {
                        var image = ctx.getImageData(0, 0, active.width, active.height);
                        for (var i = 0; i < image.data.length; i += 4) {
                            image.data[i] = 255 - image.data[i];
                            image.data[i + 1] = 255 - image.data[i + 1];
                            image.data[i + 2] = 255 - image.data[i + 2];
                        }
                        ctx.putImageData(image, 0, 0);
                    }
                    self.brushEditorTool = 'pencil';
                    U.$$('.brush-editor-tool').forEach(function (item) { item.classList.toggle('active', item.dataset.tool === 'pencil'); });
                    self._markBrushEditorDirty();
                    self.renderBrushEditor();
                }
            });
        });
        var getPos = function (e) { return self._brushEditorPosition(e); };
        canvas.addEventListener('pointerdown', function (e) {
            if (!self.brushEditorDocument) return;
            canvas.setPointerCapture(e.pointerId);
            var p = getPos(e);
            self.brushEditorPointer = p;
            if (self.brushEditorTool === 'select') {
                self.brushEditorSelection = { x: p.x, y: p.y, w: 1, h: 1 };
                self.renderBrushEditor();
                return;
            }
            self._saveBrushEditorHistory();
            self._brushEditorDraw(p.x, p.y);
            self._markBrushEditorDirty();
        });
        canvas.addEventListener('pointermove', function (e) {
            if (!self.brushEditorPointer) return;
            var p = getPos(e);
            if (self.brushEditorTool === 'select') {
                var start = self.brushEditorPointer;
                self.brushEditorSelection = {
                    x: Math.min(start.x, p.x), y: Math.min(start.y, p.y),
                    w: Math.abs(p.x - start.x) + 1, h: Math.abs(p.y - start.y) + 1
                };
                self.renderBrushEditor();
            } else self._brushEditorDraw(p.x, p.y);
            self.brushEditorPointer = p;
        });
        var end = function () { self.brushEditorPointer = null; };
        canvas.addEventListener('pointerup', end);
        canvas.addEventListener('pointercancel', end);
    };

    PixelArtStudio.prototype.openBrushEditor = function () {
        var source = this.currentCustomBrushDocument;
        var defaultWidth = U.clamp(this.width || BRUSH_DEFAULT_SIZE, BRUSH_MIN_SIZE, BRUSH_MAX_SIZE);
        var defaultHeight = U.clamp(this.height || BRUSH_DEFAULT_SIZE, BRUSH_MIN_SIZE, BRUSH_MAX_SIZE);
        this.brushEditorDocument = source ? this._cloneBrushDocument(source) :
            this.createBrushDocument(defaultWidth, defaultHeight, 'Custom Brush');
        this.brushEditorHistory = [];
        this.brushEditorHistoryIndex = -1;
        this.brushEditorSelection = null;
        this.brushEditorTool = 'pencil';
        this.brushEditorDirty = false;
        this._saveBrushEditorHistory();
        this.openModal('brush-editor-modal');
        if (!this._brushEditorBound) {
            this._brushEditorBound = true;
            this._setupBrushEditor(U.$('#brush-editor'));
        }
        this.renderBrushEditor();
        this._setBrushEditorValidation('');
        var status = U.$('#brush-editor-status');
        if (status) status.textContent = 'Ready';
    };

    PixelArtStudio.prototype.newBrushEditorDocument = function () {
        var widthInput = U.$('#brush-editor-width');
        var heightInput = U.$('#brush-editor-height');
        var width = Number(widthInput && widthInput.value);
        var height = Number(heightInput && heightInput.value);
        if (!isFinite(width) || !isFinite(height) || width < BRUSH_MIN_SIZE || height < BRUSH_MIN_SIZE ||
            width > BRUSH_MAX_SIZE || height > BRUSH_MAX_SIZE || width % 1 || height % 1) {
            this._setBrushEditorValidation('Width and height must be whole numbers from 1 to ' + BRUSH_MAX_SIZE + '.');
            this.showToast('Brush width and height must be whole numbers from 1 to ' + BRUSH_MAX_SIZE, 'warning');
            return;
        }
        this._setBrushEditorValidation('');
        if (!window.confirm('Start a new brush? Unsaved brush edits will be discarded.')) return;
        this.brushEditorDocument = this.createBrushDocument(width, height, (U.$('#brush-editor-name') || {}).value || 'Custom Brush');
        this.brushEditorHistory = [];
        this.brushEditorHistoryIndex = -1;
        this.brushEditorSelection = null;
        this._saveBrushEditorHistory();
        this._markBrushEditorDirty();
        this.renderBrushEditor();
    };

    PixelArtStudio.prototype._brushResizeOffset = function (oldW, oldH, newW, newH, anchor) {
        var x = Math.floor((newW - oldW) / 2);
        var y = Math.floor((newH - oldH) / 2);
        if (anchor.indexOf('left') >= 0) x = 0;
        if (anchor.indexOf('right') >= 0) x = newW - oldW;
        if (anchor === 'top' || anchor === 'bottom') x = Math.floor((newW - oldW) / 2);
        if (anchor.indexOf('top') === 0) y = 0;
        if (anchor.indexOf('bottom') === 0) y = newH - oldH;
        if (anchor === 'left' || anchor === 'right') y = Math.floor((newH - oldH) / 2);
        return { x: x, y: y };
    };

    PixelArtStudio.prototype.resizeBrushEditorDocument = function () {
        var doc = this.brushEditorDocument;
        if (!doc) return;
        var width = Number((U.$('#brush-editor-width') || {}).value);
        var height = Number((U.$('#brush-editor-height') || {}).value);
        if (!isFinite(width) || !isFinite(height) || width < BRUSH_MIN_SIZE || height < BRUSH_MIN_SIZE ||
            width > BRUSH_MAX_SIZE || height > BRUSH_MAX_SIZE || width % 1 || height % 1) {
            this._setBrushEditorValidation('Width and height must be whole numbers from 1 to ' + BRUSH_MAX_SIZE + '.');
            this.showToast('Brush width and height must be whole numbers from 1 to ' + BRUSH_MAX_SIZE, 'warning');
            return;
        }
        this._setBrushEditorValidation('');
        if (width === doc.width && height === doc.height) {
            this.showToast('Brush canvas already has that size', 'info');
            return;
        }
        this._saveBrushEditorHistory();
        var anchor = ((U.$('#brush-editor-anchor') || {}).value || 'center');
        var offset = this._brushResizeOffset(doc.width, doc.height, width, height, anchor);
        doc.frames.forEach(function (frame) {
            frame.canvases = frame.canvases.map(function (oldCanvas) {
                var next = document.createElement('canvas');
                next.width = width; next.height = height;
                next.getContext('2d').drawImage(oldCanvas, offset.x, offset.y);
                return next;
            });
        });
        doc.width = width; doc.height = height;
        this.brushEditorSelection = null;
        this._markBrushEditorDirty();
        this.renderBrushEditor();
        this.showToast('Brush canvas resized to ' + width + ' × ' + height, 'success');
    };

    PixelArtStudio.prototype.addBrushEditorLayer = function () {
        var doc = this.brushEditorDocument;
        if (!doc) return;
        this._saveBrushEditorHistory();
        doc.layers.push({ name: 'Layer ' + (doc.layers.length + 1), visible: true, opacity: 100 });
        doc.frames.forEach(function (frame) { frame.canvases.push(document.createElement('canvas')); });
        doc.frames.forEach(function (frame) {
            var canvas = frame.canvases[frame.canvases.length - 1];
            canvas.width = doc.width; canvas.height = doc.height;
        });
        doc.activeLayer = doc.layers.length - 1;
        this._markBrushEditorDirty();
        this.renderBrushEditor();
    };
