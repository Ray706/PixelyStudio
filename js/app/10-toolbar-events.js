/* Pixely Studio: toolbar events. Part 10 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.setupCanvasPointerEvents = function () {
        var self = this;
        if (!this.canvas) return;
        this.canvas.addEventListener('pointerdown', function (e) {
            self.pointerSurfaces.set(e.pointerId, self.canvas);
            // The drawing surface is inside a scrollable viewport. Letting a
            // focusable canvas receive the browser's default pointer focus
            // can scroll the viewport to reveal the focused element, which
            // looks like the canvas jumps when the bottom row is tapped.
            // Pointer Events remain active after preventing this default, and
            // keyboard users can still focus the canvas with Tab.
            e.preventDefault();
            self.onPointerDown(e);
        });
        this.canvas.addEventListener('pointermove', function (e) { self.onPointerMove(e); });
        this.canvas.addEventListener('pointerup', function (e) { self.onPointerUp(e); self.pointerSurfaces.delete(e.pointerId); });
        this.canvas.addEventListener('pointercancel', function (e) { self.onPointerUp(e); self.pointerSurfaces.delete(e.pointerId); });
        this.canvas.addEventListener('pointerleave', function () { /* keep drawing via capture */ });
        this.canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        this.canvas.addEventListener('wheel', function (e) { self.onWheel(e); }, { passive: false });
    };

    PixelArtStudio.prototype.setupToolbarButtons = function () {
        var self = this;
        this.bind('zoom-in', 'click', function () { self.zoomIn(); });
        this.bind('zoom-out', 'click', function () { self.zoomOut(); });
        this.bind('zoom-fit', 'click', function () { self.zoomFit(); });
        this.bind('zoom-100', 'click', function () { self.zoom = ACTUAL_SIZE_ZOOM; self.updateCanvasSize(); });
        this.bind('grid-toggle', 'click', function () { self.toggleGrid(); });
        this.bind('onion-skin', 'click', function () { self.toggleOnionSkin(); });
        this.bind('reference-toggle', 'click', function () { self.toggleReference(); });
        this.bind('reference-split-toggle', 'click', function () { self.toggleReferenceSplit(); });
        this.bind('reference-zoom', 'input', function (e) {
            self.setReferenceZoom(e.target.value);
        });
        var splitter = U.$('#reference-splitter');
        if (splitter) {
            splitter.addEventListener('pointerdown', function (e) {
                splitter.setPointerCapture(e.pointerId);
                self.referenceSplitterDragging = true;
            });
            splitter.addEventListener('pointermove', function (e) {
                if (!self.referenceSplitterDragging) return;
                var layout = U.$('#split-reference-layout');
                if (!layout) return;
                var rect = layout.getBoundingClientRect();
                self.setReferenceSplitter(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100);
            });
            splitter.addEventListener('pointerup', function () {
                self.referenceSplitterDragging = false;
                self.persistReferenceSplitSettings();
            });
            splitter.addEventListener('pointercancel', function () {
                self.referenceSplitterDragging = false;
            });
            splitter.addEventListener('keydown', function (e) {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                e.preventDefault();
                self.setReferenceSplitter(self.referenceSplitter + (e.key === 'ArrowRight' ? 2 : -2));
                self.persistReferenceSplitSettings();
            });
        }
        var referenceSplitCanvas = this.referenceSplitCanvas;
        if (referenceSplitCanvas) {
            referenceSplitCanvas.addEventListener('pointerdown', function (e) {
                if (!self.referenceSplitMode) return;
                if (self.currentTool === 'eyedropper' || self.currentTool === 'color-picker') {
                    var rect = referenceSplitCanvas.getBoundingClientRect();
                    var x = Math.floor((e.clientX - rect.left) * referenceSplitCanvas.width / rect.width);
                    var y = Math.floor((e.clientY - rect.top) * referenceSplitCanvas.height / rect.height);
                    self.pickReferenceColor(x, y);
                    e.preventDefault();
                }
            });
        }
        var referencePane = U.$('#reference-split-pane');
        if (referencePane) {
            referencePane.addEventListener('pointerdown', function (e) {
                self.onReferencePointerDown(e);
            });
            referencePane.addEventListener('pointermove', function (e) {
                self.onReferencePointerMove(e);
            });
            referencePane.addEventListener('pointerup', function (e) {
                self.onReferencePointerUp(e);
            });
            referencePane.addEventListener('pointercancel', function (e) {
                self.onReferencePointerUp(e);
            });
        }
        this.bind('clear-canvas', 'click', function () { self.clearCanvas(); });
        this.bind('undo-btn', 'click', function () { self.undo(); });
        this.bind('redo-btn', 'click', function () { self.redo(); });
    };

    PixelArtStudio.prototype.setupTimelineControls = function () {
        var self = this;
        this.bind('play-pause', 'click', function () { self.togglePlayback(); });
        this.bind('stop', 'click', function () { self.stopAnimation(); });
        this.bind('prev-frame', 'click', function () { self.prevFrame(); });
        this.bind('next-frame', 'click', function () { self.nextFrame(); });
        this.bind('add-frame', 'click', function () { self.addFrame(); });
        this.bind('duplicate-frame', 'click', function () { self.duplicateFrame(); });
        this.bind('delete-frame', 'click', function () { self.deleteFrame(); });
        this.bind('tween-frames', 'click', function () { self.autoTween(); });
        this.bind('reverse-frames', 'click', function () { self.reverseAnimation(); });
        this.bind('onion-opacity', 'input', function (e) {
            self.onionSkinOpacity = parseInt(e.target.value, 10);
            self.updateOnionSkin();
        });
        this.bind('onion-frames', 'input', function (e) {
            self.onionSkinFrames = parseInt(e.target.value, 10);
            self.updateOnionSkin();
        });
        this.bind('fps-input', 'input', function (e) {
            self.fps = parseInt(e.target.value, 10) || 1;
            if (self.isPlaying) self.startAnimation();
        });
    };

    PixelArtStudio.prototype.setupLayerControls = function () {
        var self = this;
        this.bind('add-layer', 'click', function () { self.addLayer(); });
        this.bind('duplicate-layer', 'click', function () { self.duplicateLayer(); });
        this.bind('delete-layer', 'click', function () { self.deleteLayer(); });
        this.bind('merge-down', 'click', function () { self.mergeDown(); });
        this.bind('layer-up', 'click', function () { self.moveLayerUp(); });
        this.bind('layer-down', 'click', function () { self.moveLayerDown(); });

        var layersList = U.$('#layers-list');
        if (layersList) {
            var getLayerRow = function (target) {
                var row = target && target.closest ? target.closest('.layer') : null;
                return row && layersList.contains(row) ? row : null;
            };
            var isLayerControlTarget = function (target) {
                return target && target.closest &&
                    target.closest('.layer-visibility, .layer-opacity');
            };
            var getLayerIndex = function (row) {
                var idx = row ? parseInt(row.dataset.layer, 10) : NaN;
                return isFinite(idx) ? idx : -1;
            };

            // Delegate from the stable list container so a first tap can
            // re-render the rows without losing the second tap's state.
            layersList.addEventListener('pointerup', function (e) {
                if (e.pointerType !== 'touch' || isLayerControlTarget(e.target)) return;
                if (self.ignoreNextLayerTap) {
                    self.ignoreNextLayerTap = false;
                    self._lastLayerTap = null;
                    return;
                }
                var row = getLayerRow(e.target);
                var idx = getLayerIndex(row);
                if (idx < 0) return;
                var now = Date.now();
                var previousTap = self._lastLayerTap;
                if (previousTap && previousTap.idx === idx &&
                    now - previousTap.time <= 500) {
                    e.preventDefault();
                    self._lastLayerTap = null;
                    self._lastLayerClick = null;
                    self._suppressNextLayerClick = true;
                    self.renameLayer(idx);
                } else {
                    self._lastLayerTap = { idx: idx, time: now };
                }
            });
            layersList.addEventListener('click', function (e) {
                var row = getLayerRow(e.target);
                var idx = getLayerIndex(row);
                if (idx < 0) return;
                if (isLayerControlTarget(e.target)) {
                    self._lastLayerTap = null;
                    self._lastLayerClick = null;
                    if (self.currentLayer !== idx) {
                        self.currentLayer = idx;
                        self.saveState();
                        self.updateLayersList();
                    }
                    return;
                }
                if (self.suppressLayerClick) {
                    self.suppressLayerClick = false;
                    self._lastLayerClick = null;
                    return;
                }
                if (self._suppressNextLayerClick) {
                    self._suppressNextLayerClick = false;
                    self._lastLayerClick = null;
                    return;
                }
                var now = Date.now();
                var previousClick = self._lastLayerClick;
                if ((e.detail >= 2) || (previousClick && previousClick.idx === idx &&
                    now - previousClick.time <= 500)) {
                    e.preventDefault();
                    self._lastLayerClick = null;
                    self.renameLayer(idx);
                    return;
                }
                self._lastLayerClick = { idx: idx, time: now };
                if (self.currentLayer === idx) return;
                self.currentLayer = idx;
                self.saveState();
                self.updateLayersList();
            });
        }
    };

    PixelArtStudio.prototype.setupEffectControls = function () {
        var self = this;
        U.$$('.effect-btn').forEach(function (b) {
            b.addEventListener('click', function () { self.applyEffect(b.dataset.effect); });
        });
        U.$$('.transform-btn').forEach(function (b) {
            b.addEventListener('click', function () { self.applyTransform(b.dataset.transform); });
        });
    };

    PixelArtStudio.prototype.setupFilterControls = function () {
        var self = this;
        ['brightness', 'contrast', 'saturation', 'hue'].forEach(function (name) {
            var input = U.$('#' + name);
            var valEl = U.$('#' + name + '-val');
            if (input) input.addEventListener('input', function (e) {
                if (valEl) valEl.textContent = e.target.value;
            });
        });
        this.bind('apply-filters', 'click', function () { self.applyFilters(); });
        this.bind('reset-filters', 'click', function () { self.resetFilters(); });
    };

    PixelArtStudio.prototype.setupHeaderButtons = function () {
        var self = this;
        this.bind('shortcuts-btn', 'click', function () { self.openModal('shortcuts-modal'); });
        this.bind('fullscreen-btn', 'click', function () { self.toggleFullscreen(); });
        this.bind('panels-toggle', 'click', function () { self.togglePanels(); });
        this.bind('settings-btn', 'click', function () { self.openModal('settings-modal'); });
        this.bind('project-title', 'input', function (e) {
            self.projectTitle = e.target.value || 'Untitled Project';
        });
    };

    PixelArtStudio.prototype.setupMobileControls = function () {
        var self = this;
        var left = U.$('#left-sidebar');
        var right = U.$('#right-sidebar');
        var menuToggle = U.$('#mobile-menu-toggle');
        var colorsToggle = U.$('#mobile-colors-toggle');
        var setDrawer = function (drawer, open) {
            if (!drawer) return;
            drawer.classList.toggle('open', open);
            self.syncMobileDrawerAccessibility();
        };
        setDrawer(left, false);
        setDrawer(right, false);
        this.syncMobileDrawerAccessibility();
        if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
        if (colorsToggle) colorsToggle.setAttribute('aria-expanded', 'false');
        this.bind('mobile-menu-toggle', 'click', function () {
            var openLeft = left && left.classList.contains('open');
            var openRight = right && right.classList.contains('open');
            setDrawer(left, !openLeft && !openRight);
            setDrawer(right, false);
            if (menuToggle) menuToggle.setAttribute('aria-expanded', String(!openLeft && !openRight));
            if (colorsToggle) colorsToggle.setAttribute('aria-expanded', 'false');
        });
        // Mobile: open the right sidebar (colors / layers / effects / transform)
        this.bind('mobile-colors-toggle', 'click', function () {
            var openRight = right && right.classList.contains('open');
            setDrawer(left, false);
            setDrawer(right, !openRight);
            if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
            if (colorsToggle) colorsToggle.setAttribute('aria-expanded', String(!openRight));
        });
        document.addEventListener('pointerdown', function (e) {
            var target = e.target;
            var insideDrawer = (left && left.contains(target)) || (right && right.contains(target));
            var trigger = (menuToggle && menuToggle.contains(target)) || (colorsToggle && colorsToggle.contains(target));
            if (insideDrawer || trigger) return;
            var hadOpen = (left && left.classList.contains('open')) || (right && right.classList.contains('open'));
            if (!hadOpen) return;
            setDrawer(left, false);
            setDrawer(right, false);
            if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
            if (colorsToggle) colorsToggle.setAttribute('aria-expanded', 'false');
        });
        U.$$('.panel-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                var sidebar = tab.closest('.sidebar');
                if (!sidebar) return;
                U.$$('.panel-tab', sidebar).forEach(function (t) { t.classList.remove('active'); });
                tab.classList.add('active');
                var name = tab.dataset.panel;
                U.$$('.panel-scroll .panel', sidebar).forEach(function (p) {
                    p.classList.toggle('active', p.dataset.panelName === name);
                });
                self.showPanelFirstUseTip(name);
            });
        });
    };

    PixelArtStudio.prototype.showPanelFirstUseTip = function (panelName) {
        var tips = {
            tools: 'Choose a tool, then draw on the canvas.',
            brush: 'Adjust size, shape, and opacity for the active brush.',
            gradient: 'Set your stops, then apply a gradient to the active layer.',
            pattern: 'Pick a pattern and apply it to the active layer.',
            symmetry: 'Mirror strokes across an axis while you draw.',
            color: 'Pick a color or sample one from the canvas.',
            layers: 'Select a layer, adjust opacity, or drag to reorder it.',
            effects: 'Filters apply to the active layer and can be undone.',
            transforms: 'Flip, rotate, or resize the current layer, frame, or whole project.',
            filters: 'Preview adjustments before applying them.'
        };
        if (!tips[panelName]) return;
        var key = 'pixelcraft_tip_' + panelName;
        if (this.storage && this.storage.getItem(key)) return;
        if (this.storage) this.storage.setItem(key, '1');
        this.showToast(tips[panelName], 'info');
    };
