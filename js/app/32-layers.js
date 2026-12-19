/* Pixely Studio: layers. Part 32 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.duplicateLayer = function () {
        this.ensureFrameLayerConsistency();
        var self = this;
        var sourceIndex = this.currentLayer;
        var newLayer = {
            name: this.layers[sourceIndex].name + ' Copy',
            visible: true,
            opacity: 100,
            color: normalizeLayerColor(this.layers[sourceIndex].color)
        };
        var source = this.frames[this.currentFrame].canvases[sourceIndex];
        if (!source) {
            this.showToast('The selected layer is not present in this frame', 'warning');
            return;
        }
        var duplicatedCanvas = self.createLayerCanvas();
        duplicatedCanvas.getContext('2d').drawImage(source, 0, 0);
        this.saveState();
        this.layers.splice(this.currentLayer + 1, 0, newLayer);
        this.frames.forEach(function (frame) {
            frame.canvases.splice(sourceIndex + 1, 0, null);
        });
        this.frames[this.currentFrame].canvases[sourceIndex + 1] = duplicatedCanvas;
        this.currentLayer++;
        this.updateLayersList();
        this.compositeAllLayers();
        this.saveState();
        this.showToast('Layer duplicated', 'success');
    };

    PixelArtStudio.prototype.deleteLayer = function () {
        this.ensureFrameLayerConsistency();
        var activeFrame = this.frames[this.currentFrame];
        var activeLayerCount = activeFrame ? activeFrame.canvases.reduce(function (count, canvas) {
            return count + (canvas ? 1 : 0);
        }, 0) : 0;
        if (activeLayerCount <= 1) {
            this.showToast('Cannot delete the last layer in this frame', 'warning');
            return;
        }
        if (this.settings.confirmDeletions !== false && !window.confirm('Delete layer "' + this.layers[this.currentLayer].name + '"?')) return;
        // Keep a complete pre-delete snapshot so undo can restore the
        // affected frame and every other frame atomically.
        this.saveState();
        var deletedIndex = this.currentLayer;
        activeFrame.canvases[deletedIndex] = null;
        // Remove an unused global slot entirely; otherwise keep the layer
        // identity for frames that still use it.
        var stillUsed = this.frames.some(function (frame) {
            return !!(frame.canvases && frame.canvases[deletedIndex]);
        });
        if (!stillUsed) {
            this.layers.splice(deletedIndex, 1);
            this.frames.forEach(function (frame) {
                frame.canvases.splice(deletedIndex, 1);
            });
        }
        this.ensureFrameLayerConsistency();
        this.updateLayersList();
        this.compositeAllLayers();
        this.saveState();
        this.showToast('Layer deleted', 'success');
    };

    PixelArtStudio.prototype.mergeDown = function () {
        this.ensureFrameLayerConsistency();
        if (this.currentLayer === 0) { this.showToast('No layer below', 'warning'); return; }
        var lower = this.currentLayer - 1;
        var self = this;
        var activeFrame = this.frames[this.currentFrame];
        if (!activeFrame || !activeFrame.canvases[lower] || !activeFrame.canvases[this.currentLayer]) {
            this.showToast('The selected layers are not present in this frame', 'warning');
            return;
        }
        this.saveState();
        var ctx = activeFrame.canvases[lower].getContext('2d');
        ctx.save();
        ctx.globalAlpha = self.layers[self.currentLayer].opacity / 100;
        ctx.drawImage(activeFrame.canvases[self.currentLayer], 0, 0);
        ctx.restore();
        activeFrame.canvases[this.currentLayer] = null;
        this.currentLayer = lower;
        this.updateLayersList();
        this.compositeAllLayers();
        this.saveState();
        this.showToast('Merged down', 'success');
    };

    PixelArtStudio.prototype.moveLayerUp = function () {
        if (this.currentLayer >= this.layers.length - 1) return;
        this.swapLayers(this.currentLayer, this.currentLayer + 1);
        this.currentLayer++;
        this.updateLayersList();
        this.compositeAllLayers();
        this.saveState();
    };

    PixelArtStudio.prototype.moveLayerDown = function () {
        if (this.currentLayer <= 0) return;
        this.swapLayers(this.currentLayer, this.currentLayer - 1);
        this.currentLayer--;
        this.updateLayersList();
        this.compositeAllLayers();
        this.saveState();
    };

    PixelArtStudio.prototype.swapLayers = function (a, b) {
        this.ensureFrameLayerConsistency();
        var tmp = this.layers[a]; this.layers[a] = this.layers[b]; this.layers[b] = tmp;
        this.frames.forEach(function (frame) {
            var c = frame.canvases[a]; frame.canvases[a] = frame.canvases[b]; frame.canvases[b] = c;
        });
    };

    PixelArtStudio.prototype.getLayerDropIndex = function (clientX, clientY) {
        var container = U.$('#layers-list');
        if (!container) return null;
        var hovered = document.elementFromPoint(clientX, clientY);
        var row = hovered && hovered.closest ? hovered.closest('.layer') : null;
        if (row && container.contains(row)) {
            return parseInt(row.dataset.layer, 10);
        }
        var containerRect = container.getBoundingClientRect();
        if (clientX < containerRect.left || clientX > containerRect.right ||
            clientY < containerRect.top || clientY > containerRect.bottom) return null;
        var rows = U.$$('.layer', container);
        for (var i = 0; i < rows.length; i++) {
            var rect = rows[i].getBoundingClientRect();
            if (clientY < rect.top + rect.height / 2) {
                return parseInt(rows[i].dataset.layer, 10);
            }
        }
        return rows.length ? parseInt(rows[rows.length - 1].dataset.layer, 10) : null;
    };

    PixelArtStudio.prototype.clearLayerDragState = function () {
        var drag = this.layerDragState;
        if (drag && drag.longPressTimer) clearTimeout(drag.longPressTimer);
        var container = U.$('#layers-list');
        if (container) container.classList.remove('layer-dragging');
        U.$$('.layer.dragging, .layer.drop-target').forEach(function (layer) {
            layer.classList.remove('dragging', 'drop-target');
        });
        this.layerDragState = null;
    };

    PixelArtStudio.prototype.suppressNextLayerClick = function () {
        var self = this;
        this.suppressLayerClick = true;
        setTimeout(function () {
            self.suppressLayerClick = false;
        }, 400);
    };

    PixelArtStudio.prototype.beginLayerDrag = function (event, layerIndex, element) {
        if (event.button !== undefined && event.button !== 0) return;
        if (event.target && event.target.closest &&
            event.target.closest('.layer-visibility, .layer-opacity')) return;
        var container = U.$('#layers-list');
        if (!container) return;
        this.clearLayerDragState();
        var drag = this.layerDragState = {
            layerIndex: layerIndex,
            pointerId: event.pointerId,
            pointerType: event.pointerType,
            startX: event.clientX,
            startY: event.clientY,
            lastY: event.clientY,
            dropIndex: layerIndex,
            moved: false,
            reordering: event.pointerType !== 'touch',
            touchScrolling: false,
            longPressTimer: null
        };
        var self = this;
        if (event.pointerType === 'touch') {
            drag.longPressTimer = setTimeout(function () {
                if (self.layerDragState !== drag || drag.touchScrolling) return;
                drag.reordering = true;
                element.classList.add('dragging');
                container.classList.add('layer-dragging');
            }, 350);
        } else {
            element.classList.add('dragging');
            container.classList.add('layer-dragging');
        }
        if (element.setPointerCapture) element.setPointerCapture(event.pointerId);
    };

    PixelArtStudio.prototype.updateLayerDrag = function (event) {
        var drag = this.layerDragState;
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (drag.pointerType === 'touch' && !drag.reordering) {
            var touchDistance = Math.sqrt(
                Math.pow(event.clientX - drag.startX, 2) +
                Math.pow(event.clientY - drag.startY, 2)
            );
            if (touchDistance >= 5) {
                if (drag.longPressTimer) {
                    clearTimeout(drag.longPressTimer);
                    drag.longPressTimer = null;
                }
                drag.touchScrolling = true;
                drag.moved = true;
                var container = U.$('#layers-list');
                if (container) container.scrollTop -= event.clientY - drag.lastY;
                drag.lastY = event.clientY;
            }
            return;
        }
        var distance = Math.sqrt(
            Math.pow(event.clientX - drag.startX, 2) +
            Math.pow(event.clientY - drag.startY, 2)
        );
        if (!drag.moved && distance < 5) return;
        drag.moved = true;
        event.preventDefault();
        var dropIndex = this.getLayerDropIndex(event.clientX, event.clientY);
        if (dropIndex === null) return;
        drag.dropIndex = dropIndex;
        U.$$('.layer.drop-target').forEach(function (layer) {
            layer.classList.remove('drop-target');
        });
        var target = U.$('#layers-list .layer[data-layer="' + dropIndex + '"]');
        if (target) target.classList.add('drop-target');
    };

    PixelArtStudio.prototype.reorderLayer = function (from, to) {
        this.ensureFrameLayerConsistency();
        if (from < 0 || from >= this.layers.length || to < 0 || to >= this.layers.length ||
            from === to) return false;
        this.saveState();
        var layer = this.layers.splice(from, 1)[0];
        this.layers.splice(to, 0, layer);
        this.frames.forEach(function (frame) {
            var canvas = frame.canvases.splice(from, 1)[0];
            frame.canvases.splice(to, 0, canvas);
        });
        this.currentLayer = to;
        this.updateLayersList();
        this.compositeAllLayers();
        this.saveState();
        return true;
    };

    PixelArtStudio.prototype.endLayerDrag = function (event, cancelled) {
        var drag = this.layerDragState;
        if (!drag || drag.pointerId !== event.pointerId) return;
        var from = drag.layerIndex;
        var to = drag.dropIndex;
        var moved = drag.moved && drag.reordering && !cancelled;
        var touchScrolled = drag.touchScrolling;
        this.clearLayerDragState();
        if (touchScrolled) {
            this.ignoreNextLayerTap = true;
            this.suppressNextLayerClick();
            return;
        }
        if (!moved || to === from) return;
        if (this.reorderLayer(from, to)) {
            this.ignoreNextLayerTap = true;
            this.suppressNextLayerClick();
            this.showToast('Layer reordered', 'success');
        }
    };
