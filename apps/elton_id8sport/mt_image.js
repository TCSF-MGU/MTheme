'use strict';
/**
 * mt_image.js - a song's cover from its file (JPEG, baseline or progressive; PNG) into pixels. Pure, Node 8.
 *
 * Decoding takes a while in JavaScript, and the theme draws 30 frames a second meanwhile: it is done in slices.
 *
 *   job(buf, min)          an iterator: next() does a slice of the work; at the end { done: true, value: { w, h, data } } (RGB);
 *                          at least `min` px on its shorter side where the file has them, smaller than the file where it can be.
 *                          A file it cannot read throws
 *   square(img, n)         an iterator too: the middle of it as a square, n px a side (RGB)
 *   soft(sq, n, w, h, r)   that square as a backdrop: its middle band in w x h, blurred by r px (RGB)
 *   run(it, ms, now)       works on it for about ms; its value once done, else null
 */
const zlib = require('zlib');

const MAX_PX = 16e6;          // no larger picture is read
const ZIGZAG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const COS = new Float32Array(64);        // COS[x * 8 + u]: the inverse transform's terms
for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) COS[x * 8 + u] = (u ? 1 : Math.SQRT1_2) * Math.cos((2 * x + 1) * u * Math.PI / 16) / 2;

/** A Huffman table: codes of up to 9 bits looked up at once (length << 8 | symbol), longer ones by their lengths' ranges. */
function huffman(buf, p) {
    const fast = new Uint16Array(512), last = new Int32Array(18).fill(-1), base = new Int32Array(18), syms = [];
    let code = 0, k = 0, n = 0;
    for (let i = 0; i < 16; i++) n += buf[p + i];
    for (let i = 0; i < n; i++) syms.push(buf[p + 16 + i]);
    for (let len = 1; len <= 16; len++, code <<= 1) {
        const c = buf[p + len - 1];
        base[len] = k - code;
        for (let i = 0; i < c; i++, code++, k++) if (len <= 9) for (let j = code << (9 - len), e = (code + 1) << (9 - len); j < e; j++) fast[j] = len << 8 | syms[k];
        if (c) last[len] = code - 1;
    }
    return { fast, last, base, syms, size: 16 + n };
}

