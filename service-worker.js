// Keep in step with version.js (tests/service-worker.test.js checks this).
var APP_VERSION = '2.13';
var CACHE_NAME = 'pixely-studio-v' + APP_VERSION;
var APP_SHELL = [
    './',
    './index.html',
    './styles.css',
    './utils.js',
    './palettes.js',
    './palettes/Good_Old_CGA_Color_Palette.pal',
    './palettes/Extended_Good_Old_CGA_Color_Palette.pal',
    './palettes/Amigalike.pal',
    './palettes/lospec/index.json',
    './project-guard.js',
    './version.js',
    './gifEncoder.js',
    './zip.js',
    './i18n.js',
    './palette-extractor.js',
    './pixel-worker.js',
    './vendor/fontawesome/css/all.min.css',
    './vendor/fontawesome/webfonts/fa-brands-400.woff2',
    './vendor/fontawesome/webfonts/fa-regular-400.woff2',
    './vendor/fontawesome/webfonts/fa-solid-900.woff2',
    './vendor/fontawesome/webfonts/fa-v4compatibility.woff2',
    './js/app/01-constants.js',
    './js/app/02-studio-init.js',
    './js/app/03-canvas-setup.js',
    './js/app/04-rulers-guides.js',
    './js/app/05-grid-drawing.js',
    './js/app/06-frame-views.js',
    './js/app/07-event-setup.js',
    './js/app/08-color-controls.js',
    './js/app/09-palette-controls.js',
    './js/app/10-toolbar-events.js',
    './js/app/11-import-events.js',
    './js/app/12-keyboard-modals.js',
    './js/app/13-menus.js',
    './js/app/14-pointer-events.js',
    './js/app/15-brush-drawing.js',
    './js/app/16-shape-drawing.js',
    './js/app/17-special-tools.js',
    './js/app/18-move-selection.js',
    './js/app/19-text-symmetry-picking.js',
    './js/app/20-color-targeting.js',
    './js/app/21-palette-gallery.js',
    './js/app/22-palette-lab.js',
    './js/app/23-palette-lab-viewport.js',
    './js/app/24-color-harmony.js',
    './js/app/25-palette-groups.js',
    './js/app/26-replace-color.js',
    './js/app/27-apply-palette.js',
    './js/app/28-palette-manager.js',
    './js/app/29-palette-sorting.js',
    './js/app/30-palette-export.js',
    './js/app/31-palette-import-history.js',
    './js/app/32-layers.js',
    './js/app/33-layers-frames.js',
    './js/app/34-frame-management.js',
    './js/app/35-frame-manage-dialog.js',
    './js/app/36-timeline.js',
    './js/app/37-effects-invert.js',
    './js/app/38-effects-recording.js',
    './js/app/39-effects-stack.js',
    './js/app/40-effects-settings.js',
    './js/app/41-effects-filters.js',
    './js/app/42-scale.js',
    './js/app/43-dither-resize.js',
    './js/app/44-adjustments-zoom.js',
    './js/app/45-clear-brush-setup.js',
    './js/app/46-brush-editor.js',
    './js/app/47-brush-library.js',
    './js/app/48-color-ramps.js',
    './js/app/49-image-import.js',
    './js/app/50-image-open.js',
    './js/app/51-manual-color-mapping.js',
    './js/app/52-project-load.js',
    './js/app/53-export-metadata.js',
    './js/app/54-export-images.js',
    './js/app/55-project-storage.js',
    './js/app/56-ui-toasts-keys.js',
    './js/app/57-extra-features.js',
    './js/app/58-boot.js',
    './manifest.webmanifest',
    './icon.svg'
];

self.addEventListener('install', function (event) {
    event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
        return cache.addAll(APP_SHELL).then(function () {
            return fetch('./palettes/lospec/index.json').then(function (response) {
                return response.json();
            }).then(function (files) {
                if (!Array.isArray(files)) return null;
                return cache.addAll(files.map(function (file) {
                    return './palettes/lospec/' + file;
                }));
            });
        });
    }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
    event.waitUntil(caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (key) {
            return key === CACHE_NAME ? null : caches.delete(key);
        }));
    }).then(function () { return self.clients.claim(); }));
});

// App code (HTML, JS, CSS, icons) is network-first so a new release reaches
// visitors on their next load. The cache is a fallback for offline use.
// Palette files are large, rarely change, and are cache-first.
self.addEventListener('fetch', function (event) {
    var request = event.request;
    if (request.method !== 'GET') return;
    var url = new URL(request.url);
    if (url.origin !== self.location.origin) return; // CDN requests go straight to the network

    if (url.pathname.indexOf('/palettes/') !== -1) {
        event.respondWith(cacheFirst(request, event));
        return;
    }
    event.respondWith(networkFirst(request, event));
});

function cachePut(request, response, event) {
    if (!response || !response.ok) return;
    var copy = response.clone();
    event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
        return cache.put(request, copy);
    }).catch(function () { /* quota or storage errors must not break the page */ }));
}

function networkFirst(request, event) {
    return fetch(request).then(function (response) {
        cachePut(request, response, event);
        return response;
    }).catch(function () {
        return caches.match(request, { ignoreSearch: true }).then(function (cached) {
            if (cached) return cached;
            if (request.mode === 'navigate') return caches.match('./index.html');
            return Response.error();
        });
    });
}

function cacheFirst(request, event) {
    return caches.match(request).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
            cachePut(request, response, event);
            return response;
        });
    });
}
