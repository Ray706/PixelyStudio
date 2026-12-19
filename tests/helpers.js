'use strict';
// Shared helpers for the Pixely Studio test suite. Node built-ins only.
// The app's scripts are classic browser scripts that attach to `window`,
// so they are evaluated in a sandbox that provides a bare `window`.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function read(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function exists(relPath) {
    return fs.existsSync(path.join(ROOT, relPath));
}

// The editor's source: every file in js/app/, in load order.
function readApp() {
    return fs.readdirSync(path.join(ROOT, 'js/app')).sort()
        .map((f) => read('js/app/' + f)).join('\n');
}

// Evaluate classic scripts in order and return the sandbox's `window`.
function loadScripts(relPaths) {
    const window = {};
    const context = vm.createContext({ window, console, Math, JSON, Object, Array, String, Number, isFinite, parseInt });
    context.self = context.window = window;
    for (const relPath of relPaths) {
        vm.runInContext(read(relPath), context, { filename: relPath });
    }
    return window;
}

module.exports = { ROOT, readApp, read, exists, loadScripts };
