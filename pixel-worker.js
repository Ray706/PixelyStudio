/* Off-main-thread pixel work for Pixely Studio. Messages contain transferable
 * RGBA buffers, keeping the worker usable from file:// and static hosts. */
importScripts('gifEncoder.js');

self.onmessage = function (event) {
    var msg = event.data || {};
    try {
        if (msg.type === 'scale') {
            var src = new Uint8ClampedArray(msg.buffer);
            var out = new Uint8ClampedArray(msg.width * msg.height * 4);
            for (var y = 0; y < msg.height; y++) {
                var sy = Math.min(msg.sourceHeight - 1, Math.floor(y * msg.sourceHeight / msg.height));
                for (var x = 0; x < msg.width; x++) {
                    var sx = Math.min(msg.sourceWidth - 1, Math.floor(x * msg.sourceWidth / msg.width));
                    var si = (sy * msg.sourceWidth + sx) * 4;
                    var di = (y * msg.width + x) * 4;
                    out[di] = src[si]; out[di + 1] = src[si + 1];
                    out[di + 2] = src[si + 2]; out[di + 3] = src[si + 3];
                }
            }
            self.postMessage({ id: msg.id, type: 'scale', buffer: out.buffer }, [out.buffer]);
            return;
        }
        if (msg.type === 'effect') {
            var data = new Uint8ClampedArray(msg.buffer);
            var w = msg.width, h = msg.height, name = msg.name;
            var original = (name === 'edge-detect' || name === 'outline' || name === 'emboss')
                ? new Uint8ClampedArray(data) : null;
            for (var y2 = 0; y2 < h; y2++) {
                for (var x2 = 0; x2 < w; x2++) {
                    var i = (y2 * w + x2) * 4;
                    if (name === 'invert' && data[i + 3] > 0) {
                        data[i] = 255 - data[i]; data[i + 1] = 255 - data[i + 1]; data[i + 2] = 255 - data[i + 2];
                    } else if (name === 'desaturate' && data[i + 3] > 0) {
                        var g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
                        data[i] = g; data[i + 1] = g; data[i + 2] = g;
                    } else if (name === 'sepia' && data[i + 3] > 0) {
                        var r = data[i], gg = data[i + 1], b = data[i + 2];
                        data[i] = Math.min(255, r * .393 + gg * .769 + b * .189);
                        data[i + 1] = Math.min(255, r * .349 + gg * .686 + b * .168);
                        data[i + 2] = Math.min(255, r * .272 + gg * .534 + b * .131);
                    } else if (name === 'posterize' && data[i + 3] > 0) {
                        var step = 255 / 3;
                        data[i] = Math.round(data[i] / step) * step;
                        data[i + 1] = Math.round(data[i + 1] / step) * step;
                        data[i + 2] = Math.round(data[i + 2] / step) * step;
                    } else if (name === 'noise' && data[i + 3] > 0) {
                        var n = (Math.random() - .5) * 50;
                        data[i] = Math.max(0, Math.min(255, data[i] + n));
                        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
                        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
                    }
                }
            }
            self.postMessage({ id: msg.id, type: 'effect', buffer: data.buffer }, [data.buffer]);
            return;
        }
        if (msg.type === 'gif') {
            var encoder = new GIFEncoder();
            encoder.setRepeat(0);
            encoder.setDelay(msg.delay);
            encoder.setSize(msg.width, msg.height);
            (msg.frames || []).forEach(function (frame) {
                encoder.addFrameData(new Uint8ClampedArray(frame), msg.width, msg.height);
            });
            encoder.start();
            encoder.finish();
            var bytes = new Uint8Array(encoder.stream().getBytes());
            self.postMessage({ id: msg.id, type: 'gif', buffer: bytes.buffer }, [bytes.buffer]);
        }
    } catch (error) {
        self.postMessage({ id: msg.id, type: 'error', message: error.message || 'Worker operation failed' });
    }
};
