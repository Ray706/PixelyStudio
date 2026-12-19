/* Pixely Studio: pointer events. Part 14 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.onPointerDown = function (e) {
        var self = this;
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (this.pointers.size === 2) {
            // Begin pinch-zoom — cancel any pending draw
            this.isDrawing = false;
            this.panStart = null;
            this.cancelLongPress();
            // Undo the dot we may have drawn on the first pointerdown
            if (this.layerSnapshotOnDrawStart) {
                var ctx = this.getLayerCtx();
                if (ctx) ctx.putImageData(this.layerSnapshotOnDrawStart, 0, 0);
                this.compositeAllLayers();
            }
            this.layerSnapshotOnDrawStart = null;
            this.selectionBuffer = null;
            this.selectionBufferPos = null;
            this.moveDragState = null;
            var pts = this._twoPointerPoints();
            this.pinchStartDist = U.distance(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
            this.pinchStartZoom = this.zoom;
            return;
        }

        this.canvasGestureTarget = null;

        // One-shot color targeting picker: sample the active layer without
        // drawing or changing the currently selected tool.
        if (this.colorTargetPickerActive) {
            this.getPointerSurface(e).setPointerCapture(e.pointerId);
            var targetPos = this.getCanvasPos(e);
            this.activateCanvasTarget(targetPos);
            if (targetPos.x >= 0) this.addEffectColorFromCanvas(targetPos.x, targetPos.y);
            this.isDrawing = false;
            this.activeButton = e.button;
            return;
        }

        // Pan moves the active view without changing its source pixels.
        if (this.currentTool === 'pan') {
            var area = this.getCanvasScrollHost();
            var panSurface = this.getPointerSurface(e);
            panSurface.setPointerCapture(e.pointerId);
            this.isDrawing = true;
            panSurface.style.cursor = 'grabbing';
            var viewPan = this.editorMode === 'frames' ? null : this.editorViewPan[this.editorMode];
            this.panStart = {
                x: e.clientX,
                y: e.clientY,
                scrollLeft: area ? area.scrollLeft : 0,
                scrollTop: area ? area.scrollTop : 0,
                mode: this.editorMode,
                panX: viewPan ? viewPan.x : 0,
                panY: viewPan ? viewPan.y : 0
            };
            this.cancelLongPress();
            this.clearOverlay();
            return;
        }

        // Single pointer — prepare to draw
        this.getPointerSurface(e).setPointerCapture(e.pointerId);
        this.pointerPressure = (this.settings.pressure && e.pressure > 0) ? e.pressure : 1;
        this.lastCustomBrushStamp = null;
        this.pencilStrokeLast = null;
        this.isDrawing = true;
        this.longPressTriggered = false;
        this.activeButton = e.button;
        var pos = this.getCanvasPos(e);
        if (pos.frameIndex < 0 || pos.x < 0 || pos.y < 0) {
            this.isDrawing = false;
            this.pointers.delete(e.pointerId);
            try { this.getPointerSurface(e).releasePointerCapture(e.pointerId); } catch (err) { /* capture may already be gone */ }
            return;
        }
        this.activateCanvasTarget(pos);
        if (this.editorMode === 'spritesheet' && (this.isShapeTool(this.currentTool) || this.currentTool === 'move')) {
            this.canvasGestureTarget = { frameIndex: pos.frameIndex, col: pos.col, row: pos.row };
        }
        this.lastX = pos.x;
        this.lastY = pos.y;
        this.startX = pos.x;
        this.startY = pos.y;

        // Snapshot the active layer for shape-tool preview restore
        if (this.isShapeTool(this.currentTool) || this.currentTool === 'move') {
            var ctx2 = this.getLayerCtx();
            if (ctx2) this.layerSnapshotOnDrawStart = ctx2.getImageData(0, 0, this.width, this.height);
        }

        // For Move, capture either the existing selection or the active
        // layer's content under the pointer. Move is a direct drag tool, so
        // it must not require a selection to be created first.
        if (this.currentTool === 'move' && !this.beginMoveDrag(pos)) {
            this.isDrawing = false;
            this.layerSnapshotOnDrawStart = null;
            return;
        }

        // Alt-click sets stamp/clone source
        if (e.altKey && (this.currentTool === 'stamp' || this.currentTool === 'clone')) {
            if (this.currentTool === 'stamp') {
                this.stampSource = { x: pos.x, y: pos.y };
                this.showToast('Stamp source set at ' + pos.x + ',' + pos.y, 'info');
            } else {
                this.cloneSource = { x: pos.x, y: pos.y };
                this.showToast('Clone source set at ' + pos.x + ',' + pos.y, 'info');
            }
            this.isDrawing = false;
            return;
        }

        // Long-press eyedropper (touch only, not for shape tools)
        if (e.pointerType === 'touch' && !this.isShapeTool(this.currentTool) &&
            this.currentTool !== 'move' &&
            this.currentTool !== 'eyedropper' && this.currentTool !== 'color-picker') {
            this.longPressStart = { x: pos.x, y: pos.y };
            this.longPressTimer = setTimeout(function () {
                self.longPressTriggered = true;
                self.previousTool = self.currentTool;
                self.setColorPickGridSuppressed(true);
                self.pickColor(pos.x, pos.y);
                self.setColorPickGridSuppressed(false);
                self.showToast('Color picked (long-press)', 'info');
            }, LONG_PRESS_MS);
        }

        this.drawAt(pos, e);
    };

    PixelArtStudio.prototype.cancelLongPress = function () {
        if (this.longPressTimer) { clearTimeout(this.longPressTimer); this.longPressTimer = null; }
        this.longPressStart = null;
    };

    PixelArtStudio.prototype._twoPointerPoints = function () {
        var vals = Array.from(this.pointers.values());
        return vals;
    };

    PixelArtStudio.prototype.onPointerMove = function (e) {
        if (this.pointers.has(e.pointerId)) {
            this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        if (this.pointers.size === 2) {
            var pts = this._twoPointerPoints();
            var dist = U.distance(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
            if (this.pinchStartDist > PINCH_MIN_DISTANCE) {
                var ratio = dist / this.pinchStartDist;
                var newZoom = Math.round(this.pinchStartZoom * ratio);
                newZoom = U.clamp(newZoom, MIN_ZOOM, this.getMaxZoom());
                if (newZoom !== this.zoom) { this.zoom = newZoom; this.updateCanvasSize(); }
            }
            return;
        }

        if (this.currentTool === 'pan' && this.isDrawing && this.panStart) {
            if (this.panStart.mode !== 'frames') {
                var viewPan = this.editorViewPan[this.panStart.mode];
                if (viewPan) {
                    viewPan.x = this.panStart.panX + e.clientX - this.panStart.x;
                    viewPan.y = this.panStart.panY + e.clientY - this.panStart.y;
                    this.applyEditorViewPan(this.panStart.mode);
                }
            } else {
                var area = this.getCanvasScrollHost();
                if (area) {
                    area.scrollLeft = this.panStart.scrollLeft - (e.clientX - this.panStart.x);
                    area.scrollTop = this.panStart.scrollTop - (e.clientY - this.panStart.y);
                }
            }
            return;
        }

        var pos = this.getCanvasPos(e);
        if (this.settings.pressure && e.pressure > 0) this.pointerPressure = e.pressure;
        this.updateCursorPosition(pos.x, pos.y);

        // Cancel long-press if moved beyond threshold
        if (this.longPressStart) {
            var dx = pos.x - this.longPressStart.x, dy = pos.y - this.longPressStart.y;
            if (dx * dx + dy * dy > LONG_PRESS_MOVE_THRESHOLD * LONG_PRESS_MOVE_THRESHOLD) {
                this.cancelLongPress();
            }
        }

        if (!this.isDrawing || this.longPressTriggered || pos.frameIndex < 0 || pos.x < 0 || pos.y < 0) return;
        this.activateCanvasTarget(pos);
        this.drawAt(pos, e);
        this.lastX = pos.x;
        this.lastY = pos.y;
    };

    PixelArtStudio.prototype.onPointerUp = function (e) {
        // Do not leave a canvas capture behind after a pan/zoom gesture. On
        // touch devices a stale capture can consume the first tap on the next
        // tool button, making the user tap twice before the tool changes.
        try {
            var pointerSurface = this.getPointerSurface(e);
            if (pointerSurface.hasPointerCapture(e.pointerId)) {
                pointerSurface.releasePointerCapture(e.pointerId);
            }
        } catch (err) { /* pointer may already have been released */ }
        var wasTwoPointers = this.pointers.size === 2;
        this.pointers.delete(e.pointerId);
        this.cancelLongPress();

        if (this.pointers.size < 2) this.pinchStartDist = 0;

        if (this.currentTool === 'pan') {
            // A second pointer may have temporarily switched this into pinch mode.
            // Do not create history entries or resume a partial pan on release.
            if (this.pointers.size === 0 || wasTwoPointers) {
                this.isDrawing = false;
                this.panStart = null;
                this.getPointerSurface(e).style.cursor = 'grab';
            }
            return;
        }

        // If we just dropped from 2 pointers to 1, re-acquire capture on the remaining pointer
        if (wasTwoPointers && this.pointers.size === 1) {
            var remainingId = this.pointers.keys().next().value;
            try {
                var remainingSurface = this.pointerSurfaces.get(remainingId) || this.canvas;
                remainingSurface.setPointerCapture(remainingId);
            } catch (err) { /* ignore */ }
            // Reset drawing state for the remaining pointer
            var pt = this.pointers.get(remainingId);
            if (pt) {
                var remainingPos = this.getCanvasPos({
                    clientX: pt.x,
                    clientY: pt.y
                });
                this.lastX = remainingPos.x;
                this.lastY = remainingPos.y;
                this.startX = this.lastX;
                this.startY = this.lastY;
                this.isDrawing = false;
            }
            return;
        }

        if (this.pointers.size === 0 && this.isDrawing) {
            this.isDrawing = false;
            var pixelJobPending = this.pixelJobRunning;
            // For shape tools, the live preview is already committed on the
            // layer via the snapshot-restore approach; just clear overlay
            this.clearOverlay();
            // For Move tool, the buffer has been drawn live; nothing to commit
            this.selectionBuffer = null;
            this.selectionBufferPos = null;
            this.moveDragState = null;
            this.layerSnapshotOnDrawStart = null;
            // Marquee zoom is a view-only gesture. Apply it after the
            // temporary rectangle is released without touching the artwork
            // or the user's existing selection.
            if (this.currentTool === 'marquee-zoom') {
                var zoomRect = this.marqueeZoomRect;
                this.marqueeZoomRect = null;
                this.zoomToMarquee(zoomRect);
                return;
            }
            // For lasso, close the polygon and rasterize to a mask
            if (this.currentTool === 'lasso') {
                this.closeLasso();
            }
            // Marquee color delete uses the dragged rectangle to gather a
            // color set, then removes every matching visible pixel globally.
            if (this.currentTool === 'marquee-color-picker') {
                this.deleteMarqueeColors();
                this.layerSnapshotOnDrawStart = null;
                return;
            }
            // Marquee delete clears only the pixels inside the dragged
            // rectangle on the active layer.
            if (this.currentTool === 'marquee-delete') {
                this.deleteMarqueeSelection();
                this.layerSnapshotOnDrawStart = null;
                return;
            }
            // Crop is a view-only drag until release. Commit the crop as one
            // all-frames/all-layers history operation so animation frames
            // remain aligned.
            if (this.currentTool === 'crop') {
                var cropRect = this.cropRect;
                this.cropRect = null;
                this.clearOverlay();
                this.layerSnapshotOnDrawStart = null;
                if (cropRect) this.cropCanvasToRect(cropRect);
                return;
            }
            // If long-press eyedropper fired, restore previous tool
            if (this.longPressTriggered) {
                this.selectTool(this.previousTool);
                this.longPressTriggered = false;
            }
            // Bucket fill yields across batches. Its completion callback owns
            // the history/composite commit so the pre-fill state is never
            // recorded as if it were the finished edit.
            if (pixelJobPending) {
                this.pendingPixelCommit = true;
                return;
            }
            this.saveState();
            this.updateFrameTimeline();
            this.updateLayersList();
            // Force a final composite (not rAF-coalesced since isDrawing is now false)
            this.compositeAllLayers();
        }
        if (this.pointers.size === 0) this.canvasGestureTarget = null;
    };

    PixelArtStudio.prototype.onWheel = function (e) {
        // ctrlKey (or cmdKey on macOS) + wheel → zoom (also trackpad pinch)
        // plain wheel → pan the canvas area (trackpad two-finger scroll / mouse wheel)
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            if (e.deltaY < 0) this.zoomIn(); else this.zoomOut();
        } else {
            // Let the page scroll naturally — don't preventDefault
            var area = this.getCanvasScrollHost();
            if (area) {
                area.scrollBy(e.deltaX, e.deltaY);
                e.preventDefault();
            }
        }
    };

    PixelArtStudio.prototype.isShapeTool = function (t) {
        return ['line', 'rectangle', 'filled-rectangle', 'circle', 'filled-circle', 'gradient', 'select',
            'crop', 'marquee-color-picker', 'marquee-delete', 'marquee-zoom'].indexOf(t) >= 0;
    };
