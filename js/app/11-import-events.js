/* Pixely Studio: import events. Part 11 of 58; load order matters. */
'use strict';

    PixelArtStudio.prototype.setupModalHandlers = function () {
        var self = this;
        // Generic cancel buttons
        U.$$('.btn-cancel').forEach(function (b) {
            b.addEventListener('click', function () {
                var modal = b.closest('.modal');
                if (!modal) return;
                if (modal.id === 'import-options-modal') self.cancelPendingImageImport();
                else if (modal.id === 'open-options-modal') self.cancelPendingImageOpen();
                else if (modal.id === 'apply-palette-modal') {
                    self.pendingPaletteApplyMapping = null;
                    self.closeManualImportColorMenu();
                    self.closeModal(modal.id);
                }
                else if (modal.id === 'replace-color-modal') self.closeModal(modal.id);
                else if (modal.id === 'import-spritesheet-yaml-modal') self.cancelSpriteSheetYamlImport();
                else if (modal.id === 'import-spritesheet-grid-modal') self.cancelSpriteSheetGridImport();
                else if (modal.id === 'rename-layer-modal') self.cancelLayerRename();
                else self.closeModal(modal.id);
            });
        });
        // Shortcuts modal close (uses btn-confirm class)
        var scClose = U.$('#shortcuts-modal .btn-confirm');
        if (scClose) scClose.addEventListener('click', function () {
            self.closeModal('shortcuts-modal');
        });
        // Click outside to close
        U.$$('.modal').forEach(function (m) {
            m.addEventListener('click', function (e) {
                if (e.target !== m) return;
                if (m.id === 'import-options-modal') self.cancelPendingImageImport();
                else if (m.id === 'open-options-modal') self.cancelPendingImageOpen();
                else if (m.id === 'apply-palette-modal') {
                    self.pendingPaletteApplyMapping = null;
                    self.closeManualImportColorMenu();
                    self.closeModal(m.id);
                }
                else if (m.id === 'replace-color-modal') self.closeModal(m.id);
                else if (m.id === 'import-spritesheet-yaml-modal') self.cancelSpriteSheetYamlImport();
                else if (m.id === 'import-spritesheet-grid-modal') self.cancelSpriteSheetGridImport();
                else if (m.id === 'rename-layer-modal') self.cancelLayerRename();
                else self.closeModal(m.id);
            });
        });
        // Welcome templates
        U.$$('.welcome-template').forEach(function (b) {
            b.addEventListener('click', function () {
                var w = parseInt(b.dataset.w, 10);
                var h = parseInt(b.dataset.h, 10);
                self.closeModal('welcome-modal');
                if (w > 0 && h > 0) self.newProject(w, h, 'transparent');
                else self.openModal('new-project-modal');
            });
        });
        this.bind('welcome-continue', 'click', function () { self.closeModal('welcome-modal'); });
        this.bind('frame-manage-confirm', 'click', function () { self.confirmFrameManage(); });
        this.bind('frame-manage-insert-before', 'click', function () { self.insertFrameInManageDraft('before'); });
        this.bind('frame-manage-insert-after', 'click', function () { self.insertFrameInManageDraft('after'); });
        this.bind('frame-manage-delete', 'click', function () { self.deleteFrameFromManageDraft(); });
        this.bind('frame-manage-delete-range', 'click', function () { self.openFrameRangeDeleteModal(); });
        this.bind('frame-range-delete-confirm', 'click', function () { self.confirmFrameRangeDelete(); });
        this.bind('frame-range-delete-from', 'input', function () { self.updateFrameRangeDeleteStatus(); });
        this.bind('frame-range-delete-to', 'input', function () { self.updateFrameRangeDeleteStatus(); });
        this.bind('goto-frame-confirm', 'click', function () { self.gotoFrame(); });
        this.bind('goto-frame-bookmark-toggle', 'click', function () {
            self.toggleFrameBookmark(self.currentFrame);
        });
        this.bind('goto-frame-select', 'change', function (e) {
            var idx = parseInt(e.target.value, 10);
            if (!isFinite(idx)) return;
            var number = U.$('#goto-frame-number');
            if (number) number.value = idx + 1;
        });
        this.bind('goto-frame-number', 'input', function (e) {
            var idx = parseInt(e.target.value, 10) - 1;
            var select = U.$('#goto-frame-select');
            if (select && idx >= 0 && idx < self.frames.length) select.value = String(idx);
        });
        this.bind('goto-frame-number', 'keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                self.gotoFrame();
            }
        });
        this.bind('import-spritesheet-yaml-open', 'click', function () {
            self.openSpriteSheetYamlModal();
        });
        // Export tabs
        U.$$('.export-tab').forEach(function (b) {
            b.addEventListener('click', function () {
                U.$$('.export-tab').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                var t = b.dataset.export;
                var ssGroup = U.$('#spritesheet-cols-group');
                if (ssGroup) ssGroup.style.display = (t === 'spritesheet') ? '' : 'none';
                var fmt = U.$('#export-format');
                if (!fmt) return;
                if (t === 'image') self.setSelect(fmt, 'png');
                else if (t === 'animation') self.setSelect(fmt, 'gif');
                else if (t === 'spritesheet') self.setSelect(fmt, 'png');
                else if (t === 'project') self.setSelect(fmt, 'json');
                self.updateSvgExportModeVisibility(fmt.value);
            });
        });
        // Template buttons in New Project modal
        U.$$('.template-btn').forEach(function (b) {
            b.addEventListener('click', function () {
                U.$$('.template-btn').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                U.$('#new-width').value = b.dataset.w;
                U.$('#new-height').value = b.dataset.h;
            });
        });
        // Confirm buttons
        this.bind('create-project', 'click', function () { self.createNewProject(); });
        this.bind('export-confirm', 'click', function () { self.performExport(); });
        this.bind('export-format', 'change', function (e) {
            self.updateSvgExportModeVisibility(e.target.value);
            // A stale Sprite Sheet tab must never win over an explicitly
            // selected image/project format.
            if (e.target.value === 'svg' || e.target.value === 'webp') {
                U.$$('.export-tab').forEach(function (tab) {
                    tab.classList.toggle('active', tab.dataset.export === 'image');
                });
                var ssGroup = U.$('#spritesheet-cols-group');
                if (ssGroup) ssGroup.style.display = 'none';
            } else if (e.target.value === 'gif') {
                U.$$('.export-tab').forEach(function (tab) {
                    tab.classList.toggle('active', tab.dataset.export === 'animation');
                });
                var gifGroup = U.$('#spritesheet-cols-group');
                if (gifGroup) gifGroup.style.display = 'none';
            } else if (e.target.value === 'json') {
                U.$$('.export-tab').forEach(function (tab) {
                    tab.classList.toggle('active', tab.dataset.export === 'project');
                });
                var jsonGroup = U.$('#spritesheet-cols-group');
                if (jsonGroup) jsonGroup.style.display = 'none';
            }
        });
        this.bind('palette-manager-confirm', 'click', function () { self.savePaletteManager(); });
        this.bind('palette-manager-cancel', 'click', function () { self.cancelPaletteManager(); });
        this.bind('palette-manager-delete', 'click', function () { self.deletePaletteManager(); });
        this.bind('palette-manager-sort', 'click', function () { self.sortPaletteManagerColors(); });
        this.bind('palette-manager-deduplicate', 'click', function () { self.deduplicatePaletteManagerColors(); });
        this.bind('palette-manager-optimize', 'click', function () { self.optimizePaletteManagerColors(); });
        this.bind('palette-manager-group', 'click', function () { self.groupPaletteManagerColors(); });
        this.bind('palette-manager-ungroup', 'click', function () { self.ungroupPaletteManagerColors(); });
        this.bind('palette-manager-layout', 'change', function (e) {
            if (!self.paletteManagerDraft) return;
            self.paletteManagerDraft.groupLayout = e.target.value === 'rows' || e.target.value === 'columns'
                ? e.target.value : 'flat';
        });
        this.bind('palette-manager-add', 'click', function () {
            var picker = U.$('#palette-manager-color');
            if (picker) self.addPaletteManagerColor(picker.value);
        });
        this.bind('palette-manager-name', 'input', function (e) {
            if (self.paletteManagerDraft) self.paletteManagerDraft.name = e.target.value;
        });
        this.bind('save-brush', 'click', function () { self.saveBrush(); });
        this.bind('settings-confirm', 'click', function () { self.applySettings(); });
        this.bind('scale-confirm', 'click', function () { self.performScale(); });
        this.bind('scale-method', 'change', function (e) { self.updateScaleDitherControls(e.target.value); });
        U.$$('#transform-scope-modal .transform-scope-option').forEach(function (button) {
            button.addEventListener('click', function () {
                self.confirmTransformScope(button.dataset.scope);
            });
        });
        U.$$('.invert-scope-option').forEach(function (button) {
            button.addEventListener('click', function () {
                self.confirmPaletteInvertScope(button.dataset.scope);
            });
        });
        U.$$('.rgb-invert-scope-option').forEach(function (button) {
            button.addEventListener('click', function () {
                self.confirmRgbInvertScope(button.dataset.scope);
            });
        });
        this.bind('offset-confirm', 'click', function () { self.performOffset(); });
        this.bind('remove-parts-confirm', 'click', function () { self.performRemoveParts(); });
        this.bind('remove-parts-unit', 'change', function () {
            self.updateRemovePartsLocationOptions();
        });
        this.bind('remove-parts-amount', 'keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                self.performRemoveParts();
            }
        });
        this.bind('effects-stack-record', 'click', function () { self.startEffectsStackRecording(); });
        this.bind('effects-stack-pause', 'click', function () { self.pauseEffectsStackRecording(); });
        this.bind('effects-stack-play', 'click', function () { self.playEffectsStack(); });
        this.bind('effects-stack-list-open', 'click', function () { self.openEffectsStackListModal(); });
        this.bind('effects-stack-record-end', 'click', function () {
            self.startEffectsStackRecording(self.effectsStack.effects.length);
        });
        this.bind('effects-stack-list-record-end', 'click', function () {
            self.startEffectsStackRecording(self.effectsStack.effects.length);
        });
        this.bind('effects-stack-save-local', 'click', function () { self.saveEffectsStackToLocal(); });
        this.bind('effects-stack-load-local', 'click', function () { self.loadEffectsStackFromLocal(); });
        this.bind('effects-stack-export', 'click', function () { self.exportEffectsStackYaml(); });
        this.bind('effects-stack-import-trigger', 'click', function () {
            var input = U.$('#effects-stack-import-file');
            if (input) input.click();
        });
        this.bind('effects-stack-import-file', 'change', function (e) {
            var file = e.target.files && e.target.files[0];
            if (file) self.importEffectsStackYaml(file);
            e.target.value = '';
        });
        this.bind('palette-export-confirm', 'click', function () { self.confirmPaletteExport(); });
        this.bind('resize-confirm', 'click', function () { self.performResize(); });
        this.bind('text-input-confirm', 'click', function () { self.performTextInsert(); });
        this.bind('rename-layer-confirm', 'click', function () { self.confirmLayerRename(); });
        this.bind('rename-layer-input', 'keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                self.confirmLayerRename();
            }
        });
        this.bind('rename-layer-opacity', 'input', function (e) {
            self.syncLayerRenameOpacity(e.target.value);
        });
        this.bind('rename-layer-opacity-value', 'input', function (e) {
            self.syncLayerRenameOpacity(e.target.value);
        });
        this.bind('rename-layer-opacity-value', 'change', function (e) {
            self.syncLayerRenameOpacity(e.target.value, true);
        });
        this.bind('import-options-confirm', 'click', function () { self.confirmImageImport(); });
        this.bind('import-options-cancel', 'click', function () { self.cancelPendingImageImport(); });
        this.bind('open-options-confirm', 'click', function () { self.confirmImageOpen(); });
        this.bind('open-options-cancel', 'click', function () { self.cancelPendingImageOpen(); });
        this.bind('open-palette-mode', 'change', function (e) {
            self.updateOpenPaletteControls(e.target.value);
        });
        this.bind('open-over-limit-action', 'change', function () {
            self.updateManualOpenControls();
        });
        this.bind('open-posterize-colors', 'input', function () {
            self.updateManualOpenControls();
        });
        this.bind('apply-palette-mode', 'change', function (e) {
            self.updateApplyPaletteControls(e.target.value);
        });
        this.bind('apply-over-limit-action', 'change', function () {
            self.updateManualApplyControls();
        });
        this.bind('apply-posterize-colors', 'input', function () {
            self.updateManualApplyControls();
        });
        this.bind('spritesheet-yaml-confirm', 'click', function () { self.confirmSpriteSheetYamlImport(); });
        this.bind('spritesheet-grid-confirm', 'click', function () { self.confirmSpriteSheetGridImport(); });
        this.bind('import-spritesheet-yaml-file', 'change', function () {
            self.updateSpriteSheetYamlImportState();
        });
        this.bind('import-spritesheet-yaml-image', 'change', function () {
            self.updateSpriteSheetYamlImportState();
        });
        this.bind('import-spritesheet-grid-width', 'input', function () {
            self.updateSpriteSheetGridSummary();
        });
        this.bind('import-spritesheet-grid-height', 'input', function () {
            self.updateSpriteSheetGridSummary();
        });
        this.bind('import-palette-mode', 'change', function (e) {
            self.updateImportPaletteControls(e.target.value);
        });
        this.bind('import-over-limit-action', 'change', function () {
            self.updateManualImportControls();
        });
        this.bind('import-posterize-colors', 'input', function () {
            self.updateManualImportControls();
        });
        document.addEventListener('pointerdown', function (e) {
            var openMenu = self.importColorMapOpenMenu;
            if (openMenu && !openMenu.destination.contains(e.target) &&
                !openMenu.menu.contains(e.target)) {
                self.closeManualImportColorMenu();
            }
        });
        this.bind('apply-palette-confirm', 'click', function () { self.applyPaletteToScope(); });
        this.bind('apply-map-download', 'click', function () { self.downloadPaletteMapping(); });
        this.bind('apply-map-load', 'click', function () { U.$('#apply-map-file').click(); });
        this.bind('apply-map-file', 'change', function (event) { self.loadPaletteMapping(event); });
        this.bind('replace-color-scope', 'change', function (event) {
            self.refreshReplaceColorSession(event.target.value);
        });
        this.bind('replace-source-input', 'input', function (event) {
            if (!self.replaceColorSession) return;
            self.replaceColorSession.sourceColor = String(event.target.value || '').toLowerCase();
            self.renderReplaceColorSession();
        });
        this.bind('replace-color-confirm', 'click', function () { self.applyReplaceColor(); });
        U.$$('.replace-preview-zoom-button').forEach(function (button) {
            button.addEventListener('click', function () {
                var kind = button.dataset.replacePreview;
                var action = button.dataset.replaceZoom;
                if (action === 'reset') self.resetReplacePreviewViewport(kind);
                else self.adjustReplacePreviewZoom(kind, action === 'in' ? 1.25 : 0.8);
            });
        });
        U.$$('.replace-preview-viewport').forEach(function (viewport) {
            viewport.addEventListener('pointerdown', function (event) {
                self.onReplacePreviewPointerDown(viewport, event);
            });
            viewport.addEventListener('pointermove', function (event) {
                self.onReplacePreviewPointerMove(viewport, event);
            });
            viewport.addEventListener('pointerup', function (event) {
                self.onReplacePreviewPointerUp(viewport, event);
            });
            viewport.addEventListener('pointercancel', function (event) {
                self.onReplacePreviewPointerUp(viewport, event);
            });
            viewport.addEventListener('wheel', function (event) {
                event.preventDefault();
                self.adjustReplacePreviewZoom(
                    viewport.dataset.replacePreview,
                    event.deltaY < 0 ? 1.12 : 0.89
                );
            }, { passive: false });
            viewport.addEventListener('contextmenu', function (event) {
                event.preventDefault();
            });
            viewport.addEventListener('keydown', function (event) {
                var kind = viewport.dataset.replacePreview;
                if (event.key === '+' || event.key === '=') {
                    event.preventDefault();
                    self.adjustReplacePreviewZoom(kind, 1.25);
                } else if (event.key === '-' || event.key === '_') {
                    event.preventDefault();
                    self.adjustReplacePreviewZoom(kind, 0.8);
                } else if (event.key === '0') {
                    event.preventDefault();
                    self.resetReplacePreviewViewport(kind);
                }
            });
        });
        window.addEventListener('resize', function () {
            if (!self.replaceColorSession) return;
            var modal = U.$('#replace-color-modal');
            if (!modal || !modal.classList.contains('show')) return;
            self.updateReplacePreviewViewport('original');
            self.updateReplacePreviewViewport('result');
        });
    };

    PixelArtStudio.prototype.setupImportHandlers = function () {
        var self = this;
        this.bind('import-image', 'change', function (e) {
            var file = e.target.files && e.target.files[0];
            if (file) self.beginImageImport(file);
            e.target.value = '';
        });
        this.bind('open-image', 'change', function (e) {
            var file = e.target.files && e.target.files[0];
            if (file) self.beginImageOpen(file);
            e.target.value = '';
        });
        this.bind('import-spritesheet-grid', 'change', function (e) {
            var file = e.target.files && e.target.files[0];
            if (file) self.beginSpriteSheetGridImport(file);
            e.target.value = '';
        });
        this.bind('import-project', 'change', function (e) { self.importProject(e); });
        this.bind('import-palette', 'change', function (e) { self.importPaletteFile(e); });
        this.bind('import-reference', 'change', function (e) { self.importReference(e); });
        this.bind('import-brush', 'change', function (e) { self.importBrushFile(e); });
    };
