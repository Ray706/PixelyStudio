/* Pixely Studio: canvas setup. Part 3 of 58; load order matters. */
'use strict';

    // ============================================================
    //  CANVAS SETUP
    // ============================================================

    PixelArtStudio.prototype.createLayerCanvas = function () {
        var c = document.createElement('canvas');
        c.width = this.width;
        c.height = this.height;
        var ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        return c;
    };

    // Layer metadata is shared so layer identities remain stable, while a
    // frame may omit a layer by storing a null slot. Older/imported projects
    // can contain shorter arrays; pad those gaps with nulls rather than
    // allocating blank canvases into every frame. This keeps a layer added to
    // one frame from appearing in every other frame.
    PixelArtStudio.prototype.ensureFrameLayerConsistency = function () {
        var self = this;
        if (!Array.isArray(this.layers) || !this.layers.length) {
            this.layers = [{
                name: 'Layer 1',
                visible: true,
                opacity: 100,
                color: DEFAULT_LAYER_COLOR
            }];
        }
        if (!Array.isArray(this.frames) || !this.frames.length) {
            this.frames = [{ id: this.createFrameId(), canvases: [this.createLayerCanvas()] }];
        }
        this.frames = this.frames.map(function (frame) {
            return frame && typeof frame === 'object' ? frame : { canvases: [] };
        });
        this.normalizeFrameViewState();

        var requiredLayers = this.layers.length;
        this.frames.forEach(function (frame) {
            if (!frame || !Array.isArray(frame.canvases)) return;
            requiredLayers = Math.max(requiredLayers, frame.canvases.length);
        });
        while (this.layers.length < requiredLayers) {
            this.layers.push({
                name: 'Layer ' + (this.layers.length + 1),
                visible: true,
                opacity: 100,
                color: DEFAULT_LAYER_COLOR
            });
        }

        this.frames.forEach(function (frame) {
            if (!frame) return;
            if (!Array.isArray(frame.canvases)) frame.canvases = [];
            while (frame.canvases.length < self.layers.length) {
                frame.canvases.push(null);
            }
        });
        this.currentFrame = Math.max(0, Math.min(
            Number.isInteger(this.currentFrame) ? this.currentFrame : 0,
            this.frames.length - 1
        ));
        var activeFrame = this.frames[this.currentFrame];
        var requestedLayer = Number.isInteger(this.currentLayer) ? this.currentLayer : 0;
        var activeLayer = activeFrame && activeFrame.canvases[requestedLayer] ? requestedLayer : -1;
        if (activeLayer < 0 && activeFrame) {
            for (var layerIndex = 0; layerIndex < this.layers.length; layerIndex++) {
                if (activeFrame.canvases[layerIndex]) {
                    activeLayer = layerIndex;
                    break;
                }
            }
        }
        if (activeLayer < 0) {
            activeLayer = Math.max(0, Math.min(requestedLayer, this.layers.length - 1));
            if (activeFrame && this.layers.length) {
                activeFrame.canvases[activeLayer] = this.createLayerCanvas();
            }
        }
        this.currentLayer = activeLayer;
    };

    // Centralized canvas dimension change (fixes setupCanvas/updateCanvasSize desync)
    PixelArtStudio.prototype.resizeCanvas = function (w, h) {
        this.width = w;
        this.height = h;
        this.zoom = U.clamp(Math.round(Number(this.zoom) || ACTUAL_SIZE_ZOOM), MIN_ZOOM, this.getMaxZoom());
        this.compositeCanvas.width = w;
        this.compositeCanvas.height = h;
        this.ctx = this.compositeCanvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;
        this._checkerPattern = null;
        this.updateVisibleSection(true);
        var dim = U.$('#canvas-dimensions');
        if (dim) dim.textContent = w + '×' + h;
        this.drawChecker();
        this.setGridCanvasSize();
        this.drawGrid();
        this.normalizeGuidePositions();
        this.drawRulers();
        this.renderGuides();
        if (this.referenceImage && this.referenceSplitCtx) this.renderReferenceSplit();
    };

    PixelArtStudio.prototype.getCanvasInset = function () {
        return this.canvasWrapper && this.canvasWrapper.classList.contains('rulers-hidden') ? 0 : 18;
    };

    // ============================================================
    //  VIEWPORT SECTION RENDERING
    // ============================================================

    // Scale only the visible section for overlays; their backing buffers never
    // grow with the full document's zoomed dimensions.
    PixelArtStudio.prototype.resizeOverlayCanvas = function () {
        var section = this.viewSection || { x: 0, y: 0, w: this.width, h: this.height };
        var scale = Math.max(1, Math.min(this.zoom, Math.floor(Math.sqrt(
            OVERLAY_MAX_PX / Math.max(1, section.w * section.h)
        ))));
        var displayWidth = Math.max(1, Math.round(section.w * scale));
        var displayHeight = Math.max(1, Math.round(section.h * scale));
        if (this.overlayCanvas.width !== displayWidth) this.overlayCanvas.width = displayWidth;
        if (this.overlayCanvas.height !== displayHeight) this.overlayCanvas.height = displayHeight;
        this.overlayCanvas.style.width = (section.w * this.zoom) + 'px';
        this.overlayCanvas.style.height = (section.h * this.zoom) + 'px';
        var inset = this.getCanvasInset();
        this.overlayCanvas.style.left = (inset + section.x * this.zoom) + 'px';
        this.overlayCanvas.style.top = (inset + section.y * this.zoom) + 'px';
        this.overlayScale = scale;
        this.setOverlayTransform(this.overlayCtx);
        this.overlayCtx.imageSmoothingEnabled = false;
    };

    // The editor keeps document-sized pixel buffers, but only rasterizes a
    // scroll-sized section into the visible canvas stack. Drawing tools write
    // directly to native layer buffers, so swapping sections never loses edits.
    PixelArtStudio.prototype.getCanvasScrollHost = function () {
        if (this.editorMode === 'spritesheet') return U.$('#sheet-editor-surface');
        if (this.editorMode === 'grid3x3') return U.$('#grid-board-viewport');
        var layout = U.$('#split-reference-layout');
        if (layout && layout.classList.contains('split-active')) {
            return U.$('#split-artwork-pane') || U.$('#canvas-area');
        }
        return U.$('#canvas-area');
    };

    PixelArtStudio.prototype.setupViewportSectionEvents = function () {
        var self = this;
        [U.$('#canvas-area'), U.$('#split-artwork-pane')].forEach(function (host) {
            if (!host) return;
            host.addEventListener('scroll', function () {
                if (host !== self.getCanvasScrollHost()) return;
                // Layer canvases are the document, not a disposable zoom buffer.
                // Refresh the outgoing view before scheduling its replacement.
                self.drawVisibleSection();
                self.scheduleViewportSectionUpdate();
            }, { passive: true });
        });
    };

    PixelArtStudio.prototype.scheduleViewportSectionUpdate = function () {
        if (this.viewportSectionPending) return;
        this.viewportSectionPending = true;
        var self = this;
        requestAnimationFrame(function () {
            self.viewportSectionPending = false;
            self.updateVisibleSection(false);
        });
    };

    PixelArtStudio.prototype.updateVisibleSection = function (force) {
        var host = this.getCanvasScrollHost();
        if (!host || !this.canvasWrapper) return false;
        var inset = this.getCanvasInset();
        this.canvasWrapper.style.width = (this.width * this.zoom + inset * 2 + 4) + 'px';
        this.canvasWrapper.style.height = (this.height * this.zoom + inset * 2 + 4) + 'px';
        var hostRect = host.getBoundingClientRect();
        var wrapperRect = this.canvasWrapper.getBoundingClientRect();
        var viewportLeft = hostRect.left + host.clientLeft;
        var viewportTop = hostRect.top + host.clientTop;
        var artworkLeft = wrapperRect.left + inset + 2;
        var artworkTop = wrapperRect.top + inset + 2;
        var nextX = U.clamp(Math.floor((viewportLeft - artworkLeft) / this.zoom), 0, this.width - 1);
        var nextY = U.clamp(Math.floor((viewportTop - artworkTop) / this.zoom), 0, this.height - 1);
        var sectionWidth = Math.max(1, Math.ceil((viewportLeft + host.clientWidth - artworkLeft) / this.zoom) - nextX + 2);
        var sectionHeight = Math.max(1, Math.ceil((viewportTop + host.clientHeight - artworkTop) / this.zoom) - nextY + 2);
        sectionWidth = Math.min(this.width - nextX, sectionWidth);
        sectionHeight = Math.min(this.height - nextY, sectionHeight);

        var previous = this.viewSection;
        var changed = force || !previous || previous.x !== nextX || previous.y !== nextY ||
            previous.w !== sectionWidth || previous.h !== sectionHeight ||
            this.sectionZoom !== this.zoom || this.sectionDocumentWidth !== this.width ||
            this.sectionDocumentHeight !== this.height || this.sectionScrollHost !== host;
        if (!changed) return false;

        var section = this.viewSection = {
            x: nextX,
            y: nextY,
            w: sectionWidth,
            h: sectionHeight
        };
        this.sectionZoom = this.zoom;
        this.sectionDocumentWidth = this.width;
        this.sectionDocumentHeight = this.height;
        this.sectionScrollHost = host;

        [this.canvas, this.previewCanvas, this.referenceCanvas, this.checkerCanvas].forEach(function (canvas) {
            if (canvas.width !== section.w) canvas.width = section.w;
            if (canvas.height !== section.h) canvas.height = section.h;
            canvas.style.width = (section.w * this.zoom) + 'px';
            canvas.style.height = (section.h * this.zoom) + 'px';
            canvas.style.left = (inset + section.x * this.zoom) + 'px';
            canvas.style.top = (inset + section.y * this.zoom) + 'px';
            canvas.getContext('2d').imageSmoothingEnabled = false;
        }, this);
        this.viewCtx = this.canvas.getContext('2d');
        this.resizeOverlayCanvas();
        this.setGridCanvasSize();
        this.drawGrid();
        this.drawChecker();
        this.drawVisibleSection();
        this.renderReferenceOverlay();
        this.updateOnionSkin();
        this.redrawVisibleOverlay();
        return true;
    };

    PixelArtStudio.prototype.drawVisibleSection = function () {
        if (!this.viewCtx || !this.viewSection) return;
        var section = this.viewSection;
        var ctx = this.viewCtx;
        ctx.clearRect(0, 0, section.w, section.h);
        var frame = this.frames && this.frames[this.currentFrame];
        if (frame) {
            for (var i = 0; i < this.layers.length; i++) {
                var layer = this.layers[i];
                var source = frame.canvases[i];
                if (!layer.visible || !source) continue;
                ctx.globalAlpha = layer.opacity / 100;
                ctx.drawImage(source, section.x, section.y, section.w, section.h,
                    0, 0, section.w, section.h);
            }
        } else if (this.compositeCanvas.width) {
            ctx.drawImage(this.compositeCanvas, section.x, section.y, section.w, section.h,
                0, 0, section.w, section.h);
        }
        ctx.globalAlpha = 1;
    };

    PixelArtStudio.prototype.setOverlayTransform = function (ctx) {
        var scale = this.overlayScale || 1;
        var section = this.viewSection || { x: 0, y: 0 };
        ctx.setTransform(scale, 0, 0, scale, -section.x * scale, -section.y * scale);
    };

    PixelArtStudio.prototype.redrawVisibleOverlay = function () {
        if (this.cropRect) this.drawCropOverlay();
        else if (this.marqueeZoomRect) this.drawMarqueeZoomOverlay();
        else if (this.selection) this.drawSelectionOverlay();
        else this.clearOverlay();
    };

    PixelArtStudio.prototype.updateCanvasSize = function () {
        this.updateViewportSize();
        this.setGridCanvasSize();
        this.drawGrid();
        this.drawChecker();
    };

    PixelArtStudio.prototype.normalizeGuidePositions = function () {
        if (!Array.isArray(this.guides)) this.guides = [];
        var self = this;
        var ids = {};
        var highestId = 0;
        this.guides = this.guides.map(function (guide) {
            if (!guide || (guide.orientation !== 'vertical' && guide.orientation !== 'horizontal')) return null;
            var dimension = guide.orientation === 'vertical' ? self.width : self.height;
            if (dimension < 2) return null;
            var id = parseInt(guide.id, 10);
            if (!isFinite(id) || id < 1 || ids[id]) id = highestId + 1;
            ids[id] = true;
            highestId = Math.max(highestId, id);
            return {
                id: id,
                orientation: guide.orientation,
                position: U.clamp(Math.round(Number(guide.position) || 1), 1, dimension - 1)
            };
        }).filter(function (guide) { return !!guide; });
        this.nextGuideId = Math.max(this.nextGuideId || 1, highestId + 1);
    };
