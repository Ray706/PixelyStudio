/* Pixely Studio: menus. Part 13 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.setupMenuDropdowns = function () {
        var self = this;
        var menus = PixelArtStudio.MENUS;
        var menuBar = U.$('.menu-bar');
        U.$$('.menu-item').forEach(function (item) {
            var menuKey = item.dataset.menu;
            var dropdown = item.querySelector('.menu-dropdown');
            var btn = item.querySelector('.menu-btn');
            if (!dropdown || !btn || !menus[menuKey]) return;

            // a11y: aria-haspopup + aria-expanded
            btn.setAttribute('aria-haspopup', 'true');
            btn.setAttribute('aria-expanded', 'false');

            U.clearChildren(dropdown);
            dropdown.setAttribute('tabindex', '-1');
            var renderMenuEntries = function (container, entries, path) {
                entries.forEach(function (entry, entryIndex) {
                    if (entry === 'sep') {
                        container.appendChild(document.createElement('hr'));
                        return;
                    }
                    var id = menuKey + '-menu-item-' + path.concat(entryIndex).join('-');
                    if (entry.submenu) {
                        var submenuItem = document.createElement('div');
                        submenuItem.className = 'menu-submenu-item';
                        var submenuButton = document.createElement('button');
                        submenuButton.type = 'button';
                        submenuButton.className = 'menu-submenu-toggle';
                        submenuButton.setAttribute('role', 'menuitem');
                        submenuButton.setAttribute('aria-haspopup', 'true');
                        submenuButton.setAttribute('aria-expanded', 'false');
                        submenuButton.id = id;
                        if (entry.icon) {
                            var submenuIcon = document.createElement('i');
                            submenuIcon.className = 'fas ' + entry.icon;
                            submenuIcon.setAttribute('aria-hidden', 'true');
                            submenuButton.appendChild(submenuIcon);
                        }
                        var submenuLabel = document.createElement('span');
                        submenuLabel.textContent = entry.label;
                        submenuButton.appendChild(submenuLabel);
                        var submenu = document.createElement('div');
                        submenu.className = 'menu-submenu';
                        submenu.setAttribute('role', 'menu');
                        submenu.setAttribute('aria-label', entry.label);
                        submenuItem.appendChild(submenuButton);
                        submenuItem.appendChild(submenu);
                        submenuButton.addEventListener('click', function (e) {
                            e.stopPropagation();
                            var wasOpen = submenuItem.classList.contains('open');
                            Array.prototype.forEach.call(
                                submenuItem.parentElement.children,
                                function (sibling) {
                                    if (sibling !== submenuItem && sibling.classList) {
                                        sibling.classList.remove('open');
                                        var siblingButton = sibling.querySelector('.menu-submenu-toggle');
                                        if (siblingButton) siblingButton.setAttribute('aria-expanded', 'false');
                                    }
                                }
                            );
                            submenuItem.classList.toggle('open', !wasOpen);
                            submenuButton.setAttribute('aria-expanded', String(!wasOpen));
                            if (!wasOpen) {
                                var firstItem = submenu.querySelector('[role="menuitem"]');
                                if (firstItem) firstItem.focus();
                            }
                        });
                        submenuButton.addEventListener('keydown', function (e) {
                            if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                submenuButton.click();
                            } else if (e.key === 'Escape') {
                                e.preventDefault();
                                self.closeMenuDropdowns();
                                btn.focus();
                            }
                        });
                        renderMenuEntries(submenu, entry.submenu, path.concat(entryIndex));
                        container.appendChild(submenuItem);
                        return;
                    }
                    var b = document.createElement('button');
                    b.type = 'button';
                    b.setAttribute('role', 'menuitem');
                    b.id = id;
                    if (entry.action && entry.action.indexOf('guide:') === 0) {
                        b.dataset.guideAction = entry.action;
                    }
                    if (entry.action && entry.action.indexOf('editorView:') === 0) {
                        b.dataset.editorView = entry.action.substring('editorView:'.length);
                    }
                    if (entry.icon) {
                        var i = document.createElement('i');
                        i.className = 'fas ' + entry.icon;
                        i.setAttribute('aria-hidden', 'true');
                        b.appendChild(i);
                    }
                    var label = document.createElement('span');
                    label.textContent = entry.label;
                    b.appendChild(label);
                    if (entry.shortcut) {
                        var s = document.createElement('span');
                        s.className = 'menu-shortcut';
                        s.textContent = entry.shortcut;
                        b.appendChild(s);
                    }
                    b.addEventListener('click', function () {
                        self.closeMenuDropdowns();
                        self.handleMenuAction(entry.action);
                    });
                    b.addEventListener('focus', function () {
                        dropdown.setAttribute('aria-activedescendant', b.id);
                    });
                    b.addEventListener('keydown', function (e) {
                        var menu = b.closest('.menu-submenu') || dropdown;
                        var items = Array.prototype.slice.call(menu.querySelectorAll(':scope > [role="menuitem"], :scope > .menu-submenu-item > [role="menuitem"]'))
                            .filter(function (item) { return !item.hidden && !item.disabled; });
                        var current = items.indexOf(b);
                        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                            e.preventDefault();
                            var delta = e.key === 'ArrowDown' ? 1 : -1;
                            var next = items.length ? (current + delta + items.length) % items.length : -1;
                            if (next >= 0) items[next].focus();
                        } else if (e.key === 'ArrowLeft' && b.closest('.menu-submenu')) {
                            e.preventDefault();
                            var parent = b.closest('.menu-submenu-item');
                            var parentButton = parent && parent.querySelector('.menu-submenu-toggle');
                            if (parentButton) {
                                parent.classList.remove('open');
                                parentButton.setAttribute('aria-expanded', 'false');
                                parentButton.focus();
                            }
                        } else if (e.key === 'Home' || e.key === 'End') {
                            e.preventDefault();
                            if (items.length) items[e.key === 'Home' ? 0 : items.length - 1].focus();
                        } else if (e.key === 'Escape') {
                            e.preventDefault();
                            self.closeMenuDropdowns();
                            btn.focus();
                        }
                    });
                    container.appendChild(b);
                });
            };
            renderMenuEntries(dropdown, menus[menuKey], []);
            if (menuKey === 'guides') self.updateGuidesMenu();

            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                var wasOpen = item.classList.contains('open');
                self.closeMenuDropdowns();
                if (!wasOpen) {
                    item.classList.add('open');
                    btn.setAttribute('aria-expanded', 'true');
                }
            });
            btn.addEventListener('keydown', function (e) {
                if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                e.preventDefault();
                if (!item.classList.contains('open')) {
                    self.closeMenuDropdowns();
                    item.classList.add('open');
                    btn.setAttribute('aria-expanded', 'true');
                }
                var items = Array.prototype.slice.call(dropdown.querySelectorAll('[role="menuitem"]'))
                    .filter(function (item) { return !item.hidden && !item.disabled; });
                if (items.length) items[e.key === 'ArrowUp' ? items.length - 1 : 0].focus();
            });
        });

        // Keep pointer events inside the menu bar from reaching the global
        // outside-click closer. This is important for touch-generated events,
        // which can otherwise close a menu between pointerdown and click.
        if (menuBar) {
            menuBar.addEventListener('pointerdown', function (e) {
                e.stopPropagation();
            });
        }
        document.addEventListener('click', function (e) {
            if (!e.target.closest || !e.target.closest('.menu-bar')) {
                self.closeMenuDropdowns();
            }
        });
        document.addEventListener('pointerdown', function (e) {
            if (!e.target.closest || !e.target.closest('.menu-bar')) {
                self.closeMenuDropdowns();
            }
        });
    };

    PixelArtStudio.prototype.closeMenuDropdowns = function () {
        U.$$('.menu-item').forEach(function (x) {
            x.classList.remove('open');
            var b = x.querySelector('.menu-btn');
            if (b) b.setAttribute('aria-expanded', 'false');
        });
        U.$$('.menu-submenu-item').forEach(function (x) {
            x.classList.remove('open');
            var b = x.querySelector('.menu-submenu-toggle');
            if (b) b.setAttribute('aria-expanded', 'false');
        });
    };

    PixelArtStudio.prototype.handleMenuAction = function (action) {
        if (action === 'newProject') return this.openModal('new-project-modal');
        if (action === 'openImport') return this.openModal('import-modal');
        if (action === 'about') return this.openAboutModal();
        if (action === 'renameProject') return this.renameProject();
        if (action === 'save') {
            return this.saveToLocalStorage().then(function (saved) {
                if (saved) this.showToast('Project saved', 'success');
            }.bind(this));
        }
        if (action === 'export') return this.openExport('image', 'png');
        if (action === 'autoCrop') return this.autoCropCanvas();
        if (action === 'resize') return this.openResizeModal();
        if (action === 'scale') return this.applyTransform('scale');
        if (action === 'recent') return this.showRecentProjects();
        if (action === 'undo') return this.undo();
        if (action === 'redo') return this.redo();
        if (action === 'repeatOperation') return this.repeatOperation();
        if (action === 'effectsStack') return this.openEffectsStackModal();
        if (action === 'copy') return this.copySelection();
        if (action === 'cut') return this.cutSelection();
        if (action === 'paste') return this.pasteSelection();
        if (action === 'fill') return this.fillSelectionOrLayer();
        if (action === 'history') return this.openHistoryModal();
        if (action === 'clear') return this.clearCanvas();
        if (action === 'replaceColor') return this.openReplaceColorModal();
        if (action === 'selectAll') return this.selectAll();
        if (action === 'selectForegroundColor') return this.selectPixelsOfPrimaryColor();
        if (action === 'deselect') return this.deselect();
        if (action === 'swapColors') return this.swapColors();
        if (action.indexOf('guide:') === 0) return this.handleGuideMenuAction(action.substring(6));
        if (action === 'toggleGrid') return this.toggleGrid();
        if (action === 'toggleOnionSkin') return this.toggleOnionSkin();
        if (action.indexOf('editorView:') === 0) return this.setEditorMode(action.substring('editorView:'.length));
        if (action === 'zoomIn') return this.zoomIn();
        if (action === 'zoomOut') return this.zoomOut();
        if (action === 'zoomFit') return this.zoomFit();
        if (action === 'actualSize') { this.zoom = ACTUAL_SIZE_ZOOM; return this.updateCanvasSize(); }
        if (action === 'fullscreen') return this.toggleFullscreen();
        if (action === 'tilemap') return this.exportTileMap();
        if (action === 'togglePlayback') return this.togglePlayback();
        if (action === 'addFrame') return this.addFrame();
        if (action === 'duplicateFrame') return this.duplicateFrame();
        if (action === 'deleteFrame') return this.deleteFrame();
        if (action === 'gotoFrame') return this.openGotoFrameModal();
        if (action === 'autoTween') return this.autoTween();
        if (action === 'reverseAnimation') return this.reverseAnimation();
        if (action === 'manageFrames') return this.openFrameManageModal();
        if (action === 'togglePreviewWindow') return this.toggleLoopPreview();
        if (action.indexOf('transform:') === 0) return this.applyTransform(action.substring(10));
        if (action.indexOf('panel:') === 0) return this.openPanelFromMenu(action.substring(6));
        if (action.indexOf('fx:') === 0) return this.applyEffect(action.substring(3));
        if (action.indexOf('exportTab:') === 0) {
            var parts = action.split(':');
            return this.openExport(parts[1], parts[2]);
        }
    };

    PixelArtStudio.prototype.openPanelFromMenu = function (panelName) {
        var sidebar = U.$('#right-sidebar');
        var panel = sidebar && sidebar.querySelector('.panel[data-panel-name="' + panelName + '"]');
        if (!panel) return;
        var tabs = sidebar.querySelectorAll('.panel-tab');
        Array.prototype.forEach.call(tabs, function (tab) {
            tab.classList.toggle('active', tab.dataset.panel === panelName);
        });
        U.$$('.panel-scroll .panel', sidebar).forEach(function (candidate) {
            candidate.classList.toggle('active', candidate === panel);
        });
        if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
            sidebar.classList.add('open');
            sidebar.setAttribute('aria-hidden', 'false');
            var mobileToggle = U.$('#mobile-colors-toggle');
            if (mobileToggle) mobileToggle.setAttribute('aria-expanded', 'true');
        }
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        this.showPanelFirstUseTip(panelName);
    };

    PixelArtStudio.prototype.openExport = function (tab, fmt) {
        U.$$('.export-tab').forEach(function (t) {
            t.classList.toggle('active', t.dataset.export === tab);
        });
        var ssGroup = U.$('#spritesheet-cols-group');
        if (ssGroup) ssGroup.style.display = (tab === 'spritesheet') ? '' : 'none';
        if (fmt) this.setSelect(U.$('#export-format'), fmt);
        this.updateSvgExportModeVisibility((U.$('#export-format') || {}).value);
        this.openModal('export-modal');
    };

    PixelArtStudio.prototype.updateSvgExportModeVisibility = function (format) {
        var group = U.$('#svg-export-mode-group');
        if (group) group.style.display = format === 'svg' ? '' : 'none';
    };

    PixelArtStudio.prototype.openResizeModal = function () {
        U.$('#resize-width').value = this.width;
        U.$('#resize-height').value = this.height;
        this.openModal('resize-modal');
    };

    // ============================================================
    //  POINTER EVENTS (mouse + touch + pen)
    // ============================================================

    PixelArtStudio.prototype.getCanvasPos = function (e) {
        var surface = this.getPointerSurface(e);
        var rect = surface.getBoundingClientRect();
        if (this.editorMode === 'spritesheet' && surface.id === 'sprite-sheet-canvas') {
            var layout = this.getSpriteSheetLayout();
            var sheetX = U.clamp((e.clientX - rect.left) * layout.width / Math.max(1, rect.width), 0, layout.width - 0.000001);
            var sheetY = U.clamp((e.clientY - rect.top) * layout.height / Math.max(1, rect.height), 0, layout.height - 0.000001);
            var col = Math.floor(sheetX / this.width);
            var row = Math.floor(sheetY / this.height);
            var frameIndex = row * layout.cols + col;
            if (this.canvasGestureTarget && (this.isShapeTool(this.currentTool) || this.currentTool === 'move')) {
                frameIndex = this.canvasGestureTarget.frameIndex;
                return {
                    x: U.clamp(Math.floor(sheetX - this.canvasGestureTarget.col * this.width), 0, this.width - 1),
                    y: U.clamp(Math.floor(sheetY - this.canvasGestureTarget.row * this.height), 0, this.height - 1),
                    frameIndex: frameIndex
                };
            }
            if (frameIndex >= this.frames.length) return { x: -1, y: -1, frameIndex: -1 };
            return {
                x: Math.floor(sheetX % this.width),
                y: Math.floor(sheetY % this.height),
                frameIndex: frameIndex, col: col, row: row
            };
        }
        if (this.editorMode === 'grid3x3' && surface.classList && surface.classList.contains('grid-board-cell')) {
            var cell = parseInt(surface.dataset.gridCell, 10);
            var targetFrame = this.getFrameIndexById(this.gridPlacements[cell]);
            if (targetFrame < 0) return { x: -1, y: -1, frameIndex: -1, cellIndex: cell };
            var gridX = U.clamp(e.clientX - rect.left, 0, Math.max(0, rect.width - 0.000001));
            var gridY = U.clamp(e.clientY - rect.top, 0, Math.max(0, rect.height - 0.000001));
            return {
                x: Math.min(this.width - 1, Math.floor(gridX * this.width / Math.max(1, rect.width))),
                y: Math.min(this.height - 1, Math.floor(gridY * this.height / Math.max(1, rect.height))),
                frameIndex: targetFrame, cellIndex: cell
            };
        }
        var section = this.viewSection || { x: 0, y: 0, w: this.width, h: this.height };
        var localX = U.clamp(e.clientX - rect.left, 0, Math.max(0, rect.width - 0.000001));
        var localY = U.clamp(e.clientY - rect.top, 0, Math.max(0, rect.height - 0.000001));
        return {
            x: Math.min(this.width - 1, section.x + Math.floor(localX / this.zoom)),
            y: Math.min(this.height - 1, section.y + Math.floor(localY / this.zoom)),
            frameIndex: this.currentFrame
        };
    };

    PixelArtStudio.prototype.cancelPanZoomInteraction = function () {
        this.cancelLongPress();
        this.isDrawing = false;
        this.panStart = null;
        this.pinchStartDist = 0;
        this.marqueeZoomRect = null;
        this.layerSnapshotOnDrawStart = null;
        this.selectionBuffer = null;
        this.selectionBufferPos = null;
        this.moveDragState = null;
        this.clearOverlay();
        this.pointers.forEach(function (_, pointerId) {
            try {
                var surface = this.pointerSurfaces.get(pointerId) || this.canvas;
                if (surface.hasPointerCapture(pointerId)) surface.releasePointerCapture(pointerId);
            } catch (err) { /* pointer may already have been released */ }
        }, this);
        this.pointers.clear();
        this.pointerSurfaces.clear();
        this.canvasGestureTarget = null;
    };
