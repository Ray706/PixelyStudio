/* ============================================================
   utils.js - Shared helpers for Pixely Studio
   Exposes `PixelUtils` on `window`. Classic <script>, no build.
   ============================================================ */

(function (global) {
    'use strict';

    // ---------- Color helpers ----------
    function hexToRgb(hex) {
        if (!hex) return [0, 0, 0];
        if (typeof hex !== 'string') return [0, 0, 0];
        hex = hex.trim();
        // Expand #abc → #aabbcc
        if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
            hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
        }
        var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        if (!m) return [0, 0, 0];
        return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
    }

    function rgbToHex(r, g, b) {
        var h = function (n) {
            n = Math.max(0, Math.min(255, Math.round(n)));
            return ('0' + n.toString(16)).slice(-2);
        };
        return ('#' + h(r) + h(g) + h(b)).toLowerCase();
    }

    function rgbaString(r, g, b, a) {
        if (a === undefined) a = 1;
        return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + a + ')';
    }

    function interpolateColors(c1, c2, ratio, space) {
        var rgb1 = hexToRgb(c1);
        var rgb2 = hexToRgb(c2);
        ratio = clampNumber(ratio, 0, 1);
        space = space || 'srgb';
        if (space === 'hsv') {
            var hsv1 = rgbToHsv(rgb1[0], rgb1[1], rgb1[2]);
            var hsv2 = rgbToHsv(rgb2[0], rgb2[1], rgb2[2]);
            var hue1 = hsv1[1] < 0.0001 ? hsv2[0] : hsv1[0];
            var hue2 = hsv2[1] < 0.0001 ? hue1 : hsv2[0];
            return rgbToHex.apply(null, hsvToRgb(
                hue1 + shortestHueDelta(hue1, hue2) * ratio,
                hsv1[1] + (hsv2[1] - hsv1[1]) * ratio,
                hsv1[2] + (hsv2[2] - hsv1[2]) * ratio
            ));
        }
        if (space === 'oklch') {
            var lch1 = rgbToOklch(rgb1[0], rgb1[1], rgb1[2]);
            var lch2 = rgbToOklch(rgb2[0], rgb2[1], rgb2[2]);
            var lchHue1 = lch1[1] < 0.0001 ? lch2[2] : lch1[2];
            var lchHue2 = lch2[1] < 0.0001 ? lchHue1 : lch2[2];
            var lchRgb = oklchToRgb(
                lch1[0] + (lch2[0] - lch1[0]) * ratio,
                lch1[1] + (lch2[1] - lch1[1]) * ratio,
                lchHue1 + shortestHueDelta(lchHue1, lchHue2) * ratio
            );
            return rgbToHex(lchRgb[0], lchRgb[1], lchRgb[2]);
        }
        if (space === 'linear-rgb') {
            return rgbToHex(
                linearToSrgb(srgbToLinear(rgb1[0]) + (srgbToLinear(rgb2[0]) - srgbToLinear(rgb1[0])) * ratio),
                linearToSrgb(srgbToLinear(rgb1[1]) + (srgbToLinear(rgb2[1]) - srgbToLinear(rgb1[1])) * ratio),
                linearToSrgb(srgbToLinear(rgb1[2]) + (srgbToLinear(rgb2[2]) - srgbToLinear(rgb1[2])) * ratio)
            );
        }
        return rgbToHex(
            rgb1[0] + (rgb2[0] - rgb1[0]) * ratio,
            rgb1[1] + (rgb2[1] - rgb1[1]) * ratio,
            rgb1[2] + (rgb2[2] - rgb1[2]) * ratio
        );
    }

    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        var max = Math.max(r, g, b), min = Math.min(r, g, b);
        var h, s, l = (max + min) / 2;
        if (max === min) { h = s = 0; }
        else {
            var d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }
        return [h * 360, s, l];
    }

    function hslToRgb(h, s, l) {
        h /= 360;
        var r, g, b;
        if (s === 0) { r = g = b = l; }
        else {
            var hue2rgb = function (p, q, t) {
                if (t < 0) t += 1;
                if (t > 1) t -= 1;
                if (t < 1 / 6) return p + (q - p) * 6 * t;
                if (t < 1 / 2) return q;
                if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
                return p;
            };
            var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            var p = 2 * l - q;
            r = hue2rgb(p, q, h + 1 / 3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1 / 3);
        }
        return [r * 255, g * 255, b * 255];
    }

    // Actual HSV helpers for the color editor. The legacy HSL helpers remain
    // public for compatibility with older project code.
    function clampNumber(value, min, max) {
        return Math.max(min, Math.min(max, Number(value) || 0));
    }

    function rgbToHsv(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        var max = Math.max(r, g, b), min = Math.min(r, g, b);
        var d = max - min;
        var h = 0;
        var s = max === 0 ? 0 : d / max;
        if (d !== 0) {
            if (max === r) h = ((g - b) / d) % 6;
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h *= 60;
            if (h < 0) h += 360;
        }
        return [h, s, max];
    }

    function hsvToRgb(h, s, v) {
        h = ((h % 360) + 360) % 360;
        s = clampNumber(s, 0, 1);
        v = clampNumber(v, 0, 1);
        var c = v * s;
        var x = c * (1 - Math.abs((h / 60) % 2 - 1));
        var m = v - c;
        var rgb;
        if (h < 60) rgb = [c, x, 0];
        else if (h < 120) rgb = [x, c, 0];
        else if (h < 180) rgb = [0, c, x];
        else if (h < 240) rgb = [0, x, c];
        else if (h < 300) rgb = [x, 0, c];
        else rgb = [c, 0, x];
        return [(rgb[0] + m) * 255, (rgb[1] + m) * 255, (rgb[2] + m) * 255];
    }

    // CMYK values are normalized to 0..1. CMYKA's alpha channel remains
    // separate in the editor, just like HSVA, HSLA, and RGBA.
    function rgbToCmyk(r, g, b) {
        r = clampNumber(r, 0, 255) / 255;
        g = clampNumber(g, 0, 255) / 255;
        b = clampNumber(b, 0, 255) / 255;
        var k = 1 - Math.max(r, g, b);
        if (k >= 0.999999) return [0, 0, 0, 1];
        var scale = 1 - k;
        return [
            (1 - r - k) / scale,
            (1 - g - k) / scale,
            (1 - b - k) / scale,
            k
        ];
    }

    function cmykToRgb(c, m, y, k) {
        c = clampNumber(c, 0, 1);
        m = clampNumber(m, 0, 1);
        y = clampNumber(y, 0, 1);
        k = clampNumber(k, 0, 1);
        return [
            255 * (1 - c) * (1 - k),
            255 * (1 - m) * (1 - k),
            255 * (1 - y) * (1 - k)
        ];
    }

    function cubeRoot(value) {
        return Math.cbrt ? Math.cbrt(value) :
            (value < 0 ? -Math.pow(-value, 1 / 3) : Math.pow(value, 1 / 3));
    }

    function srgbToLinear(value) {
        value /= 255;
        return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    }

    function linearToSrgb(value, allowOutOfGamut) {
        if (!allowOutOfGamut) value = clampNumber(value, 0, 1);
        return (value <= 0.0031308 ? 12.92 * value : 1.055 * Math.pow(value, 1 / 2.4) - 0.055) * 255;
    }

    function rgbToOklab(r, g, b) {
        r = srgbToLinear(r); g = srgbToLinear(g); b = srgbToLinear(b);
        var l = cubeRoot(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
        var m = cubeRoot(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
        var s = cubeRoot(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
        return [
            0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
        ];
    }

    function oklabToRgb(l, a, b, clampGamut) {
        l = clampNumber(l, 0, 1);
        a = Number(a) || 0;
        b = Number(b) || 0;
        var lmsL = l + 0.3963377774 * a + 0.2158037573 * b;
        var lmsM = l - 0.1055613458 * a - 0.0638541728 * b;
        var lmsS = l - 0.0894841775 * a - 1.2914855480 * b;
        lmsL = lmsL * lmsL * lmsL;
        lmsM = lmsM * lmsM * lmsM;
        lmsS = lmsS * lmsS * lmsS;
        var rgb = [
            linearToSrgb(4.0767416621 * lmsL - 3.3077115913 * lmsM + 0.2309699292 * lmsS, true),
            linearToSrgb(-1.2684380046 * lmsL + 2.6097574011 * lmsM - 0.3413193965 * lmsS, true),
            linearToSrgb(-0.0041960863 * lmsL - 0.7034186147 * lmsM + 1.7076147010 * lmsS, true)
        ];
        if (clampGamut && !isRgbInGamut(rgb)) {
            var low = 0, high = 1;
            for (var i = 0; i < 18; i++) {
                var mid = (low + high) / 2;
                var candLmsL = l + 0.3963377774 * (a * mid) + 0.2158037573 * (b * mid);
                var candLmsM = l - 0.1055613458 * (a * mid) - 0.0638541728 * (b * mid);
                var candLmsS = l - 0.0894841775 * (a * mid) - 1.2914855480 * (b * mid);
                candLmsL = candLmsL * candLmsL * candLmsL;
                candLmsM = candLmsM * candLmsM * candLmsM;
                candLmsS = candLmsS * candLmsS * candLmsS;
                var candidate = [
                    linearToSrgb(4.0767416621 * candLmsL - 3.3077115913 * candLmsM + 0.2309699292 * candLmsS, true),
                    linearToSrgb(-1.2684380046 * candLmsL + 2.6097574011 * candLmsM - 0.3413193965 * candLmsS, true),
                    linearToSrgb(-0.0041960863 * candLmsL - 0.7034186147 * candLmsM + 1.7076147010 * candLmsS, true)
                ];
                if (isRgbInGamut(candidate)) low = mid;
                else high = mid;
            }
            var finLmsL = l + 0.3963377774 * (a * low) + 0.2158037573 * (b * low);
            var finLmsM = l - 0.1055613458 * (a * low) - 0.0638541728 * (b * low);
            var finLmsS = l - 0.0894841775 * (a * low) - 1.2914855480 * (b * low);
            finLmsL = finLmsL * finLmsL * finLmsL;
            finLmsM = finLmsM * finLmsM * finLmsM;
            finLmsS = finLmsS * finLmsS * finLmsS;
            rgb = [
                linearToSrgb(4.0767416621 * finLmsL - 3.3077115913 * finLmsM + 0.2309699292 * finLmsS, false),
                linearToSrgb(-1.2684380046 * finLmsL + 2.6097574011 * finLmsM - 0.3413193965 * finLmsS, false),
                linearToSrgb(-0.0041960863 * finLmsL - 0.7034186147 * finLmsM + 1.7076147010 * finLmsS, false)
            ];
        }
        return [clampNumber(rgb[0], 0, 255), clampNumber(rgb[1], 0, 255), clampNumber(rgb[2], 0, 255)];
    }

    function rgbToOklch(r, g, b) {
        var lab = rgbToOklab(r, g, b);
        var chroma = Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]);
        var hue = chroma < 0.000001 ? 0 : Math.atan2(lab[2], lab[1]) * 180 / Math.PI;
        if (hue < 0) hue += 360;
        return [lab[0], chroma, hue];
    }

    function isRgbInGamut(rgb) {
        return rgb.every(function (value) { return value >= -0.0001 && value <= 255.0001; });
    }

    function oklchToRgb(lightness, chroma, hue) {
        lightness = clampNumber(lightness, 0, 1);
        chroma = Math.max(0, Number(chroma) || 0);
        hue = ((Number(hue) || 0) % 360 + 360) % 360;
        var angle = hue * Math.PI / 180;
        var rgb = oklabToRgb(lightness, Math.cos(angle) * chroma, Math.sin(angle) * chroma);
        if (!isRgbInGamut(rgb)) {
            var low = 0, high = chroma;
            for (var i = 0; i < 18; i++) {
                var mid = (low + high) / 2;
                var candidate = oklabToRgb(lightness, Math.cos(angle) * mid, Math.sin(angle) * mid);
                if (isRgbInGamut(candidate)) low = mid;
                else high = mid;
            }
            rgb = oklabToRgb(lightness, Math.cos(angle) * low, Math.sin(angle) * low);
        }
        return [clampNumber(rgb[0], 0, 255), clampNumber(rgb[1], 0, 255), clampNumber(rgb[2], 0, 255)];
    }

    function shortestHueDelta(from, to) {
        return ((to - from + 540) % 360) - 180;
    }

    // ---------- DOM helpers ----------
    function $(sel, root) { return (root || document).querySelector(sel); }
    function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

    function el(tag, attrs, children) {
        var node = document.createElement(tag);
        if (attrs) {
            for (var k in attrs) {
                if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
                if (k === 'className') node.className = attrs[k];
                else if (k === 'textContent') node.textContent = attrs[k];
                else if (k === 'innerHTML') node.innerHTML = attrs[k];
                else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') {
                    node.addEventListener(k.substring(2).toLowerCase(), attrs[k]);
                } else if (k === 'style' && typeof attrs[k] === 'object') {
                    for (var s in attrs[k]) {
                        if (Object.prototype.hasOwnProperty.call(attrs[k], s)) node.style[s] = attrs[k][s];
                    }
                } else if (attrs[k] !== null && attrs[k] !== undefined) {
                    node.setAttribute(k, attrs[k]);
                }
            }
        }
        if (children) {
            if (!Array.isArray(children)) children = [children];
            children.forEach(function (c) {
                if (c == null) return;
                if (typeof c === 'string' || typeof c === 'number') {
                    node.appendChild(document.createTextNode(String(c)));
                } else {
                    node.appendChild(c);
                }
            });
        }
        return node;
    }

    function clearChildren(node) {
        while (node && node.firstChild) node.removeChild(node.firstChild);
    }

    // ---------- File helpers ----------
    function isIOSSafari() {
        var ua = navigator.userAgent;
        var isIOS = /iPad|iPhone|iPod/.test(ua) ||
                    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        var isWebkit = /WebKit/.test(ua);
        var isNotChrome = !/(CriOS|FxiOS)/.test(ua);
        return isIOS && isWebkit && isNotChrome;
    }

    var pendingDownloadUrls = [];
    function trackDownloadUrl(url, delay) {
        pendingDownloadUrls.push(url);
        setTimeout(function () {
            var index = pendingDownloadUrls.indexOf(url);
            if (index >= 0) pendingDownloadUrls.splice(index, 1);
            URL.revokeObjectURL(url);
        }, delay);
    }

    if (global && global.addEventListener) {
        global.addEventListener('unload', function () {
            pendingDownloadUrls.forEach(function (url) { URL.revokeObjectURL(url); });
            pendingDownloadUrls.length = 0;
        });
    }

    function downloadBlob(blob, filename) {
        if (!blob || !blob.size) {
            throw new Error('The exported file is empty.');
        }
        // iOS Safari ignores <a download> for blob URLs — fall back to
        // opening in a new tab and prompting the user to long-press → Save.
        if (isIOSSafari()) {
            var url = URL.createObjectURL(blob);
            var newTab = window.open(url, '_blank');
            if (!newTab) {
                // If the browser blocks window.open, try an explicitly
                // targeted link so the generated file can still be previewed
                // and saved on the device.
                var fallbackLink = document.createElement('a');
                fallbackLink.href = url;
                fallbackLink.target = '_blank';
                fallbackLink.rel = 'noopener';
                fallbackLink.download = filename || 'download';
                document.body.appendChild(fallbackLink);
                fallbackLink.click();
                document.body.removeChild(fallbackLink);
            }
            // Keep the URL alive briefly while Safari opens the preview, then
            // release it. The unload cleanup also covers abandoned tabs.
            trackDownloadUrl(url, 10000);
            return;
        }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename || 'download';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        trackDownloadUrl(url, 1000);
    }

    function downloadText(text, filename, mime) {
        var blob = new Blob([text], { type: mime || 'text/plain' });
        downloadBlob(blob, filename);
    }

    function decodeUtf8Bytes(bytes, offset) {
        var result = '';
        var i = offset || 0;
        while (i < bytes.length) {
            var first = bytes[i++];
            var codePoint;
            if (first < 0x80) {
                codePoint = first;
            } else if ((first & 0xe0) === 0xc0 && i < bytes.length) {
                codePoint = ((first & 0x1f) << 6) | (bytes[i++] & 0x3f);
            } else if ((first & 0xf0) === 0xe0 && i + 1 < bytes.length) {
                codePoint = ((first & 0x0f) << 12) |
                    ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
            } else if ((first & 0xf8) === 0xf0 && i + 2 < bytes.length) {
                codePoint = ((first & 0x07) << 18) |
                    ((bytes[i++] & 0x3f) << 12) |
                    ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
            } else {
                result += '\ufffd';
                continue;
            }
            if (codePoint > 0xffff) {
                codePoint -= 0x10000;
                result += String.fromCharCode(0xd800 + (codePoint >> 10), 0xdc00 + (codePoint & 0x3ff));
            } else {
                result += String.fromCharCode(codePoint);
            }
        }
        return result;
    }

    function decodeUtf16Bytes(bytes, littleEndian, offset) {
        var result = '';
        var start = offset || 0;
        for (var i = start; i + 1 < bytes.length; i += 2) {
            var code = littleEndian
                ? bytes[i] | (bytes[i + 1] << 8)
                : (bytes[i] << 8) | bytes[i + 1];
            result += String.fromCharCode(code);
        }
        return result;
    }

    function decodeTextBuffer(buffer) {
        var bytes = new Uint8Array(buffer);
        if (!bytes.length) return '';

        var encoding = 'utf-8';
        var offset = 0;
        if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
            offset = 3;
        } else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
            encoding = 'utf-16le';
            offset = 2;
        } else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
            encoding = 'utf-16be';
            offset = 2;
        } else {
            // Some Windows editors omit the UTF-16 BOM. Infer it from the
            // zero-byte pattern used by ordinary ASCII palette text.
            var sampleLength = Math.min(bytes.length, 1024);
            var evenZeros = 0;
            var oddZeros = 0;
            for (var i = 0; i < sampleLength; i++) {
                if (bytes[i] === 0) {
                    if (i % 2 === 0) evenZeros++;
                    else oddZeros++;
                }
            }
            if (oddZeros > sampleLength / 8 && oddZeros > evenZeros * 2) encoding = 'utf-16le';
            else if (evenZeros > sampleLength / 8 && evenZeros > oddZeros * 2) encoding = 'utf-16be';
        }

        var decoderBytes = bytes.subarray(offset);
        if (global.TextDecoder) {
            try {
                if (encoding === 'utf-16be') {
                    // TextDecoder support for UTF-16BE is inconsistent.
                    // Swap bytes and decode as the universally-supported LE
                    // variant instead.
                    var swapped = new Uint8Array(decoderBytes.length);
                    for (var j = 0; j + 1 < decoderBytes.length; j += 2) {
                        swapped[j] = decoderBytes[j + 1];
                        swapped[j + 1] = decoderBytes[j];
                    }
                    decoderBytes = swapped;
                    encoding = 'utf-16le';
                }
                return new global.TextDecoder(encoding).decode(decoderBytes);
            } catch (e) {
                // Fall through to the dependency-free decoders below.
            }
        }
        if (encoding === 'utf-16le') return decodeUtf16Bytes(bytes, true, offset);
        if (encoding === 'utf-16be') return decodeUtf16Bytes(bytes, false, offset);
        return decodeUtf8Bytes(bytes, offset);
    }

    function readFileAsText(file) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () {
                try {
                    if (typeof reader.result === 'string') resolve(reader.result);
                    else resolve(decodeTextBuffer(reader.result));
                } catch (error) {
                    reject(error);
                }
            };
            reader.onerror = function () { reject(reader.error); };
            reader.onabort = function () { reject(new Error('File read aborted')); };
            // Reading bytes first avoids browser-dependent charset guesses and
            // handles UTF-8, UTF-16LE, and UTF-16BE palette files uniformly.
            if (reader.readAsArrayBuffer) reader.readAsArrayBuffer(file);
            else reader.readAsText(file);
        });
    }

    function readFileAsDataURL(file) {
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () { resolve(reader.result); };
            reader.onerror = function () { reject(reader.error); };
            reader.readAsDataURL(file);
        });
    }

    // ---------- Canvas helpers ----------
    function createCanvas(w, h) {
        var c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        var ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        return { canvas: c, ctx: ctx };
    }

    function drawCheckerboard(ctx, w, h, cell) {
        cell = cell || 4;
        ctx.clearRect(0, 0, w, h);
        var cols = Math.ceil(w / cell);
        var rows = Math.ceil(h / cell);
        for (var y = 0; y < rows; y++) {
            for (var x = 0; x < cols; x++) {
                ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#d0d0d0';
                ctx.fillRect(x * cell, y * cell, cell, cell);
            }
        }
    }

    // ---------- Math helpers ----------
    function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function distance(x1, y1, x2, y2) { return Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)); }

    // ---------- Misc ----------
    function debounce(fn, ms) {
        var t;
        return function () {
            var args = arguments, self = this;
            clearTimeout(t);
            t = setTimeout(function () { fn.apply(self, args); }, ms);
        };
    }

    function isTouchDevice() {
        return (('ontouchstart' in window) ||
            (navigator.maxTouchPoints > 0) ||
            (navigator.msMaxTouchPoints > 0));
    }

    function safeLocalStorage() {
        // Safari private mode throws on localStorage access — wrap in try/catch
        try {
            var k = '__pixelcraft_test__';
            window.localStorage.setItem(k, '1');
            window.localStorage.removeItem(k);
            return window.localStorage;
        } catch (e) {
            return null;
        }
    }

    // ---------- Public API ----------
    var PixelUtils = {
        hexToRgb: hexToRgb,
        rgbToHex: rgbToHex,
        rgbaString: rgbaString,
        interpolateColors: interpolateColors,
        rgbToHsl: rgbToHsl,
        hslToRgb: hslToRgb,
        rgbToHsv: rgbToHsv,
        hsvToRgb: hsvToRgb,
        rgbToCmyk: rgbToCmyk,
        cmykToRgb: cmykToRgb,
        rgbToOklab: rgbToOklab,
        oklabToRgb: oklabToRgb,
        rgbToOklch: rgbToOklch,
        oklchToRgb: oklchToRgb,
        $: $,
        $$: $$,
        el: el,
        clearChildren: clearChildren,
        downloadBlob: downloadBlob,
        downloadText: downloadText,
        readFileAsText: readFileAsText,
        readFileAsDataURL: readFileAsDataURL,
        createCanvas: createCanvas,
        drawCheckerboard: drawCheckerboard,
        clamp: clamp,
        lerp: lerp,
        distance: distance,
        debounce: debounce,
        isTouchDevice: isTouchDevice,
        isIOSSafari: isIOSSafari,
        safeLocalStorage: safeLocalStorage
    };

    global.PixelUtils = PixelUtils;
})(typeof window !== 'undefined' ? window : this);
