'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

const G = h.loadScripts(['project-guard.js']).PixelProjectGuard;
const png = 'data:image/png;base64,AAAA';
const fallback = { width: 32, height: 32 };

const cases = [
    ['valid project', { canvas: { width: 32, height: 32 }, layers: [{}], frames: [[png]] }, true],
    ['legacy pixel-array layer', { canvas: { width: 8, height: 8 }, frames: [[[1, 2, 3]]] }, true],
    ['empty cells are allowed', { canvas: { width: 4, height: 4 }, frames: [[null, png]] }, true],
    ['missing canvas uses current size', { frames: [[png]] }, true],
    ['null root', null, false],
    ['array root', [], false],
    ['width as string', { canvas: { width: '32', height: 32 } }, false],
    ['fractional width', { canvas: { width: 12.5, height: 32 } }, false],
    ['zero width', { canvas: { width: 0, height: 32 } }, false],
    ['width over 4096', { canvas: { width: 100000, height: 32 } }, false],
    ['NaN height', { canvas: { width: 32, height: NaN } }, false],
    ['frames not an array', { canvas: { width: 4, height: 4 }, frames: 'x' }, false],
    ['frame not an array', { canvas: { width: 4, height: 4 }, frames: ['x'] }, false],
    ['number as layer image', { canvas: { width: 4, height: 4 }, frames: [[12345]] }, false],
    ['non-data-url string', { canvas: { width: 4, height: 4 }, frames: [['http://evil']] }, false],
    ['more than 1000 frames', { canvas: { width: 1, height: 1 }, frames: Array.from({ length: 1001 }, () => [null]) }, false],
    ['more than 64 layers', { canvas: { width: 1, height: 1 }, layers: Array.from({ length: 65 }, () => ({})) }, false],
    ['over the pixel budget', { canvas: { width: 4096, height: 4096 }, frames: Array.from({ length: 10 }, () => [png]) }, false],
    ['4096 square single frame', { canvas: { width: 4096, height: 4096 }, frames: [[png]] }, true],
];

for (const [name, data, expected] of cases) {
    test('project guard: ' + name, () => {
        const result = G.validate(data, fallback);
        assert.equal(result.ok, expected, result.error || '');
        if (!expected) assert.ok(result.error, 'refusal must explain why');
    });
}
