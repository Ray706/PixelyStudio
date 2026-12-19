/* Pixely Studio: color ramps. Part 48 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.removeRampKeyColor = function (index) {
        if (this.rampKeyColors.length <= RAMP_MIN_KEY_COLORS ||
            index < 0 || index >= this.rampKeyColors.length) return;
        var oldPairStops = this.rampPairStops || {};
        var oldLength = this.rampKeyColors.length;
        this.rampKeyColors.splice(index, 1);
        this.rampPairStops = {};
        for (var a = 0; a < oldLength - 1; a++) {
            for (var b = a + 1; b < oldLength; b++) {
                if (a === index || b === index) continue;
                var oldKey = a + '-' + b;
                if (oldPairStops[oldKey] == null) continue;
                var newA = a > index ? a - 1 : a;
                var newB = b > index ? b - 1 : b;
                this.rampPairStops[newA + '-' + newB] = oldPairStops[oldKey];
            }
        }
        var countInput = U.$('#ramp-key-count');
        if (countInput) countInput.value = String(this.rampKeyColors.length);
        this.updateRampUI();
    };

    PixelArtStudio.prototype.getRampPairStops = function (a, b) {
        var key = a + '-' + b;
        if (this.rampPairStops[key] == null) this.rampPairStops[key] = this.rampIntermediateCount;
        return U.clamp(parseInt(this.rampPairStops[key], 10) || 0, 0, 8);
    };

    PixelArtStudio.prototype.getRampPairs = function () {
        var colors = this.rampKeyColors;
        var space = (U.$('#ramp-space') || {}).value || 'oklch';
        var pairs = [];
        for (var a = 0; a < colors.length - 1; a++) {
            for (var b = a + 1; b < colors.length; b++) {
                var count = this.getRampPairStops(a, b);
                var colorsForPair = [];
                for (var step = 1; step <= count; step++) {
                    colorsForPair.push(U.interpolateColors(colors[a], colors[b], step / (count + 1), space));
                }
                pairs.push({ a: a, b: b, count: count, colors: colorsForPair });
            }
        }
        return pairs;
    };

    PixelArtStudio.prototype.getRampColors = function () {
        var colors = this.rampKeyColors.slice();
        this.getRampPairs().forEach(function (pair) {
            colors = colors.concat(pair.colors);
        });
        return colors.filter(function (color, index, list) {
            return list.indexOf(color) === index;
        });
    };

    PixelArtStudio.prototype.updateRampUI = function () {
        var keyContainer = U.$('#ramp-keys');
        var pairContainer = U.$('#ramp-pairs');
        var preview = U.$('#ramp-preview');
        if (!keyContainer || !pairContainer || !preview) return;
        var self = this;
        var colors = this.rampKeyColors;
        var space = (U.$('#ramp-space') || {}).value || 'oklch';
        U.clearChildren(keyContainer);
        colors.forEach(function (color, index) {
            var row = document.createElement('div');
            row.className = 'ramp-key';
            var number = document.createElement('span');
            number.className = 'ramp-key-index';
            number.textContent = String(index + 1);
            var input = document.createElement('input');
            input.type = 'color';
            input.value = color;
            input.setAttribute('aria-label', 'Key color ' + (index + 1));
            input.addEventListener('input', function (e) {
                self.rampKeyColors[index] = e.target.value.toLowerCase();
                self.updateRampUI();
            });
            var hex = document.createElement('span');
            hex.className = 'ramp-key-hex';
            hex.textContent = color.toUpperCase();
            row.appendChild(number);
            row.appendChild(input);
            row.appendChild(hex);
            if (colors.length > RAMP_MIN_KEY_COLORS) {
                var remove = document.createElement('button');
                remove.className = 'ramp-key-remove';
                remove.type = 'button';
                remove.textContent = '×';
                remove.title = 'Remove key color ' + (index + 1);
                remove.setAttribute('aria-label', remove.title);
                remove.addEventListener('click', function () {
                    self.removeRampKeyColor(index);
                });
                row.appendChild(remove);
            }
            keyContainer.appendChild(row);
        });

        U.clearChildren(pairContainer);
        this.getRampPairs().forEach(function (pair) {
            var row = document.createElement('div');
            row.className = 'ramp-pair';
            var detail = document.createElement('div');
            detail.className = 'ramp-pair-detail';
            var pairPreview = document.createElement('div');
            pairPreview.className = 'ramp-pair-preview';
            var previewColors = [colors[pair.a]].concat(pair.colors, [colors[pair.b]]);
            pairPreview.style.background = 'linear-gradient(90deg, ' + previewColors.join(', ') + ')';
            var label = document.createElement('div');
            label.className = 'ramp-pair-label';
            label.textContent = 'Key ' + (pair.a + 1) + ' → Key ' + (pair.b + 1);
            detail.appendChild(pairPreview);
            detail.appendChild(label);
            var stops = document.createElement('input');
            stops.type = 'number';
            stops.min = '0';
            stops.max = '8';
            stops.value = pair.count;
            stops.title = 'Intermediate stops between key ' + (pair.a + 1) + ' and key ' + (pair.b + 1);
            stops.setAttribute('aria-label', 'Stops between key ' + (pair.a + 1) + ' and key ' + (pair.b + 1));
            stops.addEventListener('change', function (e) {
                self.rampPairStops[pair.a + '-' + pair.b] = U.clamp(parseInt(e.target.value, 10) || 0, 0, 8);
                self.updateRampUI();
            });
            row.appendChild(detail);
            row.appendChild(stops);
            pairContainer.appendChild(row);
        });

        U.clearChildren(preview);
        var rampColors = this.getRampColors();
        rampColors.forEach(function (color) {
            var swatch = document.createElement('button');
            swatch.type = 'button';
            swatch.className = 'ramp-swatch';
            swatch.style.background = color;
            swatch.title = color.toUpperCase() + ' — set primary';
            swatch.setAttribute('aria-label', 'Ramp color ' + color);
            swatch.addEventListener('click', function () { self.setPrimaryColor(color); });
            preview.appendChild(swatch);
        });
        var resultCount = U.$('#ramp-result-count');
        if (resultCount) resultCount.textContent = rampColors.length + ' colors';
        var rampSelect = U.$('#ramp-space');
        if (rampSelect) rampSelect.value = space;
    };

    PixelArtStudio.prototype.useRampAsGradient = function () {
        var space = (U.$('#ramp-space') || {}).value || 'oklch';
        var colors = [];
        for (var i = 0; i < this.rampKeyColors.length - 1; i++) {
            var count = this.getRampPairStops(i, i + 1);
            if (i === 0) colors.push(this.rampKeyColors[i]);
            for (var step = 1; step <= count; step++) {
                colors.push(U.interpolateColors(this.rampKeyColors[i], this.rampKeyColors[i + 1], step / (count + 1), space));
            }
            colors.push(this.rampKeyColors[i + 1]);
        }
        if (!colors.length) return;
        this.gradientStops = colors.map(function (color, index) {
            return { color: color, position: colors.length === 1 ? 0 : index / (colors.length - 1) };
        });
        this.gradientInterpolationSpace = space;
        var gradientSpace = U.$('#gradient-space');
        if (gradientSpace) gradientSpace.value = this.gradientInterpolationSpace;
        this.updateGradientUI();
        this.showToast('Ramp loaded into Gradient', 'success');
    };

    PixelArtStudio.prototype.addRampToPalette = function () {
        var colors = this.getRampColors();
        if (!colors.length) return;
        var editable = this.ensureEditablePalette(this.activePaletteKey);
        var existing = editable.palette.colors.map(function (color) { return String(color).toLowerCase(); });
        var added = 0;
        colors.forEach(function (color) {
            if (existing.indexOf(color) < 0) {
                editable.palette.colors.push(color);
                existing.push(color);
                added++;
            }
        });
        this.loadPalette(editable.key);
        this.persistCustomPalettes();
        this.showToast(added ? 'Added ' + added + ' ramp colors to ' + editable.palette.name : 'Ramp colors are already in the palette', added ? 'success' : 'info');
    };

    PixelArtStudio.prototype.replacePaletteWithRamp = function () {
        var colors = this.getRampColors();
        if (!colors.length) return;
        var editable = this.ensureEditablePalette(this.activePaletteKey);
        this.replacePaletteColors(editable.palette, colors, false);
        this.loadPalette(editable.key);
        this.persistCustomPalettes();
        this.showToast('Replaced ' + editable.palette.name + ' with ' + colors.length + ' ramp colors', 'success');
    };

    PixelArtStudio.prototype.exportRampPalette = function () {
        var colors = this.getRampColors();
        this.openPaletteExportModal('Color Ramp', colors);
    };

    // ============================================================
    //  IMPORT / EXPORT
    // ============================================================

    PixelArtStudio.prototype.openSpriteSheetYamlModal = function () {
        var yamlInput = U.$('#import-spritesheet-yaml-file');
        var imageInput = U.$('#import-spritesheet-yaml-image');
        if (yamlInput) yamlInput.value = '';
        if (imageInput) imageInput.value = '';
        this.updateSpriteSheetYamlImportState();
        this.closeModal('import-modal');
        this.openModal('import-spritesheet-yaml-modal');
    };

    PixelArtStudio.prototype.updateSpriteSheetYamlImportState = function () {
        var yamlInput = U.$('#import-spritesheet-yaml-file');
        var imageInput = U.$('#import-spritesheet-yaml-image');
        var confirm = U.$('#spritesheet-yaml-confirm');
        var ready = !!(yamlInput && yamlInput.files && yamlInput.files.length &&
            imageInput && imageInput.files && imageInput.files.length);
        if (confirm) confirm.disabled = !ready;
        var help = U.$('#spritesheet-yaml-help');
        if (help && !ready) {
            help.textContent = 'Choose the YAML exported with the spritesheet and its matching image. The metadata will restore frame names and positions.';
        } else if (help) {
            help.textContent = 'Both files are ready. Importing replaces the current animation with the YAML frames.';
        }
    };

    PixelArtStudio.prototype.cancelSpriteSheetYamlImport = function () {
        var yamlInput = U.$('#import-spritesheet-yaml-file');
        var imageInput = U.$('#import-spritesheet-yaml-image');
        if (yamlInput) yamlInput.value = '';
        if (imageInput) imageInput.value = '';
        var confirm = U.$('#spritesheet-yaml-confirm');
        if (confirm) confirm.disabled = true;
        this.closeModal('import-spritesheet-yaml-modal');
    };

    PixelArtStudio.prototype.loadImageFile = function (file) {
        return new Promise(function (resolve, reject) {
            var objectUrl = URL.createObjectURL(file);
            var image = new Image();
            image.onload = function () {
                resolve({
                    image: image,
                    objectUrl: objectUrl,
                    width: image.naturalWidth || image.width,
                    height: image.naturalHeight || image.height,
                    name: file.name || 'spritesheet'
                });
            };
            image.onerror = function () {
                URL.revokeObjectURL(objectUrl);
                reject(new Error('Failed to load image'));
            };
            image.src = objectUrl;
        });
    };

    PixelArtStudio.prototype.getImportedFrameCanvas = function (source, x, y, width, height, targetLayer) {
        var canvases = this.layers.map(function () {
            var canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            canvas.getContext('2d').imageSmoothingEnabled = false;
            return canvas;
        });
        var layerIndex = Math.max(0, Math.min(targetLayer, canvases.length - 1));
        var ctx = canvases[layerIndex].getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(source, x, y, width, height, 0, 0, width, height);
        return canvases;
    };

    PixelArtStudio.prototype.applyImportedSpriteFrames = function (frames, width, height) {
        if (!frames || !frames.length || width < 1 || height < 1) return false;
        this.saveState({ allFrames: true });
        this.width = width;
        this.height = height;
        this.frames = frames;
        this.currentFrame = 0;
        this.currentLayer = Math.min(this.currentLayer, this.layers.length - 1);
        this.selection = null;
        this.selectionMask = null;
        this.selectionPoints = null;
        this.resizeCanvas(width, height);
        this.updateCanvasSize();
        this.compositeAllLayers();
        this.updateLayersList();
        this.updateFrameTimeline();
        this.markDirty();
        return true;
    };

    PixelArtStudio.prototype.confirmSpriteSheetYamlImport = function () {
        var yamlInput = U.$('#import-spritesheet-yaml-file');
        var imageInput = U.$('#import-spritesheet-yaml-image');
        var yamlFile = yamlInput && yamlInput.files && yamlInput.files[0];
        var imageFile = imageInput && imageInput.files && imageInput.files[0];
        var self = this;
        if (!yamlFile || !imageFile) {
            this.showToast('Choose both a YAML file and a spritesheet image', 'warning');
            return;
        }
        var confirm = U.$('#spritesheet-yaml-confirm');
        if (confirm) confirm.disabled = true;
        var loaded = null;
        Promise.all([U.readFileAsText(yamlFile), this.loadImageFile(imageFile)]).then(function (results) {
            var metadata = parseSpriteSheetYaml(results[0]);
            loaded = results[1];
            var defaultWidth = Number(metadata.sprite_width != null ? metadata.sprite_width :
                metadata.frame_width != null ? metadata.frame_width : metadata.width);
            var defaultHeight = Number(metadata.sprite_height != null ? metadata.sprite_height :
                metadata.frame_height != null ? metadata.frame_height : metadata.height);
            if (!isFinite(defaultWidth) || !isFinite(defaultHeight) ||
                defaultWidth < 1 || defaultHeight < 1 || !metadata.frames.length) {
                throw new Error('YAML needs sprite dimensions and at least one frame');
            }
            defaultWidth = Math.floor(defaultWidth);
            defaultHeight = Math.floor(defaultHeight);
            var source = document.createElement('canvas');
            source.width = loaded.width;
            source.height = loaded.height;
            var sourceCtx = source.getContext('2d');
            sourceCtx.imageSmoothingEnabled = false;
            sourceCtx.drawImage(loaded.image, 0, 0);

            var targetLayer = Math.max(0, Math.min(self.currentLayer, self.layers.length - 1));
            var frames = metadata.frames.map(function (item, index) {
                var width = Number(item.width != null ? item.width : defaultWidth);
                var height = Number(item.height != null ? item.height : defaultHeight);
                var x = Number(item.x);
                var y = Number(item.y);
                if (!isFinite(x)) x = 0;
                if (!isFinite(y)) y = 0;
                if (!isFinite(width) || !isFinite(height) || width < 1 || height < 1 ||
                    x < 0 || y < 0 || x + width > loaded.width || y + height > loaded.height) {
                    throw new Error('Frame ' + (index + 1) + ' is outside the spritesheet');
                }
                width = Math.floor(width);
                height = Math.floor(height);
                x = Math.floor(x);
                y = Math.floor(y);
                if (width !== defaultWidth || height !== defaultHeight) {
                    throw new Error('All YAML frames must have the same size');
                }
                return {
                    name: item.name ? String(item.name) : null,
                    canvases: self.getImportedFrameCanvas(source, x, y, width, height, targetLayer)
                };
            });
            self.applyImportedSpriteFrames(frames, defaultWidth, defaultHeight);
            self.cancelSpriteSheetYamlImport();
            URL.revokeObjectURL(loaded.objectUrl);
            self.showToast('Imported ' + frames.length + ' YAML frames', 'success');
        }).catch(function (err) {
            if (err && err.message === 'Failed to load image') {
                self.showToast('Failed to load spritesheet image', 'error');
            } else {
                self.showToast(err && err.message ? err.message : 'Could not parse spritesheet YAML', 'error');
            }
            if (loaded && loaded.objectUrl) URL.revokeObjectURL(loaded.objectUrl);
            if (confirm) confirm.disabled = false;
        });
    };