function* jpeg(buf, min) {
    const qt = [], dcT = [], acT = [], u16 = (p) => (buf[p] << 8) | buf[p + 1];
    let frame = null, dri = 0, adobe = -1, scans = 0;
    for (let p = 2; p < buf.length - 3;) {
        if (buf[p] !== 0xff || buf[p + 1] === 0xff || buf[p + 1] === 0) { p++; continue; }
        const m = buf[p + 1];
        p += 2;
        if (m === 0xd9) break;
        if (m === 1 || (m >= 0xd0 && m <= 0xd8)) continue;
        const end = p + u16(p);
        let q = p + 2;
        if (m === 0xdb) {
            while (q < end) { const t = buf[q++], tab = new Int32Array(64); for (let i = 0; i < 64; i++) { tab[ZIGZAG[i]] = t >> 4 ? u16(q) : buf[q]; q += t >> 4 ? 2 : 1; } qt[t & 15] = tab; }
        } else if (m === 0xc4) {
            while (q < end) { const t = buf[q++], h = huffman(buf, q); (t >> 4 ? acT : dcT)[t & 15] = h; q += h.size; }
        } else if (m === 0xdd) dri = u16(q);
        else if (m === 0xee && buf.toString('latin1', q, q + 5) === 'Adobe') adobe = buf[q + 11];
        else if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
            if (frame) throw new Error('two pictures in one file');
            if (buf[q] !== 8) throw new Error('a JPEG of ' + buf[q] + ' bits');
            const h = u16(q + 1), w = u16(q + 3), n = buf[q + 5], comps = [];
            if (!w || !h || w * h > MAX_PX || (n !== 1 && n !== 3 && n !== 4)) throw new Error('a JPEG of ' + w + ' x ' + h + ', ' + n + ' colours');
            for (let i = 0; i < n; i++) comps.push({ id: buf[q + 6 + i * 3], h: buf[q + 7 + i * 3] >> 4, v: buf[q + 7 + i * 3] & 15, q: buf[q + 8 + i * 3], pred: 0 });
            if (!comps.every((c) => c.h >= 1 && c.h <= 4 && c.v >= 1 && c.v <= 4)) throw new Error('a JPEG with no such sampling');
            const hm = Math.max.apply(null, comps.map((c) => c.h)), vm = Math.max.apply(null, comps.map((c) => c.v)), mx = Math.ceil(w / 8 / hm), my = Math.ceil(h / 8 / vm);
            comps.forEach((c) => { c.bw = mx * c.h; c.bh = my * c.v; c.cols = Math.ceil(Math.ceil(w * c.h / hm) / 8); c.rows = Math.ceil(Math.ceil(h * c.v / vm) / 8); c.co = new Int16Array(c.bw * c.bh * 64); });
            frame = { w, h, comps, hm, vm, mx, my, prog: m === 0xc2 };
        } else if (m >= 0xc3 && m <= 0xcf && m !== 0xc8 && m !== 0xcc) throw new Error('a JPEG of a kind not read here');
        else if (m === 0xda) {
            if (!frame) throw new Error('a JPEG without its frame');
            const n = buf[q++], list = [];
            for (let i = 0; i < n; i++, q += 2) { const c = frame.comps.filter((x) => x.id === buf[q])[0]; if (!c) throw new Error('a scan of no known colour'); c.dc = dcT[buf[q + 1] >> 4]; c.ac = acT[buf[q + 1] & 15]; list.push(c); }
            const it = scan(buf, end, frame, list, dri, buf[q], buf[q + 1], buf[q + 2] >> 4, buf[q + 2] & 15);
            let r = it.next();
            while (!r.done) { yield; r = it.next(); }
            p = r.value; scans++;
            continue;
        }
        p = end;
    }
    if (!frame || !scans) throw new Error('no picture in the JPEG');
    // each block of 8 x 8 as s x s: no more than is asked for
    const short = Math.min(frame.w, frame.h), s = [1, 2, 4, 8].filter((x) => short * x / 8 >= min)[0] || 8, planes = [];
    for (let i = 0; i < frame.comps.length; i++) {
        const c = frame.comps[i], pl = c.px = new Uint8Array(c.bw * s * c.bh * s), t = qt[c.q], tmp = new Float32Array(64), out = new Float32Array(64), box = 8 / s, stride = c.bw * s;
        if (!t) throw new Error('a JPEG without its table');
        planes.push(pl);
        for (let by = 0; by < c.bh; by++) {
            for (let bx = 0; bx < c.bw; bx++) {
                const o = (by * c.bw + bx) * 64, at = by * s * stride + bx * s;
                if (s === 1) { const v = c.co[o] * t[0] / 8 + 128; pl[at] = v < 0 ? 0 : v > 255 ? 255 : v; continue; }
                idct(c.co, o, t, tmp, out);
                for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
                    let v = 0;
                    if (box === 1) v = out[y * 8 + x]; else { for (let j = 0; j < box; j++) for (let k = 0; k < box; k++) v += out[(y * box + j) * 8 + x * box + k]; v /= box * box; }
                    v += 128.5;
                    pl[at + y * stride + x] = v < 0 ? 0 : v > 255 ? 255 : v;
                }
            }
            yield;
        }
        c.co = null;
    }
    const w = Math.max(1, Math.floor(frame.w * s / 8)), h = Math.max(1, Math.floor(frame.h * s / 8)), data = Buffer.alloc(w * h * 3), C = frame.comps;
    const n = C.length, ycc = n === 3 ? adobe !== 0 : adobe === 2;
    const clip = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
    for (let y = 0, d = 0; y < h; y++) {
        const row = C.map((c) => Math.floor(y * c.v / frame.vm) * c.bw * s);
        for (let x = 0; x < w; x++, d += 3) {
            const a = C[0].px[row[0] + Math.floor(x * C[0].h / frame.hm)];
            if (n === 1) { data[d] = data[d + 1] = data[d + 2] = a; continue; }
            let r = a, g = C[1].px[row[1] + Math.floor(x * C[1].h / frame.hm)], b = C[2].px[row[2] + Math.floor(x * C[2].h / frame.hm)];
            if (ycc) { const u = g - 128, v = b - 128; r = clip(a + 1.402 * v); g = clip(a - 0.344136 * u - 0.714136 * v); b = clip(a + 1.772 * u); }
            // (four colours, as Adobe writes them: inverted)
            if (n === 4) { const k = C[3].px[row[3] + Math.floor(x * C[3].h / frame.hm)] / 255; r = (ycc ? 255 - r : r) * k; g = (ycc ? 255 - g : g) * k; b = (ycc ? 255 - b : b) * k; }
            data[d] = r; data[d + 1] = g; data[d + 2] = b;
        }
        if (y % 24 === 23) yield;
    }
    return { w, h, data };
}
function idct(co, o, t, tmp, out) {
    for (let v = 0; v < 8; v++) {
        const a = o + v * 8, b = v * 8, c0 = co[a] * t[b];
        if (!co[a + 1] && !co[a + 2] && !co[a + 3] && !co[a + 4] && !co[a + 5] && !co[a + 6] && !co[a + 7]) { for (let x = 0; x < 8; x++) tmp[b + x] = c0 * COS[0]; continue; }
        const c1 = co[a + 1] * t[b + 1], c2 = co[a + 2] * t[b + 2], c3 = co[a + 3] * t[b + 3], c4 = co[a + 4] * t[b + 4], c5 = co[a + 5] * t[b + 5], c6 = co[a + 6] * t[b + 6], c7 = co[a + 7] * t[b + 7];
        for (let x = 0; x < 8; x++) { const k = x * 8; tmp[b + x] = c0 * COS[k] + c1 * COS[k + 1] + c2 * COS[k + 2] + c3 * COS[k + 3] + c4 * COS[k + 4] + c5 * COS[k + 5] + c6 * COS[k + 6] + c7 * COS[k + 7]; }
    }
    for (let x = 0; x < 8; x++) {
        const c0 = tmp[x], c1 = tmp[8 + x], c2 = tmp[16 + x], c3 = tmp[24 + x], c4 = tmp[32 + x], c5 = tmp[40 + x], c6 = tmp[48 + x], c7 = tmp[56 + x];
        for (let y = 0; y < 8; y++) { const k = y * 8; out[k + x] = c0 * COS[k] + c1 * COS[k + 1] + c2 * COS[k + 2] + c3 * COS[k + 3] + c4 * COS[k + 4] + c5 * COS[k + 5] + c6 * COS[k + 6] + c7 * COS[k + 7]; }
    }
}
/** One scan's coefficients (all of a baseline picture; of a progressive one a band ss..se, first ah 0 or refined by a bit al). Returns where it ends. */
function* scan(buf, p, fr, list, dri, ss, se, ah, al) {
    let acc = 0, have = 0, run = 0, over = false;
    const bit = () => {
        if (!have) {
            let b = p < buf.length ? buf[p] : 0xff;
            if (b === 0xff) { const n = p + 1 < buf.length ? buf[p + 1] : 0xd9; if (n === 0) p += 2; else { b = 0; over = true; } } else p++;
            acc = b; have = 8;
        }
        have--;
        return (acc >> have) & 1;
    };
    // (up to 24 bits kept at hand for the fast table)
    const bits = (n) => { let v = 0; while (n-- > 0) v = (v << 1) | bit(); return v; };
    const symbol = (h) => {
        if (!h) throw new Error('a JPEG without its code table');
        // whole bytes ahead, none of them a marker: nine bits at once
        if (have + 8 >= 9 && p + 1 < buf.length && buf[p] !== 0xff) {
            const nine = have > 8 ? 0 : (((acc & ((1 << have) - 1)) << 8) | buf[p]) >> (have - 1), e = have ? h.fast[nine & 511] : 0;
            if (e) { let len = e >> 8; if (len <= have) have -= len; else { len -= have; acc = buf[p++]; have = 8 - len; } return e & 255; }
        }
        let c = 0;
        for (let len = 1; len <= 16; len++) { c = (c << 1) | bit(); if (h.last[len] >= 0 && c <= h.last[len] && h.base[len] + c >= 0) return h.syms[h.base[len] + c]; }
        throw new Error('a broken JPEG');
    };
    const value = (n) => { if (!n) return 0; const v = bits(n); return v < 1 << (n - 1) ? v - (1 << n) + 1 : v; };
    const block = (c, o) => {
        const z = c.co;
        if (!fr.prog) {
            c.pred += value(symbol(c.dc)); z[o] = c.pred;
            for (let k = 1; k < 64;) { const s = symbol(c.ac), n = s & 15; if (!n) { if (s < 0xf0) break; k += 16; continue; } k += s >> 4; if (k > 63) break; z[o + ZIGZAG[k++]] = value(n); }
            return;
        }
        if (ss === 0) { if (!ah) { c.pred += value(symbol(c.dc)); z[o] = c.pred * (1 << al); } else if (bit()) z[o] |= 1 << al; return; }
        if (!ah) {
            if (run) { run--; return; }
            for (let k = ss; k <= se;) {
                const s = symbol(c.ac), r = s >> 4, n = s & 15;
                if (!n) { if (r < 15) { run = (1 << r) - 1 + bits(r); return; } k += 16; continue; }
                k += r; if (k > 63) return; z[o + ZIGZAG[k++]] = value(n) * (1 << al);
            }
            return;
        }
        const one = 1 << al, fix = (i) => { if (bit() && !(z[i] & one)) z[i] += z[i] > 0 ? one : -one; };
        let k = ss;
        if (!run) {
            while (k <= se) {
                const s = symbol(c.ac), n = s & 15;
                let r = s >> 4, v = 0;
                if (!n) { if (r < 15) { run = (1 << r) + bits(r); break; } } else v = bit() ? one : -one;
                for (; k <= se; k++) { const i = o + ZIGZAG[k]; if (z[i]) fix(i); else { if (!r) { if (v) z[i] = v; k++; break; } r--; } }
            }
        }
        if (run) { for (; k <= se; k++) { const i = o + ZIGZAG[k]; if (z[i]) fix(i); } run--; }
    };
    const one = list.length === 1, c0 = list[0], cols = one ? c0.cols : fr.mx, rows = one ? c0.rows : fr.my;
    let left = dri, work = 0;
    list.forEach((c) => { c.pred = 0; });
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        if (dri && !left) {
            // the next restart marker
            have = 0; run = 0; over = false; left = dri; list.forEach((c) => { c.pred = 0; });
            while (p < buf.length - 1 && !(buf[p] === 0xff && buf[p + 1] >= 0xd0 && buf[p + 1] <= 0xd7)) { if (buf[p] === 0xff && buf[p + 1] !== 0 && buf[p + 1] !== 0xff) return p; p++; }
            p += 2;
        }
        left--;
        if (over && !dri) return p;                                 // the file ends early: what is there is shown
        if (one) block(c0, (y * c0.bw + x) * 64);
        else for (let i = 0; i < list.length; i++) { const c = list[i]; for (let v = 0; v < c.v; v++) for (let h = 0; h < c.h; h++) block(c, ((y * c.v + v) * c.bw + x * c.h + h) * 64); }
        if (++work % 256 === 0) yield;
    }
    return p;
}

