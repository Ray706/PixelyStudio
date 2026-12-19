/* Pixely Studio: apply palette. Part 27 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.onReplacePreviewPointerUp = function (viewport, event) {
        var kind = viewport.dataset.replacePreview;
        var state = this.getReplacePreviewViewportState(kind);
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

    PixelArtStudio.prototype.applyReplaceColor = function () {
        var session = this.replaceColorSession;
        if (!session || !session.sourceColor ||
            !session.destinationColor || session.sourceColor === session.destinationColor) {
            this.showToast('Choose a source and a different destination color', 'warning');
            return;
        }
        var targets = this.getPaletteApplyTargets(session.scope);
        if (!targets.length) {
            this.showToast('No canvas available to update', 'warning');
            return;
        }
        var source = session.sourceColor.toLowerCase();
        var hasMatch = targets.some(function (canvas) {
            if (!canvas) return false;
            var data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
            for (var i = 0; i < data.length; i += 4) {
                if (data[i + 3] > 0 &&
                    U.rgbToHex(data[i], data[i + 1], data[i + 2]).toLowerCase() === source) {
                    return true;
                }
            }
            return false;
        });
        if (!hasMatch) {
            this.showToast('That source color does not appear in the selected scope', 'warning');
            return;
        }
        this.saveState({ allFrames: session.scope !== 'layer' });
        var replaced = 0;
        targets.forEach(function (canvas) {
            replaced += this.replaceColorOnCanvas(
                canvas,
                session.sourceColor,
                session.destinationColor
            );
        }, this);
        this.compositeAllLayers();
        this.updateFrameTimeline();
        this.updateLayersList();
        this.saveState({ allFrames: session.scope !== 'layer' });
        var scopeLabels = {
            layer: 'current layer',
            frame: 'current frame',
            project: 'project'
        };
        var destination = session.destinationColor === TRANSPARENT
            ? 'transparent'
            : session.destinationColor;
        this.replaceColorSession = null;
        this.closeModal('replace-color-modal');
        this.showToast('Replaced ' + session.sourceColor + ' with ' + destination +
            ' in ' + (scopeLabels[session.scope] || 'current layer') +
            ' (' + replaced + ' pixel' + (replaced === 1 ? '' : 's') + ')', 'success');
    };

    PixelArtStudio.prototype.updateApplyPaletteControls = function (mode) {
        var scope = (U.$('#palette-apply-scope') || {}).value || 'layer';
        var scopeLabels = {
            layer: 'the current layer',
            frame: 'all layers in the current frame',
            project: 'every frame and layer in the project'
        };
        var help = U.$('#apply-palette-scope-help');
        if (help) {
            help.textContent = mode === 'map'
                ? 'Choose where each image color in ' + (scopeLabels[scope] || scopeLabels.layer) +
                    ' maps in the current palette.'
                : 'This will map pixels in ' + (scopeLabels[scope] || scopeLabels.layer) +
                    ' to the current palette using closest-color matching.';
        }
        var ditherGroup = U.$('#apply-palette-dither-group');
        if (ditherGroup) ditherGroup.style.display = mode === 'apply' || mode === 'map' ? '' : 'none';
        var mapGroup = U.$('#apply-map-group');
        if (mapGroup) mapGroup.style.display = mode === 'map' ? '' : 'none';
        if (mode === 'map') this.updateManualApplyControls();
        else {
            this.closeManualImportColorMenu();
            var mapList = U.$('#apply-color-map-list');
            if (mapList) U.clearChildren(mapList);
        }
    };

    PixelArtStudio.prototype.updateManualApplyControls = function () {
        var mode = (U.$('#apply-palette-mode') || {}).value;
        if (mode !== 'map') {
            var group = U.$('#apply-map-group');
            var list = U.$('#apply-color-map-list');
            if (group) group.style.display = 'none';
            if (list) U.clearChildren(list);
            return;
        }
        this.updateManualImageMappingControls(this.pendingPaletteApplyMapping, 'apply');
    };

    PixelArtStudio.prototype.downloadPaletteMapping = function () {
        var pending = this.pendingPaletteApplyMapping;
        if (!pending) return;
        this.updateManualApplyControls();
        var cancelled = pending.colorCount > 256 && U.$('#apply-over-limit-action').value === 'cancel';
        if (cancelled || !pending.manualSourceColors || !pending.manualSourceColors.length) {
            this.showToast('No color mapping available to download', 'warning');
            return;
        }
        var data = {
            format: 'pixely-color-mapping',
            version: 1,
            mappings: pending.manualColorMap
        };
        if (pending.colorCount > 256) {
            data.posterizeColors = Number(U.$('#apply-posterize-colors').value);
        }
        var filename = (this.projectTitle || 'palette').replace(/[^a-z0-9_-]/gi, '_');
        U.downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
            filename + '_color_mapping.json');
    };

    PixelArtStudio.prototype.loadPaletteMapping = async function (event) {
        var input = event.target;
        var file = input.files && input.files[0];
        var pending = this.pendingPaletteApplyMapping;
        if (!file || !pending) { input.value = ''; return; }
        try {
            if (file.size > 1024 * 1024) throw new Error('Mapping files must be smaller than 1 MB');
            var data = JSON.parse(await file.text());
            // Do not apply an asynchronous file read to a closed or replaced session.
            if (this.pendingPaletteApplyMapping !== pending || !U.$('#apply-palette-modal.show')) return;
            if (!data || data.format !== 'pixely-color-mapping' || data.version !== 1 ||
                !data.mappings || typeof data.mappings !== 'object' || Array.isArray(data.mappings)) {
                throw new Error('Choose a Pixely color mapping JSON file');
            }
            var entries = Object.entries(data.mappings);
            if (!entries.length) throw new Error('The mapping file contains no color mappings');
            var mappings = {};
            entries.forEach(function (entry) {
                if (!/^#[0-9a-f]{6}$/i.test(entry[0]) || typeof entry[1] !== 'string' ||
                    !/^#[0-9a-f]{6}$/i.test(entry[1])) {
                    throw new Error('Mappings must contain source and destination colors in #RRGGBB format');
                }
                var source = entry[0].toLowerCase();
                if (Object.prototype.hasOwnProperty.call(mappings, source)) {
                    throw new Error('The mapping file contains duplicate source colors');
                }
                mappings[source] = entry[1].toLowerCase();
            });
            var paletteColors = this.getActivePaletteHexColors();
            if (Object.keys(mappings).some(function (source) {
                return paletteColors.indexOf(mappings[source]) < 0;
            })) {
                throw new Error('Mapping destinations are missing from the current palette. Select the matching palette first.');
            }
            var posterizeCount = data.posterizeColors;
            if (posterizeCount !== undefined &&
                (!Number.isInteger(posterizeCount) || posterizeCount < 2 || posterizeCount > 256)) {
                throw new Error('Invalid posterization color count in mapping file');
            }
            var sourceColors = pending.sourceColors;
            if (pending.colorCount > 256) {
                posterizeCount = posterizeCount || Math.max(2, Math.min(256,
                    parseInt(U.$('#apply-posterize-colors').value, 10) || 32));
                sourceColors = this.getPaletteApplyPosterizedColors(pending.sourceCanvases, posterizeCount);
            }
            var matched = sourceColors.filter(function (source) {
                return Object.prototype.hasOwnProperty.call(mappings, source.toLowerCase());
            }).length;
            if (!matched) throw new Error('No source colors in this mapping match the selected artwork');
            if (pending.colorCount > 256) {
                U.$('#apply-posterize-colors').value = String(posterizeCount);
                U.$('#apply-over-limit-action').value = 'posterize';
            }
            pending.manualColorMap = Object.assign({}, pending.manualColorMap, mappings);
            this.updateManualApplyControls();
            this.showToast('Loaded mapping for ' + matched + ' of ' + sourceColors.length + ' image colors', 'success');
        } catch (err) {
            this.showToast(err instanceof SyntaxError ? 'Invalid mapping JSON file' :
                (err.message || 'Could not load mapping file'), 'error');
        } finally {
            input.value = '';
        }
    };

    PixelArtStudio.prototype.applyPaletteToScope = function () {
        var scope = (U.$('#palette-apply-scope') || {}).value || 'layer';
        var paletteMode = (U.$('#apply-palette-mode') || {}).value || 'apply';
        var dither = (U.$('#apply-palette-dither') || {}).value || 'none';
        var palette = this.getActivePaletteRgb();
        var pendingMapping = this.pendingPaletteApplyMapping;
        var targets = pendingMapping && pendingMapping.targets
            ? pendingMapping.targets
            : this.getPaletteApplyTargets(scope);
        if (!targets.length) {
            this.pendingPaletteApplyMapping = null;
            this.closeModal('apply-palette-modal');
            this.showToast('No canvas available to update', 'warning');
            return;
        }

        if (paletteMode === 'map' && !this.prepareManualPaletteScopeMapping(pendingMapping, targets)) {
            return;
        }
        this.saveState({ allFrames: scope !== 'layer' });
        targets.forEach(function (canvas, index) {
            var sourceCanvas = pendingMapping && pendingMapping.preparedCanvases
                ? pendingMapping.preparedCanvases[index]
                : canvas;
            if (sourceCanvas && sourceCanvas !== canvas) {
                var targetCtx = canvas.getContext('2d');
                targetCtx.clearRect(0, 0, canvas.width, canvas.height);
                targetCtx.drawImage(sourceCanvas, 0, 0);
            }
            if (paletteMode === 'map') {
                this.applyManualImportColorMap(
                    canvas,
                    (pendingMapping && pendingMapping.manualColorMap) || {}
                );
            }
            this.mapCanvasToPalette(canvas, palette, dither);
        }, this);
        this.compositeAllLayers();
        this.updateFrameTimeline();
        this.updateLayersList();
        // Keep the completed palette-mapped state in history. Without this
        // post-operation snapshot, the first drawing made after applying a
        // palette is the only later entry and undo jumps back before the
        // palette application.
        this.saveState({ allFrames: scope !== 'layer' });
        this.pendingPaletteApplyMapping = null;
        this.closeManualImportColorMenu();
        this.closeModal('apply-palette-modal');

        var scopeLabels = {
            layer: 'current layer',
            frame: 'current frame',
            project: 'project'
        };
        var ditherLabel = dither === 'none' ? 'closest colors' : this.getScaleDitherLabel(dither);
        var paletteLabel = paletteMode === 'map' ? 'manual color mapping, ' : '';
        this.showToast('Applied palette to ' + (scopeLabels[scope] || 'current layer') +
            ' (' + paletteLabel + ditherLabel + ')', 'success');
    };

    PixelArtStudio.prototype.renderEffectPaletteColors = function () {
        var container = U.$('#effect-palette-colors');
        if (!container) return;
        U.clearChildren(container);
        var palette = this.customPalettes[this.activePaletteKey] || PP.get(this.activePaletteKey);
        if (!palette || !palette.colors) return;
        var self = this;
        container.appendChild(this._makeSwatch(TRANSPARENT, 'transparent', function () {
            self.addEffectColor(TRANSPARENT);
        }));
        palette.colors.forEach(function (color) {
            container.appendChild(self._makeSwatch(color, color, function () {
                self.addEffectColor(color);
            }));
        });
    };

    PixelArtStudio.prototype._makeSwatch = function (color, displayColor, onSelect) {
        var div = document.createElement('div');
        div.className = 'palette-color';
        div.style.backgroundColor = displayColor;
        if (this._isTransparent(displayColor)) div.classList.add('transparent-swatch');
        div.title = this._isTransparent(color) ? 'Transparent' : displayColor;
        div.setAttribute('role', 'button');
        div.setAttribute('tabindex', '0');
        div.setAttribute('aria-label', this._isTransparent(color) ? 'Color transparent' : 'Color ' + displayColor);
        var self = this;
        var longPressTimer = null;
        var longPressTriggered = false;
        var pressStartX = 0;
        var pressStartY = 0;
        var selectColor = typeof onSelect === 'function'
            ? onSelect
            : function () { self.setPrimaryColor(color); };
        div.addEventListener('click', function (e) {
            if (longPressTriggered) {
                longPressTriggered = false;
                e.preventDefault();
                return;
            }
            selectColor();
        });
        div.addEventListener('contextmenu', function (e) {
            e.preventDefault();
            self.setSecondaryColor(color);
        });
        // Keyboard support
        div.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectColor(); }
            else if (e.key === 'Delete' || e.key === 'Backspace') {
                e.preventDefault();
                self.setSecondaryColor(color);
            }
        });
        // A sustained mouse or touch press opens the palette context menu.
        div.addEventListener('pointerdown', function (e) {
            if (e.button !== undefined && e.button !== 0) return;
            pressStartX = e.clientX;
            pressStartY = e.clientY;
            longPressTriggered = false;
            if (longPressTimer) clearTimeout(longPressTimer);
            longPressTimer = setTimeout(function () {
                var moved = Math.abs(e.clientX - pressStartX) > 8 ||
                    Math.abs(e.clientY - pressStartY) > 8;
                if (moved) return;
                longPressTriggered = true;
                longPressTimer = null;
                self.openPaletteContextMenu(div, color, e.clientX, e.clientY);
            }, 600);
        });
        div.addEventListener('pointerup', function () {
            if (longPressTimer) {
                clearTimeout(longPressTimer);
                longPressTimer = null;
            }
        });
        div.addEventListener('pointercancel', function () {
            if (longPressTimer) {
                clearTimeout(longPressTimer);
                longPressTimer = null;
            }
            longPressTriggered = false;
        });
        div.addEventListener('pointermove', function (e) {
            if (longPressTimer &&
                (Math.abs(e.clientX - pressStartX) > 8 || Math.abs(e.clientY - pressStartY) > 8)) {
                clearTimeout(longPressTimer);
                longPressTimer = null;
            }
        });
        return div;
    };
