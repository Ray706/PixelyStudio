/* Pixely Studio: palette lab. Part 22 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.addPaletteLabLayer = function (type) {
        if (!this.paletteLabState) return;
        this.paletteLabState.layers.push(this.createPaletteLabLayer(type));
        this.paletteLabState.selectedLayer = this.paletteLabState.layers.length - 1;
        this.renderPaletteLab();
    };

    PixelArtStudio.prototype.resetPaletteLabLayers = function () {
        if (!this.paletteLabState || !this.paletteLabState.layers.length) return;
        this.paletteLabState.layers = [];
        this.paletteLabState.selectedLayer = -1;
        this.renderPaletteLab();
    };

    PixelArtStudio.prototype.paletteLabBlendChannel = function (base, overlay, mode) {
        var dodge = overlay >= 1 ? 1 : Math.min(1, base / Math.max(0.0001, 1 - overlay));
        var burn = overlay <= 0 ? 0 : 1 - Math.min(1, (1 - base) / overlay);
        switch (mode) {
            case 'darken': return Math.min(base, overlay);
            case 'multiply': return base * overlay;
            case 'color-burn': return burn;
            case 'linear-burn': return Math.max(0, base + overlay - 1);
            case 'lighten': return Math.max(base, overlay);
            case 'screen': return 1 - (1 - base) * (1 - overlay);
            case 'color-dodge': return dodge;
            case 'linear-dodge': return Math.min(1, base + overlay);
            case 'overlay': return base < 0.5 ? 2 * base * overlay : 1 - 2 * (1 - base) * (1 - overlay);
            case 'soft-light':
                return overlay <= 0.5
                    ? base - (1 - 2 * overlay) * base * (1 - base)
                    : base + (2 * overlay - 1) * (Math.sqrt(Math.max(0, base)) - base);
            case 'hard-light': return overlay < 0.5 ? 2 * base * overlay : 1 - 2 * (1 - base) * (1 - overlay);
            case 'vivid-light':
                return overlay < 0.5
                    ? 1 - Math.min(1, (1 - base) / Math.max(0.0001, 2 * overlay))
                    : Math.min(1, base / Math.max(0.0001, 2 * (1 - overlay)));
            case 'linear-light': return Math.max(0, Math.min(1, base + 2 * overlay - 1));
            case 'pin-light': return overlay < 0.5 ? Math.min(base, 2 * overlay) : Math.max(base, 2 * (overlay - 0.5));
            case 'difference': return Math.abs(base - overlay);
            case 'exclusion': return base + overlay - 2 * base * overlay;
            case 'normal':
            default: return overlay;
        }
    };

    PixelArtStudio.prototype.paletteLabApplyBlend = function (baseRgb, overlayRgb, mode, strength) {
        var base = { r: baseRgb[0] / 255, g: baseRgb[1] / 255, b: baseRgb[2] / 255 };
        var overlay = { r: overlayRgb[0] / 255, g: overlayRgb[1] / 255, b: overlayRgb[2] / 255 };
        var blended;
        if (mode === 'hue' || mode === 'saturation' || mode === 'color' || mode === 'luminosity') {
            var baseHsl = U.rgbToHsl(baseRgb[0], baseRgb[1], baseRgb[2]);
            var overlayHsl = U.rgbToHsl(overlayRgb[0], overlayRgb[1], overlayRgb[2]);
            var hsl = baseHsl.slice();
            if (mode === 'hue') hsl[0] = overlayHsl[0];
            if (mode === 'saturation') hsl[1] = overlayHsl[1];
            if (mode === 'color') { hsl[0] = overlayHsl[0]; hsl[1] = overlayHsl[1]; }
            if (mode === 'luminosity') hsl[2] = overlayHsl[2];
            blended = U.hslToRgb(hsl[0], hsl[1], hsl[2]);
        } else {
            blended = [
                this.paletteLabBlendChannel(base.r, overlay.r, mode),
                this.paletteLabBlendChannel(base.g, overlay.g, mode),
                this.paletteLabBlendChannel(base.b, overlay.b, mode)
            ].map(function (value) { return Math.max(0, Math.min(1, value)) * 255; });
        }
        var amount = Math.max(0, Math.min(100, Number(strength) || 0)) / 100;
        return [
            baseRgb[0] * (1 - amount) + blended[0] * amount,
            baseRgb[1] * (1 - amount) + blended[1] * amount,
            baseRgb[2] * (1 - amount) + blended[2] * amount
        ];
    };

    PixelArtStudio.prototype.paletteLabAdjustColor = function (rgb, layer) {
        var value = Number(layer.value);
        var space = layer.space || 'oklab';
        var component = layer.component || 'l';
        var result;
        if (space === 'oklab') {
            if (component === 'c' || component === 'h') {
                var lch = U.rgbToOklch(rgb[0], rgb[1], rgb[2]);
                if (component === 'c') lch[1] = value;
                else lch[2] = value;
                return U.oklchToRgb(lch[0], lch[1], lch[2]);
            }
            result = U.rgbToOklab(rgb[0], rgb[1], rgb[2]);
            result[component === 'l' ? 0 : component === 'a' ? 1 : 2] = value;
            return U.oklabToRgb(result[0], result[1], result[2]);
        }
        if (space === 'hsl') {
            result = U.rgbToHsl(rgb[0], rgb[1], rgb[2]);
            result[component === 'h' ? 0 : component === 's' ? 1 : 2] = value / (component === 'h' ? 1 : 100);
            return U.hslToRgb(result[0], result[1], result[2]);
        }
        result = U.rgbToHsv(rgb[0], rgb[1], rgb[2]);
        result[component === 'h' ? 0 : component === 's' ? 1 : 2] = value / (component === 'h' ? 1 : 100);
        return U.hsvToRgb(result[0], result[1], result[2]);
    };

    PixelArtStudio.prototype.getPaletteLabColors = function () {
        var state = this.paletteLabState;
        if (!state) return [];
        return state.originalColors.map(function (hex) {
            var rgb = U.hexToRgb(hex);
            state.layers.forEach(function (layer) {
                if (!layer.visible) return;
                if (layer.type === 'adjust') {
                    var adjusted = this.paletteLabAdjustColor(rgb, layer);
                    var alpha = Math.max(0, Math.min(100, Number(layer.alpha == null ? 100 : layer.alpha))) / 100;
                    rgb = [
                        rgb[0] * (1 - alpha) + adjusted[0] * alpha,
                        rgb[1] * (1 - alpha) + adjusted[1] * alpha,
                        rgb[2] * (1 - alpha) + adjusted[2] * alpha
                    ];
                } else {
                    rgb = this.paletteLabApplyBlend(rgb, U.hexToRgb(layer.color), layer.mode, layer.strength);
                }
            }, this);
            return U.rgbToHex(rgb[0], rgb[1], rgb[2]).toLowerCase();
        }, this);
    };

    PixelArtStudio.prototype.paletteLabMakeSelect = function (label, value, options, onChange) {
        var select = document.createElement('select');
        select.className = 'palette-lab-control';
        select.setAttribute('aria-label', label);
        options.forEach(function (option) {
            var item = document.createElement('option');
            item.value = option.value;
            item.textContent = option.label;
            select.appendChild(item);
        });
        select.value = value;
        select.addEventListener('change', onChange);
        return select;
    };

    PixelArtStudio.prototype.renderPaletteLabLayers = function () {
        var container = U.$('#palette-lab-layers-list');
        if (!container || !this.paletteLabState) return;
        U.clearChildren(container);
        var state = this.paletteLabState;
        var self = this;
        if (!state.layers.length) {
            var empty = document.createElement('div');
            empty.className = 'palette-lab-layers-empty';
            empty.innerHTML = '<i class="fas fa-layer-group" aria-hidden="true"></i><strong>No palette layers yet</strong><span>Add a blend or adjustment layer to start shaping the palette.</span>';
            container.appendChild(empty);
            return;
        }
        for (var reverse = state.layers.length - 1; reverse >= 0; reverse--) {
            (function (index) {
                var layer = state.layers[index];
                var row = document.createElement('div');
                row.className = 'palette-lab-layer' + (state.selectedLayer === index ? ' active' : '');
                row.dataset.layer = String(index);
                row.setAttribute('role', 'listitem');
                row.addEventListener('click', function () {
                    state.selectedLayer = index;
                    U.$$('.palette-lab-layer').forEach(function (item) { item.classList.remove('active'); });
                    row.classList.add('active');
                });

                var heading = document.createElement('div');
                heading.className = 'palette-lab-layer-heading';
                var visibility = document.createElement('button');
                visibility.type = 'button';
                visibility.className = 'palette-lab-layer-visibility';
                visibility.innerHTML = '<i class="fas fa-eye' + (layer.visible ? '' : '-slash') + '" aria-hidden="true"></i>';
                visibility.title = layer.visible ? 'Hide layer' : 'Show layer';
                visibility.setAttribute('aria-label', visibility.title);
                visibility.addEventListener('click', function (event) {
                    event.stopPropagation();
                    layer.visible = !layer.visible;
                    self.renderPaletteLab();
                });
                var marker = document.createElement('span');
                marker.className = 'palette-lab-layer-marker ' + (layer.type === 'adjust' ? 'is-adjust' : 'is-blend');
                marker.innerHTML = layer.type === 'adjust' ? '<i class="fas fa-sliders-h" aria-hidden="true"></i>' : '<i class="fas fa-fill-drip" aria-hidden="true"></i>';
                var copy = document.createElement('div');
                copy.className = 'palette-lab-layer-copy';
                var name = document.createElement('strong');
                name.textContent = layer.name;
                var type = document.createElement('span');
                type.textContent = layer.type === 'adjust' ? 'Single-channel adjustment' : 'Full-palette color blend';
                copy.appendChild(name); copy.appendChild(type);
                var reorder = document.createElement('div');
                reorder.className = 'palette-lab-layer-reorder';
                [
                    { icon: 'fa-arrow-up', title: 'Move layer up', delta: 1 },
                    { icon: 'fa-arrow-down', title: 'Move layer down', delta: -1 },
                    { icon: 'fa-trash', title: 'Delete layer', delta: 0 }
                ].forEach(function (action) {
                    var button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'palette-lab-icon-button';
                    button.innerHTML = '<i class="fas ' + action.icon + '" aria-hidden="true"></i>';
                    button.title = action.title;
                    button.setAttribute('aria-label', action.title);
                    button.addEventListener('click', function (event) {
                        event.stopPropagation();
                        if (action.icon === 'fa-trash') {
                            state.layers.splice(index, 1);
                            state.selectedLayer = Math.min(index, state.layers.length - 1);
                        } else {
                            var target = index + action.delta;
                            if (target < 0 || target >= state.layers.length) return;
                            var moved = state.layers.splice(index, 1)[0];
                            state.layers.splice(target, 0, moved);
                            state.selectedLayer = target;
                        }
                        self.renderPaletteLab();
                    });
                    reorder.appendChild(button);
                });
                heading.appendChild(visibility); heading.appendChild(marker);
                heading.appendChild(copy); heading.appendChild(reorder);
                row.appendChild(heading);

                var controls = document.createElement('div');
                controls.className = 'palette-lab-layer-controls ' + (layer.type === 'adjust' ? 'adjust-controls' : 'blend-controls');
                if (layer.type === 'blend') {
                    var colorLabel = document.createElement('label');
                    colorLabel.className = 'palette-lab-inline-field color-field';
                    colorLabel.innerHTML = '<span>Color</span>';
                    var color = document.createElement('input');
                    color.type = 'color'; color.value = /^#[0-9a-f]{6}$/i.test(layer.color) ? layer.color : '#d6a2ff';
                    color.setAttribute('aria-label', 'Blend color');
                    color.addEventListener('input', function () { layer.color = color.value; self.refreshPaletteLabPreview(); });
                    colorLabel.appendChild(color);
                    var modeOptions = self.getPaletteLabBlendModes().map(function (item) { return item; });
                    var modeLabel = document.createElement('label');
                    modeLabel.className = 'palette-lab-inline-field mode-field';
                    modeLabel.innerHTML = '<span>Blend mode</span>';
                    var mode = self.paletteLabMakeSelect('Blend mode', layer.mode, modeOptions, function () {
                        layer.mode = mode.value; self.refreshPaletteLabPreview();
                    });
                    modeLabel.appendChild(mode);
                    var strengthLabel = document.createElement('label');
                    strengthLabel.className = 'palette-lab-slider-field';
                    strengthLabel.innerHTML = '<span>Strength <output>' + Math.round(layer.strength) + '%</output></span>';
                    var strength = document.createElement('input');
                    strength.type = 'range'; strength.min = '0'; strength.max = '100'; strength.step = '1'; strength.value = layer.strength;
                    strength.setAttribute('aria-label', 'Blend strength');
                    strength.addEventListener('input', function () {
                        layer.strength = Number(strength.value);
                        strengthLabel.querySelector('output').textContent = Math.round(layer.strength) + '%';
                        self.refreshPaletteLabPreview();
                    });
                    strengthLabel.appendChild(strength);
                    controls.appendChild(colorLabel); controls.appendChild(modeLabel); controls.appendChild(strengthLabel);
                } else {
                    var spaceOptions = [
                        { value: 'oklab', label: 'OKLAB' },
                        { value: 'hsl', label: 'HSL' },
                        { value: 'hsv', label: 'HSV' }
                    ];
                    var spaceLabel = document.createElement('label');
                    spaceLabel.className = 'palette-lab-inline-field';
                    spaceLabel.innerHTML = '<span>Color space</span>';
                    var space = self.paletteLabMakeSelect('Adjustment color space', layer.space, spaceOptions, function () {
                        layer.space = space.value;
                        var keys = self.getPaletteLabComponentKeys(layer.space);
                        if (keys.indexOf(layer.component) < 0) layer.component = keys[0];
                        layer.value = self.getPaletteLabComponentDefinition(layer.space, layer.component).value;
                        self.renderPaletteLab();
                    });
                    spaceLabel.appendChild(space);
                    var componentOptions = self.getPaletteLabComponentKeys(layer.space).map(function (key) {
                        return { value: key, label: self.getPaletteLabComponentLabel(layer.space, key) };
                    });
                    var componentLabel = document.createElement('label');
                    componentLabel.className = 'palette-lab-inline-field';
                    componentLabel.innerHTML = '<span>Slider</span>';
                    var component = self.paletteLabMakeSelect('Adjustment slider', layer.component, componentOptions, function () {
                        layer.component = component.value;
                        layer.value = self.getPaletteLabComponentDefinition(layer.space, layer.component).value;
                        self.renderPaletteLab();
                    });
                    componentLabel.appendChild(component);
                    var definition = self.getPaletteLabComponentDefinition(layer.space, layer.component);
                    var adjustmentLabel = document.createElement('label');
                    adjustmentLabel.className = 'palette-lab-slider-field palette-lab-adjustment-slider';
                    adjustmentLabel.innerHTML = '<span>' + definition.label + ' <output>' + definition.format(layer.value) + '</output></span><small>' + definition.note + '</small>';
                    var adjustment = document.createElement('input');
                    adjustment.type = 'range'; adjustment.min = definition.min; adjustment.max = definition.max; adjustment.step = definition.step; adjustment.value = layer.value;
                    adjustment.setAttribute('aria-label', definition.label);
                    adjustment.addEventListener('input', function () {
                        layer.value = Number(adjustment.value);
                        adjustmentLabel.querySelector('output').textContent = definition.format(layer.value);
                        self.refreshPaletteLabPreview();
                    });
                    adjustmentLabel.appendChild(adjustment);
                    var alphaLabel = document.createElement('label');
                    alphaLabel.className = 'palette-lab-slider-field palette-lab-adjustment-alpha';
                    alphaLabel.innerHTML = '<span>Alpha <output>' + Math.round(layer.alpha == null ? 100 : layer.alpha) + '%</output></span><small>blend amount</small>';
                    var alpha = document.createElement('input');
                    alpha.type = 'range'; alpha.min = '0'; alpha.max = '100'; alpha.step = '1';
                    alpha.value = layer.alpha == null ? 100 : layer.alpha;
                    alpha.setAttribute('aria-label', 'Adjustment layer alpha');
                    alpha.addEventListener('input', function () {
                        layer.alpha = Number(alpha.value);
                        alphaLabel.querySelector('output').textContent = Math.round(layer.alpha) + '%';
                        self.refreshPaletteLabPreview();
                    });
                    alphaLabel.appendChild(alpha);
                    controls.appendChild(spaceLabel); controls.appendChild(componentLabel);
                    controls.appendChild(adjustmentLabel); controls.appendChild(alphaLabel);
                }
                row.appendChild(controls);
                container.appendChild(row);
            })(reverse);
        }
    };

    PixelArtStudio.prototype.renderPaletteLabSwatches = function (selector, colors) {
        var container = U.$(selector);
        if (!container) return;
        U.clearChildren(container);
        colors.forEach(function (color, index) {
            var swatch = document.createElement('span');
            swatch.className = 'palette-lab-swatch';
            swatch.style.backgroundColor = color;
            swatch.title = color;
            swatch.setAttribute('role', 'listitem');
            swatch.setAttribute('aria-label', 'Color ' + (index + 1) + ': ' + color);
            container.appendChild(swatch);
        });
    };

    PixelArtStudio.prototype.renderPaletteLabImage = function () {
        var state = this.paletteLabState;
        var canvas = U.$('#palette-lab-image-canvas');
        var empty = U.$('#palette-lab-image-empty');
        var meta = U.$('#palette-lab-image-meta');
        if (!state || !canvas) return;
        if (!state.sourceImageData || !state.sourceWidth || !state.sourceHeight) {
            canvas.hidden = true;
            if (empty) empty.hidden = false;
            if (meta) meta.textContent = 'No image';
            this.updatePaletteLabViewport();
            return;
        }
        canvas.hidden = false;
        if (empty) empty.hidden = true;
        canvas.width = state.sourceWidth;
        canvas.height = state.sourceHeight;
        var ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        var output = ctx.createImageData(state.sourceWidth, state.sourceHeight);
        output.data.set(state.sourceImageData.data);
        if (state.previewTab === 'lab') {
            var palette = state.transformedColors.map(function (hex) { return U.hexToRgb(hex); });
            if (palette.length) this.mapPaletteGalleryPixels(output.data, palette);
        }
        ctx.putImageData(output, 0, 0);
        if (meta) meta.textContent = state.sourceWidth + ' × ' + state.sourceHeight;
        this.updatePaletteLabViewport();
    };
