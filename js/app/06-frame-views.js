/* Pixely Studio: frame views. Part 6 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.updateEditorModeUI = function () {
        var available = this.frames.length > 1;
        var returnedToFrames = !available && this.editorMode !== 'frames';
        if (returnedToFrames) {
            this.editorModeZooms[this.editorMode] = this.zoom;
            this.editorMode = 'frames';
            if (this.editorModeZooms.frames) this.zoom = this.editorModeZooms.frames;
        }
        U.$$('.editor-view-button').forEach(function (button) {
            var mode = button.dataset.editorView;
            button.hidden = mode !== 'frames' && !available;
            button.classList.toggle('active', mode === this.editorMode);
            button.setAttribute('aria-pressed', mode === this.editorMode ? 'true' : 'false');
        }, this);
        var split = U.$('#split-reference-layout');
        var view = U.$('#frame-layout-view');
        var sheet = U.$('#sheet-editor-surface');
        var board = U.$('#grid-editor-surface');
        var canvasContainer = U.$('.canvas-container');
        var timeline = U.$('.animation-timeline');
        if (split) split.hidden = this.editorMode !== 'frames';
        if (view) view.hidden = this.editorMode === 'frames';
        if (sheet) sheet.hidden = this.editorMode !== 'spritesheet';
        if (board) board.hidden = this.editorMode !== 'grid3x3';
        if (timeline) timeline.hidden = this.editorMode === 'grid3x3';
        if (canvasContainer) canvasContainer.classList.toggle('grid-board-active', this.editorMode === 'grid3x3');
        var clear = U.$('#grid-cell-clear');
        if (clear) clear.disabled = !this.gridPlacements[this.selectedGridCell];
        var viewMenu = U.$('[data-menu="view"]');
        U.$$('.menu-dropdown [data-editor-view]', viewMenu).forEach(function (item) {
            var mode = item.dataset.editorView;
            item.hidden = mode !== 'frames' && !available;
            item.classList.toggle('active', mode === this.editorMode);
            if (mode === this.editorMode) item.setAttribute('aria-current', 'true');
            else item.removeAttribute('aria-current');
        }, this);
        if (returnedToFrames) this.updateCanvasSize();
    };

    PixelArtStudio.prototype.renderFrameEditorViews = function () {
        if (this.editorMode === 'frames') return;
        if (this.editorMode === 'spritesheet') {
            var canvas = U.$('#sprite-sheet-canvas');
            if (!canvas) return;
            var layout = this.getSpriteSheetLayout();
            this.sheetLogicalWidth = layout.width;
            this.sheetLogicalHeight = layout.height;
            this.sheetRenderScale = layout.scale;
            var backingWidth = Math.max(1, Math.ceil(layout.width * layout.scale));
            var backingHeight = Math.max(1, Math.ceil(layout.height * layout.scale));
            if (canvas.width !== backingWidth) canvas.width = backingWidth;
            if (canvas.height !== backingHeight) canvas.height = backingHeight;
            canvas.style.width = Math.max(1, layout.width * this.zoom) + 'px';
            canvas.style.height = Math.max(1, layout.height * this.zoom) + 'px';
            canvas.dataset.columns = String(layout.cols);
            var ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.save();
            ctx.scale(layout.scale, layout.scale);
            for (var i = 0; i < this.frames.length; i++) {
                var frame = this.frames[i];
                var x = (i % layout.cols) * this.width;
                var y = Math.floor(i / layout.cols) * this.height;
                for (var layerIndex = 0; layerIndex < this.layers.length; layerIndex++) {
                    var layerCanvas = frame.canvases[layerIndex];
                    if (!this.layers[layerIndex].visible || !layerCanvas) continue;
                    ctx.globalAlpha = this.layers[layerIndex].opacity / 100;
                    ctx.drawImage(layerCanvas, x, y);
                }
            }
            ctx.restore();
            ctx.globalAlpha = 1;
            if (layout.cols > 1 || layout.rows > 1) {
                ctx.save();
                ctx.strokeStyle = 'rgba(26, 109, 163, 0.45)';
                ctx.lineWidth = Math.max(1, layout.scale);
                for (var col = 1; col < layout.cols; col++) {
                    var lineX = Math.round(col * this.width * layout.scale) + 0.5;
                    ctx.beginPath(); ctx.moveTo(lineX, 0); ctx.lineTo(lineX, canvas.height); ctx.stroke();
                }
                for (var row = 1; row < layout.rows; row++) {
                    var lineY = Math.round(row * this.height * layout.scale) + 0.5;
                    ctx.beginPath(); ctx.moveTo(0, lineY); ctx.lineTo(canvas.width, lineY); ctx.stroke();
                }
                ctx.restore();
            }
            var sheetCellX = (this.currentFrame % layout.cols) * this.width * layout.scale;
            var sheetCellY = Math.floor(this.currentFrame / layout.cols) * this.height * layout.scale;
            this.drawFrameViewSelection(ctx, sheetCellX, sheetCellY, layout.scale);
            return;
        }
        if (this.editorMode === 'grid3x3') this.renderGridBoard();
    };

    PixelArtStudio.prototype.renderGridBoard = function () {
        var board = U.$('#frame-grid-board');
        if (!board) return;
        if (board.children.length !== 9) {
            U.clearChildren(board);
            for (var i = 0; i < 9; i++) {
                var cell = document.createElement('div');
                cell.className = 'grid-board-cell';
                cell.dataset.gridCell = String(i);
                cell.setAttribute('role', 'button');
                cell.setAttribute('tabindex', '0');
                cell.setAttribute('aria-keyshortcuts', 'Enter Space Delete');
                var art = document.createElement('canvas');
                art.width = this.width; art.height = this.height;
                cell.appendChild(art);
                cell.addEventListener('pointerdown', function (e) {
                    var target = e.currentTarget;
                    var cellIndex = parseInt(target.dataset.gridCell, 10);
                    if (this.currentTool === 'pan') {
                        e.preventDefault();
                        this.pointerSurfaces.set(e.pointerId, target);
                        this.onPointerDown(e);
                        return;
                    }
                    if (this.gridPaletteSelectedFrameId && e.button !== 0 && e.pointerType !== 'touch') return;
                    target.focus({ preventScroll: true });
                    this.selectedGridCell = cellIndex;
                    this.updateGridCellSelection();
                    if (this.gridPaletteSelectedFrameId) {
                        e.preventDefault();
                        this.placeFrameInGridCell(cellIndex, this.gridPaletteSelectedFrameId);
                        return;
                    }
                    if (!target.dataset.frameId) { e.preventDefault(); return; }
                    e.preventDefault();
                    this.pointerSurfaces.set(e.pointerId, target);
                    this.onPointerDown(e);
                }.bind(this));
                cell.addEventListener('pointermove', function (e) {
                    if (this.pointerSurfaces.has(e.pointerId)) this.onPointerMove(e);
                }.bind(this));
                cell.addEventListener('pointerup', function (e) {
                    this.onPointerUp(e);
                    this.pointerSurfaces.delete(e.pointerId);
                }.bind(this));
                cell.addEventListener('pointercancel', function (e) {
                    this.onPointerUp(e);
                    this.pointerSurfaces.delete(e.pointerId);
                }.bind(this));
                cell.addEventListener('keydown', function (e) {
                    var cellIndex = parseInt(e.currentTarget.dataset.gridCell, 10);
                    if (e.key === 'Delete' || e.key === 'Backspace') {
                        e.preventDefault(); this.selectedGridCell = cellIndex; this.clearGridCell();
                    } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault(); this.selectedGridCell = cellIndex;
                        if (this.gridPaletteSelectedFrameId) this.placeFrameInGridCell(cellIndex, this.gridPaletteSelectedFrameId);
                        else this.updateGridCellSelection();
                    }
                }.bind(this));
                board.appendChild(cell);
            }
        }
        var cells = board.children;
        for (var cellIndex = 0; cellIndex < 9; cellIndex++) {
            var cellEl = cells[cellIndex];
            var frameId = this.gridPlacements[cellIndex];
            var frameIndex = this.getFrameIndexById(frameId);
            cellEl.dataset.frameId = frameIndex >= 0 ? frameId : '';
            cellEl.style.width = (this.width * this.zoom) + 'px';
            cellEl.style.height = (this.height * this.zoom) + 'px';
            cellEl.classList.toggle('selected', cellIndex === this.selectedGridCell);
            cellEl.setAttribute('aria-label', frameIndex >= 0
                ? 'Cell ' + (cellIndex + 1) + ', ' + this.getFrameName(frameIndex)
                : 'Cell ' + (cellIndex + 1) + ', empty');
            var canvas = cellEl.firstChild;
            if (canvas.width !== this.width) canvas.width = this.width;
            if (canvas.height !== this.height) canvas.height = this.height;
            var ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, this.width, this.height);
            if (frameIndex >= 0) {
                this.compositeFrame(frameIndex, ctx);
                if (frameIndex === this.currentFrame) this.drawFrameViewSelection(ctx, 0, 0, 1);
            }
        }
        var clear = U.$('#grid-cell-clear');
        if (clear) clear.disabled = !this.gridPlacements[this.selectedGridCell];
    };

    PixelArtStudio.prototype.drawFrameViewSelection = function (ctx, offsetX, offsetY, scale) {
        var rect = this.cropRect || this.marqueeZoomRect || this.selection;
        if (!rect || !ctx) return;
        var x = offsetX + rect.x * scale + 0.5;
        var y = offsetY + rect.y * scale + 0.5;
        var w = Math.max(0, rect.w * scale - 1);
        var h = Math.max(0, rect.h * scale - 1);
        ctx.save();
        ctx.lineWidth = Math.max(1, scale);
        ctx.setLineDash([Math.max(1, 2 * scale), Math.max(1, 2 * scale)]);
        ctx.lineDashOffset = this.marchingAntsOffset * scale;
        ctx.strokeStyle = '#000000';
        ctx.strokeRect(x, y, w, h);
        ctx.lineDashOffset = (this.marchingAntsOffset + 2) * scale;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
    };

    PixelArtStudio.prototype.updateGridCellSelection = function () {
        var cells = U.$$('#frame-grid-board .grid-board-cell');
        cells.forEach(function (cell, index) {
            cell.classList.toggle('selected', index === this.selectedGridCell);
        }, this);
        var clear = U.$('#grid-cell-clear');
        if (clear) clear.disabled = !this.gridPlacements[this.selectedGridCell];
    };

    PixelArtStudio.prototype.updateGridFramePalette = function () {
        var list = U.$('#grid-frame-palette');
        if (!list) return;
        var focusedFrameId = list.contains(document.activeElement) && document.activeElement.dataset
            ? document.activeElement.dataset.frameId : null;
        U.clearChildren(list);
        this.frames.forEach(function (frame, index) {
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'grid-frame-option' +
                (this.gridPaletteSelectedFrameId === frame.id ? ' selected' : '');
            button.dataset.frameId = frame.id;
            button.setAttribute('aria-label', 'Frame ' + (index + 1) + ': ' + this.getFrameName(index) + '. Select or drag to a cell.');
            button.setAttribute('aria-pressed', this.gridPaletteSelectedFrameId === frame.id ? 'true' : 'false');
            button.title = 'Frame ' + (index + 1) + ' · drag to a cell';
            var thumb = document.createElement('canvas');
            thumb.width = 42; thumb.height = 42;
            var tctx = thumb.getContext('2d');
            tctx.imageSmoothingEnabled = false;
            for (var layerIndex = 0; layerIndex < this.layers.length; layerIndex++) {
                var layerCanvas = frame.canvases[layerIndex];
                if (!this.layers[layerIndex].visible || !layerCanvas) continue;
                tctx.globalAlpha = this.layers[layerIndex].opacity / 100;
                tctx.drawImage(layerCanvas, 0, 0, this.width, this.height, 0, 0, 42, 42);
            }
            tctx.globalAlpha = 1;
            var label = document.createElement('span');
            label.textContent = String(index + 1);
            button.appendChild(thumb); button.appendChild(label);
            button.addEventListener('pointerdown', function (e) { this.beginGridPaletteGesture(e, button, frame.id); }.bind(this));
            button.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault(); this.selectGridPaletteFrame(frame.id);
                } else if (e.key === 'Escape' && this.gridPaletteSelectedFrameId) {
                    e.preventDefault(); this.gridPaletteSelectedFrameId = null; this.updateGridFramePalette();
                }
            }.bind(this));
            button.addEventListener('click', function (e) {
                if (e.detail === 0) this.selectGridPaletteFrame(frame.id);
            }.bind(this));
            list.appendChild(button);
        }, this);
        if (focusedFrameId) {
            Array.prototype.forEach.call(list.children, function (button) {
                if (button.dataset.frameId === focusedFrameId) button.focus({ preventScroll: true });
            });
        }
    };

    PixelArtStudio.prototype.beginGridPaletteGesture = function (e, button, frameId) {
        if (e.button !== 0 && e.pointerType !== 'touch') return;
        e.preventDefault();
        if (this.gridPalettePointer && this.gridPalettePointer.timer) clearTimeout(this.gridPalettePointer.timer);
        var state = this.gridPalettePointer = {
            pointerId: e.pointerId, frameId: frameId, button: button,
            x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY,
            moved: false, dragging: false, longPressed: false, cancelled: false, timer: null
        };
        try { button.setPointerCapture(e.pointerId); } catch (err) { /* capture may be unavailable */ }
        if (e.pointerType === 'touch') {
            var self = this;
            state.timer = setTimeout(function () {
                if (self.gridPalettePointer !== state) return;
                state.longPressed = true;
                button.classList.add('dragging');
            }, 360);
        }
        var selfRef = this;
        var move = function (event) { selfRef.updateGridPaletteGesture(event); };
        var up = function (event) {
            selfRef.finishGridPaletteGesture(event, false);
            button.removeEventListener('pointermove', move);
            button.removeEventListener('pointerup', up);
            button.removeEventListener('pointercancel', cancel);
        };
        var cancel = function (event) {
            selfRef.finishGridPaletteGesture(event, true);
            button.removeEventListener('pointermove', move);
            button.removeEventListener('pointerup', up);
            button.removeEventListener('pointercancel', cancel);
        };
        button.addEventListener('pointermove', move);
        button.addEventListener('pointerup', up);
        button.addEventListener('pointercancel', cancel);
    };

    PixelArtStudio.prototype.updateGridPaletteGesture = function (e) {
        var state = this.gridPalettePointer;
        if (!state || e.pointerId !== state.pointerId) return;
        var moved = Math.hypot(e.clientX - state.x, e.clientY - state.y) > 8;
        if (moved) {
            state.moved = true;
            if (state.timer) { clearTimeout(state.timer); state.timer = null; }
            if (e.pointerType !== 'touch' || state.longPressed) state.dragging = true;
            else {
                state.cancelled = true;
                var palette = U.$('#grid-frame-palette');
                if (palette) palette.scrollLeft += state.lastX - e.clientX;
            }
            state.lastX = e.clientX;
            state.lastY = e.clientY;
        }
        state.button.classList.toggle('dragging', state.dragging || state.longPressed);
        var hit = document.elementFromPoint(e.clientX, e.clientY);
        var target = hit && hit.closest ? hit.closest('.grid-board-cell') : null;
        U.$$('#frame-grid-board .grid-board-cell').forEach(function (cell) {
            cell.classList.toggle('drop-target', !!target && cell === target && state.dragging);
        });
    };

    PixelArtStudio.prototype.finishGridPaletteGesture = function (e, cancelled) {
        var state = this.gridPalettePointer;
        if (!state || e.pointerId !== state.pointerId) return;
        if (state.timer) clearTimeout(state.timer);
        this.gridPalettePointer = null;
        state.button.classList.remove('dragging');
        U.$$('#frame-grid-board .grid-board-cell').forEach(function (cell) { cell.classList.remove('drop-target'); });
        if (cancelled || state.cancelled) return;
        var hit = document.elementFromPoint(e.clientX, e.clientY);
        var cell = hit && hit.closest ? hit.closest('.grid-board-cell') : null;
        if (state.dragging && cell) {
            this.placeFrameInGridCell(parseInt(cell.dataset.gridCell, 10), state.frameId);
        } else if (!state.moved) {
            this.selectGridPaletteFrame(state.frameId);
        }
    };

    PixelArtStudio.prototype.selectGridPaletteFrame = function (frameId) {
        var index = this.getFrameIndexById(frameId);
        if (index < 0) return;
        if (this.gridPaletteSelectedFrameId === frameId) {
            this.gridPaletteSelectedFrameId = null;
            this.updateGridFramePalette();
            return;
        }
        this.gridPaletteSelectedFrameId = frameId;
        this.loadFrame(index);
        this.updateGridFramePalette();
        this.renderFrameEditorViews();
        var selectedCell = U.$('#frame-grid-board .grid-board-cell:nth-child(' + (this.selectedGridCell + 1) + ')');
        if (selectedCell) selectedCell.focus({ preventScroll: true });
    };
