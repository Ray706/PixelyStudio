/* Pixely Studio: frame manage dialog. Part 35 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.renderFrameManageList = function () {
        var container = U.$('#frame-manage-list');
        if (!container || !this.frameManageDraft) return;
        U.clearChildren(container);
        var self = this;
        var selectedIndex = this.frameManageDraft.indexOf(this.frameManageSelection);
        if (selectedIndex < 0 && this.frameManageDraft.length) {
            selectedIndex = 0;
            this.frameManageSelection = this.frameManageDraft[0];
        }
        this.updateFrameManageActions();

        this.frameManageDraft.forEach(function (entry, draftIndex) {
            var frameName = self.getFrameManageName(entry, draftIndex);
            var row = document.createElement('div');
            row.className = 'frame-manage-row' +
                (entry === self.frameManageSelection ? ' selected' : '');
            row.setAttribute('role', 'listitem');
            row.setAttribute('aria-current', entry === self.frameManageSelection ? 'true' : 'false');
            row.frameManageEntry = entry;
            row.addEventListener('click', function () {
                self.selectFrameManageEntry(entry);
            });

            var position = document.createElement('span');
            position.className = 'frame-manage-position';
            position.textContent = String(draftIndex + 1);
            position.setAttribute('aria-hidden', 'true');

            var label = document.createElement('span');
            label.className = 'frame-manage-name';
            label.textContent = frameName;
            label.title = 'Double-click or double-tap to rename';
            label.tabIndex = 0;
            label.setAttribute('role', 'button');
            label.setAttribute('aria-label', frameName + ', press Enter or double-click to rename');
            label.addEventListener('focus', function () {
                self.selectFrameManageEntry(entry);
            });
            label.addEventListener('dblclick', function (event) {
                event.preventDefault();
                event.stopPropagation();
                self.frameManageLastTap = null;
                self.beginFrameManageRename(entry, label, draftIndex);
            });
            label.addEventListener('pointerup', function (event) {
                if (event.pointerType !== 'touch') return;
                event.stopPropagation();
                var now = Date.now();
                var previousTap = self.frameManageLastTap;
                if (previousTap && previousTap.entry === entry && now - previousTap.time < 500) {
                    self.frameManageLastTap = null;
                    self.beginFrameManageRename(entry, label, draftIndex);
                } else {
                    self.frameManageLastTap = { entry: entry, time: now };
                }
            });
            label.addEventListener('keydown', function (event) {
                if (event.key !== 'Enter' && event.key !== 'F2') return;
                event.preventDefault();
                event.stopPropagation();
                self.beginFrameManageRename(entry, label, draftIndex);
            });

            var controls = document.createElement('span');
            controls.className = 'frame-manage-controls';

            var up = document.createElement('button');
            up.type = 'button';
            up.className = 'btn-small frame-manage-button';
            up.textContent = '↑';
            up.title = 'Move ' + frameName + ' earlier';
            up.setAttribute('aria-label', up.title);
            up.disabled = draftIndex === 0;
            up.addEventListener('click', function (event) {
                event.stopPropagation();
                self.moveFrameInManageDraft(draftIndex, draftIndex - 1);
            });

            var down = document.createElement('button');
            down.type = 'button';
            down.className = 'btn-small frame-manage-button';
            down.textContent = '↓';
            down.title = 'Move ' + frameName + ' later';
            down.setAttribute('aria-label', down.title);
            down.disabled = draftIndex === self.frameManageDraft.length - 1;
            down.addEventListener('click', function (event) {
                event.stopPropagation();
                self.moveFrameInManageDraft(draftIndex, draftIndex + 1);
            });

            controls.appendChild(up);
            controls.appendChild(down);
            row.appendChild(position);
            row.appendChild(label);
            row.appendChild(controls);
            container.appendChild(row);
        });
    };

    PixelArtStudio.prototype.beginFrameManageRename = function (entry, label, draftIndex) {
        if (!this.frameManageDraft || !entry || !label || !label.parentNode) return;
        this.selectFrameManageEntry(entry);
        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'frame-manage-name-input';
        input.maxLength = 120;
        input.value = entry.name || this.getFrameManageName(entry, draftIndex);
        input.setAttribute('aria-label', 'Rename ' + this.getFrameManageName(entry, draftIndex));
        label.parentNode.replaceChild(input, label);
        var self = this;
        var finished = false;
        function finish(commit) {
            if (finished) return;
            finished = true;
            if (commit) entry.name = input.value.trim().substring(0, 120) || null;
            self.renderFrameManageList();
        }
        input.addEventListener('keydown', function (event) {
            event.stopPropagation();
            if (event.key === 'Enter') {
                event.preventDefault();
                finish(true);
            } else if (event.key === 'Escape') {
                event.preventDefault();
                finish(false);
            }
        });
        input.addEventListener('blur', function () { finish(true); });
        input.focus();
        input.select();
    };

    PixelArtStudio.prototype.moveFrameInManageDraft = function (from, to) {
        if (!this.frameManageDraft || from < 0 || to < 0 ||
            from >= this.frameManageDraft.length || to >= this.frameManageDraft.length) return;
        if (from === to) return;
        var item = this.frameManageDraft.splice(from, 1)[0];
        this.frameManageDraft.splice(to, 0, item);
        this.frameManageSelection = item;
        this.renderFrameManageList();
    };

    PixelArtStudio.prototype.insertFrameInManageDraft = function (position) {
        if (!this.frameManageDraft || !this.frameManageDraft.length) return;
        var selectedIndex = this.frameManageDraft.indexOf(this.frameManageSelection);
        if (selectedIndex < 0) return;
        var self = this;
        var template = this.frameManageDraft[selectedIndex].frame;
        var canvases = this.layers.map(function (_, layerIndex) {
            return template && template.canvases[layerIndex] ? self.createLayerCanvas() : null;
        });
        var draftFrames = this.frameManageDraft.map(function (e) { return e.frame; });
        var entry = { frame: { id: this.createFrameId(), defaultNumber: this.nextFrameDefaultNumber(draftFrames), canvases: canvases }, name: null };
        var insertAt = selectedIndex + (position === 'after' ? 1 : 0);
        this.frameManageDraft.splice(insertAt, 0, entry);
        this.frameManageSelection = entry;
        this.renderFrameManageList();
    };

    PixelArtStudio.prototype.deleteFrameFromManageDraft = function () {
        if (!this.frameManageDraft || this.frameManageDraft.length <= 1) return;
        var selectedIndex = this.frameManageDraft.indexOf(this.frameManageSelection);
        if (selectedIndex < 0) return;
        this.frameManageDraft.splice(selectedIndex, 1);
        this.frameManageSelection = this.frameManageDraft[
            Math.min(selectedIndex, this.frameManageDraft.length - 1)
        ];
        this.renderFrameManageList();
    };

    PixelArtStudio.prototype.openFrameRangeDeleteModal = function () {
        if (!this.frameManageDraft || this.frameManageDraft.length <= 1) return;
        var from = U.$('#frame-range-delete-from');
        var to = U.$('#frame-range-delete-to');
        if (!from || !to) return;
        var length = this.frameManageDraft.length;
        var selectedIndex = Math.max(0, this.frameManageDraft.indexOf(this.frameManageSelection));
        from.max = String(length);
        to.max = String(length);
        from.value = String(selectedIndex + 1);
        to.value = String(selectedIndex + 1);
        this.updateFrameRangeDeleteStatus();
        this.openModal('frame-range-delete-modal');
    };

    PixelArtStudio.prototype.getFrameRangeDeleteBounds = function () {
        var length = this.frameManageDraft ? this.frameManageDraft.length : 0;
        var fromInput = U.$('#frame-range-delete-from');
        var toInput = U.$('#frame-range-delete-to');
        var from = parseInt(fromInput ? fromInput.value : '', 10);
        var to = parseInt(toInput ? toInput.value : '', 10);
        var error = '';
        if (!isFinite(from) || !isFinite(to)) {
            error = 'Enter the first and last frame numbers.';
        } else if (from < 1 || to > length) {
            error = 'Frame numbers run from 1 to ' + length + '.';
        } else if (from > to) {
            error = 'The first frame must come before the last frame.';
        } else if (to - from + 1 >= length) {
            error = 'At least one frame must remain.';
        }
        return { from: from, to: to, count: error ? 0 : to - from + 1, error: error };
    };

    PixelArtStudio.prototype.updateFrameRangeDeleteStatus = function () {
        var status = U.$('#frame-range-delete-status');
        var confirm = U.$('#frame-range-delete-confirm');
        var range = this.getFrameRangeDeleteBounds();
        if (status) {
            status.textContent = range.error
                ? range.error
                : 'Frames ' + range.from + '–' + range.to + ' (' + range.count +
                    (range.count === 1 ? ' frame' : ' frames') + ') will be deleted.';
            status.classList.toggle('is-error', !!range.error);
        }
        if (confirm) confirm.disabled = !!range.error;
    };

    PixelArtStudio.prototype.confirmFrameRangeDelete = function () {
        var draft = this.frameManageDraft;
        var range = this.getFrameRangeDeleteBounds();
        if (!draft || range.error) return;
        var removed = draft.splice(range.from - 1, range.count);
        if (removed.indexOf(this.frameManageSelection) >= 0) {
            this.frameManageSelection = draft[Math.min(range.from - 1, draft.length - 1)] || null;
        }
        this.closeModal('frame-range-delete-modal');
        this.renderFrameManageList();
    };

    PixelArtStudio.prototype.confirmFrameManage = function () {
        var draft = this.frameManageDraft;
        if (!draft) {
            this.closeModal('frame-manage-modal');
            return;
        }
        var self = this;
        var changed = draft.length !== this.frames.length || draft.some(function (entry, index) {
            var frame = self.frames[index];
            var name = String(entry.name || '').trim().substring(0, 120) || null;
            return !frame || frame !== entry.frame || (frame.name || null) !== name;
        });
        if (!changed) {
            this.closeModal('frame-manage-modal');
            return;
        }

        var oldFrames = this.frames.slice();
        var bookmarkedFrames = this.normalizeFrameBookmarks().map(function (index) {
            return oldFrames[index];
        });
        var activeFrame = oldFrames[this.currentFrame];
        var oldCurrentFrame = this.currentFrame;
        var selectedEntry = this.frameManageSelection;
        this.saveState({ allFrames: true });
        this.frames = draft.map(function (entry, index) {
            entry.name = String(entry.name || '').trim().substring(0, 120) || null;
            entry.frame.name = entry.name;
            return entry.frame;
        });
        this.normalizeFrameDefaultNumbers();
        this.frameBookmarks = bookmarkedFrames.map(function (frame) {
            return self.frames.indexOf(frame);
        }).filter(function (index) { return index >= 0; });
        this.normalizeFrameBookmarks();
        this.persistFrameBookmarks();

        var activeIndex = this.frames.indexOf(activeFrame);
        var selectedIndex = selectedEntry
            ? this.frames.indexOf(selectedEntry.frame)
            : -1;
        this.currentFrame = activeIndex >= 0
            ? activeIndex
            : selectedIndex >= 0
                ? selectedIndex
                : Math.max(0, Math.min(oldCurrentFrame, this.frames.length - 1));
        this.updateFrameTimeline();
        this.loadFrame(this.currentFrame, false);
        this.markDirty();
        this.saveState({ allFrames: true });
        this.showToast('Frame changes applied', 'success');
        this.closeModal('frame-manage-modal');
    };

    PixelArtStudio.prototype.applyFrameOrder = function (order) {
        if (!order || order.length !== this.frames.length) return false;
        var seen = {};
        var reordered = [];
        for (var i = 0; i < order.length; i++) {
            var index = Number(order[i]);
            if (!isFinite(index) || index < 0 || index >= this.frames.length ||
                seen[index]) return false;
            seen[index] = true;
            reordered.push(this.frames[index]);
        }
        var activeFrame = this.frames[this.currentFrame];
        var changed = reordered.some(function (frame, idx) {
            return frame !== this.frames[idx];
        }, this);
        if (!changed) return false;
        this.saveState({ allFrames: true });
        var oldBookmarks = this.frameBookmarks.slice();
        this.frames = reordered;
        this.frameBookmarks = oldBookmarks.map(function (index) {
            return order.indexOf(index);
        });
        this.normalizeFrameBookmarks();
        this.persistFrameBookmarks();
        this.currentFrame = Math.max(0, this.frames.indexOf(activeFrame));
        this.updateFrameTimeline();
        this.compositeAllLayers();
        this.markDirty();
        this.saveState({ allFrames: true });
        return true;
    };

    PixelArtStudio.prototype.getFrameDropIndex = function (clientX, clientY) {
        var container = U.$('#frames-container');
        if (!container) return null;
        var elements = U.$$('.frame', container);
        var hovered = document.elementFromPoint(clientX, clientY);
        var frame = hovered && hovered.closest ? hovered.closest('.frame') : null;
        if (frame && container.contains(frame)) {
            var rect = frame.getBoundingClientRect();
            var index = parseInt(frame.dataset.frame, 10);
            return clientX > rect.left + rect.width / 2 ? index + 1 : index;
        }
        var containerRect = container.getBoundingClientRect();
        if (clientY >= containerRect.top && clientY <= containerRect.bottom) {
            for (var i = 0; i < elements.length; i++) {
                var itemRect = elements[i].getBoundingClientRect();
                if (clientX < itemRect.left + itemRect.width / 2) return i;
            }
            if (clientX >= containerRect.left && clientX <= containerRect.right) return elements.length;
        }
        return null;
    };

    PixelArtStudio.prototype.clearFrameDragState = function () {
        var drag = this.frameDragState;
        if (drag && drag.longPressTimer) clearTimeout(drag.longPressTimer);
        var container = U.$('#frames-container');
        if (container) container.classList.remove('frame-dragging');
        U.$$('.frame.dragging, .frame.drop-target').forEach(function (frame) {
            frame.classList.remove('dragging', 'drop-target');
        });
        this.frameDragState = null;
    };

    PixelArtStudio.prototype.suppressNextFrameClick = function () {
        var self = this;
        this.suppressFrameClick = true;
        setTimeout(function () {
            self.suppressFrameClick = false;
        }, 400);
    };
