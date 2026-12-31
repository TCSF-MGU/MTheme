'use strict';
/**
 * mt_etc2.js - decodes ETC2 RGBA8 blocks (EAC alpha), as the cluster's GPU does: for the car on the centre screen, and for the emulator.
 * After the Khronos Data Format Specification. Pure, Node 8.
 *
 *   decode(src, w, h, part)   src: the blocks (16 bytes each, alpha first); part: { x, y, w, h } of it alone, in whole blocks. Returns RGBA rows
 */
const MOD = [[2, 8], [5, 17], [9, 29], [13, 42], [18, 60], [24, 80], [33, 106], [47, 183]];
const DIST = [3, 6, 11, 16, 23, 32, 41, 64];
const EAC = [[-3, -6, -9, -15, 2, 5, 8, 14], [-3, -7, -10, -13, 2, 6, 9, 12], [-2, -5, -8, -13, 1, 4, 7, 12], [-2, -4, -6, -13, 1, 3, 5, 12], [-3, -6, -8, -12, 2, 5, 7, 11], [-3, -7, -9, -11, 2, 6, 8, 10], [-4, -7, -8, -11, 3, 6, 7, 10], [-3, -5, -8, -11, 2, 4, 7, 10],
    [-2, -6, -8, -10, 1, 5, 7, 9], [-2, -5, -8, -10, 1, 4, 7, 9], [-2, -4, -8, -10, 1, 3, 7, 9], [-2, -5, -7, -10, 1, 4, 6, 9], [-3, -4, -7, -10, 2, 3, 6, 9], [-1, -2, -3, -10, 0, 1, 2, 9], [-4, -6, -8, -9, 3, 5, 7, 8], [-3, -5, -7, -9, 2, 4, 6, 8]];
const c8 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v), s3 = (v) => (v > 3 ? v - 8 : v);
const x4 = (v) => v << 4 | v, x5 = (v) => v << 3 | v >> 2, x6 = (v) => v << 2 | v >> 4, x7 = (v) => v << 1 | v >> 6;
function decode(src, w, h, part) {
    const R = part || { x: 0, y: 0, w, h }, row = w / 4 * 16; w = R.w; h = R.h;
    const out = Buffer.alloc(w * h * 4), put = (x, y, r, g, b) => { const o = (y * w + x) * 4; out[o] = c8(r); out[o + 1] = c8(g); out[o + 2] = c8(b); };
    for (let by = 0; by < h; by += 4) for (let bx = 0; bx < w; bx += 4) {
        const at = (R.y + by) / 4 * row + (R.x + bx) * 4;
        const base = src[at], mul = src[at + 1] >> 4, tab = EAC[src[at + 1] & 15], bits = [2, 3, 4, 5, 6, 7].map((i) => src[at + i]);
        for (let i = 0; i < 16; i++) { const p = i * 3, k = p >> 3, v = ((bits[k] << 8 | (bits[k + 1] || 0)) >> (13 - (p & 7))) & 7; out[((by + (i & 3)) * w + bx + (i >> 2)) * 4 + 3] = c8(base + tab[v] * mul); }
        const b0 = src[at + 8], b1 = src[at + 9], b2 = src[at + 10], b3 = src[at + 11], hi = src[at + 12] << 8 | src[at + 13], lo = src[at + 14] << 8 | src[at + 15];
        const idx = (i) => (hi >> i & 1) << 1 | lo >> i & 1, diff = b3 & 2, flip = b3 & 1;
        const r5 = b0 >> 3, g5 = b1 >> 3, b5 = b2 >> 3, r2 = r5 + s3(b0 & 7), g2 = g5 + s3(b1 & 7), bb2 = b5 + s3(b2 & 7);
        const paint = (cols) => { for (let i = 0; i < 16; i++) { const c = cols[idx(i)]; put(bx + (i >> 2), by + (i & 3), c[0], c[1], c[2]); } };
        const add = (c, d) => [c[0] + d, c[1] + d, c[2] + d];
        if (diff && (r2 < 0 || r2 > 31)) {               // T
            const c1 = [x4((b0 >> 1 & 12) | (b0 & 3)), x4(b1 >> 4), x4(b1 & 15)], c2 = [x4(b2 >> 4), x4(b2 & 15), x4(b3 >> 4)], d = DIST[(b3 >> 1 & 6) | (b3 & 1)];
            paint([c1, add(c2, d), c2, add(c2, -d)]);
        } else if (diff && (g2 < 0 || g2 > 31)) {        // H
            const c1 = [x4(b0 >> 3 & 15), x4((b0 & 7) << 1 | (b1 >> 4 & 1)), x4((b1 & 8) | (b1 & 3) << 1 | b2 >> 7)], c2 = [x4(b2 >> 3 & 15), x4((b2 & 7) << 1 | b3 >> 7), x4(b3 >> 3 & 15)];
            const d = DIST[(b3 & 4) | (b3 & 1) << 1 | ((c1[0] << 16 | c1[1] << 8 | c1[2]) >= (c2[0] << 16 | c2[1] << 8 | c2[2]) ? 1 : 0)];
            paint([add(c1, d), add(c1, -d), add(c2, d), add(c2, -d)]);
        } else if (diff && (bb2 < 0 || bb2 > 31)) {      // planar
            const o = [x6(b0 >> 1 & 63), x7((b0 & 1) << 6 | (b1 >> 1 & 63)), x6((b1 & 1) << 5 | (b2 & 24) | (b2 & 3) << 1 | b3 >> 7)];
            const H = [x6((b3 >> 1 & 62) | (b3 & 1)), x7(src[at + 12] >> 1), x6((src[at + 12] & 1) << 5 | src[at + 13] >> 3)], V = [x6((src[at + 13] & 7) << 3 | src[at + 14] >> 5), x7((src[at + 14] & 31) << 2 | src[at + 15] >> 6), x6(src[at + 15] & 63)];
            for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const c = [0, 1, 2].map((k) => (x * (H[k] - o[k]) + y * (V[k] - o[k]) + 4 * o[k] + 2) >> 2); put(bx + x, by + y, c[0], c[1], c[2]); }
        } else {
            const c1 = diff ? [x5(r5), x5(g5), x5(b5)] : [x4(b0 >> 4), x4(b1 >> 4), x4(b2 >> 4)], c2 = diff ? [x5(r2), x5(g2), x5(bb2)] : [x4(b0 & 15), x4(b1 & 15), x4(b2 & 15)], t = [MOD[b3 >> 5], MOD[b3 >> 2 & 7]];
            for (let i = 0; i < 16; i++) { const x = i >> 2, y = i & 3, s = flip ? (y > 1 ? 1 : 0) : (x > 1 ? 1 : 0), v = idx(i), c = s ? c2 : c1, m = t[s][v & 1] * (v & 2 ? -1 : 1); put(bx + x, by + y, c[0] + m, c[1] + m, c[2] + m); }
        }
    }
    return out;
}
module.exports = { decode };
