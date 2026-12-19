/* Pixely Studio: palette lab viewport. Part 23 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.updatePaletteLabViewport = function () {
        var state = this.paletteLabState;
        var viewport = U.$('#palette-lab-image-viewport');
        var canvas = U.$('#palette-lab-image-canvas');
        if (!state || !viewport || !canvas || !state.sourceWidth || !state.sourceHeight || canvas.hidden) return;
        var viewportState = state.imageViewport;
        var availableWidth = Math.max(1, viewport.clientWidth - 18);
        var availableHeight = Math.max(1, viewport.clientHeight - 18);
        var fitScale = Math.min(
            availableWidth / state.sourceWidth,
            availableHeight / state.sourceHeight
        );
        if (!isFinite(fitScale) || fitScale <= 0) fitScale = 1;
        viewportState.fitScale = fitScale;
        var renderScale = fitScale * viewportState.zoom;
        var renderedWidth = state.sourceWidth * renderScale;
        var renderedHeight = state.sourceHeight * renderScale;
        var maxPanX = Math.max(0, (renderedWidth - viewport.clientWidth) / 2);
        var maxPanY = Math.max(0, (renderedHeight - viewport.clientHeight) / 2);
        viewportState.panX = Math.max(-maxPanX, Math.min(maxPanX, viewportState.panX));
        viewportState.panY = Math.max(-maxPanY, Math.min(maxPanY, viewportState.panY));
        canvas.style.width = renderedWidth + 'px';
        canvas.style.height = renderedHeight + 'px';
        canvas.style.maxWidth = 'none';
        canvas.style.maxHeight = 'none';
        canvas.style.transform =
            'translate(calc(-50% + ' + viewportState.panX + 'px), calc(-50% + ' +
            viewportState.panY + 'px))';
        var zoomLabel = U.$('#palette-lab-zoom-level');
        if (zoomLabel) zoomLabel.value = Math.round(viewportState.zoom * 100) + '%';
    };

    PixelArtStudio.prototype.setPaletteLabZoom = function (zoom) {
        if (!this.paletteLabState) return;
        var viewportState = this.paletteLabState.imageViewport;
        viewportState.zoom = Math.max(0.5, Math.min(8, Number(zoom) || 1));
        this.updatePaletteLabViewport();
    };

    PixelArtStudio.prototype.adjustPaletteLabZoom = function (factor) {
        if (!this.paletteLabState) return;
        this.setPaletteLabZoom(this.paletteLabState.imageViewport.zoom * (Number(factor) || 1));
    };

    PixelArtStudio.prototype.setPaletteLabZoomFromInput = function (value) {
        if (!this.paletteLabState) return;
        var parsed = parseFloat(String(value == null ? '' : value).replace('%', '').trim());
        if (!isFinite(parsed)) {
            this.updatePaletteLabViewport();
            return;
        }
        this.setPaletteLabZoom(parsed / 100);
    };

    PixelArtStudio.prototype.resetPaletteLabViewport = function () {
        if (!this.paletteLabState) return;
        var viewportState = this.paletteLabState.imageViewport;
        viewportState.zoom = 1;
        viewportState.panX = 0;
        viewportState.panY = 0;
        this.updatePaletteLabViewport();
    };

    PixelArtStudio.prototype.getPaletteLabPointerDistance = function (viewportState) {
        var ids = Object.keys(viewportState.pointers);
        if (ids.length < 2) return 0;
        var first = viewportState.pointers[ids[0]];
        var second = viewportState.pointers[ids[1]];
        return Math.sqrt(
            Math.pow(first.x - second.x, 2) +
            Math.pow(first.y - second.y, 2)
        );
    };

    PixelArtStudio.prototype.onPaletteLabPointerDown = function (viewport, event) {
        if (!this.paletteLabState ||
            (event.pointerType === 'mouse' && event.button !== 0)) return;
        var viewportState = this.paletteLabState.imageViewport;
        event.preventDefault();
        viewport.focus();
        viewportState.pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
        try { viewport.setPointerCapture(event.pointerId); } catch (error) { /* optional */ }
        var ids = Object.keys(viewportState.pointers);
        if (ids.length === 1) {
            viewportState.drag = {
                id: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                startPanX: viewportState.panX,
                startPanY: viewportState.panY
            };
            viewport.classList.add('is-panning');
        } else if (ids.length === 2) {
            viewportState.drag = null;
            viewportState.pinchDistance = this.getPaletteLabPointerDistance(viewportState);
            viewportState.pinchZoom = viewportState.zoom;
        }
    };

    PixelArtStudio.prototype.onPaletteLabPointerMove = function (viewport, event) {
        if (!this.paletteLabState) return;
        var viewportState = this.paletteLabState.imageViewport;
        if (!viewportState.pointers[event.pointerId]) return;
        viewportState.pointers[event.pointerId].x = event.clientX;
        viewportState.pointers[event.pointerId].y = event.clientY;
        var ids = Object.keys(viewportState.pointers);
        if (ids.length >= 2 && viewportState.pinchDistance > 0) {
            var distance = this.getPaletteLabPointerDistance(viewportState);
            this.setPaletteLabZoom(viewportState.pinchZoom * distance / viewportState.pinchDistance);
            event.preventDefault();
            return;
        }
        if (!viewportState.drag || viewportState.drag.id !== event.pointerId) return;
        viewportState.panX = viewportState.drag.startPanX + event.clientX - viewportState.drag.startX;
        viewportState.panY = viewportState.drag.startPanY + event.clientY - viewportState.drag.startY;
        this.updatePaletteLabViewport();
        event.preventDefault();
    };

    PixelArtStudio.prototype.onPaletteLabPointerUp = function (viewport, event) {
        if (!this.paletteLabState) return;
        var viewportState = this.paletteLabState.imageViewport;
        delete viewportState.pointers[event.pointerId];
        try { viewport.releasePointerCapture(event.pointerId); } catch (error) { /* optional */ }
        var ids = Object.keys(viewportState.pointers);
        if (ids.length < 2) viewportState.pinchDistance = 0;
        if (ids.length === 1) {
            var remaining = viewportState.pointers[ids[0]];
            viewportState.drag = {
                id: Number(ids[0]),
                startX: remaining.x,
                startY: remaining.y,
                startPanX: viewportState.panX,
                startPanY: viewportState.panY
            };
        } else {
            viewportState.drag = null;
            viewport.classList.remove('is-panning');
        }
    };

    PixelArtStudio.prototype.refreshPaletteLabPreview = function () {
        if (!this.paletteLabState) return;
        this.paletteLabState.transformedColors = this.getPaletteLabColors();
        var state = this.paletteLabState;
        this.renderPaletteLabSwatches('#palette-lab-original-swatches', state.originalColors);
        this.renderPaletteLabSwatches('#palette-lab-transformed-swatches', state.transformedColors);
        var paletteMeta = U.$('#palette-lab-palette-meta');
        if (paletteMeta) paletteMeta.textContent = state.originalColors.length + ' colors';
        var originalLabel = U.$('#palette-lab-original-label');
        var transformedLabel = U.$('#palette-lab-transformed-label');
        if (originalLabel) originalLabel.textContent = 'source';
        if (transformedLabel) transformedLabel.textContent = state.layers.length ? state.layers.length + ' layer' + (state.layers.length === 1 ? '' : 's') : 'unchanged';
        var summary = U.$('#palette-lab-summary');
        if (summary) summary.textContent = state.layers.length + ' layer' + (state.layers.length === 1 ? '' : 's');
        this.renderPaletteLabImage();
    };

    PixelArtStudio.prototype.renderPaletteLab = function () {
        if (!this.paletteLabState) return;
        this.renderPaletteLabLayers();
        this.refreshPaletteLabPreview();
    };

    PixelArtStudio.prototype.applyPaletteLab = function () {
        var state = this.paletteLabState;
        if (!state) return;
        var editable = this.ensureEditablePalette(this.activePaletteKey);
        this.replacePaletteColors(editable.palette, state.transformedColors, true);
        this.activePaletteKey = editable.key;
        this.populatePaletteSelect();
        this.setSelect(U.$('#palette-select'), editable.key);
        this.loadPalette(editable.key);
        this.persistCustomPalettes();
        this.closeModal('palette-lab-modal');
        this.paletteLabState = null;
        this.showToast('Palette Lab changes applied to ' + editable.palette.name, 'success');
    };

    // ============================================================
    //  PALETTE LIGHTNESS / CHROMA SHAPING
    // ============================================================

    PixelArtStudio.prototype.clonePaletteShapeRanges = function (ranges) {
        return {
            lightness: (ranges.lightness || []).map(function (range) {
                return { min: range.min, max: range.max, target: range.target };
            }),
            chroma: (ranges.chroma || []).map(function (range) {
                return { min: range.min, max: range.max, target: range.target };
            })
        };
    };

    PixelArtStudio.prototype.getPaletteShapeRangeLimit = function (kind) {
        return kind === 'chroma' ? 0.4 : 1;
    };

    PixelArtStudio.prototype.renderPaletteShapeRangeGroup = function (kind) {
        var container = U.$('#palette-shape-' + kind + '-ranges');
        if (!container) return;
        var ranges = this.paletteShapeRanges[kind] || [];
        var isChroma = kind === 'chroma';
        var decimals = isChroma ? 3 : 2;
        var max = this.getPaletteShapeRangeLimit(kind);
        var self = this;
        U.clearChildren(container);
        ranges.forEach(function (range, index) {
            var card = document.createElement('div');
            card.className = 'palette-shape-range-card';
            var top = document.createElement('div');
            top.className = 'palette-shape-range-card-top';
            var number = document.createElement('span');
            number.className = 'palette-shape-range-number';
            number.textContent = String(index + 1);
            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'palette-shape-range-remove';
            remove.dataset.paletteShapeRemove = kind;
            remove.dataset.paletteShapeIndex = String(index);
            remove.setAttribute('aria-label', 'Remove ' + kind + ' range ' + (index + 1));
            remove.title = 'Remove range';
            remove.textContent = '×';
            top.appendChild(number);
            top.appendChild(remove);

            var inputs = document.createElement('div');
            inputs.className = 'palette-shape-range-inputs';
            [
                { field: 'min', label: 'From' },
                { field: 'max', label: 'To' },
                { field: 'target', label: 'Set to' }
            ].forEach(function (definition) {
                var field = document.createElement('div');
                field.className = 'palette-shape-range-input';
                var label = document.createElement('label');
                var id = 'palette-shape-' + kind + '-' + definition.field + '-' + index;
                label.setAttribute('for', id);
                label.textContent = definition.label;
                var input = document.createElement('input');
                input.id = id;
                input.type = 'number';
                input.min = '0';
                input.max = String(max);
                input.step = isChroma ? '0.001' : '0.01';
                input.value = Number(range[definition.field]).toFixed(decimals);
                input.inputMode = 'decimal';
                input.dataset.paletteShapeRangeField = definition.field;
                input.dataset.paletteShapeKind = kind;
                input.dataset.paletteShapeIndex = String(index);
                input.setAttribute('aria-label', kind + ' range ' + (index + 1) + ' ' + definition.label);
                field.appendChild(label);
                field.appendChild(input);
                inputs.appendChild(field);
            });

            var track = document.createElement('div');
            track.className = 'palette-shape-range-track' + (isChroma ? ' chroma' : '');
            track.setAttribute('aria-hidden', 'true');
            card.appendChild(top);
            card.appendChild(inputs);
            card.appendChild(track);
            container.appendChild(card);
        });
        // Keep focus and the current modal preview stable after a range edit.
        if (self.paletteShapeSession) self.updatePaletteShapeSummary();
    };

    PixelArtStudio.prototype.renderPaletteShapeRanges = function () {
        this.renderPaletteShapeRangeGroup('lightness');
        this.renderPaletteShapeRangeGroup('chroma');
    };

    PixelArtStudio.prototype.getPaletteShapeMetrics = function (color) {
        var rgb = U.hexToRgb(color);
        var lab = U.rgbToOklab(rgb[0], rgb[1], rgb[2]);
        return {
            L: lab[0],
            a: lab[1],
            b: lab[2],
            C: Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2])
        };
    };

    PixelArtStudio.prototype.getPaletteShapeMatch = function (ranges, value) {
        for (var i = 0; i < ranges.length; i++) {
            var range = ranges[i];
            if (value >= range.min && value <= range.max) return range;
        }
        return null;
    };

    PixelArtStudio.prototype.shapePaletteColor = function (color) {
        if (!/^#[0-9a-f]{6}$/i.test(String(color || ''))) {
            return String(color || '').toLowerCase();
        }
        var source = this.getPaletteShapeMetrics(color);
        var lightnessRange = this.getPaletteShapeMatch(this.paletteShapeRanges.lightness, source.L);
        var chromaRange = this.getPaletteShapeMatch(this.paletteShapeRanges.chroma, source.C);
        if (!lightnessRange && !chromaRange) return String(color).toLowerCase();

        var lightness = lightnessRange ? lightnessRange.target : source.L;
        var chroma = chromaRange ? chromaRange.target : source.C;
        var hue = source.C < 0.000001 ? 0 : Math.atan2(source.b, source.a);
        var rgb = U.oklabToRgb(
            lightness,
            Math.cos(hue) * chroma,
            Math.sin(hue) * chroma,
            true
        );
        return U.rgbToHex(rgb[0], rgb[1], rgb[2]);
    };

    PixelArtStudio.prototype.getPaletteShapeResult = function (palette) {
        var self = this;
        var colors = palette && Array.isArray(palette.colors) ? palette.colors : [];
        var transformed = colors.map(function (color) {
            return self.shapePaletteColor(color);
        });
        var changed = transformed.reduce(function (count, color, index) {
            return count + (String(colors[index]).toLowerCase() !== color ? 1 : 0);
        }, 0);
        var beforeCounts = {};
        var afterCounts = {};
        var afterOrder = [];
        colors.forEach(function (color) {
            var normalized = String(color || '').toLowerCase();
            beforeCounts[normalized] = (beforeCounts[normalized] || 0) + 1;
        });
        transformed.forEach(function (color) {
            var normalized = String(color || '').toLowerCase();
            afterCounts[normalized] = (afterCounts[normalized] || 0) + 1;
            if (afterCounts[normalized] === 1) afterOrder.push(normalized);
        });
        var duplicateGroups = [];
        afterOrder.forEach(function (color) {
            var afterCount = afterCounts[color];
            var beforeCount = beforeCounts[color] || 0;
            if (afterCount > 1 && afterCount > beforeCount) {
                duplicateGroups.push({
                    color: color,
                    count: afterCount,
                    added: afterCount - beforeCount
                });
            }
        });
        return {
            colors: transformed,
            changed: changed,
            total: colors.length,
            duplicateGroups: duplicateGroups,
            duplicateSignature: duplicateGroups.map(function (group) {
                return group.color + ':' + group.count + ':' + group.added;
            }).join('|')
        };
    };
