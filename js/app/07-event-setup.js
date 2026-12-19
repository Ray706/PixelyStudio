/* Pixely Studio: event setup. Part 7 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.placeFrameInGridCell = function (cellIndex, frameId) {
        var index = this.getFrameIndexById(frameId);
        if (cellIndex < 0 || cellIndex > 8 || index < 0) return;
        if (this.gridPlacements[cellIndex] === frameId) {
            this.gridPaletteSelectedFrameId = null;
            this.selectedGridCell = cellIndex;
            this.updateGridCellSelection();
            this.updateGridFramePalette();
            return;
        }
        this.saveState();
        this.gridPlacements[cellIndex] = frameId;
        this.gridPaletteSelectedFrameId = null;
        this.selectedGridCell = cellIndex;
        this.currentFrame = index;
        this.ensureFrameLayerConsistency();
        this._updateActiveFrameHighlight();
        this.updateLayersList();
        this.compositeAllLayers();
        this.renderFrameEditorViews();
        this.updateGridFramePalette();
        this.markDirty();
        this.saveState();
    };

    PixelArtStudio.prototype.clearGridCell = function () {
        var index = this.selectedGridCell;
        if (!this.gridPlacements[index]) return;
        this.saveState();
        this.gridPlacements[index] = null;
        this.renderFrameEditorViews();
        this.markDirty();
        this.saveState();
    };

    PixelArtStudio.prototype.setupFrameEditorViews = function () {
        var self = this;
        U.$$('.editor-view-button').forEach(function (button) {
            button.addEventListener('click', function () { self.setEditorMode(button.dataset.editorView); });
        });
        this.bind('grid-cell-clear', 'click', function () { self.clearGridCell(); });
        var sheet = U.$('#sprite-sheet-canvas');
        if (sheet) {
            sheet.addEventListener('pointerdown', function (e) {
                if (self.editorMode !== 'spritesheet') return;
                e.preventDefault(); self.pointerSurfaces.set(e.pointerId, sheet); self.onPointerDown(e);
            });
            sheet.addEventListener('pointermove', function (e) { self.onPointerMove(e); });
            sheet.addEventListener('pointerup', function (e) { self.onPointerUp(e); self.pointerSurfaces.delete(e.pointerId); });
            sheet.addEventListener('pointercancel', function (e) { self.onPointerUp(e); self.pointerSurfaces.delete(e.pointerId); });
            sheet.addEventListener('contextmenu', function (e) { e.preventDefault(); });
            sheet.addEventListener('wheel', function (e) { self.onWheel(e); }, { passive: false });
        }
        var sheetSurface = U.$('#sheet-editor-surface');
        if (sheetSurface) {
            sheetSurface.addEventListener('pointerdown', function (e) {
                if (self.editorMode !== 'spritesheet' || self.currentTool !== 'pan' ||
                    (e.target.closest && e.target.closest('#sprite-sheet-canvas'))) return;
                e.preventDefault();
                self.pointerSurfaces.set(e.pointerId, sheetSurface);
                self.onPointerDown(e);
            });
            sheetSurface.addEventListener('pointermove', function (e) {
                if (self.pointerSurfaces.get(e.pointerId) === sheetSurface) self.onPointerMove(e);
            });
            sheetSurface.addEventListener('pointerup', function (e) {
                if (self.pointerSurfaces.get(e.pointerId) !== sheetSurface) return;
                self.onPointerUp(e); self.pointerSurfaces.delete(e.pointerId);
            });
            sheetSurface.addEventListener('pointercancel', function (e) {
                if (self.pointerSurfaces.get(e.pointerId) !== sheetSurface) return;
                self.onPointerUp(e); self.pointerSurfaces.delete(e.pointerId);
            });
        }
        var palette = U.$('#grid-frame-palette');
        if (palette) palette.addEventListener('pointermove', function (e) { self.updateGridPaletteGesture(e); });
        var boardViewport = U.$('#grid-board-viewport');
        if (boardViewport) {
            boardViewport.addEventListener('pointerdown', function (e) {
                if (self.editorMode !== 'grid3x3' || self.currentTool !== 'pan' ||
                    (e.target.closest && e.target.closest('.grid-board-cell'))) return;
                e.preventDefault();
                self.pointerSurfaces.set(e.pointerId, boardViewport);
                self.onPointerDown(e);
            });
            boardViewport.addEventListener('pointermove', function (e) {
                if (self.pointerSurfaces.get(e.pointerId) === boardViewport) self.onPointerMove(e);
            });
            boardViewport.addEventListener('pointerup', function (e) {
                if (self.pointerSurfaces.get(e.pointerId) !== boardViewport) return;
                self.onPointerUp(e); self.pointerSurfaces.delete(e.pointerId);
            });
            boardViewport.addEventListener('pointercancel', function (e) {
                if (self.pointerSurfaces.get(e.pointerId) !== boardViewport) return;
                self.onPointerUp(e); self.pointerSurfaces.delete(e.pointerId);
            });
        }
        this.renderGridBoard();
        this.updateEditorModeUI();
        this.updateGridFramePalette();
    };

    PixelArtStudio.prototype.getPointerSurface = function (e) {
        if (e && e.currentTarget && e.currentTarget !== document) return e.currentTarget;
        if (e && this.pointerSurfaces.has(e.pointerId)) return this.pointerSurfaces.get(e.pointerId);
        return this.canvas;
    };

    PixelArtStudio.prototype.activateCanvasTarget = function (position) {
        if (!position || !Number.isInteger(position.frameIndex) || position.frameIndex < 0 ||
            position.frameIndex >= this.frames.length || position.frameIndex === this.currentFrame) return;
        this.currentFrame = position.frameIndex;
        this.ensureFrameLayerConsistency();
        this._updateActiveFrameHighlight();
        this.updateLayersList();
        this.compositeAllLayers();
    };

    // ============================================================
    //  EVENT LISTENERS (split into focused methods)
    // ============================================================

    PixelArtStudio.prototype.setupEventListeners = function () {
        this.setupToolButtons();
        this.setupBrushControls();
        this.setupGradientControls();
        this.setupPatternControls();
        this.setupSymmetryControls();
        this.setupColorControls();
        this.setupPaletteControls();
        this.setupCanvasPointerEvents();
        this.setupFrameEditorViews();
        this.setupGuideEvents();
        this.setupToolbarButtons();
        this.setupTimelineControls();
        this.setupLayerControls();
        this.setupEffectControls();
        this.setupFilterControls();
        this.setupHeaderButtons();
        this.setupMobileControls();
        this.setupModalHandlers();
        this.setupImportHandlers();
        this.setupKeyboard();
        this.setupGlobalErrorHandling();
    };

    // tiny helper to reduce repetition
    PixelArtStudio.prototype.bind = function (id, event, handler) {
        var el = U.$('#' + id);
        if (el) el.addEventListener(event, handler);
    };

    PixelArtStudio.prototype.setupToolButtons = function () {
        var self = this;
        var selectToolFromButton = function (btn) {
            // Tool selection is a semantic button action: one click (or the
            // click generated by one touch) selects the tool. Keep this
            // handler shared by the desktop grid and the mobile toolbar so
            // the two controls cannot drift into different tap behavior.
            // Only suppress the synthetic click from the same button that
            // opened a long-press menu. A normal click on any other tool must
            // always select that tool on the first tap.
            if (self.toolContextMenuTriggered && self.toolContextMenuAnchor === btn) {
                self.toolContextMenuTriggered = false;
                self.toolContextMenuAnchor = null;
                return;
            }
            self.closeToolContextMenu();
            self.selectTool(btn.dataset.tool);
        };
        U.$$('.tool-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                selectToolFromButton(btn);
            });
            self.bindColorDeleteToolLongPress(btn);
        });
        U.$$('.mobile-tool').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var tool = btn.dataset.tool;
                if (tool === 'undo') return self.undo();
                if (tool === 'redo') return self.redo();
                selectToolFromButton(btn);
            });
            self.bindColorDeleteToolLongPress(btn);
        });
        this.bind('marquee-color-delete-tool', 'click', function () {
            self.closeToolContextMenu();
            self.toolContextMenuTriggered = false;
            self.toolContextMenuAnchor = null;
            self.selectTool('marquee-color-picker');
            self.showToast('Drag a marquee to select colors for deletion', 'info');
        });
        U.$$('[data-pencil-axis]').forEach(function (item) {
            item.addEventListener('click', function () {
                self.closeToolContextMenu();
                self.toolContextMenuTriggered = false;
                self.toolContextMenuAnchor = null;
                self.setPencilAxis(item.dataset.pencilAxis);
            });
        });
        this.bind('marquee-delete-tool', 'click', function () {
            self.closeToolContextMenu();
            self.toolContextMenuTriggered = false;
            self.toolContextMenuAnchor = null;
            self.selectTool('marquee-delete');
            self.showToast('Drag a marquee to delete pixels', 'info');
        });
        document.addEventListener('pointerdown', function (e) {
            var menu = U.$('#tool-context-menu');
            if (menu && !menu.contains(e.target)) self.closeToolContextMenu();
        });
    };

    PixelArtStudio.prototype.bindColorDeleteToolLongPress = function (btn) {
        if (!btn || ['color-picker', 'eraser', 'pencil'].indexOf(btn.dataset.tool) < 0) return;
        var self = this;
        var start = null;
        var begin = function (e) {
            if (e.pointerType !== 'touch' && e.button !== 0) return;
            self.cancelToolLongPress();
            start = { x: e.clientX, y: e.clientY };
            self.toolLongPressStart = start;
            self.toolLongPressTimer = setTimeout(function () {
                self.toolLongPressTimer = null;
                self.toolContextMenuTriggered = true;
                self.toolContextMenuAnchor = btn;
                self.showToolContextMenu(btn);
            }, LONG_PRESS_MS);
        };
        var move = function (e) {
            if (!self.toolLongPressTimer || !start) return;
            var dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (dx * dx + dy * dy > LONG_PRESS_MOVE_THRESHOLD * LONG_PRESS_MOVE_THRESHOLD) {
                self.cancelToolLongPress();
            }
        };
        var end = function () {
            self.cancelToolLongPress();
        };
        btn.addEventListener('pointerdown', begin);
        btn.addEventListener('pointermove', move);
        btn.addEventListener('pointerup', end);
        btn.addEventListener('pointercancel', end);
        btn.addEventListener('pointerleave', end);
        btn.addEventListener('contextmenu', function (e) {
            e.preventDefault();
            self.cancelToolLongPress();
            self.toolContextMenuTriggered = true;
            self.toolContextMenuAnchor = btn;
            self.showToolContextMenu(btn);
        });
    };

    PixelArtStudio.prototype.cancelToolLongPress = function () {
        if (this.toolLongPressTimer) {
            clearTimeout(this.toolLongPressTimer);
            this.toolLongPressTimer = null;
        }
        this.toolLongPressStart = null;
    };

    PixelArtStudio.prototype.showToolContextMenu = function (anchor) {
        var menu = U.$('#tool-context-menu');
        if (!menu || !anchor) return;
        var isColorPicker = anchor.dataset.tool === 'color-picker';
        var isEraser = anchor.dataset.tool === 'eraser';
        var isPencil = anchor.dataset.tool === 'pencil';
        var colorAction = U.$('#marquee-color-delete-tool');
        var marqueeAction = U.$('#marquee-delete-tool');
        if (colorAction) colorAction.hidden = !isColorPicker;
        if (marqueeAction) marqueeAction.hidden = !isEraser;
        var self = this;
        U.$$('[data-pencil-axis]').forEach(function (item) {
            item.hidden = !isPencil;
            item.classList.toggle('active', item.dataset.pencilAxis === self.pencilAxis);
        });
        menu.classList.add('show');
        menu.setAttribute('aria-hidden', 'false');
        var rect = anchor.getBoundingClientRect();
        var left = rect.left;
        var top = rect.bottom + 4;
        var menuWidth = menu.offsetWidth || 190;
        var menuHeight = menu.offsetHeight || 42;
        if (left + menuWidth > window.innerWidth - 8) left = window.innerWidth - menuWidth - 8;
        if (top + menuHeight > window.innerHeight - 8) top = rect.top - menuHeight - 4;
        menu.style.left = Math.max(8, left) + 'px';
        menu.style.top = Math.max(8, top) + 'px';
        var action = menu.querySelector('button:not([hidden])');
        if (action) setTimeout(function () { action.focus(); }, 0);
    };

    PixelArtStudio.prototype.closeToolContextMenu = function () {
        this.toolContextMenuTriggered = false;
        this.toolContextMenuAnchor = null;
        var menu = U.$('#tool-context-menu');
        if (!menu) return;
        menu.classList.remove('show');
        menu.setAttribute('aria-hidden', 'true');
        menu.style.left = '';
        menu.style.top = '';
    };

    PixelArtStudio.prototype.setupBrushControls = function () {
        var self = this;
        this.bind('brush-size', 'input', function (e) {
            self.brushSize = parseInt(e.target.value, 10);
            var v = U.$('#brush-size-value'); if (v) v.textContent = self.brushSize;
        });
        this.bind('brush-opacity', 'input', function (e) {
            self.brushOpacity = parseInt(e.target.value, 10);
            var v = U.$('#opacity-value'); if (v) v.textContent = self.brushOpacity;
        });
        U.$$('.brush-shape').forEach(function (b) {
            b.addEventListener('click', function () {
                U.$$('.brush-shape').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                self.brushShape = b.dataset.shape;
            });
        });
        this.bind('custom-brush-rotation', 'change', function (e) { self.customBrushRotation = parseInt(e.target.value, 10) || 0; });
        this.bind('custom-brush-flip-x', 'change', function (e) { self.customBrushFlipX = !!e.target.checked; });
        this.bind('custom-brush-flip-y', 'change', function (e) { self.customBrushFlipY = !!e.target.checked; });
        this.bind('custom-brush-spacing', 'input', function (e) { self.customBrushSpacing = parseInt(e.target.value, 10) || 1; });
        this.bind('create-brush', 'click', function () { self.openBrushEditor(); });
        this.bind('load-brush', 'click', function () { self.loadCustomBrush(); });
        this.bind('clear-brush', 'click', function () { self.clearCustomBrush(); });
        this.bind('brush-preview', 'click', function () { self.openBrushEditor(); });
        this.bind('brush-editor-new', 'click', function () { self.newBrushEditorDocument(); });
        this.bind('brush-editor-resize', 'click', function () { self.resizeBrushEditorDocument(); });
        this.bind('brush-editor-undo', 'click', function () { self.undoBrushEditor(); });
        this.bind('brush-editor-redo', 'click', function () { self.redoBrushEditor(); });
        this.bind('brush-layer-add', 'click', function () { self.addBrushEditorLayer(); });
        this.bind('brush-layer-delete', 'click', function () { self.deleteBrushEditorLayer(); });
        this.bind('brush-frame-add', 'click', function () { self.addBrushEditorFrame(); });
        this.bind('brush-frame-delete', 'click', function () { self.deleteBrushEditorFrame(); });
        this.bind('brush-add-current-layer', 'click', function () { self.addCurrentLayerToBrush(); });
        this.bind('brush-add-current-frame', 'click', function () { self.addCurrentFrameToBrush(); });
        this.bind('brush-export-png', 'click', function () { self.exportBrushPNG(); });
        this.bind('brush-export-json', 'click', function () { self.exportBrushJSON(); });
    };

    PixelArtStudio.prototype.setupGradientControls = function () {
        var self = this;
        U.$$('.gradient-btn').forEach(function (b) {
            b.addEventListener('click', function () {
                U.$$('.gradient-btn').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                self.gradientType = b.dataset.type;
            });
        });
        this.bind('gradient-space', 'change', function (e) {
            self.gradientInterpolationSpace = e.target.value;
        });
        this.bind('add-gradient-stop', 'click', function () { self.addGradientStop(); });
        this.bind('apply-gradient', 'click', function () { self.applyGradientToCanvas(); });
    };

    PixelArtStudio.prototype.setupPatternControls = function () {
        var self = this;
        U.$$('.pattern-item').forEach(function (it) {
            it.setAttribute('role', 'button');
            it.setAttribute('tabindex', '0');
            var activate = function () {
                U.$$('.pattern-item').forEach(function (x) { x.classList.remove('active'); });
                it.classList.add('active');
                self.currentPattern = it.dataset.pattern;
            };
            it.addEventListener('click', activate);
            it.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
            });
        });
        this.bind('apply-pattern', 'click', function () { self.applyPatternToCanvas(); });
    };
