'use strict';
const test = require('node:test');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const h = require('./helpers');

const script = h.readApp();

// Pre-rename keys, read only as a one-time fallback by readPref in js/app/.
// Do not write to these, and do not add to this list.
const LEGACY_KEYS = new Set(['pixely_xform_bar', 'pixely_loop_preview']);

test('storage keys share the pixelcraft_ prefix, apart from listed legacy fallbacks', () => {
    const keys = [...script.matchAll(/'(pixel(?:craft|y)_[a-z0-9_]+)'/g)].map((m) => m[1]);
    assert.ok(keys.length > 0, 'no storage keys found');
    for (const key of keys) {
        if (LEGACY_KEYS.has(key)) continue;
        assert.ok(key.startsWith('pixelcraft_'), 'unexpected storage key: ' + key);
    }
});

test('legacy keys are only read through readPref', () => {
    for (const key of LEGACY_KEYS) {
        const uses = script.split("'" + key + "'").length - 1;
        assert.equal(uses, 1, key + ' should appear once, as a readPref fallback');
    }
});

test('readPref copies a legacy value to the new key once, then drops the old key', () => {
    const m = script.match(/    function readPref\(storage, key, legacyKey\) \{[\s\S]*?\n    \}\n/);
    assert.ok(m, 'readPref not found in js/app/');
    const readPref = vm.runInNewContext(m[0] + ';readPref', {});
    const data = new Map([['pixely_loop_preview', '{"x":1}']]);
    const storage = {
        getItem: (k) => (data.has(k) ? data.get(k) : null),
        setItem: (k, v) => data.set(k, String(v)),
        removeItem: (k) => data.delete(k),
    };
    assert.equal(readPref(storage, 'pixelcraft_loop_preview', 'pixely_loop_preview'), '{"x":1}');
    assert.equal(data.get('pixelcraft_loop_preview'), '{"x":1}');
    assert.equal(data.has('pixely_loop_preview'), false);
    data.set('pixelcraft_loop_preview', 'new');
    assert.equal(readPref(storage, 'pixelcraft_loop_preview', 'pixely_loop_preview'), 'new');
});
