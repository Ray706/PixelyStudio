/* Pixely Studio: ui toasts keys. Part 56 of 58; load order matters. */
'use strict';

    // ============================================================
    //  FULLSCREEN
    // ============================================================

    PixelArtStudio.prototype.toggleFullscreen = function () {
        var doc = document;
        var el = document.documentElement;
        if (!doc.fullscreenElement && !doc.webkitFullscreenElement && !doc.msFullscreenElement) {
            if (el.requestFullscreen) el.requestFullscreen();
            else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
            else if (el.msRequestFullscreen) el.msRequestFullscreen();
        } else {
            if (doc.exitFullscreen) doc.exitFullscreen();
            else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
            else if (doc.msExitFullscreen) doc.msExitFullscreen();
        }
    };

    PixelArtStudio.prototype.togglePanels = function () {
        var app = U.$('.studio-container');
        var button = U.$('#panels-toggle');
        if (!app) return;
        var hidden = app.classList.toggle('panels-hidden');
        if (button) {
            button.setAttribute('aria-pressed', String(hidden));
            button.setAttribute('aria-label', hidden ? 'Show panels' : 'Hide panels');
            button.title = hidden ? 'Show panels' : 'Hide panels';
        }
        this.syncMobileDrawerAccessibility();
        this.showToast(hidden ? 'Panels hidden' : 'Panels shown', 'info');
    };

    // ============================================================
    //  DRAG & DROP
    // ============================================================

    PixelArtStudio.prototype.setupDragAndDrop = function () {
        var self = this;
        var area = U.$('#canvas-area');
        if (!area) return;
        area.addEventListener('dragover', function (e) {
            e.preventDefault();
            area.classList.add('drag-over');
        });
        area.addEventListener('dragleave', function () {
            area.classList.remove('drag-over');
        });
        area.addEventListener('drop', function (e) {
            e.preventDefault();
            area.classList.remove('drag-over');
            var files = e.dataTransfer.files;
            if (!files || !files.length) return;
            var file = files[0];
            var fileName = String(file.name || '');
            var fileType = String(file.type || '').toLowerCase();
            var imageByName = /\.(?:png|jpe?g|gif|webp|bmp|svg)$/i.test(fileName);
            if (/^image\//.test(fileType) || imageByName) {
                self.beginImageImport(file);
                return;
            }

            var isJson = /\.json$/i.test(fileName) || fileType === 'application/json';
            var isPaletteText = /\.(?:pal|gpl)$/i.test(fileName) ||
                fileType === 'text/plain' || fileType === 'application/octet-stream';
            if (isJson || isPaletteText) {
                U.readFileAsText(file).then(function (text) {
                    // JSON is shared by project and palette imports. Detect a
                    // palette first so dragging an exported Palette JSON onto
                    // the canvas does not route it into the project loader.
                    var palette = PP.autoParse(text, fileName.replace(/\.[^.]+$/, '') || 'Imported Palette');
                    if (palette) {
                        self.addImportedPalette(palette);
                        return;
                    }
                    if (isJson) {
                        try { self.loadProject(JSON.parse(text)); } catch (e) { self.showToast('Invalid project file', 'error'); }
                    } else {
                        self.showToast('Could not parse palette', 'error');
                    }
                }).catch(function () {
                    self.showToast(isJson ? 'Failed to read project file' : 'Failed to read palette file', 'error');
                });
            }
        });
    };

    // ============================================================
    //  TOAST
    // ============================================================

    PixelArtStudio.prototype.showToast = function (message, type) {
        var container = U.$('#toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.setAttribute('aria-live', 'polite');
            container.setAttribute('aria-atomic', 'true');
            document.body.appendChild(container);
        }
        var toast = document.createElement('div');
        toast.className = 'toast ' + (type || 'info');
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(function () {
            toast.classList.add('fade-out');
            setTimeout(function () {
                if (toast.parentNode) toast.parentNode.removeChild(toast);
            }, 250);
        }, 2500);
    };

    // ============================================================
    //  KEYBOARD SHORTCUTS
    // ============================================================

    PixelArtStudio.prototype.handleKeyboard = function (e) {
        if (e.key === 'Escape' && this.paletteContext) {
            this.closePaletteContextMenu();
            return;
        }
        if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && /^[1-9]$/.test(e.key)) {
            if (this.jumpToBookmarkedFrame(parseInt(e.key, 10) - 1)) {
                e.preventDefault();
                return;
            }
        }
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
            if (e.key === 'Escape') { e.target.blur(); }
            return;
        }
        var key = e.key.toLowerCase();
        var ctrl = e.ctrlKey || e.metaKey;
        if (ctrl && !e.altKey && (key === 'm' || key === 'h')) {
            if (e.target.isContentEditable || U.$('.modal.show')) return;
            e.preventDefault();
            if (e.repeat) return;
            if (key === 'm') {
                if (e.shiftKey) this.addLayer(); else this.addFrame();
            } else {
                if (e.shiftKey) this.deleteLayer(); else this.deleteFrame();
            }
            return;
        }
        if (ctrl && e.shiftKey && key === 'r') {
            e.preventDefault();
            this.repeatOperation();
            return;
        }
        if (e.key === 'Escape') {
            var open = U.$('.modal.show');
            if (open) {
                if (open.id === 'import-options-modal') this.cancelPendingImageImport();
                else if (open.id === 'open-options-modal') this.cancelPendingImageOpen();
                else if (open.id === 'import-spritesheet-yaml-modal') this.cancelSpriteSheetYamlImport();
                else if (open.id === 'import-spritesheet-grid-modal') this.cancelSpriteSheetGridImport();
                else if (open.id === 'rename-layer-modal') this.cancelLayerRename();
                else this.closeModal(open.id);
                return;
            }
            this.deselect();
            return;
        }
        if (e.key === '?' || (e.shiftKey && e.key === '/')) {
            this.openModal('shortcuts-modal');
            e.preventDefault();
            return;
        }
        if (ctrl) {
            switch (key) {
                case 'z': e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); return;
                case 'y': e.preventDefault(); this.redo(); return;
                case 's':
                    e.preventDefault();
                    this.saveToLocalStorage().then(function (saved) {
                        if (saved) this.showToast('Project saved', 'success');
                    }.bind(this));
                    return;
                case 'n': e.preventDefault(); this.openModal('new-project-modal'); return;
                case 'e': e.preventDefault(); this.openModal('export-modal'); return;
                case 'a': e.preventDefault(); this.selectAll(); return;
                case 'c': e.preventDefault(); this.copySelection(); return;
                case 'x': e.preventDefault(); this.cutSelection(); return;
                case 'v': e.preventDefault(); this.pasteSelection(); return;
                case '=':
                case '+': e.preventDefault(); this.zoomIn(); return;
                case '-': e.preventDefault(); this.zoomOut(); return;
                case '0': e.preventDefault(); this.zoomFit(); return;
            }
            return;
        }
        switch (key) {
            case 'p': this.selectTool('pencil'); break;
            case 'e': this.selectTool('eraser'); break;
            case 'g': this.selectTool('bucket'); break;
            case 'i': this.selectTool('eyedropper'); break;
            case 'd': this.selectTool('color-picker'); break;
            case 'l': this.selectTool('line'); break;
            case 'r': this.selectTool('rectangle'); break;
            case 'c': this.selectTool('circle'); break;
            case 's': this.selectTool('select'); break;
            case 'w': this.selectTool('magic-wand'); break;
            case 't': this.selectTool('text'); break;
            case 'm': this.selectTool('move'); break;
            case 'h': this.selectTool('pan'); break;
            case 'z': this.selectTool('marquee-zoom'); break;
            case 'x': this.swapColors(); break;
            case ' ': e.preventDefault(); this.togglePlayback(); break;
            case '`': this.toggleGrid(); break;
            case 'delete':
            case 'del':
                if (this.selection) { e.preventDefault(); this.clearSelectionPixels(); }
                else if (e.shiftKey) { e.preventDefault(); this.clearCanvas(); }
                break;
            case 'insert':
                if (this.selection) { e.preventDefault(); this.fillSelectionOrLayer(); }
                break;
        }
    };
