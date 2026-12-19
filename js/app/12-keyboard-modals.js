/* Pixely Studio: keyboard modals. Part 12 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.setupKeyboard = function () {
        var self = this;
        if (this._keyboardHandler) document.removeEventListener('keydown', this._keyboardHandler);
        this._keyboardHandler = function (e) {
            self.handleKeyboard(e);
            if (e.key === 'Escape') {
                self.closeMenuDropdowns();
                self.closeToolContextMenu();
            }
        };
        document.addEventListener('keydown', this._keyboardHandler);
    };

    PixelArtStudio.prototype.setupGlobalErrorHandling = function () {
        var self = this;
        window.addEventListener('error', function (e) {
            console.error('Global error:', e);
            self.showToast('An error occurred: ' + (e.message || 'unknown'), 'error');
        });
    };

    PixelArtStudio.prototype.setSelect = function (sel, val) {
        if (!sel) return;
        for (var i = 0; i < sel.options.length; i++) {
            if (sel.options[i].value === val) { sel.selectedIndex = i; return; }
        }
    };

    // ============================================================
    //  MODAL FOCUS MANAGEMENT (a11y)
    // ============================================================

    PixelArtStudio.prototype.openModal = function (id) {
        var m = U.$('#' + id);
        if (!m) return;
        if (id === 'settings-modal') this.applySettingsToUI();
        this.pauseMarchingAnts();
        var app = U.$('.studio-container');
        if (app) {
            app.setAttribute('aria-hidden', 'true');
            app.inert = true;
        }
        this._lastFocused = document.activeElement;
        m.classList.add('show');
        // Focus first focusable child
        var focusable = m.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusable) setTimeout(function () { focusable.focus(); }, 50);
        // Trap Tab
        var self = this;
        if (!m._tabTrapped) {
            m._tabTrapped = true;
            m.addEventListener('keydown', function (e) {
                if (e.key !== 'Tab') return;
                var f = m.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
                if (f.length === 0) return;
                var first = f[0], last = f[f.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault(); last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault(); first.focus();
                }
            });
        }
    };

    PixelArtStudio.prototype.closeModal = function (id) {
        var m = U.$('#' + id);
        if (!m) return;
        if (id === 'frame-manage-modal') {
            this.frameManageDraft = null;
            this.frameManageSelection = null;
            this.frameManageLastTap = null;
        }
        if (id === 'replace-color-modal') this.replaceColorSession = null;
        if (id === 'palette-shape-modal') {
            if (this.paletteShapeSession && !this.paletteShapeSession.applied &&
                this.paletteShapeSession.originalRanges) {
                this.paletteShapeRanges = this.clonePaletteShapeRanges(
                    this.paletteShapeSession.originalRanges
                );
            }
            this.paletteShapeSession = null;
        }
        m.classList.remove('show');
        if (!document.querySelector('.modal.show')) {
            var app = U.$('.studio-container');
            if (app) {
                app.removeAttribute('aria-hidden');
                app.inert = false;
            }
            this.resumeMarchingAnts();
        }
        if (this._lastFocused && typeof this._lastFocused.focus === 'function') {
            this._lastFocused.focus();
            this._lastFocused = null;
        }
    };

    PixelArtStudio.prototype.parseAboutYaml = function (text) {
        var data = { social: {} };
        var section = null;
        String(text || '').replace(/\r/g, '').split('\n').forEach(function (line) {
            if (!line.trim() || /^\s*#/.test(line)) return;
            var top = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
            if (top) {
                section = top[1];
                data[section] = top[2] ? parseYamlScalar(top[2]) : {};
                return;
            }
            var nested = line.match(/^\s+([A-Za-z][\w -]*):\s*(.*)$/);
            if (nested && data[section] && typeof data[section] === 'object') {
                data[section][nested[1].trim()] = parseYamlScalar(nested[2]);
            }
        });
        if (!data.social || typeof data.social !== 'object' || Array.isArray(data.social)) {
            data.social = {};
        }
        return data;
    };

    PixelArtStudio.prototype.renderAboutData = function (data) {
        var details = U.$('#about-details');
        if (!details) return;
        U.clearChildren(details);

        var appendDetail = function (label, value, href) {
            var row = document.createElement('p');
            row.className = 'about-detail';
            var name = document.createElement('span');
            name.className = 'about-detail-label';
            name.textContent = label;
            row.appendChild(name);
            if (href) {
                var link = document.createElement('a');
                link.href = href;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.textContent = value;
                row.appendChild(link);
            } else {
                var text = document.createElement('span');
                text.textContent = value;
                row.appendChild(text);
            }
            details.appendChild(row);
        };

        appendDetail('Version', String(data.version || 'Unknown'));
        appendDetail('Last changed', String(data.last_changed || 'Unknown'));
        if (data.web_version) {
            var webUrl = String(data.web_version);
            appendDetail('Web version', webUrl.replace(/^https?:\/\//i, ''), webUrl);
        }

        var socialNames = Object.keys(data.social || {});
        if (!socialNames.length) return;
        var heading = document.createElement('h4');
        heading.className = 'about-social-title';
        heading.textContent = 'Social media';
        details.appendChild(heading);
        var list = document.createElement('ul');
        list.className = 'about-social';
        socialNames.forEach(function (name) {
            var item = document.createElement('li');
            var link = document.createElement('a');
            link.href = String(data.social[name]);
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = name;
            item.appendChild(link);
            list.appendChild(item);
        });
        details.appendChild(list);
    };

    PixelArtStudio.prototype.openAboutModal = function () {
        this.openModal('about-modal');
        var details = U.$('#about-details');
        if (!details) return;
        if (this.aboutData) {
            this.renderAboutData(this.aboutData);
            return;
        }
        U.clearChildren(details);
        var loading = document.createElement('p');
        loading.className = 'modal-help';
        loading.textContent = 'Loading app information…';
        details.appendChild(loading);
        if (!this.aboutDataPromise) {
            var self = this;
            this.aboutDataPromise = fetch('about.yaml', { cache: 'no-store' })
                .then(function (response) {
                    if (!response.ok) throw new Error('About data request failed');
                    return response.text();
                })
                .then(function (text) {
                    self.aboutData = self.parseAboutYaml(text);
                    self.renderAboutData(self.aboutData);
                    return self.aboutData;
                })
                .catch(function (error) {
                    self.aboutDataPromise = null;
                    U.clearChildren(details);
                    var message = document.createElement('p');
                    message.className = 'modal-help';
                    message.textContent = 'Could not load app information.';
                    details.appendChild(message);
                    console.warn('About data unavailable:', error);
                    return null;
                });
        }
    };

    // ============================================================
    //  MENU DROPDOWNS
    // ============================================================

    // Shared menu/shortcut definitions (single source of truth)
    PixelArtStudio.MENUS = {
        file: [
            { label: 'New Project…', icon: 'fa-file', shortcut: 'Ctrl+N', action: 'newProject' },
            { label: 'Open / Import…', icon: 'fa-folder-open', action: 'openImport' },
            { label: 'Rename Project…', icon: 'fa-i-cursor', action: 'renameProject' },
            { label: 'Save Project', icon: 'fa-save', shortcut: 'Ctrl+S', action: 'save' },
            { label: 'Export Project…', icon: 'fa-download', shortcut: 'Ctrl+E', action: 'export' },
            'sep',
            { label: 'Auto-Crop Canvas', icon: 'fa-crop-alt', action: 'autoCrop' },
            { label: 'Resize Canvas…', icon: 'fa-expand', action: 'resize' },
            { label: 'Scale / Resample…', icon: 'fa-expand-arrows-alt', action: 'scale' },
            { label: 'Recent Projects', icon: 'fa-history', action: 'recent' },
            'sep',
            { label: 'About', icon: 'fa-info-circle', action: 'about' }
        ],
        edit: [
            { label: 'Undo', icon: 'fa-undo', shortcut: 'Ctrl+Z', action: 'undo' },
            { label: 'Redo', icon: 'fa-redo', shortcut: 'Ctrl+Y', action: 'redo' },
            { label: 'Repeat Operation', icon: 'fa-redo-alt', shortcut: 'Ctrl+Shift+R', action: 'repeatOperation' },
            { label: 'Effects Stack…', icon: 'fa-layer-group', action: 'effectsStack' },
            'sep',
            { label: 'Copy', icon: 'fa-copy', shortcut: 'Ctrl+C', action: 'copy' },
            { label: 'Cut', icon: 'fa-cut', shortcut: 'Ctrl+X', action: 'cut' },
            { label: 'Paste', icon: 'fa-paste', shortcut: 'Ctrl+V', action: 'paste' },
            { label: 'Fill', icon: 'fa-fill-drip', action: 'fill' },
            { label: 'History…', icon: 'fa-history', action: 'history' },
            'sep',
            { label: 'Clear', icon: 'fa-trash-alt', action: 'clear' },
            { label: 'Replace Image Color…', icon: 'fa-exchange-alt', action: 'replaceColor' },
            { label: 'Select All', icon: 'fa-vector-square', shortcut: 'Ctrl+A', action: 'selectAll' },
            { label: 'Select Foreground Color', icon: 'fa-eye-dropper', action: 'selectForegroundColor' },
            { label: 'Deselect', icon: 'fa-times', shortcut: 'Esc', action: 'deselect' },
            'sep',
            { label: 'Swap Colors', icon: 'fa-exchange-alt', shortcut: 'X', action: 'swapColors' }
        ],
        view: [
            { label: 'Toggle Grid', icon: 'fa-th', shortcut: '`', action: 'toggleGrid' },
            { label: 'Toggle Onion Skin', icon: 'fa-layer-group', action: 'toggleOnionSkin' },
            'sep',
            { label: 'Frames View', icon: 'fa-image', action: 'editorView:frames' },
            { label: 'Sprite Sheet View', icon: 'fa-th-large', action: 'editorView:spritesheet' },
            { label: '3×3 Grid View', icon: 'fa-th', action: 'editorView:grid3x3' },
            'sep',
            { label: 'Zoom In', icon: 'fa-search-plus', shortcut: 'Ctrl++', action: 'zoomIn' },
            { label: 'Zoom Out', icon: 'fa-search-minus', shortcut: 'Ctrl+-', action: 'zoomOut' },
            { label: 'Fit to View', icon: 'fa-expand-arrows-alt', shortcut: 'Ctrl+0', action: 'zoomFit' },
            { label: 'Actual Size', icon: 'fa-search', action: 'actualSize' },
            { label: 'Toggle Fullscreen', icon: 'fa-expand', shortcut: 'F11', action: 'fullscreen' }
        ],
        guides: [
            { label: 'Hide Guides', icon: 'fa-eye-slash', action: 'guide:toggleVisible' },
            { label: 'Lock Guides', icon: 'fa-lock', action: 'guide:toggleLock' },
            { label: 'Clear Guides', icon: 'fa-trash-alt', action: 'guide:clear' },
            { label: 'Disable Guide Creation', icon: 'fa-ban', action: 'guide:toggleCreation' }
        ],
        animation: [
            { label: 'Play / Pause', icon: 'fa-play', shortcut: 'Space', action: 'togglePlayback' },
            { label: 'Add Frame', icon: 'fa-plus', shortcut: 'Ctrl/Cmd+M', action: 'addFrame' },
            { label: 'Duplicate Frame', icon: 'fa-copy', action: 'duplicateFrame' },
            { label: 'Delete Frame', icon: 'fa-trash', shortcut: 'Ctrl/Cmd+H', action: 'deleteFrame' },
            { label: 'Goto Frame…', icon: 'fa-location-arrow', action: 'gotoFrame' },
            'sep',
            { label: 'Auto Tween', icon: 'fa-magic', action: 'autoTween' },
            { label: 'Reverse Frames', icon: 'fa-backward', action: 'reverseAnimation' },
            { label: 'Manage Frames…', icon: 'fa-sort', action: 'manageFrames' },
            'sep',
            { label: 'Loop Preview Window', icon: 'fa-film', action: 'togglePreviewWindow' }
        ],
        effects: [
            {
                label: 'Filters',
                icon: 'fa-filter',
                submenu: [
                    { label: 'Apply Noise', action: 'fx:noise' },
                    { label: 'Apply Dither', action: 'fx:dither' },
                    { label: 'Apply Outline', action: 'fx:outline' },
                    { label: 'Drop Shadow', action: 'fx:shadow' },
                    { label: 'Glow', action: 'fx:glow' },
                    { label: 'Emboss', action: 'fx:emboss' },
                    { label: 'Invert', action: 'fx:invert' },
                    { label: 'RGB Invert', action: 'fx:rgb-invert' },
                    { label: 'Desaturate', action: 'fx:desaturate' },
                    { label: 'Sepia', action: 'fx:sepia' },
                    { label: 'Pixelate', action: 'fx:pixelate' },
                    { label: 'Edge Detect', action: 'fx:edge-detect' },
                    { label: 'Posterize', action: 'fx:posterize' }
                ]
            },
            {
                label: 'Transform',
                icon: 'fa-arrows-alt',
                submenu: [
                    { label: 'Flip H', action: 'transform:flip-h' },
                    { label: 'Flip V', action: 'transform:flip-v' },
                    { label: 'Rotate 90°', action: 'transform:rotate-90' },
                    { label: 'Rotate 180°', action: 'transform:rotate-180' },
                    { label: 'Rotate 270°', action: 'transform:rotate-270' },
                    { label: 'Rescale…', action: 'transform:scale' },
                    'sep',
                    { label: 'Offset…', action: 'fx:offset' },
                    { label: 'Remove from Frame…', icon: 'fa-eraser', action: 'fx:remove-parts' }
                ]
            },
            {
                label: 'Adjustments',
                icon: 'fa-sliders-h',
                submenu: [
                    { label: 'Adjustments…', action: 'panel:filters' }
                ]
            }
        ],
        export: [
            { label: 'PNG Image', icon: 'fa-image', action: 'exportTab:image:png' },
            { label: 'Animated GIF', icon: 'fa-film', action: 'exportTab:animation:gif' },
            { label: 'WebP Image', icon: 'fa-image', action: 'exportTab:image:webp' },
            { label: 'Sprite Sheet', icon: 'fa-th-large', action: 'exportTab:spritesheet:png' },
            { label: 'Tile Map JSON', icon: 'fa-map', action: 'tilemap' },
            'sep',
            { label: 'Project JSON', icon: 'fa-file-code', action: 'exportTab:project:json' }
        ],
        help: [
            { label: 'About', icon: 'fa-info-circle', action: 'about' }
        ]
    };
