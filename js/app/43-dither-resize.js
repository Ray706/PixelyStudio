/* Pixely Studio: dither resize. Part 43 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.applyPaletteDither = function (data, w, h, palette, dither) {
        if (!palette || !palette.length) return;
        if (dither === 'bayer4' || dither === 'bayer8') {
            var matrix = dither === 'bayer4'
                ? [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
                : [
                    [0, 32, 8, 40, 2, 34, 10, 42],
                    [48, 16, 56, 24, 50, 18, 58, 26],
                    [12, 44, 4, 36, 14, 46, 6, 38],
                    [60, 28, 52, 20, 62, 30, 54, 22],
                    [3, 35, 11, 43, 1, 33, 9, 41],
                    [51, 19, 59, 27, 49, 17, 57, 25],
                    [15, 47, 7, 39, 13, 45, 5, 37],
                    [63, 31, 55, 23, 61, 29, 53, 21]
                ];
            var size = matrix.length;
            var strength = 72;
            for (var y = 0; y < h; y++) {
                for (var x = 0; x < w; x++) {
                    var i = (y * w + x) * 4;
                    if (data[i + 3] === 0) continue;
                    var threshold = ((matrix[y % size][x % size] + 0.5) / (size * size) - 0.5) * strength;
                    var ordered = this.nearestPaletteColor(
                        data[i] + threshold, data[i + 1] + threshold, data[i + 2] + threshold, palette
                    );
                    data[i] = ordered[0]; data[i + 1] = ordered[1]; data[i + 2] = ordered[2];
                }
            }
            return;
        }

        if (dither === 'error-diffusion' || dither === 'floyd-steinberg') {
            var work = new Float32Array(w * h * 3);
            for (var copyY = 0; copyY < h; copyY++) {
                for (var copyX = 0; copyX < w; copyX++) {
                    var source = (copyY * w + copyX) * 4;
                    var target = (copyY * w + copyX) * 3;
                    work[target] = data[source];
                    work[target + 1] = data[source + 1];
                    work[target + 2] = data[source + 2];
                }
            }
            for (var ey = 0; ey < h; ey++) {
                // Keep the existing serpentine mode intact. The explicit
                // Floyd-Steinberg option uses the canonical left-to-right
                // scan with the same 7/16, 3/16, 5/16, 1/16 kernel.
                var reverse = dither === 'error-diffusion' && ey % 2 === 1;
                for (var step = 0; step < w; step++) {
                    var ex = reverse ? w - 1 - step : step;
                    var pixel = (ey * w + ex) * 3;
                    var chosen = this.nearestPaletteColor(work[pixel], work[pixel + 1], work[pixel + 2], palette);
                    var output = (ey * w + ex) * 4;
                    data[output] = chosen[0]; data[output + 1] = chosen[1]; data[output + 2] = chosen[2];
                    if (data[output + 3] === 0) continue;
                    var er = work[pixel] - chosen[0];
                    var eg = work[pixel + 1] - chosen[1];
                    var eb = work[pixel + 2] - chosen[2];
                    var direction = reverse ? -1 : 1;
                    this.diffusePaletteError(work, data, w, h, ex + direction, ey, er, eg, eb, 7 / 16);
                    this.diffusePaletteError(work, data, w, h, ex - direction, ey + 1, er, eg, eb, 3 / 16);
                    this.diffusePaletteError(work, data, w, h, ex, ey + 1, er, eg, eb, 5 / 16);
                    this.diffusePaletteError(work, data, w, h, ex + direction, ey + 1, er, eg, eb, 1 / 16);
                }
            }
            return;
        }

        // Larger error-diffusion kernels offer different texture and
        // smoothness tradeoffs while keeping the same palette quantizer.
        var diffusionKernels = {
            atkinson: [
                [1, 0, 1 / 8], [2, 0, 1 / 8],
                [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8],
                [0, 2, 1 / 8]
            ],
            'jarvis-judice-ninke': [
                [-2, 1, 3 / 48], [-1, 1, 5 / 48], [0, 1, 7 / 48],
                [1, 1, 5 / 48], [2, 1, 3 / 48],
                [-2, 2, 1 / 48], [-1, 2, 3 / 48], [0, 2, 5 / 48],
                [1, 2, 3 / 48], [2, 2, 1 / 48],
                [-2, 3, 1 / 48], [-1, 3, 3 / 48], [0, 3, 5 / 48],
                [1, 3, 3 / 48], [2, 3, 1 / 48]
            ],
            stucki: [
                [-2, 1, 1 / 42], [-1, 1, 3 / 42], [0, 1, 5 / 42],
                [1, 1, 3 / 42], [2, 1, 1 / 42],
                [-2, 2, 1 / 42], [-1, 2, 3 / 42], [0, 2, 5 / 42],
                [1, 2, 3 / 42], [2, 2, 1 / 42],
                [-2, 3, 1 / 42], [-1, 3, 2 / 42], [0, 3, 3 / 42],
                [1, 3, 2 / 42], [2, 3, 1 / 42]
            ],
            burkes: [
                [-2, 1, 2 / 32], [-1, 1, 4 / 32], [0, 1, 8 / 32],
                [1, 1, 4 / 32], [2, 1, 2 / 32],
                [-2, 2, 1 / 32], [-1, 2, 2 / 32], [0, 2, 4 / 32],
                [1, 2, 2 / 32], [2, 2, 1 / 32]
            ],
            sierra: [
                [-2, 1, 2 / 32], [-1, 1, 3 / 32], [0, 1, 5 / 32],
                [1, 1, 3 / 32], [2, 1, 2 / 32],
                [-2, 2, 1 / 32], [-1, 2, 2 / 32], [0, 2, 3 / 32],
                [1, 2, 2 / 32], [2, 2, 1 / 32],
                [-1, 3, 1 / 32], [0, 3, 2 / 32], [1, 3, 1 / 32]
            ],
            'sierra-lite': [
                [-1, 1, 1 / 4], [0, 1, 2 / 4], [1, 1, 1 / 4],
                [0, 2, 1 / 4]
            ]
        };
        var kernel = diffusionKernels[dither];
        if (kernel) {
            var kernelWork = new Float32Array(w * h * 3);
            for (var ky = 0; ky < h; ky++) {
                for (var kx = 0; kx < w; kx++) {
                    var sourceIndex = (ky * w + kx) * 4;
                    var workIndex = (ky * w + kx) * 3;
                    kernelWork[workIndex] = data[sourceIndex];
                    kernelWork[workIndex + 1] = data[sourceIndex + 1];
                    kernelWork[workIndex + 2] = data[sourceIndex + 2];
                }
            }
            for (var row = 0; row < h; row++) {
                var kernelReverse = row % 2 === 1;
                for (var columnStep = 0; columnStep < w; columnStep++) {
                    var column = kernelReverse ? w - 1 - columnStep : columnStep;
                    var kernelPixel = (row * w + column) * 3;
                    var kernelChosen = this.nearestPaletteColor(
                        kernelWork[kernelPixel],
                        kernelWork[kernelPixel + 1],
                        kernelWork[kernelPixel + 2],
                        palette
                    );
                    var kernelOutput = (row * w + column) * 4;
                    data[kernelOutput] = kernelChosen[0];
                    data[kernelOutput + 1] = kernelChosen[1];
                    data[kernelOutput + 2] = kernelChosen[2];
                    if (data[kernelOutput + 3] === 0) continue;
                    var kernelEr = kernelWork[kernelPixel] - kernelChosen[0];
                    var kernelEg = kernelWork[kernelPixel + 1] - kernelChosen[1];
                    var kernelEb = kernelWork[kernelPixel + 2] - kernelChosen[2];
                    kernel.forEach(function (entry) {
                        var offsetX = kernelReverse ? -entry[0] : entry[0];
                        this.diffusePaletteError(
                            kernelWork, data, w, h, column + offsetX, row + entry[1],
                            kernelEr, kernelEg, kernelEb, entry[2]
                        );
                    }, this);
                }
            }
            return;
        }

        // "None" still maps bicubic colors to the active palette, without
        // introducing a pattern or distributing quantization error.
        for (var py = 0; py < h; py++) {
            for (var px = 0; px < w; px++) {
                var pi = (py * w + px) * 4;
                if (data[pi + 3] === 0) continue;
                var mapped = this.nearestPaletteColor(data[pi], data[pi + 1], data[pi + 2], palette);
                data[pi] = mapped[0]; data[pi + 1] = mapped[1]; data[pi + 2] = mapped[2];
            }
        }
    };

    PixelArtStudio.prototype.diffusePaletteError = function (work, data, w, h, x, y, er, eg, eb, factor) {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        var alphaIndex = (y * w + x) * 4;
        if (data[alphaIndex + 3] === 0) return;
        var index = (y * w + x) * 3;
        work[index] += er * factor;
        work[index + 1] += eg * factor;
        work[index + 2] += eb * factor;
    };

    PixelArtStudio.prototype.nearestPaletteColor = function (r, g, b, palette) {
        var best = palette[0];
        var bestDistance = Infinity;
        for (var i = 0; i < palette.length; i++) {
            var color = palette[i];
            var dr = r - color[0], dg = g - color[1], db = b - color[2];
            var distance = dr * dr + dg * dg + db * db;
            if (distance < bestDistance) {
                bestDistance = distance;
                best = color;
            }
        }
        return best;
    };

    // Resize without scaling (add/remove transparent space with anchor)
    PixelArtStudio.prototype.performResize = function () {
        var newW = parseInt(U.$('#resize-width').value, 10);
        var newH = parseInt(U.$('#resize-height').value, 10);
        if (!newW || !newH || newW < 1 || newH < 1) { this.showToast('Invalid size', 'error'); return; }
        if (newW > 1024 || newH > 1024) { this.showToast('Max size is 1024×1024', 'error'); return; }
        var anchor = (U.$('#resize-anchor') || {}).value || 'top-left';
        this.saveState();
        var oldW = this.width, oldH = this.height;
        // Compute offset based on anchor
        var offX = 0, offY = 0;
        if (anchor.indexOf('center') >= 0) offX = Math.floor((newW - oldW) / 2);
        else if (anchor.indexOf('right') >= 0) offX = newW - oldW;
        if (anchor.indexOf('middle') >= 0) offY = Math.floor((newH - oldH) / 2);
        else if (anchor.indexOf('bottom') >= 0) offY = newH - oldH;
        var self = this;
        this.frames.forEach(function (frame) {
            frame.canvases = frame.canvases.map(function (srcCanvas) {
                if (!srcCanvas) return null;
                var c = document.createElement('canvas');
                c.width = newW; c.height = newH;
                var ctx = c.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(srcCanvas, offX, offY);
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
        this.saveState();
        this.closeModal('resize-modal');
        this.showToast('Canvas resized to ' + newW + '×' + newH, 'success');
    };

    // Crop every frame and layer to the rectangle drawn with the Crop tool.
    // Keeping the same source rectangle across the project prevents animation
    // frames from drifting relative to one another.
    PixelArtStudio.prototype.cropCanvasToRect = function (rect) {
        if (!rect) return;
        var x = U.clamp(Math.floor(rect.x), 0, this.width - 1);
        var y = U.clamp(Math.floor(rect.y), 0, this.height - 1);
        var right = U.clamp(Math.floor(rect.x + rect.w), x + 1, this.width);
        var bottom = U.clamp(Math.floor(rect.y + rect.h), y + 1, this.height);
        var newW = right - x;
        var newH = bottom - y;

        if (x === 0 && y === 0 && newW === this.width && newH === this.height) {
            this.showToast('Crop already matches the full canvas', 'info');
            return;
        }

        var oldW = this.width;
        var oldH = this.height;
        this.saveState({ allFrames: true });
        this.frames.forEach(function (frame) {
            frame.canvases = frame.canvases.map(function (srcCanvas) {
                if (!srcCanvas) return null;
                var srcCtx = srcCanvas.getContext('2d');
                var c = document.createElement('canvas');
                c.width = newW;
                c.height = newH;
                var ctx = c.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                ctx.putImageData(srcCtx.getImageData(x, y, newW, newH), 0, 0);
                return c;
            });
        });

        this.width = newW;
        this.height = newH;
        this.deselect();
        this.selectionBuffer = null;
        this.selectionBufferPos = null;
        this.moveDragState = null;
        this.resizeCanvas(newW, newH);
        this.updateCanvasSize();
        this.compositeAllLayers();
        this.updateLayersList();
        this.updateFrameTimeline();
        this.saveState({ allFrames: true });
        this.showToast('Cropped canvas from ' + oldW + '×' + oldH + ' to ' + newW + '×' + newH, 'success');
    };

    // Trim transparent edge pixels while keeping every frame and layer aligned.
    PixelArtStudio.prototype.autoCropCanvas = function () {
        var minX = this.width, minY = this.height;
        var maxX = -1, maxY = -1;
        var self = this;

        this.frames.forEach(function (frame) {
            frame.canvases.forEach(function (canvas) {
                if (!canvas) return;
                var data = canvas.getContext('2d').getImageData(0, 0, self.width, self.height).data;
                for (var y = 0; y < self.height; y++) {
                    for (var x = 0; x < self.width; x++) {
                        if (data[(y * self.width + x) * 4 + 3] === 0) continue;
                        if (x < minX) minX = x;
                        if (y < minY) minY = y;
                        if (x > maxX) maxX = x;
                        if (y > maxY) maxY = y;
                    }
                }
            });
        });

        if (maxX < 0) {
            this.showToast('Nothing to crop', 'info');
            return;
        }

        var newW = maxX - minX + 1;
        var newH = maxY - minY + 1;
        if (newW === this.width && newH === this.height) {
            this.showToast('Canvas is already cropped', 'info');
            return;
        }

        this.saveState({ allFrames: true });
        this.frames.forEach(function (frame) {
            frame.canvases = frame.canvases.map(function (srcCanvas) {
                if (!srcCanvas) return null;
                var srcCtx = srcCanvas.getContext('2d');
                var c = document.createElement('canvas');
                c.width = newW;
                c.height = newH;
                var ctx = c.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                ctx.putImageData(srcCtx.getImageData(minX, minY, newW, newH), 0, 0);
                return c;
            });
        });

        this.width = newW;
        this.height = newH;
        this.deselect();
        this.selectionBuffer = null;
        this.selectionBufferPos = null;
        this.moveDragState = null;
        this.resizeCanvas(newW, newH);
        this.updateCanvasSize();
        this.compositeAllLayers();
        this.updateLayersList();
        this.updateFrameTimeline();
        this.saveState({ allFrames: true });
        this.showToast('Auto-cropped canvas to ' + newW + '×' + newH, 'success');
    };
