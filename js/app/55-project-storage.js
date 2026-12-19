/* Pixely Studio: project storage. Part 55 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.exportProject = function () {
        var data = this.buildProjectData();
        var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
        U.downloadBlob(blob, (this.projectTitle || 'pixelcraft-project').replace(/[^a-z0-9_-]/gi, '_') + '.json');
        this.showToast('Project exported', 'success');
    };

    PixelArtStudio.prototype.exportTileMap = function () {
        var columns = parseInt(window.prompt('Tiles across:', '4'), 10);
        if (!isFinite(columns) || columns < 1) return;
        columns = Math.min(256, columns);
        var rows = Math.ceil(this.frames.length / columns);
        var tiles = this.frames.map(function (frame, index) {
            return {
                id: index,
                name: frame.name || 'Frame ' + (frame.defaultNumber || index + 1),
                x: index % columns,
                y: Math.floor(index / columns)
            };
        });
        var map = {
            version: 1,
            metadata: this.getExportMetadata(),
            tilewidth: this.width,
            tileheight: this.height,
            columns: columns,
            rows: rows,
            tiles: tiles
        };
        var filename = (this.projectTitle || 'pixely-tilemap').replace(/[^a-z0-9_-]/gi, '_');
        U.downloadBlob(new Blob([JSON.stringify(map, null, 2)], { type: 'application/json' }),
            filename + '-tilemap.json');
        this.showToast('Tile map exported', 'success');
    };

    // ============================================================
    //  PERSISTENCE
    // ============================================================

    PixelArtStudio.prototype.saveToLocalStorage = function () {
        var data;
        try {
            data = this.buildProjectData();
        } catch (err) {
            console.error('Save failed:', err);
            this.showToast('Project could not be saved', 'warning');
            return Promise.resolve(false);
        }

        var self = this;
        var saveLocally = function () {
            if (!self.storage) return false;
            try {
                self.storage.setItem('pixelcraft_current_project', JSON.stringify(data));
            } catch (err) {
                console.error('Local project save failed:', err);
                return false;
            }
            self.addToRecentProjects(data);
            return true;
        };
        var markSaved = function () {
            var status = U.$('#file-status');
            if (status) status.textContent = 'Saved';
            return true;
        };
        var markFailed = function () {
            var status = U.$('#file-status');
            if (status) status.textContent = 'Unsaved';
            self.showToast('Project save failed: browser storage is unavailable or full', 'warning');
            return false;
        };

        return this.saveIndexedDBRecord('project', data).then(function (saved) {
            if (saved) {
                if (self.storage) {
                    try { self.storage.removeItem('pixelcraft_current_project'); } catch (err) { /* keep the durable IndexedDB copy */ }
                    self.addToRecentProjects(data);
                }
                return markSaved();
            }
            return saveLocally() ? markSaved() : markFailed();
        }).catch(function (err) {
            console.error('Project save failed:', err);
            return saveLocally() ? markSaved() : markFailed();
        });
    };

    // IndexedDB is the durable, large-project persistence layer. localStorage
    // remains as a synchronous compatibility fallback for private/file://
    // contexts where IndexedDB is unavailable.
    PixelArtStudio.prototype.openStudioDatabase = function () {
        if (!window.indexedDB) return Promise.resolve(null);
        return new Promise(function (resolve) {
            var request;
            try {
                request = window.indexedDB.open('pixely-studio', 1);
            } catch (err) {
                resolve(null);
                return;
            }
            request.onupgradeneeded = function () {
                var db = request.result;
                if (!db.objectStoreNames.contains('records')) db.createObjectStore('records');
            };
            request.onsuccess = function () { resolve(request.result); };
            request.onerror = function () { resolve(null); };
            request.onblocked = function () { resolve(null); };
        });
    };

    PixelArtStudio.prototype.saveIndexedDBRecord = function (key, value) {
        return Promise.resolve(this.dbPromise).then(function (db) {
            if (!db) return false;
            return new Promise(function (resolve) {
                var settled = false;
                var finish = function (saved) {
                    if (settled) return;
                    settled = true;
                    resolve(saved);
                };
                try {
                    var tx = db.transaction('records', 'readwrite');
                    tx.oncomplete = function () { finish(true); };
                    tx.onerror = function () { finish(false); };
                    tx.onabort = function () { finish(false); };
                    tx.objectStore('records').put(value, key);
                } catch (err) {
                    console.warn('IndexedDB save skipped:', err);
                    finish(false);
                }
            });
        }).catch(function (err) {
            console.warn('IndexedDB save skipped:', err);
            return false;
        });
    };

    PixelArtStudio.prototype.readIndexedDBRecord = function (key) {
        if (!this.dbPromise) return Promise.resolve(null);
        return this.dbPromise.then(function (db) {
            if (!db) return null;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction('records', 'readonly');
                    var request = tx.objectStore('records').get(key);
                    request.onsuccess = function () { resolve(request.result || null); };
                    request.onerror = function () { resolve(null); };
                } catch (err) {
                    resolve(null);
                }
            });
        });
    };

    PixelArtStudio.prototype.restoreIndexedDBData = function (hadSaved) {
        var self = this;
        this.readIndexedDBRecord('project').then(function (data) {
            if (!data || (hadSaved && data.timestamp && data.timestamp <= self._localProjectTimestamp)) return;
            self.loadProject(data);
            var welcome = U.$('#welcome-modal');
            if (welcome && welcome.classList.contains('show')) self.closeModal('welcome-modal');
            self.showToast('Recovered project from IndexedDB', 'info');
        });
        this.readIndexedDBRecord('libraries').then(function (data) {
            if (!data) return;
            if (Array.isArray(data.customBrushes)) self.customBrushes = data.customBrushes;
            if (data.customPalettes && typeof data.customPalettes === 'object') self.customPalettes = data.customPalettes;
            self.populatePaletteSelect();
            self.renderBrushLibrary();
        });
    };

    PixelArtStudio.prototype.loadFromLocalStorage = function () {
        if (!this.storage) return false;
        this.loadPaletteStars();
        this.loadCustomPalettes();
        this.loadCustomBrushes();
        this.loadFrameBookmarks();
        this.renderBrushLibrary();
        if (Object.keys(this.customPalettes).length > 0) this.populatePaletteSelect();
        try {
            var saved = this.storage.getItem('pixelcraft_current_project');
            if (!saved) return false;
            var data = JSON.parse(saved);
            this._localProjectTimestamp = Number(data.timestamp) || 0;
            this.loadProject(data);
            return true;
        } catch (err) {
            console.error('Load failed:', err);
            this.showToast('Saved project could not be loaded', 'warning');
            return false;
        }
    };

    PixelArtStudio.prototype.addToRecentProjects = function (data) {
        if (!this.storage) return;
        try {
            var recent = JSON.parse(this.storage.getItem('pixelcraft_recent_projects') || '[]');
            recent = recent.filter(function (p) { return p.title !== data.title; });
            recent.unshift({
                title: data.title,
                timestamp: data.timestamp,
                canvas: data.canvas
            });
            recent = recent.slice(0, 10);
            this.storage.setItem('pixelcraft_recent_projects', JSON.stringify(recent));
        } catch (err) { /* ignore */ }
    };

    PixelArtStudio.prototype.showRecentProjects = function () {
        if (!this.storage) { this.showToast('No recent projects (storage disabled)', 'info'); return; }
        var recent = JSON.parse(this.storage.getItem('pixelcraft_recent_projects') || '[]');
        if (recent.length === 0) { this.showToast('No recent projects yet', 'info'); return; }
        var msg = recent.map(function (p, i) {
            return (i + 1) + '. ' + p.title + ' (' + p.canvas.width + '×' + p.canvas.height + ')';
        }).join('\n');
        this.showToast(msg, 'info');
    };

    PixelArtStudio.prototype.startAutoSave = function () {
        var self = this;
        if (this.autoSaveTimer) clearInterval(this.autoSaveTimer);
        if (!this.settings.autosave) return;
        this.autoSaveTimer = setInterval(function () {
            self.saveToLocalStorage();
        }, AUTOSAVE_MS);
    };

    // ============================================================
    //  SETTINGS
    // ============================================================

    PixelArtStudio.prototype.loadSettings = function () {
        if (!this.storage) return;
        try {
            var s = this.storage.getItem('pixelcraft_settings');
            if (s) {
                var parsed = JSON.parse(s);
                for (var k in parsed) {
                    if (Object.prototype.hasOwnProperty.call(parsed, k)) this.settings[k] = parsed[k];
                }
            }
            this.maxHistory = this.settings.maxHistory || DEFAULT_HISTORY;
        } catch (err) { /* ignore */ }
        this.settings.showRulers = this.settings.showRulers === false ||
            this.settings.showRulers === 0 ||
            this.settings.showRulers === 'false'
            ? false
            : true;
        this.applySettingsToUI();
    };

    PixelArtStudio.prototype.applySettingsToUI = function () {
        var set = function (id, val) { var el = U.$(id); if (el) el.checked = !!val; };
        var text = function (id, val) {
            var el = U.$(id);
            if (el) el.value = val == null ? '' : String(val);
        };
        text('setting-project-name', this.projectTitle || 'Untitled Project');
        text('setting-author', this.metadata.author);
        text('setting-copyright', this.metadata.copyright);
        text('setting-license', this.metadata.license);
        set('setting-autosave', this.settings.autosave);
        set('setting-grid-default', this.settings.gridDefault);
        set('setting-show-rulers', this.settings.showRulers);
        set('setting-dark-mode', this.settings.darkMode);
        set('setting-cursor-crosshair', this.settings.cursorCrosshair);
        set('setting-pressure', this.settings.pressure);
        set('setting-confirm-deletions', this.settings.confirmDeletions !== false);
        var mh = U.$('#setting-max-history'); if (mh) mh.value = this.settings.maxHistory;
        this.syncRulerVisibility();
    };

    PixelArtStudio.prototype.applySettings = function () {
        var projectName = U.$('#setting-project-name');
        var author = U.$('#setting-author');
        var copyright = U.$('#setting-copyright');
        var license = U.$('#setting-license');
        this.projectTitle = String(projectName && projectName.value || '').trim().substring(0, 120) ||
            'Untitled Project';
        this.metadata.author = String(author && author.value || '').trim().substring(0, 200);
        this.metadata.copyright = String(copyright && copyright.value || '').trim().substring(0, 300);
        this.metadata.license = String(license && license.value || '').trim().substring(0, 200);
        var title = U.$('#project-title');
        if (title) title.value = this.projectTitle;
        this.settings.autosave = !!U.$('#setting-autosave').checked;
        this.settings.gridDefault = !!U.$('#setting-grid-default').checked;
        this.settings.showRulers = !!U.$('#setting-show-rulers').checked;
        this.settings.darkMode = !!U.$('#setting-dark-mode').checked;
        this.settings.cursorCrosshair = !!U.$('#setting-cursor-crosshair').checked;
        this.settings.pressure = !!U.$('#setting-pressure').checked;
        this.settings.confirmDeletions = !!U.$('#setting-confirm-deletions').checked;
        this.settings.maxHistory = parseInt(U.$('#setting-max-history').value, 10) || DEFAULT_HISTORY;
        this.maxHistory = this.settings.maxHistory;
        this.syncRulerVisibility();
        if (this.settings.darkMode) document.body.classList.add('dark-mode');
        else document.body.classList.remove('dark-mode');
        if (this.settings.autosave) this.startAutoSave();
        else if (this.autoSaveTimer) { clearInterval(this.autoSaveTimer); this.autoSaveTimer = null; }
        if (this.storage) {
            try { this.storage.setItem('pixelcraft_settings', JSON.stringify(this.settings)); } catch (e) { /* ignore */ }
        }
        this.saveToLocalStorage();
        this.closeModal('settings-modal');
        this.showToast('Settings applied', 'success');
    };

    // ============================================================
    //  PROJECT
    // ============================================================

    PixelArtStudio.prototype.createNewProject = function () {
        var w = parseInt(U.$('#new-width').value, 10) || 32;
        var h = parseInt(U.$('#new-height').value, 10) || 32;
        var bg = U.$('#new-background').value;
        if (w < 1 || h < 1 || w > 1024 || h > 1024) {
            this.showToast('Size must be 1–1024', 'error');
            return;
        }
        this.newProject(w, h, bg);
        this.closeModal('new-project-modal');
    };

    PixelArtStudio.prototype.renameProject = function () {
        var current = this.projectTitle || 'Untitled Project';
        var next = window.prompt('Project name:', current);
        if (next === null) return;
        next = String(next).trim();
        if (!next) {
            this.showToast('Project name cannot be empty', 'warning');
            return;
        }
        this.projectTitle = next.substring(0, 120);
        var title = U.$('#project-title');
        if (title) title.value = this.projectTitle;
        this.saveToLocalStorage();
        this.showToast('Project renamed', 'success');
    };

    PixelArtStudio.prototype.newProject = function (w, h, bg) {
        this.setEditorMode('frames');
        this.gridPlacements = [null, null, null, null, null, null, null, null, null];
        this.selectedGridCell = 0;
        this.gridPaletteSelectedFrameId = null;
        this.width = w; this.height = h;
        this.guides = [];
        this.nextGuideId = 1;
        this.layers = [{ name: 'Layer 1', visible: true, opacity: 100, color: DEFAULT_LAYER_COLOR }];
        this.currentLayer = 0;
        var self = this;
        this.frames = [{ id: this.createFrameId(), canvases: [this.createLayerCanvas()] }];
        this.currentFrame = 0;
        this.frameBookmarks = [];
        this.persistFrameBookmarks();
        if (bg === 'white' || bg === 'black') {
            var ctx = this.frames[0].canvases[0].getContext('2d');
            ctx.fillStyle = bg === 'white' ? '#ffffff' : '#000000';
            ctx.fillRect(0, 0, w, h);
        }
        this.resizeCanvas(w, h);
        this.zoomFit();
        this.updateCanvasSize();
        this.compositeAllLayers();
        this.updateLayersList();
        this.updateFrameTimeline();
        this.history = []; this.historyIndex = -1; this.saveState();
        var dim = U.$('#canvas-dimensions'); if (dim) dim.textContent = w + '×' + h;
        this.showToast('New ' + w + '×' + h + ' project created', 'success');
    };

    PixelArtStudio.prototype.showWelcome = function () {
        this.openModal('welcome-modal');
    };
