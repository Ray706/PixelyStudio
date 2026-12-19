/* Pixely Studio: image open. Part 50 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.confirmImageOpen = function () {
        var pending = this.pendingImageOpen;
        if (!pending) {
            this.closeModal('open-options-modal');
            return;
        }
        var paletteMode = ((U.$('#open-palette-mode') || {}).value || 'none');
        var dither = (paletteMode === 'apply' || paletteMode === 'map')
            ? (((U.$('#open-dither') || {}).value || 'none')) : 'none';
        var sourceCanvas = pending.sourceCanvas;
        if (!sourceCanvas) {
            sourceCanvas = document.createElement('canvas');
            sourceCanvas.width = pending.width;
            sourceCanvas.height = pending.height;
            var sourceCtx = sourceCanvas.getContext('2d');
            sourceCtx.imageSmoothingEnabled = false;
            sourceCtx.drawImage(pending.image, 0, 0);
        }
        if (paletteMode === 'map') {
            sourceCanvas = this.prepareManualImagePaletteMapping(
                pending,
                sourceCanvas,
                'open',
                'opening'
            );
            if (!sourceCanvas) return;
        }
        // Open Image keeps the source dimensions; only the document canvas is
        // resized below, so dithering always runs at native image resolution.
        if (paletteMode === 'apply' || paletteMode === 'map') {
            this.mapCanvasToPalette(sourceCanvas, this.getActivePaletteRgb(), dither);
        }
        var newW = pending.width;
        var newH = pending.height;
        // "Open Image" replaces the current document. Do not retain the old
        // layer/frame arrays here: doing so leaves invisible/orphaned layers
        // behind the newly opened bitmap, especially when the previous
        // project had multiple layers or animation frames. The separate
        // "Import Image" action intentionally targets the current layer.
        this.width = newW;
        this.height = newH;
        var canvasArea = U.$('#canvas-area');
        if (canvasArea) {
            this.zoom = U.clamp(Math.floor(Math.min(
                (canvasArea.clientWidth - 40) / newW,
                (canvasArea.clientHeight - 40) / newH
            )), MIN_ZOOM, this.getMaxZoom());
        }
        this.layers = [{ name: 'Layer 1', visible: true, opacity: 100, color: DEFAULT_LAYER_COLOR }];
        this.currentLayer = 0;
        var openedCanvas = this.createLayerCanvas();
        openedCanvas.getContext('2d').drawImage(sourceCanvas, 0, 0);
        this.frames = [{ canvases: [openedCanvas] }];
        this.currentFrame = 0;
        this.selection = null;
        this.selectionMask = null;
        this.selectionPoints = null;
        this.resizeCanvas(newW, newH);
        this.updateCanvasSize();
        this.compositeAllLayers();
        this.updateLayersList();
        this.updateFrameTimeline();
        this.history = [];
        this.historyIndex = -1;
        this._historyCanvasCache = new WeakMap();
        this.markDirty();
        this.saveState();
        this.closeManualImportColorMenu();
        this.closeModal('open-options-modal');
        this.pendingImageOpen = null;
        URL.revokeObjectURL(pending.objectUrl);
        var label = paletteMode === 'apply'
            ? ' dithered to current palette'
            : paletteMode === 'map'
                ? ' with manual color mapping'
                : ' keeping original colors';
        var ditherLabel = (paletteMode === 'apply' || paletteMode === 'map') && dither !== 'none'
            ? ' + ' + this.getScaleDitherLabel(dither)
            : '';
        this.showToast('Opened ' + newW + '×' + newH + ' image' + label + ditherLabel, 'success');
    };

    PixelArtStudio.prototype.updateImportPaletteControls = function (mode) {
        var group = U.$('#import-dither-group');
        if (group) group.style.display = mode === 'apply' || mode === 'map' ? '' : 'none';
        var mapGroup = U.$('#import-map-group');
        if (mapGroup) mapGroup.style.display = mode === 'map' ? '' : 'none';
        if (mode === 'map') this.updateManualImportControls();
        else {
            this.closeManualImportColorMenu();
            var mapList = U.$('#import-color-map-list');
            if (mapList) U.clearChildren(mapList);
        }
    };

    PixelArtStudio.prototype.getCanvasColorInfo = function (canvas) {
        var info = { count: 0, colors: [] };
        if (!canvas || !canvas.width || !canvas.height) return info;
        var data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        var seen = {};
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;
            var key = data[i] + ',' + data[i + 1] + ',' + data[i + 2];
            if (seen[key]) continue;
            seen[key] = true;
            info.count++;
            if (info.colors.length < 257) {
                info.colors.push(U.rgbToHex(data[i], data[i + 1], data[i + 2]));
            }
            // The caller only needs to know that mapping is disallowed once
            // the image crosses the 256-color limit.
            if (info.count > 256) {
                info.count = 257;
                break;
            }
        }
        return info;
    };

    PixelArtStudio.prototype.getActivePaletteHexColors = function () {
        var palette = this.customPalettes[this.activePaletteKey] || PP.get(this.activePaletteKey);
        var colors = palette && Array.isArray(palette.colors) ? palette.colors : [];
        var unique = this.getUniquePaletteExportColors(colors);
        return unique.map(function (item) { return item.hex; });
    };

    PixelArtStudio.prototype.getNearestPaletteHex = function (hex, paletteColors) {
        var source = U.hexToRgb(hex);
        var palette = paletteColors.map(function (color) { return U.hexToRgb(color); });
        var nearest = this.nearestPaletteColor(source[0], source[1], source[2], palette);
        return U.rgbToHex(nearest[0], nearest[1], nearest[2]);
    };

    PixelArtStudio.prototype.closeManualImportColorMenu = function (focusTrigger) {
        var openMenu = this.importColorMapOpenMenu;
        if (!openMenu) return;
        openMenu.menu.hidden = true;
        openMenu.trigger.setAttribute('aria-expanded', 'false');
        openMenu.row.classList.remove('is-open');
        if (openMenu.menu.parentNode !== openMenu.destination) {
            openMenu.destination.appendChild(openMenu.menu);
        }
        openMenu.menu.classList.remove('is-floating');
        openMenu.menu.style.left = '';
        openMenu.menu.style.top = '';
        openMenu.menu.style.width = '';
        openMenu.menu.style.maxHeight = '';
        this.importColorMapOpenMenu = null;
        if (focusTrigger && openMenu.trigger.focus) openMenu.trigger.focus();
    };

    PixelArtStudio.prototype.renderManualColorMappings = function (colors, pending, prefix) {
        var container = U.$('#' + prefix + '-color-map-list');
        if (!container || !pending) return;
        this.closeManualImportColorMenu();
        U.clearChildren(container);
        var paletteColors = this.getActivePaletteHexColors();
        if (!paletteColors.length) {
            container.textContent = 'The current palette has no colors to map to.';
            return;
        }
        var paletteSet = {};
        paletteColors.forEach(function (color) { paletteSet[color] = true; });
        var self = this;
        colors.forEach(function (sourceColor, index) {
            var row = document.createElement('div');
            row.className = 'import-color-map-row';
            row.setAttribute('role', 'listitem');

            var swatch = document.createElement('span');
            swatch.className = 'import-color-map-swatch';
            self._setSwatchBackground(swatch, sourceColor);

            var sourceLabel = document.createElement('span');
            sourceLabel.className = 'import-color-map-source';
            sourceLabel.textContent = sourceColor;

            var arrow = document.createElement('span');
            arrow.className = 'import-color-map-arrow';
            arrow.textContent = '→';
            arrow.setAttribute('aria-hidden', 'true');

            var mapped = pending.manualColorMap[sourceColor] || self.getNearestPaletteHex(sourceColor, paletteColors);
            if (!paletteSet[mapped]) mapped = paletteColors[0];
            pending.manualColorMap[sourceColor] = mapped;

            var destination = document.createElement('div');
            destination.className = 'import-color-map-destination';
            var trigger = document.createElement('button');
            trigger.type = 'button';
            trigger.className = 'import-color-map-select import-color-map-select-trigger';
            trigger.setAttribute('aria-haspopup', 'listbox');
            trigger.setAttribute('aria-expanded', 'false');
            trigger.setAttribute('aria-label', 'Map ' + sourceColor + ' to palette color ' + mapped);

            var destinationSwatch = document.createElement('span');
            destinationSwatch.className = 'import-color-map-swatch import-color-map-destination-swatch';
            self._setSwatchBackground(destinationSwatch, mapped);
            destinationSwatch.setAttribute('aria-hidden', 'true');
            var destinationLabel = document.createElement('span');
            destinationLabel.className = 'import-color-map-select-label';
            destinationLabel.textContent = mapped;
            var destinationChevron = document.createElement('span');
            destinationChevron.className = 'import-color-map-select-chevron';
            destinationChevron.textContent = '▾';
            destinationChevron.setAttribute('aria-hidden', 'true');
            trigger.appendChild(destinationSwatch);
            trigger.appendChild(destinationLabel);
            trigger.appendChild(destinationChevron);

            var menu = document.createElement('div');
            menu.className = 'import-color-map-options';
            menu.id = 'import-color-map-options-' + index;
            menu.setAttribute('role', 'listbox');
            menu.setAttribute('aria-label', 'Destination colors for ' + sourceColor);
            menu.hidden = true;
            trigger.setAttribute('aria-controls', menu.id);
            var optionButtons = [];
            var setMappedColor = function (value) {
                pending.manualColorMap[sourceColor] = value;
                destinationLabel.textContent = value;
                trigger.setAttribute('aria-label', 'Map ' + sourceColor + ' to palette color ' + value);
                self._setSwatchBackground(destinationSwatch, value);
                optionButtons.forEach(function (optionButton) {
                    optionButton.setAttribute('aria-selected', optionButton.dataset.color === value ? 'true' : 'false');
                });
            };
            paletteColors.forEach(function (paletteColor) {
                var option = document.createElement('button');
                option.type = 'button';
                option.className = 'import-color-map-option';
                option.dataset.color = paletteColor;
                option.setAttribute('role', 'option');
                option.setAttribute('aria-selected', paletteColor === mapped ? 'true' : 'false');
                option.tabIndex = -1;
                var optionSwatch = document.createElement('span');
                optionSwatch.className = 'import-color-map-swatch import-color-map-option-swatch';
                self._setSwatchBackground(optionSwatch, paletteColor);
                optionSwatch.setAttribute('aria-hidden', 'true');
                var optionLabel = document.createElement('span');
                optionLabel.className = 'import-color-map-option-label';
                optionLabel.textContent = paletteColor;
                option.appendChild(optionSwatch);
                option.appendChild(optionLabel);
                option.addEventListener('click', function () {
                    setMappedColor(paletteColor);
                    self.closeManualImportColorMenu(true);
                });
                option.addEventListener('keydown', function (e) {
                    var optionIndex = optionButtons.indexOf(option);
                    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                        e.preventDefault();
                        optionButtons[(optionIndex + 1) % optionButtons.length].focus();
                    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                        e.preventDefault();
                        optionButtons[(optionIndex - 1 + optionButtons.length) % optionButtons.length].focus();
                    } else if (e.key === 'Home') {
                        e.preventDefault();
                        optionButtons[0].focus();
                    } else if (e.key === 'End') {
                        e.preventDefault();
                        optionButtons[optionButtons.length - 1].focus();
                    } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setMappedColor(paletteColor);
                        self.closeManualImportColorMenu(true);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    self.closeManualImportColorMenu(true);
                } else if (e.key === 'Tab') {
                    self.closeManualImportColorMenu(true);
                }
                });
                optionButtons.push(option);
                menu.appendChild(option);
            });
            // The swatch is part of the visible trigger, so the control reads
            // as a color menu even before it is opened.
            destination.appendChild(trigger);
            destination.appendChild(menu);
            var openMenu = function (focusOption) {
                if (self.importColorMapOpenMenu && self.importColorMapOpenMenu.menu !== menu) {
                    self.closeManualImportColorMenu();
                }
                var triggerRect = trigger.getBoundingClientRect();
                var desiredHeight = Math.min(220, optionButtons.length * 28 + 6);
                var spaceBelow = window.innerHeight - triggerRect.bottom - 8;
                var spaceAbove = triggerRect.top - 8;
                var opensUp = spaceBelow < desiredHeight && spaceAbove > spaceBelow;
                var menuHeight = Math.max(64, Math.min(desiredHeight, opensUp ? spaceAbove : spaceBelow));
                document.body.appendChild(menu);
                menu.classList.add('is-floating');
                menu.style.width = triggerRect.width + 'px';
                menu.style.left = Math.max(8, Math.min(
                    triggerRect.left, window.innerWidth - triggerRect.width - 8
                )) + 'px';
                menu.style.maxHeight = menuHeight + 'px';
                menu.style.top = (opensUp
                    ? Math.max(8, triggerRect.top - menuHeight - 2)
                    : Math.min(window.innerHeight - menuHeight - 8, triggerRect.bottom + 2)) + 'px';
                menu.hidden = false;
                trigger.setAttribute('aria-expanded', 'true');
                row.classList.add('is-open');
                self.importColorMapOpenMenu = {
                    menu: menu,
                    trigger: trigger,
                    destination: destination,
                    row: row
                };
                if (focusOption && optionButtons.length) {
                    var selectedIndex = optionButtons.findIndex(function (option) {
                        return option.dataset.color === pending.manualColorMap[sourceColor];
                    });
                    optionButtons[selectedIndex >= 0 ? selectedIndex : 0].focus();
                }
            };
            trigger.addEventListener('click', function () {
                if (menu.hidden) openMenu(false);
                else self.closeManualImportColorMenu();
            });
            trigger.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    openMenu(true);
                } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    openMenu(true);
                } else if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (menu.hidden) openMenu(true);
                    else self.closeManualImportColorMenu();
                } else if (e.key === 'Escape' && !menu.hidden) {
                    e.preventDefault();
                    e.stopPropagation();
                    self.closeManualImportColorMenu(true);
                }
            });

            row.appendChild(swatch);
            row.appendChild(sourceLabel);
            row.appendChild(arrow);
            row.appendChild(destination);
            container.appendChild(row);
        });
    };
