/* Pixely Studio: effects stack. Part 39 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.applyEffectsStackTransform = function (operation, frameIndexes, selectedLayer, allLayers) {
        var settings = operation && operation.settings;
        var name = settings && settings.transform;
        var scope = settings && settings.scope;
        if (!settings || !name || !frameIndexes.length) return 0;
        var frameLookup = {};
        frameIndexes.forEach(function (index) { frameLookup[index] = true; });
        var layerIndexes = function (studio, frameIndex) {
            var transformAllLayers = allLayers || scope === 'frame' || scope === 'project';
            if (transformAllLayers) {
                return studio.layers.map(function (_, index) { return index; });
            }
            return [Math.min(selectedLayer, this.layers.length - 1)];
        }.bind(this);
        var shouldTransform = function (frameIndex, layerIndex) {
            if (!frameLookup[frameIndex]) return false;
            if (allLayers || scope === 'frame' || scope === 'project') return true;
            return layerIndex === Math.min(selectedLayer, this.layers.length - 1);
        }.bind(this);
        var applied = 0;

        if (name === 'flip-h' || name === 'flip-v' || name === 'rotate-180') {
            frameIndexes.forEach(function (frameIndex) {
                var frame = this.frames[frameIndex];
                if (!frame) return;
                layerIndexes(this, frameIndex).forEach(function (layerIndex) {
                    var canvas = frame.canvases[layerIndex];
                    if (!canvas || !shouldTransform(frameIndex, layerIndex)) return;
                    if (this.applyTransformOperationToContext(name, canvas.getContext('2d'))) applied++;
                }, this);
            }, this);
            return applied;
        }

        if (name !== 'rotate-90' && name !== 'rotate-270' && name !== 'scale') return 0;
        var oldW = this.width;
        var oldH = this.height;
        var newW = name === 'scale' ? Math.trunc(Number(settings.width)) :
            name === 'rotate-90' || name === 'rotate-270' ? oldH : oldW;
        var newH = name === 'scale' ? Math.trunc(Number(settings.height)) :
            name === 'rotate-90' || name === 'rotate-270' ? oldW : oldH;
        if (!newW || !newH) return 0;
        var method = settings.method === 'bicubic' ? 'bicubic' : 'nearest';
        var dither = typeof settings.dither === 'string' ? settings.dither : 'none';
        var palette = method === 'bicubic' ? this.getActivePaletteRgb() : null;

        this.frames.forEach(function (frame, frameIndex) {
            frame.canvases = frame.canvases.map(function (srcCanvas, layerIndex) {
                if (!srcCanvas) return null;
                var nextCanvas = document.createElement('canvas');
                nextCanvas.width = newW;
                nextCanvas.height = newH;
                var nextCtx = nextCanvas.getContext('2d');
                nextCtx.imageSmoothingEnabled = false;
                var targeted = shouldTransform(frameIndex, layerIndex);
                if (targeted && name === 'scale') {
                    nextCanvas = this.resampleCanvas(srcCanvas, newW, newH, method, dither, palette);
                    applied++;
                } else if (targeted) {
                    nextCtx.save();
                    if (name === 'rotate-90') {
                        nextCtx.translate(newW, 0);
                        nextCtx.rotate(Math.PI / 2);
                    } else {
                        nextCtx.translate(0, newH);
                        nextCtx.rotate(-Math.PI / 2);
                    }
                    nextCtx.drawImage(srcCanvas, 0, 0);
                    nextCtx.restore();
                    applied++;
                } else {
                    nextCtx.drawImage(srcCanvas, 0, 0);
                }
                return nextCanvas;
            }, this);
        }, this);
        this.width = newW;
        this.height = newH;
        this.resizeCanvas(newW, newH);
        this.updateCanvasSize();
        return applied;
    };

    PixelArtStudio.prototype.playEffectsStack = function () {
        var stack = this.effectsStack;
        if (!stack || !stack.effects.length) {
            this.showToast('No effects in the stack to play', 'info');
            return;
        }
        var startFrame = this.currentFrame + 1;
        if (startFrame >= this.frames.length) {
            this.showToast('There are no subsequent frames to update', 'info');
            return;
        }

        var originalFrame = this.currentFrame;
        var originalLayer = this.currentLayer;
        var allLayers = (U.$('#effects-stack-scope') || {}).value === 'all-layers';
        stack.recording = false;
        stack.paused = false;
        stack.playing = true;
        this.updateEffectsStackUI();
        this.saveState({ allFrames: true });

        var applied = 0;
        var targets = 0;
        var frameIndexes = [];
        for (var targetFrame = startFrame; targetFrame < this.frames.length; targetFrame++) {
            frameIndexes.push(targetFrame);
            targets++;
        }
        for (var effectIndex = 0; effectIndex < stack.effects.length; effectIndex++) {
            var operation = stack.effects[effectIndex];
            if (operation.name === 'transform') {
                applied += this.applyEffectsStackTransform(
                    operation, frameIndexes, originalLayer, allLayers
                );
                continue;
            }
            var invertScope = (operation.name === 'invert' || operation.name === 'rgb-invert') &&
                operation.settings
                ? operation.settings.scope
                : null;
            var operationAllLayers = allLayers ||
                (invertScope === 'frame' || invertScope === 'project');
            var operationLayerIndexes = operationAllLayers
                ? this.layers.map(function (_, layerIndex) { return layerIndex; })
                : [Math.min(originalLayer, this.layers.length - 1)];
            for (var fi = 0; fi < frameIndexes.length; fi++) {
                var frameIndex = frameIndexes[fi];
                for (var li = 0; li < operationLayerIndexes.length; li++) {
                    var layerIndex = operationLayerIndexes[li];
                    var canvas = this.frames[frameIndex] && this.frames[frameIndex].canvases[layerIndex];
                    if (!canvas) continue;
                    var ctx = canvas.getContext('2d');
                    if (this.applyEffectOperationToContext(operation, ctx)) applied++;
                }
            }
        }
        this.currentFrame = originalFrame;
        this.currentLayer = originalLayer;
        stack.playing = false;
        this.compositeAllLayers();
        this.updateFrameTimeline();
        this.updateLayersList();
        this.saveState({ allFrames: true });
        this.updateEffectsStackUI();
        this.closeModal('effects-stack-modal');
        this.showToast('Played ' + stack.effects.length + ' effect' +
            (stack.effects.length === 1 ? '' : 's') + ' across ' + targets + ' target' +
            (targets === 1 ? '' : 's') + ' (' + applied + ' application' +
            (applied === 1 ? '' : 's') + ')', 'success');
    };

    PixelArtStudio.prototype.saveEffectsStackToLocal = function () {
        if (!this.storage) {
            this.showToast('Local storage is unavailable', 'warning');
            return;
        }
        try {
            this.storage.setItem('pixelcraft_effects_stack', JSON.stringify({
                version: 1,
                effects: this.effectsStack.effects
            }));
            this.showToast('Effects stack saved locally', 'success');
        } catch (err) {
            this.showToast('Could not save effects stack locally', 'warning');
        }
    };

    PixelArtStudio.prototype.loadEffectsStackFromLocal = function () {
        if (!this.storage) {
            this.showToast('Local storage is unavailable', 'warning');
            return;
        }
        try {
            var saved = this.storage.getItem('pixelcraft_effects_stack');
            if (!saved) {
                this.showToast('No local effects stack found', 'info');
                return;
            }
            var data = JSON.parse(saved);
            this.setEffectsStackEffects(data.effects || []);
            this.showToast('Effects stack loaded locally', 'success');
        } catch (err) {
            this.showToast('Could not load the local effects stack', 'warning');
        }
    };

    PixelArtStudio.prototype.buildEffectsStackYaml = function () {
        var lines = ['version: 1', 'effects:'];
        this.effectsStack.effects.forEach(function (operation) {
            lines.push('  - name: ' + yamlScalar(operation.name));
            if (operation.settings) {
                lines.push('    settings:');
                Object.keys(operation.settings).forEach(function (key) {
                    var yamlKey = {
                        offsetX: 'offset_x',
                        offsetY: 'offset_y'
                    }[key] || key;
                    var value = operation.settings[key];
                    if (key === 'paletteColors' && Array.isArray(value)) {
                        value = value.join(',');
                    }
                    lines.push('      ' + yamlKey + ': ' +
                        (typeof value === 'number' ? String(value) : yamlScalar(value)));
                });
            }
        });
        return lines.join('\n') + '\n';
    };

    PixelArtStudio.prototype.exportEffectsStackYaml = function () {
        var filename = (this.projectTitle || 'pixelcraft').replace(/[^a-z0-9_-]/gi, '_') + '-effects-stack.yaml';
        U.downloadText(this.buildEffectsStackYaml(), filename, 'text/yaml');
        this.showToast('Effects stack exported as YAML', 'success');
    };

    PixelArtStudio.prototype.importEffectsStackYaml = function (file) {
        var self = this;
        U.readFileAsText(file).then(function (text) {
            try {
                var data = self.parseEffectsStackYaml(text);
                self.setEffectsStackEffects(data.effects || []);
                self.showToast('Effects stack imported from YAML', 'success');
            } catch (err) {
                self.showToast(err && err.message ? err.message : 'Could not parse effects stack YAML', 'error');
            }
        }).catch(function () {
            self.showToast('Could not read effects stack YAML', 'error');
        });
    };

    PixelArtStudio.prototype.parseEffectsStackYaml = function (text) {
        var effects = [];
        var current = null;
        var inEffects = false;
        var inSettings = false;
        String(text || '').replace(/\r/g, '').split('\n').forEach(function (line) {
            var content = removeYamlComment(line);
            if (!content) return;
            var indent = (line.match(/^\s*/) || [''])[0].length;
            if (content === 'effects:') {
                inEffects = true;
                inSettings = false;
                return;
            }
            var effectMatch = content.match(/^-\s*name:\s*(.*)$/);
            if (inEffects && indent >= 2 && effectMatch) {
                current = { name: parseYamlScalar(effectMatch[1]), settings: null };
                effects.push(current);
                inSettings = false;
                return;
            }
            if (!current || !inEffects) return;
            if (content === 'settings:') {
                current.settings = {};
                inSettings = true;
                return;
            }
            if (inSettings && indent >= 6) {
                var settingMatch = content.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
                if (settingMatch) {
                    var key = {
                        offset_x: 'offsetX',
                        offset_y: 'offsetY'
                    }[settingMatch[1]] || settingMatch[1];
                    var value = parseYamlScalar(settingMatch[2]);
                    if (key === 'paletteColors' && typeof value === 'string') {
                        value = value.split(',').map(function (color) { return color.trim(); });
                    }
                    current.settings[key] = value;
                }
            }
        });
        return { effects: this.normalizeEffectsStack(effects) };
    };

    PixelArtStudio.prototype.normalizeEffectsStack = function (effects) {
        var self = this;
        var valid = {
            noise: true, dither: true, outline: true, shadow: true, glow: true,
            emboss: true, invert: true, 'rgb-invert': true, desaturate: true, sepia: true,
            posterize: true, pixelate: true, 'edge-detect': true, offset: true,
            'remove-parts': true, adjustments: true, transform: true
        };
        var normalized = [];
        (Array.isArray(effects) ? effects : []).forEach(function (operation) {
            if (!operation || !valid[operation.name]) return;
            var settings = operation.settings ? Object.assign({}, operation.settings) : null;
            if (operation.name === 'offset') {
                settings = {
                    offsetX: Math.trunc(Number(settings && settings.offsetX) || 0),
                    offsetY: Math.trunc(Number(settings && settings.offsetY) || 0)
                };
            } else if (operation.name === 'remove-parts') {
                var unit = settings && settings.unit;
                var location = settings && settings.location;
                var amount = Math.trunc(Number(settings && settings.amount));
                if (!isFinite(amount) || amount < 1 ||
                    ['columns', 'rows', 'pixels'].indexOf(unit) < 0 ||
                    ['left', 'top', 'right', 'bottom', 'middle', 'random'].indexOf(location) < 0) return;
                settings = { amount: amount, unit: unit, location: location };
            } else if (operation.name === 'adjustments') {
                settings = {
                    brightness: U.clamp(Number(settings && settings.brightness) || 0, -100, 100),
                    contrast: U.clamp(Number(settings && settings.contrast) || 0, -100, 100),
                    saturation: U.clamp(Number(settings && settings.saturation) || 0, -100, 100),
                    hue: U.clamp(Number(settings && settings.hue) || 0, -180, 180)
                };
                if (!settings.brightness && !settings.contrast &&
                    !settings.saturation && !settings.hue) return;
            } else if (operation.name === 'invert') {
                var rawPaletteColors = settings && settings.paletteColors;
                if (rawPaletteColors != null) {
                    if (typeof rawPaletteColors === 'string') {
                        rawPaletteColors = rawPaletteColors.split(',');
                    }
                    var invertColors = self.normalizePaletteInvertColors(rawPaletteColors);
                    var invertScope = settings && settings.scope;
                    settings = invertColors.length === 2 &&
                        ['layer-frame', 'frame', 'project'].indexOf(invertScope) >= 0
                        ? {
                            paletteColors: invertColors.map(function (color) { return color.hex; }),
                            scope: invertScope
                        }
                        : null;
                } else {
                    settings = null;
                }
            } else if (operation.name === 'rgb-invert') {
                var rgbInvertScope = settings && settings.scope;
                settings = ['layer-frame', 'frame', 'project'].indexOf(rgbInvertScope) >= 0
                    ? { scope: rgbInvertScope }
                    : null;
            } else if (operation.name === 'transform') {
                var rawTransformSettings = settings;
                var transform = rawTransformSettings && rawTransformSettings.transform;
                var scope = rawTransformSettings && rawTransformSettings.scope;
                if (['flip-h', 'flip-v', 'rotate-90', 'rotate-180', 'rotate-270', 'scale'].indexOf(transform) < 0 ||
                    ['layer-frame', 'frame', 'project'].indexOf(scope) < 0) return;
                settings = {
                    transform: transform,
                    scope: scope
                };
                if (transform === 'scale') {
                    var scaleWidth = Math.trunc(Number(rawTransformSettings && rawTransformSettings.width));
                    var scaleHeight = Math.trunc(Number(rawTransformSettings && rawTransformSettings.height));
                    if (!isFinite(scaleWidth) || !isFinite(scaleHeight) ||
                        scaleWidth < 1 || scaleHeight < 1 || scaleWidth > 1024 || scaleHeight > 1024) return;
                    settings.width = scaleWidth;
                    settings.height = scaleHeight;
                    settings.method = rawTransformSettings.method === 'bicubic' ? 'bicubic' : 'nearest';
                    settings.dither = typeof rawTransformSettings.dither === 'string' ? rawTransformSettings.dither : 'none';
                }
            } else {
                settings = null;
            }
            normalized.push({ name: operation.name, settings: settings });
        });
        return normalized;
    };

    PixelArtStudio.prototype.setEffectsStackEffects = function (effects) {
        var stack = this.effectsStack;
        if (!stack) return;
        stack.effects = this.normalizeEffectsStack(effects);
        stack.recording = false;
        stack.paused = false;
        stack.playing = false;
        stack.recordingIndex = stack.effects.length;
        this.updateEffectsStackUI();
    };
