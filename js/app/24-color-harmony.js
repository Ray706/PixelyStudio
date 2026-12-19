/* Pixely Studio: color harmony. Part 24 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.updatePaletteShapeSummary = function () {
        var summary = U.$('#palette-shape-summary');
        var session = this.paletteShapeSession;
        if (!summary || !session) return;
        var palette = this.getPaletteForKey(session.paletteKey);
        var result = this.getPaletteShapeResult(palette);
        if (!result.total) {
            summary.textContent = 'The current palette has no colors to shape.';
            summary.classList.remove('warning');
            return;
        }
        summary.textContent = result.changed + ' of ' + result.total +
            ' palette colors will change with these ranges.';
        if (result.duplicateGroups.length) {
            summary.textContent += ' Warning: ' + result.duplicateGroups.length +
                ' new duplicate color group' + (result.duplicateGroups.length === 1 ? '' : 's') +
                ' will be created.';
            summary.classList.add('warning');
        } else {
            summary.classList.remove('warning');
        }
    };

    PixelArtStudio.prototype.openColorHarmonyModal = function () {
        var harmonyType = U.$('#harmony-type');
        if (harmonyType) harmonyType.value = 'complementary';
        var keyColor = /^#[0-9a-f]{6}$/i.test(String(this.primaryColor || ''))
            ? this.primaryColor
            : '#000000';
        this.syncHarmonyKeyControls(keyColor);
        this.openModal('color-harmony-modal');
    };

    PixelArtStudio.prototype.syncHarmonyKeyControls = function (hex) {
        if (!/^#[0-9a-f]{6}$/i.test(String(hex || ''))) return;
        hex = hex.toLowerCase();
        var keyInput = U.$('#harmony-key-color');
        if (keyInput) keyInput.value = hex;

        var rgb = U.hexToRgb(hex);
        var lch = U.rgbToOklch(rgb[0], rgb[1], rgb[2]);
        var hue = U.$('#harmony-h');
        var lightness = U.$('#harmony-l');
        var chroma = U.$('#harmony-c');
        if (hue) hue.value = Math.round(lch[2]) % 360;
        if (lightness) lightness.value = (lch[0] * 100).toFixed(1);
        if (chroma) chroma.value = (lch[1] * 100).toFixed(1);
        this.updateHarmonySliderReadouts();
        this.updateHarmonyPreview();
    };

    PixelArtStudio.prototype.updateHarmonySliderReadouts = function () {
        var hue = U.$('#harmony-h');
        var lightness = U.$('#harmony-l');
        var chroma = U.$('#harmony-c');
        var hueValue = U.$('#harmony-h-value');
        var lightnessValue = U.$('#harmony-l-value');
        var chromaValue = U.$('#harmony-c-value');
        if (hueValue && hue) hueValue.textContent = Math.round(Number(hue.value) || 0) + '°';
        if (lightnessValue && lightness) {
            lightnessValue.textContent = (Number(lightness.value) || 0).toFixed(1) + '%';
        }
        if (chromaValue && chroma) {
            chromaValue.textContent = ((Number(chroma.value) || 0) / 100).toFixed(3);
        }
    };

    PixelArtStudio.prototype.updateHarmonyKeyFromSliders = function () {
        var hue = U.$('#harmony-h');
        var lightness = U.$('#harmony-l');
        var chroma = U.$('#harmony-c');
        if (!hue || !lightness || !chroma) return;
        this.updateHarmonySliderReadouts();
        var rgb = U.oklchToRgb(
            U.clamp((Number(lightness.value) || 0) / 100, 0, 1),
            U.clamp((Number(chroma.value) || 0) / 100, 0, 0.4),
            U.clamp(Number(hue.value) || 0, 0, 359)
        );
        var keyInput = U.$('#harmony-key-color');
        if (keyInput) keyInput.value = U.rgbToHex(rgb[0], rgb[1], rgb[2]);
        this.updateHarmonyPreview();
    };

    PixelArtStudio.prototype.randomizeHarmonyKey = function () {
        var hue = Math.random() * 360;
        var lightness = 0.3 + Math.random() * 0.5;
        var chroma = 0.1 + Math.random() * 0.12;
        var rgb = U.oklchToRgb(lightness, chroma, hue);
        this.syncHarmonyKeyControls(U.rgbToHex(rgb[0], rgb[1], rgb[2]));
    };

    PixelArtStudio.prototype.updateHarmonyPreview = function () {
        var typeInput = U.$('#harmony-type');
        var keyInput = U.$('#harmony-key-color');
        var hueInput = U.$('#harmony-h');
        var lightnessInput = U.$('#harmony-l');
        var chromaInput = U.$('#harmony-c');
        var preview = U.$('#harmony-preview');
        if (!typeInput || !keyInput || !hueInput || !lightnessInput || !chromaInput || !preview) {
            return [];
        }

        var type = typeInput.value;
        var keyHex = keyInput.value.toLowerCase();
        var hue = Number(hueInput.value) || 0;
        var lightness = U.clamp((Number(lightnessInput.value) || 0) / 100, 0, 1);
        var chroma = U.clamp((Number(chromaInput.value) || 0) / 100, 0, 0.4);
        var hueOffsets = {
            complementary: [0, 180],
            analogous: [-30, 0, 30],
            triadic: [0, 120, 240],
            tetradic: [0, 90, 180, 270],
            'split-complementary': [0, 150, 210]
        };
        var colors = [];
        var addColor = function (color) {
            color = color.toLowerCase();
            if (colors.indexOf(color) < 0) colors.push(color);
        };

        if (type === 'monochromatic') {
            var darkerRange = Math.min(0.28, lightness);
            var lighterRange = Math.min(0.28, 1 - lightness);
            var lightnessSteps = [
                lightness - darkerRange,
                lightness - darkerRange * 0.5,
                lightness,
                lightness + lighterRange * 0.5,
                lightness + lighterRange
            ];
            lightnessSteps.forEach(function (step) {
                if (Math.abs(step - lightness) < 0.0001) {
                    addColor(keyHex);
                    return;
                }
                var rgb = U.oklchToRgb(step, chroma, hue);
                addColor(U.rgbToHex(rgb[0], rgb[1], rgb[2]));
            });
        } else {
            (hueOffsets[type] || hueOffsets.complementary).forEach(function (offset) {
                if (offset === 0) {
                    addColor(keyHex);
                    return;
                }
                // Give neutral seeds useful hue relationships, and keep the
                // rotated colors visible when the seed is almost black/white.
                var companionChroma = chroma < 0.015 ? 0.1 : chroma;
                var companionLightness = U.clamp(lightness, 0.12, 0.88);
                var rgb = U.oklchToRgb(
                    companionLightness,
                    companionChroma,
                    hue + offset
                );
                addColor(U.rgbToHex(rgb[0], rgb[1], rgb[2]));
            });
        }

        this.harmonyColors = colors;
        U.clearChildren(preview);
        colors.forEach(function (color, index) {
            var item = document.createElement('div');
            item.className = 'harmony-color';
            item.setAttribute('role', 'listitem');
            item.setAttribute('aria-label', 'Harmony color ' + (index + 1) + ', ' + color.toUpperCase());
            var swatch = document.createElement('div');
            swatch.className = 'harmony-color-swatch';
            swatch.style.backgroundColor = color;
            swatch.setAttribute('aria-hidden', 'true');
            var label = document.createElement('span');
            label.textContent = color.toUpperCase();
            item.appendChild(swatch);
            item.appendChild(label);
            preview.appendChild(item);
        });
        var count = U.$('#harmony-result-count');
        if (count) count.textContent = colors.length + ' color' + (colors.length === 1 ? '' : 's');
        this.updateHarmonySliderReadouts();
        return this.harmonyColors;
    };

    PixelArtStudio.prototype.createHarmonyPalette = function () {
        var colors = this.updateHarmonyPreview();
        if (!colors.length) {
            this.showToast('No harmony colors are available', 'warning');
            return;
        }
        var typeInput = U.$('#harmony-type');
        var option = typeInput && typeInput.options[typeInput.selectedIndex];
        var name = (option ? option.textContent : 'Color') + ' Harmony';
        var key = 'harmony_' + Date.now();
        var suffix = 1;
        while (this.customPalettes[key]) key = 'harmony_' + Date.now() + '_' + suffix++;
        this.customPalettes[key] = { name: name, colors: colors.slice() };
        this.populatePaletteSelect();
        this.setSelect(U.$('#palette-select'), key);
        this.loadPalette(key);
        this.persistCustomPalettes();
        this.closeModal('color-harmony-modal');
        this.setPaletteTab('palette');
        var paletteSelect = U.$('#palette-select');
        if (paletteSelect) paletteSelect.focus();
        this.showToast('Created "' + name + '" palette', 'success');
    };

    PixelArtStudio.prototype.replaceRampKeysWithHarmony = function () {
        var colors = this.updateHarmonyPreview();
        if (colors.length < RAMP_MIN_KEY_COLORS) {
            this.showToast('This harmony needs at least 2 distinct colors to replace ramp keys', 'warning');
            return;
        }
        this.rampKeyColors = colors.slice(0, RAMP_MAX_KEY_COLORS);
        this.rampPairStops = {};
        var countInput = U.$('#ramp-key-count');
        if (countInput) countInput.value = String(this.rampKeyColors.length);
        this.updateRampUI();
        this.closeModal('color-harmony-modal');
        this.showToast('Replaced ramp keys with ' + this.rampKeyColors.length + ' harmony colors', 'success');
    };

    PixelArtStudio.prototype.openPaletteShapeModal = function () {
        var palette = this.getPaletteForKey(this.activePaletteKey);
        if (!palette || !Array.isArray(palette.colors)) {
            this.showToast('No palette is selected', 'warning');
            return;
        }
        this.paletteShapeSession = {
            paletteKey: this.activePaletteKey,
            originalRanges: this.clonePaletteShapeRanges(this.paletteShapeRanges),
            applied: false
        };
        var name = U.$('#palette-shape-palette-name');
        if (name) name.textContent = (palette.name || 'Current palette') + ' · ' + palette.colors.length + ' colors';
        this.renderPaletteShapeRanges();
        this.updatePaletteShapeSummary();
        this.openModal('palette-shape-modal');
    };

    PixelArtStudio.prototype.resetPaletteShapeRanges = function () {
        this.paletteShapeRanges = {
            lightness: DEFAULT_PALETTE_SHAPE_LIGHTNESS_RANGES.map(function (range) {
                return { min: range.min, max: range.max, target: range.target };
            }),
            chroma: DEFAULT_PALETTE_SHAPE_CHROMA_RANGES.map(function (range) {
                return { min: range.min, max: range.max, target: range.target };
            })
        };
        this.renderPaletteShapeRanges();
        this.showToast('Shape ranges reset to defaults', 'info');
    };

    PixelArtStudio.prototype.addPaletteShapeRange = function (kind) {
        var ranges = this.paletteShapeRanges[kind];
        if (!ranges) return;
        var isChroma = kind === 'chroma';
        var max = this.getPaletteShapeRangeLimit(kind);
        var last = ranges[ranges.length - 1];
        var min = last ? Math.min(max, last.max) : 0;
        var nextMax = Math.min(max, min + (isChroma ? 0.07 : 0.18));
        ranges.push({
            min: min,
            max: nextMax,
            target: (min + nextMax) / 2
        });
        this.renderPaletteShapeRanges();
        this.updatePaletteShapeSummary();
    };

    PixelArtStudio.prototype.removePaletteShapeRange = function (kind, index) {
        var ranges = this.paletteShapeRanges[kind];
        if (!ranges || index < 0 || index >= ranges.length) return;
        if (ranges.length <= 1) {
            this.showToast('Keep one ' + kind + ' range to continue editing', 'info');
            return;
        }
        ranges.splice(index, 1);
        this.renderPaletteShapeRanges();
        this.updatePaletteShapeSummary();
    };

    PixelArtStudio.prototype.updatePaletteShapeRange = function (input, formatValue) {
        var kind = input.dataset.paletteShapeKind;
        var index = parseInt(input.dataset.paletteShapeIndex, 10);
        var field = input.dataset.paletteShapeRangeField;
        var ranges = this.paletteShapeRanges[kind];
        var range = ranges && ranges[index];
        if (!range || input.value.trim() === '') return;
        var value = Number(input.value);
        if (!isFinite(value)) return;
        var max = this.getPaletteShapeRangeLimit(kind);
        var decimals = kind === 'chroma' ? 3 : 2;
        value = Math.max(0, Math.min(max, value));
        range[field] = value;
        if (range.min > range.max) {
            if (field === 'min') {
                range.max = range.min;
                var maxInput = U.$('[data-palette-shape-range-field="max"][data-palette-shape-kind="' +
                    kind + '"][data-palette-shape-index="' + index + '"]');
                if (maxInput) maxInput.value = range.max.toFixed(decimals);
            }
            if (field === 'max') {
                range.min = range.max;
                var minInput = U.$('[data-palette-shape-range-field="min"][data-palette-shape-kind="' +
                    kind + '"][data-palette-shape-index="' + index + '"]');
                if (minInput) minInput.value = range.min.toFixed(decimals);
            }
        }
        if (formatValue) input.value = value.toFixed(decimals);
        this.updatePaletteShapeSummary();
    };

    PixelArtStudio.prototype.applyPaletteShape = function () {
        var session = this.paletteShapeSession;
        if (!session) return;
        var palette = this.getPaletteForKey(session.paletteKey);
        var result = this.getPaletteShapeResult(palette);
        if (!palette || !result.total) {
            session.applied = true;
            this.closeModal('palette-shape-modal');
            this.paletteShapeSession = null;
            this.showToast('The current palette has no colors to shape', 'warning');
            return;
        }
        if (!result.changed) {
            session.applied = true;
            this.closeModal('palette-shape-modal');
            this.paletteShapeSession = null;
            this.showToast('No palette colors matched a new value', 'info');
            return;
        }
        if (result.duplicateGroups.length &&
            session.duplicateWarningSignature !== result.duplicateSignature) {
            var duplicateDetails = result.duplicateGroups.slice(0, 4).map(function (group) {
                return group.color + ' (' + group.count + ' entries)';
            }).join(', ');
            if (result.duplicateGroups.length > 4) {
                duplicateDetails += ', and ' + (result.duplicateGroups.length - 4) + ' more';
            }
            var duplicateWarning = 'These ranges will create ' +
                result.duplicateGroups.length + ' new duplicate color group' +
                (result.duplicateGroups.length === 1 ? '' : 's') +
                ' in the palette';
            if (duplicateDetails) duplicateWarning += ': ' + duplicateDetails;
            duplicateWarning += '. Continue?';
            if (!window.confirm(duplicateWarning)) return;
            session.duplicateWarningSignature = result.duplicateSignature;
        }

        var editable = this.ensureEditablePalette(session.paletteKey);
        this.replacePaletteColors(editable.palette, result.colors, true);
        this.activePaletteKey = editable.key;
        this.loadPalette(editable.key);
        this.persistCustomPalettes();
        session.applied = true;
        this.closeModal('palette-shape-modal');
        this.paletteShapeSession = null;
        this.showToast('Adjusted ' + result.changed + ' colors in ' + editable.palette.name, 'success');
    };

    PixelArtStudio.prototype.getPaletteGroupLayout = function (palette) {
        var layout = palette && palette.groupLayout;
        return layout === 'rows' || layout === 'columns' ? layout : 'flat';
    };
