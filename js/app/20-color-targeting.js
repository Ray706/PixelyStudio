/* Pixely Studio: color targeting. Part 20 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.updateColorTargetingUI = function () {
        var toggle = U.$('#toggle-color-targeting');
        if (toggle) {
            toggle.classList.toggle('active', this.colorTargetingEnabled);
            toggle.setAttribute('aria-pressed', this.colorTargetingEnabled ? 'true' : 'false');
            toggle.textContent = this.colorTargetingEnabled ? 'Enabled' : 'Enable';
        }
        var picker = U.$('#pick-effect-color');
        if (picker) {
            picker.classList.toggle('active', this.colorTargetPickerActive);
            picker.textContent = this.colorTargetPickerActive ? 'Click Canvas…' : 'Pick from Canvas';
            picker.setAttribute('aria-pressed', this.colorTargetPickerActive ? 'true' : 'false');
        }
    };

    PixelArtStudio.prototype.toggleColorTargetPicker = function () {
        if (this.colorTargetPickerActive) {
            this.colorTargetPickerActive = false;
            this.setColorPickGridSuppressed(false);
            this.selectTool(this.currentTool);
            this.updateColorTargetingUI();
            this.showToast('Canvas color picker cancelled', 'info');
            return;
        }
        this.setPaletteTab('targets');
        this.colorTargetPickerActive = true;
        this.setColorPickGridSuppressed(true);
        this.updateColorTargetingUI();
        this.canvas.style.cursor = 'copy';
        this.showToast('Click a canvas pixel to add its color', 'info');
    };

    PixelArtStudio.prototype.addEffectColorFromCanvas = function (x, y) {
        var ctx = this.getLayerCtx();
        var pixel = this.sampleCanvasPixel(ctx, x, y);
        if (!pixel) return;
        var color = pixel.a === 0 ? TRANSPARENT :
            U.rgbToHex(pixel.r, pixel.g, pixel.b).toLowerCase();
        this.addEffectColor(color);
        this.colorTargetPickerActive = false;
        this.setColorPickGridSuppressed(false);
        this.selectTool(this.currentTool);
        this.updateColorTargetingUI();
    };

    PixelArtStudio.prototype.addEffectColor = function (color) {
        var normalized = this.normalizeEffectColor(color);
        if (normalized === null) return false;
        if (this.effectColors.indexOf(normalized) >= 0) {
            this.showToast('Color is already a target', 'info');
            return false;
        }
        this.effectColors.push(normalized);
        this.renderEffectColors();
        this.showToast(normalized === TRANSPARENT ? 'Added transparent' : 'Added ' + normalized, 'success');
        return true;
    };

    PixelArtStudio.prototype.removeEffectColor = function (color) {
        var normalized = this.normalizeEffectColor(color);
        var index = this.effectColors.indexOf(normalized);
        if (index < 0) return;
        this.effectColors.splice(index, 1);
        this.renderEffectColors();
        if (this.colorTargetingEnabled && !this.effectColors.length) {
            this.colorTargetingEnabled = false;
            this.updateColorTargetingUI();
            this.showToast('Color targeting disabled because the list is empty', 'info');
        }
    };

    PixelArtStudio.prototype.renderEffectColors = function () {
        var container = U.$('#effect-colors-list');
        if (!container) return;
        U.clearChildren(container);
        var self = this;
        if (!this.effectColors.length) {
            var empty = document.createElement('div');
            empty.className = 'target-colors-empty';
            empty.textContent = 'No target colors yet';
            container.appendChild(empty);
        } else {
            this.effectColors.forEach(function (color) {
                var item = document.createElement('div');
                item.className = 'target-color-item';
                item.setAttribute('role', 'listitem');

                var swatch = document.createElement('div');
                swatch.className = 'palette-color target-color-swatch';
                self._setSwatchBackground(swatch, color);
                swatch.setAttribute('aria-hidden', 'true');

                var label = document.createElement('span');
                label.className = 'target-color-label';
                label.textContent = self._isTransparent(color) ? 'Transparent' : color;

                var remove = document.createElement('button');
                remove.className = 'target-color-remove';
                remove.type = 'button';
                remove.textContent = '×';
                remove.title = 'Remove ' + (self._isTransparent(color) ? 'transparent' : color);
                remove.setAttribute('aria-label', remove.title);
                remove.addEventListener('click', function () {
                    self.removeEffectColor(color);
                });

                item.appendChild(swatch);
                item.appendChild(label);
                item.appendChild(remove);
                container.appendChild(item);
            });
        }
        this.updateColorTargetingUI();
    };

    // ============================================================
    //  PALETTES
    // ============================================================

    PixelArtStudio.prototype.getPaletteEntries = function () {
        var self = this;
        var originOrder = { 'Built-in': 0, 'Lospec': 1, 'Imported': 2 };
        var entries = PP.list().map(function (p) {
            return {
                key: p.key,
                name: p.name,
                count: p.count,
                origin: p.origin || 'Built-in'
            };
        });
        Object.keys(this.customPalettes).forEach(function (key) {
            var palette = self.customPalettes[key];
            entries.push({
                key: key,
                name: palette.name,
                count: palette.colors.length,
                origin: palette.origin || 'Imported'
            });
        });
        entries.sort(function (a, b) {
            var originDelta = (originOrder[a.origin] == null ? 99 : originOrder[a.origin]) -
                (originOrder[b.origin] == null ? 99 : originOrder[b.origin]);
            if (originDelta !== 0) return originDelta;
            if (a.origin !== b.origin) return a.origin.localeCompare(b.origin);
            if (a.count !== b.count) return a.count - b.count;
            return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        });
        return entries;
    };

    PixelArtStudio.prototype.populatePaletteSelect = function () {
        var sel = U.$('#palette-select');
        if (!sel) return;
        var selectedKey = this.activePaletteKey || sel.value || 'default';
        U.clearChildren(sel);
        var entries = this.getPaletteEntries();
        var groups = {};
        entries.forEach(function (p) {
            var groupKey = p.origin + '|' + p.count;
            var group = groups[groupKey];
            if (!group) {
                group = document.createElement('optgroup');
                group.label = p.origin + ' · ' + p.count + (p.count === 1 ? ' color' : ' colors');
                groups[groupKey] = group;
                sel.appendChild(group);
            }
            var opt = document.createElement('option');
            opt.value = p.key;
            opt.textContent = p.name + ' (' + p.count + ')';
            group.appendChild(opt);
        });
        sel.value = selectedKey;
        if (sel.value !== selectedKey) sel.value = 'default';
    };

    PixelArtStudio.prototype.getPaletteForKey = function (key) {
        return this.customPalettes[key] || PP.get(key) || null;
    };

    PixelArtStudio.prototype.openPaletteGallery = function () {
        var frame = this.frames[this.currentFrame];
        var sourceCanvas = frame && frame.canvases[this.currentLayer];
        if (!sourceCanvas) {
            this.showToast('No selected frame or layer is available to preview', 'warning');
            return;
        }

        this.paletteGallerySource = {
            frameIndex: this.currentFrame,
            layerIndex: this.currentLayer,
            canvas: sourceCanvas
        };
        this.paletteGallerySelections = [];
        this.paletteGalleryViewportStates = [];
        this.paletteGallerySearch = '';
        var searchInput = U.$('#palette-gallery-search-input');
        if (searchInput) searchInput.value = '';
        this.paletteGalleryTab = 0;
        var isMobile = window.matchMedia &&
            window.matchMedia('(max-width: 760px)').matches;
        this.paletteGalleryView = isMobile ? 'tabbed' : 'quadrant';
        var frameName = this.getFrameName ? this.getFrameName(this.currentFrame) :
            'Frame ' + (this.currentFrame + 1);
        var layer = this.layers[this.currentLayer];
        var layerName = layer && layer.name ? layer.name : 'Layer ' + (this.currentLayer + 1);
        var help = U.$('#palette-gallery-help');
        if (help) {
            help.textContent = 'Previewing ' + frameName + ' · ' + layerName +
                '. These previews do not change your project.';
        }
        this.openModal('palette-gallery-modal');
        this.renderPaletteGallery();

        // The initial palette list is available synchronously. If Lospec files
        // are still loading, refresh the gallery options when they arrive.
        if (PP && PP.loadExternalPalettes) {
            var self = this;
            PP.loadExternalPalettes().then(function () {
                var modal = U.$('#palette-gallery-modal');
                if (modal && modal.classList.contains('show')) self.renderPaletteGallery();
            });
        }
    };

    PixelArtStudio.prototype.getPaletteGalleryDefaultKeys = function (entries) {
        var preferred = [
            this.activePaletteKey,
            'default',
            'gameboy',
            'pico8',
            'lospec_endesga_32'
        ];
        var available = {};
        entries.forEach(function (entry) { available[entry.key] = true; });
        var keys = [];
        preferred.forEach(function (key) {
            if (available[key] && keys.indexOf(key) < 0 && keys.length < 4) keys.push(key);
        });
        entries.some(function (entry) {
            if (keys.length >= 4) return true;
            if (keys.indexOf(entry.key) < 0) keys.push(entry.key);
            return false;
        });
        return keys;
    };

    PixelArtStudio.prototype.renderPaletteGalleryOptions = function (entries) {
        var self = this;
        U.$$('.palette-gallery-select').forEach(function (select, slot) {
            var groups = {};
            U.clearChildren(select);
            select.disabled = !entries.length;
            if (!entries.length) {
                var emptyOption = document.createElement('option');
                emptyOption.value = '';
                emptyOption.textContent = 'No palettes match the search';
                select.appendChild(emptyOption);
                return;
            }
            entries.forEach(function (entry) {
                var groupKey = entry.origin + '|' + entry.count;
                var group = groups[groupKey];
                if (!group) {
                    group = {
                        origin: entry.origin,
                        count: entry.count,
                        entries: []
                    };
                    groups[groupKey] = group;
                }
                group.entries.push(entry);
            });
            Object.keys(groups).forEach(function (groupKey) {
                var group = groups[groupKey];
                var optgroup = document.createElement('optgroup');
                optgroup.label = group.origin + ' · ' + group.count +
                    (group.count === 1 ? ' color' : ' colors');
                group.entries.forEach(function (entry) {
                    var option = document.createElement('option');
                    option.value = entry.key;
                    option.textContent = entry.name + ' (' + entry.count + ')';
                    optgroup.appendChild(option);
                });
                select.appendChild(optgroup);
            });
            var key = self.paletteGallerySelections[slot];
            if (!entries.some(function (entry) { return entry.key === key; })) {
                key = entries[slot] ? entries[slot].key : (entries[0] && entries[0].key);
                self.paletteGallerySelections[slot] = key;
            }
            select.value = key || '';
        });
    };

    PixelArtStudio.prototype.getFilteredPaletteGalleryEntries = function (entries) {
        var query = String(this.paletteGallerySearch || '').trim().toLowerCase();
        if (!query) return entries;
        var normalizedQuery = query.replace(/[^a-z0-9]+/g, '');
        return entries.filter(function (entry) {
            var haystack = (entry.name + ' ' + entry.origin + ' ' + entry.count)
                .toLowerCase();
            return haystack.indexOf(query) >= 0 ||
                haystack.replace(/[^a-z0-9]+/g, '').indexOf(normalizedQuery) >= 0;
        });
    };

    PixelArtStudio.prototype.renderPaletteGallery = function () {
        var allEntries = this.getPaletteEntries();
        var entries = this.getFilteredPaletteGalleryEntries(allEntries);
        var searchCount = U.$('#palette-gallery-search-count');
        if (searchCount) {
            searchCount.textContent = this.paletteGallerySearch
                ? entries.length + (entries.length === 1 ? ' match' : ' matches')
                : allEntries.length + (allEntries.length === 1 ? ' palette' : ' palettes');
        }
        if (!allEntries.length) return;
        if (!this.paletteGallerySelections.length) {
            this.paletteGallerySelections = this.getPaletteGalleryDefaultKeys(allEntries);
        }
        this.renderPaletteGalleryOptions(entries);
        for (var slot = 0; slot < 4; slot++) {
            this.renderPaletteGalleryCard(slot);
        }
        this.setPaletteGalleryView(this.paletteGalleryView);
        this.setPaletteGalleryTab(this.paletteGalleryTab);
    };

    PixelArtStudio.prototype.getPaletteGalleryRgb = function (key) {
        var palette = this.getPaletteForKey(key);
        if (!palette || !Array.isArray(palette.colors)) return [];
        var seen = {};
        return palette.colors.map(function (hex) {
            var rgb = U.hexToRgb(hex);
            if (!rgb || rgb.length < 3) return null;
            var normalized = rgb.join(',');
            if (seen[normalized]) return null;
            seen[normalized] = true;
            return rgb;
        }).filter(function (rgb) { return !!rgb; });
    };

    PixelArtStudio.prototype.mapPaletteGalleryPixels = function (data, palette) {
        var cache = {};
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;
            var key = data[i] + ',' + data[i + 1] + ',' + data[i + 2];
            var mapped = cache[key];
            if (!mapped) {
                mapped = this.nearestPaletteColor(data[i], data[i + 1], data[i + 2], palette);
                cache[key] = mapped;
            }
            data[i] = mapped[0];
            data[i + 1] = mapped[1];
            data[i + 2] = mapped[2];
        }
    };

    PixelArtStudio.prototype.getPaletteGalleryViewportState = function (slot) {
        if (!this.paletteGalleryViewportStates[slot]) {
            this.paletteGalleryViewportStates[slot] = {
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
        return this.paletteGalleryViewportStates[slot];
    };
