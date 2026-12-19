/* Pixely Studio: studio init. Part 2 of 58; load order matters. */
'use strict';

    function PixelArtStudio() {
        // ---------- Canvases ----------
        this.canvas = U.$('#main-canvas');
        this.viewCtx = this.canvas.getContext('2d');
        this.compositeCanvas = document.createElement('canvas');
        this.ctx = this.compositeCanvas.getContext('2d');
        this.gridCanvas = U.$('#grid-canvas');
        this.previewCanvas = U.$('#preview-canvas');
        this.previewCtx = this.previewCanvas.getContext('2d');
        this.referenceCanvas = U.$('#reference-canvas');
        this.referenceCtx = this.referenceCanvas.getContext('2d');
        this.referenceSplitCanvas = U.$('#reference-split-canvas');
        this.referenceSplitCtx = this.referenceSplitCanvas.getContext('2d');
        this.checkerCanvas = U.$('#checker-canvas');
        this.checkerCtx = this.checkerCanvas.getContext('2d');
        this.overlayCanvas = U.$('#overlay-canvas');
        this.overlayCtx = this.overlayCanvas.getContext('2d');
        this.canvasWrapper = U.$('#canvas-wrapper');
        this.topRuler = U.$('#top-ruler');
        this.leftRuler = U.$('#left-ruler');
        this.guideLayer = U.$('#guide-layer');

        [this.ctx, this.viewCtx, this.previewCtx, this.referenceCtx, this.referenceSplitCtx,
         this.checkerCtx, this.overlayCtx]
            .forEach(function (c) { c.imageSmoothingEnabled = false; });

        // ---------- State ----------
        this.width = 32;
        this.height = 32;
        this.zoom = 16;
        this.viewSection = { x: 0, y: 0, w: 32, h: 32 };
        this.viewportSectionPending = false;

        this.currentTool = 'pencil';
        this.previousTool = 'pencil';
        this.pencilAxis = 'free'; // 'free' | 'horizontal' | 'vertical'
        this.pencilStrokeLast = null; // for long-press eyedropper fallback
        this.primaryColor = '#000000';
        this.secondaryColor = '#ffffff';
        this.brushSize = 1;
        this.brushShape = 'square';
        this.brushOpacity = 100;
        this.symmetryMode = 'none';

        this.showGrid = true;
        this.guides = [];
        this.nextGuideId = 1;
        this.guidesHidden = false;
        this.guidesLocked = false;
        this.guideCreationDisabled = false;
        this.guidePlacementState = null;
        this.guideDragState = null;
        this.lastGuideTap = null;
        this.showOnionSkin = false;
        this.showReference = false;
        this.referenceImage = null;
        this.referenceSplitMode = false;
        this.referenceSplitter = 50;
        this.referenceZoom = 1;
        this.referencePointers = new Map();
        this.referencePinchStartDist = 0;
        this.referencePinchStartZoom = 1;
        this.referencePanStart = null;
        this.referenceOpacity = 30;
        this.referenceFitMode = 'fit';
        this.onionSkinOpacity = 30;
        this.onionSkinFrames = 2;
        this.fps = DEFAULT_FPS;

        this.gradientType = 'linear';
        this.gradientStops = [
            { color: '#000000', position: 0 },
            { color: '#ffffff', position: 1 }
        ];
        this.gradientInterpolationSpace = 'oklch';
        this.colorMode = 'hsv';
        this.clampColorSliders = true;
        this.rampKeyColors = ['#1d3557', '#e76f51', '#f4a261'];
        this.rampIntermediateCount = 2;
        this.rampPairStops = {};
        this.currentPattern = null;

        this.projectTitle = 'Untitled Project';
        this.metadata = {
            author: '',
            copyright: '',
            license: ''
        };
        this.maxHistory = DEFAULT_HISTORY;
        this.aboutData = null;
        this.aboutDataPromise = null;

        // ---------- Layers ----------
        this.layers = [{ name: 'Layer 1', visible: true, opacity: 100, color: DEFAULT_LAYER_COLOR }];
        this.currentLayer = 0;

        // ---------- Frames ----------
        this.frames = [];
        this.currentFrame = 0;
        this.frameIdCounter = 0;
        this.editorMode = 'frames';
        this.editorModeZooms = { frames: null, spritesheet: null, grid3x3: null };
        this.editorViewPan = { spritesheet: { x: 0, y: 0 }, grid3x3: { x: 0, y: 0 } };
        this.gridPlacements = [null, null, null, null, null, null, null, null, null];
        this.selectedGridCell = 0;
        this.gridPaletteSelectedFrameId = null;
        this.gridPalettePointer = null;
        this.pointerSurfaces = new Map();
        this.canvasGestureTarget = null;
        this.sheetLogicalWidth = 0;
        this.sheetLogicalHeight = 0;
        this.sheetRenderScale = 1;
        this.isPlaying = false;
        this.playInterval = null;
        this.playbackStart = null;
        this.lastEffectOperation = null;
        this.effectsStack = {
            effects: [],
            recording: false,
            paused: false,
            recordingIndex: 0,
            playing: false
        };

        // ---------- History ----------
        this.history = [];
        this.historyIndex = -1;

        // ---------- Drawing state ----------
        this.isDrawing = false;
        this.lastX = 0;
        this.lastY = 0;
        this.startX = 0;
        this.startY = 0;
        this.activeButton = 0;
        this.pointers = new Map();
        this.pinchStartDist = 0;
        this.pinchStartZoom = 1;
        this.panStart = null;
        this.layerSnapshotOnDrawStart = null; // for shape-tool preview
        this.selectionBuffer = null; // for move tool
        this.selectionBufferPos = null;
        this.moveDragState = null; // active Move-tool drag
        this.compositePending = false; // rAF coalescing flag
        this.pixelJobToken = 0;
        this.pixelJobRunning = false;
        this.pendingPixelCommit = false;

        // ---------- Selection ----------
        this.selection = null;            // {x, y, w, h}
        this.selectionMask = null;        // Uint8Array (1 = inside)
        this.selectionPoints = null;      // for lasso
        this.cropRect = null;             // temporary crop-tool rectangle
        this.marqueeZoomRect = null;      // temporary drag rectangle for marquee zoom
        this.marchingAntsOffset = 0;
        this.marchingAntsRAF = null;
        this.marchingAntsPaused = false;

        // ---------- Clipboard (copy/cut/paste) ----------
        this.clipboard = null;            // {data: ImageData, w, h}

        // ---------- Stamp / Clone ----------
        this.stampSource = null;
        this.cloneSource = null;

        // ---------- Long-press eyedropper ----------
        this.longPressTimer = null;
        this.longPressStart = null;
        this.longPressTriggered = false;
        this.toolLongPressTimer = null;
        this.toolLongPressStart = null;
        this.toolContextMenuTriggered = false;
        this.toolContextMenuAnchor = null;

        // ---------- Settings ----------
        this.settings = {
            autosave: true,
            gridDefault: true,
            showRulers: true,
            darkMode: false,
            cursorCrosshair: true,
            pressure: false,
            confirmDeletions: true,
            maxHistory: DEFAULT_HISTORY
        };

        // ---------- Palettes ----------
        this.customPalettes = {};
        this.paletteStars = {};
        this.activePaletteKey = 'default';
        this.pendingPaletteExport = null;
        this.paletteManagerDraft = null;
        this.paletteContext = null;
        this.paletteGalleryView = 'quadrant';
        this.paletteGalleryTab = 0;
        this.paletteGallerySelections = [];
        this.paletteGallerySource = null;
        this.paletteGalleryViewportStates = [];
        this.paletteGallerySearch = '';
        this.paletteLabState = null;
        this.replaceColorSession = null;
        this.harmonyColors = [];
        this.replacePreviewViewportStates = {};
        this.paletteShapeRanges = {
            lightness: DEFAULT_PALETTE_SHAPE_LIGHTNESS_RANGES.map(function (range) {
                return { min: range.min, max: range.max, target: range.target };
            }),
            chroma: DEFAULT_PALETTE_SHAPE_CHROMA_RANGES.map(function (range) {
                return { min: range.min, max: range.max, target: range.target };
            })
        };
        this.paletteShapeSession = null;

        // ---------- Recent colors ----------
        this.recentColors = [];

        // ---------- Color targeting ----------
        // When enabled, Pen, Fill, and Erase may only modify pixels whose
        // color is present in this list. Colors are stored as lowercase hex
        // values, plus the transparent sentinel.
        this.colorTargetingEnabled = false;
        this.effectColors = [];
        this.colorTargetPickerActive = false;
        this.colorPickGridSuppressed = false;
        this.colorPickGridWasVisible = false;
        this.nativeColorPickerCleanup = null;

        // ---------- Custom brush library ----------
        this.customBrushes = []; // serialized versioned brush documents
        this.currentCustomBrush = null; // composited active-frame canvas
        this.currentCustomBrushDocument = null; // independent brush document
        this.customBrushRotation = 0;
        this.customBrushFlipX = false;
        this.customBrushFlipY = false;
        this.customBrushSpacing = 1;
        this.lastCustomBrushStamp = null;
        this._tintCache = {}; // color → canvas (LRU)
        this._tintCacheKeys = []; // LRU order
        this.brushEditorDocument = null;
        this.brushEditorHistory = [];
        this.brushEditorHistoryIndex = -1;
        this.brushEditorSelection = null;
        this.brushEditorTool = 'pencil';
        this.brushEditorPointer = null;
        this.brushEditorDirty = false;
        this.brushEditorLibraryIndex = -1;
        this.pendingImageImport = null; // { image, objectUrl, width, height, name }
        this.importColorMapOpenMenu = null;
        this.pendingSpriteSheetGridImport = null; // { image, objectUrl, width, height, name }
        this.frameManageDraft = null;
        this.frameManageSelection = null;
        this.frameManageLastTap = null;
        this.frameBookmarks = [];
        this.frameDragState = null;
        this.suppressFrameClick = false;
        this.layerRenameIndex = null;
        this.layerDragState = null;
        this.suppressLayerClick = false;
        this.ignoreNextLayerTap = false;

        // ---------- Autosave ----------
        this.autoSaveTimer = null;
        this.storage = U.safeLocalStorage();
        this.projectLoadToken = 0;
        this.memoryUpdatePending = false;
        this.dbPromise = this.openStudioDatabase();
        this.viewportResizePending = false;

        // ---------- Cached checkerboard pattern ----------
        this._checkerPattern = null;

        // ---------- Last focused element (for modal restore) ----------
        this._lastFocused = null;

        this.init();
    }

    PixelArtStudio.prototype.init = function () {
        var self = this;

        this.frames = [{ id: this.createFrameId(), canvases: [this.createLayerCanvas()] }];

        this.resizeCanvas(this.width, this.height);
        this.populatePaletteDitherOptions();
        this.setupEventListeners();
        this.setupViewportSectionEvents();
        this.setupMenuDropdowns();
        this.populatePaletteSelect();
        this.loadPalette('default');
        // External palettes are optional assets. Load them after the initial
        // UI is ready so a missing file or an off-platform host cannot block
        // the editor from starting with its built-in palettes.
        if (PP && PP.loadExternalPalettes) {
            PP.loadExternalPalettes().then(function (loaded) {
                if (!loaded || !loaded.length) return;
                self.populatePaletteSelect();
            }).catch(function (error) {
                // The palette loader normally resolves per-file failures, but
                // keep this boundary safe if a host provides an unusual
                // Promise/fetch implementation.
                if (global.console && global.console.info) {
                    global.console.info('Optional palette files could not be loaded', error);
                }
            });
        }
        this.drawGrid();
        this.drawChecker();
        this.updateCanvasSize();
        this.updateFrameTimeline();
        this.updateLayersList();
        this.saveState();
        this.loadSettings();
        this.loadReferenceSplitSettings();
        var hadSaved = this.loadFromLocalStorage();
        this.restoreIndexedDBData(hadSaved);
        this.setupDragAndDrop();
        this.startAutoSave();
        this.updateMemoryUsage();
        this.renderRecentColors();
        this.updateGradientUI();
        this.updateRampUI();

        // Show welcome only on true first run (no saved project AND no storage flag)
        var seenWelcome = this.storage && this.storage.getItem('pixelcraft_seen_welcome');
        if (!hadSaved && !seenWelcome) {
            this.showWelcome();
            if (this.storage) this.storage.setItem('pixelcraft_seen_welcome', '1');
        }

        if (this.settings.darkMode) {
            document.body.classList.add('dark-mode');
        }

        // Feature-detect fullscreen; hide button if unsupported (iOS Safari)
        var fsBtn = U.$('#fullscreen-btn');
        var fsEnabled = document.fullscreenEnabled || document.webkitFullscreenEnabled ||
                        document.msFullscreenEnabled;
        if (fsBtn && !fsEnabled) fsBtn.style.display = 'none';

        window.addEventListener('resize', function () { self.scheduleViewportResize(); });
        // iOS Safari can resize the visual viewport (browser chrome,
        // keyboard, split view) without emitting a regular window resize.
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', function () {
                self.scheduleViewportResize();
            });
        }

        this.compositeAllLayers();

        setTimeout(function () {
            self.showToast('Welcome to Pixely Studio!', 'info');
        }, 300);
    };

    // The HTML keeps useful fallback options for no-script rendering, then
    // this method makes the live controls authoritative from one shared list.
    // Preserve each workflow's contextual label for the no-dithering choice.
    PixelArtStudio.prototype.populatePaletteDitherOptions = function () {
        U.$$(PALETTE_DITHER_SELECTOR).forEach(function (select) {
            var previousValue = select.value || 'none';
            var noneLabel = select.options.length
                ? select.options[0].textContent
                : PALETTE_DITHER_OPTIONS[0].label;
            U.clearChildren(select);
            PALETTE_DITHER_OPTIONS.forEach(function (optionData, index) {
                var option = document.createElement('option');
                option.value = optionData.value;
                option.textContent = index === 0 ? noneLabel : optionData.label;
                select.appendChild(option);
            });
            select.value = PALETTE_DITHER_OPTIONS.some(function (optionData) {
                return optionData.value === previousValue;
            }) ? previousValue : 'none';
        });
    };
