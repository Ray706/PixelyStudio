/* Pixely Studio: palette gallery. Part 21 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.updatePaletteGalleryViewport = function (slot) {
        var source = this.paletteGallerySource && this.paletteGallerySource.canvas;
        var viewport = U.$('#palette-gallery-viewport-' + slot);
        var canvas = U.$('#palette-gallery-canvas-' + slot);
        if (!source || !viewport || !canvas || !source.width || !source.height) return;
        var state = this.getPaletteGalleryViewportState(slot);
        var availableWidth = Math.max(1, viewport.clientWidth - 16);
        var availableHeight = Math.max(1, viewport.clientHeight - 16);
        var fitScale = Math.min(
            availableWidth / source.width,
            availableHeight / source.height
        );
        if (!isFinite(fitScale) || fitScale <= 0) fitScale = 1;
        state.fitScale = fitScale;
        var renderScale = fitScale * state.zoom;
        var renderedWidth = source.width * renderScale;
        var renderedHeight = source.height * renderScale;
        var maxPanX = Math.max(0, (renderedWidth - viewport.clientWidth) / 2);
        var maxPanY = Math.max(0, (renderedHeight - viewport.clientHeight) / 2);
        state.panX = Math.max(-maxPanX, Math.min(maxPanX, state.panX));
        state.panY = Math.max(-maxPanY, Math.min(maxPanY, state.panY));
        canvas.style.width = renderedWidth + 'px';
        canvas.style.height = renderedHeight + 'px';
        canvas.style.transform =
            'translate(calc(-50% + ' + state.panX + 'px), calc(-50% + ' +
            state.panY + 'px))';
        var zoomLabel = U.$('#palette-gallery-zoom-level-' + slot);
        if (zoomLabel) zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
    };

    PixelArtStudio.prototype.setPaletteGalleryZoom = function (slot, zoom) {
        var state = this.getPaletteGalleryViewportState(slot);
        state.zoom = Math.max(0.5, Math.min(8, Number(zoom) || 1));
        this.updatePaletteGalleryViewport(slot);
    };

    PixelArtStudio.prototype.adjustPaletteGalleryZoom = function (slot, factor) {
        var state = this.getPaletteGalleryViewportState(slot);
        this.setPaletteGalleryZoom(slot, state.zoom * (Number(factor) || 1));
    };

    PixelArtStudio.prototype.resetPaletteGalleryViewport = function (slot) {
        var state = this.getPaletteGalleryViewportState(slot);
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        this.updatePaletteGalleryViewport(slot);
    };

    PixelArtStudio.prototype.getPaletteGalleryPointerDistance = function (state) {
        var ids = Object.keys(state.pointers);
        if (ids.length < 2) return 0;
        var first = state.pointers[ids[0]];
        var second = state.pointers[ids[1]];
        return Math.sqrt(
            Math.pow(first.x - second.x, 2) +
            Math.pow(first.y - second.y, 2)
        );
    };

    PixelArtStudio.prototype.onPaletteGalleryPointerDown = function (viewport, event) {
        var slot = parseInt(viewport.dataset.gallerySlot, 10);
        if (!isFinite(slot) ||
            (event.pointerType === 'mouse' && event.button !== 0)) return;
        var state = this.getPaletteGalleryViewportState(slot);
        event.preventDefault();
        viewport.focus();
        state.pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
        try { viewport.setPointerCapture(event.pointerId); } catch (error) { /* optional */ }
        var ids = Object.keys(state.pointers);
        if (ids.length === 1) {
            state.drag = {
                id: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                startPanX: state.panX,
                startPanY: state.panY
            };
            viewport.classList.add('is-panning');
        } else if (ids.length === 2) {
            state.drag = null;
            state.pinchDistance = this.getPaletteGalleryPointerDistance(state);
            state.pinchZoom = state.zoom;
        }
    };

    PixelArtStudio.prototype.onPaletteGalleryPointerMove = function (viewport, event) {
        var slot = parseInt(viewport.dataset.gallerySlot, 10);
        if (!isFinite(slot)) return;
        var state = this.getPaletteGalleryViewportState(slot);
        if (!state.pointers[event.pointerId]) return;
        state.pointers[event.pointerId].x = event.clientX;
        state.pointers[event.pointerId].y = event.clientY;
        var ids = Object.keys(state.pointers);
        if (ids.length >= 2 && state.pinchDistance > 0) {
            var distance = this.getPaletteGalleryPointerDistance(state);
            this.setPaletteGalleryZoom(slot, state.pinchZoom * distance / state.pinchDistance);
            event.preventDefault();
            return;
        }
        if (!state.drag || state.drag.id !== event.pointerId) return;
        state.panX = state.drag.startPanX + event.clientX - state.drag.startX;
        state.panY = state.drag.startPanY + event.clientY - state.drag.startY;
        this.updatePaletteGalleryViewport(slot);
        event.preventDefault();
    };

    PixelArtStudio.prototype.onPaletteGalleryPointerUp = function (viewport, event) {
        var slot = parseInt(viewport.dataset.gallerySlot, 10);
        if (!isFinite(slot)) return;
        var state = this.getPaletteGalleryViewportState(slot);
        delete state.pointers[event.pointerId];
        try { viewport.releasePointerCapture(event.pointerId); } catch (error) { /* optional */ }
        var ids = Object.keys(state.pointers);
        if (ids.length < 2) state.pinchDistance = 0;
        if (ids.length === 1) {
            var remaining = state.pointers[ids[0]];
            state.drag = {
                id: Number(ids[0]),
                startX: remaining.x,
                startY: remaining.y,
                startPanX: state.panX,
                startPanY: state.panY
            };
        } else {
            state.drag = null;
            viewport.classList.remove('is-panning');
        }
    };

    PixelArtStudio.prototype.renderPaletteGalleryCard = function (slot) {
        var source = this.paletteGallerySource && this.paletteGallerySource.canvas;
        var select = U.$('#palette-gallery-select-' + slot);
        var preview = U.$('#palette-gallery-canvas-' + slot);
        var swatches = U.$('#palette-gallery-swatches-' + slot);
        var count = U.$('#palette-gallery-count-' + slot);
        var selectButton = U.$('.palette-gallery-card-select[data-gallery-slot="' + slot + '"]');
        if (!source || !select || !preview || !swatches) return;

        var key = select.disabled ? '' : (select.value || this.paletteGallerySelections[slot]);
        var palette = this.getPaletteForKey(key);
        var rgbPalette = this.getPaletteGalleryRgb(key);
        if (!palette || !rgbPalette.length) {
            if (count) count.textContent = 'No match';
            if (selectButton) selectButton.disabled = true;
            U.clearChildren(swatches);
            var emptyContext = preview.getContext('2d');
            emptyContext.clearRect(0, 0, preview.width, preview.height);
            return;
        }
        this.paletteGallerySelections[slot] = key;
        if (selectButton) selectButton.disabled = false;
        if (count) count.textContent = rgbPalette.length + (rgbPalette.length === 1 ? ' color' : ' colors');
        var tab = U.$('#palette-gallery-tab-' + slot);
        if (tab) tab.textContent = 'Preview ' + (slot + 1) + ' · ' + palette.name;

        var sourceCtx = source.getContext('2d');
        var sourceData = sourceCtx.getImageData(0, 0, source.width, source.height);
        var output = preview.getContext('2d');
        preview.width = source.width;
        preview.height = source.height;
        output.imageSmoothingEnabled = false;
        var previewData = output.createImageData(source.width, source.height);
        previewData.data.set(sourceData.data);
        // Apply only to the copied ImageData. The selected frame/layer canvas
        // remains untouched until the user uses the normal Apply Palette flow.
        this.mapPaletteGalleryPixels(previewData.data, rgbPalette);
        output.putImageData(previewData, 0, 0);
        this.updatePaletteGalleryViewport(slot);
        preview.title = palette.name + ' preview';

        U.clearChildren(swatches);
        palette.colors.forEach(function (color) {
            var swatch = document.createElement('span');
            swatch.className = 'palette-gallery-swatch';
            swatch.style.backgroundColor = color;
            swatch.title = color;
            swatch.setAttribute('role', 'listitem');
            swatch.setAttribute('aria-label', 'Color ' + color);
            swatches.appendChild(swatch);
        });
    };

    PixelArtStudio.prototype.selectPaletteFromGallery = function (slot) {
        var select = U.$('#palette-gallery-select-' + slot);
        if (!select || select.disabled) return;
        var key = select.value || this.paletteGallerySelections[slot];
        var palette = this.getPaletteForKey(key);
        if (!palette) return;
        this.loadPalette(key);
        this.populatePaletteSelect();
        this.setSelect(U.$('#palette-select'), key);
        this.closeModal('palette-gallery-modal');
        this.paletteGallerySource = null;
        this.showToast('Loaded ' + palette.name + ' into the palette panel', 'success');
    };

    PixelArtStudio.prototype.setPaletteGalleryView = function (view) {
        view = view === 'tabbed' ? 'tabbed' : 'quadrant';
        this.paletteGalleryView = view;
        var content = U.$('#palette-gallery-modal .palette-gallery-content');
        var grid = U.$('#palette-gallery-grid');
        if (content) content.classList.toggle('is-tabbed', view === 'tabbed');
        if (grid) grid.dataset.galleryView = view;
        U.$$('.palette-gallery-view-button').forEach(function (button) {
            var active = button.dataset.galleryView === view;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        this.setPaletteGalleryTab(this.paletteGalleryTab);
        for (var slot = 0; slot < 4; slot++) {
            this.updatePaletteGalleryViewport(slot);
        }
    };

    PixelArtStudio.prototype.setPaletteGalleryTab = function (slot) {
        slot = isFinite(slot) ? Math.max(0, Math.min(3, slot)) : 0;
        this.paletteGalleryTab = slot;
        U.$$('.palette-gallery-tab').forEach(function (tab) {
            var active = parseInt(tab.dataset.galleryTab, 10) === slot;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        U.$$('.palette-gallery-card').forEach(function (card) {
            var active = parseInt(card.dataset.gallerySlot, 10) === slot;
            card.classList.toggle('is-active', active);
            card.setAttribute('aria-hidden',
                this.paletteGalleryView === 'tabbed' && !active ? 'true' : 'false');
        }, this);
        this.updatePaletteGalleryViewport(slot);
    };

    // ============================================================
    //  PALETTE LAB
    // ============================================================

    PixelArtStudio.prototype.getPaletteLabComponentDefinition = function (space, component) {
        var definitions = {
            oklab: {
                l: { label: 'Lightness', note: 'dark to bright', min: 0, max: 1, step: 0.01, value: 0.7, format: function (v) { return Number(v).toFixed(2); } },
                c: { label: 'Chroma', note: 'muted to vivid', min: 0, max: 0.4, step: 0.005, value: 0.15, format: function (v) { return Number(v).toFixed(3); } },
                h: { label: 'Hue', note: 'color wheel degrees', min: 0, max: 360, step: 1, value: 180, format: function (v) { return Math.round(v) + '°'; } },
                a: { label: 'A axis', note: 'green to red', min: -0.4, max: 0.4, step: 0.01, value: 0, format: function (v) { return Number(v).toFixed(2); } },
                b: { label: 'B axis', note: 'blue to yellow', min: -0.4, max: 0.4, step: 0.01, value: 0, format: function (v) { return Number(v).toFixed(2); } }
            },
            hsl: {
                h: { label: 'Hue', note: 'color wheel degrees', min: 0, max: 360, step: 1, value: 180, format: function (v) { return Math.round(v) + '°'; } },
                s: { label: 'Saturation', note: 'gray to vivid', min: 0, max: 100, step: 1, value: 70, format: function (v) { return Math.round(v) + '%'; } },
                l: { label: 'Lightness', note: 'dark to bright', min: 0, max: 100, step: 1, value: 60, format: function (v) { return Math.round(v) + '%'; } }
            },
            hsv: {
                h: { label: 'Hue', note: 'color wheel degrees', min: 0, max: 360, step: 1, value: 180, format: function (v) { return Math.round(v) + '°'; } },
                s: { label: 'Saturation', note: 'gray to vivid', min: 0, max: 100, step: 1, value: 80, format: function (v) { return Math.round(v) + '%'; } },
                v: { label: 'Value', note: 'dark to bright', min: 0, max: 100, step: 1, value: 80, format: function (v) { return Math.round(v) + '%'; } }
            }
        };
        var group = definitions[space] || definitions.oklab;
        return group[component] || group[Object.keys(group)[0]];
    };

    PixelArtStudio.prototype.getPaletteLabComponentKeys = function (space) {
        return space === 'oklab' ? ['l', 'c', 'h', 'a', 'b'] : ['h', 's', space === 'hsl' ? 'l' : 'v'];
    };

    PixelArtStudio.prototype.getPaletteLabComponentLabel = function (space, component) {
        return this.getPaletteLabComponentDefinition(space, component).label;
    };

    PixelArtStudio.prototype.getPaletteLabBlendModes = function () {
        return [
            { value: 'normal', label: 'Normal' },
            { value: 'darken', label: 'Darken' },
            { value: 'multiply', label: 'Multiply' },
            { value: 'color-burn', label: 'Color Burn' },
            { value: 'linear-burn', label: 'Linear Burn' },
            { value: 'lighten', label: 'Lighten' },
            { value: 'screen', label: 'Screen' },
            { value: 'color-dodge', label: 'Color Dodge' },
            { value: 'linear-dodge', label: 'Add / Linear Dodge' },
            { value: 'overlay', label: 'Overlay' },
            { value: 'soft-light', label: 'Soft Light' },
            { value: 'hard-light', label: 'Hard Light' },
            { value: 'vivid-light', label: 'Vivid Light' },
            { value: 'linear-light', label: 'Linear Light' },
            { value: 'pin-light', label: 'Pin Light' },
            { value: 'difference', label: 'Difference' },
            { value: 'exclusion', label: 'Exclusion' },
            { value: 'hue', label: 'Hue' },
            { value: 'saturation', label: 'Saturation' },
            { value: 'color', label: 'Color' },
            { value: 'luminosity', label: 'Luminosity' }
        ];
    };

    PixelArtStudio.prototype.createPaletteLabLayer = function (type) {
        if (type === 'adjust') {
            return {
                type: 'adjust',
                name: 'OKLAB Lightness',
                visible: true,
                space: 'oklab',
                component: 'l',
                value: 0.7,
                alpha: 100
            };
        }
        return {
            type: 'blend',
            name: 'Color Overlay',
            visible: true,
            color: '#d6a2ff',
            mode: 'overlay',
            strength: 35
        };
    };

    PixelArtStudio.prototype.openPaletteLab = function () {
        var palette = this.getPaletteForKey(this.activePaletteKey);
        if (!palette || !Array.isArray(palette.colors) || !palette.colors.length) {
            this.showToast('No palette is selected', 'warning');
            return;
        }
        var sourceCanvas = this.frames[this.currentFrame] &&
            this.frames[this.currentFrame].canvases[this.currentLayer];
        var sourceImageData = null;
        if (sourceCanvas) {
            var sourceCtx = sourceCanvas.getContext('2d');
            sourceImageData = sourceCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
        }
        var frameName = this.getFrameName ? this.getFrameName(this.currentFrame) :
            'Frame ' + (this.currentFrame + 1);
        var layer = this.layers[this.currentLayer];
        this.paletteLabState = {
            previewTab: 'lab',
            layers: [],
            originalColors: this.getActivePaletteHexColors(),
            transformedColors: [],
            sourceImageData: sourceImageData,
            sourceWidth: sourceCanvas ? sourceCanvas.width : 0,
            sourceHeight: sourceCanvas ? sourceCanvas.height : 0,
            imageViewport: {
                zoom: 1,
                panX: 0,
                panY: 0,
                fitScale: 1,
                pointers: {},
                drag: null,
                pinchDistance: 0,
                pinchZoom: 1
            }
        };
        var help = U.$('#palette-lab-help');
        if (help) {
            help.textContent = 'Previewing ' + frameName + ' · ' +
                (layer && layer.name ? layer.name : 'selected layer') +
                '. Add layers to reshape every palette color.';
        }
        this.openModal('palette-lab-modal');
        this.renderPaletteLab();
    };

    PixelArtStudio.prototype.setPaletteLabPreview = function (previewTab) {
        if (!this.paletteLabState) return;
        this.paletteLabState.previewTab = previewTab === 'original' ? 'original' : 'lab';
        U.$$('.palette-lab-tab').forEach(function (tab) {
            var active = tab.dataset.paletteLabPreview === this.paletteLabState.previewTab;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', active ? 'true' : 'false');
        }, this);
        this.renderPaletteLabImage();
    };
