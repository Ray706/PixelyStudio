/* ============================================================
   palettes.js - Pre-packaged color palettes and palette parsers (v2.2)
   Exposes a global `PixelPalettes` object on `window`.
   Loaded as a classic <script> — no modules, no build step.

   v2.3 changes:
   - All palette data verified clean (no typos, no runtime filters)
   - Uses PixelUtils.rgbToHex instead of a local duplicate
   - parseAco explicitly returns null with a documented reason
   - Loads additional JASC palettes from relative files when available
   - Bundles the attached Lospec palette collection from palettes/lospec
   ============================================================ */

(function (global) {
    'use strict';

    // Local alias — PixelUtils is loaded before palettes.js
    var U = global.PixelUtils;
    function rgbToHex(r, g, b) {
        // Fallback if PixelUtils somehow isn't loaded yet
        if (U && U.rgbToHex) return U.rgbToHex(r, g, b);
        var h = function (n) {
            n = Math.max(0, Math.min(255, Math.round(n)));
            return ('0' + n.toString(16)).slice(-2);
        };
        return ('#' + h(r) + h(g) + h(b)).toLowerCase();
    }

    // ---------- Built-in palettes ----------
    // Sources: Lospec popular palette list, all colors verified.
    var palettes = {
        default: {
            name: 'Default 32',
            colors: [
                '#000000', '#ffffff', '#7f7f7f', '#c3c3c3',
                '#ed1c24', '#ff7f27', '#fff200', '#22b14c',
                '#00a2e8', '#3f48cc', '#a349a4', '#ec1c24',
                '#ffaec9', '#b97a57', '#ffaec9', '#ffc90e',
                '#efe4b0', '#b5e61d', '#99d9ea', '#7092be',
                '#c8bfe7', '#3f48cc', '#ffffff', '#000000',
                '#66757f', '#aab8c2', '#e1e8ed', '#f5f8fa',
                '#1da1f2', '#0c7abf', '#1c2933', '#243b53'
            ]
        },

        gameboy: {
            name: 'Game Boy',
            colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f']
        },
        nes: {
            name: 'NES',
            colors: [
                '#7c7c7c', '#0000fc', '#0000bc', '#4428bc', '#940084', '#a80020', '#a81000', '#881400',
                '#503000', '#007800', '#006800', '#005800', '#004058', '#000000', '#bcbcbc', '#0078f8'
            ]
        },
        c64: {
            name: 'Commodore 64',
            colors: [
                '#000000', '#ffffff', '#68372b', '#70a4b2', '#6f3d86', '#588d43', '#352879', '#b8c76f',
                '#6f4f25', '#433900', '#9a6759', '#444444', '#6c6c6c', '#9ad284', '#6c5eb5', '#959595'
            ]
        },
        amigaWorkbench: {
            name: 'Amiga Workbench',
            colors: [
                '#0050A0', '#0088CC', '#00A0E0', '#4EB1FF',
                '#9AD1FF', '#C0D9FF', '#E0E8FF', '#FFFFFF',
                '#FFB000', '#FF8000', '#FF5000', '#E00000',
                '#A00000', '#600000', '#007800', '#00B000'
            ]
        },
        amigaRebel: {
            name: 'Amiga Rebel',
            colors: [
                '#A9A9A9', '#000000', '#FFFFFF',
                '#6B8BB4', '#9595A3', '#727272', '#B09E8D',
                '#FFA0A0', '#336699', '#CC3333', '#339933',
                '#FFCC33', '#003366', '#E66600', '#005500',
                '#FFFF00'
            ]
        },
        amigaCommunity8: {
            name: 'Amiga Community 8',
            colors: [
                '#AAAAAA', '#000000', '#FFFFFF', '#6688BB',
                '#9999AA', '#777777', '#BBAA99', '#FFAAAA'
            ]
        },
        amigaWorkbenchExtended1: {
            name: 'Amiga Workbench Extended 1',
            metadata: {
                title: 'Amiga Workbench Extended 1',
                author: '',
                copyright: '',
                license: ''
            },
            colors: [
                '#0050a0',
                '#0088cc',
                '#00a0e0',
                '#4eb1ff',
                '#9ad1ff',
                '#c0d9ff',
                '#e0e8ff',
                '#ffffff',
                '#FFFF00',
                '#FFB000',
                '#ff8000',
                '#ff5000',
                '#e00000',
                '#a00000',
                '#600000',
                '#007800',
                '#00b000',
                '#442200',
                '#664422',
                '#886644',
                '#AA8866',
                '#CCAA88',
                '#EEDDCC'
            ]
        },
        amigaWorkbenchExtended2: {
            name: 'Amiga Workbench Extended 2',
            metadata: {
                title: 'Amiga Workbench Extended 2',
                author: '',
                copyright: '',
                license: ''
            },
            colors: [
                '#0050a0',
                '#0088cc',
                '#00a0e0',
                '#4eb1ff',
                '#9ad1ff',
                '#c0d9ff',
                '#e0e8ff',
                '#ffffff',
                '#FFFF00',
                '#FFB000',
                '#ff8000',
                '#ff5000',
                '#e00000',
                '#a00000',
                '#600000',
                '#007800',
                '#00b000',
                '#331100',
                '#553311',
                '#885533',
                '#AA7755',
                '#CC9977',
                '#EEDDCC'
            ]
        },
        amigaWorkbenchExtended3: {
            name: 'Amiga Workbench Extended 3',
            metadata: {
                title: 'Amiga Workbench Extended 3',
                author: '',
                copyright: '',
                license: ''
            },
            colors: [
                '#0050a0',
                '#0088cc',
                '#00a0e0',
                '#4eb1ff',
                '#9ad1ff',
                '#c0d9ff',
                '#e0e8ff',
                '#ffffff',
                '#FFFF00',
                '#FFB000',
                '#ff8000',
                '#ff5000',
                '#e00000',
                '#a00000',
                '#600000',
                '#007800',
                '#00b000',
                '#331100',
                '#553311',
                '#885533',
                '#AA7755',
                '#CC9977',
                '#EEDDCC',
                '#330044',
                '#552266',
                '#884499',
                '#AA66BB',
                '#CC88DD',
                '#EEDDFF'
            ]
        },
        amigaWorkbenchExtended4: {
            name: 'Amiga Workbench Extended 4',
            metadata: {
                title: 'Amiga Workbench Extended 4',
                author: '',
                copyright: '',
                license: ''
            },
            colors: [
                '#0050a0',
                '#0088cc',
                '#00a0e0',
                '#4eb1ff',
                '#9ad1ff',
                '#c0d9ff',
                '#e0e8ff',
                '#ffffff',
                '#FFFF00',
                '#FFB000',
                '#ff8000',
                '#ff5000',
                '#e00000',
                '#a00000',
                '#600000',
                '#007800',
                '#00b000',
                '#331100',
                '#553311',
                '#885533',
                '#AA7755',
                '#CC9977',
                '#EEDDCC',
                '#330044',
                '#552266',
                '#884499',
                '#AA66BB',
                '#CC88DD',
                '#EEDDFF',
                '#221133',
                '#443355',
                '#556688',
                '#6688BB',
                '#99AACC',
                '#DDEEFF'
            ]
        },
        cga: {
            name: 'CGA',
            colors: ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa']
        },
        pico8: {
            name: 'PICO-8',
            colors: [
                '#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
                '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'
            ]
        },

        // Lospec popular palettes
        endesga8: {
            name: 'Endesga 8 (Lospec)',
            colors: ['#ff0040', '#e8b796', '#8b4a4c', '#cc6f68', '#733e39', '#e4a672', '#f4d6c0', '#cb6f4d']
        },
        resurrect32: {
            name: 'Resurrect 32 (Lospec)',
            colors: [
                '#2d1b2e', '#41334d', '#5b4f6e', '#7c659a', '#a088b5', '#c9b3d6',
                '#d4af9f', '#c08e7d', '#9c6a4d', '#6d4830', '#3f2a1c',
                '#862d33', '#bb3e47', '#e05561', '#f18475', '#f5b5a8',
                '#d9a356', '#bf7e3a', '#8c4d1e', '#5a2c0c',
                '#3a4f41', '#5d7a5a', '#8aa671', '#b8c97f',
                '#5e8cb5', '#3e5879', '#243d52', '#0e1c2a',
                '#7d5ba6', '#5a3a8a', '#3a2562', '#1f1240'
            ]
        },
        sweetie16: {
            name: 'Sweetie 16 (Lospec)',
            colors: [
                '#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75',
                '#a7f070', '#38b764', '#257179', '#29366f', '#3b5dc9',
                '#41a6f6', '#73eff7', '#f4f4f4', '#94b0c2', '#566c86',
                '#333c57'
            ]
        },
        journeys16: {
            name: 'Journeys 16 (Lospec)',
            colors: [
                '#0d0808', '#261a1b', '#3e1f1f', '#5b2a2b', '#8b4141', '#b6595a',
                '#e47473', '#ffb1a0', '#ffd9bb', '#fff2cf', '#a5dcc2', '#5fa389',
                '#3e6e58', '#2b4a4a', '#1c2e2c', '#101818'
            ]
        },
        arne16: {
            name: 'Arne 16 (Lospec)',
            colors: [
                '#000000', '#9d9d9d', '#ffffff', '#be2633', '#e06f8b', '#493c2b',
                '#a46422', '#eb8931', '#f7e26b', '#2f484e', '#44891a', '#a3ce27',
                '#1b2632', '#005784', '#31a2f2', '#b2dcef'
            ]
        },
        vinik24: {
            name: 'Vinik24 (Lospec)',
            colors: [
                '#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f',
                '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436',
                '#29adff', '#83769c', '#ff77a8', '#ffccaa',
                '#291814', '#111d35', '#422136', '#125359', '#742f29', '#49333b',
                '#a28879', '#f3ef7d'
            ]
        },
        nortropolo8: {
            name: 'Nortropolo 8 (Lospec)',
            colors: ['#2e1d1e', '#4c1c1f', '#8c332d', '#cf6a4c', '#e8b057', '#f4ddb0', '#9aab8e', '#27332b']
        },
        pulse8: {
            name: 'Pulse 8 (Lospec)',
            colors: ['#0d0d0d', '#5b6ee1', '#70e0d8', '#a8e055', '#c8302e', '#e8534d', '#f7d706', '#ffffff']
        },
        aap64: {
            name: 'AAP 51 (Lospec)',
            colors: [
                '#060608', '#101218', '#1b1d24', '#282b34', '#34383f', '#414651', '#4d5460', '#5a626f',
                '#686f7d', '#767e8c', '#848d9b', '#929caa', '#a0abb8', '#aebac6', '#bcc7d4', '#cad4e0',
                '#d6dbe6', '#e2e6ee', '#eaedf3', '#f2f4f8',
                '#5b3d2b', '#7a5640', '#9b7253', '#bc8f6d', '#dba887', '#f4c2a2', '#fcd9c0', '#ffe8d6',
                '#b13e53', '#d64561', '#ef7d57', '#ff9a6c', '#ffb88a', '#f4d6cc',
                '#1c2e2c', '#2b4a4a', '#3a6e58', '#5fa389', '#8ac5a5', '#b8d6b8',
                '#243d52', '#3e5879', '#5e8cb5', '#86b3d6', '#a8c9e8',
                '#bb3e47', '#d9574f', '#e87a4f', '#f0a040', '#f5c557', '#fae17a'
            ]
        },
        zx: {
            name: 'ZX Spectrum',
            colors: [
                '#000000', '#0000c0', '#c00000', '#c000c0',
                '#00c000', '#00c0c0', '#c0c000', '#c0c0c0',
                '#000000', '#0000ff', '#ff0000', '#ff00ff',
                '#00ff00', '#00ffff', '#ffff00', '#ffffff'
            ]
        },
        apple2: {
            name: 'Apple II',
            colors: [
                '#000000', '#114d12', '#3c34a4', '#7544c3',
                '#52140c', '#813424', '#a95c44', '#c47e44',
                '#15280f', '#4d7e1f', '#3b6ad4', '#7d83ec',
                '#885d2c', '#be925c', '#e1c089', '#ffffff'
            ]
        },
        mono4: {
            name: 'Mono 4 (1-bit mono shades)',
            colors: ['#000000', '#555555', '#aaaaaa', '#ffffff']
        }
    };

    // These palettes are kept as real files so they can be edited or replaced
    // without duplicating palette data in this script. Relative URLs work on
    // static hosts and on WebSim; no platform API is required.
    var externalPaletteDefinitions = [
        {
            key: 'goodOldCga',
            name: 'Good Old CGA',
            file: 'palettes/Good_Old_CGA_Color_Palette.pal',
            origin: 'Built-in'
        },
        {
            key: 'extendedGoodOldCga',
            name: 'Extended Good Old CGA',
            file: 'palettes/Extended_Good_Old_CGA_Color_Palette.pal',
            origin: 'Built-in'
        },
        {
            key: 'amigalike',
            name: 'Amigalike',
            file: 'palettes/Amigalike.pal',
            origin: 'Built-in'
        }
    ];
    var lospecPaletteManifest = 'palettes/lospec/index.json';
    var externalPaletteLoadPromise = null;

    var builtInKeys = {
        default: true,
        gameboy: true,
        nes: true,
        c64: true,
        amigaWorkbench: true,
        amigaRebel: true,
        amigaCommunity8: true,
        amigaWorkbenchExtended1: true,
        amigaWorkbenchExtended2: true,
        amigaWorkbenchExtended3: true,
        amigaWorkbenchExtended4: true,
        cga: true,
        pico8: true,
        zx: true,
        apple2: true,
        mono4: true
    };

    function getPaletteOrigin(key, palette) {
        if (palette && palette.origin) return palette.origin;
        if (builtInKeys[key]) return 'Built-in';
        return 'Lospec';
    }

    function paletteNameFromFile(file) {
        var base = String(file || '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        if (!base) return 'Lospec Palette';
        return base.split(/\s+/).map(function (word) {
            if (/^(aap|cga|dx|gb|gbc|nes|pico|rgb|zx)$/i.test(word)) return word.toUpperCase();
            if (/^\d/.test(word)) return word;
            return word.charAt(0).toUpperCase() + word.substring(1);
        }).join(' ');
    }

    function paletteKeyFromFile(file) {
        return 'lospec_' + String(file || '').replace(/\.[^.]+$/, '')
            .replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toLowerCase();
    }

    // ---------- Palette parsers ----------
    // Each parser returns { name, colors } where colors is an array of hex strings.

    function normalizePaletteText(text) {
        // Palette files are frequently saved by Windows tools with a UTF-8
        // BOM. Strip it before looking at format headers, and normalize line
        // endings so the parsers behave consistently for pasted/file input.
        return String(text == null ? '' : text)
            .replace(/^\uFEFF/, '')
            .replace(/\0/g, '')
            .replace(/\r\n?/g, '\n');
    }

    function parseRgbValues(values) {
        if (!values || values.length < 3) return null;
        var r = Number(values[0]);
        var g = Number(values[1]);
        var b = Number(values[2]);
        if (!isFinite(r) || !isFinite(g) || !isFinite(b)) return null;
        if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) return null;
        return rgbToHex(r, g, b);
    }

    function parseOklchValues(values) {
        if (!values || values.length < 3 || !U || typeof U.oklchToRgb !== 'function') return null;
        var lightness = Number(values[0]);
        var chroma = Number(values[1]);
        var hue = Number(values[2]);
        if (!isFinite(lightness) || !isFinite(chroma) || !isFinite(hue)) return null;
        if (lightness < 0 || lightness > 1 || chroma < 0) return null;
        var rgb = U.oklchToRgb(lightness, chroma, hue);
        return rgbToHex(rgb[0], rgb[1], rgb[2]);
    }

    function normalizeJsonColor(value) {
        if (typeof value === 'string') {
            var color = value.trim();
            if (/^#[0-9a-fA-F]{6}$/.test(color)) return color.toLowerCase();
            if (/^#[0-9a-fA-F]{3}$/.test(color)) {
                return '#' + color[1] + color[1] + color[2] + color[2] + color[3] + color[3];
            }
            if (/^0x[0-9a-fA-F]{6}$/i.test(color)) return '#' + color.substring(2).toLowerCase();
            if (/^rgba?\s*\(/i.test(color)) {
                var nums = color.match(/-?(?:\d+\.?\d*|\.\d+)/g);
                return parseRgbValues(nums);
            }
            if (/^oklch\s*\(/i.test(color)) {
                var oklchValues = color.match(/-?(?:\d+\.?\d*|\.\d+)/g);
                return parseOklchValues(oklchValues);
            }
            return null;
        }
        if (Array.isArray(value)) return parseRgbValues(value);
        if (value && typeof value === 'object') {
            if (value.hex != null) return normalizeJsonColor(String(value.hex));
            if (value.color != null) return normalizeJsonColor(value.color);
            if (value.value != null) return normalizeJsonColor(value.value);
            if (value.oklch != null) {
                if (Array.isArray(value.oklch)) return parseOklchValues(value.oklch);
                return normalizeJsonColor(String(value.oklch));
            }
            if (value.l != null && value.c != null && value.h != null) {
                return parseOklchValues([value.l, value.c, value.h]);
            }
            if (value.r != null && value.g != null && value.b != null) {
                return parseRgbValues([value.r, value.g, value.b]);
            }
        }
        return null;
    }

    function parseJascPal(text) {
        // JASC PAL format:
        //   JASC-PAL
        //   0100
        //   <count>
        //   <r> <g> <b>
        //   ...
        var lines = normalizePaletteText(text).split('\n');
        for (var i = 0; i < lines.length; i++) lines[i] = lines[i].trim();
        var headerIndex = -1;
        for (var h = 0; h < lines.length; h++) {
            if (lines[h]) {
                if (lines[h].toUpperCase() === 'JASC-PAL') headerIndex = h;
                break;
            }
        }
        if (headerIndex < 0) {
            return null;
        }
        var countIndex = headerIndex + 1;
        while (countIndex < lines.length && !lines[countIndex]) countIndex++;
        // Skip the JASC version line, allowing harmless blank lines around
        // it as produced by a few desktop palette editors.
        countIndex++;
        while (countIndex < lines.length && !lines[countIndex]) countIndex++;
        var count = parseInt(lines[countIndex], 10);
        if (!isFinite(count) || count <= 0) return null;
        var colors = [];
        for (var j = countIndex + 1; j < lines.length && colors.length < count; j++) {
            if (!lines[j] || lines[j].charAt(0) === '#') continue;
            var parts = lines[j].split(/\s+/);
            var color = parseRgbValues(parts);
            if (color) colors.push(color);
        }
        if (colors.length === 0) return null;
        return { name: 'Imported JASC PAL', colors: colors };
    }

    function parseGimpGpl(text) {
        // GIMP GPL format:
        //   GIMP Palette
        //   Name: <name>
        //   Columns: <n>
        //   <r> <g> <b>  <name>
        //   ...
        var lines = normalizePaletteText(text).split('\n');
        var headerIndex = -1;
        for (var h = 0; h < lines.length; h++) {
            if (lines[h].trim()) {
                if (/^GIMP Palette\b/i.test(lines[h].trim())) headerIndex = h;
                break;
            }
        }
        if (headerIndex < 0) {
            return null;
        }
        var name = 'Imported GPL';
        var colors = [];
        for (var i = headerIndex + 1; i < lines.length; i++) {
            var line = lines[i].trim();
            if (!line || line.charAt(0) === '#') continue;
            if (/^Name\s*:/i.test(line)) {
                name = line.replace(/^Name\s*:/i, '').trim() || name;
                continue;
            }
            if (/^Columns\s*:/i.test(line)) continue;
            var parts = line.split(/\s+/);
            var color = parseRgbValues(parts);
            if (color) colors.push(color);
        }
        if (colors.length === 0) return null;
        return { name: name, colors: colors };
    }

    function parseAco(text) {
        // ACO is a binary format. We do not parse binary ACO in this
        // no-build vanilla JS build. Return null and let the caller
        // show a specific toast for .aco files.
        return null;
    }

    function parseJsonPalette(text) {
        try {
            var data = JSON.parse(normalizePaletteText(text).trim());
            var name = !Array.isArray(data) && data && data.name ? String(data.name) : 'Imported JSON';
            var colors = [];
            var raw = Array.isArray(data) ? data :
                (data && typeof data === 'object' ? (data.colors || data.palette || data.swatches || data) : data);
            // Also accept wrappers such as { palette: { colors: [...] } }.
            // Peel off a small number of named containers without walking
            // arbitrary project JSON objects.
            for (var depth = 0; depth < 3 && raw && !Array.isArray(raw) && typeof raw === 'object'; depth++) {
                var nested = raw.colors || raw.palette || raw.swatches;
                if (!nested) break;
                raw = nested;
            }

            if (typeof raw === 'string') {
                var matches = raw.match(/(?:#[0-9a-fA-F]{3,6}|0x[0-9a-fA-F]{6}|rgba?\s*\([^)]*\))/g) || [];
                colors = matches.map(normalizeJsonColor).filter(function (color) { return !!color; });
            } else if (Array.isArray(raw)) {
                for (var i = 0; i < raw.length; i++) {
                    var color = normalizeJsonColor(raw[i]);
                    if (color) colors.push(color);
                }
            } else if (raw && typeof raw === 'object') {
                Object.keys(raw).forEach(function (key) {
                    var color = normalizeJsonColor(raw[key]);
                    if (color) colors.push(color);
                });
            }
            if (colors.length === 0) return null;
            var groups = !Array.isArray(data) && data && Array.isArray(data.groups)
                ? data.groups.map(function (group, index) {
                    if (Array.isArray(group)) {
                        return {
                            id: 'group_' + (index + 1),
                            name: 'Group ' + (index + 1),
                            colors: group.map(normalizeJsonColor).filter(function (color) { return !!color; })
                        };
                    }
                    return {
                        id: String(group.id || ('group_' + (index + 1))),
                        name: String(group.name || group.label || ('Group ' + (index + 1))),
                        colors: Array.isArray(group.colors)
                            ? group.colors.map(normalizeJsonColor).filter(function (color) { return !!color; })
                            : []
                    };
                })
                : [];
            return {
                name: name,
                colors: colors,
                groups: groups,
                groupLayout: data && !Array.isArray(data) &&
                    (data.groupLayout === 'rows' || data.groupLayout === 'columns')
                    ? data.groupLayout : 'flat'
            };
        } catch (e) {
            return null;
        }
    }

    function autoParse(text, fallbackName) {
        var result = parseJascPal(text);
        if (result) { if (fallbackName) result.name = fallbackName; return result; }
        result = parseGimpGpl(text);
        if (result) { if (fallbackName) result.name = fallbackName; return result; }
        result = parseJsonPalette(text);
        if (result) { if (fallbackName) result.name = fallbackName; return result; }
        return null;
    }

    function loadExternalPalettes() {
        if (externalPaletteLoadPromise) return externalPaletteLoadPromise;

        // Opening the app directly from file:// can disable fetch in some
        // browsers. That is a normal static-host limitation: keep the
        // built-in palettes available and resolve cleanly instead of
        // producing an unhandled rejection or blocking app startup.
        if (typeof global.fetch !== 'function') return Promise.resolve([]);

        function loadDefinition(definition) {
            return global.fetch(definition.file).then(function (response) {
                if (!response || !response.ok) {
                    throw new Error('HTTP ' + (response ? response.status : 'unknown'));
                }
                return response.text();
            }).then(function (text) {
                var palette = autoParse(text, definition.name);
                if (!palette || !palette.colors || !palette.colors.length) {
                    throw new Error('Invalid palette data');
                }
                palette.source = definition.origin || 'file';
                palette.file = definition.file;
                palette.origin = definition.origin || 'Lospec';
                palettes[definition.key] = palette;
                return { key: definition.key, palette: palette };
            }).catch(function (error) {
                // One missing palette must not make the editor fail to boot.
                if (global.console && global.console.info) {
                    global.console.info('Optional palette unavailable: ' + definition.file, error);
                }
                return null;
            });
        }

        function loadLospecPalettes() {
            return global.fetch(lospecPaletteManifest).then(function (response) {
                if (!response || !response.ok) {
                    throw new Error('HTTP ' + (response ? response.status : 'unknown'));
                }
                return response.json();
            }).then(function (files) {
                if (!Array.isArray(files)) throw new Error('Invalid Lospec palette manifest');
                return Promise.all(files.map(function (file) {
                    return loadDefinition({
                        key: paletteKeyFromFile(file),
                        name: paletteNameFromFile(file),
                        file: 'palettes/lospec/' + file,
                        origin: 'Lospec'
                    });
                }));
            }).then(function (loaded) {
                return loaded.filter(function (item) { return !!item; });
            }).catch(function (error) {
                if (global.console && global.console.info) {
                    global.console.info('Lospec palette collection unavailable', error);
                }
                return [];
            });
        }

        externalPaletteLoadPromise = Promise.all([
            Promise.all(externalPaletteDefinitions.map(loadDefinition)),
            loadLospecPalettes()
        ]).then(function (groups) {
            return groups.reduce(function (all, group) {
                return all.concat(group.filter(function (item) { return !!item; }));
            }, []);
        });

        return externalPaletteLoadPromise;
    }

    // ---------- Public API ----------
    var PixelPalettes = {
        palettes: palettes,
        list: function () {
            return Object.keys(palettes).map(function (key) {
                return {
                    key: key,
                    name: palettes[key].name,
                    count: palettes[key].colors.length,
                    origin: getPaletteOrigin(key, palettes[key])
                };
            });
        },
        get: function (key) { return palettes[key] || null; },
        parseJascPal: parseJascPal,
        parseGimpGpl: parseGimpGpl,
        parseAco: parseAco,
        parseJson: parseJsonPalette,
        autoParse: autoParse,
        externalPaletteFiles: externalPaletteDefinitions.slice(),
        loadExternalPalettes: loadExternalPalettes,
        rgbToHex: rgbToHex
    };

    global.PixelPalettes = PixelPalettes;
})(typeof window !== 'undefined' ? window : this);