function* png(buf) {
    let w = 0, h = 0, depth = 0, kind = 0, pal = null;
    const parts = [];
    for (let p = 8; p + 12 <= buf.length;) {
        const n = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), d = buf.slice(p + 8, p + 8 + n);
        if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; kind = d[9]; if (d[12]) throw new Error('an interlaced PNG'); }
        else if (t === 'PLTE') pal = d; else if (t === 'IDAT') parts.push(d); else if (t === 'IEND') break;
        p += 12 + n;
    }
    const n = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[kind];
    if (!w || !h || w * h > MAX_PX || !n || (depth !== 8 && depth !== 16 && !(n === 1 && [1, 2, 4].indexOf(depth) >= 0)) || (kind === 3 && !pal)) throw new Error('a PNG of a kind not read here');
    const bpp = Math.max(1, n * depth / 8), line = Math.ceil(w * n * depth / 8), one = depth < 8 ? 255 / ((1 << depth) - 1) : 1, raw = zlib.inflateSync(Buffer.concat(parts), { finishFlush: zlib.constants ? zlib.constants.Z_SYNC_FLUSH : zlib.Z_SYNC_FLUSH }), data = Buffer.alloc(w * h * 3);
    if (raw.length < (line + 1) * h) throw new Error('a PNG cut short');
    yield;
    for (let y = 0; y < h; y++) {
        const f = raw[y * (line + 1)], o = y * (line + 1) + 1, up = o - line - 1;
        for (let i = 0; i < line; i++) {
            const a = i >= bpp ? raw[o + i - bpp] : 0, b = y ? raw[up + i] : 0;
            if (f === 1) raw[o + i] += a; else if (f === 2) raw[o + i] += b; else if (f === 3) raw[o + i] += (a + b) >> 1;
            else if (f === 4) { const c = y && i >= bpp ? raw[up + i - bpp] : 0, q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); raw[o + i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        }
        for (let x = 0; x < w; x++) {
            const s = o + (depth < 8 ? x * depth >> 3 : x * bpp), d = (y * w + x) * 3, k = depth / 8, v = depth < 8 ? raw[s] >> (8 - depth - x * depth % 8) & ((1 << depth) - 1) : raw[s];
            if (kind === 3) { const e = v * 3; data[d] = pal[e]; data[d + 1] = pal[e + 1]; data[d + 2] = pal[e + 2]; }
            else if (n < 3) data[d] = data[d + 1] = data[d + 2] = v * one;
            else { data[d] = raw[s]; data[d + 1] = raw[s + k]; data[d + 2] = raw[s + 2 * k]; }
        }
        if (y % 32 === 31) yield;
    }
    return { w, h, data };
}

