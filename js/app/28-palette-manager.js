/* Pixely Studio: palette manager. Part 28 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.openPaletteContextMenu = function (swatch, color, x, y) {
        var menu = U.$('#palette-context-menu');
        var removeButton = U.$('#palette-remove-color');
        if (!menu || !removeButton) return;
        this.closePaletteContextMenu();
        var index = swatch && swatch.dataset ? parseInt(swatch.dataset.paletteIndex, 10) : NaN;
        if (!isFinite(index)) index = -1;
        this.paletteContext = {
            paletteKey: this.activePaletteKey,
            color: color,
            index: index
        };
        removeButton.textContent = this._isTransparent(color)
            ? 'Transparent cannot be removed'
            : 'Remove ' + color;
        removeButton.disabled = this._isTransparent(color);
        var palette = this.customPalettes[this.activePaletteKey] || PP.get(this.activePaletteKey);
        var canMove = !this._isTransparent(color) && palette && palette.colors &&
            palette.colors.length > 1;
        var moves = {
            left: U.$('#palette-move-left'),
            right: U.$('#palette-move-right'),
            beginning: U.$('#palette-move-beginning'),
            end: U.$('#palette-move-end')
        };
        Object.keys(moves).forEach(function (direction) {
            if (moves[direction]) moves[direction].disabled = !canMove;
        });
        menu.classList.add('show');
        menu.setAttribute('aria-hidden', 'false');
        var rect = swatch.getBoundingClientRect();
        var menuRect = menu.getBoundingClientRect();
        var left = typeof x === 'number' ? x : rect.left;
        var top = typeof y === 'number' ? y + 8 : rect.bottom + 4;
        left = Math.max(8, Math.min(left, window.innerWidth - menuRect.width - 8));
        top = Math.max(8, Math.min(top, window.innerHeight - menuRect.height - 8));
        menu.style.left = left + 'px';
        menu.style.top = top + 'px';
        removeButton.focus();
    };

    PixelArtStudio.prototype.closePaletteContextMenu = function () {
        var menu = U.$('#palette-context-menu');
        if (menu) {
            menu.classList.remove('show');
            menu.setAttribute('aria-hidden', 'true');
        }
        this.paletteContext = null;
    };

    PixelArtStudio.prototype.removePaletteColor = function (paletteKey, color) {
        if (this._isTransparent(color)) return;
        var palette = this.customPalettes[paletteKey] || PP.get(paletteKey);
        if (!palette || !palette.colors) return;
        var colorKey = String(color).toLowerCase();
        var index = -1;
        for (var i = 0; i < palette.colors.length; i++) {
            if (String(palette.colors[i]).toLowerCase() === colorKey) {
                index = i;
                break;
            }
        }
        if (index < 0) return;
        if (palette.colors.length <= 1) {
            this.showToast('A palette must keep at least one color', 'warning');
            return;
        }

        var editable = this.ensureEditablePalette(paletteKey);
        paletteKey = editable.key;
        palette = editable.palette;
        palette.colors.splice(index, 1);
        this.setPaletteGroups(palette, palette.groups, this.getPaletteGroupLayout(palette));
        this.loadPalette(paletteKey);
        this.persistCustomPalettes();
        this.showToast('Removed ' + color + ' from ' + palette.name, 'success');
    };

    PixelArtStudio.prototype.movePaletteColor = function (paletteKey, color, index, direction) {
        if (this._isTransparent(color)) return;
        var palette = this.customPalettes[paletteKey] || PP.get(paletteKey);
        if (!palette || !palette.colors || palette.colors.length < 2) return;
        var editable = this.ensureEditablePalette(paletteKey);
        paletteKey = editable.key;
        palette = editable.palette;
        var colorKey = String(color).toLowerCase();
        var sourceIndex = typeof index === 'number' && index >= 0 &&
            index < palette.colors.length &&
            String(palette.colors[index]).toLowerCase() === colorKey
            ? index : -1;
        if (sourceIndex < 0) {
            sourceIndex = palette.colors.findIndex(function (item) {
                return String(item).toLowerCase() === colorKey;
            });
        }
        if (sourceIndex < 0) return;

        var targetIndex = sourceIndex;
        if (direction === 'left') targetIndex--;
        else if (direction === 'right') targetIndex++;
        else if (direction === 'beginning') targetIndex = 0;
        else if (direction === 'end') targetIndex = palette.colors.length - 1;
        targetIndex = Math.max(0, Math.min(palette.colors.length - 1, targetIndex));
        if (targetIndex === sourceIndex) return;

        var moved = palette.colors.splice(sourceIndex, 1)[0];
        palette.colors.splice(targetIndex, 0, moved);
        this.setPaletteGroups(palette, palette.groups, this.getPaletteGroupLayout(palette));
        this.loadPalette(paletteKey);
        this.persistCustomPalettes();
        this.showToast('Moved ' + color + ' ' +
            (direction === 'beginning' ? 'to the beginning' :
                direction === 'end' ? 'to the end' :
                    direction === 'left' ? 'left' : 'right'), 'success');
    };

    PixelArtStudio.prototype.openPaletteManager = function () {
        var palette = this.customPalettes[this.activePaletteKey] || PP.get(this.activePaletteKey);
        if (!palette || !Array.isArray(palette.colors)) {
            this.showToast('No palette is selected', 'warning');
            return;
        }
        var stars = this.getPaletteStars(this.activePaletteKey, palette);
        this.paletteManagerDraft = {
            paletteKey: this.activePaletteKey,
            name: palette.name || 'Palette',
            colors: palette.colors.slice(),
            groups: this.normalizePaletteGroups(palette).map(function (group) {
                return { id: group.id, name: group.name, colors: group.colors.slice() };
            }),
            groupLayout: this.getPaletteGroupLayout(palette),
            stars: stars,
            canDelete: !!this.customPalettes[this.activePaletteKey]
        };
        var nameInput = U.$('#palette-manager-name');
        if (nameInput) nameInput.value = this.paletteManagerDraft.name;
        var targetInput = U.$('#palette-manager-target');
        if (targetInput) targetInput.value = String(Math.max(1, this.getUniquePaletteColorCount(this.paletteManagerDraft.colors)));
        var layoutSelect = U.$('#palette-manager-layout');
        if (layoutSelect) layoutSelect.value = this.paletteManagerDraft.groupLayout;
        var groupNameInput = U.$('#palette-manager-group-name');
        if (groupNameInput) groupNameInput.value = '';
        var deleteButton = U.$('#palette-manager-delete');
        if (deleteButton) {
            deleteButton.disabled = !this.paletteManagerDraft.canDelete;
            deleteButton.title = this.paletteManagerDraft.canDelete
                ? 'Delete this custom palette'
                : 'Built-in palettes cannot be deleted';
        }
        this.renderPaletteManager();
        this.openModal('palette-manager-modal');
    };

    PixelArtStudio.prototype.getPaletteManagerSelectedIndexes = function () {
        var container = U.$('#palette-manager-colors');
        if (!container) return [];
        return Array.prototype.map.call(
            container.querySelectorAll('.palette-manager-select:checked'),
            function (input) { return parseInt(input.dataset.paletteManagerIndex, 10); }
        ).filter(function (index) { return isFinite(index); });
    };

    PixelArtStudio.prototype.updatePaletteManagerGroups = function () {
        var draft = this.paletteManagerDraft;
        if (!draft) return;
        draft.groups = this.normalizePaletteGroups({
            colors: draft.colors,
            groups: draft.groups
        }).map(function (group) {
            return { id: group.id, name: group.name, colors: group.colors.slice() };
        });
    };

    PixelArtStudio.prototype.groupPaletteManagerColors = function () {
        var draft = this.paletteManagerDraft;
        var nameInput = U.$('#palette-manager-group-name');
        var name = nameInput ? nameInput.value.trim() : '';
        var indexes = this.getPaletteManagerSelectedIndexes();
        if (!draft || !indexes.length) {
            this.showToast('Select one or more colors to group', 'warning');
            return;
        }
        if (!name) {
            this.showToast('Enter a group name', 'warning');
            if (nameInput) nameInput.focus();
            return;
        }
        var selected = {};
        indexes.forEach(function (index) {
            if (draft.colors[index]) selected[String(draft.colors[index]).toLowerCase()] = true;
        });
        var existing = draft.groups.find(function (group) {
            return group.name.toLowerCase() === name.toLowerCase();
        });
        if (!existing) {
            existing = { id: 'group_' + Date.now(), name: name, colors: [] };
            draft.groups.push(existing);
        } else {
            existing.name = name;
        }
        draft.groups.forEach(function (group) {
            group.colors = group.colors.filter(function (color) {
                return !selected[String(color).toLowerCase()];
            });
        });
        indexes.forEach(function (index) {
            var color = String(draft.colors[index] || '').toLowerCase();
            if (color && existing.colors.indexOf(color) < 0) existing.colors.push(color);
        });
        this.updatePaletteManagerGroups();
        this.renderPaletteManager();
        this.showToast('Grouped ' + indexes.length + ' color' + (indexes.length === 1 ? '' : 's') + ' as ' + name, 'success');
    };

    PixelArtStudio.prototype.ungroupPaletteManagerColors = function () {
        var draft = this.paletteManagerDraft;
        var indexes = this.getPaletteManagerSelectedIndexes();
        if (!draft || !indexes.length) {
            this.showToast('Select one or more grouped colors', 'warning');
            return;
        }
        var selected = {};
        indexes.forEach(function (index) {
            if (draft.colors[index]) selected[String(draft.colors[index]).toLowerCase()] = true;
        });
        draft.groups.forEach(function (group) {
            group.colors = group.colors.filter(function (color) {
                return !selected[String(color).toLowerCase()];
            });
        });
        this.updatePaletteManagerGroups();
        this.renderPaletteManager();
    };

    PixelArtStudio.prototype.getPaletteStars = function (paletteKey, palette) {
        var stored = this.paletteStars[paletteKey];
        if (!Array.isArray(stored) && palette && Array.isArray(palette.stars)) stored = palette.stars;
        if (!Array.isArray(stored)) return [];
        var available = {};
        var result = [];
        (palette && Array.isArray(palette.colors) ? palette.colors : []).forEach(function (color) {
            var normalized = String(color || '').toLowerCase();
            if (/^#[0-9a-f]{6}$/.test(normalized)) available[normalized] = true;
        });
        stored.forEach(function (color) {
            var normalized = String(color || '').toLowerCase();
            if (available[normalized] && result.indexOf(normalized) < 0) result.push(normalized);
        });
        return result;
    };

    PixelArtStudio.prototype.persistPaletteStars = function () {
        if (!this.storage) return;
        try {
            this.storage.setItem('pixelcraft_palette_stars', JSON.stringify(this.paletteStars));
        } catch (err) { /* ignore quota errors */ }
    };

    PixelArtStudio.prototype.loadPaletteStars = function () {
        if (!this.storage) return;
        try {
            var saved = this.storage.getItem('pixelcraft_palette_stars');
            if (saved) {
                var parsed = JSON.parse(saved);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    this.paletteStars = parsed;
                }
            }
        } catch (err) { this.paletteStars = {}; }
    };

    PixelArtStudio.prototype.getUniquePaletteColorCount = function (colors) {
        var seen = {};
        var count = 0;
        (Array.isArray(colors) ? colors : []).forEach(function (color) {
            var normalized = String(color || '').toLowerCase();
            if (!/^#[0-9a-f]{6}$/.test(normalized) || seen[normalized]) return;
            seen[normalized] = true;
            count++;
        });
        return count;
    };

    PixelArtStudio.prototype.togglePaletteManagerStar = function (index) {
        var draft = this.paletteManagerDraft;
        if (!draft || index < 0 || index >= draft.colors.length) return;
        var color = String(draft.colors[index] || '').toLowerCase();
        if (!/^#[0-9a-f]{6}$/.test(color)) return;
        var starIndex = draft.stars.indexOf(color);
        if (starIndex >= 0) {
            draft.stars.splice(starIndex, 1);
        } else {
            draft.stars.push(color);
        }
        // Stars are preferences in their own right, so keep them even if the
        // user closes the manager without saving the palette's other edits.
        this.paletteStars[draft.paletteKey] = draft.stars.slice();
        this.persistPaletteStars();
        this.renderPaletteManager();
    };
