'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

const html = h.read('index.html').replace(/<!--[\s\S]*?-->/g, '');

test('deprecated apple web-app meta tag is paired with the standard tag', () => {
    if (/apple-mobile-web-app-capable/.test(html)) {
        assert.match(html, /name="mobile-web-app-capable"/);
    }
});

// Static check: every visible form control needs an accessible name.
// Accepted: an id matched by <label for>, aria-label, aria-labelledby, title,
// or an ancestor <label>. Controls built at runtime in js/ are not covered.
test('local scripts and stylesheets referenced by index.html exist', () => {
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
        .filter((u) => !/^(https?:|data:|#|\/\/)/.test(u));
    assert.ok(refs.length > 0);
    for (const ref of refs) {
        const clean = ref.split('?')[0].split('#')[0];
        if (!clean || clean.endsWith('/')) continue;
        assert.ok(h.exists(clean), 'index.html references missing file: ' + clean);
    }
});

test('every form control in index.html has an accessible name', () => {
    const labelFor = new Set([...html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/gi)].map((m) => m[1]));
    const tokens = html.matchAll(/<\/?label\b[^>]*>|<(input|select|textarea)\b[^>]*>/gi);
    let labelDepth = 0;
    const unnamed = [];
    for (const m of tokens) {
        const tag = m[0];
        if (/^<\/label/i.test(tag)) { labelDepth = Math.max(0, labelDepth - 1); continue; }
        if (/^<label/i.test(tag)) {
            if (!/\/\s*>$/.test(tag)) labelDepth++;
            continue;
        }
        if (/type="hidden"/i.test(tag)) continue;
        const id = (tag.match(/\bid="([^"]+)"/) || [])[1];
        const named = labelDepth > 0 ||
            (id && labelFor.has(id)) ||
            /\baria-label(ledby)?="/i.test(tag) ||
            /\btitle="/i.test(tag);
        if (!named) unnamed.push(tag.slice(0, 120));
    }
    assert.deepEqual(unnamed, [], 'unlabelled controls:\n' + unnamed.join('\n'));
});
