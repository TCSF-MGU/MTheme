'use strict';
/**
 * mt_thumbs.js - the cluster's own pictures on the centre screen. Node 8.
 *
 * The centre screen's canvas shows pixel images (kit/record.js), one image px to a screen px. They are made here from the
 * baked pictures (mt_preview_art.js, mt_pictures.js) and the themes' own faces, a slice at a time between the cluster's frames;
 * until one is ready its place stays dark.
 *
 *   shot(cv, name, x, y, w, h)               one of mt_preview_art.js in that place (logical px)
 *   slot(cv, id, key, x, y, w, h, make)      an image of its own: made anew (make(W, H): an iterator that returns RGBA) when key changes,
 *                                            the old one shown until then. false: nothing yet
 *   base(name) / glyphs(...)                 what the makers use: a picture to sample, figures to draw
 *   onReady(fn)                              called when an image is ready
 */
const Img = require('./mt_image');
const Art = require('./mt_preview_art');
const Pic = require('./mt_pictures');
const { mono } = require('./mt_clock');
const { setImage } = require('./kit/record');

const SCREEN = 1.2;            // the screen's px to one of the canvas's (1920 to 1600)
const SLICE_MS = 5, REST_MS = 12;
const FIRST = 0x4d540000;       // the images' numbers: none of the kit's
const slots = Object.create(null), queue = [];
let count = 0;
let timer = null, ready = null;

function work() {
    timer = null;
    const j = queue[0];
    if (!j) return;
    try {
        j.it = j.it || j.make(j.W, j.H);
        const px = Img.run(j.it, SLICE_MS, mono);
        if (px) { queue.shift(); if (j.s.want === j.key) { setImage(j.s.no, j.W, j.H, px); j.s.has = j.key; if (ready) ready(); } }
    } catch (e) { queue.shift(); j.s.bad = j.key; }
    if (queue.length) { timer = setTimeout(work, REST_MS); if (timer.unref) timer.unref(); }
}
function slot(cv, id, key, x, y, w, h, make) {
    const W = Math.max(1, Math.round(w * SCREEN)), H = Math.max(1, Math.round(h * SCREEN)), full = key + ' ' + W + 'x' + H, s = slots[id] || (slots[id] = { no: FIRST + ++count, has: null, want: null, bad: null });
    if (s.want !== full && s.bad !== full) {
        s.want = full;
        for (let i = queue.length - 1; i >= 0; i--) if (queue[i].id === id && !queue[i].it) queue.splice(i, 1);
        queue.push({ id, s, key: full, W, H, make });
        if (!timer) { timer = setTimeout(work, 1); if (timer.unref) timer.unref(); }
    }
    if (s.has === null || !cv.image) return false;
    cv.image(s.no, x, y, w, h);
    return true;
}
const rgba = (rgb) => { const n = rgb.length / 3, out = Buffer.alloc(n * 4); for (let i = 0; i < n; i++) { out[i * 4] = rgb[i * 3]; out[i * 4 + 1] = rgb[i * 3 + 1]; out[i * 4 + 2] = rgb[i * 3 + 2]; out[i * 4 + 3] = 255; } return out; };
function* scaled(im, x, y, sw, sh, W, H) {
    const out = [];
    for (let a = 0; a < H; a += 16) { const b = Math.min(H, a + 16); out.push(Img.resize(im.data, im.w, im.h, x, y + sh * a / H, sw, sh * (b - a) / H, W, b - a)); yield; }
    return rgba(Buffer.concat(out));
}
function shot(cv, name, x, y, w, h) {
    const id = 'shot ' + name + ' ' + Math.round(w), ok = slot(cv, id, 'v1', x, y, w, h, function* (W, H) { const im = yield* Img.job(Art.file(name), Math.min(W, H)); return yield* scaled(im, 0, 0, im.w, im.h, W, H); });
    if (!ok) cv.fillRect(x, y, w, h, '#060709');
    return ok;
}

/* ---------------- pictures to sample, by panel px ---------------- */
const bases = Object.create(null);
/** 'id8', 'id8trip' (mt_pictures.js) or a file of mt_preview_art.js, as { w, h, data, k }: k of its px to a panel px. Kept once read. */
function* base(name) {
    if (bases[name]) return bases[name];
    let im;
    if (/^id8/.test(name)) { im = { w: Pic.w, h: Pic.h, data: Pic.rgb(name) }; yield; } else im = yield* Img.job(Art.file(name), 9999);
    im.k = im.w / 1920;
    return (bases[name] = im);
}
/** Lets the pictures go that only the Theme preview needs. */
function rest() { Object.keys(bases).forEach((k) => { delete bases[k]; }); }
/** The part r (panel px) of a base picture in W x H. */
function* part(name, r, W, H) { const b = yield* base(name); return yield* scaled(b, r.x * b.k, r.y * b.k, r.w * b.k, r.h * b.k, W, H); }
/**
 * Figures on px (RGBA, W x H, showing the part r of the panel). at: { w, h, px } the distance field; list: [{ sx, sy, sw, sh, dx, dy, dw, dh }], its
 * places there and on the panel; field: its reach, px; color: 0..1.
 */
function glyphs(px, W, H, r, at, list, field, color) {
    const kx = W / r.w, ky = H / r.h;
    list.forEach((g) => {
        const sharp = 2 * field * g.dw / g.sw * kx, x0 = Math.max(0, Math.floor((g.dx - r.x) * kx)), x1 = Math.min(W, Math.ceil((g.dx + g.dw - r.x) * kx)), y0 = Math.max(0, Math.floor((g.dy - r.y) * ky)), y1 = Math.min(H, Math.ceil((g.dy + g.dh - r.y) * ky));
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
            const u = ((x + 0.5) / kx + r.x - g.dx) / g.dw * g.sw - 0.5, v = ((y + 0.5) / ky + r.y - g.dy) / g.dh * g.sh - 0.5;
            if (u < 0 || v < 0 || u > g.sw - 2 || v > g.sh - 2) continue;
            const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, i = (g.sy + iv) * at.w + g.sx + iu;
            const t = ((at.px[i] * (1 - fu) + at.px[i + 1] * fu) * (1 - fv) + (at.px[i + at.w] * (1 - fu) + at.px[i + at.w + 1] * fu) * fv) / 255, a = Math.max(0, Math.min(1, (t - 0.5) * sharp + 0.5));
            if (a > 0) { const o = (y * W + x) * 4; for (let c = 0; c < 3; c++) px[o + c] = Math.round(px[o + c] * (1 - a) + 255 * color[c] * a); }
        }
    });
    return px;
}

module.exports = { shot, slot, base, part, scaled, glyphs, rest, onReady: (fn) => { ready = fn; } };
