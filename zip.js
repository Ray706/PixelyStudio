/* ============================================================
   zip.js - Minimal ZIP archive writer (store method, no compr.)
   Exposes `ZipWriter` on `window`. Vanilla JS, no dependencies.
   Produces a valid Zip Blob for small bundles (spritesheet + YAML).
   ============================================================ */

(function (global) {
    'use strict';

    var CRC_TABLE = (function () {
        var table = new Uint32Array(256);
        for (var n = 0; n < 256; n++) {
            var c = n;
            for (var k = 0; k < 8; k++) {
                c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[n] = c >>> 0;
        }
        return table;
    })();

    function crc32(bytes) {
        var c = 0xffffffff;
        for (var i = 0; i < bytes.length; i++) {
            c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
        }
        return (c ^ 0xffffffff) >>> 0;
    }

    function utf8(str) {
        if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
        var unescaped = decodeURIComponent(encodeURIComponent(str));
        var bytes = new Uint8Array(unescaped.length);
        for (var i = 0; i < unescaped.length; i++) bytes[i] = unescaped.charCodeAt(i);
        return bytes;
    }

    function writeU16(bytes, pos, v) {
        bytes[pos] = v & 0xff;
        bytes[pos + 1] = (v >>> 8) & 0xff;
    }

    function writeU32(bytes, pos, v) {
        bytes[pos] = v & 0xff;
        bytes[pos + 1] = (v >>> 8) & 0xff;
        bytes[pos + 2] = (v >>> 16) & 0xff;
        bytes[pos + 3] = (v >>> 24) & 0xff;
    }

    function ZipWriter() {
        this.parts = [];
        this.entries = [];
        this.offset = 0;
    }

    ZipWriter.prototype.addFile = function (name, data) {
        var content = (typeof data === 'string') ? utf8(data) : new Uint8Array(data);
        var nameBytes = utf8(name);
        var crc = crc32(content);
        var size = content.length;

        var local = new Uint8Array(30 + nameBytes.length);
        writeU32(local, 0, 0x04034b50);       // local file header sig
        writeU16(local, 4, 20);               // version needed
        writeU16(local, 6, 0x0800);           // flags (UTF-8 names)
        writeU16(local, 8, 0);                // method: store
        writeU16(local, 10, 0);               // mod time
        writeU16(local, 12, 0x21);            // mod date (1980-01-01)
        writeU32(local, 14, crc);
        writeU32(local, 18, size);            // compressed size (store)
        writeU32(local, 22, size);            // uncompressed size
        writeU16(local, 26, nameBytes.length);
        writeU16(local, 28, 0);               // extra len
        local.set(nameBytes, 30);

        this.entries.push({ nameBytes: nameBytes, crc: crc, size: size, offset: this.offset });
        this.parts.push(local, content);
        this.offset += local.length + size;
    };

    ZipWriter.prototype.finish = function () {
        var cd = [];
        var cdOffset = this.offset;
        var cdSize = 0;
        this.entries.forEach(function (e) {
            var rec = new Uint8Array(46 + e.nameBytes.length);
            writeU32(rec, 0, 0x02014b50);     // central dir file header sig
            writeU16(rec, 4, 20);             // version made by
            writeU16(rec, 6, 20);             // version needed
            writeU16(rec, 8, 0x0800);         // flags
            writeU16(rec, 10, 0);             // method
            writeU16(rec, 12, 0);             // time
            writeU16(rec, 14, 0x21);          // date
            writeU32(rec, 16, e.crc);
            writeU32(rec, 20, e.size);
            writeU32(rec, 24, e.size);
            writeU16(rec, 28, e.nameBytes.length);
            writeU16(rec, 30, 0);             // extra len
            writeU16(rec, 32, 0);             // comment len
            writeU16(rec, 34, 0);             // disk start
            writeU16(rec, 36, 0);             // internal attrs
            writeU32(rec, 38, 0);             // external attrs
            writeU32(rec, 42, e.offset);      // local header offset
            rec.set(e.nameBytes, 46);
            cd.push(rec);
            cdSize += rec.length;
        });

        var eocd = new Uint8Array(22);
        writeU32(eocd, 0, 0x06054b50);        // EOCD sig
        writeU16(eocd, 4, 0);                 // disk number
        writeU16(eocd, 6, 0);                 // disk with cd
        writeU16(eocd, 8, this.entries.length);
        writeU16(eocd, 10, this.entries.length);
        writeU32(eocd, 12, cdSize);
        writeU32(eocd, 16, cdOffset);
        writeU16(eocd, 20, 0);                // comment len

        var all = this.parts.concat(cd, [eocd]);
        return new Blob(all, { type: 'application/zip' });
    };

    global.ZipWriter = ZipWriter;

})(typeof window !== 'undefined' ? window : this);