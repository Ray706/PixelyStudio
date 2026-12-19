/* Pixely Studio: palette groups. Part 25 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.normalizePaletteGroups = function (palette) {
        if (!palette || !Array.isArray(palette.colors)) return [];
        var source = Array.isArray(palette.groups)
            ? palette.groups
            : (Array.isArray(palette.groupings) ? palette.groupings : []);
        var colors = palette.colors.map(function (color) {
            return String(color == null ? '' : color).toLowerCase();
        });
        var available = {};
        colors.forEach(function (color) { if (color) available[color] = true; });
        var assigned = {};
        var groups = [];
        source.forEach(function (group, index) {
            if (!group) return;
            var rawColors = Array.isArray(group.colors) ? group.colors :
                (Array.isArray(group) ? group : []);
            var members = [];
            rawColors.forEach(function (color) {
                var normalized = String(color == null ? '' : color).toLowerCase();
                if (!available[normalized] || assigned[normalized]) return;
                assigned[normalized] = true;
                members.push(normalized);
            });
            if (!members.length) return;
            groups.push({
                id: String(group.id || ('group_' + (index + 1))),
                name: String(group.name || group.label || ('Group ' + (groups.length + 1))).trim() ||
                    ('Group ' + (groups.length + 1)),
                colors: members
            });
        });
        // Keep each group's swatches in palette order, which means moving a
        // color in the manager also changes its position inside its group.
        groups.forEach(function (group) {
            group.colors = colors.filter(function (color) {
                return group.colors.indexOf(color) >= 0;
            });
        });
        return groups;
    };

    PixelArtStudio.prototype.setPaletteGroups = function (palette, groups, layout) {
        if (!palette) return;
        palette.groups = this.normalizePaletteGroups({
            colors: palette.colors,
            groups: groups
        });
        palette.groupLayout = layout === 'rows' || layout === 'columns' ? layout : 'flat';
        if (!palette.groups.length && palette.groupLayout === 'flat') {
            delete palette.groups;
            delete palette.groupLayout;
        }
    };

    PixelArtStudio.prototype.replacePaletteColors = function (palette, colors, preserveGroups) {
        if (!palette) return;
        var previousColors = Array.isArray(palette.colors) ? palette.colors.slice() : [];
        var previousGroups = this.normalizePaletteGroups(palette);
        var nextColors = Array.isArray(colors) ? colors.slice() : [];
        palette.colors = nextColors;
        if (!preserveGroups || previousColors.length !== nextColors.length) {
            delete palette.groups;
            delete palette.groupLayout;
            return;
        }
        var nextGroups = previousGroups.map(function (group) {
            var members = [];
            previousColors.forEach(function (color, index) {
                if (group.colors.indexOf(String(color).toLowerCase()) < 0) return;
                var replacement = nextColors[index];
                if (replacement != null) members.push(String(replacement).toLowerCase());
            });
            return { id: group.id, name: group.name, colors: members };
        });
        this.setPaletteGroups(palette, nextGroups, this.getPaletteGroupLayout(palette));
    };

    PixelArtStudio.prototype.getPaletteGroupForColor = function (groups, color) {
        var normalized = String(color == null ? '' : color).toLowerCase();
        for (var i = 0; i < groups.length; i++) {
            if (groups[i].colors.indexOf(normalized) >= 0) return groups[i];
        }
        return null;
    };

    PixelArtStudio.prototype.loadPalette = function (key) {
        var palette = this.customPalettes[key] || PP.get(key);
        if (!palette) palette = PP.get('default');
        var container = U.$('#palette-colors');
        if (!container) return;
        U.clearChildren(container);
        container.classList.remove('grouped-palette', 'layout-rows', 'layout-columns');
        var self = this;
        // Transparent swatch — lets users draw/fill with transparency
        var ts = this._makeSwatch(TRANSPARENT, 'transparent');
        container.appendChild(ts);
        var groups = this.normalizePaletteGroups(palette);
        var layout = this.getPaletteGroupLayout(palette);
        if (groups.length && layout !== 'flat') {
            var groupedColors = {};
            groups.forEach(function (group) {
                var section = document.createElement('div');
                section.className = 'palette-color-group';
                var label = document.createElement('div');
                label.className = 'palette-color-group-label';
                label.textContent = group.name;
                var swatches = document.createElement('div');
                swatches.className = 'palette-color-group-swatches';
                group.colors.forEach(function (color) {
                    var index = palette.colors.findIndex(function (item) {
                        return String(item).toLowerCase() === color && !groupedColors[color];
                    });
                    if (index < 0) index = palette.colors.findIndex(function (item) {
                        return String(item).toLowerCase() === color;
                    });
                    groupedColors[color] = true;
                    var swatch = self._makeSwatch(color, color);
                    swatch.dataset.paletteIndex = String(index);
                    swatches.appendChild(swatch);
                });
                section.appendChild(label);
                section.appendChild(swatches);
                container.appendChild(section);
            });
            var ungrouped = palette.colors.filter(function (color) {
                return !groupedColors[String(color).toLowerCase()];
            });
            if (ungrouped.length) {
                var other = document.createElement('div');
                other.className = 'palette-color-group';
                var otherLabel = document.createElement('div');
                otherLabel.className = 'palette-color-group-label';
                otherLabel.textContent = 'Other';
                var otherSwatches = document.createElement('div');
                otherSwatches.className = 'palette-color-group-swatches';
                ungrouped.forEach(function (color) {
                    var index = palette.colors.indexOf(color);
                    var swatch = self._makeSwatch(color, color);
                    swatch.dataset.paletteIndex = String(index);
                    otherSwatches.appendChild(swatch);
                });
                other.appendChild(otherLabel);
                other.appendChild(otherSwatches);
                container.appendChild(other);
            }
            container.classList.add('grouped-palette', 'layout-' + layout);
        } else {
            palette.colors.forEach(function (color, index) {
                var swatch = self._makeSwatch(color, color);
                swatch.dataset.paletteIndex = String(index);
                container.appendChild(swatch);
            });
        }
        var nameEl = U.$('#palette-name'); if (nameEl) nameEl.textContent = palette.name;
        var countEl = U.$('#palette-count'); if (countEl) countEl.textContent = (palette.colors.length + 1) + ' colors';
        this.activePaletteKey = key;
        this.renderEffectPaletteColors();
    };

    PixelArtStudio.prototype.ensureEditablePalette = function (paletteKey) {
        var palette = this.customPalettes[paletteKey] || PP.get(paletteKey);
        if (!palette) {
            paletteKey = 'default';
            palette = PP.get('default');
        }
        if (!this.customPalettes[paletteKey]) {
            var editedKey = 'edited_' + paletteKey + '_' + Date.now();
            this.customPalettes[editedKey] = {
                name: (palette.name || paletteKey) + ' (custom)',
                colors: palette.colors.slice(),
                groups: this.normalizePaletteGroups(palette).map(function (group) {
                    return { id: group.id, name: group.name, colors: group.colors.slice() };
                }),
                groupLayout: this.getPaletteGroupLayout(palette)
            };
            if (Array.isArray(this.paletteStars[paletteKey])) {
                this.paletteStars[editedKey] = this.paletteStars[paletteKey].slice();
                this.persistPaletteStars();
            }
            paletteKey = editedKey;
            this.populatePaletteSelect();
            this.setSelect(U.$('#palette-select'), paletteKey);
        }
        this.activePaletteKey = paletteKey;
        return { key: paletteKey, palette: this.customPalettes[paletteKey] };
    };

    PixelArtStudio.prototype.addCurrentColorToPalette = function () {
        var color = this.primaryColor;
        if (this._isTransparent(color)) {
            this.showToast('Transparent is already available', 'info');
            return;
        }
        var palette = this.customPalettes[this.activePaletteKey] || PP.get(this.activePaletteKey);
        if (!palette || !palette.colors) return;
        var colorKey = String(color).toLowerCase();
        var exists = palette.colors.some(function (item) {
            return String(item).toLowerCase() === colorKey;
        });
        if (exists) {
            this.showToast(colorKey + ' is already in the palette', 'info');
            return;
        }
        var editable = this.ensureEditablePalette(this.activePaletteKey);
        editable.palette.colors.push(colorKey);
        this.loadPalette(editable.key);
        this.persistCustomPalettes();
        this.showToast('Added ' + colorKey + ' to ' + editable.palette.name, 'success');
    };

    PixelArtStudio.prototype.addCurrentColorToRamp = function () {
        var color = this.primaryColor;
        if (this._isTransparent(color)) {
            this.showToast('Transparent cannot be added to a ramp', 'info');
            return;
        }

        var colorKey = String(color || '').toLowerCase();
        if (!/^#[0-9a-f]{6}$/.test(colorKey)) return;
        if (this.rampKeyColors.some(function (item) {
            return String(item || '').toLowerCase() === colorKey;
        })) {
            this.showToast(colorKey + ' is already a ramp key color', 'info');
            return;
        }
        if (this.rampKeyColors.length >= RAMP_MAX_KEY_COLORS) {
            this.showToast('A ramp can have at most ' + RAMP_MAX_KEY_COLORS + ' key colors', 'warning');
            return;
        }

        this.rampKeyColors.push(colorKey);
        var countInput = U.$('#ramp-key-count');
        if (countInput) countInput.value = String(this.rampKeyColors.length);
        this.updateRampUI();
        this.showToast('Added ' + colorKey + ' to the ramp', 'success');
    };

    PixelArtStudio.prototype.clearPalette = function () {
        var editable = this.ensureEditablePalette(this.activePaletteKey);
        this.replacePaletteColors(editable.palette, ['#000000'], false);
        this.loadPalette(editable.key);
        this.persistCustomPalettes();
        this.showToast('Palette cleared — black and transparent kept', 'success');
    };

    PixelArtStudio.prototype.replaceRampKeysWithPalette = function () {
        var palette = this.customPalettes[this.activePaletteKey] || PP.get(this.activePaletteKey);
        var colors = palette && Array.isArray(palette.colors) ? palette.colors : [];
        colors = colors.filter(function (color) {
            return /^#[0-9a-f]{6}$/i.test(String(color || ''));
        }).slice(0, RAMP_MAX_KEY_COLORS).map(function (color) {
            return String(color).toLowerCase();
        });
        if (colors.length < RAMP_MIN_KEY_COLORS) {
            this.showToast('The current palette needs at least 2 colors to replace ramp keys', 'warning');
            return;
        }
        this.rampKeyColors = colors;
        this.rampPairStops = {};
        var countInput = U.$('#ramp-key-count');
        if (countInput) countInput.value = String(colors.length);
        this.updateRampUI();
        this.showToast('Replaced ramp keys with ' + colors.length + ' palette colors', 'success');
    };

    PixelArtStudio.prototype.getPaletteApplyTargets = function (scope) {
        var targets = [];
        var frame = this.frames[this.currentFrame];
        if (scope === 'project') {
            this.frames.forEach(function (item) {
                item.canvases.forEach(function (canvas) {
                    if (canvas) targets.push(canvas);
                });
            });
        } else if (scope === 'frame' && frame) {
            frame.canvases.forEach(function (canvas) {
                if (canvas) targets.push(canvas);
            });
        } else if (frame && frame.canvases[this.currentLayer]) {
            targets.push(frame.canvases[this.currentLayer]);
        }
        return targets;
    };

    PixelArtStudio.prototype.getPaletteApplyColorInfo = function (targets) {
        var info = { count: 0, colors: [] };
        var seen = {};
        (targets || []).forEach(function (canvas) {
            if (!canvas || !canvas.width || !canvas.height || info.count > 256) return;
            var data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
            for (var i = 0; i < data.length; i += 4) {
                if (data[i + 3] === 0) continue;
                var key = data[i] + ',' + data[i + 1] + ',' + data[i + 2];
                if (seen[key]) continue;
                seen[key] = true;
                info.count++;
                if (info.colors.length < 257) {
                    info.colors.push(U.rgbToHex(data[i], data[i + 1], data[i + 2]));
                }
                if (info.count > 256) {
                    info.count = 257;
                    return;
                }
            }
        });
        return info;
    };

    PixelArtStudio.prototype.getPaletteApplyPosterizedColors = function (targets, count) {
        var colors = [];
        var seen = {};
        (targets || []).forEach(function (canvas) {
            var posterized = this.posterizeCanvasToColorCount(canvas, count);
            var info = this.getCanvasColorInfo(posterized);
            info.colors.forEach(function (color) {
                if (seen[color]) return;
                seen[color] = true;
                if (colors.length < 256) colors.push(color);
            });
        }, this);
        return colors;
    };

    PixelArtStudio.prototype.openApplyPaletteModal = function () {
        var scope = (U.$('#palette-apply-scope') || {}).value || 'layer';
        var scopeLabels = {
            layer: 'the current layer',
            frame: 'all layers in the current frame',
            project: 'every frame and layer in the project'
        };
        var help = U.$('#apply-palette-scope-help');
        if (help) {
            help.textContent = 'This will map pixels in ' + (scopeLabels[scope] || scopeLabels.layer) +
                ' to the current palette using closest-color matching.';
        }
        var dither = U.$('#apply-palette-dither');
        if (dither) dither.value = 'none';
        var mode = U.$('#apply-palette-mode');
        if (mode) mode.value = 'apply';
        var overLimitAction = U.$('#apply-over-limit-action');
        if (overLimitAction) overLimitAction.value = 'posterize';
        var posterizeColors = U.$('#apply-posterize-colors');
        if (posterizeColors) posterizeColors.value = '32';
        var targets = this.getPaletteApplyTargets(scope);
        var colorInfo = this.getPaletteApplyColorInfo(targets);
        this.pendingPaletteApplyMapping = {
            targets: targets,
            sourceCanvases: targets.slice(),
            sourceColors: colorInfo.colors,
            colorCount: colorInfo.count,
            manualColorMap: {}
        };
        this.updateApplyPaletteControls('apply');
        this.openModal('apply-palette-modal');
    };

    // ============================================================
    //  REPLACE ONE IMAGE COLOR
    // ============================================================

    PixelArtStudio.prototype.getReplaceColorPaletteColors = function () {
        var colors = [TRANSPARENT].concat(this.getActivePaletteHexColors());
        var seen = {};
        return colors.filter(function (color) {
            var normalized = color === TRANSPARENT ? TRANSPARENT : String(color).toLowerCase();
            if (seen[normalized]) return false;
            seen[normalized] = true;
            return normalized === TRANSPARENT || /^#[0-9a-f]{6}$/.test(normalized);
        });
    };
