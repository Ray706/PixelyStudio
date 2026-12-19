/* Pixely Studio: timeline. Part 36 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.beginFrameDrag = function (event, frameIndex, element) {
        if (event.button !== undefined && event.button !== 0) return;
        if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'BUTTON')) return;
        if (this.isPlaying) this.stopAnimation(true);
        var container = U.$('#frames-container');
        if (!container) return;
        var drag = this.frameDragState = {
            frameIndex: frameIndex,
            pointerId: event.pointerId,
            pointerType: event.pointerType,
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            dropIndex: frameIndex,
            moved: false,
            reordering: event.pointerType !== 'touch',
            touchScrolling: false,
            longPressTimer: null
        };
        if (event.pointerType === 'touch') {
            var self = this;
            drag.longPressTimer = setTimeout(function () {
                if (self.frameDragState !== drag || drag.touchScrolling) return;
                drag.reordering = true;
                element.classList.add('dragging');
                container.classList.add('frame-dragging');
            }, 350);
        } else {
            element.classList.add('dragging');
            container.classList.add('frame-dragging');
        }
        if (element.setPointerCapture) element.setPointerCapture(event.pointerId);
    };

    PixelArtStudio.prototype.updateFrameDrag = function (event) {
        var drag = this.frameDragState;
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (drag.pointerType === 'touch' && !drag.reordering) {
            var touchDistance = Math.sqrt(
                Math.pow(event.clientX - drag.startX, 2) +
                Math.pow(event.clientY - drag.startY, 2)
            );
            if (touchDistance >= 5) {
                if (drag.longPressTimer) {
                    clearTimeout(drag.longPressTimer);
                    drag.longPressTimer = null;
                }
                drag.touchScrolling = true;
                drag.moved = true;
                var container = U.$('#frames-container');
                if (container) container.scrollLeft -= event.clientX - drag.lastX;
                drag.lastX = event.clientX;
            }
            return;
        }
        var distance = Math.sqrt(
            Math.pow(event.clientX - drag.startX, 2) +
            Math.pow(event.clientY - drag.startY, 2)
        );
        if (!drag.moved && distance < 5) return;
        drag.moved = true;
        var dropIndex = this.getFrameDropIndex(event.clientX, event.clientY);
        if (dropIndex === null) return;
        drag.dropIndex = Math.max(0, Math.min(dropIndex, this.frames.length));
        U.$$('.frame.drop-target').forEach(function (frame) {
            frame.classList.remove('drop-target');
        });
        var targetIndex = drag.dropIndex < this.frames.length ? drag.dropIndex : this.frames.length - 1;
        var target = U.$('#frames-container .frame[data-frame="' + targetIndex + '"]');
        if (target) target.classList.add('drop-target');
    };

    PixelArtStudio.prototype.endFrameDrag = function (event, cancelled) {
        var drag = this.frameDragState;
        if (!drag || drag.pointerId !== event.pointerId) return;
        var from = drag.frameIndex;
        var to = drag.dropIndex;
        var moved = drag.moved && !cancelled;
        var touchScrolled = drag.touchScrolling;
        this.clearFrameDragState();
        if (touchScrolled) {
            this.suppressNextFrameClick();
            return;
        }
        if (!moved || to === from || to === from + 1) return;
        if (to > from) to--;
        if (this.applyFrameMove(from, to)) {
            this.suppressNextFrameClick();
            this.showToast('Frame moved', 'success');
        }
    };

    PixelArtStudio.prototype.applyFrameMove = function (from, to) {
        if (from < 0 || from >= this.frames.length) return false;
        to = Math.max(0, Math.min(to, this.frames.length - 1));
        if (from === to) return false;
        var order = this.frames.map(function (_, index) { return index; });
        var item = order.splice(from, 1)[0];
        order.splice(to, 0, item);
        return this.applyFrameOrder(order);
    };

    PixelArtStudio.prototype.updateFrameTimeline = function () {
        var container = U.$('#frames-container');
        if (!container) return;
        this.ensureFrameLayerConsistency();
        // Rebuilding the frame elements (for example after a drawing tool
        // commits an edit) resets the strip's horizontal scroll position.
        // Keep the user's viewport on the frame they were working on.
        var scrollLeft = container.scrollLeft;
        U.clearChildren(container);
        var self = this;
        this.frames.forEach(function (frame, idx) {
            var div = document.createElement('div');
            div.className = 'frame' + (idx === self.currentFrame ? ' active' : '');
            div.dataset.frame = idx;
            div.setAttribute('role', 'listitem');
            div.setAttribute('tabindex', '0');
            div.setAttribute('aria-label', 'Frame ' + (idx + 1));

            var num = document.createElement('div');
            num.className = 'frame-number';
            num.textContent = (idx + 1);

            var name = document.createElement('input');
            name.className = 'frame-name';
            name.type = 'text';
            name.value = self.getFrameName(idx);
            name.spellcheck = false;
            name.setAttribute('aria-label', 'Name for frame ' + (idx + 1));
            name.title = 'Frame name';
            name.addEventListener('click', function (e) { e.stopPropagation(); });
            name.addEventListener('focus', function (e) { e.stopPropagation(); e.target.select(); });
            name.addEventListener('keydown', function (e) { e.stopPropagation(); });
            name.addEventListener('input', function () {
                frame.name = name.value.trim() || null;
                self.markDirty();
            });

            var thumb = document.createElement('canvas');
            thumb.className = 'frame-thumbnail';
            thumb.width = 36; thumb.height = 36; // thumbnail size
            var tctx = thumb.getContext('2d');
            tctx.imageSmoothingEnabled = false;
            for (var i = 0; i < self.layers.length; i++) {
                if (!self.layers[i].visible || !frame.canvases[i]) continue;
                tctx.globalAlpha = self.layers[i].opacity / 100;
                tctx.drawImage(frame.canvases[i], 0, 0, 36, 36);
            }
            tctx.globalAlpha = 1;

            div.appendChild(num);
            div.appendChild(thumb);
            div.appendChild(name);
            div.addEventListener('pointerdown', function (e) {
                self.beginFrameDrag(e, idx, div);
            });
            div.addEventListener('pointermove', function (e) {
                self.updateFrameDrag(e);
            });
            div.addEventListener('pointerup', function (e) {
                self.endFrameDrag(e, false);
            });
            div.addEventListener('pointercancel', function (e) {
                self.endFrameDrag(e, true);
            });
            div.addEventListener('click', function () {
                if (self.suppressFrameClick) {
                    self.suppressFrameClick = false;
                    return;
                }
                self.loadFrame(idx);
            });
            div.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); self.loadFrame(idx); }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); self.prevFrame(); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); self.nextFrame(); }
            });
            container.appendChild(div);
        });
        container.scrollLeft = scrollLeft;
        this.updateEditorModeUI();
        this.updateGridFramePalette();
        this.renderFrameEditorViews();
    };

    PixelArtStudio.prototype.updateOnionSkin = function () {
        this.ensureFrameLayerConsistency();
        var section = this.viewSection || { x: 0, y: 0, w: this.width, h: this.height };
        this.previewCtx.clearRect(0, 0, section.w, section.h);
        if (!this.showOnionSkin) return;
        for (var i = 1; i <= this.onionSkinFrames; i++) {
            var prev = this.currentFrame - i;
            var next = this.currentFrame + i;
            if (prev >= 0) {
                this.previewCtx.globalAlpha = (this.onionSkinOpacity / 100) * Math.max(0, 1 - (i - 1) * 0.3);
                for (var li = 0; li < this.layers.length; li++) {
                    if (!this.layers[li].visible || !this.frames[prev].canvases[li]) continue;
                    this.previewCtx.drawImage(this.frames[prev].canvases[li],
                        section.x, section.y, section.w, section.h, 0, 0, section.w, section.h);
                }
            }
            if (next < this.frames.length) {
                this.previewCtx.globalAlpha = (this.onionSkinOpacity / 100) * Math.max(0, 1 - (i - 1) * 0.3) * 0.6;
                for (var li2 = 0; li2 < this.layers.length; li2++) {
                    if (!this.layers[li2].visible || !this.frames[next].canvases[li2]) continue;
                    this.previewCtx.drawImage(this.frames[next].canvases[li2],
                        section.x, section.y, section.w, section.h, 0, 0, section.w, section.h);
                }
            }
        }
        this.previewCtx.globalAlpha = 1;
    };

    // ============================================================
    //  EFFECTS (uniform pattern — all fx* take ctx and return void)
    // ============================================================

    PixelArtStudio.prototype.applyEffect = function (name) {
        if (name === 'invert') return this.openPaletteInvertScope();
        if (name === 'rgb-invert') return this.openRgbInvertScope();
        if (name === 'offset') return this.applyOffset();
        if (name === 'remove-parts') return this.openRemovePartsModal();
        return this.applyImmediateEffect(name, false);
    };

    PixelArtStudio.prototype.normalizePaletteInvertColors = function (colors) {
        var unique = [];
        var seen = {};
        (Array.isArray(colors) ? colors : []).forEach(function (color) {
            if (typeof color !== 'string') return;
            var hex = color.trim().toLowerCase();
            if (!/^#[0-9a-f]{6}$/.test(hex) || seen[hex]) return;
            seen[hex] = true;
            unique.push({ hex: hex, rgb: U.hexToRgb(hex) });
        });
        return unique;
    };

    PixelArtStudio.prototype.openPaletteInvertScope = function () {
        var colors = this.normalizePaletteInvertColors(this.getActivePaletteHexColors());
        if (colors.length > 2) {
            this.showToast('There are more than 2 colors in the palette', 'warning');
            return;
        }
        if (colors.length < 2) {
            this.showToast('The palette needs exactly 2 colors to invert', 'warning');
            return;
        }
        this.openModal('invert-scope-modal');
    };

    PixelArtStudio.prototype.confirmPaletteInvertScope = function (scope) {
        if (['layer-frame', 'frame', 'project'].indexOf(scope) < 0) return;
        this.closeModal('invert-scope-modal');
        this.applyPaletteInvert(scope, this.getActivePaletteHexColors(), false);
    };

    PixelArtStudio.prototype.applyPaletteInvert = function (scope, colors, isRepeat) {
        if (['layer-frame', 'frame', 'project'].indexOf(scope) < 0) {
            scope = 'layer-frame';
        }
        var paletteColors = this.normalizePaletteInvertColors(
            colors || this.getActivePaletteHexColors()
        );
        if (paletteColors.length > 2) {
            this.showToast('There are more than 2 colors in the palette', 'warning');
            return;
        }
        if (paletteColors.length < 2) {
            this.showToast('The palette needs exactly 2 colors to invert', 'warning');
            return;
        }
        if (this.pixelJobRunning) {
            this.showToast('Another pixel operation is already running', 'warning');
            return;
        }

        this.ensureFrameLayerConsistency();
        var selectedLayer = this.currentLayer;
        var selectedFrame = this.currentFrame;
        var jobs = [];
        this.frames.forEach(function (frame, frameIndex) {
            (frame.canvases || []).forEach(function (canvas, layerIndex) {
                if (!canvas) return;
                var frameMatches = scope === 'project' || frameIndex === selectedFrame;
                var layerMatches = scope === 'project' || scope === 'frame' ||
                    (scope === 'layer-frame' && layerIndex === selectedLayer);
                if (frameMatches && layerMatches) jobs.push(canvas);
            });
        });
        if (!jobs.length) {
            this.showToast('No frame layers are available to invert', 'warning');
            return;
        }

        var self = this;
        var width = this.width;
        var height = this.height;
        var first = paletteColors[0].rgb;
        var second = paletteColors[1].rgb;
        var pixelsChanged = 0;
        var stateSaved = false;
        var jobIndex = 0;

        function processNextCanvas() {
            if (jobIndex >= jobs.length) {
                if (!pixelsChanged) {
                    self.showToast('No pixels match the two palette colors', 'info');
                    return;
                }
                self.compositeAllLayers();
                self.updateMemoryUsage();
                self.updateFrameTimeline();
                self.updateLayersList();
                self.saveState({ allFrames: scope !== 'layer-frame' });
                self.recordLastEffect('invert', {
                    paletteColors: paletteColors.map(function (entry) { return entry.hex; }),
                    scope: scope
                });
                self.showToast((isRepeat ? 'Repeated palette invert' : 'Palette colors inverted') +
                    ' in ' + self.getTransformScopeLabel(scope) +
                    ' (' + pixelsChanged + ' pixel' + (pixelsChanged === 1 ? '' : 's') + ')', 'success');
                return;
            }

            var canvas = jobs[jobIndex++];
            var ctx = canvas.getContext('2d');
            var imageData = ctx.getImageData(0, 0, width, height);
            var data = imageData.data;
            var canvasPixelsChanged = 0;
            self.runPixelRows('Inverting palette colors', height, function (start, end) {
                for (var y = start; y < end; y++) {
                    for (var x = 0; x < width; x++) {
                        var index = (y * width + x) * 4;
                        if (data[index + 3] === 0) continue;
                        var matchesFirst = data[index] === first[0] &&
                            data[index + 1] === first[1] && data[index + 2] === first[2];
                        var matchesSecond = data[index] === second[0] &&
                            data[index + 1] === second[1] && data[index + 2] === second[2];
                        if (!matchesFirst && !matchesSecond) continue;

                        if (!stateSaved) {
                            self.saveState({ allFrames: scope !== 'layer-frame' });
                            stateSaved = true;
                        }
                        var replacement = matchesFirst ? second : first;
                        data[index] = replacement[0];
                        data[index + 1] = replacement[1];
                        data[index + 2] = replacement[2];
                        canvasPixelsChanged++;
                    }
                }
            }, function () {
                if (canvasPixelsChanged) {
                    ctx.putImageData(imageData, 0, 0);
                    pixelsChanged += canvasPixelsChanged;
                }
                setTimeout(processNextCanvas, 0);
            });
        }

        processNextCanvas();
    };
