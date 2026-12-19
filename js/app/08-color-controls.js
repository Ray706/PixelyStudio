/* Pixely Studio: color controls. Part 8 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.setupSymmetryControls = function () {
        var self = this;
        U.$$('.symmetry-btn').forEach(function (b) {
            b.addEventListener('click', function () {
                U.$$('.symmetry-btn').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                self.symmetryMode = b.dataset.symmetry;
            });
        });
    };

    PixelArtStudio.prototype.setupColorControls = function () {
        var self = this;
        this.bind('color-picker', 'input', function (e) { self.setPrimaryColor(e.target.value); });
        document.addEventListener('pointerdown', function (e) {
            var target = e.target;
            if (target && target.matches && target.matches('input[type="color"]')) {
                self.prepareNativeColorPicker(target);
            }
        });
        this.bind('primary-color', 'click', function () {
            var cp = U.$('#color-picker');
            if (cp) {
                self.prepareNativeColorPicker(cp);
                cp.click();
            }
        });
        // Secondary color swatch opens a dedicated secondary picker
        var sc = U.$('#secondary-color');
        if (sc) {
            var secPicker = U.$('#secondary-color-picker');
            if (secPicker) {
                secPicker.addEventListener('input', function (e) {
                    self.setSecondaryColor(e.target.value);
                });
            }
            sc.addEventListener('click', function () {
                if (secPicker) {
                    self.prepareNativeColorPicker(secPicker);
                    secPicker.click();
                }
            });
        }
        this.bind('swap-colors', 'click', function () { self.swapColors(); });

        // Color mode sliders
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
        var modeSelect = U.$('#color-mode');
        var clampCheckbox = U.$('#clamp-color-sliders');
        var hexInput = U.$('#hex-input');
        var alphaSlider = U.$('#alpha-slider');

        if (clampCheckbox) {
            clampCheckbox.checked = !!self.clampColorSliders;
            clampCheckbox.addEventListener('change', function (e) {
                self.clampColorSliders = !!e.target.checked;
            });
        }

        if (modeSelect) {
            modeSelect.addEventListener('change', function (e) {
                self.colorMode = e.target.value === 'oklab' || e.target.value === 'oklch' ||
                    e.target.value === 'hsla' || e.target.value === 'rgba' ||
                    e.target.value === 'cmyka' ? e.target.value : 'hsv';
                self.updateColorModeUI();
                self.syncColorSliders(self.primaryColor);
            });
        }
        if (hSlider && sSlider && vSlider) {
            var updateFromHSV = function () {
                var rgb = U.hsvToRgb(parseFloat(hSlider.value), parseFloat(sSlider.value) / 100, parseFloat(vSlider.value) / 100);
                self.setPrimaryColor(U.rgbToHex(rgb[0], rgb[1], rgb[2]), { fromMode: 'hsv' });
            };
            [hSlider, sSlider, vSlider].forEach(function (sl) {
                sl.addEventListener('input', updateFromHSV);
            });
        }
        if (hslHSlider && hslSSlider && hslLSlider) {
            var updateFromHSLA = function () {
                var rgb = U.hslToRgb(
                    parseFloat(hslHSlider.value),
                    parseFloat(hslSSlider.value) / 100,
                    parseFloat(hslLSlider.value) / 100
                );
                self.setPrimaryColor(U.rgbToHex(rgb[0], rgb[1], rgb[2]), { fromMode: 'hsla' });
            };
            [hslHSlider, hslSSlider, hslLSlider].forEach(function (sl) {
                sl.addEventListener('input', updateFromHSLA);
            });
        }
        if (rgbaRSlider && rgbaGSlider && rgbaBSlider) {
            var updateFromRGBA = function () {
                self.setPrimaryColor(U.rgbToHex(
                    parseInt(rgbaRSlider.value, 10),
                    parseInt(rgbaGSlider.value, 10),
                    parseInt(rgbaBSlider.value, 10)
                ), { fromMode: 'rgba' });
            };
            [rgbaRSlider, rgbaGSlider, rgbaBSlider].forEach(function (sl) {
                sl.addEventListener('input', updateFromRGBA);
            });
        }
        if (cmykaCSlider && cmykaMSlider && cmykaYSlider && cmykaKSlider) {
            var updateFromCMYKA = function () {
                var rgb = U.cmykToRgb(
                    parseFloat(cmykaCSlider.value) / 100,
                    parseFloat(cmykaMSlider.value) / 100,
                    parseFloat(cmykaYSlider.value) / 100,
                    parseFloat(cmykaKSlider.value) / 100
                );
                self.setPrimaryColor(U.rgbToHex(rgb[0], rgb[1], rgb[2]), { fromMode: 'cmyka' });
            };
            [cmykaCSlider, cmykaMSlider, cmykaYSlider, cmykaKSlider].forEach(function (sl) {
                sl.addEventListener('input', updateFromCMYKA);
            });
        }
        if (labLSlider && labASlider && labBSlider) {
            var updateFromOKLab = function () {
                var rgb = U.oklabToRgb(
                    parseFloat(labLSlider.value) / 100,
                    parseFloat(labASlider.value) / 100,
                    parseFloat(labBSlider.value) / 100,
                    true
                );
                self.setPrimaryColor(U.rgbToHex(rgb[0], rgb[1], rgb[2]), { fromMode: 'oklab' });
            };
            [labLSlider, labASlider, labBSlider].forEach(function (sl) {
                sl.addEventListener('input', updateFromOKLab);
            });
        }
        if (lchLSlider && lchCSlider && lchHSlider) {
            var updateFromOKLCH = function () {
                var rgb = U.oklchToRgb(
                    parseFloat(lchLSlider.value) / 100,
                    parseFloat(lchCSlider.value) / 100,
                    parseFloat(lchHSlider.value)
                );
                self.setPrimaryColor(U.rgbToHex(rgb[0], rgb[1], rgb[2]), { fromMode: 'oklch' });
            };
            [lchLSlider, lchCSlider, lchHSlider].forEach(function (sl) {
                sl.addEventListener('input', updateFromOKLCH);
            });
        }
        if (hexInput) {
            hexInput.addEventListener('change', function (e) {
                var v = e.target.value.trim();
                if (/^#?[0-9a-fA-F]{6}$/.test(v)) {
                    if (v[0] !== '#') v = '#' + v;
                    self.setPrimaryColor(v.toLowerCase());
                } else {
                    e.target.value = self.primaryColor;
                }
            });
        }
        if (alphaSlider) {
            alphaSlider.addEventListener('input', function (e) {
                self.brushOpacity = parseInt(e.target.value, 10);
                var v = U.$('#opacity-value'); if (v) v.textContent = self.brushOpacity;
                var bo = U.$('#brush-opacity'); if (bo) bo.value = self.brushOpacity;
            });
        }
        var bindTypedSliderValue = function (range, valueInput) {
            if (!range || !valueInput) return;
            var min = parseFloat(range.min);
            var max = parseFloat(range.max);
            var updatingRangeFromTypedValue = false;
            var syncValueInput = function () {
                // Keep an in-progress decimal (for example, "12.") intact.
                // The range input's input event is synchronous and would
                // otherwise replace it with the parsed integer before the
                // next digit can be entered.
                if (updatingRangeFromTypedValue) return;
                valueInput.value = range.value;
            };
            var updateRange = function () {
                if (valueInput.value === '') return;
                var value = parseFloat(valueInput.value);
                if (!isFinite(value)) return;
                updatingRangeFromTypedValue = true;
                try {
                    range.value = U.clamp(value, min, max);
                    range.dispatchEvent(new Event('input'));
                } finally {
                    updatingRangeFromTypedValue = false;
                }
            };
            range.addEventListener('input', syncValueInput);
            range.addEventListener('change', syncValueInput);
            valueInput.addEventListener('input', updateRange);
            valueInput.addEventListener('change', function () {
                if (valueInput.value === '' || !isFinite(parseFloat(valueInput.value))) {
                    syncValueInput();
                    return;
                }
                updateRange();
                syncValueInput();
            });
            syncValueInput();
        };
        [
            [hSlider, U.$('#hsv-h-value')],
            [sSlider, U.$('#hsv-s-value')],
            [vSlider, U.$('#hsv-v-value')],
            [hslHSlider, U.$('#hsla-h-value')],
            [hslSSlider, U.$('#hsla-s-value')],
            [hslLSlider, U.$('#hsla-l-value')],
            [rgbaRSlider, U.$('#rgba-r-value')],
            [rgbaGSlider, U.$('#rgba-g-value')],
            [rgbaBSlider, U.$('#rgba-b-value')],
            [cmykaCSlider, U.$('#cmyka-c-value')],
            [cmykaMSlider, U.$('#cmyka-m-value')],
            [cmykaYSlider, U.$('#cmyka-y-value')],
            [cmykaKSlider, U.$('#cmyka-k-value')],
            [labLSlider, U.$('#oklab-l-value')],
            [labASlider, U.$('#oklab-a-value')],
            [labBSlider, U.$('#oklab-b-value')],
            [lchLSlider, U.$('#oklch-l-value')],
            [lchCSlider, U.$('#oklch-c-value')],
            [lchHSlider, U.$('#oklch-h-value')],
            [alphaSlider, U.$('#alpha-slider-value')]
        ].forEach(function (pair) {
            bindTypedSliderValue(pair[0], pair[1]);
        });
        this.updateColorModeUI();
    };

    PixelArtStudio.prototype._syncHSVSliders = function (hex) {
        this.syncColorSliders(hex);
    };

    PixelArtStudio.prototype.updateColorModeUI = function () {
        var mode = this.colorMode === 'oklab' || this.colorMode === 'oklch' || this.colorMode === 'hsla' ||
            this.colorMode === 'rgba' || this.colorMode === 'cmyka' ? this.colorMode : 'hsv';
        var modeSelect = U.$('#color-mode');
        var hsvControls = U.$('#hsv-controls');
        var hslaControls = U.$('#hsla-controls');
        var rgbaControls = U.$('#rgba-controls');
        var cmykaControls = U.$('#cmyka-controls');
        var oklabControls = U.$('#oklab-controls');
        var oklchControls = U.$('#oklch-controls');
        var badge = U.$('#color-space-badge');
        var clampCheckbox = U.$('#clamp-color-sliders');
        if (clampCheckbox) clampCheckbox.checked = !!this.clampColorSliders;
        [
            { element: hsvControls, mode: 'hsv' },
            { element: hslaControls, mode: 'hsla' },
            { element: rgbaControls, mode: 'rgba' },
            { element: cmykaControls, mode: 'cmyka' },
            { element: oklabControls, mode: 'oklab' },
            { element: oklchControls, mode: 'oklch' }
        ].forEach(function (group) {
            if (!group.element) return;
            var visible = group.mode === mode;
            group.element.hidden = !visible;
            group.element.classList.toggle('mode-hidden', !visible);
            group.element.setAttribute('aria-hidden', visible ? 'false' : 'true');
        });
        if (modeSelect) modeSelect.value = mode;
        if (badge) {
            badge.textContent = mode === 'oklab' ? 'Lightness · a (Green-Red) · b (Blue-Yellow) · Alpha' :
                (mode === 'oklch' ? 'Lightness · Chroma · Hue · Alpha' :
                    (mode === 'hsla' ? 'Hue · Saturation · Lightness · Alpha' :
                        (mode === 'rgba' ? 'Red · Green · Blue · Alpha' :
                            (mode === 'cmyka' ? 'Cyan · Magenta · Yellow · Key · Alpha' : 'Hue · Saturation · Value · Alpha'))));
        }
    };
