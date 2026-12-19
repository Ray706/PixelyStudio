/* Pixely Studio: frame management. Part 34 of 58; load order matters. */
'use strict';

    // Fixed: autoTween alpha averaging
    PixelArtStudio.prototype.autoTween = function () {
        if (this.currentFrame >= this.frames.length - 1) { this.showToast('No next frame', 'warning'); return; }
        var self = this;
        var cur = this.frames[this.currentFrame];
        var next = this.frames[this.currentFrame + 1];
        var newCanvases = cur.canvases.map(function (src, i) {
            if (!src || !next.canvases[i]) return null;
            var c = document.createElement('canvas');
            c.width = self.width; c.height = self.height;
            var ctx = c.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            var a = src.getContext('2d').getImageData(0, 0, self.width, self.height);
            var b = next.canvases[i].getContext('2d').getImageData(0, 0, self.width, self.height);
            var out = ctx.createImageData(self.width, self.height);
            for (var j = 0; j < a.data.length; j += 4) {
                out.data[j] = (a.data[j] + b.data[j]) / 2;
                out.data[j + 1] = (a.data[j + 1] + b.data[j + 1]) / 2;
                out.data[j + 2] = (a.data[j + 2] + b.data[j + 2]) / 2;
                out.data[j + 3] = (a.data[j + 3] + b.data[j + 3]) / 2; // FIX: was Math.max(a,b)/2
            }
            ctx.putImageData(out, 0, 0);
            return c;
        });
        this.saveState();
        this.frames.splice(this.currentFrame + 1, 0, { id: this.createFrameId(), defaultNumber: this.nextFrameDefaultNumber(), canvases: newCanvases });
        this.updateFrameTimeline();
        this.saveState();
        this.showToast('Tween frame created', 'success');
    };

    PixelArtStudio.prototype.reverseAnimation = function () {
        var order = this.frames.map(function (_, index) {
            return index;
        }).reverse();
        this.applyFrameOrder(order);
        this.showToast('Animation reversed', 'success');
    };

    PixelArtStudio.prototype.openFrameManageModal = function () {
        this.ensureFrameLayerConsistency();
        this.frameManageDraft = this.frames.map(function (frame) {
            return { frame: frame, name: frame.name || null };
        });
        this.frameManageSelection = this.frameManageDraft[this.currentFrame] || this.frameManageDraft[0] || null;
        this.frameManageLastTap = null;
        this.renderFrameManageList();
        this.openModal('frame-manage-modal');
    };

    PixelArtStudio.prototype.openGotoFrameModal = function () {
        var select = U.$('#goto-frame-select');
        var number = U.$('#goto-frame-number');
        if (!select || !number || !this.frames.length) return;

        U.clearChildren(select);
        this.frames.forEach(function (_, idx) {
            var option = document.createElement('option');
            option.value = String(idx);
            option.textContent = this.getFrameName(idx);
            select.appendChild(option);
        }, this);

        select.value = String(this.currentFrame);
        number.min = '1';
        number.max = String(this.frames.length);
        number.value = String(this.currentFrame + 1);
        this.renderFrameBookmarks();
        this.openModal('goto-frame-modal');
    };

    PixelArtStudio.prototype.normalizeFrameBookmarks = function () {
        var seen = {};
        this.frameBookmarks = (Array.isArray(this.frameBookmarks) ? this.frameBookmarks : [])
            .map(function (index) { return Number(index); })
            .filter(function (index) {
                if (!isFinite(index) || Math.floor(index) !== index ||
                    index < 0 || index >= this.frames.length || seen[index]) return false;
                seen[index] = true;
                return true;
            }, this).slice(0, 9);
        return this.frameBookmarks;
    };

    PixelArtStudio.prototype.isFrameBookmarked = function (index) {
        return this.normalizeFrameBookmarks().indexOf(index) >= 0;
    };

    PixelArtStudio.prototype.persistFrameBookmarks = function () {
        this.normalizeFrameBookmarks();
        if (!this.storage) return;
        try {
            this.storage.setItem('pixelcraft_frame_bookmarks', JSON.stringify(this.frameBookmarks));
        } catch (err) { /* ignore quota errors */ }
    };

    PixelArtStudio.prototype.loadFrameBookmarks = function () {
        if (!this.storage) return;
        try {
            var saved = this.storage.getItem('pixelcraft_frame_bookmarks');
            if (saved) {
                var parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) this.frameBookmarks = parsed;
            }
        } catch (err) {
            this.frameBookmarks = [];
        }
        this.normalizeFrameBookmarks();
    };

    PixelArtStudio.prototype.toggleFrameBookmark = function (index) {
        if (index < 0 || index >= this.frames.length) return;
        this.normalizeFrameBookmarks();
        var position = this.frameBookmarks.indexOf(index);
        if (position >= 0) {
            this.frameBookmarks.splice(position, 1);
            this.showToast('Frame bookmark removed', 'info');
        } else if (this.frameBookmarks.length < 9) {
            this.frameBookmarks.push(index);
            this.showToast('Frame bookmarked as Alt+' + this.frameBookmarks.length, 'success');
        } else {
            this.showToast('You can keep up to 9 frame bookmarks', 'warning');
            return;
        }
        this.persistFrameBookmarks();
        this.markDirty();
        this.renderFrameBookmarks();
    };

    PixelArtStudio.prototype.renderFrameBookmarks = function () {
        var container = U.$('#goto-frame-bookmarks');
        var toggle = U.$('#goto-frame-bookmark-toggle');
        if (!container) return;
        this.normalizeFrameBookmarks();
        if (toggle) {
            var bookmarked = this.isFrameBookmarked(this.currentFrame);
            toggle.textContent = bookmarked ? 'Remove bookmark from current frame' : 'Bookmark current frame';
            toggle.setAttribute('aria-pressed', bookmarked ? 'true' : 'false');
        }
        U.clearChildren(container);
        if (!this.frameBookmarks.length) {
            var empty = document.createElement('div');
            empty.className = 'goto-frame-bookmark-empty';
            empty.textContent = 'No bookmarked frames yet.';
            container.appendChild(empty);
            return;
        }
        var self = this;
        this.frameBookmarks.forEach(function (frameIndex, bookmarkIndex) {
            var row = document.createElement('div');
            row.className = 'goto-frame-bookmark';
            row.setAttribute('role', 'listitem');
            var label = document.createElement('span');
            label.className = 'goto-frame-bookmark-label';
            label.textContent = self.getFrameName(frameIndex) + ' · frame ' + (frameIndex + 1);
            var shortcut = document.createElement('span');
            shortcut.className = 'goto-frame-bookmark-shortcut';
            shortcut.textContent = 'Alt+' + (bookmarkIndex + 1);
            var jump = document.createElement('button');
            jump.type = 'button';
            jump.className = 'btn-small';
            jump.textContent = 'Jump';
            jump.title = 'Jump to ' + self.getFrameName(frameIndex);
            jump.addEventListener('click', function () {
                self.navigateToFrame(frameIndex);
            });
            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'btn-small';
            remove.textContent = '×';
            remove.title = 'Remove bookmark for ' + self.getFrameName(frameIndex);
            remove.setAttribute('aria-label', remove.title);
            remove.addEventListener('click', function () {
                self.toggleFrameBookmark(frameIndex);
            });
            row.appendChild(label);
            row.appendChild(shortcut);
            row.appendChild(jump);
            row.appendChild(remove);
            container.appendChild(row);
        });
    };

    PixelArtStudio.prototype.jumpToBookmarkedFrame = function (shortcutIndex) {
        this.normalizeFrameBookmarks();
        var frameIndex = this.frameBookmarks[shortcutIndex];
        if (frameIndex == null) return false;
        this.navigateToFrame(frameIndex);
        return true;
    };

    PixelArtStudio.prototype.navigateToFrame = function (index) {
        if (!isFinite(index) || Math.floor(index) !== index ||
            index < 0 || index >= this.frames.length) return;
        this.loadFrame(index);
        if (U.$('#goto-frame-modal') && U.$('#goto-frame-modal').classList.contains('show')) {
            this.closeModal('goto-frame-modal');
        }
        var container = U.$('#frames-container');
        var frame = container && U.$('.frame[data-frame="' + index + '"]', container);
        if (!container || !frame) return;
        var left = frame.offsetLeft;
        var right = left + frame.offsetWidth;
        var viewLeft = container.scrollLeft;
        var viewRight = viewLeft + container.clientWidth;
        var targetLeft = null;
        if (left < viewLeft) {
            targetLeft = Math.max(0, left - 8);
        } else if (right > viewRight) {
            targetLeft = Math.max(
                0,
                Math.min(
                    container.scrollWidth - container.clientWidth,
                    right - container.clientWidth + 8
                )
            );
        }
        if (targetLeft !== null) {
            if (typeof container.scrollTo === 'function') {
                container.scrollTo({ left: targetLeft, behavior: 'smooth' });
            } else {
                container.scrollLeft = targetLeft;
            }
        }
    };

    PixelArtStudio.prototype.gotoFrame = function () {
        var number = U.$('#goto-frame-number');
        var select = U.$('#goto-frame-select');
        if (!number || !select || !this.frames.length) return;

        var entered = number.value.trim();
        var requested = entered === '' ? parseInt(select.value, 10) : Number(entered);
        var index = requested - (entered === '' ? 0 : 1);
        if (!isFinite(requested) || Math.floor(requested) !== requested ||
            index < 0 || index >= this.frames.length) {
            this.showToast('Enter a frame number from 1 to ' + this.frames.length, 'warning');
            number.focus();
            return;
        }

        this.navigateToFrame(index);
    };

    PixelArtStudio.prototype.getFrameManageName = function (entry, index) {
        return entry && entry.name ? entry.name : this.getFrameDefaultName(entry && entry.frame, index);
    };

    PixelArtStudio.prototype.updateFrameManageActions = function () {
        if (!this.frameManageDraft) return;
        var selectedIndex = this.frameManageDraft.indexOf(this.frameManageSelection);
        var selectedName = selectedIndex >= 0
            ? this.getFrameManageName(this.frameManageDraft[selectedIndex], selectedIndex)
            : 'no frame';
        var selectedLabel = U.$('#frame-manage-selected');
        var insertBefore = U.$('#frame-manage-insert-before');
        var insertAfter = U.$('#frame-manage-insert-after');
        var deleteButton = U.$('#frame-manage-delete');
        if (selectedLabel) selectedLabel.textContent = 'Selected: ' + selectedName;
        if (insertBefore) {
            insertBefore.disabled = selectedIndex < 0;
            insertBefore.title = 'Insert a blank frame before ' + selectedName;
            insertBefore.setAttribute('aria-label', insertBefore.title);
        }
        if (insertAfter) {
            insertAfter.disabled = selectedIndex < 0;
            insertAfter.title = 'Insert a blank frame after ' + selectedName;
            insertAfter.setAttribute('aria-label', insertAfter.title);
        }
        var rangeButton = U.$('#frame-manage-delete-range');
        if (rangeButton) {
            rangeButton.disabled = this.frameManageDraft.length <= 1;
            rangeButton.title = rangeButton.disabled
                ? 'A project must have at least one frame'
                : 'Delete a range of frames';
        }
        if (deleteButton) {
            deleteButton.disabled = this.frameManageDraft.length <= 1 || selectedIndex < 0;
            deleteButton.title = this.frameManageDraft.length <= 1
                ? 'A project must have at least one frame'
                : 'Delete ' + selectedName;
            deleteButton.setAttribute('aria-label', deleteButton.title);
        }
    };

    PixelArtStudio.prototype.selectFrameManageEntry = function (entry) {
        if (!this.frameManageDraft || this.frameManageDraft.indexOf(entry) < 0) return;
        this.frameManageSelection = entry;
        var container = U.$('#frame-manage-list');
        U.$$('.frame-manage-row', container).forEach(function (row) {
            var selected = row.frameManageEntry === entry;
            row.classList.toggle('selected', selected);
            row.setAttribute('aria-current', selected ? 'true' : 'false');
        });
        this.updateFrameManageActions();
    };
