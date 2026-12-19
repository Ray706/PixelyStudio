/* Pixely Studio: export images. Part 54 of 58; load order matters. */
'use strict';

    // Canvas encoding is asynchronous in modern browsers, but older mobile
    // Safari builds either omit toBlob() or invoke it with null for a format
    // they do not support. Always resolve a real blob and retain the MIME
    // type returned by the browser so filenames match the bytes on disk.
    PixelArtStudio.prototype.canvasToBlob = function (canvas, requestedMime) {
        return new Promise(function (resolve, reject) {
            var dataUrlToBlob = function () {
                try {
                    var dataUrl = canvas.toDataURL(requestedMime);
                    var comma = dataUrl.indexOf(',');
                    if (comma < 0) throw new Error('Invalid canvas data.');
                    var header = dataUrl.substring(0, comma);
                    var binary = atob(dataUrl.substring(comma + 1));
                    var bytes = new Uint8Array(binary.length);
                    for (var i = 0; i < binary.length; i++) {
                        bytes[i] = binary.charCodeAt(i);
                    }
                    var actualMime = /^data:([^;]+)/i.exec(header);
                    resolve(new Blob([bytes], {
                        type: actualMime ? actualMime[1] : 'image/png'
                    }));
                } catch (err) {
                    reject(err);
                }
            };

            if (typeof canvas.toBlob !== 'function') {
                dataUrlToBlob();
                return;
            }
            try {
                canvas.toBlob(function (blob) {
                    if (blob && blob.size > 0) resolve(blob);
                    else dataUrlToBlob();
                }, requestedMime);
            } catch (err) {
                dataUrlToBlob();
            }
        });
    };

    PixelArtStudio.prototype.renderCompositeCanvas = function (frameIdx) {
        if (this.width > 256 || this.height > 256) {
            var accelerated = this.renderCompositeCanvasWebGL(frameIdx);
            if (accelerated) return accelerated;
        }
        var c = document.createElement('canvas');
        c.width = this.width; c.height = this.height;
        var ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        this.compositeFrame(frameIdx, ctx);
        return c;
    };

    // Optional WebGL compositor for large exports. If a browser lacks WebGL
    // or rejects a texture, the caller transparently falls back to the
    // single-path 2D compositor above.
    PixelArtStudio.prototype.renderCompositeCanvasWebGL = function (frameIdx) {
        var c = document.createElement('canvas');
        c.width = this.width; c.height = this.height;
        var gl;
        try { gl = c.getContext('webgl', { premultipliedAlpha: true, antialias: false }); }
        catch (err) { return null; }
        if (!gl) return null;
        var vertexSource = 'attribute vec2 p; attribute vec2 uv; varying vec2 v; void main(){gl_Position=vec4(p,0.0,1.0);v=uv;}';
        var fragmentSource = 'precision mediump float; uniform sampler2D tex; uniform float opacity; varying vec2 v; void main(){vec4 c=texture2D(tex,v);gl_FragColor=vec4(c.rgb,c.a*opacity);}';
        function compile(type, source) {
            var shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
            return shader;
        }
        var vs = compile(gl.VERTEX_SHADER, vertexSource);
        var fs = compile(gl.FRAGMENT_SHADER, fragmentSource);
        if (!vs || !fs) return null;
        var program = gl.createProgram();
        gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
        gl.useProgram(program);
        // WebGL's framebuffer origin is bottom-left. Keep the quad's UVs in
        // the same bottom-left → top-right order and let UNPACK_FLIP_Y_WEBGL
        // convert the 2D canvas (top-left origin) into that texture space.
        // The previous UV order reversed Y a second time, making large PNG
        // exports appear upside down.
        var vertices = new Float32Array([
            -1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, 1, 1, 1, 1
        ]);
        var buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
        var p = gl.getAttribLocation(program, 'p');
        var uv = gl.getAttribLocation(program, 'uv');
        gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 16, 0);
        gl.enableVertexAttribArray(uv); gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 16, 8);
        var texUniform = gl.getUniformLocation(program, 'tex');
        var opacityUniform = gl.getUniformLocation(program, 'opacity');
        gl.viewport(0, 0, this.width, this.height);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        var frame = this.frames[frameIdx];
        if (!frame) return c;
        try {
            for (var i = 0; i < this.layers.length; i++) {
                if (!this.layers[i].visible || !frame.canvases[i]) continue;
                var texture = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame.canvases[i]);
                gl.uniform1i(texUniform, 0);
                gl.uniform1f(opacityUniform, this.layers[i].opacity / 100);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
                gl.deleteTexture(texture);
            }
            gl.finish();
            return c;
        } catch (err) {
            return null;
        }
    };

    PixelArtStudio.prototype.exportImage = function (type, scale, bg, filename) {
        var self = this;
        var src = this.renderCompositeCanvas(this.currentFrame);
        var out = document.createElement('canvas');
        out.width = this.width * scale; out.height = this.height * scale;
        var ctx = out.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        if (bg !== 'transparent') {
            ctx.fillStyle = bg === 'white' ? '#ffffff' : bg === 'black' ? '#000000' : bg;
            ctx.fillRect(0, 0, out.width, out.height);
        }
        ctx.drawImage(src, 0, 0, out.width, out.height);
        var mime = type === 'webp' ? 'image/webp' : 'image/png';
        this.canvasToBlob(out, mime).then(function (blob) {
            return addBinaryExportMetadata(blob, self.getExportMetadata());
        }).then(function (blob) {
            var isWebP = blob.type && blob.type.toLowerCase() === 'image/webp';
            var actualType = isWebP ? 'webp' : 'png';
            U.downloadBlob(blob, filename + '.' + actualType);
            if (type === 'webp' && !isWebP) {
                self.showToast('WebP is unavailable here; exported PNG instead', 'warning');
            } else {
                self.showToast('Exported ' + actualType.toUpperCase(), 'success');
            }
        }).catch(function (err) {
            console.error('Image export failed:', err);
            self.showToast('Image export failed', 'error');
        });
    };

    PixelArtStudio.prototype.exportSpriteSheet = function (scale, bg, cols, filename) {
        var count = this.frames.length;
        var rows = Math.ceil(count / cols);
        var cellW = this.width * scale;
        var cellH = this.height * scale;
        var out = document.createElement('canvas');
        out.width = cellW * cols; out.height = cellH * rows;
        var ctx = out.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        if (bg !== 'transparent') {
            ctx.fillStyle = bg === 'white' ? '#ffffff' : bg === 'black' ? '#000000' : bg;
            ctx.fillRect(0, 0, out.width, out.height);
        }
        for (var i = 0; i < count; i++) {
            var src = this.renderCompositeCanvas(i);
            var x = (i % cols) * cellW;
            var y = Math.floor(i / cols) * cellH;
            ctx.drawImage(src, 0, 0, src.width, src.height, x, y, cellW, cellH);
        }
        // Build a sidecar YAML describing each frame's placement on the sheet
        var yaml = this.buildSpriteSheetYaml(count, cols, cellW, cellH);
        var self = this;
        this.canvasToBlob(out, 'image/png').then(function (blob) {
            return addBinaryExportMetadata(blob, self.getExportMetadata());
        }).then(function (blob) {
            if (global.ZipWriter) {
                pngToBytes(blob).then(function (pngBytes) {
                    var zip = new global.ZipWriter();
                    zip.addFile(filename + '_spritesheet.png', pngBytes);
                    zip.addFile(filename + '_spritesheet.yaml', yaml);
                    U.downloadBlob(zip.finish(), filename + '_spritesheet.zip');
                    self.showToast('Spritesheet + YAML exported (' + cols + '×' + rows + ')', 'success');
                }).catch(function (err) {
                    console.error('Spritesheet zip failed:', err);
                    self.showToast('Spritesheet export failed', 'error');
                });
            } else {
                U.downloadBlob(blob, filename + '_spritesheet.png');
                U.downloadBlob(new Blob([yaml], { type: 'text/yaml' }), filename + '_spritesheet.yaml');
                self.showToast('Spritesheet exported (' + cols + '×' + rows + ') + YAML', 'success');
            }
        }).catch(function (err) {
            console.error('Spritesheet export failed:', err);
            self.showToast('Spritesheet export failed', 'error');
        });
    };

    // Read a Blob's bytes as a Uint8Array (used to zip the spritesheet PNG).
    function pngToBytes(blob) {
        return new Promise(function (resolve, reject) {
            var fr = new FileReader();
            fr.onload = function () { resolve(new Uint8Array(fr.result)); };
            fr.onerror = function () { reject(fr.error); };
            fr.readAsArrayBuffer(blob);
        });
    }

    // YAML describing sprite cell size and per-frame name + sheet x/y coords.
    PixelArtStudio.prototype.buildSpriteSheetYaml = function (count, cols, cellW, cellH) {
        var lines = [];
        var metadata = this.getExportMetadata();
        lines.push('title: ' + yamlScalar(metadata.title));
        lines.push('author: ' + yamlScalar(metadata.author));
        lines.push('copyright: ' + yamlScalar(metadata.copyright));
        lines.push('license: ' + yamlScalar(metadata.license));
        lines.push('sprite_width: ' + cellW);
        lines.push('sprite_height: ' + cellH);
        lines.push('frames:');
        for (var i = 0; i < count; i++) {
            var name = this.getFrameName(i);
            lines.push('  - name: ' + yamlScalar(name));
            lines.push('    x: ' + (i % cols) * cellW);
            lines.push('    y: ' + Math.floor(i / cols) * cellH);
        }
        return lines.join('\n') + '\n';
    };

    // Async GIF encoding with progress toast
    PixelArtStudio.prototype.exportGIF = function (scale, bg, filename, skipWorker) {
        var self = this;
        if (!global.GIFEncoder) {
            this.showToast('GIF encoder not available, exporting PNG sequence', 'warning');
            this.exportFramesAsPNGSequence(scale, bg, filename);
            return;
        }
        if (!skipWorker && this.exportGIFInWorker(scale, bg, filename)) return;
        this.showToast('Encoding GIF… (frame 1/' + this.frames.length + ')', 'info');
        // Build all frame canvases first
        var frameCanvases = [];
        for (var i = 0; i < this.frames.length; i++) {
            var src = this.renderCompositeCanvas(i);
            var out = document.createElement('canvas');
            out.width = this.width * scale; out.height = this.height * scale;
            var ctx = out.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            if (bg !== 'transparent') {
                ctx.fillStyle = bg === 'white' ? '#ffffff' : bg === 'black' ? '#000000' : bg;
                ctx.fillRect(0, 0, out.width, out.height);
            }
            ctx.drawImage(src, 0, 0, out.width, out.height);
            frameCanvases.push(out);
        }
        var encoder = new GIFEncoder();
        encoder.setRepeat(0);
        encoder.setDelay(Math.round(1000 / this.fps));
        encoder.start();
        encoder.setSize(frameCanvases[0].width, frameCanvases[0].height);
        var idx = 0;
        var encodeNext = function () {
            if (idx >= frameCanvases.length) {
                encoder.finish();
                var bytes = encoder.stream().getBytes();
                var blob = new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
                addBinaryExportMetadata(blob, self.getExportMetadata()).then(function (metadataBlob) {
                    U.downloadBlob(metadataBlob, filename + '.gif');
                    self.showToast('GIF exported (' + frameCanvases.length + ' frames)', 'success');
                }).catch(function (err) {
                    console.error('GIF metadata export failed:', err);
                    U.downloadBlob(blob, filename + '.gif');
                    self.showToast('GIF exported (' + frameCanvases.length + ' frames)', 'success');
                });
                return;
            }
            var ctx2 = frameCanvases[idx].getContext('2d');
            encoder.addFrame(ctx2);
            idx++;
            self.showToast('Encoding GIF… (frame ' + idx + '/' + frameCanvases.length + ')', 'info');
            setTimeout(encodeNext, 0); // yield to UI
        };
        encodeNext();
    };

    PixelArtStudio.prototype.exportGIFInWorker = function (scale, bg, filename) {
        if (typeof Worker === 'undefined') return false;
        var worker;
        try { worker = new Worker('pixel-worker.js'); } catch (err) { return false; }
        var self = this;
        var buffers = [];
        try {
            for (var i = 0; i < this.frames.length; i++) {
                var src = this.renderCompositeCanvas(i);
                var out = document.createElement('canvas');
                out.width = this.width * scale; out.height = this.height * scale;
                var ctx = out.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                if (bg !== 'transparent') {
                    ctx.fillStyle = bg === 'white' ? '#ffffff' : bg === 'black' ? '#000000' : bg;
                    ctx.fillRect(0, 0, out.width, out.height);
                }
                ctx.drawImage(src, 0, 0, out.width, out.height);
                buffers.push(ctx.getImageData(0, 0, out.width, out.height).data.buffer);
            }
        } catch (err) {
            worker.terminate();
            return false;
        }
        worker.onmessage = function (event) {
            var result = event.data || {};
            worker.terminate();
            if (result.type === 'error') {
                self.showToast('Worker GIF export failed; retrying in browser', 'warning');
                self.exportGIF(scale, bg, filename, true);
                return;
            }
            var blob = new Blob([result.buffer], { type: 'image/gif' });
            addBinaryExportMetadata(blob, self.getExportMetadata()).then(function (metadataBlob) {
                U.downloadBlob(metadataBlob, filename + '.gif');
                self.showToast('GIF exported (' + buffers.length + ' frames)', 'success');
            }).catch(function (err) {
                console.error('GIF metadata export failed:', err);
                U.downloadBlob(blob, filename + '.gif');
                self.showToast('GIF exported (' + buffers.length + ' frames)', 'success');
            });
        };
        worker.onerror = function () {
            worker.terminate();
            self.showToast('Worker GIF export failed; retrying in browser', 'warning');
            self.exportGIF(scale, bg, filename, true);
        };
        this.showToast('Encoding GIF in background…', 'info');
        worker.postMessage({
            id: Date.now(),
            type: 'gif',
            width: this.width * scale,
            height: this.height * scale,
            delay: Math.round(1000 / this.fps),
            frames: buffers
        }, buffers);
        return true;
    };

    PixelArtStudio.prototype.exportFramesAsPNGSequence = function (scale, bg, filename) {
        var self = this;
        this.frames.forEach(function (_, i) {
            setTimeout(function () {
                var src = self.renderCompositeCanvas(i);
                var out = document.createElement('canvas');
                out.width = self.width * scale; out.height = self.height * scale;
                var ctx = out.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                if (bg !== 'transparent') {
                    ctx.fillStyle = bg === 'white' ? '#ffffff' : bg === 'black' ? '#000000' : bg;
                    ctx.fillRect(0, 0, out.width, out.height);
                }
                ctx.drawImage(src, 0, 0, out.width, out.height);
                self.canvasToBlob(out, 'image/png').then(function (blob) {
                    return addBinaryExportMetadata(blob, self.getExportMetadata());
                }).then(function (blob) {
                    U.downloadBlob(blob, filename + '_frame_' + (i + 1) + '.png');
                }).catch(function (err) {
                    console.error('PNG sequence export failed:', err);
                    self.showToast('PNG sequence export failed for frame ' + (i + 1), 'error');
                });
            }, i * 200);
        });
    };
