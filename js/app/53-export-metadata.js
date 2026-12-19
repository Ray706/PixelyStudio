/* Pixely Studio: export metadata. Part 53 of 58; load order matters. */
'use strict';

    // Convert the composited pixel image to a compact SVG. Each unvisited
    // pixel starts a greedy rectangle: expand right across matching pixels,
    // then extend that run down while every pixel in the run still matches.
    // This preserves the pixel art exactly while replacing runs of individual
    // squares with fewer SVG <rect> elements.
    function xmlEscape(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    function utf8Bytes(value) {
        if (global.TextEncoder) return new global.TextEncoder().encode(String(value));
        var encoded = unescape(encodeURIComponent(String(value)));
        var bytes = new Uint8Array(encoded.length);
        for (var i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
        return bytes;
    }

    var pngCrcTable = null;
    function pngCrc32(bytes) {
        if (!pngCrcTable) {
            pngCrcTable = [];
            for (var n = 0; n < 256; n++) {
                var c = n;
                for (var bit = 0; bit < 8; bit++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
                pngCrcTable[n] = c >>> 0;
            }
        }
        var crc = 0xffffffff;
        for (var i = 0; i < bytes.length; i++) {
            crc = pngCrcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
        }
        return (crc ^ 0xffffffff) >>> 0;
    }

    function writeUint32BE(target, offset, value) {
        target[offset] = (value >>> 24) & 0xff;
        target[offset + 1] = (value >>> 16) & 0xff;
        target[offset + 2] = (value >>> 8) & 0xff;
        target[offset + 3] = value & 0xff;
    }

    function writeUint32LE(target, offset, value) {
        target[offset] = value & 0xff;
        target[offset + 1] = (value >>> 8) & 0xff;
        target[offset + 2] = (value >>> 16) & 0xff;
        target[offset + 3] = (value >>> 24) & 0xff;
    }

    function pngChunk(type, data) {
        var typeBytes = utf8Bytes(type);
        var chunk = new Uint8Array(12 + data.length);
        writeUint32BE(chunk, 0, data.length);
        chunk.set(typeBytes.subarray(0, 4), 4);
        chunk.set(data, 8);
        var crcInput = new Uint8Array(4 + data.length);
        crcInput.set(typeBytes.subarray(0, 4), 0);
        crcInput.set(data, 4);
        writeUint32BE(chunk, 8 + data.length, pngCrc32(crcInput));
        return chunk;
    }

    function pngTextChunk(keyword, value) {
        // iTXt preserves UTF-8 author and license values while remaining
        // readable by PNG-aware tools that support international text.
        var keywordBytes = utf8Bytes(keyword);
        var valueBytes = utf8Bytes(value);
        var data = new Uint8Array(keywordBytes.length + 5 + valueBytes.length);
        data.set(keywordBytes, 0);
        data[keywordBytes.length] = 0;
        data[keywordBytes.length + 1] = 0; // uncompressed
        data[keywordBytes.length + 2] = 0; // compression method
        data[keywordBytes.length + 3] = 0; // language tag
        data[keywordBytes.length + 4] = 0; // translated keyword
        data.set(valueBytes, keywordBytes.length + 5);
        return pngChunk('iTXt', data);
    }

    function addPngMetadata(blob, metadata) {
        return readBlobArrayBuffer(blob).then(function (buffer) {
            var source = new Uint8Array(buffer);
            if (source.length < 12 || source[0] !== 137 || source[1] !== 80 ||
                source[2] !== 78 || source[3] !== 71) return blob;
            var insertAt = -1;
            var offset = 8;
            while (offset + 12 <= source.length) {
                var length = ((source[offset] << 24) | (source[offset + 1] << 16) |
                    (source[offset + 2] << 8) | source[offset + 3]) >>> 0;
                var type = String.fromCharCode(source[offset + 4], source[offset + 5],
                    source[offset + 6], source[offset + 7]);
                if (type === 'IEND') { insertAt = offset; break; }
                offset += 12 + length;
            }
            if (insertAt < 0) return blob;
            var fields = [
                ['Title', metadata.title],
                ['Author', metadata.author],
                ['Copyright', metadata.copyright],
                ['License', metadata.license]
            ];
            var chunks = fields.filter(function (field) {
                return field[1] !== '';
            }).map(function (field) {
                return pngTextChunk(field[0], field[1]);
            });
            var extraLength = chunks.reduce(function (sum, chunk) { return sum + chunk.length; }, 0);
            var result = new Uint8Array(source.length + extraLength);
            result.set(source.subarray(0, insertAt), 0);
            var writeAt = insertAt;
            chunks.forEach(function (chunk) {
                result.set(chunk, writeAt);
                writeAt += chunk.length;
            });
            result.set(source.subarray(insertAt), writeAt);
            return new Blob([result], { type: 'image/png' });
        });
    }

    function metadataXmp(metadata) {
        return '<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>' +
            '<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Pixely Studio">' +
            '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
            '<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
            'xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/">' +
            '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">' + xmlEscape(metadata.title) +
            '</rdf:li></rdf:Alt></dc:title>' +
            '<dc:creator><rdf:Seq><rdf:li>' + xmlEscape(metadata.author) +
            '</rdf:li></rdf:Seq></dc:creator>' +
            '<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">' + xmlEscape(metadata.copyright) +
            '</rdf:li></rdf:Alt></dc:rights>' +
            '<xmpRights:WebStatement>' + xmlEscape(metadata.license) +
            '</xmpRights:WebStatement>' +
            '</rdf:Description></rdf:RDF></x:xmpmeta>' +
            '<?xpacket end="w"?>';
    }

    function addWebpMetadata(blob, metadata) {
        return readBlobArrayBuffer(blob).then(function (buffer) {
            var source = new Uint8Array(buffer);
            if (source.length < 12 || String.fromCharCode(source[0], source[1], source[2], source[3]) !== 'RIFF' ||
                String.fromCharCode(source[8], source[9], source[10], source[11]) !== 'WEBP') return blob;
            var xmp = utf8Bytes(metadataXmp(metadata));
            var padded = xmp.length + (xmp.length % 2);
            var result = new Uint8Array(source.length + 8 + padded);
            result.set(source, 0);
            result.set([0x58, 0x4d, 0x50, 0x20], source.length);
            writeUint32LE(result, source.length + 4, xmp.length);
            result.set(xmp, source.length + 8);
            writeUint32LE(result, 4, result.length - 8);
            return new Blob([result], { type: 'image/webp' });
        });
    }

    function addGifMetadata(blob, metadata) {
        return readBlobArrayBuffer(blob).then(function (buffer) {
            var source = new Uint8Array(buffer);
            if (source.length < 14 || String.fromCharCode(source[0], source[1], source[2]) !== 'GIF') return blob;
            var text = utf8Bytes(JSON.stringify(metadata));
            var blocks = [];
            for (var offset = 0; offset < text.length; offset += 255) {
                var size = Math.min(255, text.length - offset);
                blocks.push(size);
                for (var i = 0; i < size; i++) blocks.push(text[offset + i]);
            }
            blocks.push(0);
            var comment = new Uint8Array(2 + blocks.length);
            comment[0] = 0x21; comment[1] = 0xfe;
            comment.set(blocks, 2);
            var end = source[source.length - 1] === 0x3b ? source.length - 1 : source.length;
            var result = new Uint8Array(source.length + comment.length);
            result.set(source.subarray(0, end), 0);
            result.set(comment, end);
            result.set(source.subarray(end), end + comment.length);
            return new Blob([result], { type: 'image/gif' });
        });
    }

    function readBlobArrayBuffer(blob) {
        if (blob && typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onload = function () { resolve(reader.result); };
            reader.onerror = function () { reject(reader.error); };
            reader.readAsArrayBuffer(blob);
        });
    }

    function addBinaryExportMetadata(blob, metadata) {
        var type = String(blob.type || '').toLowerCase();
        if (type === 'image/png') return addPngMetadata(blob, metadata);
        if (type === 'image/webp') return addWebpMetadata(blob, metadata);
        if (type === 'image/gif') return addGifMetadata(blob, metadata);
        return Promise.resolve(blob);
    }

    function buildGreedyPixelSvg(imageData, scale, background, metadata) {
        var width = imageData.width;
        var height = imageData.height;
        var data = imageData.data;
        var visited = new Uint8Array(width * height);
        var colors = new Array(width * height);
        var rectangles = [];
        var i;

        for (i = 0; i < width * height; i++) {
            var alpha = data[i * 4 + 3];
            if (!alpha) {
                colors[i] = null;
            } else {
                colors[i] = data[i * 4] + ',' + data[i * 4 + 1] + ',' +
                    data[i * 4 + 2] + ',' + alpha;
            }
        }

        for (var y = 0; y < height; y++) {
            for (var x = 0; x < width; x++) {
                var startIndex = y * width + x;
                if (visited[startIndex] || !colors[startIndex]) continue;

                var color = colors[startIndex];
                var rectWidth = 1;
                while (x + rectWidth < width) {
                    var nextIndex = y * width + x + rectWidth;
                    if (visited[nextIndex] || colors[nextIndex] !== color) break;
                    rectWidth++;
                }

                var rectHeight = 1;
                while (y + rectHeight < height) {
                    var rowStart = (y + rectHeight) * width + x;
                    var canExtend = true;
                    for (var column = 0; column < rectWidth; column++) {
                        if (visited[rowStart + column] ||
                            colors[rowStart + column] !== color) {
                            canExtend = false;
                            break;
                        }
                    }
                    if (!canExtend) break;
                    rectHeight++;
                }

                for (var row = 0; row < rectHeight; row++) {
                    var markStart = (y + row) * width + x;
                    for (var mark = 0; mark < rectWidth; mark++) {
                        visited[markStart + mark] = 1;
                    }
                }

                var channels = color.split(',');
                rectangles.push({
                    x: x,
                    y: y,
                    width: rectWidth,
                    height: rectHeight,
                    r: channels[0],
                    g: channels[1],
                    b: channels[2],
                    a: channels[3]
                });
            }
        }

        var logicalScale = Math.max(1, Number(scale) || 1);
        var svg = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<svg xmlns="http://www.w3.org/2000/svg" width="' +
                (width * logicalScale) + '" height="' + (height * logicalScale) +
                '" viewBox="0 0 ' + width + ' ' + height +
                '" shape-rendering="crispEdges">'
        ];
        if (metadata) {
            svg.push('  <metadata>');
            svg.push('    <title>' + xmlEscape(metadata.title) + '</title>');
            svg.push('    <author>' + xmlEscape(metadata.author) + '</author>');
            svg.push('    <copyright>' + xmlEscape(metadata.copyright) + '</copyright>');
            svg.push('    <license>' + xmlEscape(metadata.license) + '</license>');
            svg.push('  </metadata>');
        }
        if (background !== 'transparent') {
            var backgroundColor = background === 'white' ? '#ffffff' :
                background === 'black' ? '#000000' : background;
            svg.push('  <rect width="' + width + '" height="' + height +
                '" fill="' + backgroundColor + '"/>');
        }
        rectangles.forEach(function (rect) {
            var fill = '#' + [rect.r, rect.g, rect.b].map(function (channel) {
                return ('0' + Number(channel).toString(16)).slice(-2);
            }).join('');
            var opacity = Number(rect.a) / 255;
            var opacityAttribute = opacity < 1 ? ' fill-opacity="' +
                String(Math.round(opacity * 1000000) / 1000000) + '"' : '';
            svg.push('  <rect x="' + rect.x + '" y="' + rect.y +
                '" width="' + rect.width + '" height="' + rect.height +
                '" fill="' + fill + '"' + opacityAttribute + '/>');
        });
        svg.push('</svg>');
        return { text: svg.join('\n') + '\n', rectangleCount: rectangles.length };
    }

    PixelArtStudio.prototype.exportSVG = function (scale, bg, filename) {
        try {
            var source = this.renderCompositeCanvas(this.currentFrame);
            var imageData = source.getContext('2d').getImageData(
                0, 0, source.width, source.height
            );
            var exported = buildGreedyPixelSvg(imageData, scale, bg, this.getExportMetadata());
            U.downloadBlob(new Blob([exported.text], { type: 'image/svg+xml' }),
                filename + '.svg');
            this.showToast('Exported SVG (' + exported.rectangleCount + ' rectangles)', 'success');
        } catch (err) {
            console.error('SVG export failed:', err);
            this.showToast('SVG export failed', 'error');
        }
    };

    PixelArtStudio.prototype.exportSVGFramesZip = function (scale, bg, filename) {
        if (!global.ZipWriter) {
            this.showToast('SVG ZIP export is unavailable', 'error');
            return;
        }
        try {
            var zip = new global.ZipWriter();
            var frameCount = this.frames.length;
            for (var i = 0; i < frameCount; i++) {
                var source = this.renderCompositeCanvas(i);
                var imageData = source.getContext('2d').getImageData(
                    0, 0, source.width, source.height
                );
                var exported = buildGreedyPixelSvg(imageData, scale, bg, this.getExportMetadata());
                var frameNumber = ('000' + (i + 1)).slice(-3);
                zip.addFile(filename + '_frame_' + frameNumber + '.svg', exported.text);
            }
            U.downloadBlob(zip.finish(), filename + '_svg_frames.zip');
            this.showToast('Exported ' + frameCount + ' SVG frames as ZIP', 'success');
        } catch (err) {
            console.error('SVG frame ZIP export failed:', err);
            this.showToast('SVG frame ZIP export failed', 'error');
        }
    };

    PixelArtStudio.prototype._supportsWebP = function () {
        var c = document.createElement('canvas');
        c.width = 1; c.height = 1;
        try {
            return /^data:image\/webp/i.test(c.toDataURL('image/webp'));
        } catch (err) {
            return false;
        }
    };
