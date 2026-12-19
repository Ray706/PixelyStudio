/* Pixely Studio: grid drawing. Part 5 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.clearGuides = function () {
        if (this.guidesLocked || !this.guides.length) return;
        this.guides = [];
        this.lastGuideTap = null;
        this.renderGuides();
        this.saveState();
        this.showToast('Guides cleared', 'info');
    };

    PixelArtStudio.prototype.handleGuideMenuAction = function (name) {
        if (name === 'toggleVisible') return this.setGuidesHidden(!this.guidesHidden);
        if (name === 'toggleLock') return this.setGuidesLocked(!this.guidesLocked);
        if (name === 'clear') return this.clearGuides();
        if (name === 'toggleCreation') return this.setGuideCreationDisabled(!this.guideCreationDisabled);
    };

    // Keeps the Guides menu labels and enabled states in step with the flags.
    PixelArtStudio.prototype.updateGuidesMenu = function () {
        var hidden = !!this.guidesHidden;
        var locked = !!this.guidesLocked;
        var noCreate = !!this.guideCreationDisabled;
        var entries = {
            'guide:toggleVisible': [hidden ? 'Show Guides' : 'Hide Guides', hidden ? 'fa-eye' : 'fa-eye-slash'],
            'guide:toggleLock': [locked ? 'Unlock Guides' : 'Lock Guides', locked ? 'fa-unlock' : 'fa-lock'],
            'guide:clear': ['Clear Guides', 'fa-trash-alt'],
            'guide:toggleCreation': [noCreate ? 'Enable Guide Creation' : 'Disable Guide Creation', noCreate ? 'fa-plus-square' : 'fa-ban']
        };
        var self = this;
        U.$$('[data-guide-action]').forEach(function (button) {
            var entry = entries[button.dataset.guideAction];
            if (!entry) return;
            var label = button.querySelector('span');
            if (label) label.textContent = entry[0];
            var icon = button.querySelector('i');
            if (icon) icon.className = 'fas ' + entry[1];
            if (button.dataset.guideAction === 'guide:clear') {
                button.disabled = locked || !self.guides.length;
            }
        });
    };

    // A browser viewport resize does not change the artwork buffers. Keep
    // this path layout-only so dragging a desktop window cannot repeatedly
    // allocate canvases or redraw every grid line.
    PixelArtStudio.prototype.updateViewportSize = function () {
        this.updateVisibleSection(true);
        this.drawRulers();
        this.renderGuides();
        var zoomEl = U.$('#zoom-level');
        if (zoomEl) zoomEl.textContent = (this.zoom * 100) + '%';
        this.syncMobileDrawerAccessibility();
        this.renderFrameEditorViews();
    };

    PixelArtStudio.prototype.syncMobileDrawerAccessibility = function () {
        var mobile = window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
        [U.$('#left-sidebar'), U.$('#right-sidebar')].forEach(function (drawer) {
            if (!drawer) return;
            var open = drawer.classList.contains('open');
            drawer.inert = !!mobile && !open;
            if (mobile) drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
            else drawer.removeAttribute('aria-hidden');
        });
    };

    PixelArtStudio.prototype.scheduleViewportResize = function () {
        var self = this;
        // Coalesce desktop drag-resizes and iOS browser-chrome animations
        // into one paint-sized update so layout work cannot starve input.
        if (this.viewportResizePending) return;
        this.viewportResizePending = true;
        var flush = function () {
            self.viewportResizePending = false;
            self.updateViewportSize();
        };
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(flush);
        else setTimeout(flush, 16);
    };

    PixelArtStudio.prototype.drawChecker = function () {
        // Cache the document-aligned pattern, then paint only the visible section.
        var section = this.viewSection || { x: 0, y: 0, w: this.width, h: this.height };
        var cellSize = Math.max(1, Math.floor(this.width / 16));
        var cache = this._checkerPattern;
        if (!cache || cache.cell !== cellSize || cache.w !== this.width || cache.h !== this.height) {
            var tmp = document.createElement('canvas');
            tmp.width = cellSize * 2;
            tmp.height = cellSize * 2;
            var tctx = tmp.getContext('2d');
            tctx.fillStyle = '#ffffff';
            tctx.fillRect(0, 0, cellSize * 2, cellSize * 2);
            tctx.fillStyle = '#d0d0d0';
            tctx.fillRect(0, 0, cellSize, cellSize);
            tctx.fillRect(cellSize, cellSize, cellSize, cellSize);
            this._checkerPattern = {
                pattern: this.checkerCtx.createPattern(tmp, 'repeat'),
                cell: cellSize,
                w: this.width,
                h: this.height
            };
        }
        this.checkerCtx.clearRect(0, 0, section.w, section.h);
        this.checkerCtx.save();
        this.checkerCtx.translate(-section.x, -section.y);
        this.checkerCtx.fillStyle = this._checkerPattern.pattern;
        this.checkerCtx.fillRect(section.x, section.y, section.w, section.h);
        this.checkerCtx.restore();
    };

    // The grid is a CSS pattern, so it stays one screen pixel wide at any
    // zoom without allocating a zoom-sized canvas backing store.
    PixelArtStudio.prototype.setGridCanvasSize = function () {
        var section = this.viewSection || { x: 0, y: 0, w: this.width, h: this.height };
        if (this.gridCanvas.width !== 1) this.gridCanvas.width = 1;
        if (this.gridCanvas.height !== 1) this.gridCanvas.height = 1;
        this.gridCanvas.style.width = (section.w * this.zoom) + 'px';
        this.gridCanvas.style.height = (section.h * this.zoom) + 'px';
        var inset = this.getCanvasInset();
        this.gridCanvas.style.left = (inset + section.x * this.zoom) + 'px';
        this.gridCanvas.style.top = (inset + section.y * this.zoom) + 'px';
    };

    PixelArtStudio.prototype.drawGrid = function () {
        if (!this.gridCanvas) return;
        if (!this.showGrid) {
            this.gridCanvas.style.backgroundImage = 'none';
            return;
        }

        var minor = 'rgba(128, 128, 128, 0.30)';
        var major = 'rgba(128, 128, 128, 0.55)';
        var pixel = this.zoom + 'px';
        var majorPixel = (this.zoom * 8) + 'px';
        this.gridCanvas.style.backgroundImage = [
            'linear-gradient(to right, ' + major + ' 1px, transparent 1px)',
            'linear-gradient(to bottom, ' + major + ' 1px, transparent 1px)',
            'linear-gradient(to right, ' + minor + ' 1px, transparent 1px)',
            'linear-gradient(to bottom, ' + minor + ' 1px, transparent 1px)'
        ].join(',');
        this.gridCanvas.style.backgroundSize = [
            majorPixel + ' ' + majorPixel,
            majorPixel + ' ' + majorPixel,
            pixel + ' ' + pixel,
            pixel + ' ' + pixel
        ].join(',');
        var section = this.viewSection || { x: 0, y: 0 };
        this.gridCanvas.style.backgroundPosition = (-section.x * this.zoom) + 'px ' +
            (-section.y * this.zoom) + 'px';
    };

    PixelArtStudio.prototype.getLayerCtx = function (frameIdx, layerIdx) {
        this.ensureFrameLayerConsistency();
        if (frameIdx === undefined) frameIdx = this.currentFrame;
        if (layerIdx === undefined) layerIdx = this.currentLayer;
        var frame = this.frames[frameIdx];
        if (!frame || !frame.canvases[layerIdx]) return null;
        return frame.canvases[layerIdx].getContext('2d');
    };

    // rAF-coalesced composite during active drawing (perf fix)
    PixelArtStudio.prototype.compositeAllLayers = function () {
        if (this.isDrawing && this.compositePending) return;
        if (this.isDrawing) {
            this.compositePending = true;
            var self = this;
            requestAnimationFrame(function () {
                self.compositePending = false;
                self._doComposite();
            });
            return;
        }
        this._doComposite();
    };

    PixelArtStudio.prototype._doComposite = function () {
        this.compositeFrame(this.currentFrame, this.ctx);
        this.drawVisibleSection();
        if (this.editorMode !== 'frames') this.renderFrameEditorViews();
        if (!this.frames[this.currentFrame]) return;
        if (!this.isDrawing) {
            this.updateOnionSkin();
            this.scheduleMemoryUsage();
        }
    };

    PixelArtStudio.prototype.scheduleMemoryUsage = function () {
        if (this.memoryUpdatePending) return;
        this.memoryUpdatePending = true;
        var self = this;
        setTimeout(function () {
            self.memoryUpdatePending = false;
            self.updateMemoryUsage();
        }, 100);
    };

    // Single compositing path shared by the editor and all export formats.
    // Keeping layer visibility/opacity handling here prevents export and
    // preview behavior from drifting apart.
    PixelArtStudio.prototype.compositeFrame = function (frameIdx, targetCtx) {
        this.ensureFrameLayerConsistency();
        var ctx = targetCtx || this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);
        var frame = this.frames[frameIdx];
        if (!frame) {
            ctx.globalAlpha = 1;
            return ctx;
        }
        for (var i = 0; i < this.layers.length; i++) {
            if (!this.layers[i].visible || !frame.canvases[i]) continue;
            ctx.globalAlpha = this.layers[i].opacity / 100;
            ctx.drawImage(frame.canvases[i], 0, 0);
        }
        ctx.globalAlpha = 1;
        return ctx;
    };

    // Default frame names ("Frame 3") use a number stored on the frame, so
    // moving or deleting frames never renames the frames around them.
    function isFrameNumber(value) {
        return typeof value === 'number' && isFinite(value) && value >= 1 && Math.floor(value) === value;
    }

    PixelArtStudio.prototype.nextFrameDefaultNumber = function (frames) {
        var list = Array.isArray(frames) ? frames : this.frames;
        var max = 0;
        list.forEach(function (frame) {
            if (frame && isFrameNumber(frame.defaultNumber) && frame.defaultNumber > max) max = frame.defaultNumber;
        });
        return max + 1;
    };

    // Gives every frame a unique default number. Frames without one (older
    // projects, imports, new frames) receive the next free number in order.
    PixelArtStudio.prototype.normalizeFrameDefaultNumbers = function () {
        var list = (this.frames || []).filter(Boolean);
        var seen = {};
        list.forEach(function (frame) {
            if (!isFrameNumber(frame.defaultNumber) || seen[frame.defaultNumber]) {
                frame.defaultNumber = null;
            } else {
                seen[frame.defaultNumber] = true;
            }
        });
        var next = this.nextFrameDefaultNumber(list);
        list.forEach(function (frame) {
            if (!frame.defaultNumber) frame.defaultNumber = next++;
        });
    };

    PixelArtStudio.prototype.createFrameId = function () {
        this.frameIdCounter = (this.frameIdCounter || 0) + 1;
        return 'frame-' + Date.now().toString(36) + '-' +
            this.frameIdCounter.toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    };

    PixelArtStudio.prototype.normalizeFrameViewState = function () {
        this.normalizeFrameDefaultNumbers();
        var used = {};
        this.frames.forEach(function (frame) {
            var id = frame && typeof frame.id === 'string' ? frame.id.trim() : '';
            if (!id || used[id]) id = this.createFrameId();
            frame.id = id;
            used[id] = true;
        }, this);
        var placements = Array.isArray(this.gridPlacements) ? this.gridPlacements : [];
        var next = [];
        for (var i = 0; i < 9; i++) {
            var id = placements[i];
            next.push(typeof id === 'string' && used[id] ? id : null);
        }
        this.gridPlacements = next;
        this.selectedGridCell = U.clamp(parseInt(this.selectedGridCell, 10) || 0, 0, 8);
        if (this.gridPaletteSelectedFrameId && !used[this.gridPaletteSelectedFrameId]) {
            this.gridPaletteSelectedFrameId = null;
        }
    };

    PixelArtStudio.prototype.getFrameIndexById = function (id) {
        if (!id) return -1;
        for (var i = 0; i < this.frames.length; i++) {
            if (this.frames[i] && this.frames[i].id === id) return i;
        }
        return -1;
    };

    PixelArtStudio.prototype.getSpriteSheetLayout = function () {
        var cols = Math.min(4, Math.max(1, this.frames.length));
        var rows = Math.ceil(this.frames.length / cols);
        var width = this.width * cols;
        var height = this.height * rows;
        var scale = Math.min(1, 16000 / Math.max(width, height),
            Math.sqrt(12000000 / Math.max(1, width * height)));
        return { cols: cols, rows: rows, width: width, height: height, scale: scale };
    };

    PixelArtStudio.prototype.updateEditorSurfaceCursor = function () {
        var cursor = this.currentTool === 'pan' ? 'grab' : '';
        var sheet = U.$('#sprite-sheet-canvas');
        if (sheet) sheet.style.cursor = cursor;
        var boardViewport = U.$('#grid-board-viewport');
        if (boardViewport) boardViewport.style.cursor = cursor;
        U.$$('#frame-grid-board .grid-board-cell').forEach(function (cell) {
            cell.style.cursor = cursor;
        });
    };

    PixelArtStudio.prototype.applyEditorViewPan = function (mode) {
        mode = mode || this.editorMode;
        if (mode !== 'spritesheet' && mode !== 'grid3x3') return;
        var pan = this.editorViewPan[mode];
        var surface = U.$(mode === 'spritesheet' ? '#sprite-sheet-canvas' : '#frame-grid-board');
        if (!surface || !pan) return;
        surface.style.transformOrigin = '0 0';
        surface.style.transform = 'translate(' + pan.x + 'px, ' + pan.y + 'px)';
    };

    PixelArtStudio.prototype.setEditorMode = function (mode) {
        if (mode !== 'frames' && mode !== 'spritesheet' && mode !== 'grid3x3') return;
        if (mode !== 'frames' && this.frames.length <= 1) return;
        var previousMode = this.editorMode;
        this.editorModeZooms[previousMode] = this.zoom;
        this.editorMode = mode;
        this.canvasGestureTarget = null;
        if (mode !== 'grid3x3') this.gridPaletteSelectedFrameId = null;
        this.updateEditorModeUI();
        if (this.editorModeZooms[mode]) {
            this.zoom = this.editorModeZooms[mode];
            this.updateCanvasSize();
        } else this.zoomFit();
        if (mode === 'grid3x3') this.updateGridFramePalette();
        this.renderFrameEditorViews();
        this.applyEditorViewPan(mode);
        this.updateEditorSurfaceCursor();
        if (mode === 'frames') {
            this.updateCanvasSize();
            this.drawVisibleSection();
            this.updateOnionSkin();
        }
    };
