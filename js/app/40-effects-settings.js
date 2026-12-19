/* Pixely Studio: effects settings. Part 40 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.repeatOperation = function () {
        var operation = this.lastEffectOperation;
        if (!operation) {
            this.showToast('No completed effect to repeat', 'info');
            return;
        }
        if (operation.name === 'invert' && operation.settings &&
            Array.isArray(operation.settings.paletteColors)) {
            return this.applyPaletteInvert(
                operation.settings.scope,
                operation.settings.paletteColors,
                true
            );
        }
        if (operation.name === 'rgb-invert' && operation.settings) {
            return this.applyRgbInvert(operation.settings.scope, true);
        }
        if (operation.name === 'offset') {
            var settings = operation.settings || {};
            return this.applyOffsetValues(settings.offsetX, settings.offsetY, true, false);
        }
        if (operation.name === 'remove-parts') {
            return this.removePartsWithSettings(operation.settings || {}, true, false);
        }
        if (operation.name === 'adjustments') {
            var adjustmentSettings = operation.settings || {};
            var adjustmentCtx = this.getLayerCtx();
            if (!adjustmentCtx || !this.applyAdjustmentsToContext(adjustmentCtx, adjustmentSettings)) return;
            this.compositeAllLayers();
            this.saveState();
            this.recordLastEffect('adjustments', adjustmentSettings);
            this.showToast('Repeated adjustments applied', 'success');
            return;
        }
        if (operation.name === 'transform') {
            var transformSettings = operation.settings || {};
            return this.applyTransform(transformSettings.transform);
        }
        return this.applyImmediateEffect(operation.name, true);
    };

    PixelArtStudio.prototype.applyOffset = function () {
        this.openModal('offset-modal');
    };

    PixelArtStudio.prototype.performOffset = function () {
        var xInput = U.$('#offset-modal-x');
        var yInput = U.$('#offset-modal-y');
        var offsetX = xInput ? Math.trunc(Number(xInput.value) || 0) : 0;
        var offsetY = yInput ? Math.trunc(Number(yInput.value) || 0) : 0;
        return this.applyOffsetValues(offsetX, offsetY, false, true);
    };

    PixelArtStudio.prototype.applyOffsetValues = function (offsetX, offsetY, isRepeat, closeModal) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;
        if (offsetX === 0 && offsetY === 0) {
            if (closeModal) this.closeModal('offset-modal');
            this.showToast('No offset to apply', 'info');
            return;
        }

        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        this.fxOffset(imageData.data, this.width, this.height, offsetX, offsetY);
        ctx.putImageData(imageData, 0, 0);
        this.compositeAllLayers();
        this.saveState();
        this.recordLastEffect('offset', { offsetX: offsetX, offsetY: offsetY });
        if (closeModal) this.closeModal('offset-modal');
        this.showToast((isRepeat ? 'Repeated offset' : 'Offset') + ' applied', 'success');
    };

    PixelArtStudio.prototype.openRemovePartsModal = function () {
        var unit = U.$('#remove-parts-unit');
        var amount = U.$('#remove-parts-amount');
        if (!unit || !amount) return;
        unit.value = 'columns';
        amount.value = '1';
        this.updateRemovePartsLocationOptions();
        this.openModal('remove-parts-modal');
    };

    PixelArtStudio.prototype.updateRemovePartsLocationOptions = function () {
        var unit = U.$('#remove-parts-unit');
        var location = U.$('#remove-parts-location');
        var amount = U.$('#remove-parts-amount');
        if (!unit || !location) return;

        var unitValue = unit.value;
        var disabled = unitValue === 'columns'
            ? { top: true, bottom: true }
            : unitValue === 'rows'
                ? { left: true, right: true }
                : {};
        var fallback = unitValue === 'columns' ? 'left' : unitValue === 'rows' ? 'top' : 'middle';
        U.$$('option', location).forEach(function (option) {
            option.disabled = !!disabled[option.value];
        });
        if (disabled[location.value]) location.value = fallback;

        if (amount) {
            var max = unitValue === 'columns'
                ? this.width
                : unitValue === 'rows' ? this.height : this.width * this.height;
            amount.max = String(Math.max(1, max));
        }
    };

    PixelArtStudio.prototype.performRemoveParts = function () {
        var amountInput = U.$('#remove-parts-amount');
        var unitInput = U.$('#remove-parts-unit');
        var locationInput = U.$('#remove-parts-location');
        if (!amountInput || !unitInput || !locationInput) return;

        var requested = Number(amountInput.value);
        if (!isFinite(requested) || Math.floor(requested) !== requested || requested < 1) {
            this.showToast('Enter a whole number of items to remove', 'warning');
            amountInput.focus();
            return;
        }
        return this.removePartsWithSettings({
            amount: requested,
            unit: unitInput.value,
            location: locationInput.value
        }, false, true);
    };

    PixelArtStudio.prototype.removePartsWithSettings = function (settings, isRepeat, closeModal) {
        var ctx = this.getLayerCtx();
        if (!ctx) return;

        var result = this.applyRemovePartsToContext(ctx, settings);
        if (!result) {
            this.showToast('The repeated effect has an invalid amount', 'warning');
            return;
        }
        this.compositeAllLayers();
        this.updateMemoryUsage();
        this.updateFrameTimeline();
        this.updateLayersList();
        this.saveState();
        this.recordLastEffect('remove-parts', {
            amount: result.requested,
            unit: result.unit,
            location: result.location
        });
        if (closeModal) this.closeModal('remove-parts-modal');

        var label = result.amount === 1 ? result.unit.slice(0, -1) : result.unit;
        this.showToast((isRepeat ? 'Repeated: ' : '') + 'Removed ' + result.amount + ' ' + label +
            ' from ' + this.getRemovalLocationLabel(result.location), 'success');
    };

    PixelArtStudio.prototype.applyRemovePartsToContext = function (ctx, settings) {
        if (!ctx || !settings) return null;
        var requested = Number(settings.amount);
        var unit = settings.unit;
        var location = settings.location;
        if (unit !== 'columns' && unit !== 'rows' && unit !== 'pixels') return null;
        var max = unit === 'columns' ? this.width : unit === 'rows' ? this.height : this.width * this.height;
        if (!isFinite(requested) || Math.floor(requested) !== requested || requested < 1 || !max) return null;
        var amount = Math.min(requested, max);
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var targets;
        if (unit === 'columns') {
            targets = this.getRemovalOrder(this.width, location);
            targets.slice(0, amount).forEach(function (x) {
                for (var y = 0; y < this.height; y++) {
                    this.clearImagePixel(data, (y * this.width + x) * 4);
                }
            }, this);
        } else if (unit === 'rows') {
            targets = this.getRemovalOrder(this.height, location);
            targets.slice(0, amount).forEach(function (y) {
                for (var x = 0; x < this.width; x++) {
                    this.clearImagePixel(data, (y * this.width + x) * 4);
                }
            }, this);
        } else {
            targets = this.getPixelRemovalOrder(location);
            targets.slice(0, amount).forEach(function (point) {
                this.clearImagePixel(data, (point.y * this.width + point.x) * 4);
            }, this);
        }
        ctx.putImageData(imageData, 0, 0);
        return {
            requested: requested,
            amount: amount,
            unit: unit,
            location: location
        };
    };

    PixelArtStudio.prototype.clearImagePixel = function (data, index) {
        data[index] = 0;
        data[index + 1] = 0;
        data[index + 2] = 0;
        data[index + 3] = 0;
    };

    PixelArtStudio.prototype.getRemovalOrder = function (size, location) {
        var order = [];
        for (var i = 0; i < size; i++) order.push(i);
        if (location === 'random') {
            this.shuffleArray(order);
        } else if (location === 'right' || location === 'bottom') {
            order.reverse();
        } else if (location === 'middle') {
            var center = (size - 1) / 2;
            order.sort(function (a, b) {
                return Math.abs(a - center) - Math.abs(b - center) || a - b;
            });
        }
        return order;
    };

    PixelArtStudio.prototype.getPixelRemovalOrder = function (location) {
        var points = [];
        for (var y = 0; y < this.height; y++) {
            for (var x = 0; x < this.width; x++) points.push({ x: x, y: y });
        }
        var centerX = (this.width - 1) / 2;
        var centerY = (this.height - 1) / 2;
        if (location === 'random') {
            this.shuffleArray(points);
        } else {
            points.sort(function (a, b) {
                if (location === 'left' || location === 'right') {
                    return (location === 'left' ? a.x - b.x : b.x - a.x) || a.y - b.y;
                }
                if (location === 'top' || location === 'bottom') {
                    return (location === 'top' ? a.y - b.y : b.y - a.y) || a.x - b.x;
                }
                return (Math.pow(a.x - centerX, 2) + Math.pow(a.y - centerY, 2)) -
                    (Math.pow(b.x - centerX, 2) + Math.pow(b.y - centerY, 2));
            });
        }
        return points;
    };

    PixelArtStudio.prototype.shuffleArray = function (items) {
        for (var i = items.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var temp = items[i];
            items[i] = items[j];
            items[j] = temp;
        }
        return items;
    };

    PixelArtStudio.prototype.getRemovalLocationLabel = function (location) {
        return {
            left: 'the left',
            top: 'the top',
            right: 'the right',
            bottom: 'the bottom',
            middle: 'the middle',
            random: 'a random point'
        }[location] || 'the selected location';
    };

    // Move every pixel by the requested amount, wrapping at each canvas edge.
    // Positive X moves right and positive Y moves down; negative values move
    // left and up. Large offsets are normalized before remapping.
    PixelArtStudio.prototype.fxOffset = function (data, w, h, offsetX, offsetY) {
        var original = new Uint8ClampedArray(data);
        var normalizedX = ((offsetX % w) + w) % w;
        var normalizedY = ((offsetY % h) + h) % h;
        for (var y = 0; y < h; y++) {
            for (var x = 0; x < w; x++) {
                var sourceIndex = (y * w + x) * 4;
                var targetX = (x + normalizedX) % w;
                var targetY = (y + normalizedY) % h;
                var targetIndex = (targetY * w + targetX) * 4;
                data[targetIndex] = original[sourceIndex];
                data[targetIndex + 1] = original[sourceIndex + 1];
                data[targetIndex + 2] = original[sourceIndex + 2];
                data[targetIndex + 3] = original[sourceIndex + 3];
            }
        }
    };

    PixelArtStudio.prototype.fxNoise = function (data) {
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;
            var n = (Math.random() - 0.5) * 50;
            data[i] = U.clamp(data[i] + n, 0, 255);
            data[i + 1] = U.clamp(data[i + 1] + n, 0, 255);
            data[i + 2] = U.clamp(data[i + 2] + n, 0, 255);
        }
    };

    PixelArtStudio.prototype.fxDither = function (data, w, h) {
        for (var y = 0; y < h; y++) {
            for (var x = 0; x < w; x++) {
                var i = (y * w + x) * 4;
                if (data[i + 3] === 0) continue;
                for (var c = 0; c < 3; c++) {
                    var old = data[i + c];
                    var neu = old < 128 ? 0 : 255;
                    data[i + c] = neu;
                    var err = old - neu;
                    if (x + 1 < w) data[i + 4 + c] += err * 7 / 16;
                    if (y + 1 < h) {
                        if (x > 0) data[i + w * 4 - 4 + c] += err * 3 / 16;
                        data[i + w * 4 + c] += err * 5 / 16;
                        if (x + 1 < w) data[i + w * 4 + 4 + c] += err * 1 / 16;
                    }
                }
            }
        }
    };

    PixelArtStudio.prototype.fxOutline = function (data, w, h) {
        var original = new Uint8ClampedArray(data);
        for (var y = 1; y < h - 1; y++) {
            for (var x = 1; x < w - 1; x++) {
                var i = (y * w + x) * 4;
                if (original[i + 3] === 0) continue;
                var hasTransparentNeighbor = false;
                for (var dy = -1; dy <= 1 && !hasTransparentNeighbor; dy++) {
                    for (var dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        var ni = ((y + dy) * w + (x + dx)) * 4;
                        if (original[ni + 3] === 0) { hasTransparentNeighbor = true; break; }
                    }
                }
                if (hasTransparentNeighbor) {
                    data[i] = 0; data[i + 1] = 0; data[i + 2] = 0; data[i + 3] = 255;
                }
            }
        }
    };

    PixelArtStudio.prototype.fxShadow = function (ctx) {
        var src = ctx.canvas;
        var tmp = document.createElement('canvas');
        tmp.width = this.width; tmp.height = this.height;
        var tctx = tmp.getContext('2d');
        tctx.imageSmoothingEnabled = false;
        tctx.drawImage(src, 0, 0);
        var id = tctx.getImageData(0, 0, this.width, this.height);
        for (var i = 0; i < id.data.length; i += 4) {
            if (id.data[i + 3] > 0) {
                id.data[i] = 0; id.data[i + 1] = 0; id.data[i + 2] = 0;
                id.data[i + 3] = Math.round(id.data[i + 3] * 0.5);
            }
        }
        tctx.putImageData(id, 0, 0);
        ctx.save();
        ctx.drawImage(tmp, SHADOW_OFFSET, SHADOW_OFFSET);
        ctx.drawImage(src, 0, 0);
        ctx.restore();
    };
