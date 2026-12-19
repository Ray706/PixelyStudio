/* Pixely Studio: effects filters. Part 41 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.fxGlow = function (ctx) {
        var src = ctx.canvas;
        var tmp = document.createElement('canvas');
        tmp.width = this.width; tmp.height = this.height;
        var tctx = tmp.getContext('2d');
        tctx.imageSmoothingEnabled = false;
        tctx.drawImage(src, 0, 0);
        var id = tctx.getImageData(0, 0, this.width, this.height);
        for (var i = 0; i < id.data.length; i += 4) {
            if (id.data[i + 3] > 0) {
                id.data[i] = 255; id.data[i + 1] = 255; id.data[i + 2] = 200;
            }
        }
        tctx.putImageData(id, 0, 0);
        ctx.save();
        ctx.globalAlpha = GLOW_OPACITY;
        ctx.drawImage(tmp, -1, 0);
        ctx.drawImage(tmp, 1, 0);
        ctx.drawImage(tmp, 0, -1);
        ctx.drawImage(tmp, 0, 1);
        ctx.globalAlpha = 1;
        ctx.drawImage(src, 0, 0);
        ctx.restore();
    };

    PixelArtStudio.prototype.fxEmboss = function (data, w, h) {
        var original = new Uint8ClampedArray(data);
        var kernel = [-2, -1, 0, -1, 1, 1, 0, 1, 2];
        for (var y = 1; y < h - 1; y++) {
            for (var x = 1; x < w - 1; x++) {
                var i = (y * w + x) * 4;
                if (data[i + 3] === 0) continue;
                for (var c = 0; c < 3; c++) {
                    var sum = 0, k = 0;
                    for (var dy = -1; dy <= 1; dy++) {
                        for (var dx = -1; dx <= 1; dx++) {
                            var ni = ((y + dy) * w + (x + dx)) * 4;
                            sum += original[ni + c] * kernel[k++];
                        }
                    }
                    data[i + c] = U.clamp(sum + 128, 0, 255);
                }
            }
        }
    };

    PixelArtStudio.prototype.fxInvert = function (data) {
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] > 0) {
                data[i] = 255 - data[i];
                data[i + 1] = 255 - data[i + 1];
                data[i + 2] = 255 - data[i + 2];
            }
        }
    };

    PixelArtStudio.prototype.fxDesaturate = function (data) {
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] > 0) {
                var g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
                data[i] = g; data[i + 1] = g; data[i + 2] = g;
            }
        }
    };

    PixelArtStudio.prototype.fxSepia = function (data) {
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] > 0) {
                var r = data[i], g = data[i + 1], b = data[i + 2];
                data[i] = U.clamp(r * 0.393 + g * 0.769 + b * 0.189, 0, 255);
                data[i + 1] = U.clamp(r * 0.349 + g * 0.686 + b * 0.168, 0, 255);
                data[i + 2] = U.clamp(r * 0.272 + g * 0.534 + b * 0.131, 0, 255);
            }
        }
    };

    PixelArtStudio.prototype.fxPosterize = function (data, levels) {
        var step = 255 / (levels - 1);
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] > 0) {
                data[i] = Math.round(data[i] / step) * step;
                data[i + 1] = Math.round(data[i + 1] / step) * step;
                data[i + 2] = Math.round(data[i + 2] / step) * step;
            }
        }
    };

    PixelArtStudio.prototype.fxPixelate = function (ctx, w, h, block) {
        block = block || PIXELATE_DEFAULT_BLOCK;
        var imageData = ctx.getImageData(0, 0, w, h);
        var data = imageData.data;
        for (var y = 0; y < h; y += block) {
            for (var x = 0; x < w; x += block) {
                var i = (y * w + x) * 4;
                var r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
                for (var dy = 0; dy < block && y + dy < h; dy++) {
                    for (var dx = 0; dx < block && x + dx < w; dx++) {
                        var j = ((y + dy) * w + (x + dx)) * 4;
                        data[j] = r; data[j + 1] = g; data[j + 2] = b; data[j + 3] = a;
                    }
                }
            }
        }
        ctx.putImageData(imageData, 0, 0);
    };

    PixelArtStudio.prototype.fxEdgeDetect = function (data, w, h) {
        var original = new Uint8ClampedArray(data);
        for (var y = 1; y < h - 1; y++) {
            for (var x = 1; x < w - 1; x++) {
                var i = (y * w + x) * 4;
                var gx = 0, gy = 0;
                for (var dy = -1; dy <= 1; dy++) {
                    for (var dx = -1; dx <= 1; dx++) {
                        var ni = ((y + dy) * w + (x + dx)) * 4;
                        var intensity = (original[ni] + original[ni + 1] + original[ni + 2]) / 3;
                        gx += intensity * (dx === -1 ? -1 : dx === 1 ? 1 : 0);
                        gy += intensity * (dy === -1 ? -1 : dy === 1 ? 1 : 0);
                    }
                }
                var mag = Math.sqrt(gx * gx + gy * gy);
                var v = mag > EDGE_DETECT_THRESHOLD ? 255 : 0;
                data[i] = v; data[i + 1] = v; data[i + 2] = v;
                data[i + 3] = (mag > EDGE_DETECT_THRESHOLD) ? 255 : 0;
            }
        }
    };

    // ============================================================
    //  TRANSFORMS
    // ============================================================

    PixelArtStudio.prototype.applyTransform = function (name) {
        if (['flip-h', 'flip-v', 'rotate-90', 'rotate-180', 'rotate-270', 'scale'].indexOf(name) < 0) return;
        if (!this.frames.length || !this.layers.length) return;
        this.pendingTransform = name;
        this.openModal('transform-scope-modal');
    };

    PixelArtStudio.prototype.confirmTransformScope = function (scope) {
        var name = this.pendingTransform;
        if (!name || ['layer-frame', 'frame', 'project'].indexOf(scope) < 0) return;
        this.pendingTransform = null;
        this.transformScope = scope;
        this.closeModal('transform-scope-modal');
        if (name === 'scale') {
            U.$('#scale-width').value = this.width;
            U.$('#scale-height').value = this.height;
            this.updateScaleDitherControls((U.$('#scale-method') || {}).value || 'nearest');
            this.openModal('scale-modal');
            return;
        }
        if (name === 'rotate-90' || name === 'rotate-270') {
            // Swap dimensions for non-square canvases
            this._rotateAndResize(name === 'rotate-90' ? 90 : 270, scope);
            return;
        }
        this._applyPixelTransform(name, scope);
    };

    PixelArtStudio.prototype.getTransformScopeLabel = function (scope) {
        return {
            'layer-frame': 'the current layer and frame',
            frame: 'the current frame',
            project: 'the entire project'
        }[scope] || 'the selected artwork';
    };

    PixelArtStudio.prototype._applyPixelTransform = function (name, scope) {
        var w = this.width, h = this.height;
        var selectedLayer = this.currentLayer;
        var selectedFrame = this.currentFrame;
        var jobs = [];
        this.frames.forEach(function (frame, frameIndex) {
            frame.canvases.forEach(function (canvas, layerIndex) {
                if (!canvas) return;
                var frameMatches = scope === 'project' || frameIndex === selectedFrame;
                var layerMatches = scope === 'project' || scope === 'frame' ||
                    (scope === 'layer-frame' && layerIndex === selectedLayer);
                if (frameMatches && layerMatches) {
                    jobs.push({ canvas: canvas, frameIndex: frameIndex, layerIndex: layerIndex });
                }
            });
        });
        if (!jobs.length) return;

        var self = this;
        this.saveState({ allFrames: true });
        var jobIndex = 0;
        var next = function () {
            if (jobIndex >= jobs.length) {
                self.compositeAllLayers();
                self.updateLayersList();
                self.updateFrameTimeline();
                self.saveState({ allFrames: true });
                self.recordLastEffect('transform', { transform: name, scope: scope });
                self.showToast(name + ' applied to ' +
                    self.getTransformScopeLabel(scope), 'success');
                self.transformScope = null;
                return;
            }
            var job = jobs[jobIndex++];
            var ctx = job.canvas.getContext('2d');
            var src = ctx.getImageData(0, 0, w, h);
            var data = src.data;
            var original = name === 'rotate-180' ? new Uint8ClampedArray(data) : null;
            self.runPixelRows('Applying ' + name, h, function (start, end) {
                if (name === 'flip-h') {
                    for (var y = start; y < end; y++) {
                        for (var x = 0; x < w / 2; x++) {
                            var a = (y * w + x) * 4;
                            var b = (y * w + (w - 1 - x)) * 4;
                            for (var c = 0; c < 4; c++) {
                                var t = data[a + c]; data[a + c] = data[b + c]; data[b + c] = t;
                            }
                        }
                    }
                } else if (name === 'flip-v') {
                    for (var yy = start; yy < end; yy++) {
                        if (yy >= h / 2) continue;
                        var otherY = h - 1 - yy;
                        for (var xx = 0; xx < w; xx++) {
                            var top = (yy * w + xx) * 4;
                            var bottom = (otherY * w + xx) * 4;
                            for (var cc = 0; cc < 4; cc++) {
                                var swap = data[top + cc]; data[top + cc] = data[bottom + cc]; data[bottom + cc] = swap;
                            }
                        }
                    }
                } else {
                    for (var ry = start; ry < end; ry++) {
                        for (var rx = 0; rx < w; rx++) {
                            var target = (ry * w + rx) * 4;
                            var source = ((h - 1 - ry) * w + (w - 1 - rx)) * 4;
                            for (var rc = 0; rc < 4; rc++) {
                                data[target + rc] = original[source + rc];
                            }
                        }
                    }
                }
            }, function () {
                ctx.putImageData(src, 0, 0);
                setTimeout(next, 0);
            });
        };
        next();
    };

    PixelArtStudio.prototype._rotateAndResize = function (degrees, scope) {
        // Save state for undo (with current dimensions)
        this.saveState({ allFrames: true });
        var oldW = this.width, oldH = this.height;
        var newW = oldH, newH = oldW;
        var selectedLayer = this.currentLayer;
        var selectedFrame = this.currentFrame;
        // Rotate the selected layer/current frame, all layers/current frame,
        // or every layer/frame in the project. Untargeted canvases retain
        // their position in the resized canvas.
        this.frames.forEach(function (frame, frameIndex) {
            frame.canvases = frame.canvases.map(function (srcCanvas, layerIndex) {
                if (!srcCanvas) return null;
                var c = document.createElement('canvas');
                c.width = newW; c.height = newH;
                var ctx = c.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                var frameMatches = scope === 'project' || frameIndex === selectedFrame;
                var layerMatches = scope === 'project' || scope === 'frame' ||
                    (scope === 'layer-frame' && layerIndex === selectedLayer);
                if (frameMatches && layerMatches) {
                    ctx.save();
                    if (degrees === 90) {
                        ctx.translate(newW, 0);
                        ctx.rotate(Math.PI / 2);
                    } else {
                        ctx.translate(0, newH);
                        ctx.rotate(-Math.PI / 2);
                    }
                    ctx.drawImage(srcCanvas, 0, 0);
                    ctx.restore();
                } else {
                    ctx.drawImage(srcCanvas, 0, 0);
                }
                return c;
            });
        });
        this.width = newW;
        this.height = newH;
        this.resizeCanvas(newW, newH);
        this.updateCanvasSize();
        this.compositeAllLayers();
        this.updateLayersList();
        this.updateFrameTimeline();
        this.saveState({ allFrames: true });
        this.recordLastEffect('transform', { transform: 'rotate-' + degrees, scope: scope });
        this.showToast('Rotated ' + degrees + '° on ' +
            this.getTransformScopeLabel(scope), 'success');
        this.transformScope = null;
    };

    PixelArtStudio.prototype.tFlipH = function (data, w, h) {
        for (var y = 0; y < h; y++) {
            for (var x = 0; x < w / 2; x++) {
                var a = (y * w + x) * 4;
                var b = (y * w + (w - 1 - x)) * 4;
                for (var c = 0; c < 4; c++) {
                    var t = data[a + c]; data[a + c] = data[b + c]; data[b + c] = t;
                }
            }
        }
    };

    PixelArtStudio.prototype.tFlipV = function (data, w, h) {
        for (var y = 0; y < h / 2; y++) {
            for (var x = 0; x < w; x++) {
                var a = (y * w + x) * 4;
                var b = ((h - 1 - y) * w + x) * 4;
                for (var c = 0; c < 4; c++) {
                    var t = data[a + c]; data[a + c] = data[b + c]; data[b + c] = t;
                }
            }
        }
    };
