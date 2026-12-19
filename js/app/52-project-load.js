/* Pixely Studio: project load. Part 52 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.buildProjectData = function () {
        this.ensureFrameLayerConsistency();
        var self = this;
        // Use PNG data URLs instead of raw arrays (10x smaller, fits localStorage)
        var framesData = this.frames.map(function (frame) {
            return frame.canvases.map(function (canvas) {
                return canvas ? canvas.toDataURL('image/png') : null;
            });
        });
        return {
            version: PixelyVersion.format,
            title: this.projectTitle,
            metadata: this.getExportMetadata(),
            canvas: { width: this.width, height: this.height },
            layers: this.layers.map(function (l) {
                return { name: l.name, visible: l.visible, opacity: l.opacity, color: normalizeLayerColor(l.color) };
            }),
            frames: framesData,
            frameNames: this.frames.map(function (frame) { return frame.name || null; }),
            frameNumbers: this.frames.map(function (frame) { return frame.defaultNumber || null; }),
            frameIds: this.frames.map(function (frame) { return frame.id; }),
            gridPlacements: this.gridPlacements.slice(),
            frameBookmarks: this.normalizeFrameBookmarks().slice(),
            guides: this.guides.map(function (guide) {
                return {
                    id: guide.id,
                    orientation: guide.orientation,
                    position: guide.position
                };
            }),
            currentFrame: this.currentFrame,
            currentLayer: this.currentLayer,
            settings: {
                fps: this.fps,
                showGrid: this.showGrid,
                showRulers: this.settings.showRulers !== false,
                zoom: this.zoom,
                primaryColor: this.primaryColor,
                secondaryColor: this.secondaryColor,
                colorMode: this.colorMode,
                clampColorSliders: this.clampColorSliders,
                gradientInterpolationSpace: this.gradientInterpolationSpace,
                gradientStops: this.gradientStops,
                rampKeyColors: this.rampKeyColors,
                rampIntermediateCount: this.rampIntermediateCount,
                rampPairStops: this.rampPairStops
            },
            colorTargeting: {
                enabled: this.colorTargetingEnabled,
                colors: this.effectColors.slice()
            },
            customPalettes: this.customPalettes,
            paletteStars: this.paletteStars,
            recentColors: this.recentColors,
            timestamp: Date.now()
        };
    };

    PixelArtStudio.prototype.loadProject = function (data) {
        // Validate before touching any state or allocating canvases.
        var check = global.PixelProjectGuard.validate(data, { width: this.width, height: this.height });
        if (!check.ok) {
            this.showToast('Project not loaded: ' + check.error, 'error');
            return false;
        }
        try {
            var loadToken = ++this.projectLoadToken;
            this.setEditorMode('frames');
            this.gridPlacements = Array.isArray(data.gridPlacements) ? data.gridPlacements.slice(0, 9) : [];
            if (data.canvas) {
                this.width = data.canvas.width;
                this.height = data.canvas.height;
            }
            if (data.layers && data.layers.length) {
                this.layers = data.layers.map(function (l) {
                    return {
                        name: l.name || 'Layer',
                        visible: l.visible !== false,
                        opacity: l.opacity != null ? l.opacity : 100,
                        color: normalizeLayerColor(l.color)
                    };
                });
            }
            var self = this;
            if (data.frames && data.frames.length) {
                // Check if frames are PNG data URLs (v2.1+) or raw arrays (v2.0)
                var hasPngFrames = data.frames.some(function (frame) {
                    return Array.isArray(frame) && frame.some(function (layer) {
                        return typeof layer === 'string';
                    });
                });
                if (hasPngFrames) {
                    // Async load — convert data URLs to canvases
                    var loadCount = 0;
                    var failedCount = 0;
                    var finished = false;
                    var totalFrames = data.frames.length;
                    var totalLayers = this.layers.length;
                    data.frames.forEach(function (frame) {
                        if (Array.isArray(frame)) totalLayers = Math.max(totalLayers, frame.length);
                    });
                    while (this.layers.length < totalLayers) {
                        this.layers.push({
                            name: 'Layer ' + (this.layers.length + 1),
                            visible: true,
                            opacity: 100,
                            color: DEFAULT_LAYER_COLOR
                        });
                    }
                    this.frames = [];
                    var pendingImages = [];
                    for (var f = 0; f < totalFrames; f++) {
                        var canvases = [];
                        for (var l = 0; l < totalLayers; l++) {
                            var dataUrl = data.frames[f] && data.frames[f][l];
                            if (dataUrl == null) {
                                canvases.push(null);
                                continue;
                            }
                            var c = document.createElement('canvas');
                            c.width = this.width; c.height = this.height;
                            var ctx = c.getContext('2d');
                            ctx.imageSmoothingEnabled = false;
                            canvases.push(c);
                            if (typeof dataUrl === 'string' && dataUrl) {
                                pendingImages.push({ canvas: c, ctx: ctx, dataUrl: dataUrl });
                            }
                        }
                        this.frames.push({
                            id: Array.isArray(data.frameIds) && typeof data.frameIds[f] === 'string' ? data.frameIds[f] : null,
                            canvases: canvases
                        });
                    }
                    pendingImages.forEach(function (p) {
                        var img = new Image();
                        img.onload = function () {
                            if (loadToken !== self.projectLoadToken || finished) return;
                            p.ctx.drawImage(img, 0, 0);
                            loadCount++;
                            if (loadCount === pendingImages.length) {
                                finished = true;
                                self._finishLoadProject(data, failedCount, loadToken);
                            }
                        };
                        img.onerror = function () {
                            if (loadToken !== self.projectLoadToken || finished) return;
                            failedCount++;
                            loadCount++;
                            if (loadCount === pendingImages.length) {
                                finished = true;
                                self._finishLoadProject(data, failedCount, loadToken);
                            }
                        };
                        img.src = p.dataUrl;
                    });
                    if (!pendingImages.length) {
                        finished = true;
                        self._finishLoadProject(data, 0, loadToken);
                    }
                    return;
                } else {
                    // Legacy raw array format (v2.0)
                        this.frames = data.frames.map(function (frame, frameIndex) {
                        var canvases = self.layers.map(function (_, layerIndex) {
                            var layerArr = Array.isArray(frame) ? frame[layerIndex] : null;
                            if (!layerArr) return null;
                            var c = document.createElement('canvas');
                            c.width = self.width; c.height = self.height;
                            var ctx = c.getContext('2d');
                            ctx.imageSmoothingEnabled = false;
                            var id = ctx.createImageData(self.width, self.height);
                            var bytes = new Uint8ClampedArray(layerArr);
                            id.data.set(bytes.subarray(0, id.data.length));
                            ctx.putImageData(id, 0, 0);
                            return c;
                        });
                        return {
                            id: Array.isArray(data.frameIds) && typeof data.frameIds[frameIndex] === 'string' ? data.frameIds[frameIndex] : null,
                            canvases: canvases
                        };
                    }, self);
                }
            } else {
                this.frames = [{
                    id: Array.isArray(data.frameIds) && typeof data.frameIds[0] === 'string' ? data.frameIds[0] : null,
                    canvases: this.layers.map(function () {
                        var c = document.createElement('canvas');
                        c.width = self.width; c.height = self.height;
                        c.getContext('2d').imageSmoothingEnabled = false;
                        return c;
                    }, self)
                }];
            }
            this._finishLoadProject(data, 0, loadToken);
        } catch (err) {
            console.error(err);
            this.showToast('Failed to load project: ' + err.message, 'error');
            return false;
        }
    };

    PixelArtStudio.prototype._finishLoadProject = function (data, failedCount, loadToken) {
        if (loadToken !== undefined && loadToken !== this.projectLoadToken) return;
        this.guides = Array.isArray(data.guides) ? data.guides.map(function (guide) {
            return {
                id: guide.id,
                orientation: guide.orientation,
                position: guide.position
            };
        }) : [];
        this.nextGuideId = 1;
        this.normalizeGuidePositions();
        this.ensureFrameLayerConsistency();
        this.currentFrame = data.currentFrame || 0;
        this.currentLayer = data.currentLayer || 0;
        this.frameBookmarks = Array.isArray(data.frameBookmarks)
            ? data.frameBookmarks.slice()
            : [];
        this.normalizeFrameBookmarks();
        this.persistFrameBookmarks();
        this.ensureFrameLayerConsistency();
        if (Array.isArray(data.frameNumbers)) {
            data.frameNumbers.forEach(function (n, i) {
                if (this.frames[i] && isFrameNumber(n)) this.frames[i].defaultNumber = n;
            }, this);
        }
        if (data.frameNames && data.frameNames.length) {
            data.frameNames.forEach(function (n, i) {
                if (this.frames[i]) this.frames[i].name = n || null;
            }, this);
        }
        this.normalizeFrameDefaultNumbers();
        if (data.settings) {
            if (data.settings.fps) this.fps = data.settings.fps;
            if (data.settings.showGrid != null) this.showGrid = data.settings.showGrid;
            if (data.settings.showRulers != null) {
                this.settings.showRulers = data.settings.showRulers === false ||
                    data.settings.showRulers === 0 ||
                    data.settings.showRulers === 'false'
                    ? false
                    : true;
            }
            if (data.settings.zoom) {
                this.zoom = U.clamp(Math.round(Number(data.settings.zoom) || ACTUAL_SIZE_ZOOM), MIN_ZOOM, this.getMaxZoom());
            }
            if (data.settings.colorMode === 'oklab' || data.settings.colorMode === 'oklch' ||
                data.settings.colorMode === 'hsla' || data.settings.colorMode === 'rgba' ||
                data.settings.colorMode === 'cmyka' || data.settings.colorMode === 'hsv') {
                this.colorMode = data.settings.colorMode;
            } else if (data.settings.colorMode === 'hsl') this.colorMode = 'hsla';
            if (data.settings.clampColorSliders != null) {
                this.clampColorSliders = !!data.settings.clampColorSliders;
            }
            if (data.settings.gradientInterpolationSpace) this.gradientInterpolationSpace = data.settings.gradientInterpolationSpace;
            if (Array.isArray(data.settings.gradientStops) && data.settings.gradientStops.length >= 2) {
                this.gradientStops = data.settings.gradientStops.map(function (stop) {
                    return { color: stop.color, position: U.clamp(Number(stop.position) || 0, 0, 1) };
                });
            }
            if (Array.isArray(data.settings.rampKeyColors) &&
                data.settings.rampKeyColors.length >= RAMP_MIN_KEY_COLORS) {
                this.rampKeyColors = data.settings.rampKeyColors.slice(0, RAMP_MAX_KEY_COLORS);
            }
            if (data.settings.rampIntermediateCount != null) this.rampIntermediateCount = U.clamp(parseInt(data.settings.rampIntermediateCount, 10) || 0, 0, 8);
            if (data.settings.rampPairStops && typeof data.settings.rampPairStops === 'object') this.rampPairStops = data.settings.rampPairStops;
            if (data.settings.primaryColor) this.setPrimaryColor(data.settings.primaryColor);
            if (data.settings.secondaryColor) this.secondaryColor = data.settings.secondaryColor;
        }
        this.colorTargetingEnabled = false;
        this.effectColors = [];
        if (data.colorTargeting) {
            if (Array.isArray(data.colorTargeting.colors)) {
                data.colorTargeting.colors.forEach(function (color) {
                    var normalized = this.normalizeEffectColor(color);
                    if (normalized !== null && this.effectColors.indexOf(normalized) < 0) {
                        this.effectColors.push(normalized);
                    }
                }, this);
            }
            this.colorTargetingEnabled = !!data.colorTargeting.enabled && this.effectColors.length > 0;
        }
        if (data.recentColors) this.recentColors = data.recentColors;
        if (data.customPalettes && typeof data.customPalettes === 'object' &&
            !Array.isArray(data.customPalettes)) {
            this.customPalettes = data.customPalettes;
            Object.keys(this.customPalettes).forEach(function (key) {
                var palette = this.customPalettes[key];
                if (!palette || !Array.isArray(palette.colors)) {
                    delete this.customPalettes[key];
                    return;
                }
                palette.colors = palette.colors.map(function (color) {
                    return String(color == null ? '' : color).toLowerCase();
                }).filter(function (color) { return !!color; });
                var groups = this.normalizePaletteGroups(palette);
                if (groups.length) palette.groups = groups;
            }, this);
            this.populatePaletteSelect();
        }
        if (data.paletteStars && typeof data.paletteStars === 'object' && !Array.isArray(data.paletteStars)) {
            this.paletteStars = data.paletteStars;
            this.persistPaletteStars();
        }
        if (data.title) {
            this.projectTitle = data.title;
            var pt = U.$('#project-title'); if (pt) pt.value = data.title;
        }
        if (data.metadata && typeof data.metadata === 'object') {
            this.metadata.author = String(data.metadata.author || '').substring(0, 200);
            this.metadata.copyright = String(data.metadata.copyright || '').substring(0, 300);
            this.metadata.license = String(data.metadata.license || '').substring(0, 200);
            if (!data.title && data.metadata.title) {
                this.projectTitle = String(data.metadata.title).substring(0, 120) || 'Untitled Project';
                var metadataTitle = U.$('#project-title');
                if (metadataTitle) metadataTitle.value = this.projectTitle;
            }
        }
        this.syncRulerVisibility();
        this.resizeCanvas(this.width, this.height);
        this.updateCanvasSize();
        this.compositeAllLayers();
        this.updateLayersList();
        this.updateFrameTimeline();
        this.renderRecentColors();
        var gradientSpace = U.$('#gradient-space');
        if (gradientSpace) gradientSpace.value = this.gradientInterpolationSpace;
        this.updateGradientUI();
        this.updateRampUI();
        this.renderEffectColors();
        this.updateColorTargetingUI();
        this.history = []; this.historyIndex = -1; this.saveState();
        this.showToast('Project loaded', 'success');
        if (failedCount) {
            this.showToast(failedCount + ' project image' + (failedCount === 1 ? '' : 's') + ' could not be loaded', 'warning');
        }
    };

    PixelArtStudio.prototype.performExport = function () {
        var activeTabEl = U.$('.export-tab.active');
        if (!activeTabEl) { this.showToast('No export tab selected', 'error'); return; }
        var fmt = U.$('#export-format').value;
        var scale = parseInt(U.$('#export-scale').value, 10) || 1;
        var bg = U.$('#export-background').value;
        var activeTab = activeTabEl.dataset.export;
        var filename = (this.projectTitle || 'pixelcraft').replace(/[^a-z0-9_-]/gi, '_');
        // Format is authoritative. This prevents a previously selected
        // Sprite Sheet tab from hijacking a later SVG/image export.
        if (fmt === 'svg') {
            var svgMode = (U.$('#svg-export-mode') || {}).value || 'current';
            if (svgMode === 'frames-zip') {
                this.exportSVGFramesZip(scale, bg, filename);
            } else {
                this.exportSVG(scale, bg, filename);
            }
        } else if (fmt === 'json') {
            this.exportProject();
        } else if (activeTab === 'animation' && fmt === 'gif') {
            this.exportGIF(scale, bg, filename);
        } else if (activeTab === 'spritesheet' && fmt === 'png') {
            var cols = parseInt(U.$('#spritesheet-cols').value, 10) || 4;
            this.exportSpriteSheet(scale, bg, cols, filename);
        } else if (fmt === 'webp') {
            // exportImage checks the MIME type of the actual blob. Some
            // browsers report WebP support but return PNG from toBlob().
            this.exportImage('webp', scale, bg, filename);
        } else {
            this.exportImage('png', scale, bg, filename);
        }
        this.closeModal('export-modal');
    };
