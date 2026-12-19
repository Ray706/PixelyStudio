/* ============================================================
   palette-extractor.js - Median-cut palette extraction
   Exposes `PixelPaletteExtractor` on `window`.

   MIT attribution:
   The median-cut box splitting approach, including selecting the
   channel with the largest RGB range and averaging each final box,
   is adapted from Image Palettizer Pro by RaymondDukes706.
   See THIRD-PARTY-NOTICES.md for the license notice.

   Pixely-specific additions keep a frequency histogram for weighted
   averages, ignore fully transparent pixels, and preserve first-seen
   order for a stable palette UI.
   ============================================================ */

(function (global) {
    'use strict';

    var CHANNELS = ['r', 'g', 'b'];

    function createBucket(colors) {
        var min = { r: 255, g: 255, b: 255 };
        var max = { r: 0, g: 0, b: 0 };
        var totalWeight = 0;
        var firstSeen = Infinity;

        colors.forEach(function (color) {
            totalWeight += color.count;
            firstSeen = Math.min(firstSeen, color.firstSeen);
            CHANNELS.forEach(function (channel) {
                min[channel] = Math.min(min[channel], color[channel]);
                max[channel] = Math.max(max[channel], color[channel]);
            });
        });

        var ranges = {
            r: max.r - min.r,
            g: max.g - min.g,
            b: max.b - min.b
        };
        var channel = CHANNELS.reduce(function (best, candidate) {
            return ranges[candidate] > ranges[best] ? candidate : best;
        }, 'r');

        return {
            colors: colors,
            totalWeight: totalWeight,
            firstSeen: firstSeen,
            ranges: ranges,
            channel: channel,
            range: ranges[channel]
        };
    }

    function splitBucket(bucket) {
        if (!bucket || bucket.colors.length < 2 || bucket.range <= 0) return null;

        // This is the same largest-range split used by Image Palettizer Pro.
        var sorted = bucket.colors.slice().sort(function (a, b) {
            var channelDelta = a[bucket.channel] - b[bucket.channel];
            if (channelDelta !== 0) return channelDelta;
            return a.firstSeen - b.firstSeen;
        });

        // Split near the largest gap in the selected channel. This keeps
        // clearly separated color families apart when their populations are
        // uneven, while the midpoint tie-breaker retains median-cut behavior
        // for a smooth gradient with no meaningful gap.
        var splitIndex = Math.floor(sorted.length / 2);
        var largestGap = -1;
        var midpoint = (sorted.length - 1) / 2;
        for (var i = 1; i < sorted.length; i++) {
            var gap = sorted[i][bucket.channel] - sorted[i - 1][bucket.channel];
            var isBetterGap = gap > largestGap;
            var isBalancedTie = gap === largestGap &&
                Math.abs(i - midpoint) < Math.abs(splitIndex - midpoint);
            if (isBetterGap || isBalancedTie) {
                largestGap = gap;
                splitIndex = i;
            }
        }
        if (splitIndex <= 0 || splitIndex >= sorted.length) return null;

        return [
            createBucket(sorted.slice(0, splitIndex)),
            createBucket(sorted.slice(splitIndex))
        ];
    }

    function averageBucket(bucket) {
        var weighted = { r: 0, g: 0, b: 0 };
        bucket.colors.forEach(function (color) {
            weighted.r += color.r * color.count;
            weighted.g += color.g * color.count;
            weighted.b += color.b * color.count;
        });
        var divisor = bucket.totalWeight || 1;
        return {
            r: Math.round(weighted.r / divisor),
            g: Math.round(weighted.g / divisor),
            b: Math.round(weighted.b / divisor),
            firstSeen: bucket.firstSeen
        };
    }

    function extract(imageData, maxColors) {
        if (!imageData || !imageData.data) return [];
        maxColors = Math.max(1, Math.min(256, Math.floor(Number(maxColors) || 1)));

        var histogram = Object.create(null);
        var data = imageData.data;
        var order = 0;
        for (var i = 0; i < data.length; i += 4, order++) {
            if (data[i + 3] === 0) continue;
            var key = data[i] + ',' + data[i + 1] + ',' + data[i + 2];
            if (!histogram[key]) {
                histogram[key] = {
                    r: data[i],
                    g: data[i + 1],
                    b: data[i + 2],
                    count: 0,
                    firstSeen: order
                };
            }
            histogram[key].count++;
        }

        var colors = Object.keys(histogram).map(function (key) {
            return histogram[key];
        });
        if (!colors.length) return [];
        if (colors.length <= maxColors) {
            return colors.sort(function (a, b) {
                return a.firstSeen - b.firstSeen;
            }).map(function (color) {
                return { r: color.r, g: color.g, b: color.b };
            });
        }

        var buckets = [createBucket(colors)];
        while (buckets.length < maxColors) {
            var splitAt = -1;
            var bestScore = -1;
            buckets.forEach(function (bucket, index) {
                if (bucket.colors.length < 2 || bucket.range <= 0) return;
                // Prefer the box with the broadest color range, then use
                // population and first-seen order as deterministic tie
                // breakers.
                var score = bucket.range;
                if (score > bestScore ||
                    (score === bestScore && (
                        splitAt < 0 ||
                        bucket.totalWeight > buckets[splitAt].totalWeight ||
                        (bucket.totalWeight === buckets[splitAt].totalWeight &&
                            bucket.firstSeen < buckets[splitAt].firstSeen)
                    ))) {
                    bestScore = score;
                    splitAt = index;
                }
            });
            if (splitAt < 0) break;
            var split = splitBucket(buckets[splitAt]);
            if (!split) break;
            buckets.splice.apply(buckets, [splitAt, 1].concat(split));
        }

        return buckets
            .map(averageBucket)
            .sort(function (a, b) { return a.firstSeen - b.firstSeen; })
            .map(function (color) {
                return { r: color.r, g: color.g, b: color.b };
            });
    }

    global.PixelPaletteExtractor = {
        extract: extract
    };
}(window));
