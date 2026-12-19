'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const h = require('./helpers');

const PP = h.loadScripts(['utils.js', 'palettes.js']).PixelPalettes;
const LOSPEC_DIR = 'palettes/lospec';
const manifest = JSON.parse(h.read(path.join(LOSPEC_DIR, 'index.json')));
const diskFiles = fs.readdirSync(path.join(h.ROOT, LOSPEC_DIR))
    .filter((f) => f.endsWith('.pal')).sort();
const HEX = /^#[0-9a-f]{6}$/i;

test('lospec manifest lists exactly the .pal files on disk', () => {
    assert.equal(new Set(manifest).size, manifest.length, 'manifest has duplicate entries');
    assert.deepEqual([...manifest].sort(), diskFiles);
});

test('every lospec palette parses as JASC PAL with valid colours', () => {
    for (const file of diskFiles) {
        const parsed = PP.parseJascPal(h.read(path.join(LOSPEC_DIR, file)));
        assert.ok(parsed && Array.isArray(parsed.colors), file + ' did not parse');
        assert.ok(parsed.colors.length > 0, file + ' has no colours');
        for (const color of parsed.colors) {
            assert.match(String(color), HEX, file + ' has a bad colour: ' + color);
        }
    }
});

test('file-backed classic palettes exist on disk', () => {
    for (const entry of PP.externalPaletteFiles) {
        assert.ok(h.exists(entry.file), 'missing ' + entry.file);
    }
});

test('built-in palette entries are well formed', () => {
    const list = PP.list();
    const keys = new Set(list.map((p) => p.key));
    assert.equal(keys.size, list.length, 'duplicate palette keys');
    for (const item of list) {
        const palette = PP.get(item.key);
        assert.ok(palette.colors.length > 0, item.key + ' is empty');
        for (const color of palette.colors) {
            assert.match(String(color), HEX, item.key + ' has a bad colour: ' + color);
        }
    }
});

test('palette names use the Lospec spelling', () => {
    for (const item of PP.list()) {
        assert.doesNotMatch(item.name, /LosSpec/, item.name);
    }
});

test('docs state the on-disk Lospec count and no stale counts', () => {
    const n = String(diskFiles.length);
    const docs = ['README.md', 'THIRD-PARTY-NOTICES.md'].map((f) => [f, h.read(f)]);
    for (const [name, text] of docs) {
        assert.match(text, new RegExp('\\b' + n + '\\b'), name + ' does not state ' + n);
        assert.doesNotMatch(text, /\b(351|173|159|195|181)\b/, name + ' has a stale palette count');
    }
});

test('third-party notices cover the Lospec palette collection', () => {
    const notices = h.read('THIRD-PARTY-NOTICES.md');
    assert.match(notices, /## Lospec palette collection/);
    assert.match(notices, /palettes\/lospec\//);
    assert.match(notices, /lospec\.com/);
});
