/* Pixely Studio: special tools. Part 17 of 58; load order matters. */
'use strict';

    // ----- Color picker delete: remove every matching pixel on the active layer -----
    PixelArtStudio.prototype.deletePickedColor = function (x, y) {
        if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
        if (this.selection && !this._inSelection(x, y)) {
            this.showToast('Pick a pixel inside the selection', 'info');
            return;
        }

        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var pickedPixel = this.sampleCanvasPixel(ctx, x, y);
        if (!pickedPixel) return;
        var targetR = pickedPixel.r;
        var targetG = pickedPixel.g;
        var targetB = pickedPixel.b;
        var targetA = pickedPixel.a;

        // Transparent pixels do not represent a color and clearing them would
        // only create a confusing no-op history entry.
        if (targetA === 0) {
            this.showToast('No visible color picked', 'info');
            return;
        }

        var removed = 0;
        for (var py = 0; py < this.height; py++) {
            for (var px = 0; px < this.width; px++) {
                if (this.selection && !this._inSelection(px, py)) continue;
                var index = (py * this.width + px) * 4;
                // Match RGB so the tool removes the picked color even when
                // that color is used with different opacity values.
                if (data[index] !== targetR || data[index + 1] !== targetG ||
                    data[index + 2] !== targetB || data[index + 3] === 0) continue;
                data[index] = 0;
                data[index + 1] = 0;
                data[index + 2] = 0;
                data[index + 3] = 0;
                removed++;
            }
        }

        if (!removed) {
            this.showToast('No matching pixels found', 'info');
            return;
        }

        ctx.putImageData(imageData, 0, 0);
        this.compositeAllLayers();
        this.updateMemoryUsage();
        this.saveState();
        this.updateFrameTimeline();
        this.updateLayersList();

        var hex = U.rgbToHex(targetR, targetG, targetB);
        this.showToast('Deleted ' + removed + ' pixel' + (removed === 1 ? '' : 's') + ' of ' + hex, 'success');
    };

    // ----- Marquee color delete: gather colors from a rectangle, then delete
    // every visible pixel with any of those RGB values on the active layer. -----
    PixelArtStudio.prototype.deleteMarqueeColors = function () {
        var selection = this.selection;
        var ctx = this.getLayerCtx();
        if (!selection || !ctx) return;

        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var colors = Object.create(null);
        var colorCount = 0;
        var sx = selection.x, sy = selection.y;
        var ex = sx + selection.w, ey = sy + selection.h;

        for (var py = sy; py < ey; py++) {
            for (var px = sx; px < ex; px++) {
                var selectedIndex = (py * this.width + px) * 4;
                if (data[selectedIndex + 3] === 0) continue;
                var selectedKey = data[selectedIndex] + ',' + data[selectedIndex + 1] + ',' + data[selectedIndex + 2];
                if (!colors[selectedKey]) {
                    colors[selectedKey] = true;
                    colorCount++;
                }
            }
        }

        if (!colorCount) {
            this.showToast('No visible colors in the marquee', 'info');
            return;
        }

        var removed = 0;
        for (var y = 0; y < this.height; y++) {
            for (var x = 0; x < this.width; x++) {
                var index = (y * this.width + x) * 4;
                if (data[index + 3] === 0) continue;
                var key = data[index] + ',' + data[index + 1] + ',' + data[index + 2];
                if (!colors[key]) continue;
                data[index] = 0;
                data[index + 1] = 0;
                data[index + 2] = 0;
                data[index + 3] = 0;
                removed++;
            }
        }

        if (!removed) {
            this.showToast('No matching pixels found', 'info');
            return;
        }

        ctx.putImageData(imageData, 0, 0);
        this.compositeAllLayers();
        this.updateMemoryUsage();
        this.saveState();
        this.updateFrameTimeline();
        this.updateLayersList();
        this.showToast('Deleted ' + removed + ' pixel' + (removed === 1 ? '' : 's') +
            ' across ' + colorCount + ' color' + (colorCount === 1 ? '' : 's'), 'success');
        this.drawSelectionOverlay();
    };

    // ----- Marquee delete: clear every pixel inside the rectangle on the
    // active layer, regardless of color. -----
    PixelArtStudio.prototype.deleteMarqueeSelection = function () {
        var selection = this.selection;
        var ctx = this.getLayerCtx();
        if (!selection || !ctx) return;

        var imageData = ctx.getImageData(selection.x, selection.y, selection.w, selection.h);
        var data = imageData.data;
        var removed = 0;
        for (var i = 3; i < data.length; i += 4) {
            if (data[i] !== 0) removed++;
        }
        if (!removed) {
            this.showToast('No pixels in the marquee', 'info');
            return;
        }

        ctx.clearRect(selection.x, selection.y, selection.w, selection.h);
        this.compositeAllLayers();
        this.updateMemoryUsage();
        this.saveState();
        this.updateFrameTimeline();
        this.updateLayersList();
        this.showToast('Deleted ' + removed + ' pixel' + (removed === 1 ? '' : 's'), 'success');
        this.drawSelectionOverlay();
    };

    // ----- Spray -----
    PixelArtStudio.prototype.spray = function (x, y, color) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        ctx.save();
        ctx.globalAlpha = this.brushOpacity / 100;
        this._styleFill(ctx, color);
        var density = SPRAY_BASE_DENSITY + this.brushSize * 4;
        var radius = this.brushSize * SPRAY_RADIUS_MULT;
        for (var i = 0; i < density; i++) {
            var angle = Math.random() * Math.PI * 2;
            var dist = Math.random() * radius;
            var px = Math.floor(x + Math.cos(angle) * dist);
            var py = Math.floor(y + Math.sin(angle) * dist);
            if (px >= 0 && px < this.width && py >= 0 && py < this.height) {
                ctx.fillRect(px, py, 1, 1);
            }
        }
        ctx.restore();
    };

    // ----- Blur / Sharpen (unchanged, already correct) -----
    PixelArtStudio.prototype.blurAt = function (x, y) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var r = this.brushSize + 1;
        var x0 = Math.max(0, x - r), x1 = Math.min(this.width - 1, x + r);
        var y0 = Math.max(0, y - r), y1 = Math.min(this.height - 1, y + r);
        var w = x1 - x0 + 1, h = y1 - y0 + 1;
        if (w <= 0 || h <= 0) return;
        var imageData = ctx.getImageData(x0, y0, w, h);
        var data = imageData.data;
        var out = new Uint8ClampedArray(data.length);
        for (var yy = 0; yy < h; yy++) {
            for (var xx = 0; xx < w; xx++) {
                var idx = (yy * w + xx) * 4;
                var sumR = 0, sumG = 0, sumB = 0, sumA = 0, count = 0;
                for (var dy = -1; dy <= 1; dy++) {
                    for (var dx = -1; dx <= 1; dx++) {
                        var nx = xx + dx, ny = yy + dy;
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        var ni = (ny * w + nx) * 4;
                        sumR += data[ni]; sumG += data[ni + 1]; sumB += data[ni + 2]; sumA += data[ni + 3];
                        count++;
                    }
                }
                out[idx] = sumR / count;
                out[idx + 1] = sumG / count;
                out[idx + 2] = sumB / count;
                out[idx + 3] = sumA / count;
            }
        }
        var opacity = this.brushOpacity / 100;
        for (var i = 0; i < data.length; i += 4) {
            data[i] = data[i] * (1 - opacity) + out[i] * opacity;
            data[i + 1] = data[i + 1] * (1 - opacity) + out[i + 1] * opacity;
            data[i + 2] = data[i + 2] * (1 - opacity) + out[i + 2] * opacity;
            data[i + 3] = data[i + 3] * (1 - opacity) + out[i + 3] * opacity;
        }
        ctx.putImageData(imageData, x0, y0);
    };

    PixelArtStudio.prototype.sharpenAt = function (x, y) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var r = this.brushSize + 1;
        var x0 = Math.max(0, x - r), x1 = Math.min(this.width - 1, x + r);
        var y0 = Math.max(0, y - r), y1 = Math.min(this.height - 1, y + r);
        var w = x1 - x0 + 1, h = y1 - y0 + 1;
        if (w <= 0 || h <= 0) return;
        var imageData = ctx.getImageData(x0, y0, w, h);
        var data = imageData.data;
        var original = new Uint8ClampedArray(data);
        var opacity = this.brushOpacity / 100;
        for (var yy = 1; yy < h - 1; yy++) {
            for (var xx = 1; xx < w - 1; xx++) {
                var idx = (yy * w + xx) * 4;
                for (var c = 0; c < 4; c++) {
                    var i = idx + c;
                    var center = original[i] * 5;
                    var sum = original[i - w * 4 + c] + original[i + w * 4 + c] +
                              original[i - 4 + c] + original[i + 4 + c];
                    var v = center - sum;
                    data[i] = data[i] * (1 - opacity) + U.clamp(v, 0, 255) * opacity;
                }
            }
        }
        ctx.putImageData(imageData, x0, y0);
    };

    // ----- Gradient -----
    PixelArtStudio.prototype.drawGradientPixel = function (x, y) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var color = this.computeGradientColor(x, y);
        ctx.fillStyle = color;
        ctx.globalAlpha = this.brushOpacity / 100;
        ctx.fillRect(x, y, 1, 1);
        ctx.globalAlpha = 1;
    };

    PixelArtStudio.prototype.computeGradientColor = function (x, y) {
        if (this.gradientType === 'linear') {
            var t = x / Math.max(1, this.width - 1);
            return this.interpolateGradientColor(t);
        } else if (this.gradientType === 'radial') {
            var cx = this.width / 2, cy = this.height / 2;
            var maxR = Math.sqrt(cx * cx + cy * cy);
            var d = U.distance(x, y, cx, cy);
            return this.interpolateGradientColor(d / maxR);
        } else {
            var angle = Math.atan2(y - this.height / 2, x - this.width / 2);
            var t2 = (angle + Math.PI) / (2 * Math.PI);
            return this.interpolateGradientColor(t2);
        }
    };

    PixelArtStudio.prototype.interpolateGradientColor = function (t) {
        t = U.clamp(t, 0, 1);
        var stops = this.gradientStops.slice().sort(function (a, b) { return a.position - b.position; });
        if (t <= stops[0].position) return stops[0].color;
        if (t >= stops[stops.length - 1].position) return stops[stops.length - 1].color;
        for (var i = 0; i < stops.length - 1; i++) {
            if (t >= stops[i].position && t <= stops[i + 1].position) {
                var ratio = (t - stops[i].position) / (stops[i + 1].position - stops[i].position);
                return U.interpolateColors(stops[i].color, stops[i + 1].color, ratio, this.gradientInterpolationSpace);
            }
        }
        return stops[stops.length - 1].color;
    };

    // Perf: build single ImageData, putImageData once
    PixelArtStudio.prototype.applyGradientToCanvas = function () {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var imageData = ctx.createImageData(this.width, this.height);
        var data = imageData.data;
        var self = this;
        this.runPixelRows('Applying gradient', this.height, function (start, end) {
            for (var y = start; y < end; y++) {
                for (var x = 0; x < self.width; x++) {
                    var c = U.hexToRgb(self.computeGradientColor(x, y));
                    var i = (y * self.width + x) * 4;
                    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
                }
            }
        }, function () {
            ctx.putImageData(imageData, 0, 0);
            self.finishPixelEdit('Gradient applied');
        });
    };

    // ----- Pattern -----
    PixelArtStudio.prototype.drawPatternPixel = function (x, y) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var c = this.getPatternColor(x, y);
        if (c) {
            ctx.fillStyle = c;
            ctx.globalAlpha = this.brushOpacity / 100;
            ctx.fillRect(x, y, 1, 1);
            ctx.globalAlpha = 1;
        }
    };

    PixelArtStudio.prototype.getPatternColor = function (x, y) {
        switch (this.currentPattern) {
            case 'dots': return (x % 4 === 0 && y % 4 === 0) ? this.primaryColor : null;
            case 'lines': return (y % 2 === 0) ? this.primaryColor : null;
            case 'diagonal': return ((x + y) % 4 === 0) ? this.primaryColor : null;
            case 'crosshatch': return (x % 4 === 0 || y % 4 === 0) ? this.primaryColor : null;
            case 'checkers': return (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 ? this.primaryColor : this.secondaryColor;
            case 'waves': return (Math.floor(Math.sin(x * 0.5) * 2) + y) % 4 === 0 ? this.primaryColor : null;
            default: return this.primaryColor;
        }
    };

    PixelArtStudio.prototype.applyPatternToCanvas = function () {
        if (!this.currentPattern) { this.showToast('Select a pattern first', 'warning'); return; }
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        var imageData = ctx.createImageData(this.width, this.height);
        var data = imageData.data;
        var self = this;
        this.runPixelRows('Applying pattern', this.height, function (start, end) {
            for (var y = start; y < end; y++) {
                for (var x = 0; x < self.width; x++) {
                    var hex = self.getPatternColor(x, y);
                    if (hex) {
                        var c = U.hexToRgb(hex);
                        var i = (y * self.width + x) * 4;
                        data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
                    }
                }
            }
        }, function () {
            ctx.putImageData(imageData, 0, 0);
            self.finishPixelEdit('Pattern applied');
        });
    };

    // ----- Stamp / Smudge / Clone (shared source-tool pattern) -----
    PixelArtStudio.prototype._applySourceTool = function (x, y, source, drawFn) {
        if (!source) {
            this.showToast('Alt-click to set source', 'info');
            return;
        }
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        drawFn.call(this, ctx, x, y, source);
    };

    PixelArtStudio.prototype.stampAt = function (x, y) {
        if (!this.currentCustomBrush) { this.showToast('No custom brush loaded', 'warning'); return; }
        this._applySourceTool(x, y, this.stampSource, function (ctx, x, y, src) {
            // Stamp just paints the custom brush (source point is informational)
            this.drawCustomBrush(ctx, x, y, this.primaryColor);
        });
    };
