/* Pixely Studio: layers frames. Part 33 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.updateLayersList = function () {
        var container = U.$('#layers-list');
        if (!container) return;
        this.ensureFrameLayerConsistency();
        U.clearChildren(container);
        var self = this;
        var activeFrame = this.frames[this.currentFrame];
        // Render in reverse order (top layer first)
        for (var i = this.layers.length - 1; i >= 0; i--) {
            (function (idx, layer) {
                if (!activeFrame || !activeFrame.canvases[idx]) return;
                var layerOpacity = U.clamp(Number(layer.opacity == null ? 100 : layer.opacity), 0, 100);
                var div = document.createElement('div');
                div.className = 'layer' + (idx === self.currentLayer ? ' active' : '');
                div.dataset.layer = idx;
                div.setAttribute('role', 'listitem');
                div.setAttribute('tabindex', '0');
                div.setAttribute('aria-label', layer.name + ', opacity ' + layerOpacity + '%');
                div.style.setProperty('--layer-color', normalizeLayerColor(layer.color));

                var vis = document.createElement('button');
                vis.type = 'button';
                vis.className = 'layer-visibility';
                vis.dataset.visible = layer.visible;
                vis.setAttribute('aria-label', (layer.visible ? 'Hide ' : 'Show ') + layer.name);
                vis.setAttribute('aria-pressed', String(layer.visible));
                vis.innerHTML = '<i class="fas fa-eye' + (layer.visible ? '' : '-slash') + '" aria-hidden="true"></i>';
                vis.addEventListener('click', function (e) {
                    e.stopPropagation();
                    layer.visible = !layer.visible;
                    vis.dataset.visible = layer.visible;
                    vis.setAttribute('aria-label', (layer.visible ? 'Hide ' : 'Show ') + layer.name);
                    vis.setAttribute('aria-pressed', String(layer.visible));
                    vis.innerHTML = '<i class="fas fa-eye' + (layer.visible ? '' : '-slash') + '" aria-hidden="true"></i>';
                    self.compositeAllLayers();
                    self.saveState();
                });

                var thumb = document.createElement('div');
                thumb.className = 'layer-thumbnail';
                var tc = document.createElement('canvas');
                tc.width = 32; tc.height = 32; // thumbnail size, not full canvas
                var tctx = tc.getContext('2d');
                tctx.imageSmoothingEnabled = false;
                if (self.frames[self.currentFrame].canvases[idx]) {
                    tctx.drawImage(self.frames[self.currentFrame].canvases[idx], 0, 0, 32, 32);
                }
                thumb.appendChild(tc);

                var name = document.createElement('div');
                name.className = 'layer-name';
                name.textContent = layer.name;
                name.title = 'Double-click to rename';

                var op = document.createElement('div');
                op.className = 'layer-opacity';
                var slider = document.createElement('input');
                slider.type = 'range'; slider.min = '0'; slider.max = '100'; slider.value = layerOpacity;
                slider.setAttribute('aria-label', 'Layer ' + layer.name + ' opacity');
                slider.setAttribute('aria-valuetext', layerOpacity + '%');
                var opacityValue = document.createElement('span');
                opacityValue.className = 'layer-opacity-value';
                opacityValue.textContent = layerOpacity + '%';
                var opacitySlider = document.createElement('span');
                opacitySlider.className = 'layer-opacity-slider';
                var opacityTrack = document.createElement('span');
                opacityTrack.className = 'layer-opacity-track';
                var opacityKnob = document.createElement('span');
                opacityKnob.className = 'layer-opacity-knob';
                opacityKnob.style.left = layerOpacity + '%';
                opacityTrack.appendChild(opacityKnob);
                opacitySlider.appendChild(opacityTrack);
                opacitySlider.appendChild(slider);
                slider.addEventListener('input', function (e) {
                    layer.opacity = U.clamp(parseInt(e.target.value, 10) || 0, 0, 100);
                    e.target.setAttribute('aria-valuetext', layer.opacity + '%');
                    opacityValue.textContent = layer.opacity + '%';
                    opacityKnob.style.left = layer.opacity + '%';
                    div.setAttribute('aria-label', layer.name + ', opacity ' + layer.opacity + '%');
                    self.compositeAllLayers();
                });
                slider.addEventListener('change', function () {
                    self.saveState();
                });
                op.appendChild(opacitySlider);
                op.appendChild(opacityValue);

                div.appendChild(vis); div.appendChild(thumb); div.appendChild(name); div.appendChild(op);
                div.addEventListener('keydown', function (e) {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (self.currentLayer === idx) return;
                        self.currentLayer = idx;
                        self.saveState();
                        self.updateLayersList();
                    }
                });

                // Pointer-based drag-to-reorder works with mouse, touch, and pen.
                div.addEventListener('pointerdown', function (e) {
                    self.beginLayerDrag(e, idx, div);
                });
                div.addEventListener('pointermove', function (e) {
                    self.updateLayerDrag(e);
                });
                div.addEventListener('pointerup', function (e) {
                    self.endLayerDrag(e, false);
                });
                div.addEventListener('pointercancel', function (e) {
                    self.endLayerDrag(e, true);
                });

                container.appendChild(div);
            })(i, this.layers[i]);
        }
    };

    PixelArtStudio.prototype.renameLayer = function (layerIdx) {
        if (!Number.isInteger(layerIdx) || !this.layers[layerIdx]) return;
        var input = U.$('#rename-layer-input');
        var opacity = U.$('#rename-layer-opacity');
        var opacityValue = U.$('#rename-layer-opacity-value');
        var color = U.$('#rename-layer-color');
        if (!input) return;
        var currentOpacity = Number(this.layers[layerIdx].opacity);
        if (!isFinite(currentOpacity)) currentOpacity = 100;
        currentOpacity = U.clamp(currentOpacity, 0, 100);
        this.layerRenameIndex = layerIdx;
        input.value = this.layers[layerIdx].name;
        if (opacity) opacity.value = String(currentOpacity);
        if (opacityValue) opacityValue.value = String(currentOpacity);
        if (color) color.value = normalizeLayerColor(this.layers[layerIdx].color);
        this.openModal('rename-layer-modal');
        input.select();
    };

    PixelArtStudio.prototype.syncLayerRenameOpacity = function (value, normalize) {
        var parsed = parseInt(value, 10);
        if (!isFinite(parsed)) {
            if (normalize) {
                parsed = 100;
            } else {
                return;
            }
        }
        parsed = U.clamp(parsed, 0, 100);
        var opacity = U.$('#rename-layer-opacity');
        var opacityValue = U.$('#rename-layer-opacity-value');
        if (opacity) opacity.value = String(parsed);
        if (opacityValue) opacityValue.value = String(parsed);
    };

    PixelArtStudio.prototype.confirmLayerRename = function () {
        var layerIdx = this.layerRenameIndex;
        var layer = Number.isInteger(layerIdx) ? this.layers[layerIdx] : null;
        var input = U.$('#rename-layer-input');
        var opacityValue = U.$('#rename-layer-opacity-value');
        var color = U.$('#rename-layer-color');
        if (!layer || !input) {
            this.cancelLayerRename();
            return;
        }
        var next = String(input.value || '').trim();
        if (!next) {
            this.showToast('Layer name cannot be empty', 'warning');
            input.focus();
            return;
        }
        layer.name = next.substring(0, 120);
        var nextOpacity = parseInt(opacityValue && opacityValue.value, 10);
        layer.opacity = isFinite(nextOpacity) ? U.clamp(nextOpacity, 0, 100) : 100;
        layer.color = normalizeLayerColor(color && color.value);
        this.layerRenameIndex = null;
        this.closeModal('rename-layer-modal');
        this.compositeAllLayers();
        this.updateLayersList();
        this.saveState();
        this.showToast('Layer renamed', 'success');
    };

    PixelArtStudio.prototype.cancelLayerRename = function () {
        this.layerRenameIndex = null;
        this.closeModal('rename-layer-modal');
    };

    // ============================================================
    //  FRAMES / ANIMATION
    // ============================================================

    PixelArtStudio.prototype.addFrame = function () {
        this.ensureFrameLayerConsistency();
        var self = this;
        var template = this.frames[this.currentFrame];
        var canvases = this.layers.map(function (_, layerIndex) {
            if (!template || !template.canvases[layerIndex]) return null;
            return self.createLayerCanvas();
        });
        this.saveState();
        this.frames.push({ id: this.createFrameId(), defaultNumber: this.nextFrameDefaultNumber(), canvases: canvases });
        this.currentFrame = this.frames.length - 1;
        this.updateFrameTimeline();
        this.compositeAllLayers();
        this.saveState();
        this.showToast('Frame added', 'success');
    };

    PixelArtStudio.prototype.duplicateFrame = function () {
        this.ensureFrameLayerConsistency();
        var self = this;
        var sourceFrame = this.frames[this.currentFrame];
        if (!sourceFrame) {
            this.showToast('Could not duplicate frame safely', 'error');
            return;
        }
        // Capture the untouched state before the structural edit so Undo
        // always has a complete pre-duplication project to restore.
        this.saveState();
        var canvases = sourceFrame.canvases.map(function (src) {
            if (!src) return null;
            var c = document.createElement('canvas');
            c.width = self.width; c.height = self.height;
            var ctx = c.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(src, 0, 0);
            return c;
        });
        this.frames.splice(this.currentFrame + 1, 0, { id: this.createFrameId(), defaultNumber: this.nextFrameDefaultNumber(), canvases: canvases });
        this.currentFrame++;
        this.updateFrameTimeline();
        this.compositeAllLayers();
        this.saveState();
        this.showToast('Frame duplicated', 'success');
    };

    PixelArtStudio.prototype.deleteFrame = function () {
        if (this.frames.length <= 1) { this.showToast('Cannot delete the last frame', 'warning'); return; }
        if (this.settings.confirmDeletions !== false && !window.confirm('Delete frame ' + (this.currentFrame + 1) + '?')) return;
        this.saveState();
        var deletedFrameIndex = this.currentFrame;
        this.frames.splice(deletedFrameIndex, 1);
        this.normalizeFrameViewState();
        this.frameBookmarks = this.frameBookmarks
            .filter(function (index) { return index !== deletedFrameIndex; })
            .map(function (index) { return index > deletedFrameIndex ? index - 1 : index; });
        this.persistFrameBookmarks();
        if (this.currentFrame >= this.frames.length) this.currentFrame = this.frames.length - 1;
        this.updateFrameTimeline();
        this.loadFrame(this.currentFrame, false);
        this.saveState();
        this.showToast('Frame deleted', 'success');
    };

    PixelArtStudio.prototype.loadFrame = function (idx, recordHistory) {
        this.ensureFrameLayerConsistency();
        if (idx < 0 || idx >= this.frames.length) return;
        var changed = idx !== this.currentFrame;
        this.currentFrame = idx;
        this.compositeAllLayers();
        // Selecting a frame should not rebuild the timeline. Replacing the
        // frame elements here detaches the clicked element, so keyboard focus
        // is lost and the next focus traversal starts back at frame 1.
        // The thumbnails have not changed; only the active state needs to
        // move. Full timeline rebuilds are still used when frame content or
        // the frame list changes.
        if (U.$('#frames-container .frame')) this._updateActiveFrameHighlight();
        else this.updateFrameTimeline();
        this.updateLayersList();
        if (changed && recordHistory !== false) this.saveState();
    };

    PixelArtStudio.prototype.prevFrame = function () {
        this.loadFrame((this.currentFrame - 1 + this.frames.length) % this.frames.length);
    };

    PixelArtStudio.prototype.nextFrame = function () {
        this.loadFrame((this.currentFrame + 1) % this.frames.length);
    };

    PixelArtStudio.prototype.togglePlayback = function () {
        if (this.isPlaying) this.stopAnimation();
        else this.startAnimation();
    };

    PixelArtStudio.prototype._updatePlayPauseButton = function () {
        var btn = U.$('#play-pause');
        if (btn) {
            var icon = btn.querySelector('i');
            if (icon) icon.className = this.isPlaying ? 'fas fa-pause' : 'fas fa-play';
            btn.setAttribute('aria-pressed', this.isPlaying ? 'true' : 'false');
            btn.setAttribute('aria-label', this.isPlaying ? 'Pause animation' : 'Play animation');
        }
    };

    PixelArtStudio.prototype.startAnimation = function () {
        var self = this;
        var restarting = this.isPlaying && this.playbackStart;
        if (this.playInterval) clearInterval(this.playInterval);
        this.playInterval = null;
        if (!restarting) {
            this.playbackStart = {
                frame: this.currentFrame,
                layer: this.currentLayer
            };
        }
        this.isPlaying = true;
        this._updatePlayPauseButton();
        this.playInterval = setInterval(function () {
            if (!self.frames.length) return;
            self.currentFrame = (self.currentFrame + 1) % self.frames.length;
            // Perf: only update active class on existing frames, don't rebuild
            self._updateActiveFrameHighlight();
            self._doComposite();
        }, 1000 / this.fps);
    };

    PixelArtStudio.prototype._updateActiveFrameHighlight = function () {
        var frames = U.$$('#frames-container .frame');
        frames.forEach(function (f, i) {
            f.classList.toggle('active', i === this.currentFrame);
        }, this);
    };

    PixelArtStudio.prototype.getFrameDefaultName = function (frame, idx) {
        var n = frame && isFrameNumber(frame.defaultNumber) ? frame.defaultNumber : idx + 1;
        return 'Frame ' + n;
    };

    PixelArtStudio.prototype.getFrameName = function (idx) {
        if (!this.frames[idx]) return 'Frame ' + (idx + 1);
        return this.frames[idx].name || this.getFrameDefaultName(this.frames[idx], idx);
    };

    PixelArtStudio.prototype.markDirty = function () {
        var status = U.$('#file-status');
        if (status) status.textContent = 'Modified';
    };

    PixelArtStudio.prototype.stopAnimation = function (skipTimelineUpdate) {
        if (this.playInterval) clearInterval(this.playInterval);
        this.playInterval = null;
        this.isPlaying = false;
        var start = this.playbackStart;
        this.playbackStart = null;
        if (start && this.frames.length) {
            this.currentFrame = U.clamp(start.frame, 0, this.frames.length - 1);
            this.currentLayer = U.clamp(start.layer, 0, this.layers.length - 1);
            this.ensureFrameLayerConsistency();
            this.compositeAllLayers();
            this.updateLayersList();
        }
        this._updatePlayPauseButton();
        if (skipTimelineUpdate) this._updateActiveFrameHighlight();
        else this.updateFrameTimeline();
    };
