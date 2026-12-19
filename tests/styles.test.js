'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

const css = h.read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');

test('.guide-line does not remove its outline without a visible replacement', () => {
    const base = css.match(/\.guide-line\s*\{([^}]*)\}/);
    assert.ok(base, '.guide-line rule not found');
    assert.doesNotMatch(base[1], /outline:\s*none/);
    const focus = css.match(/\.guide-line:focus-visible\s*\{([^}]*)\}/);
    assert.ok(focus, '.guide-line:focus-visible rule not found');
    assert.match(focus[1], /outline:\s*2px\s+solid/);
});
