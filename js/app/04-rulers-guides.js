/* Pixely Studio: rulers guides. Part 4 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.drawRulers = function () {
        if (!this.topRuler || !this.leftRuler ||
            (this.settings && this.settings.showRulers === false)) return;
        var zoom = this.zoom;
        var cssWidth = this.width * zoom;
        var cssHeight = this.height * zoom;
        var dpr = Math.max(1, Number(window.devicePixelRatio) || 1);
        var rulerHeight = 18;
        var rulerWidth = 18;
        var prepare = function (canvas, width, height, scale) {
            var pixelWidth = Math.max(1, Math.min(16384, Math.round(width * scale)));
            var pixelHeight = Math.max(1, Math.min(16384, Math.round(height * scale)));
            if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
            if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
            var context = canvas.getContext('2d');
            context.setTransform(scale, 0, 0, scale, 0, 0);
            context.clearRect(0, 0, width, height);
            return context;
        };
        var topScale = Math.min(dpr, 16384 / Math.max(1, cssWidth), 16384 / rulerHeight);
        var leftScale = Math.min(dpr, 16384 / rulerWidth, 16384 / Math.max(1, cssHeight));
        var top = prepare(this.topRuler, cssWidth, rulerHeight, topScale);
        var left = prepare(this.leftRuler, rulerWidth, cssHeight, leftScale);
        var rootStyle = window.getComputedStyle(document.documentElement);
        var tickColor = rootStyle.getPropertyValue('--text-muted').trim() || '#52606d';
        var labelColor = rootStyle.getPropertyValue('--text-color').trim() || '#2c3e50';
        var accent = rootStyle.getPropertyValue('--accent-color').trim() || '#1a6da3';
        var labelStep = zoom < 8 ? 16 : 8;
        top.font = '8px sans-serif';
        top.textAlign = 'left';
        top.textBaseline = 'middle';
        top.fillStyle = labelColor;
        top.strokeStyle = tickColor;
        top.lineWidth = 1;
        for (var x = 0; x <= this.width; x++) {
            var displayX = x * zoom + 0.5;
            if (displayX > cssWidth) continue;
            var major = x % 8 === 0;
            top.beginPath();
            top.moveTo(displayX, rulerHeight);
            top.lineTo(displayX, rulerHeight - (major ? 6 : 3));
            top.stroke();
            if (major && x % labelStep === 0) {
                top.fillText(String(x), Math.min(displayX + 2, Math.max(1, cssWidth - 12)), 8);
            }
        }
        left.font = '8px sans-serif';
        left.textAlign = 'center';
        left.textBaseline = 'middle';
        left.fillStyle = labelColor;
        left.strokeStyle = tickColor;
        left.lineWidth = 1;
        for (var y = 0; y <= this.height; y++) {
            var displayY = y * zoom + 0.5;
            if (displayY > cssHeight) continue;
            var majorY = y % 8 === 0;
            left.beginPath();
            left.moveTo(rulerWidth, displayY);
            left.lineTo(rulerWidth - (majorY ? 6 : 3), displayY);
            left.stroke();
            if (majorY && y % labelStep === 0) {
                left.save();
                left.translate(8, Math.min(displayY + 1, Math.max(8, cssHeight - 8)));
                left.rotate(-Math.PI / 2);
                left.fillText(String(y), 0, 0);
                left.restore();
            }
        }
        top.strokeStyle = accent;
        left.strokeStyle = accent;
        if (!this.guidesHidden) this.guides.forEach(function (guide) {
            if (guide.orientation === 'vertical') {
                var gx = guide.position * zoom + 0.5;
                top.lineWidth = 2;
                top.beginPath();
                top.moveTo(gx, 0);
                top.lineTo(gx, rulerHeight);
                top.stroke();
            } else {
                var gy = guide.position * zoom + 0.5;
                left.lineWidth = 2;
                left.beginPath();
                left.moveTo(0, gy);
                left.lineTo(rulerWidth, gy);
                left.stroke();
            }
        });
    };

    PixelArtStudio.prototype.syncRulerVisibility = function () {
        var wrapper = this.canvasWrapper || (this.canvas && this.canvas.parentNode);
        var showRulers = !this.settings || this.settings.showRulers !== false;
        if (wrapper) wrapper.classList.toggle('rulers-hidden', !showRulers);
        this.updateVisibleSection(true);
        var control = U.$('#setting-show-rulers');
        if (control) {
            control.checked = showRulers;
            control.defaultChecked = showRulers;
        }
        if (showRulers) this.drawRulers();
    };

    PixelArtStudio.prototype._guideBoundaryAt = function (clientX, clientY, orientation) {
        var rect = this.canvas.getBoundingClientRect();
        var section = this.viewSection || { x: 0, y: 0 };
        var dimension = orientation === 'vertical' ? this.width : this.height;
        if (dimension < 2) return null;
        var position = orientation === 'vertical'
            ? section.x + (clientX - rect.left) / this.zoom
            : section.y + (clientY - rect.top) / this.zoom;
        return U.clamp(Math.round(position), 1, dimension - 1);
    };

    PixelArtStudio.prototype._pointerInsideArtwork = function (clientX, clientY) {
        var rect = this.canvas.getBoundingClientRect();
        return clientX >= rect.left && clientX <= rect.right &&
            clientY >= rect.top && clientY <= rect.bottom;
    };

    PixelArtStudio.prototype.setupGuideEvents = function () {
        var self = this;
        [
            { ruler: this.topRuler, orientation: 'vertical' },
            { ruler: this.leftRuler, orientation: 'horizontal' }
        ].forEach(function (config) {
            if (!config.ruler) return;
            config.ruler.addEventListener('pointerdown', function (e) {
                if (self.settings && self.settings.showRulers === false) return;
                if (self.guideCreationDisabled) return;
                if (e.button !== 0 && e.pointerType !== 'touch') return;
                e.preventDefault();
                e.stopPropagation();
                self.guidePlacementState = {
                    pointerId: e.pointerId,
                    orientation: config.orientation,
                    guideId: null,
                    enteredArtwork: false
                };
                try { config.ruler.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            });
            config.ruler.addEventListener('pointermove', function (e) {
                self.moveGuidePlacement(e);
            });
            config.ruler.addEventListener('pointerup', function (e) {
                self.finishGuidePlacement(e, false);
            });
            config.ruler.addEventListener('pointercancel', function (e) {
                self.finishGuidePlacement(e, true);
            });
        });
    };

    PixelArtStudio.prototype.createGuide = function (orientation, position) {
        if (this.guidesHidden) this.setGuidesHidden(false);
        var guide = {
            id: this.nextGuideId++,
            orientation: orientation,
            position: position
        };
        this.guides.push(guide);
        this.renderGuides();
        return guide;
    };

    PixelArtStudio.prototype.moveGuidePlacement = function (e) {
        var state = this.guidePlacementState;
        if (!state || e.pointerId !== state.pointerId) return;
        var inside = this._pointerInsideArtwork(e.clientX, e.clientY);
        if (!state.enteredArtwork && !inside) return;
        state.enteredArtwork = true;
        var position = this._guideBoundaryAt(e.clientX, e.clientY, state.orientation);
        if (position == null) return;
        if (state.guideId == null) {
            state.guideId = this.createGuide(state.orientation, position).id;
        } else {
            this.setGuidePosition(state.guideId, position);
        }
    };

    PixelArtStudio.prototype.finishGuidePlacement = function (e, cancelled) {
        var state = this.guidePlacementState;
        if (!state || (e && e.pointerId !== state.pointerId)) return;
        this.guidePlacementState = null;
        if (!state.guideId) return;
        if (cancelled || !state.enteredArtwork) {
            this.guides = this.guides.filter(function (guide) { return guide.id !== state.guideId; });
            this.renderGuides();
            return;
        }
        this.drawRulers();
        this.saveState();
        this.showToast((state.orientation === 'vertical' ? 'Vertical' : 'Horizontal') + ' guide added', 'success');
    };

    PixelArtStudio.prototype.setGuidePosition = function (guideId, position) {
        var guide = this.guides.find(function (item) { return item.id === guideId; });
        if (!guide) return false;
        var dimension = guide.orientation === 'vertical' ? this.width : this.height;
        if (dimension < 2) return false;
        var nextPosition = U.clamp(Math.round(position), 1, dimension - 1);
        if (nextPosition === guide.position) return false;
        guide.position = nextPosition;
        var line = this.guideLayer && this.guideLayer.querySelector('[data-guide-id="' + guideId + '"]');
        if (line) this.positionGuideElement(line, guide);
        this.drawRulers();
        return true;
    };

    PixelArtStudio.prototype.positionGuideElement = function (element, guide) {
        element.style.left = guide.orientation === 'vertical'
            ? (guide.position * this.zoom - 7) + 'px' : '0px';
        element.style.top = guide.orientation === 'horizontal'
            ? (guide.position * this.zoom - 7) + 'px' : '0px';
        element.setAttribute('aria-valuenow', String(guide.position));
        element.setAttribute('aria-label',
            (guide.orientation === 'vertical' ? 'Vertical guide at column boundary ' : 'Horizontal guide at row boundary ') +
            guide.position + '. Drag to move; double-click or double-tap to delete.');
    };

    PixelArtStudio.prototype.renderGuides = function () {
        if (!this.guideLayer) return;
        this.normalizeGuidePositions();
        this.guideLayer.style.width = (this.width * this.zoom) + 'px';
        this.guideLayer.style.height = (this.height * this.zoom) + 'px';
        U.clearChildren(this.guideLayer);
        var self = this;
        this.guides.forEach(function (guide) {
            var line = document.createElement('button');
            line.type = 'button';
            line.className = 'guide-line guide-line-' + guide.orientation;
            line.dataset.guideId = String(guide.id);
            line.setAttribute('role', 'slider');
            line.setAttribute('aria-orientation', guide.orientation);
            line.setAttribute('aria-valuemin', '1');
            line.setAttribute('aria-valuemax', String(
                (guide.orientation === 'vertical' ? self.width : self.height) - 1
            ));
            line.setAttribute('tabindex', '0');
            self.positionGuideElement(line, guide);
            line.addEventListener('pointerdown', function (e) {
                if (e.button !== 0 && e.pointerType !== 'touch') return;
                e.preventDefault();
                e.stopPropagation();
                if (self.guidesLocked) return;
                var pointerBoundary = self._guideBoundaryAt(e.clientX, e.clientY, guide.orientation);
                self.guideDragState = {
                    pointerId: e.pointerId,
                    guideId: guide.id,
                    orientation: guide.orientation,
                    originalPosition: guide.position,
                    offset: guide.position - (pointerBoundary == null ? guide.position : pointerBoundary),
                    moved: false
                };
                line.classList.add('is-dragging');
                try { line.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
            });
            line.addEventListener('pointermove', function (e) {
                var state = self.guideDragState;
                if (!state || state.pointerId !== e.pointerId || state.guideId !== guide.id) return;
                var boundary = self._guideBoundaryAt(e.clientX, e.clientY, state.orientation);
                if (boundary == null) return;
                var previous = guide.position;
                if (self.setGuidePosition(guide.id, boundary + state.offset)) state.moved = true;
                if (guide.position !== previous) state.moved = true;
            });
            line.addEventListener('pointerup', function (e) {
                self.finishGuideDrag(e, false, line);
            });
            line.addEventListener('pointercancel', function (e) {
                self.finishGuideDrag(e, true, line);
            });
            line.addEventListener('dblclick', function (e) {
                e.preventDefault();
                e.stopPropagation();
                self.deleteGuide(guide.id);
            });
            line.addEventListener('keydown', function (e) {
                var delta = 0;
                if (guide.orientation === 'vertical') {
                    if (e.key === 'ArrowLeft') delta = -1;
                    if (e.key === 'ArrowRight') delta = 1;
                } else {
                    if (e.key === 'ArrowUp') delta = -1;
                    if (e.key === 'ArrowDown') delta = 1;
                }
                if (self.guidesLocked && (delta || e.key === 'Delete' || e.key === 'Del' || e.key === 'Backspace')) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
                if (delta) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (self.setGuidePosition(guide.id, guide.position + delta)) self.saveState();
                    return;
                }
                if (e.key === 'Delete' || e.key === 'Del' || e.key === 'Backspace') {
                    e.preventDefault();
                    e.stopPropagation();
                    self.deleteGuide(guide.id);
                }
            });
            self.guideLayer.appendChild(line);
        });
        this.drawRulers();
        this.updateGuidesMenu();
    };

    PixelArtStudio.prototype.finishGuideDrag = function (e, cancelled, line) {
        var state = this.guideDragState;
        if (!state || state.pointerId !== e.pointerId) return;
        this.guideDragState = null;
        line.classList.remove('is-dragging');
        var guide = this.guides.find(function (item) { return item.id === state.guideId; });
        if (cancelled) {
            if (guide) this.setGuidePosition(guide.id, state.originalPosition);
            return;
        }
        if (!state.moved) {
            var now = Date.now();
            var last = this.lastGuideTap;
            var doubleTapWindow = e.pointerType === 'touch' ? 360 : 320;
            var close = last && last.id === state.guideId && last.pointerType === e.pointerType &&
                now - last.time <= doubleTapWindow &&
                Math.hypot(e.clientX - last.x, e.clientY - last.y) <= 32;
            if (close) {
                this.lastGuideTap = null;
                this.deleteGuide(state.guideId);
            } else {
                this.lastGuideTap = {
                    id: state.guideId,
                    pointerType: e.pointerType,
                    time: now,
                    x: e.clientX,
                    y: e.clientY
                };
            }
            return;
        }
        this.lastGuideTap = null;
        this.saveState();
    };

    PixelArtStudio.prototype.deleteGuide = function (guideId) {
        if (this.guidesLocked) return;
        var previousLength = this.guides.length;
        this.guides = this.guides.filter(function (guide) { return guide.id !== guideId; });
        if (this.guides.length === previousLength) return;
        this.lastGuideTap = null;
        this.renderGuides();
        this.saveState();
        this.showToast('Guide deleted', 'info');
    };

    PixelArtStudio.prototype.setGuidesHidden = function (hidden) {
        this.guidesHidden = !!hidden;
        if (this.guideLayer) this.guideLayer.style.display = this.guidesHidden ? 'none' : '';
        this.drawRulers();
        this.updateGuidesMenu();
    };

    PixelArtStudio.prototype.setGuidesLocked = function (locked) {
        this.guidesLocked = !!locked;
        if (this.guideLayer) this.guideLayer.classList.toggle('guides-locked', this.guidesLocked);
        this.updateGuidesMenu();
    };

    PixelArtStudio.prototype.setGuideCreationDisabled = function (disabled) {
        this.guideCreationDisabled = !!disabled;
        this.updateGuidesMenu();
    };