function job(buf, min) {
    if (buf && buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) return jpeg(buf, min);
    if (buf && buf.length > 45 && buf.toString('latin1', 1, 4) === 'PNG') return png(buf);
    throw new Error('neither a JPEG nor a PNG');
}
function run(it, ms, now) { const t0 = now(); do { const r = it.next(); if (r.done) return r.value; } while (now() - t0 < ms && now() >= t0); return null; }

/** The part x0, y0, sw x sh of an RGB picture (width w) as dw x dh: each px the mean of what it covers, or between its neighbours. */
function resize(src, w, h, x0, y0, sw, sh, dw, dh) {
    const out = Buffer.alloc(dw * dh * 3), kx = sw / dw, ky = sh / dh, big = kx > 1 || ky > 1;
    const X = (v) => Math.max(0, Math.min(w - 1, v)), Y = (v) => Math.max(0, Math.min(h - 1, v));
    for (let y = 0, d = 0; y < dh; y++) for (let x = 0; x < dw; x++, d += 3) {
        let r = 0, g = 0, b = 0;
        if (big) {
            const ax = Math.floor(x0 + x * kx), bx = Math.max(ax + 1, Math.floor(x0 + (x + 1) * kx)), ay = Math.floor(y0 + y * ky), by = Math.max(ay + 1, Math.floor(y0 + (y + 1) * ky)), n = (bx - ax) * (by - ay);
            for (let j = ay; j < by; j++) for (let i = ax; i < bx; i++) { const q = (Y(j) * w + X(i)) * 3; r += src[q]; g += src[q + 1]; b += src[q + 2]; }
            r /= n; g /= n; b /= n;
        } else {
            const u = x0 + (x + 0.5) * kx - 0.5, v = y0 + (y + 0.5) * ky - 0.5, iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
            [[0, 0, (1 - fu) * (1 - fv)], [1, 0, fu * (1 - fv)], [0, 1, (1 - fu) * fv], [1, 1, fu * fv]].forEach((c) => { const q = (Y(iv + c[1]) * w + X(iu + c[0])) * 3; r += src[q] * c[2]; g += src[q + 1] * c[2]; b += src[q + 2] * c[2]; });
        }
        out[d] = Math.round(r); out[d + 1] = Math.round(g); out[d + 2] = Math.round(b);
    }
    return out;
}
function* square(img, n) {
    const s = Math.min(img.w, img.h), strips = Math.ceil(n / 16), out = [];
    for (let i = 0; i < strips; i++) {
        const a = Math.round(n * i / strips), b = Math.round(n * (i + 1) / strips);
        out.push(resize(img.data, img.w, img.h, (img.w - s) / 2, (img.h - s) / 2 + s * a / n, s, s * (b - a) / n, n, b - a));
        yield;
    }
    return Buffer.concat(out);
}
function soft(sq, n, w, h, r) {
    const hh = n * h / w, px = resize(sq, n, n, 0, (n - hh) / 2, n, hh, w, h), a = Float32Array.from(px), b = new Float32Array(a.length);
    // three passes of a mean over 2 r + 1: as good as a Gaussian one
    const pass = (from, to, step, count, lines, lineStep) => { for (let l = 0; l < lines; l++) for (let c = 0; c < 3; c++) {
        const o = l * lineStep + c, at = (i) => from[o + Math.max(0, Math.min(count - 1, i)) * step]; let sum = 0;
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < count; i++) { to[o + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    } };
    for (let i = 0; i < 3; i++) { pass(a, b, 3, w, h, w * 3); pass(b, a, w * 3, h, w, 3); }
    return Buffer.from(a.map((v) => Math.max(0, Math.min(255, Math.round(v)))));
}

module.exports = { job, run, square, soft, resize };
