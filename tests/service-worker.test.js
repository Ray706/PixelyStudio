'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const h = require('./helpers');

// Evaluate service-worker.js with a stub `self` so its top-level state can be read.
function loadWorker() {
    const self = { location: { origin: 'https://example.test' }, addEventListener() {}, skipWaiting() {} };
    const context = vm.createContext({ self, URL, Response, caches: {}, console });
    vm.runInContext(h.read('service-worker.js'), context, { filename: 'service-worker.js' });
    return context;
}
const sw = loadWorker();
const version = h.loadScripts(['version.js']).PixelyVersion;
const normalize = (p) => p.replace(/^\.\//, '');

test('every app-shell entry exists on disk', () => {
    for (const entry of sw.APP_SHELL) {
        if (entry === './') continue;
        assert.ok(h.exists(normalize(entry)), 'missing ' + entry);
    }
});

test('app shell covers every local script and stylesheet in index.html', () => {
    const html = h.read('index.html');
    const shell = new Set(sw.APP_SHELL.map(normalize));
    const refs = [
        ...html.matchAll(/<script[^>]+src="([^"]+)"/g),
        ...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g),
    ].map((m) => m[1]).filter((u) => !/^(https?:|data:|\/\/)/.test(u));
    for (const ref of refs) {
        assert.ok(shell.has(normalize(ref)), ref + ' is loaded by index.html but not precached');
    }
});

test('service worker release matches version.js', () => {
    assert.equal(sw.APP_VERSION, version.app);
    assert.equal(sw.CACHE_NAME, 'pixely-studio-v' + version.app);
});

test('README states the app release and project file format', () => {
    const readme = h.read('README.md');
    assert.ok(readme.includes('App release ' + version.app + ';'), 'README lacks app release ' + version.app);
    assert.ok(readme.includes('project file format ' + version.format), 'README lacks file format ' + version.format);
});

test('project JSON takes its format version from version.js', () => {
    const script = h.readApp();
    assert.match(script, /version: PixelyVersion\.format,/);
    assert.doesNotMatch(script, /version: '\d+\.\d+',/);
});
