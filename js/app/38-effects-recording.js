/* Pixely Studio: effects recording. Part 38 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.applyEffectOperationToContext = function (operation, ctx) {
        if (!operation || !ctx) return false;
        var name = operation.name;
        var settings = operation.settings || {};
        if (name === 'invert' && Array.isArray(settings.paletteColors)) {
            return this.invertPaletteColorsOnCanvas(ctx.canvas, settings.paletteColors);
        }
        if (name === 'offset') {
            var offsetX = Math.trunc(Number(settings.offsetX) || 0);
            var offsetY = Math.trunc(Number(settings.offsetY) || 0);
            if (offsetX === 0 && offsetY === 0) return true;
            var offsetData = ctx.getImageData(0, 0, this.width, this.height);
            this.fxOffset(offsetData.data, this.width, this.height, offsetX, offsetY);
            ctx.putImageData(offsetData, 0, 0);
            return true;
        }
        if (name === 'remove-parts') {
            return !!this.applyRemovePartsToContext(ctx, settings);
        }
        if (name === 'adjustments') {
            return this.applyAdjustmentsToContext(ctx, settings);
        }
        if (name === 'transform') {
            return this.applyTransformOperationToContext(settings.transform, ctx);
        }

        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        var w = this.width, h = this.height;
        var ok = true;
        switch (name) {
            case 'noise': this.fxNoise(data); break;
            case 'dither': this.fxDither(data, w, h); break;
            case 'outline': this.fxOutline(data, w, h); break;
            case 'shadow': this.fxShadow(ctx); break;
            case 'glow': this.fxGlow(ctx); break;
            case 'emboss': this.fxEmboss(data, w, h); break;
            case 'invert': this.fxInvert(data); break;
            case 'rgb-invert': this.fxInvert(data); break;
            case 'desaturate': this.fxDesaturate(data); break;
            case 'sepia': this.fxSepia(data); break;
            case 'posterize': this.fxPosterize(data, POSTERIZE_DEFAULT_LEVELS); break;
            case 'pixelate': this.fxPixelate(ctx, w, h, PIXELATE_DEFAULT_BLOCK); break;
            case 'edge-detect': this.fxEdgeDetect(data, w, h); break;
            default: ok = false; break;
        }
        if (!ok) return false;
        if (name !== 'shadow' && name !== 'glow' && name !== 'pixelate') {
            ctx.putImageData(imageData, 0, 0);
        }
        return true;
    };

    PixelArtStudio.prototype.applyTransformOperationToContext = function (name, ctx) {
        if (!ctx || ['flip-h', 'flip-v', 'rotate-90', 'rotate-180', 'rotate-270'].indexOf(name) < 0) {
            return false;
        }
        var imageData = ctx.getImageData(0, 0, this.width, this.height);
        var data = imageData.data;
        if (name === 'flip-h') {
            this.tFlipH(data, this.width, this.height);
            ctx.putImageData(imageData, 0, 0);
            return true;
        }
        if (name === 'flip-v') {
            this.tFlipV(data, this.width, this.height);
            ctx.putImageData(imageData, 0, 0);
            return true;
        }
        if (name === 'rotate-180') {
            var original = new Uint8ClampedArray(data);
            for (var y = 0; y < this.height; y++) {
                for (var x = 0; x < this.width; x++) {
                    var target = (y * this.width + x) * 4;
                    var source = ((this.height - 1 - y) * this.width + (this.width - 1 - x)) * 4;
                    for (var c = 0; c < 4; c++) data[target + c] = original[source + c];
                }
            }
            ctx.putImageData(imageData, 0, 0);
            return true;
        }
        // A 90° rotation changes the canvas dimensions. Stack playback uses
        // applyEffectsStackTransform for these operations so every frame stays
        // dimensionally consistent.
        return false;
    };

    PixelArtStudio.prototype.recordLastEffect = function (name, settings) {
        var operation = {
            name: name,
            settings: settings ? Object.assign({}, settings) : null
        };
        this.lastEffectOperation = operation;
        if (this.effectsStack && this.effectsStack.recording &&
            !this.effectsStack.paused && !this.effectsStack.playing) {
            var index = Math.max(0, Math.min(
                this.effectsStack.recordingIndex,
                this.effectsStack.effects.length
            ));
            this.effectsStack.effects.splice(index, 0, this.cloneEffectOperation(operation));
            this.effectsStack.recordingIndex = index + 1;
            this.updateEffectsStackUI();
        }
    };

    PixelArtStudio.prototype.cloneEffectOperation = function (operation) {
        if (!operation) return null;
        return {
            name: operation.name,
            settings: operation.settings ? Object.assign({}, operation.settings) : null
        };
    };

    PixelArtStudio.prototype.openEffectsStackModal = function () {
        this.updateEffectsStackUI();
        this.openModal('effects-stack-modal');
    };

    PixelArtStudio.prototype.updateEffectsStackUI = function () {
        var stack = this.effectsStack;
        if (!stack) return;
        var status = U.$('#effects-stack-status');
        var summary = U.$('#effects-stack-summary');
        var count = stack.effects.length;
        if (status) {
            status.textContent = stack.playing
                ? 'Playing on subsequent frames…'
                : stack.recording
                    ? (stack.paused ? 'Recording paused.' : 'Recording effects at position ' + (stack.recordingIndex + 1) + '.')
                    : 'Ready to record effects.';
        }
        if (summary) summary.textContent = count + ' effect' + (count === 1 ? '' : 's') + ' recorded';

        var record = U.$('#effects-stack-record');
        var pause = U.$('#effects-stack-pause');
        var play = U.$('#effects-stack-play');
        if (record) record.disabled = stack.playing;
        if (pause) pause.disabled = !stack.recording || stack.paused || stack.playing;
        if (play) play.disabled = !count || stack.playing;
        this.renderEffectsStackList();
    };

    PixelArtStudio.prototype.startEffectsStackRecording = function (index) {
        var stack = this.effectsStack;
        if (!stack || stack.playing) return;
        if (index === undefined || index === null) {
            index = stack.recording ? stack.recordingIndex : stack.effects.length;
        }
        stack.recordingIndex = Math.max(0, Math.min(Math.trunc(Number(index)) || 0, stack.effects.length));
        stack.recording = true;
        stack.paused = false;
        this.updateEffectsStackUI();
        if (U.$('#effects-stack-list-modal') && U.$('#effects-stack-list-modal').classList.contains('show')) {
            this.closeModal('effects-stack-list-modal');
            this.openModal('effects-stack-modal');
        }
        this.showToast('Effects stack recording started', 'info');
    };

    PixelArtStudio.prototype.pauseEffectsStackRecording = function () {
        if (!this.effectsStack || !this.effectsStack.recording) return;
        this.effectsStack.paused = true;
        this.updateEffectsStackUI();
        this.showToast('Effects stack recording paused', 'info');
    };

    PixelArtStudio.prototype.openEffectsStackListModal = function () {
        this.renderEffectsStackList();
        this.openModal('effects-stack-list-modal');
    };

    PixelArtStudio.prototype.renderEffectsStackList = function () {
        var container = U.$('#effects-stack-list');
        if (!container || !this.effectsStack) return;
        U.clearChildren(container);
        var effects = this.effectsStack.effects;
        if (!effects.length) {
            var empty = document.createElement('div');
            empty.className = 'effects-stack-empty';
            empty.textContent = 'No effects have been completed successfully yet.';
            container.appendChild(empty);
            return;
        }
        var self = this;
        effects.forEach(function (operation, index) {
            var row = document.createElement('div');
            row.className = 'effects-stack-row' +
                (self.effectsStack.recordingIndex === index && self.effectsStack.recording
                    ? ' is-recording-point' : '');
            row.setAttribute('role', 'listitem');

            var position = document.createElement('span');
            position.className = 'effects-stack-index';
            position.textContent = String(index + 1);

            var label = document.createElement('div');
            label.className = 'effects-stack-label';
            label.textContent = self.getEffectOperationLabel(operation);
            var details = self.getEffectOperationDetails(operation);
            if (details) {
                var detail = document.createElement('span');
                detail.className = 'effects-stack-details';
                detail.textContent = details;
                label.appendChild(detail);
            }

            var actions = document.createElement('div');
            actions.className = 'effects-stack-row-actions';
            var up = self.makeEffectsStackButton('↑', 'Move effect up', function () {
                self.moveEffectInStack(index, -1);
            });
            up.disabled = index === 0;
            var down = self.makeEffectsStackButton('↓', 'Move effect down', function () {
                self.moveEffectInStack(index, 1);
            });
            down.disabled = index === effects.length - 1;
            var replace = self.makeEffectsStackButton('Replace', 'Replace with last completed effect', function () {
                self.replaceEffectInStack(index);
            });
            var remove = self.makeEffectsStackButton('Delete', 'Delete effect', function () {
                self.deleteEffectFromStack(index);
            });
            var recordHere = self.makeEffectsStackButton('Record here', 'Start recording before this effect', function () {
                self.startEffectsStackRecording(index);
            });
            actions.appendChild(up);
            actions.appendChild(down);
            actions.appendChild(replace);
            actions.appendChild(remove);
            actions.appendChild(recordHere);
            row.appendChild(position);
            row.appendChild(label);
            row.appendChild(actions);
            container.appendChild(row);
        });
    };

    PixelArtStudio.prototype.makeEffectsStackButton = function (text, label, handler) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-small';
        button.textContent = text;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.addEventListener('click', handler);
        return button;
    };

    PixelArtStudio.prototype.getEffectOperationLabel = function (operation) {
        return {
            noise: 'Noise',
            dither: 'Dither',
            outline: 'Outline',
            shadow: 'Drop Shadow',
            glow: 'Glow',
            emboss: 'Emboss',
            invert: 'Invert',
            'rgb-invert': 'RGB Invert',
            desaturate: 'Desaturate',
            sepia: 'Sepia',
            posterize: 'Posterize',
            pixelate: 'Pixelate',
            'edge-detect': 'Edge Detect',
            adjustments: 'Adjustments',
            transform: 'Transform',
            offset: 'Offset',
            'remove-parts': 'Remove from Frame'
        }[operation && operation.name] || (operation && operation.name) || 'Unknown effect';
    };

    PixelArtStudio.prototype.getEffectOperationDetails = function (operation) {
        var settings = operation && operation.settings;
        if (!settings) return '';
        if (operation.name === 'rgb-invert') {
            return 'RGB channels on ' + this.getTransformScopeLabel(settings.scope);
        }
        if (operation.name === 'invert' && Array.isArray(settings.paletteColors)) {
            return 'Palette colors on ' + this.getTransformScopeLabel(settings.scope);
        }
        if (operation.name === 'offset') {
            return 'X ' + settings.offsetX + ', Y ' + settings.offsetY;
        }
        if (operation.name === 'remove-parts') {
            return settings.amount + ' ' + settings.unit + ' from ' +
                this.getRemovalLocationLabel(settings.location);
        }
        if (operation.name === 'adjustments') {
            return 'Brightness ' + settings.brightness +
                ', Contrast ' + settings.contrast +
                ', Saturation ' + settings.saturation +
                ', Hue ' + settings.hue;
        }
        if (operation.name === 'transform') {
            return (settings.transform || 'unknown') + ' on ' +
                this.getTransformScopeLabel(settings.scope);
        }
        return '';
    };

    PixelArtStudio.prototype.moveEffectInStack = function (index, direction) {
        var stack = this.effectsStack;
        var target = index + direction;
        if (!stack || target < 0 || target >= stack.effects.length) return;
        var item = stack.effects[index];
        stack.effects[index] = stack.effects[target];
        stack.effects[target] = item;
        if (stack.recordingIndex === index) stack.recordingIndex = target;
        else if (stack.recordingIndex === target) stack.recordingIndex = index;
        this.updateEffectsStackUI();
    };

    PixelArtStudio.prototype.deleteEffectFromStack = function (index) {
        var stack = this.effectsStack;
        if (!stack || index < 0 || index >= stack.effects.length) return;
        stack.effects.splice(index, 1);
        if (stack.recordingIndex > index) stack.recordingIndex--;
        stack.recordingIndex = Math.min(stack.recordingIndex, stack.effects.length);
        this.updateEffectsStackUI();
        this.showToast('Effect removed from stack', 'info');
    };

    PixelArtStudio.prototype.replaceEffectInStack = function (index) {
        var stack = this.effectsStack;
        if (!stack || index < 0 || index >= stack.effects.length) return;
        if (!this.lastEffectOperation) {
            this.showToast('No completed effect is available to replace it', 'info');
            return;
        }
        stack.effects[index] = this.cloneEffectOperation(this.lastEffectOperation);
        this.updateEffectsStackUI();
        this.showToast('Effect replaced in stack', 'success');
    };
