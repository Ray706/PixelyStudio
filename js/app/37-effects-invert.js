/* Pixely Studio: effects invert. Part 37 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.invertPaletteColorsOnCanvas = function (canvas, colors) {
        var paletteColors = this.normalizePaletteInvertColors(colors);
        if (!canvas || paletteColors.length !== 2) return false;
        var ctx = canvas.getContext('2d');
        var imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        var data = imageData.data;
        var first = paletteColors[0].rgb;
        var second = paletteColors[1].rgb;
        var changed = false;
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;
            var matchesFirst = data[i] === first[0] && data[i + 1] === first[1] &&
                data[i + 2] === first[2];
            var matchesSecond = data[i] === second[0] && data[i + 1] === second[1] &&
                data[i + 2] === second[2];
            if (!matchesFirst && !matchesSecond) continue;
            var replacement = matchesFirst ? second : first;
            data[i] = replacement[0];
            data[i + 1] = replacement[1];
            data[i + 2] = replacement[2];
            changed = true;
        }
        if (changed) ctx.putImageData(imageData, 0, 0);
        return true;
    };

    PixelArtStudio.prototype.openRgbInvertScope = function () {
        this.openModal('rgb-invert-scope-modal');
    };

    PixelArtStudio.prototype.confirmRgbInvertScope = function (scope) {
        if (['layer-frame', 'frame', 'project'].indexOf(scope) < 0) return;
        this.closeModal('rgb-invert-scope-modal');
        this.applyRgbInvert(scope, false);
    };

    PixelArtStudio.prototype.applyRgbInvert = function (scope, isRepeat) {
        if (['layer-frame', 'frame', 'project'].indexOf(scope) < 0) {
            scope = 'layer-frame';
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
        var pixelsChanged = 0;
        var stateSaved = false;
        var jobIndex = 0;

        function processNextCanvas() {
            if (jobIndex >= jobs.length) {
                if (!pixelsChanged) {
                    self.showToast('No opaque pixels to invert', 'info');
                    return;
                }
                self.compositeAllLayers();
                self.updateMemoryUsage();
                self.updateFrameTimeline();
                self.updateLayersList();
                self.saveState({ allFrames: scope !== 'layer-frame' });
                self.recordLastEffect('rgb-invert', { scope: scope });
                self.showToast((isRepeat ? 'Repeated RGB Invert' : 'RGB Invert applied') +
                    ' to ' + self.getTransformScopeLabel(scope) +
                    ' (' + pixelsChanged + ' pixel' + (pixelsChanged === 1 ? '' : 's') + ')', 'success');
                return;
            }

            var canvas = jobs[jobIndex++];
            var ctx = canvas.getContext('2d');
            var imageData = ctx.getImageData(0, 0, width, height);
            var data = imageData.data;
            var canvasPixelsChanged = 0;
            self.runPixelRows('Applying RGB Invert', height, function (start, end) {
                for (var y = start; y < end; y++) {
                    for (var x = 0; x < width; x++) {
                        var index = (y * width + x) * 4;
                        if (data[index + 3] === 0) continue;
                        if (!stateSaved) {
                            self.saveState({ allFrames: scope !== 'layer-frame' });
                            stateSaved = true;
                        }
                        data[index] = 255 - data[index];
                        data[index + 1] = 255 - data[index + 1];
                        data[index + 2] = 255 - data[index + 2];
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

    PixelArtStudio.prototype.applyImmediateEffect = function (name, isRepeat) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        if (name !== 'offset' && name !== 'remove-parts') {
            this.applyHeavyEffectAsync(name, ctx, isRepeat);
            return;
        }
        if (!this.applyEffectOperationToContext({ name: name }, ctx)) {
            this.showToast('Unknown effect: ' + name, 'warning');
            return;
        }
        this.compositeAllLayers();
        this.updateFrameTimeline();
        this.updateLayersList();
        this.saveState();
        this.recordLastEffect(name);
        this.showToast((isRepeat ? 'Repeated ' : '') + name + ' applied', 'success');
    };

    // Full-canvas effects are kept off the synchronous event handler. The
    // original ImageData is captured once, then each batch processes a small
    // range of rows before yielding back to the browser.
    PixelArtStudio.prototype.applyHeavyEffectAsync = function (name, ctx, isRepeat) {
        if (this.runEffectInWorker(name, ctx, isRepeat)) return;
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var w = this.width, h = this.height;
        var original = new Uint8ClampedArray(data);
        var self = this;
        if (['noise', 'dither', 'outline', 'invert', 'desaturate', 'sepia',
            'posterize', 'pixelate', 'edge-detect', 'emboss'].indexOf(name) < 0) {
            // Shadow and glow use canvas compositing and are already bounded
            // by one full-canvas draw; defer them so controls remain usable.
            setTimeout(function () {
                if (!self.applyEffectOperationToContext({ name: name }, ctx)) {
                    self.showToast('Unknown effect: ' + name, 'warning');
                    return;
                }
                self.compositeAllLayers();
                self.updateFrameTimeline();
                self.updateLayersList();
                self.saveState();
                self.recordLastEffect(name);
                self.showToast((isRepeat ? 'Repeated ' : '') + name + ' applied', 'success');
            }, 0);
            return;
        }
        this.runPixelRows('Applying ' + name, h, function (start, end) {
            if (name === 'noise') {
                for (var y = start; y < end; y++) {
                    for (var x = 0; x < w; x++) {
                        var ni = (y * w + x) * 4;
                        if (data[ni + 3] === 0) continue;
                        var noise = (Math.random() - 0.5) * 50;
                        data[ni] = U.clamp(data[ni] + noise, 0, 255);
                        data[ni + 1] = U.clamp(data[ni + 1] + noise, 0, 255);
                        data[ni + 2] = U.clamp(data[ni + 2] + noise, 0, 255);
                    }
                }
            } else if (name === 'invert' || name === 'desaturate' || name === 'sepia' ||
                       name === 'posterize') {
                var levels = POSTERIZE_DEFAULT_LEVELS;
                var step = 255 / (levels - 1);
                for (var sy = start; sy < end; sy++) {
                    for (var sx = 0; sx < w; sx++) {
                        var si = (sy * w + sx) * 4;
                        if (data[si + 3] === 0) continue;
                        if (name === 'invert') {
                            data[si] = 255 - data[si];
                            data[si + 1] = 255 - data[si + 1];
                            data[si + 2] = 255 - data[si + 2];
                        } else if (name === 'desaturate') {
                            var gray = 0.299 * data[si] + 0.587 * data[si + 1] + 0.114 * data[si + 2];
                            data[si] = gray; data[si + 1] = gray; data[si + 2] = gray;
                        } else if (name === 'sepia') {
                            var sr = data[si], sg = data[si + 1], sb = data[si + 2];
                            data[si] = U.clamp(sr * 0.393 + sg * 0.769 + sb * 0.189, 0, 255);
                            data[si + 1] = U.clamp(sr * 0.349 + sg * 0.686 + sb * 0.168, 0, 255);
                            data[si + 2] = U.clamp(sr * 0.272 + sg * 0.534 + sb * 0.131, 0, 255);
                        } else {
                            data[si] = Math.round(data[si] / step) * step;
                            data[si + 1] = Math.round(data[si + 1] / step) * step;
                            data[si + 2] = Math.round(data[si + 2] / step) * step;
                        }
                    }
                }
            } else if (name === 'dither') {
                for (var dy = start; dy < end; dy++) {
                    for (var dx = 0; dx < w; dx++) {
                        var di = (dy * w + dx) * 4;
                        if (data[di + 3] === 0) continue;
                        for (var dc = 0; dc < 3; dc++) {
                            var old = data[di + dc];
                            var neu = old < 128 ? 0 : 255;
                            data[di + dc] = neu;
                            var err = old - neu;
                            if (dx + 1 < w) data[di + 4 + dc] += err * 7 / 16;
                            if (dy + 1 < h) {
                                if (dx > 0) data[di + w * 4 - 4 + dc] += err * 3 / 16;
                                data[di + w * 4 + dc] += err * 5 / 16;
                                if (dx + 1 < w) data[di + w * 4 + 4 + dc] += err * 1 / 16;
                            }
                        }
                    }
                }
            } else if (name === 'pixelate') {
                var block = PIXELATE_DEFAULT_BLOCK;
                var firstY = Math.floor(start / block) * block;
                for (var py = firstY; py < end; py += block) {
                    for (var px = 0; px < w; px += block) {
                        var base = (py * w + px) * 4;
                        var pr = data[base], pg = data[base + 1], pb = data[base + 2], pa = data[base + 3];
                        for (var ddy = 0; ddy < block && py + ddy < h; ddy++) {
                            if (py + ddy < start || py + ddy >= end) continue;
                            for (var ddx = 0; ddx < block && px + ddx < w; ddx++) {
                                var pi = ((py + ddy) * w + px + ddx) * 4;
                                data[pi] = pr; data[pi + 1] = pg; data[pi + 2] = pb; data[pi + 3] = pa;
                            }
                        }
                    }
                }
            } else if (name === 'outline' || name === 'emboss' || name === 'edge-detect') {
                for (var ey = Math.max(1, start); ey < Math.min(h - 1, end); ey++) {
                    for (var ex = 1; ex < w - 1; ex++) {
                        var ei = (ey * w + ex) * 4;
                        if (name === 'outline') {
                            if (original[ei + 3] === 0) continue;
                            var transparentNeighbor = false;
                            for (var ody = -1; ody <= 1 && !transparentNeighbor; ody++) {
                                for (var odx = -1; odx <= 1; odx++) {
                                    if (!odx && !ody) continue;
                                    if (original[((ey + ody) * w + ex + odx) * 4 + 3] === 0) {
                                        transparentNeighbor = true; break;
                                    }
                                }
                            }
                            if (transparentNeighbor) {
                                data[ei] = 0; data[ei + 1] = 0; data[ei + 2] = 0; data[ei + 3] = 255;
                            }
                        } else if (name === 'emboss') {
                            if (original[ei + 3] === 0) continue;
                            var kernel = [-2, -1, 0, -1, 1, 1, 0, 1, 2];
                            for (var ec = 0; ec < 3; ec++) {
                                var sum = 0, ki = 0;
                                for (var edy = -1; edy <= 1; edy++) {
                                    for (var edx = -1; edx <= 1; edx++) {
                                        sum += original[((ey + edy) * w + ex + edx) * 4 + ec] * kernel[ki++];
                                    }
                                }
                                data[ei + ec] = U.clamp(sum + 128, 0, 255);
                            }
                        } else {
                            var gx = 0, gy = 0;
                            for (var gdy = -1; gdy <= 1; gdy++) {
                                for (var gdx = -1; gdx <= 1; gdx++) {
                                    var gi = ((ey + gdy) * w + ex + gdx) * 4;
                                    var intensity = (original[gi] + original[gi + 1] + original[gi + 2]) / 3;
                                    gx += intensity * (gdx === -1 ? -1 : gdx === 1 ? 1 : 0);
                                    gy += intensity * (gdy === -1 ? -1 : gdy === 1 ? 1 : 0);
                                }
                            }
                            var magnitude = Math.sqrt(gx * gx + gy * gy);
                            var edge = magnitude > EDGE_DETECT_THRESHOLD ? 255 : 0;
                            data[ei] = edge; data[ei + 1] = edge; data[ei + 2] = edge;
                            data[ei + 3] = edge ? 255 : 0;
                        }
                    }
                }
            }
        }, function () {
            ctx.putImageData(imageData, 0, 0);
            self.compositeAllLayers();
            self.updateFrameTimeline();
            self.updateLayersList();
            self.saveState();
            self.recordLastEffect(name);
            self.showToast((isRepeat ? 'Repeated ' : '') + name + ' applied', 'success');
        });
    };

    PixelArtStudio.prototype.runEffectInWorker = function (name, ctx, isRepeat) {
        var supported = ['noise', 'invert', 'desaturate', 'sepia', 'posterize'];
        if (supported.indexOf(name) < 0 || typeof Worker === 'undefined') return false;
        var worker;
        try { worker = new Worker('pixel-worker.js'); } catch (err) { return false; }
        var self = this;
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var buffer = imageData.data.buffer;
        worker.onmessage = function (event) {
            var result = event.data || {};
            worker.terminate();
            if (result.type === 'error') {
                self.showToast('Background effect failed: ' + result.message, 'error');
                return;
            }
            var updated = ctx.createImageData(self.width, self.height);
            updated.data.set(new Uint8ClampedArray(result.buffer));
            ctx.putImageData(updated, 0, 0);
            self.compositeAllLayers();
            self.updateFrameTimeline();
            self.updateLayersList();
            self.saveState();
            self.recordLastEffect(name);
            self.showToast((isRepeat ? 'Repeated ' : '') + name + ' applied', 'success');
        };
        worker.onerror = function () {
            worker.terminate();
            self.showToast('Background effect failed', 'error');
        };
        worker.postMessage({
            id: Date.now(),
            type: 'effect',
            name: name,
            width: this.width,
            height: this.height,
            buffer: buffer
        }, [buffer]);
        this.showToast('Applying ' + name + ' in background…', 'info');
        return true;
    };
