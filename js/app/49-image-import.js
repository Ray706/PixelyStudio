/* Pixely Studio: image import. Part 49 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.beginSpriteSheetGridImport = function (file) {
        if (!file || !file.type || file.type.indexOf('image/') !== 0) {
            this.showToast('Not an image', 'error');
            return;
        }
        this.cancelSpriteSheetGridImport();
        var self = this;
        this.loadImageFile(file).then(function (loaded) {
            self.pendingSpriteSheetGridImport = loaded;
            var width = U.$('#import-spritesheet-grid-width');
            var height = U.$('#import-spritesheet-grid-height');
            if (width) width.value = self.width;
            if (height) height.value = self.height;
            self.updateSpriteSheetGridSummary();
            self.closeModal('import-modal');
            self.openModal('import-spritesheet-grid-modal');
        }).catch(function () {
            self.showToast('Failed to load spritesheet image', 'error');
        });
    };

    PixelArtStudio.prototype.updateSpriteSheetGridSummary = function () {
        var help = U.$('#spritesheet-grid-help');
        if (!help) return;
        var pending = this.pendingSpriteSheetGridImport;
        var dimensions = this.getSpriteSheetGridDimensions();
        if (!pending) {
            help.textContent = 'Each complete cell is imported left-to-right, then top-to-bottom, as a new animation frame.';
            return;
        }
        if (!dimensions) {
            help.textContent = pending.name + ' — enter a valid sprite width and height.';
            return;
        }
        var width = dimensions.width;
        var height = dimensions.height;
        var columns = Math.floor(pending.width / width);
        var rows = Math.floor(pending.height / height);
        var count = columns * rows;
        help.textContent = pending.name + ' (' + pending.width + '×' + pending.height + ') — ' +
            (count || 0) + ' complete frame' + (count === 1 ? '' : 's') +
            ' in ' + columns + '×' + rows + '.';
    };

    PixelArtStudio.prototype.getSpriteSheetGridDimensions = function () {
        var widthInput = U.$('#import-spritesheet-grid-width');
        var heightInput = U.$('#import-spritesheet-grid-height');
        var width = Number(widthInput && widthInput.value);
        var height = Number(heightInput && heightInput.value);
        if (!isFinite(width) || !isFinite(height) ||
            width < 1 || height < 1 ||
            Math.floor(width) !== width || Math.floor(height) !== height) {
            return null;
        }
        return { width: width, height: height };
    };

    PixelArtStudio.prototype.cancelSpriteSheetGridImport = function () {
        var pending = this.pendingSpriteSheetGridImport;
        this.pendingSpriteSheetGridImport = null;
        if (pending && pending.objectUrl) URL.revokeObjectURL(pending.objectUrl);
        this.closeModal('import-spritesheet-grid-modal');
    };

    PixelArtStudio.prototype.confirmSpriteSheetGridImport = function () {
        var pending = this.pendingSpriteSheetGridImport;
        var dimensions = this.getSpriteSheetGridDimensions();
        if (!pending) {
            this.closeModal('import-spritesheet-grid-modal');
            return;
        }
        if (!dimensions) {
            this.showToast('Enter a valid sprite width and height', 'warning');
            return;
        }
        var width = dimensions.width;
        var height = dimensions.height;
        var columns = Math.floor(pending.width / width);
        var rows = Math.floor(pending.height / height);
        if (!columns || !rows) {
            this.showToast('Sprite size does not fit the spritesheet', 'warning');
            return;
        }
        var source = document.createElement('canvas');
        source.width = pending.width;
        source.height = pending.height;
        var sourceCtx = source.getContext('2d');
        sourceCtx.imageSmoothingEnabled = false;
        sourceCtx.drawImage(pending.image, 0, 0);
        var targetLayer = Math.max(0, Math.min(this.currentLayer, this.layers.length - 1));
        var skipEmptyInput = U.$('#spritesheet-grid-skip-empty');
        var skipDuplicatesInput = U.$('#spritesheet-grid-skip-duplicates');
        var skipEmpty = !!(skipEmptyInput && skipEmptyInput.checked);
        var skipDuplicates = !!(skipDuplicatesInput && skipDuplicatesInput.checked);
        var frames = [];
        var seenFrameHashes = Object.create(null);
        for (var row = 0; row < rows; row++) {
            for (var column = 0; column < columns; column++) {
                var x = column * width;
                var y = row * height;
                var pixelData = null;
                if (skipEmpty || skipDuplicates) {
                    pixelData = sourceCtx.getImageData(x, y, width, height).data;
                }
                if (skipEmpty) {
                    var hasVisiblePixel = false;
                    for (var alphaIndex = 3; alphaIndex < pixelData.length; alphaIndex += 4) {
                        if (pixelData[alphaIndex] > 0) {
                            hasVisiblePixel = true;
                            break;
                        }
                    }
                    if (!hasVisiblePixel) continue;
                }
                if (skipDuplicates) {
                    var hash = 2166136261;
                    for (var pixelIndex = 0; pixelIndex < pixelData.length; pixelIndex++) {
                        hash = Math.imul(hash ^ pixelData[pixelIndex], 16777619);
                    }
                    hash = String(hash >>> 0);
                    var matchingFrames = seenFrameHashes[hash] || [];
                    var isDuplicate = false;
                    for (var matchIndex = 0; matchIndex < matchingFrames.length; matchIndex++) {
                        var existingData = frames[matchingFrames[matchIndex]].canvases[targetLayer]
                            .getContext('2d').getImageData(0, 0, width, height).data;
                        var identical = true;
                        for (var compareIndex = 0; compareIndex < pixelData.length; compareIndex++) {
                            if (pixelData[compareIndex] !== existingData[compareIndex]) {
                                identical = false;
                                break;
                            }
                        }
                        if (identical) {
                            isDuplicate = true;
                            break;
                        }
                    }
                    if (isDuplicate) continue;
                    if (!seenFrameHashes[hash]) seenFrameHashes[hash] = matchingFrames;
                    matchingFrames.push(frames.length);
                }
                frames.push({
                    name: null,
                    canvases: this.getImportedFrameCanvas(source, x, y, width, height, targetLayer)
                });
            }
        }
        var frameCount = frames.length;
        if (!frameCount) {
            this.showToast('No frames to import after applying the skip options', 'warning');
            return;
        }
        this.applyImportedSpriteFrames(frames, width, height);
        this.cancelSpriteSheetGridImport();
        this.showToast('Imported ' + frameCount + ' spritesheet frames', 'success');
    };

    PixelArtStudio.prototype.beginImageImport = function (file) {
        if (!file || !file.type || file.type.indexOf('image/') !== 0) {
            this.showToast('Not an image', 'error');
            return;
        }
        this.cancelPendingImageImport();
        var self = this;
        var objectUrl = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
            var width = img.naturalWidth || img.width;
            var height = img.naturalHeight || img.height;
            var sourceCanvas = document.createElement('canvas');
            sourceCanvas.width = width;
            sourceCanvas.height = height;
            var sourceCtx = sourceCanvas.getContext('2d');
            sourceCtx.imageSmoothingEnabled = false;
            sourceCtx.drawImage(img, 0, 0);
            var colorInfo = self.getCanvasColorInfo(sourceCanvas);
            self.pendingImageImport = {
                image: img,
                objectUrl: objectUrl,
                width: width,
                height: height,
                name: file.name || 'image',
                sourceCanvas: sourceCanvas,
                sourceColors: colorInfo.colors,
                colorCount: colorInfo.count,
                manualColorMap: {}
            };
            var dimensions = U.$('#import-image-dimensions');
            if (dimensions) {
                var resizeNote = (width !== self.width || height !== self.height)
                    ? ' It will be placed at ' + self.width + '×' + self.height + '.'
                    : ' It matches the current canvas size.';
                dimensions.textContent = width + '×' + height + ' image.' + resizeNote;
            }
            var resizeGroup = U.$('#import-resample-group');
            var needsResizeChoice = width > self.width || height > self.height;
            if (resizeGroup) resizeGroup.style.display = needsResizeChoice ? '' : 'none';
            var method = U.$('#import-resample-method');
            if (method) method.value = 'nearest';
            var paletteMode = U.$('#import-palette-mode');
            if (paletteMode) paletteMode.value = 'none';
            var dither = U.$('#import-dither');
            if (dither) dither.value = 'none';
            self.updateImportPaletteControls('none');
            self.closeModal('import-modal');
            self.openModal('import-options-modal');
        };
        img.onerror = function () {
            URL.revokeObjectURL(objectUrl);
            self.showToast('Failed to load image', 'error');
        };
        img.src = objectUrl;
    };

    PixelArtStudio.prototype.cancelPendingImageOpen = function () {
        var pending = this.pendingImageOpen;
        this.closeManualImportColorMenu();
        this.pendingImageOpen = null;
        if (pending && pending.objectUrl) URL.revokeObjectURL(pending.objectUrl);
        this.closeModal('open-options-modal');
    };

    PixelArtStudio.prototype.beginImageOpen = function (file) {
        if (!file || !file.type || file.type.indexOf('image/') !== 0) {
            this.showToast('Not an image', 'error');
            return;
        }
        this.cancelPendingImageOpen();
        var self = this;
        var objectUrl = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
            var width = img.naturalWidth || img.width;
            var height = img.naturalHeight || img.height;
            if (width < 1 || height < 1) {
                URL.revokeObjectURL(objectUrl);
                self.showToast('Failed to load image', 'error');
                return;
            }
            var sourceCanvas = document.createElement('canvas');
            sourceCanvas.width = width;
            sourceCanvas.height = height;
            var sourceCtx = sourceCanvas.getContext('2d');
            sourceCtx.imageSmoothingEnabled = false;
            sourceCtx.drawImage(img, 0, 0);
            var colorInfo = self.getCanvasColorInfo(sourceCanvas);
            self.pendingImageOpen = {
                image: img,
                objectUrl: objectUrl,
                width: width,
                height: height,
                name: file.name || 'image',
                sourceCanvas: sourceCanvas,
                sourceColors: colorInfo.colors,
                colorCount: colorInfo.count,
                manualColorMap: {}
            };
            var dimensions = U.$('#open-image-dimensions');
            if (dimensions) {
                dimensions.textContent = width + '×' + height + ' image. The canvas will be resized to match, keeping every pixel unchanged (no scaling).';
            }
            var paletteMode = U.$('#open-palette-mode');
            if (paletteMode) paletteMode.value = 'none';
            var dither = U.$('#open-dither');
            if (dither) dither.value = 'none';
            var overLimitAction = U.$('#open-over-limit-action');
            if (overLimitAction) overLimitAction.value = 'posterize';
            var posterizeColors = U.$('#open-posterize-colors');
            if (posterizeColors) posterizeColors.value = '32';
            self.updateOpenPaletteControls('none');
            self.closeModal('import-modal');
            self.openModal('open-options-modal');
        };
        img.onerror = function () {
            URL.revokeObjectURL(objectUrl);
            self.showToast('Failed to load image', 'error');
        };
        img.src = objectUrl;
    };

    PixelArtStudio.prototype.updateOpenPaletteControls = function (mode) {
        var group = U.$('#open-dither-group');
        var hasPaletteConversion = mode === 'apply' || mode === 'map';
        if (group) group.style.display = hasPaletteConversion ? '' : 'none';
        var mapGroup = U.$('#open-map-group');
        if (mapGroup) mapGroup.style.display = mode === 'map' ? '' : 'none';
        if (mode === 'map') this.updateManualOpenControls();
        else {
            this.closeManualImportColorMenu();
            var mapList = U.$('#open-color-map-list');
            if (mapList) U.clearChildren(mapList);
        }
        if (!hasPaletteConversion) {
            var dither = U.$('#open-dither');
            if (dither) dither.value = 'none';
        }
    };
