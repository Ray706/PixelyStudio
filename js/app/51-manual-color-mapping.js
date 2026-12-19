/* Pixely Studio: manual color mapping. Part 51 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.updateManualImageMappingControls = function (pending, prefix) {
        var group = U.$('#' + prefix + '-map-group');
        var posterizeGroup = U.$('#' + prefix + '-posterize-group');
        var status = U.$('#' + prefix + '-map-status');
        var list = U.$('#' + prefix + '-color-map-list');
        if (!pending) {
            if (group) group.style.display = 'none';
            if (list) U.clearChildren(list);
            return;
        }
        if (group) group.style.display = '';
        var overLimit = pending.colorCount > 256;
        if (posterizeGroup) posterizeGroup.style.display = overLimit ? '' : 'none';
        if (overLimit) {
            var action = (U.$('#' + prefix + '-over-limit-action') || {}).value || 'posterize';
            if (action === 'cancel') {
                if (status) status.textContent = 'Mapping is unavailable until this image is cancelled.';
                if (list) U.clearChildren(list);
                return;
            }
            var countInput = U.$('#' + prefix + '-posterize-colors');
            var count = parseInt(countInput && countInput.value, 10);
            count = Math.max(2, Math.min(256, isFinite(count) ? count : 32));
            if (countInput) countInput.value = count;
            var posterized = pending.sourceCanvases
                ? null
                : this.posterizeCanvasToColorCount(pending.sourceCanvas, count);
            var posterizedInfo = pending.sourceCanvases
                ? { colors: this.getPaletteApplyPosterizedColors(pending.sourceCanvases, count) }
                : this.getCanvasColorInfo(posterized);
            pending.manualSourceCanvas = posterized;
            pending.manualSourceColors = posterizedInfo.colors;
            if (status) {
                status.textContent = 'Posterized to ' + posterizedInfo.colors.length +
                    ' colors. Choose where each image color maps in the current palette.';
            }
            this.renderManualColorMappings(posterizedInfo.colors, pending, prefix);
            return;
        }
        pending.manualSourceCanvas = pending.sourceCanvas;
        pending.manualSourceColors = pending.sourceColors;
        if (status) {
            status.textContent = pending.colorCount + ' image color' +
                (pending.colorCount === 1 ? '' : 's') +
                ' found. Choose where each maps in the current palette.';
        }
        this.renderManualColorMappings(pending.sourceColors, pending, prefix);
    };

    PixelArtStudio.prototype.updateManualImportControls = function () {
        var mode = (U.$('#import-palette-mode') || {}).value;
        if (mode !== 'map') {
            var group = U.$('#import-map-group');
            var list = U.$('#import-color-map-list');
            if (group) group.style.display = 'none';
            if (list) U.clearChildren(list);
            return;
        }
        this.updateManualImageMappingControls(this.pendingImageImport, 'import');
    };

    PixelArtStudio.prototype.updateManualOpenControls = function () {
        var mode = (U.$('#open-palette-mode') || {}).value;
        if (mode !== 'map') {
            var group = U.$('#open-map-group');
            var list = U.$('#open-color-map-list');
            if (group) group.style.display = 'none';
            if (list) U.clearChildren(list);
            return;
        }
        this.updateManualImageMappingControls(this.pendingImageOpen, 'open');
    };

    PixelArtStudio.prototype.posterizeCanvasToColorCount = function (sourceCanvas, maxColors) {
        if (!sourceCanvas) return sourceCanvas;
        maxColors = Math.max(2, Math.min(256, Math.round(Number(maxColors) || 32)));
        var sourceCtx = sourceCanvas.getContext('2d');
        var sourceData = sourceCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
        var data = sourceData.data;
        var sample = [];
        var totalPixels = sourceCanvas.width * sourceCanvas.height;
        var stride = Math.max(1, Math.ceil(Math.sqrt(totalPixels / 50000)));
        for (var y = 0; y < sourceCanvas.height; y += stride) {
            for (var x = 0; x < sourceCanvas.width; x += stride) {
                var sampleIndex = (y * sourceCanvas.width + x) * 4;
                if (data[sampleIndex + 3] > 0) {
                    sample.push([data[sampleIndex], data[sampleIndex + 1], data[sampleIndex + 2]]);
                }
            }
        }
        if (!sample.length) return sourceCanvas;

        var buckets = [sample];
        while (buckets.length < maxColors) {
            var splitIndex = -1;
            var splitRange = -1;
            var splitChannel = 0;
            buckets.forEach(function (bucket, index) {
                if (bucket.length < 2) return;
                var ranges = [0, 1, 2].map(function (channel) {
                    var values = bucket.map(function (point) { return point[channel]; });
                    return Math.max.apply(null, values) - Math.min.apply(null, values);
                });
                var channel = ranges.indexOf(Math.max.apply(null, ranges));
                if (ranges[channel] > splitRange) {
                    splitIndex = index;
                    splitRange = ranges[channel];
                    splitChannel = channel;
                }
            });
            if (splitIndex < 0) break;
            var bucket = buckets[splitIndex].slice().sort(function (a, b) {
                return a[splitChannel] - b[splitChannel];
            });
            var middle = Math.floor(bucket.length / 2);
            buckets.splice(splitIndex, 1, bucket.slice(0, middle), bucket.slice(middle));
        }

        var centroids = buckets.map(function (bucket) {
            var sums = [0, 0, 0];
            bucket.forEach(function (point) {
                sums[0] += point[0]; sums[1] += point[1]; sums[2] += point[2];
            });
            return [
                sums[0] / bucket.length,
                sums[1] / bucket.length,
                sums[2] / bucket.length
            ];
        });
        var cache = {};
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;
            var key = data[i] + ',' + data[i + 1] + ',' + data[i + 2];
            var mapped = cache[key];
            if (!mapped) {
                mapped = this.nearestPaletteColor(data[i], data[i + 1], data[i + 2], centroids);
                cache[key] = mapped;
            }
            data[i] = mapped[0];
            data[i + 1] = mapped[1];
            data[i + 2] = mapped[2];
        }
        var output = document.createElement('canvas');
        output.width = sourceCanvas.width;
        output.height = sourceCanvas.height;
        output.getContext('2d').putImageData(sourceData, 0, 0);
        return output;
    };

    PixelArtStudio.prototype.applyManualImportColorMap = function (canvas, mapping) {
        if (!canvas || !mapping) return canvas;
        var ctx = canvas.getContext('2d');
        var imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        var data = imageData.data;
        for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;
            var source = U.rgbToHex(data[i], data[i + 1], data[i + 2]);
            var target = mapping[source];
            if (!target) continue;
            var rgb = U.hexToRgb(target);
            data[i] = rgb[0];
            data[i + 1] = rgb[1];
            data[i + 2] = rgb[2];
        }
        ctx.putImageData(imageData, 0, 0);
        return canvas;
    };

    PixelArtStudio.prototype.prepareManualImagePaletteMapping = function (
        pending,
        sourceCanvas,
        prefix,
        actionNoun
    ) {
        if (!pending || !sourceCanvas) return sourceCanvas;
        if (pending.colorCount > 256) {
            var action = (U.$('#' + prefix + '-over-limit-action') || {}).value || 'posterize';
            if (action !== 'posterize') {
                if (prefix === 'import') this.cancelPendingImageImport();
                else this.cancelPendingImageOpen();
                this.showToast('Image ' + actionNoun + ' cancelled — manual mapping needs 256 colors or fewer', 'info');
                return null;
            }
            var posterizeCount = parseInt((U.$('#' + prefix + '-posterize-colors') || {}).value, 10);
            if (!isFinite(posterizeCount) || posterizeCount < 2 || posterizeCount > 256) {
                this.showToast('Posterize color count must be between 2 and 256', 'warning');
                return null;
            }
            sourceCanvas = this.posterizeCanvasToColorCount(sourceCanvas, posterizeCount);
        }
        this.applyManualImportColorMap(sourceCanvas, pending.manualColorMap || {});
        return sourceCanvas;
    };

    PixelArtStudio.prototype.prepareManualPaletteScopeMapping = function (pending, targets) {
        if (!pending) return true;
        if (pending.colorCount > 256) {
            var action = (U.$('#apply-over-limit-action') || {}).value || 'posterize';
            if (action !== 'posterize') {
                this.pendingPaletteApplyMapping = null;
                this.closeManualImportColorMenu();
                this.closeModal('apply-palette-modal');
                this.showToast('Palette application cancelled — manual mapping needs 256 colors or fewer', 'info');
                return false;
            }
            var posterizeCount = parseInt((U.$('#apply-posterize-colors') || {}).value, 10);
            if (!isFinite(posterizeCount) || posterizeCount < 2 || posterizeCount > 256) {
                this.showToast('Posterize color count must be between 2 and 256', 'warning');
                return false;
            }
            pending.preparedCanvases = targets.map(function (canvas) {
                return this.posterizeCanvasToColorCount(canvas, posterizeCount);
            }, this);
        }
        return true;
    };

    PixelArtStudio.prototype.cancelPendingImageImport = function () {
        var pending = this.pendingImageImport;
        this.closeManualImportColorMenu();
        this.pendingImageImport = null;
        if (pending && pending.objectUrl) URL.revokeObjectURL(pending.objectUrl);
        this.closeModal('import-options-modal');
    };

    PixelArtStudio.prototype.mapCanvasToPalette = function (canvas, palette, dither) {
        if (!canvas || !palette || !palette.length) return canvas;
        var ctx = canvas.getContext('2d');
        var imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        this.applyPaletteDither(imageData.data, canvas.width, canvas.height, palette, dither || 'none');
        ctx.putImageData(imageData, 0, 0);
        return canvas;
    };

    PixelArtStudio.prototype.confirmImageImport = function () {
        var pending = this.pendingImageImport;
        if (!pending) {
            this.closeModal('import-options-modal');
            return;
        }
        var paletteMode = (U.$('#import-palette-mode') || {}).value || 'none';
        var dither = (paletteMode === 'apply' || paletteMode === 'map')
            ? ((U.$('#import-dither') || {}).value || 'none') : 'none';
        var method = ((U.$('#import-resample-method') || {}).value || 'nearest');
        var targetW = this.width;
        var targetH = this.height;
        var sourceCanvas = pending.sourceCanvas;
        if (!sourceCanvas) {
            sourceCanvas = document.createElement('canvas');
            sourceCanvas.width = pending.width;
            sourceCanvas.height = pending.height;
            var sourceCtx = sourceCanvas.getContext('2d');
            sourceCtx.imageSmoothingEnabled = false;
            sourceCtx.drawImage(pending.image, 0, 0);
        }

        if (paletteMode === 'map' && !(sourceCanvas = this.prepareManualImagePaletteMapping(
            pending,
            sourceCanvas,
            'import',
            'import'
        ))) return;

        var importedCanvas = sourceCanvas;
        if (pending.width !== targetW || pending.height !== targetH) {
            // Keep the existing fit-to-canvas behavior for smaller images, but
            // honor the user's explicit method when an image is larger.
            importedCanvas = this.resampleCanvas(
                sourceCanvas,
                targetW,
                targetH,
                method,
                'none',
                null
            );
        }
        // Apply the selected dithering after import scaling so its pattern is
        // generated on the pixels that will actually land on the canvas.
        if (paletteMode === 'apply' || paletteMode === 'map') {
            this.mapCanvasToPalette(importedCanvas, this.getActivePaletteRgb(), dither);
        }

        var ctx = this.getLayerCtx();
        if (!ctx) {
            this.cancelPendingImageImport();
            return;
        }
        this.saveState();
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(importedCanvas, 0, 0);
        this.compositeAllLayers();
        this.updateFrameTimeline();
        this.updateLayersList();
        this.saveState();
        this.closeModal('import-options-modal');
        this.pendingImageImport = null;
        URL.revokeObjectURL(pending.objectUrl);
        var paletteLabel = paletteMode === 'apply'
            ? ' with current palette'
            : paletteMode === 'map' ? ' with manual color mapping' : '';
        var methodLabel = (pending.width > targetW || pending.height > targetH)
            ? ' (' + (method === 'bicubic' ? 'bicubic' : 'nearest neighbor') + ')'
            : '';
        var ditherLabel = (paletteMode === 'apply' || paletteMode === 'map') && dither !== 'none'
            ? ' + ' + this.getScaleDitherLabel(dither)
            : '';
        this.showToast('Image imported' + paletteLabel + methodLabel + ditherLabel, 'success');
    };

    // Kept as a compatibility wrapper for callers that used the old handler.
    PixelArtStudio.prototype.importImage = function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) this.beginImageImport(file);
        e.target.value = '';
    };

    PixelArtStudio.prototype.importProject = function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var self = this;
        U.readFileAsText(file).then(function (text) {
            try {
                var data = JSON.parse(text);
                // loadProject validates and reports its own errors; stop on refusal.
                if (self.loadProject(data) === false) return;
                self.showToast('Project imported', 'success');
            } catch (err) {
                self.showToast('Failed to parse project JSON', 'error');
            }
        }).catch(function (err) {
            console.error('Project import failed:', err);
            self.showToast('Project import failed', 'error');
        });
        e.target.value = '';
    };

    // Shared project data builder (used by export + save)
    PixelArtStudio.prototype.getExportMetadata = function () {
        return {
            title: String(this.projectTitle || 'Untitled Project'),
            author: String(this.metadata && this.metadata.author || ''),
            copyright: String(this.metadata && this.metadata.copyright || ''),
            license: String(this.metadata && this.metadata.license || '')
        };
    };
