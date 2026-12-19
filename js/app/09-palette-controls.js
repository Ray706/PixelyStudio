/* Pixely Studio: palette controls. Part 9 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.syncColorSliders = function (hex, options) {
        options = options || {};
        var skipMode = (this.clampColorSliders && options.fromMode) ? options.fromMode : null;
        var rgb = U.hexToRgb(hex);
        var hSlider = U.$('#hsv-h');
        var sSlider = U.$('#hsv-s');
        var vSlider = U.$('#hsv-v');
        var labLSlider = U.$('#oklab-l');
        var labASlider = U.$('#oklab-a');
        var labBSlider = U.$('#oklab-b');
        var lchLSlider = U.$('#oklch-l');
        var lchCSlider = U.$('#oklch-c');
        var lchHSlider = U.$('#oklch-h');
        var hslHSlider = U.$('#hsla-h');
        var hslSSlider = U.$('#hsla-s');
        var hslLSlider = U.$('#hsla-l');
        var rgbaRSlider = U.$('#rgba-r');
        var rgbaGSlider = U.$('#rgba-g');
        var rgbaBSlider = U.$('#rgba-b');
        var cmykaCSlider = U.$('#cmyka-c');
        var cmykaMSlider = U.$('#cmyka-m');
        var cmykaYSlider = U.$('#cmyka-y');
        var cmykaKSlider = U.$('#cmyka-k');
        var alphaSlider = U.$('#alpha-slider');
        var hexInput = U.$('#hex-input');

        if (skipMode !== 'hsv') {
            var hsv = U.rgbToHsv(rgb[0], rgb[1], rgb[2]);
            if (hSlider) hSlider.value = Math.round(hsv[0]);
            if (sSlider) sSlider.value = Math.round(hsv[1] * 100);
            if (vSlider) vSlider.value = Math.round(hsv[2] * 100);
            var hVal = U.$('#hsv-h-value'); if (hVal && hSlider) hVal.value = hSlider.value;
            var sVal = U.$('#hsv-s-value'); if (sVal && sSlider) sVal.value = sSlider.value;
            var vVal = U.$('#hsv-v-value'); if (vVal && vSlider) vVal.value = vSlider.value;
        }

        if (skipMode !== 'hsla') {
            var hsl = U.rgbToHsl(rgb[0], rgb[1], rgb[2]);
            if (hslHSlider) hslHSlider.value = Math.round(hsl[0]);
            if (hslSSlider) hslSSlider.value = Math.round(hsl[1] * 100);
            if (hslLSlider) hslLSlider.value = Math.round(hsl[2] * 100);
            var hslHVal = U.$('#hsla-h-value'); if (hslHVal && hslHSlider) hslHVal.value = hslHSlider.value;
            var hslSVal = U.$('#hsla-s-value'); if (hslSVal && hslSSlider) hslSVal.value = hslSSlider.value;
            var hslLVal = U.$('#hsla-l-value'); if (hslLVal && hslLSlider) hslLVal.value = hslLSlider.value;
        }

        if (skipMode !== 'rgba') {
            if (rgbaRSlider) rgbaRSlider.value = rgb[0];
            if (rgbaGSlider) rgbaGSlider.value = rgb[1];
            if (rgbaBSlider) rgbaBSlider.value = rgb[2];
            var rVal = U.$('#rgba-r-value'); if (rVal && rgbaRSlider) rVal.value = rgbaRSlider.value;
            var gVal = U.$('#rgba-g-value'); if (gVal && rgbaGSlider) gVal.value = rgbaGSlider.value;
            var bVal = U.$('#rgba-b-value'); if (bVal && rgbaBSlider) bVal.value = rgbaBSlider.value;
        }

        if (skipMode !== 'cmyka') {
            var cmyk = U.rgbToCmyk(rgb[0], rgb[1], rgb[2]);
            if (cmykaCSlider) cmykaCSlider.value = Math.round(cmyk[0] * 100);
            if (cmykaMSlider) cmykaMSlider.value = Math.round(cmyk[1] * 100);
            if (cmykaYSlider) cmykaYSlider.value = Math.round(cmyk[2] * 100);
            if (cmykaKSlider) cmykaKSlider.value = Math.round(cmyk[3] * 100);
            var cVal = U.$('#cmyka-c-value'); if (cVal && cmykaCSlider) cVal.value = cmykaCSlider.value;
            var mVal = U.$('#cmyka-m-value'); if (mVal && cmykaMSlider) mVal.value = cmykaMSlider.value;
            var yVal = U.$('#cmyka-y-value'); if (yVal && cmykaYSlider) yVal.value = cmykaYSlider.value;
            var kVal = U.$('#cmyka-k-value'); if (kVal && cmykaKSlider) kVal.value = cmykaKSlider.value;
        }

        if (skipMode !== 'oklab') {
            var lab = U.rgbToOklab(rgb[0], rgb[1], rgb[2]);
            if (labLSlider) labLSlider.value = (lab[0] * 100).toFixed(1);
            if (labASlider) labASlider.value = (lab[1] * 100).toFixed(1);
            if (labBSlider) labBSlider.value = (lab[2] * 100).toFixed(1);
            var labLVal = U.$('#oklab-l-value'); if (labLVal && labLSlider) labLVal.value = labLSlider.value;
            var labAVal = U.$('#oklab-a-value'); if (labAVal && labASlider) labAVal.value = labASlider.value;
            var labBVal = U.$('#oklab-b-value'); if (labBVal && labBSlider) labBVal.value = labBSlider.value;
        }

        if (skipMode !== 'oklch') {
            var lch = U.rgbToOklch(rgb[0], rgb[1], rgb[2]);
            if (lchLSlider) lchLSlider.value = (lch[0] * 100).toFixed(1);
            if (lchCSlider) lchCSlider.value = Math.min(40, lch[1] * 100).toFixed(1);
            if (lchHSlider) lchHSlider.value = Number(lch[2]).toFixed(1);
            var lchLVal = U.$('#oklch-l-value');
            if (lchLVal && lchLSlider && document.activeElement !== lchLVal) lchLVal.value = lchLSlider.value;
            var lchCVal = U.$('#oklch-c-value');
            if (lchCVal && lchCSlider && document.activeElement !== lchCVal) lchCVal.value = lchCSlider.value;
            var lchHVal = U.$('#oklch-h-value');
            if (lchHVal && lchHSlider && document.activeElement !== lchHVal) lchHVal.value = lchHSlider.value;
        }

        var alphaValue = U.$('#alpha-slider-value');
        if (alphaValue && alphaSlider) alphaValue.value = alphaSlider.value;
        if (hexInput && !options.skipHexInput) hexInput.value = hex;
        this.updateColorModeUI();
    };

    PixelArtStudio.prototype.setupPaletteControls = function () {
        var self = this;
        U.$$('.palette-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                self.setPaletteTab(tab.dataset.paletteTab);
            });
        });
        this.bind('palette-select', 'change', function (e) {
            self.activePaletteKey = e.target.value;
            self.loadPalette(e.target.value);
        });
        this.bind('palette-gallery-preview', 'click', function () {
            self.openPaletteGallery();
        });
        this.bind('palette-lab-open', 'click', function () {
            self.openPaletteLab();
        });
        U.$$('.palette-gallery-view-button').forEach(function (button) {
            button.addEventListener('click', function () {
                self.setPaletteGalleryView(button.dataset.galleryView);
            });
        });
        U.$$('.palette-gallery-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                self.setPaletteGalleryTab(parseInt(tab.dataset.galleryTab, 10));
            });
        });
        U.$$('.palette-gallery-select').forEach(function (select) {
            select.addEventListener('change', function () {
                var slot = parseInt(select.id.replace('palette-gallery-select-', ''), 10);
                if (!isFinite(slot)) return;
                self.paletteGallerySelections[slot] = select.value;
                self.renderPaletteGalleryCard(slot);
            });
        });
        this.bind('palette-gallery-search-input', 'input', function (event) {
            self.paletteGallerySearch = event.target.value || '';
            self.renderPaletteGallery();
        });
        this.bind('palette-gallery-search-clear', 'click', function () {
            var input = U.$('#palette-gallery-search-input');
            if (!input) return;
            input.value = '';
            self.paletteGallerySearch = '';
            self.renderPaletteGallery();
            input.focus();
        });
        U.$$('.palette-gallery-card-select').forEach(function (button) {
            button.addEventListener('click', function () {
                var slot = parseInt(button.dataset.gallerySlot, 10);
                if (isFinite(slot)) self.selectPaletteFromGallery(slot);
            });
        });
        this.bind('palette-gallery-select-current', 'click', function () {
            self.selectPaletteFromGallery(self.paletteGalleryTab);
        });
        U.$$('.palette-gallery-zoom-button').forEach(function (button) {
            button.addEventListener('click', function () {
                var slot = parseInt(button.dataset.gallerySlot, 10);
                if (!isFinite(slot)) return;
                var action = button.dataset.galleryZoom;
                if (action === 'reset') self.resetPaletteGalleryViewport(slot);
                else self.adjustPaletteGalleryZoom(slot, action === 'in' ? 1.25 : 0.8);
            });
        });
        U.$$('.palette-gallery-viewport').forEach(function (viewport) {
            viewport.addEventListener('pointerdown', function (event) {
                self.onPaletteGalleryPointerDown(viewport, event);
            });
            viewport.addEventListener('pointermove', function (event) {
                self.onPaletteGalleryPointerMove(viewport, event);
            });
            viewport.addEventListener('pointerup', function (event) {
                self.onPaletteGalleryPointerUp(viewport, event);
            });
            viewport.addEventListener('pointercancel', function (event) {
                self.onPaletteGalleryPointerUp(viewport, event);
            });
            viewport.addEventListener('wheel', function (event) {
                event.preventDefault();
                var slot = parseInt(viewport.dataset.gallerySlot, 10);
                if (!isFinite(slot)) return;
                self.adjustPaletteGalleryZoom(slot, event.deltaY < 0 ? 1.12 : 0.89);
            }, { passive: false });
            viewport.addEventListener('contextmenu', function (event) {
                event.preventDefault();
            });
            viewport.addEventListener('keydown', function (event) {
                var slot = parseInt(viewport.dataset.gallerySlot, 10);
                if (!isFinite(slot)) return;
                if (event.key === '+' || event.key === '=') {
                    event.preventDefault();
                    self.adjustPaletteGalleryZoom(slot, 1.25);
                } else if (event.key === '-' || event.key === '_') {
                    event.preventDefault();
                    self.adjustPaletteGalleryZoom(slot, 0.8);
                } else if (event.key === '0') {
                    event.preventDefault();
                    self.resetPaletteGalleryViewport(slot);
                }
            });
        });
        window.addEventListener('resize', function () {
            if (!self.paletteGallerySource) return;
            var modal = U.$('#palette-gallery-modal');
            if (!modal || !modal.classList.contains('show')) return;
            for (var slot = 0; slot < 4; slot++) self.updatePaletteGalleryViewport(slot);
        });
        window.addEventListener('resize', function () {
            var modal = U.$('#palette-lab-modal');
            if (!self.paletteLabState || !modal || !modal.classList.contains('show')) return;
            self.updatePaletteLabViewport();
        });
        this.bind('save-palette', 'click', function () { self.savePalette(); });
        this.bind('manage-palette', 'click', function () { self.openPaletteManager(); });
        this.bind('load-palette', 'click', function () {
            var inp = U.$('#import-palette'); if (inp) inp.click();
        });
        // Clear before opening the native picker as well as after change.
        // This lets Safari/iOS select the same file again after an import
        // error or after replacing the file on disk.
        this.bind('import-palette', 'click', function (e) {
            e.target.value = '';
        });
        this.bind('extract-palette', 'click', function () { self.extractPalette(); });
        this.bind('replace-ramp-keys', 'click', function () { self.replaceRampKeysWithPalette(); });
        this.bind('color-harmony-open', 'click', function () { self.openColorHarmonyModal(); });
        this.bind('harmony-key-color', 'input', function (event) {
            self.syncHarmonyKeyControls(event.target.value);
        });
        this.bind('harmony-type', 'change', function () { self.updateHarmonyPreview(); });
        ['harmony-h', 'harmony-l', 'harmony-c'].forEach(function (id) {
            self.bind(id, 'input', function () { self.updateHarmonyKeyFromSliders(); });
        });
        this.bind('harmony-random-key', 'click', function () { self.randomizeHarmonyKey(); });
        this.bind('harmony-create-palette', 'click', function () { self.createHarmonyPalette(); });
        this.bind('harmony-replace-ramp', 'click', function () { self.replaceRampKeysWithHarmony(); });
        this.bind('shape-palette', 'click', function () { self.openPaletteShapeModal(); });
        this.bind('palette-shape-confirm', 'click', function () { self.applyPaletteShape(); });
        this.bind('palette-shape-reset', 'click', function () { self.resetPaletteShapeRanges(); });
        U.$$('[data-palette-shape-add]').forEach(function (button) {
            button.addEventListener('click', function () {
                self.addPaletteShapeRange(button.dataset.paletteShapeAdd);
            });
        });
        U.$$('.palette-shape-range-list').forEach(function (container) {
            container.addEventListener('input', function (event) {
                if (event.target.matches('[data-palette-shape-range-field]')) {
                    self.updatePaletteShapeRange(event.target, false);
                }
            });
            container.addEventListener('change', function (event) {
                if (event.target.matches('[data-palette-shape-range-field]')) {
                    self.updatePaletteShapeRange(event.target, true);
                }
            });
            container.addEventListener('click', function (event) {
                var remove = event.target.closest('[data-palette-shape-remove]');
                if (!remove) return;
                self.removePaletteShapeRange(remove.dataset.paletteShapeRemove, parseInt(remove.dataset.paletteShapeIndex, 10));
            });
        });
        this.bind('clear-palette', 'click', function () { self.clearPalette(); });
        this.bind('add-color-to-palette', 'click', function () { self.addCurrentColorToPalette(); });
        this.bind('add-color-to-ramp', 'click', function () { self.addCurrentColorToRamp(); });
        this.bind('apply-palette', 'click', function () { self.openApplyPaletteModal(); });
        this.bind('replace-color', 'click', function () { self.openReplaceColorModal(); });
        this.bind('palette-lab-add-blend', 'click', function () { self.addPaletteLabLayer('blend'); });
        this.bind('palette-lab-add-adjust', 'click', function () { self.addPaletteLabLayer('adjust'); });
        this.bind('palette-lab-reset', 'click', function () { self.resetPaletteLabLayers(); });
        this.bind('palette-lab-apply', 'click', function () { self.applyPaletteLab(); });
        this.bind('palette-lab-zoom-out', 'click', function () { self.adjustPaletteLabZoom(0.8); });
        this.bind('palette-lab-zoom-reset', 'click', function () { self.resetPaletteLabViewport(); });
        this.bind('palette-lab-zoom-in', 'click', function () { self.adjustPaletteLabZoom(1.25); });
        this.bind('palette-lab-zoom-level', 'change', function (event) {
            self.setPaletteLabZoomFromInput(event.target.value);
        });
        this.bind('palette-lab-zoom-level', 'keydown', function (event) {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            self.setPaletteLabZoomFromInput(event.target.value);
            event.target.blur();
        });
        var paletteLabViewport = U.$('#palette-lab-image-viewport');
        if (paletteLabViewport) {
            paletteLabViewport.addEventListener('pointerdown', function (event) {
                self.onPaletteLabPointerDown(paletteLabViewport, event);
            });
            paletteLabViewport.addEventListener('pointermove', function (event) {
                self.onPaletteLabPointerMove(paletteLabViewport, event);
            });
            paletteLabViewport.addEventListener('pointerup', function (event) {
                self.onPaletteLabPointerUp(paletteLabViewport, event);
            });
            paletteLabViewport.addEventListener('pointercancel', function (event) {
                self.onPaletteLabPointerUp(paletteLabViewport, event);
            });
            paletteLabViewport.addEventListener('wheel', function (event) {
                if (!self.paletteLabState) return;
                event.preventDefault();
                self.adjustPaletteLabZoom(event.deltaY < 0 ? 1.12 : 0.89);
            }, { passive: false });
            paletteLabViewport.addEventListener('contextmenu', function (event) {
                event.preventDefault();
            });
            paletteLabViewport.addEventListener('keydown', function (event) {
                if (event.key === '+' || event.key === '=') {
                    event.preventDefault();
                    self.adjustPaletteLabZoom(1.25);
                } else if (event.key === '-' || event.key === '_') {
                    event.preventDefault();
                    self.adjustPaletteLabZoom(0.8);
                } else if (event.key === '0') {
                    event.preventDefault();
                    self.resetPaletteLabViewport();
                }
            });
        }
        U.$$('.palette-lab-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                self.setPaletteLabPreview(tab.dataset.paletteLabPreview);
            });
        });
        this.bind('ramp-key-count', 'change', function (e) {
            self.setRampKeyCount(parseInt(e.target.value, 10));
        });
        this.bind('ramp-intermediate-count', 'change', function (e) {
            self.rampIntermediateCount = U.clamp(parseInt(e.target.value, 10) || 0, 0, 8);
            e.target.value = self.rampIntermediateCount;
            self.updateRampUI();
        });
        this.bind('ramp-space', 'change', function () { self.updateRampUI(); });
        this.bind('ramp-use-gradient', 'click', function () { self.useRampAsGradient(); });
        this.bind('ramp-add-palette', 'click', function () { self.addRampToPalette(); });
        this.bind('ramp-replace-palette', 'click', function () { self.replacePaletteWithRamp(); });
        this.bind('ramp-export-palette', 'click', function () { self.exportRampPalette(); });
        this.bind('toggle-color-targeting', 'click', function () {
            self.setColorTargetingEnabled(!self.colorTargetingEnabled);
        });
        this.bind('pick-effect-color', 'click', function () {
            self.toggleColorTargetPicker();
        });
        this.bind('clear-effect-colors', 'click', function () {
            if (!self.effectColors.length) return;
            self.effectColors = [];
            self.colorTargetingEnabled = false;
            self.renderEffectColors();
            self.showToast('Target colors cleared', 'info');
        });
        this.bind('palette-remove-color', 'click', function () {
            var context = self.paletteContext;
            self.closePaletteContextMenu();
            if (context) self.removePaletteColor(context.paletteKey, context.color);
        });
        ['left', 'right', 'beginning', 'end'].forEach(function (direction) {
            self.bind('palette-move-' + direction, 'click', function () {
                var context = self.paletteContext;
                self.closePaletteContextMenu();
                if (context) self.movePaletteColor(context.paletteKey, context.color, context.index, direction);
            });
        });
        document.addEventListener('pointerdown', function (e) {
            var menu = U.$('#palette-context-menu');
            if (menu && !menu.contains(e.target)) self.closePaletteContextMenu();
        });
    };
