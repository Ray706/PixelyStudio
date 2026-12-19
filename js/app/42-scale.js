/* Pixely Studio: scale. Part 42 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.performScale = function () {
        var newW = parseInt(U.$('#scale-width').value, 10);
        var newH = parseInt(U.$('#scale-height').value, 10);
        if (!newW || !newH || newW < 1 || newH < 1) { this.showToast('Invalid size', 'error'); return; }
        if (newW > 1024 || newH > 1024) { this.showToast('Max size is 1024×1024', 'error'); return; }
        var method = (U.$('#scale-method') || {}).value || 'nearest';
        var dither = (U.$('#scale-dither') || {}).value || 'none';
        if (method !== 'bicubic') dither = 'none';
        var palette = method === 'bicubic' ? this.getActivePaletteRgb() : null;
        var scope = this.transformScope || 'project';
        var selectedLayer = this.currentLayer;
        var selectedFrame = this.currentFrame;
        this.saveState({ allFrames: true });
        var self = this;
        var jobs = [];
        this.frames.forEach(function (frame, frameIndex) {
            frame.canvases.forEach(function (srcCanvas, layerIndex) {
                if (!srcCanvas) return;
                var frameMatches = scope === 'project' || frameIndex === selectedFrame;
                var layerMatches = scope === 'project' || scope === 'frame' ||
                    (scope === 'layer-frame' && layerIndex === selectedLayer);
                if (frameMatches && layerMatches) {
                    jobs.push({ frameIndex: frameIndex, layerIndex: layerIndex, canvas: srcCanvas, resample: true });
                }
            });
        });
        var jobIndex = 0;
        var finish = function () {
            // A scoped resize still changes the project dimensions, so give
            // untargeted canvases matching transparent space while keeping
            // their existing pixels at the top-left.
            if (scope !== 'project') {
                    self.frames.forEach(function (frame, frameIndex) {
                        frame.canvases.forEach(function (srcCanvas, layerIndex) {
                            if (!srcCanvas) return;
                            var frameMatches = frameIndex === selectedFrame;
                        var layerMatches = scope === 'frame' ||
                            (scope === 'layer-frame' && layerIndex === selectedLayer);
                        if (frameMatches && layerMatches) return;
                        var resized = document.createElement('canvas');
                        resized.width = newW;
                        resized.height = newH;
                        var resizedCtx = resized.getContext('2d');
                        resizedCtx.imageSmoothingEnabled = false;
                        resizedCtx.drawImage(srcCanvas, 0, 0);
                        frame.canvases[layerIndex] = resized;
                    });
                });
            }
            self.width = newW;
            self.height = newH;
            self.resizeCanvas(newW, newH);
            self.updateCanvasSize();
            self.compositeAllLayers();
            self.updateLayersList();
            self.updateFrameTimeline();
            self.saveState({ allFrames: true });
            self.recordLastEffect('transform', {
                transform: 'scale',
                scope: scope,
                width: newW,
                height: newH,
                method: method,
                dither: dither
            });
            self.closeModal('scale-modal');
            var methodLabel = method === 'bicubic' ? 'Bicubic' : 'Nearest Neighbor';
            var ditherLabel = method === 'bicubic' && dither !== 'none' ? ' + ' + self.getScaleDitherLabel(dither) : '';
            self.showToast(methodLabel + ditherLabel + ' scaled ' +
                self.getTransformScopeLabel(scope) +
                ' to ' + newW + '×' + newH, 'success');
            self.transformScope = null;
        };
        var next = function () {
            if (jobIndex >= jobs.length) { finish(); return; }
            var job = jobs[jobIndex++];
            if (method === 'nearest' && typeof Worker !== 'undefined') {
                self.resampleCanvasInWorker(job.canvas, newW, newH).then(function (canvas) {
                    self.frames[job.frameIndex].canvases[job.layerIndex] = canvas;
                    setTimeout(next, 0);
                }).catch(function () {
                    self.frames[job.frameIndex].canvases[job.layerIndex] =
                        self.resampleCanvas(job.canvas, newW, newH, method, dither, palette);
                    setTimeout(next, 0);
                });
            } else {
                self.frames[job.frameIndex].canvases[job.layerIndex] =
                    self.resampleCanvas(job.canvas, newW, newH, method, dither, palette);
                setTimeout(next, 0);
            }
        };
        this.showToast('Scaling canvas in background…', 'info');
        next();
    };

    PixelArtStudio.prototype.resampleCanvasInWorker = function (srcCanvas, newW, newH) {
        return new Promise(function (resolve, reject) {
            var worker;
            try { worker = new Worker('pixel-worker.js'); } catch (err) { reject(err); return; }
            var srcW = srcCanvas.width, srcH = srcCanvas.height;
            var data = srcCanvas.getContext('2d').getImageData(0, 0, srcW, srcH).data;
            worker.onmessage = function (event) {
                worker.terminate();
                if (!event.data || event.data.type !== 'scale') { reject(new Error('Scale worker failed')); return; }
                var out = document.createElement('canvas');
                out.width = newW; out.height = newH;
                var ctx = out.getContext('2d');
                var imageData = ctx.createImageData(newW, newH);
                imageData.data.set(new Uint8ClampedArray(event.data.buffer));
                ctx.imageSmoothingEnabled = false;
                ctx.putImageData(imageData, 0, 0);
                resolve(out);
            };
            worker.onerror = function (err) { worker.terminate(); reject(err); };
            worker.postMessage({
                id: Date.now(), type: 'scale', sourceWidth: srcW, sourceHeight: srcH,
                width: newW, height: newH, buffer: data.buffer
            }, [data.buffer]);
        });
    };

    PixelArtStudio.prototype.updateScaleDitherControls = function (method) {
        var dither = U.$('#scale-dither');
        var hint = U.$('#scale-dither-hint');
        if (!dither) return;
        var isBicubic = method === 'bicubic';
        dither.disabled = !isBicubic;
        if (!isBicubic) dither.value = 'none';
        if (hint) {
            hint.textContent = isBicubic
                ? 'Bicubic scaling maps colors to the active palette.'
                : 'Nearest Neighbor keeps the source colors and hard pixel edges.';
        }
    };

    PixelArtStudio.prototype.getScaleDitherLabel = function (dither) {
        var option = PALETTE_DITHER_OPTIONS.find(function (item) {
            return item.value === dither;
        });
        return option && option.value !== 'none' ? option.label : '';
    };

    PixelArtStudio.prototype.getActivePaletteRgb = function () {
        var palette = this.customPalettes[this.activePaletteKey] || PP.get(this.activePaletteKey);
        if (!palette || !palette.colors || !palette.colors.length) palette = PP.get('default');
        var colors = [];
        var seen = {};
        palette.colors.forEach(function (hex) {
            var rgb = U.hexToRgb(hex);
            var key = rgb.join(',');
            if (!seen[key]) {
                seen[key] = true;
                colors.push(rgb);
            }
        });
        return colors.length ? colors : [[0, 0, 0], [255, 255, 255]];
    };

    // Resample a layer without relying on browser-specific canvas filtering.
    // Nearest Neighbor is pixel exact; Bicubic uses Catmull-Rom interpolation
    // and then quantizes the result to the selected palette.
    PixelArtStudio.prototype.resampleCanvas = function (srcCanvas, newW, newH, method, dither, palette) {
        var srcW = srcCanvas.width;
        var srcH = srcCanvas.height;
        var srcData = srcCanvas.getContext('2d').getImageData(0, 0, srcW, srcH).data;
        var out = document.createElement('canvas');
        out.width = newW;
        out.height = newH;
        var outCtx = out.getContext('2d');
        var imageData = outCtx.createImageData(newW, newH);
        var dst = imageData.data;
        var self = this;

        if (method !== 'bicubic') {
            for (var y = 0; y < newH; y++) {
                var sourceY = Math.min(srcH - 1, Math.floor(y * srcH / newH));
                for (var x = 0; x < newW; x++) {
                    var sourceX = Math.min(srcW - 1, Math.floor(x * srcW / newW));
                    var sourceIndex = (sourceY * srcW + sourceX) * 4;
                    var targetIndex = (y * newW + x) * 4;
                    dst[targetIndex] = srcData[sourceIndex];
                    dst[targetIndex + 1] = srcData[sourceIndex + 1];
                    dst[targetIndex + 2] = srcData[sourceIndex + 2];
                    dst[targetIndex + 3] = srcData[sourceIndex + 3];
                }
            }
        } else {
            for (var by = 0; by < newH; by++) {
                var sampleY = (by + 0.5) * srcH / newH - 0.5;
                var baseY = Math.floor(sampleY);
                var fracY = sampleY - baseY;
                for (var bx = 0; bx < newW; bx++) {
                    var sampleX = (bx + 0.5) * srcW / newW - 0.5;
                    var baseX = Math.floor(sampleX);
                    var fracX = sampleX - baseX;
                    var sumR = 0, sumG = 0, sumB = 0, sumA = 0, weightTotal = 0;
                    for (var oy = -1; oy <= 2; oy++) {
                        var iy = Math.max(0, Math.min(srcH - 1, baseY + oy));
                        var wy = self.cubicWeight(oy - fracY);
                        for (var ox = -1; ox <= 2; ox++) {
                            var ix = Math.max(0, Math.min(srcW - 1, baseX + ox));
                            var wx = self.cubicWeight(ox - fracX);
                            var weight = wx * wy;
                            var si = (iy * srcW + ix) * 4;
                            var alpha = srcData[si + 3] / 255;
                            sumR += srcData[si] * alpha * weight;
                            sumG += srcData[si + 1] * alpha * weight;
                            sumB += srcData[si + 2] * alpha * weight;
                            sumA += alpha * weight;
                            weightTotal += weight;
                        }
                    }
                    var bi = (by * newW + bx) * 4;
                    var alphaOut = U.clamp(sumA / (weightTotal || 1), 0, 1);
                    dst[bi + 3] = Math.round(alphaOut * 255);
                    if (sumA > 0.0001) {
                        dst[bi] = U.clamp(sumR / sumA, 0, 255);
                        dst[bi + 1] = U.clamp(sumG / sumA, 0, 255);
                        dst[bi + 2] = U.clamp(sumB / sumA, 0, 255);
                    }
                }
            }
            this.applyPaletteDither(dst, newW, newH, palette, dither);
        }
        outCtx.imageSmoothingEnabled = false;
        outCtx.putImageData(imageData, 0, 0);
        return out;
    };

    PixelArtStudio.prototype.cubicWeight = function (value) {
        var t = Math.abs(value);
        var a = -0.5; // Catmull-Rom
        if (t <= 1) return (a + 2) * t * t * t - (a + 3) * t * t + 1;
        if (t < 2) return a * t * t * t - 5 * a * t * t + 8 * a * t - 4 * a;
        return 0;
    };
