/* Pixely Studio: palette export. Part 30 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.deduplicatePaletteManagerColors = function () {
        var draft = this.paletteManagerDraft;
        if (!draft || draft.colors.length < 2) return;
        var seen = {};
        var unique = [];
        draft.colors.forEach(function (color) {
            var normalized = String(color || '').toLowerCase();
            if (seen[normalized]) return;
            seen[normalized] = true;
            unique.push(color);
        });
        var removed = draft.colors.length - unique.length;
        if (!removed) {
            this.showToast('Palette already has unique colors', 'info');
            return;
        }
        draft.colors = unique;
        draft.stars = draft.stars.filter(function (color) {
            return draft.colors.some(function (item) {
                return String(item || '').toLowerCase() === color;
            });
        });
        this.updatePaletteManagerGroups();
        var targetInput = U.$('#palette-manager-target');
        if (targetInput) targetInput.value = String(draft.colors.length);
        this.renderPaletteManager();
        this.showToast('Removed ' + removed + ' duplicate color' + (removed === 1 ? '' : 's'), 'success');
    };

    PixelArtStudio.prototype.addPaletteManagerColor = function (color) {
        var draft = this.paletteManagerDraft;
        if (!draft || !/^#[0-9a-f]{6}$/i.test(color || '')) return;
        var normalized = color.toLowerCase();
        if (draft.colors.some(function (item) { return String(item).toLowerCase() === normalized; })) {
            this.showToast(normalized + ' is already in the palette', 'info');
            return;
        }
        draft.colors.push(normalized);
        this.updatePaletteManagerGroups();
        this.renderPaletteManager();
    };

    PixelArtStudio.prototype.savePaletteManager = function () {
        var draft = this.paletteManagerDraft;
        if (!draft) {
            this.closeModal('palette-manager-modal');
            return;
        }
        var nameInput = U.$('#palette-manager-name');
        var name = nameInput ? nameInput.value.trim() : draft.name;
        if (!name) {
            this.showToast('Enter a palette name', 'warning');
            return;
        }
        if (!draft.colors.length) {
            this.showToast('Add at least one color to the palette', 'warning');
            return;
        }
        var editable = this.ensureEditablePalette(draft.paletteKey);
        editable.palette.name = name;
        editable.palette.colors = draft.colors.slice();
        this.setPaletteGroups(editable.palette, draft.groups, draft.groupLayout);
        this.paletteStars[editable.key] = draft.stars.filter(function (color) {
            return editable.palette.colors.some(function (item) {
                return String(item).toLowerCase() === color;
            });
        });
        this.activePaletteKey = editable.key;
        this.populatePaletteSelect();
        this.setSelect(U.$('#palette-select'), editable.key);
        this.loadPalette(editable.key);
        this.persistCustomPalettes();
        this.persistPaletteStars();
        this.paletteManagerDraft = null;
        this.closeModal('palette-manager-modal');
        this.showToast('Palette changes saved', 'success');
    };

    PixelArtStudio.prototype.cancelPaletteManager = function () {
        this.paletteManagerDraft = null;
        this.closeModal('palette-manager-modal');
    };

    PixelArtStudio.prototype.deletePaletteManager = function () {
        var draft = this.paletteManagerDraft;
        if (!draft) return;
        if (!draft.canDelete || !this.customPalettes[draft.paletteKey]) {
            this.showToast('Built-in palettes cannot be deleted', 'warning');
            return;
        }
        var paletteName = draft.name || this.customPalettes[draft.paletteKey].name || 'this palette';
        var confirmed = this.settings.confirmDeletions === false || window.confirm(
            'Delete "' + paletteName + '"? This palette and its saved stars will be permanently removed.'
        );
        if (!confirmed) return;

        delete this.customPalettes[draft.paletteKey];
        delete this.paletteStars[draft.paletteKey];
        this.persistCustomPalettes();
        this.persistPaletteStars();

        this.activePaletteKey = 'default';
        this.populatePaletteSelect();
        this.setSelect(U.$('#palette-select'), 'default');
        this.loadPalette('default');
        this.paletteManagerDraft = null;
        this.closeModal('palette-manager-modal');
        this.showToast('Palette "' + paletteName + '" deleted', 'success');
    };

    PixelArtStudio.prototype.getUniquePaletteExportColors = function (colors) {
        var result = [];
        var seen = {};
        (Array.isArray(colors) ? colors : []).forEach(function (hex, sourceIndex) {
            if (typeof hex !== 'string') return;
            hex = hex.trim();
            if (!/^#?(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return;
            var rgb = U.hexToRgb(hex);
            var key = rgb.join(',');
            if (seen[key]) return;
            seen[key] = true;
            result.push({
                hex: U.rgbToHex(rgb[0], rgb[1], rgb[2]),
                rgb: rgb,
                order: sourceIndex
            });
        });
        // Export formats and PNG swatches must follow the palette's explicit
        // order, including palettes reordered in the manager. Keep the
        // ordering visible here instead of relying on object-key behavior.
        result.sort(function (a, b) { return a.order - b.order; });
        return result;
    };

    PixelArtStudio.prototype.getPaletteExportGroups = function (palette, uniqueColors) {
        var groups = this.normalizePaletteGroups(palette);
        if (!groups.length) return [];
        var available = {};
        (uniqueColors || []).forEach(function (color) {
            available[String(color.hex).toLowerCase()] = true;
        });
        return groups.map(function (group) {
            return {
                id: group.id,
                name: group.name,
                colors: group.colors.filter(function (color) {
                    return available[String(color).toLowerCase()];
                }).map(function (color) {
                    var match = (uniqueColors || []).find(function (item) {
                        return String(item.hex).toLowerCase() === String(color).toLowerCase();
                    });
                    return match ? match.hex : color;
                })
            };
        }).filter(function (group) { return group.colors.length > 0; });
    };

    PixelArtStudio.prototype.openPaletteExportModal = function (name, colors, palette) {
        var uniqueColors = this.getUniquePaletteExportColors(colors);
        if (!uniqueColors.length) {
            this.showToast('No colors to save', 'warning');
            return;
        }

        this.pendingPaletteExport = {
            name: String(name || 'Palette'),
            colors: uniqueColors,
            groups: this.getPaletteExportGroups(palette, uniqueColors),
            groupLayout: this.getPaletteGroupLayout(palette)
        };
        var summary = U.$('#palette-export-summary');
        if (summary) {
            summary.textContent = this.pendingPaletteExport.name + ' · ' +
                uniqueColors.length + ' unique ' +
                (uniqueColors.length === 1 ? 'color' : 'colors');
        }
        var defaultFormat = U.$('input[name="palette-export-format"][value="jasc"]');
        if (defaultFormat) defaultFormat.checked = true;
        this.openModal('palette-export-modal');
    };

    PixelArtStudio.prototype.buildPaletteExport = function (pending, format) {
        var name = String(pending.name || 'Palette').replace(/[\r\n]+/g, ' ').trim() || 'Palette';
        var colors = pending.colors;
        var metadata = this.getExportMetadata();
        var lines;
        if (format === 'png') {
            var swatchSize = 32;
            var columns = Math.min(16, Math.max(1, colors.length));
            var rows = Math.ceil(colors.length / columns);
            var swatchCanvas = document.createElement('canvas');
            swatchCanvas.width = columns * swatchSize;
            swatchCanvas.height = rows * swatchSize;
            var swatchContext = swatchCanvas.getContext('2d');
            swatchContext.imageSmoothingEnabled = false;
            colors.forEach(function (color, index) {
                var column = index % columns;
                var row = Math.floor(index / columns);
                swatchContext.fillStyle = color.hex;
                swatchContext.fillRect(
                    column * swatchSize,
                    row * swatchSize,
                    swatchSize,
                    swatchSize
                );
            });
            return {
                extension: 'png',
                mime: 'image/png',
                canvas: swatchCanvas
            };
        }
        if (format === 'png-1px' || format === 'png-16x' || format === 'png-32x') {
            var stripSize = format === 'png-1px' ? 1 : (format === 'png-16x' ? 16 : 32);
            var stripCanvas = document.createElement('canvas');
            stripCanvas.width = colors.length * stripSize;
            stripCanvas.height = stripSize;
            var stripContext = stripCanvas.getContext('2d');
            stripContext.imageSmoothingEnabled = false;
            colors.forEach(function (color, index) {
                stripContext.fillStyle = color.hex;
                stripContext.fillRect(index * stripSize, 0, stripSize, stripSize);
            });
            return {
                extension: 'png',
                mime: 'image/png',
                canvas: stripCanvas
            };
        }
        if (format === 'json') {
            return {
                extension: 'json',
                mime: 'application/json',
                content: JSON.stringify({
                    name: name,
                    metadata: metadata,
                    groupLayout: pending.groupLayout,
                    groups: pending.groups,
                    colors: colors.map(function (color) { return color.hex; })
                }, null, 2) + '\n'
            };
        }
        if (format === 'json-oklch') {
            return {
                extension: 'oklch.json',
                mime: 'application/json',
                content: JSON.stringify({
                    name: name,
                    metadata: metadata,
                    colorSpace: 'oklch',
                    groupLayout: pending.groupLayout,
                    groups: pending.groups,
                    colors: colors.map(function (color) {
                        var oklch = U.rgbToOklch(color.rgb[0], color.rgb[1], color.rgb[2]);
                        return {
                            l: Number(oklch[0].toFixed(8)),
                            c: Number(oklch[1].toFixed(8)),
                            h: Number(oklch[2].toFixed(4))
                        };
                    })
                }, null, 2) + '\n'
            };
        }
        if (format === 'hex-txt') {
            return {
                extension: 'txt',
                mime: 'text/plain',
                content: colors.map(function (color) { return color.hex; }).join('\n') + '\n'
            };
        }
        if (format === 'gpl') {
            lines = [
                'GIMP Palette',
                'Name: ' + name,
                '# Title: ' + metadata.title,
                '# Author: ' + metadata.author,
                '# Copyright: ' + metadata.copyright,
                '# License: ' + metadata.license,
                'Columns: ' + Math.min(16, Math.max(1, colors.length)),
                '#'
            ];
            colors.forEach(function (color) {
                lines.push(color.rgb.join(' ') + ' ' + color.hex);
            });
            return {
                extension: 'gpl',
                mime: 'text/plain',
                content: lines.join('\n') + '\n'
            };
        }

        lines = [
            'JASC-PAL',
            '0100',
            String(colors.length)
        ];
        colors.forEach(function (color) {
            lines.push(color.rgb.join(' '));
        });
        lines.push(
            '# Title: ' + metadata.title,
            '# Author: ' + metadata.author,
            '# Copyright: ' + metadata.copyright,
            '# License: ' + metadata.license
        );
        return {
            extension: 'pal',
            mime: 'text/plain',
            content: lines.join('\n') + '\n'
        };
    };

    PixelArtStudio.prototype.confirmPaletteExport = function () {
        var pending = this.pendingPaletteExport;
        if (!pending) {
            this.closeModal('palette-export-modal');
            return;
        }
        var selected = U.$('input[name="palette-export-format"]:checked');
        var format = selected ? selected.value : 'jasc';
        var exported = this.buildPaletteExport(pending, format);
        var filename = pending.name.replace(/[^a-z0-9_-]+/gi, '_').replace(/^_+|_+$/g, '') || 'palette';
        var self = this;
        var finishDownload = function (blob) {
            U.downloadBlob(blob, filename + '.' + exported.extension);
            self.pendingPaletteExport = null;
            self.closeModal('palette-export-modal');
            self.showToast('Palette saved as ' + exported.extension.toUpperCase(), 'success');
        };
        if (exported.canvas) {
            this.canvasToBlob(exported.canvas, exported.mime)
                .then(function (blob) { return addBinaryExportMetadata(blob, self.getExportMetadata()); })
                .then(finishDownload).catch(function () {
                self.showToast('Could not export palette as PNG', 'error');
            });
            return;
        }
        finishDownload(new Blob([exported.content], { type: exported.mime }));
    };

    PixelArtStudio.prototype.savePalette = function () {
        var palette = this.customPalettes[this.activePaletteKey] || PP.get(this.activePaletteKey);
        if (!palette) palette = PP.get('default');
        this.openPaletteExportModal(
            palette && palette.name ? palette.name : 'Palette',
            palette && palette.colors,
            palette
        );
    };

    PixelArtStudio.prototype.importPaletteFile = function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var self = this;
        var fileName = String(file.name || '');
        var ext = fileName.split('.').pop().toLowerCase();
        if (ext === 'aco') {
            self.showToast('ACO format not supported — please convert to PAL, GPL, or JSON', 'warning');
            e.target.value = '';
            return;
        }
        U.readFileAsText(file).then(function (text) {
            var palette = PP.autoParse(text, fileName.replace(/\.[^.]+$/, '') || 'Imported Palette');
            if (!palette) {
                self.showToast('Could not parse palette file', 'error');
                return;
            }
            self.addImportedPalette(palette);
        }).catch(function () {
            self.showToast('Failed to read palette file', 'error');
        });
        e.target.value = '';
    };
