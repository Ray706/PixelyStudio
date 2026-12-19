/* Pixely Studio: replace color. Part 26 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.openReplaceColorModal = function () {
        var scope = (U.$('#replace-color-scope') || {}).value || 'layer';
        this.replacePreviewViewportStates = {};
        this.refreshReplaceColorSession(scope);
        this.openModal('replace-color-modal');
        this.renderReplaceColorPreviews();
    };

    PixelArtStudio.prototype.refreshReplaceColorSession = function (scope) {
        scope = scope === 'frame' || scope === 'project' ? scope : 'layer';
        var scopeSelect = U.$('#replace-color-scope');
        if (scopeSelect) scopeSelect.value = scope;
        var targets = this.getPaletteApplyTargets(scope);
        var colorInfo = this.getPaletteApplyColorInfo(targets);
        var paletteColors = this.getReplaceColorPaletteColors();
        var source = colorInfo.colors.length ? colorInfo.colors[0].toLowerCase() : null;
        var destination = paletteColors.filter(function (color) {
            return color !== TRANSPARENT && color !== source;
        })[0] || paletteColors.find(function (color) {
            return color !== source;
        }) || paletteColors[0] || null;
        this.replaceColorSession = {
            scope: scope,
            targets: targets,
            sourceColors: colorInfo.colors.map(function (color) { return color.toLowerCase(); }),
            colorCount: colorInfo.count,
            paletteColors: paletteColors,
            sourceColor: source,
            destinationColor: destination,
            previewCanvases: {}
        };
        this.renderReplaceColorSession();
    };

    PixelArtStudio.prototype.renderReplaceColorSession = function () {
        var session = this.replaceColorSession;
        if (!session) return;
        var self = this;
        var sourceContainer = U.$('#replace-source-swatches');
        var sourceInputRow = U.$('#replace-source-input-row');
        var sourceInput = U.$('#replace-source-input');
        var destinationContainer = U.$('#replace-destination-swatches');
        var sourceEmpty = U.$('#replace-source-empty');
        var destinationEmpty = U.$('#replace-destination-empty');
        var status = U.$('#replace-color-status');
        var count = U.$('#replace-color-count');
        var sourceLabel = U.$('#replace-source-selection');
        var destinationLabel = U.$('#replace-destination-selection');
        var confirm = U.$('#replace-color-confirm');
        var help = U.$('#replace-color-help');

        if (sourceContainer) U.clearChildren(sourceContainer);
        if (destinationContainer) U.clearChildren(destinationContainer);
        if (sourceEmpty) {
            sourceEmpty.hidden = true;
            sourceEmpty.textContent = '';
        }
        if (sourceInputRow) sourceInputRow.hidden = session.colorCount <= 256;
        if (sourceInput && session.sourceColor && /^#[0-9a-f]{6}$/.test(session.sourceColor)) {
            sourceInput.value = session.sourceColor;
        }
        if (destinationEmpty) {
            destinationEmpty.hidden = true;
            destinationEmpty.textContent = '';
        }

        var scopeLabels = {
            layer: 'the current layer',
            frame: 'all layers in the current frame',
            project: 'every layer in every frame'
        };
        if (help) {
            help.textContent = 'Choose a source color, then choose its replacement from the current palette. This preview covers ' +
                (scopeLabels[session.scope] || scopeLabels.layer) +
                (session.scope === 'project' ? '; the thumbnails show the current frame.' : '.');
        }
        if (count) {
            count.textContent = session.colorCount > 256
                ? '257+ colors'
                : session.colorCount + (session.colorCount === 1 ? ' color' : ' colors');
        }

        if (session.colorCount > 256) {
            if (sourceEmpty) {
                sourceEmpty.hidden = false;
                sourceEmpty.textContent = 'This scope contains more than 256 colors, so source swatches are hidden. Pick an exact source color above.';
            }
        } else if (!session.sourceColors.length) {
            if (sourceEmpty) {
                sourceEmpty.hidden = false;
                sourceEmpty.textContent = 'No opaque colors were found in this scope.';
            }
        } else if (sourceContainer) {
            session.sourceColors.forEach(function (color) {
                sourceContainer.appendChild(self.makeReplaceColorSwatch(
                    color,
                    color === session.sourceColor,
                    'Source color ' + color,
                    function () {
                        session.sourceColor = color;
                        self.renderReplaceColorSession();
                    }
                ));
            });
        }

        if (!session.paletteColors.length) {
            if (destinationEmpty) {
                destinationEmpty.hidden = false;
                destinationEmpty.textContent = 'The current palette has no destination colors.';
            }
        } else if (destinationContainer) {
            session.paletteColors.forEach(function (color) {
                var label = color === TRANSPARENT ? 'Transparent' : color;
                destinationContainer.appendChild(self.makeReplaceColorSwatch(
                    color,
                    color === session.destinationColor,
                    'Destination color ' + label,
                    function () {
                        session.destinationColor = color;
                        self.renderReplaceColorSession();
                    }
                ));
            });
        }

        if (sourceLabel) sourceLabel.textContent = session.sourceColor || 'Choose a color';
        if (destinationLabel) {
            destinationLabel.textContent = session.destinationColor === TRANSPARENT
                ? 'Transparent'
                : (session.destinationColor || 'Choose a color');
        }
        var valid = !!session.sourceColor &&
            !!session.destinationColor &&
            session.sourceColor !== session.destinationColor &&
            session.paletteColors.indexOf(session.destinationColor) >= 0;
        if (status) {
            status.className = 'replace-color-status' + (session.colorCount > 256 || !session.sourceColors.length ? ' warning' : '');
            status.textContent = session.colorCount > 256
                ? 'The source picker is available for high-color images; replacement still matches exact pixels.'
                : !session.sourceColors.length
                    ? 'There is nothing to replace in this scope.'
                    : session.sourceColor === session.destinationColor
                        ? 'Choose a different destination color.'
                        : 'The after preview updates as you choose colors.';
        }
        if (confirm) confirm.disabled = !valid;
        this.renderReplaceColorPreviews();
    };

    PixelArtStudio.prototype.makeReplaceColorSwatch = function (color, selected, label, onSelect) {
        var swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'replace-color-swatch' + (selected ? ' selected' : '');
        swatch.dataset.label = color === TRANSPARENT ? 'clear' : color;
        swatch.setAttribute('aria-label', label);
        swatch.setAttribute('aria-pressed', selected ? 'true' : 'false');
        this._setSwatchBackground(swatch, color);
        swatch.addEventListener('click', onSelect);
        return swatch;
    };

    PixelArtStudio.prototype.replaceColorOnCanvas = function (canvas, sourceColor, destinationColor) {
        if (!canvas || !sourceColor || !destinationColor) return 0;
        var ctx = canvas.getContext('2d');
        var imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        var data = imageData.data;
        var source = String(sourceColor).toLowerCase();
        var destinationRgb = destinationColor === TRANSPARENT ? null : U.hexToRgb(destinationColor);
        var replaced = 0;
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0 ||
                U.rgbToHex(data[i], data[i + 1], data[i + 2]).toLowerCase() !== source) {
                continue;
            }
            if (destinationRgb) {
                data[i] = destinationRgb[0];
                data[i + 1] = destinationRgb[1];
                data[i + 2] = destinationRgb[2];
            } else {
                data[i] = 0;
                data[i + 1] = 0;
                data[i + 2] = 0;
                data[i + 3] = 0;
            }
            replaced++;
        }
        if (replaced) ctx.putImageData(imageData, 0, 0);
        return replaced;
    };

    PixelArtStudio.prototype.cloneReplacePreviewCanvas = function (sourceCanvas, session, replace) {
        if (!sourceCanvas) return null;
        var copy = document.createElement('canvas');
        copy.width = sourceCanvas.width;
        copy.height = sourceCanvas.height;
        var ctx = copy.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sourceCanvas, 0, 0);
        if (replace && session.sourceColor && session.destinationColor) {
            this.replaceColorOnCanvas(copy, session.sourceColor, session.destinationColor);
        }
        return copy;
    };

    PixelArtStudio.prototype.buildReplacePreviewCanvas = function (replace) {
        var session = this.replaceColorSession;
        if (!session) return null;
        var frame = this.frames[this.currentFrame];
        if (!frame) return null;
        var output = document.createElement('canvas');
        output.width = this.width;
        output.height = this.height;
        var ctx = output.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        var canReplace = replace && session.sourceColor && session.destinationColor &&
            session.sourceColor !== session.destinationColor;
        if (session.scope === 'layer') {
            var layerCanvas = frame.canvases[this.currentLayer];
            var layerPreview = this.cloneReplacePreviewCanvas(layerCanvas, session, canReplace);
            if (layerPreview) ctx.drawImage(layerPreview, 0, 0);
            return output;
        }
        for (var i = 0; i < this.layers.length; i++) {
            if (!this.layers[i].visible || !frame.canvases[i]) continue;
            var source = frame.canvases[i];
            var preview = canReplace
                ? this.cloneReplacePreviewCanvas(source, session, true)
                : source;
            ctx.globalAlpha = this.layers[i].opacity / 100;
            ctx.drawImage(preview, 0, 0);
        }
        ctx.globalAlpha = 1;
        return output;
    };

    PixelArtStudio.prototype.renderReplaceColorPreviews = function () {
        var session = this.replaceColorSession;
        if (!session) return;
        session.previewCanvases.original = this.buildReplacePreviewCanvas(false);
        session.previewCanvases.result = this.buildReplacePreviewCanvas(true);
        ['original', 'result'].forEach(function (kind) {
            var source = session.previewCanvases[kind];
            var canvas = U.$('#replace-color-preview-' + kind);
            if (!source || !canvas) return;
            canvas.width = source.width;
            canvas.height = source.height;
            var ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(source, 0, 0);
            var meta = U.$('#replace-' + kind + '-preview-meta');
            if (meta) meta.textContent = this.width + ' × ' + this.height;
        }, this);
        this.updateReplacePreviewViewport('original');
        this.updateReplacePreviewViewport('result');
    };

    PixelArtStudio.prototype.getReplacePreviewViewportState = function (kind) {
        if (!this.replacePreviewViewportStates[kind]) {
            this.replacePreviewViewportStates[kind] = {
                zoom: 1,
                panX: 0,
                panY: 0,
                fitScale: 1,
                pointers: {},
                drag: null,
                pinchDistance: 0,
                pinchZoom: 1
            };
        }
        return this.replacePreviewViewportStates[kind];
    };

    PixelArtStudio.prototype.updateReplacePreviewViewport = function (kind) {
        var session = this.replaceColorSession;
        var source = session && session.previewCanvases[kind];
        var viewport = U.$('#replace-color-viewport-' + kind);
        var canvas = U.$('#replace-color-preview-' + kind);
        if (!source || !viewport || !canvas || !source.width || !source.height) return;
        var state = this.getReplacePreviewViewportState(kind);
        var availableWidth = Math.max(1, viewport.clientWidth - 16);
        var availableHeight = Math.max(1, viewport.clientHeight - 16);
        var fitScale = Math.min(availableWidth / source.width, availableHeight / source.height);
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
        canvas.style.transform = 'translate(calc(-50% + ' + state.panX + 'px), calc(-50% + ' +
            state.panY + 'px))';
        var zoomLabel = U.$('#replace-color-zoom-' + kind);
        if (zoomLabel) zoomLabel.textContent = Math.round(state.zoom * 100) + '%';
    };

    PixelArtStudio.prototype.setReplacePreviewZoom = function (kind, zoom) {
        var state = this.getReplacePreviewViewportState(kind);
        state.zoom = Math.max(0.5, Math.min(8, Number(zoom) || 1));
        this.updateReplacePreviewViewport(kind);
    };

    PixelArtStudio.prototype.adjustReplacePreviewZoom = function (kind, factor) {
        this.setReplacePreviewZoom(kind, this.getReplacePreviewViewportState(kind).zoom * (Number(factor) || 1));
    };

    PixelArtStudio.prototype.resetReplacePreviewViewport = function (kind) {
        var state = this.getReplacePreviewViewportState(kind);
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        this.updateReplacePreviewViewport(kind);
    };

    PixelArtStudio.prototype.getReplacePreviewPointerDistance = function (state) {
        var ids = Object.keys(state.pointers);
        if (ids.length < 2) return 0;
        var first = state.pointers[ids[0]];
        var second = state.pointers[ids[1]];
        return Math.sqrt(Math.pow(first.x - second.x, 2) + Math.pow(first.y - second.y, 2));
    };

    PixelArtStudio.prototype.onReplacePreviewPointerDown = function (viewport, event) {
        var kind = viewport.dataset.replacePreview;
        if (!kind || (event.pointerType === 'mouse' && event.button !== 0)) return;
        var state = this.getReplacePreviewViewportState(kind);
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
            state.pinchDistance = this.getReplacePreviewPointerDistance(state);
            state.pinchZoom = state.zoom;
        }
    };

    PixelArtStudio.prototype.onReplacePreviewPointerMove = function (viewport, event) {
        var kind = viewport.dataset.replacePreview;
        var state = this.getReplacePreviewViewportState(kind);
        if (!state.pointers[event.pointerId]) return;
        state.pointers[event.pointerId].x = event.clientX;
        state.pointers[event.pointerId].y = event.clientY;
        var ids = Object.keys(state.pointers);
        if (ids.length >= 2 && state.pinchDistance > 0) {
            var distance = this.getReplacePreviewPointerDistance(state);
            this.setReplacePreviewZoom(kind, state.pinchZoom * distance / state.pinchDistance);
            event.preventDefault();
            return;
        }
        if (!state.drag || state.drag.id !== event.pointerId) return;
        state.panX = state.drag.startPanX + event.clientX - state.drag.startX;
        state.panY = state.drag.startPanY + event.clientY - state.drag.startY;
        this.updateReplacePreviewViewport(kind);
        event.preventDefault();
    };
