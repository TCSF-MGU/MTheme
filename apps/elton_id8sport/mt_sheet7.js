'use strict';
/**
 * mt_sheet7.js - ID7's sheets as one texture: the rev brackets, the two dials, the side panel's strokes and the limiter's symbol side by side (an app has 16 textures, and
 * both themes are with the display at once: mt_picture.js). A byte a pixel. Pure, Node 8.
 *   draw(scale, opts)    all of it for a rev scale;  one(name, scale, opts)   a sheet alone, kept;  reader(fn, name)   a GLSL function that reads one sheet of it as if it were a texture of its own
 */
const S = require('./mt_sheets');
const EDGE = 2;       // px of its own border around each, for the smoothing
const P = { revL: [0, 0, 300, 540], revR: [304, 0, 300, 540], fuel: [608, 0, 240, 464], oil: [852, 0, 240, 464], panel: [1096, 0, 192, 320], lim: [1096, 324, 72, 150] };
Object.keys(P).forEach((k) => { P[k][0] += EDGE; P[k][1] += EDGE; });
const w = 1296, h = 544;
const f = (x) => { const s = Number(x).toFixed(7); return s.indexOf('.') < 0 ? s + '.0' : s; };
const DRAWN = { revL: (s, o) => S.bracketSheet(-1, s, o).sheet, revR: (s, o) => S.bracketSheet(1, s, o).sheet, fuel: () => S.gaugeSheet('fuel', { word: '' }).sheet, oil: () => S.gaugeSheet('oil').sheet, panel: () => S.panelSheet(), lim: () => S.limSheet().sheet };
const kept = {};
/** One sheet; the last one drawn is kept, so that they can be drawn one at a time beforehand. */
function one(k, scale, opts) {
    const key = /^rev/.test(k) ? JSON.stringify([scale.max, scale.redline, opts && opts.numerals, scale.profile]) : '';
    if (!kept[k] || kept[k].key !== key) kept[k] = { key, data: DRAWN[k](scale, opts).data };
    return kept[k].data;
}
function draw(scale, opts) {
    const out = Buffer.alloc(w * h);
    Object.keys(P).forEach((k) => {
        const p = P[k], d = one(k, scale, opts);
        if (d.length !== p[2] * p[3]) throw new Error('sheet ' + k + ': ' + d.length);
        for (let y = -EDGE; y < p[3] + EDGE; y++) {
            const from = Math.max(0, Math.min(p[3] - 1, y)) * p[2], to = (p[1] + y) * w + p[0];
            d.copy(out, to, from, from + p[2]);
            for (let i = 1; i <= EDGE; i++) { out[to - i] = d[from]; out[to + p[2] + i - 1] = d[from + p[2] - 1]; }
        }
    });
    return out;
}
const reader = (fn, name) => { const p = P[name]; return `vec4 ${fn}(sampler2D t, vec2 q) { return texture2D(t, clamp(q, 0.0, 1.0) * vec2(${f(p[2] / w)}, ${f(p[3] / h)}) + vec2(${f(p[0] / w)}, ${f(p[1] / h)})); }`; };
module.exports = { w, h, draw, one, names: Object.keys(P), reader, PLACES: P };
