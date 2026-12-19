# Third-party notices

## Image Palettizer Pro — median-cut palette extraction

Pixely's `palette-extractor.js` contains an adaptation of the median-cut
palette extraction approach from **Image Palettizer Pro** by
**RaymondDukes706**. The adapted portions are the RGB-box range calculation,
largest-range channel selection, recursive/iterative box splitting, and
averaging of final boxes into representative colors. Pixely adds a weighted
histogram, transparency handling, and stable first-seen ordering.

Image Palettizer Pro is provided as MIT-licensed source. The standard MIT
license notice for the adapted code is:

```text
MIT License

Copyright (c) 2026 RaymondDukes706

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Lospec palette collection

`palettes/lospec/` holds 365 JASC PAL palettes that are listed in
`palettes/lospec/index.json` and loaded at runtime. They are Lospec
(https://lospec.com) palettes, and Pixely does not change their colours.

The palette files carry no author or licence in their headers, and this
repository does not record either for each file. Check each palette's Lospec
page for its author and terms before you redistribute any of them. The
licence for this collection still needs confirming from lospec.com:

    https://lospec.com/palette-list/<file name without .pal>


## Font Awesome Free 6.0.0

`vendor/fontawesome/` is a local copy of the Font Awesome Free 6.0.0
stylesheet and web fonts (https://fontawesome.com), unchanged. Icons are
CC BY 4.0, fonts are SIL OFL 1.1, and the code is MIT licensed. The header of
`vendor/fontawesome/css/all.min.css` states the same.
