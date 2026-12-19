/* Pixely Studio: palette sorting. Part 29 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.renderPaletteManager = function () {
        var draft = this.paletteManagerDraft;
        var container = U.$('#palette-manager-colors');
        if (!draft || !container) return;
        U.clearChildren(container);
        var self = this;
        if (!draft.colors.length) {
            var empty = document.createElement('div');
            empty.className = 'palette-manager-empty';
            empty.textContent = 'No colors in this palette yet.';
            container.appendChild(empty);
            return;
        }
        draft.colors.forEach(function (color, index) {
            var row = document.createElement('div');
            row.className = 'palette-manager-row';
            row.setAttribute('role', 'listitem');
            row.draggable = true;
            row.dataset.paletteManagerIndex = String(index);

            var handle = document.createElement('span');
            handle.className = 'palette-manager-handle';
            handle.textContent = '⋮⋮';
            handle.title = 'Drag to reorder';
            handle.setAttribute('aria-hidden', 'true');

            var selector = document.createElement('input');
            selector.type = 'checkbox';
            selector.className = 'palette-manager-select';
            selector.dataset.paletteManagerIndex = String(index);
            selector.setAttribute('aria-label', 'Select ' + color + ' for grouping');
            var group = self.getPaletteGroupForColor(draft.groups || [], color);

            var swatch = document.createElement('span');
            swatch.className = 'palette-manager-swatch';
            self._setSwatchBackground(swatch, color);

            var label = document.createElement('span');
            label.className = 'palette-manager-color';
            label.textContent = color;

            var actions = document.createElement('div');
            actions.className = 'palette-manager-row-actions';
            var normalizedColor = String(color || '').toLowerCase();
            var starred = draft.stars.indexOf(normalizedColor) >= 0;
            var star = self.makePaletteManagerButton(
                starred ? '★' : '☆',
                starred ? 'Keep ' + color + ' during optimization (starred)' : 'Keep ' + color + ' during optimization',
                function () { self.togglePaletteManagerStar(index); }
            );
            star.classList.add('palette-manager-star');
            if (starred) star.classList.add('is-starred');
            star.setAttribute('aria-pressed', starred ? 'true' : 'false');
            var up = self.makePaletteManagerButton('↑', 'Move ' + color + ' up', function () {
                self.movePaletteManagerColor(index, index - 1);
            });
            var down = self.makePaletteManagerButton('↓', 'Move ' + color + ' down', function () {
                self.movePaletteManagerColor(index, index + 1);
            });
            var remove = self.makePaletteManagerButton('×', 'Delete ' + color, function () {
                self.removePaletteManagerColor(index);
            });
            up.disabled = index === 0;
            down.disabled = index === draft.colors.length - 1;
            actions.appendChild(star);
            actions.appendChild(up);
            actions.appendChild(down);
            actions.appendChild(remove);

            row.appendChild(handle);
            row.appendChild(selector);
            row.appendChild(swatch);
            row.appendChild(label);
            if (group) {
                var badge = document.createElement('span');
                badge.className = 'palette-manager-group-badge';
                badge.textContent = group.name;
                badge.title = 'Group: ' + group.name;
                actions.insertBefore(badge, actions.firstChild);
            }
            row.appendChild(actions);
            row.addEventListener('dragstart', function (e) {
                self.paletteManagerDragIndex = index;
                row.classList.add('dragging');
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(index));
                }
            });
            row.addEventListener('dragend', function () {
                self.paletteManagerDragIndex = null;
                row.classList.remove('dragging');
                U.$$('.palette-manager-row').forEach(function (item) {
                    item.classList.remove('drag-over');
                });
            });
            row.addEventListener('dragover', function (e) {
                e.preventDefault();
                row.classList.add('drag-over');
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
            });
            row.addEventListener('dragleave', function () {
                row.classList.remove('drag-over');
            });
            row.addEventListener('drop', function (e) {
                e.preventDefault();
                row.classList.remove('drag-over');
                var from = self.paletteManagerDragIndex;
                if (from == null && e.dataTransfer) from = parseInt(e.dataTransfer.getData('text/plain'), 10);
                self.movePaletteManagerColor(from, index);
            });
            container.appendChild(row);
        });
    };

    PixelArtStudio.prototype.makePaletteManagerButton = function (text, title, handler) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'palette-manager-row-button';
        button.textContent = text;
        button.title = title;
        button.setAttribute('aria-label', title);
        button.addEventListener('click', handler);
        return button;
    };

    PixelArtStudio.prototype.movePaletteManagerColor = function (from, to) {
        var draft = this.paletteManagerDraft;
        if (!draft || !isFinite(from) || !isFinite(to) ||
            from < 0 || from >= draft.colors.length) return;
        to = Math.max(0, Math.min(draft.colors.length - 1, to));
        if (from === to) return;
        var moved = draft.colors.splice(from, 1)[0];
        draft.colors.splice(to, 0, moved);
        this.updatePaletteManagerGroups();
        this.renderPaletteManager();
    };

    PixelArtStudio.prototype.removePaletteManagerColor = function (index) {
        var draft = this.paletteManagerDraft;
        if (!draft || index < 0 || index >= draft.colors.length) return;
        if (draft.colors.length <= 1) {
            this.showToast('A palette must keep at least one color', 'warning');
            return;
        }
        draft.colors.splice(index, 1);
        this.updatePaletteManagerGroups();
        this.renderPaletteManager();
    };

    PixelArtStudio.prototype.clusterPaletteColors = function (colors, count, excludedColors) {
        var items = (Array.isArray(colors) ? colors : []).map(function (hex, index) {
            return { hex: hex, rgb: U.hexToRgb(hex), index: index };
        });
        if (!items.length || count <= 0) return [];
        count = Math.min(count, items.length);
        var centers = [items[0].rgb.slice()];
        while (centers.length < count) {
            var farthest = items[0];
            var farthestDistance = -1;
            items.forEach(function (item) {
                var nearest = Infinity;
                centers.forEach(function (center) {
                    var distance = 0;
                    for (var channel = 0; channel < 3; channel++) {
                        var delta = item.rgb[channel] - center[channel];
                        distance += delta * delta;
                    }
                    nearest = Math.min(nearest, distance);
                });
                if (nearest > farthestDistance) {
                    farthestDistance = nearest;
                    farthest = item;
                }
            });
            centers.push(farthest.rgb.slice());
        }

        var assignments = [];
        for (var iteration = 0; iteration < 12; iteration++) {
            var groups = centers.map(function () { return []; });
            items.forEach(function (item, itemIndex) {
                var nearestIndex = 0;
                var nearestDistance = Infinity;
                centers.forEach(function (center, centerIndex) {
                    var distance = 0;
                    for (var channel = 0; channel < 3; channel++) {
                        var delta = item.rgb[channel] - center[channel];
                        distance += delta * delta;
                    }
                    if (distance < nearestDistance) {
                        nearestDistance = distance;
                        nearestIndex = centerIndex;
                    }
                });
                assignments[itemIndex] = nearestIndex;
                groups[nearestIndex].push(item);
            });
            var changed = false;
            groups.forEach(function (group, groupIndex) {
                if (!group.length) return;
                var average = [0, 0, 0];
                group.forEach(function (item) {
                    average[0] += item.rgb[0];
                    average[1] += item.rgb[1];
                    average[2] += item.rgb[2];
                });
                average = average.map(function (value) { return value / group.length; });
                for (var channel = 0; channel < 3; channel++) {
                    if (Math.abs(average[channel] - centers[groupIndex][channel]) > 0.1) changed = true;
                }
                centers[groupIndex] = average;
            });
            if (!changed) break;
        }

        // Assign once more against the final centroids. The last iteration
        // may have moved a centroid after recording its assignments.
        var finalGroups = centers.map(function () { return []; });
        items.forEach(function (item) {
            var nearestIndex = 0;
            var nearestDistance = Infinity;
            centers.forEach(function (center, centerIndex) {
                var distance = 0;
                for (var channel = 0; channel < 3; channel++) {
                    var delta = item.rgb[channel] - center[channel];
                    distance += delta * delta;
                }
                if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearestIndex = centerIndex;
                }
            });
            finalGroups[nearestIndex].push(item);
        });
        var used = {};
        (Array.isArray(excludedColors) ? excludedColors : []).forEach(function (color) {
            used[String(color || '').toLowerCase()] = true;
        });
        var result = [];
        finalGroups.forEach(function (group, groupIndex) {
            if (!group.length) return;
            var average = [0, 0, 0];
            group.forEach(function (item) {
                average[0] += item.rgb[0];
                average[1] += item.rgb[1];
                average[2] += item.rgb[2];
            });
            var hex = U.rgbToHex(
                average[0] / group.length,
                average[1] / group.length,
                average[2] / group.length
            ).toLowerCase();
            // Rounding can collapse two clusters. Use the closest source color
            // for a duplicate so the requested count remains useful.
            if (used[hex]) {
                var replacement = group.slice().sort(function (a, b) {
                    return a.index - b.index;
                }).find(function (item) {
                    return !used[item.hex.toLowerCase()];
                });
                if (replacement) hex = replacement.hex.toLowerCase();
            }
            if (used[hex]) return;
            used[hex] = true;
            result.push({
                color: hex,
                order: Math.min.apply(null, group.map(function (item) { return item.index; }))
            });
        });
        if (result.length < count) {
            items.forEach(function (item) {
                if (result.length >= count) return;
                var hex = item.hex.toLowerCase();
                if (used[hex]) return;
                used[hex] = true;
                result.push({ color: hex, order: item.index });
            });
        }
        return result;
    };

    PixelArtStudio.prototype.optimizePaletteManagerColors = function () {
        var draft = this.paletteManagerDraft;
        var targetInput = U.$('#palette-manager-target');
        var target = targetInput ? parseInt(targetInput.value, 10) : NaN;
        if (!draft || !isFinite(target) || target < 1 || target > 256) {
            this.showToast('Choose a target from 1 to 256 colors', 'warning');
            return;
        }

        var unique = [];
        var seen = {};
        draft.colors.forEach(function (color, index) {
            var normalized = String(color || '').toLowerCase();
            if (!/^#[0-9a-f]{6}$/.test(normalized) || seen[normalized]) return;
            seen[normalized] = true;
            unique.push({ color: normalized, order: index });
        });
        var stars = draft.stars.filter(function (color) { return seen[color]; });
        if (stars.length > target) {
            this.showToast('Target must include all ' + stars.length + ' starred colors', 'warning');
            return;
        }
        if (target >= unique.length) {
            draft.colors = unique.map(function (item) { return item.color; });
            draft.stars = stars;
            this.updatePaletteManagerGroups();
            this.renderPaletteManager();
            this.showToast('Palette already has ' + unique.length + ' unique colors', 'info');
            return;
        }

        var starred = {};
        stars.forEach(function (color) { starred[color] = true; });
        var remaining = unique.filter(function (item) { return !starred[item.color]; });
        var optimized = this.clusterPaletteColors(
            remaining.map(function (item) { return item.color; }),
            target - stars.length,
            stars
        );
        var entries = stars.map(function (color) {
            var original = unique.find(function (item) { return item.color === color; });
            return { color: color, order: original ? original.order : 0 };
        }).concat(optimized);
        entries.sort(function (a, b) { return a.order - b.order; });
        draft.colors = entries.map(function (entry) { return entry.color; });
        draft.stars = stars.filter(function (color) { return draft.colors.indexOf(color) >= 0; });
        this.updatePaletteManagerGroups();
        this.renderPaletteManager();
        this.showToast('Optimized palette to ' + draft.colors.length + ' colors', 'success');
    };

    PixelArtStudio.prototype.sortPaletteManagerColors = function () {
        var draft = this.paletteManagerDraft;
        if (!draft || draft.colors.length < 2) return;
        var remaining = draft.colors.slice();
        var sorted = [remaining.shift()];
        while (remaining.length) {
            var previous = U.hexToRgb(sorted[sorted.length - 1]);
            var bestIndex = 0;
            var bestDistance = Infinity;
            remaining.forEach(function (color, index) {
                var rgb = U.hexToRgb(color);
                var distance = 0;
                for (var channel = 0; channel < 3; channel++) {
                    var delta = previous[channel] - rgb[channel];
                    distance += delta * delta;
                }
                if (distance < bestDistance) {
                    bestDistance = distance;
                    bestIndex = index;
                }
            });
            sorted.push(remaining.splice(bestIndex, 1)[0]);
        }
        draft.colors = sorted;
        this.updatePaletteManagerGroups();
        this.renderPaletteManager();
    };
