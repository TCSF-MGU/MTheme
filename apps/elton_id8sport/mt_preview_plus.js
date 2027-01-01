'use strict';
/**
 * mt_preview_plus.js - ID8+ and ID8.5 small on the centre screen, as mt_preview.js draws the older themes: their picture (mt_pictures.js) with what moves over it, from the
 * same view the cluster gets. Node 8.   draw(cv, x0, y0, k, m, tools): tools: mt_preview.js's own (backdrop, piece, draw8, wide, packed, still, hex)
 */
const V = require('./mt_view');
const Road = require('./mt_road');
const Plus = require('./mt_plus');
const Th = require('./mt_thumbs');
const Img = require('./mt_image');
const Art = require('./mt_preview_art');
const MU = require('./mt_music');
const g22 = require('./mt_art_g22');
const Drive = require('./mt_drive');
const { PLUS, CURVE, BARS, LOW, at } = Plus;

/** The strings of numbers a shader is sent, four a string. */
const four = (l, i) => l.slice(i * 4, i * 4 + 4);
/** The view's own places for what is on the page: a picture over the piece r of the base picture. */
function drawPlus(cv, x0, y0, k, m, H) {
    const U = m.view.uniforms, S = m.view.show, tx = m.view.texts, plus = m.theme === 'mplus', name = plus ? 'id8plus' : 'id85', C = plus ? PLUS : CURVE;
    const P = (x, y) => [x0 + x * k, y0 + y * k], q = (pts, c) => cv.quad(pts.map((p) => P(p[0], p[1])), c);
    const T = (s, x, y, size, c, align, font) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(7, size * k), c, { align: align || 'left', font: font || 'label', literal: true }); };
    // a band's piece: between two contours, in rows, on either side (the elbow needs a row of its own)
    const band = (side, a, b, ya, yb, c, da, db) => {
        if (yb - ya < 0.5) return;
        const X = (e, y, d) => { const x = at(e, y) + (d || 0); return side ? 1920 - x : x; }, ys = [ya, yb].concat([a.ey, b.ey].filter((y) => y > ya + 1 && y < yb - 1)).sort((u, v) => u - v);
        for (let i = 1; i < ys.length; i++) q([[X(a, ys[i - 1], da), ys[i - 1]], [X(b, ys[i - 1], db), ys[i - 1]], [X(b, ys[i], db), ys[i]], [X(a, ys[i], da), ys[i]]], c);
    };
    cv.roundRect(x0 - 6, y0 - 6, 1920 * k + 12, 720 * k + 12, 14, '#0a0b0e');
    cv.fillRect(x0, y0, 1920 * k, 720 * k, '#000000');
    const dim = m.view.bright, py = [U.bandL.u_py[0], U.bandR.u_py[0]], cap = C.numeral.cap;
    // (all images first: after a slanted shape the kit's recording for the renderer has them no more)
    const page = S.page, map = page === 'map', e = plus ? C.thin : C.inner;
    H.backdrop(cv, 'back' + name, name, x0, y0, k, { key: (map ? 'map ' : 'numerals ') + dim+' '+S.badgeStyle+' '+S.mark, draw: function* (px, W, h, r) {
        if(plus && !r.x) require('./mt_badge').paint(px,W,h,r,S.badgeStyle,S.mark!==false);
        require('./mt_badge').paintTop(px,W,h,r,S.badgeStyle,plus?80:58,!plus);
        // (with the map the plates are not there: black between the bands)
        if (map) for (let y = 0; y < h; y++) { const Y = (y + 0.5) * 720 / h, l = Math.ceil((at(e, Y) + 3) * W / 960); if (Y > C.top + 5 && Y < C.bottom - 8 && l < W) for (let x = r.x ? 0 : l; x < (r.x ? W - l : W); x++) px[(y * W + x) * 4] = px[(y * W + x) * 4 + 1] = px[(y * W + x) * 4 + 2] = 0; }
        const u = r.x ? U.bandR : U.bandL, rows = plus ? C.rows : C.rows[r.x ? 1 : 0];
        rows.forEach((y, i) => H.draw8(px, W, h, r, H.packed(four(u.u_marks, i), y - cap / 2 - (!plus && !i ? 14 : 0), cap), plus ? (r.x ? [0.94, 0.52, 0.54] : [0.50, 0.64, 0.96]) : [0.87, 0.88, 0.91]));
        if (plus) [431, 512, 594].forEach((y, i) => H.draw8(px, W, h, r, H.packed(four(u.u_lab, i), y - 9.5, 19), [0.88, 0.89, 0.91]));
        yield; return px;
    } });
    const A = U.digits.u_at, wide = { x: 30, y: Math.round(A[0]) - 8, w: 280, h: Math.round(A[1]) + 16 }, gear = { x: 1584, y: wide.y, w: 120, h: wide.h };
    if (map) {
        const r = plus ? { x: 690, y: 100, w: 690, h: 520 } : { x: 500, y: 82, w: 920, h: 548 };
        H.piece(cv, 'map' + name, 'map', r, x0, y0, k, function* (W, h) {
            const im = yield* Img.job(Art.file(plus ? 'plusmap' : 'curvemap'), 9999), px = yield* Th.scaled(im, 0, 0, im.w, im.h, W, h);
            // (nothing of it outside the bands; ID8+'s ends softly before the figures)
            for (let y = 0; y < h; y++) { const l = plus ? 0 : Math.max(0, Math.ceil((at(e, r.y + (y + 0.5) * r.h / h) - r.x + 3) * W / r.w)); for (let x = 0; x < W; x++) { const d = Math.min(x, W - 1 - x), f = d < l ? 0 : plus ? Math.min(1, d / W * 8) : 1; if (f < 1) for (let c = 0; c < 3; c++) px[(y * W + x) * 4 + c] *= f; } }
            return px;
        });
    }
    const mu = page === 'music' && U.music && U.music.art ? U.music : null, Q = Plus.SONG[m.theme];
    if (mu) H.piece(cv, 'song' + name, 'song ' + mu.art.key, { x: Q.x, y: Q.y, w: Q.size, h: Q.size }, x0, y0, k, function* (W, h) {
        const X = MU.TEX, px = Buffer.alloc(W * h * 4), art = mu.art.px;
        for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, s = (Math.floor((y + 0.5) / h * X.cover) * X.w + Math.floor((x + 0.5) / W * X.cover)) * 4; px[o] = art[s]; px[o + 1] = art[s + 1]; px[o + 2] = art[s + 2]; px[o + 3] = 255; }
        yield; return px;
    });
    if(page==='car'&&m.view.show.vehicleModel==='f97lci'){
        const off=Plus.PLACES.mplus.car,r={x:Drive.BOX.x+off[0],y:Drive.BOX.y+off[1],w:Drive.BOX.w,h:Drive.BOX.h},mask=U.word.fullMask||0;
        H.piece(cv,'f97plus','f97'+mask,r,x0,y0,k,function*(W,h){
            const px=yield* Th.part(name,r,W,h);return yield* H.f97Preview(px,W,h,r,mask,off);
        });
    } else if (page === 'car') {
        const off = Plus.PLACES.mplus.car, r = { x: Drive.PLACE.x + off[0], y: Drive.PLACE.y + off[1], w: g22.w, h: g22.h };
        H.piece(cv, 'car' + name, 'car', r, x0, y0, k, function* (W, h) {
            const px = yield* Th.part(name, r, W, h), src = yield* H.still(0), z = g22.w / W;
            for (let y = 0; y < h; y++) { for (let x = 0; x < W; x++) {
                let a = [0, 0, 0, 0], n = 0;
                for (let j = Math.floor(y * z); j < Math.max(Math.floor(y * z) + 1, Math.floor((y + 1) * z)); j++) for (let i = Math.floor(x * z); i < Math.max(Math.floor(x * z) + 1, Math.floor((x + 1) * z)); i++) { const p = (Math.min(g22.h - 1, j) * g22.w + Math.min(g22.w - 1, i)) * 4; a = a.map((v, c) => v + src[p + c]); n++; }
                const o = (y * W + x) * 4, f = 1 - a[3] / n / 255; for (let c = 0; c < 3; c++) px[o + c] = Math.min(255, px[o + c] * f + a[c] / n);
            } if (y % 8 === 7) yield; }
            return px;
        });
    }
    if (plus) { wide.x = 380; wide.w = 300; gear.x = 1385; gear.w = 120; }
    [[wide, 0], [gear, 1]].forEach((g) => { const s = four(U.digits.u_src, g[1]); H.piece(cv, 'fig' + g[1] + name, (map ? 'map ' : '') + s.join(' '), g[0], x0, y0, k, function* (W, h) { const px = map ? Buffer.alloc(W * h * 4) : yield* Th.part(name, g[0], W, h); if (map) for (let i = 3; i < px.length; i += 4) px[i] = 255; yield; return H.draw8(px, W, h, g[0], H.packed(s, A[0], A[1]), [0.99, 0.995, 1]); }); });
    if (U.gauges && !U.gauges.u_kind[0]) {
        const n = U.gauges.u_kind[1], r = { x: BARS.x0 - 10, y: BARS.y - 6, w: BARS.x1 - BARS.x0 + 20, h: BARS.step * (n - 1) + 30 };
        H.piece(cv, 'gauges', page + U.gauges.u_lab.join(' '), r, x0, y0, k, function* (W, h) { const px = yield* Th.part(name, r, W, h); for (let i = 0; i < n * 3; i++) H.draw8(px, W, h, r, H.packed(four(U.gauges.u_lab, i), BARS.y + BARS.step * Math.floor(i / 3), BARS.cap), [0.88, 0.89, 0.91]); yield; return px; });
    }

    /* what moves, in slanted shapes */
    [0, 1].forEach((s) => {
        const y = py[s];
        if (plus) {
            band(s, C.in0, C.in1, C.top + 2, y - 8, s ? '#4c1723' : '#1b388f'); band(s, C.outer, C.edge, C.top, y - 8, s ? '#f14e44' : '#72c4ff'); band(s, C.thin, C.thin, C.top + 2, y - 8, s ? '#ec544a' : '#a0d6fa', -1.2, 1.2);
            band(s, C.outer, C.outer, y + 6, C.bottom, s ? '#ee4032' : '#5ab6ff', 0, C.width);
            band(s, C.outer, C.outer, y - 5, y + 3, '#ffffff', 0, 76);
            const G = C.gauge, v = (s ? U.bandR : U.bandL).u_val[0], X = (r, d) => { const x = G.x + G.slope * (r - G.y0) + d; return s ? 1920 - x : x; }, piece = (a, b, c) => q([[X(a, -G.half), a], [X(a, G.half), a], [X(b, G.half), b], [X(b, -G.half), b]], c);
            piece(G.y0, G.y1, '#4a4a52'); if (v > 0) piece(G.y1 - (G.y1 - G.y0) * v, G.y1, '#f4f4f8');
        } else {
            band(s, C.edge, C.inner, C.top + 2, y - 2, '#1a1a30');
            const z = (C.bottom - y) / 3; if (z > 0) ['#dc9a62', '#d2502e', '#9c2c34'].forEach((c, i) => band(s, C.edge, C.inner, y + z * i, y + z * (i + 1), c));
            band(s, C.outer, C.edge, C.top, C.bottom, '#d4d6e0'); band(s, C.edge, C.inner, y - 2, y + 2, '#ffffff', 0, 30);
        }
    });
    if (U.gauges && !U.gauges.u_kind[0]) for (let i = 0; i < U.gauges.u_kind[1]; i++) {
        const y = BARS.y + BARS.step * i + 25, w = BARS.x1 - BARS.x0, v = Math.max(0, U.gauges.u_of[i]), bar = (a, b, c) => q([[a + 3, y], [b + 3, y], [b - 3, y + 11], [a - 3, y + 11]], c);
        bar(BARS.x0, BARS.x1, '#3c3e48'); if (v) bar(BARS.x0, BARS.x0 + w * v, '#ffffff');
    }
    if (U.gauges && U.gauges.u_kind[0]) { const c = P(922, 276); cv.roundRect(c[0], c[1], 76 * k, 232 * k, 24 * k, '#24407e'); U.gauges.u_wheels.forEach((w, i) => { const a = P(i % 2 ? 1000 : 908, i > 1 ? 448 : 300); cv.fillRect(a[0], a[1], 12 * k, 42 * k, w > 0.5 ? '#5ebe46' : w < -0.5 ? '#fa7e22' : '#828a96'); }); }

    /* the bottom row */
    if (S.bar) {
        const B8 = Road.BAR;
        if (plus && U.bar && U.bar.u_fields[0]) (S.nativeRight ? [1] : [0, 1, 2]).forEach((i) => { const a = B8.fields[i], b = B8.fields[i + 1] - (i < 2 ? B8.gap : 0), y = B8.top + 1, h = B8.h, u = (v, Y) => [v - B8.slope * (Y - B8.top), Y]; q([u(a, y), u(b, y), u(b, y + h), u(a, y + h)], '#3550ae'); });
        if (!plus && U.low) {
            const bar = (l, a, b, c) => { const x = l[0] + (l[1] - l[0]) * a, e = l[0] + (l[1] - l[0]) * b; q([[x + 3, LOW.y], [e + 3, LOW.y], [e - 3, LOW.y + LOW.h], [x - 3, LOW.y + LOW.h]], c); };
            bar(LOW.fuel, 0, 1, '#3e4048'); if (U.low.u_val[0] > 0) bar(LOW.fuel, 0, U.low.u_val[0], '#e0e2e8'); if(!S.nativeRight){ bar(LOW.water, 0, 0.42, '#3f58a0'); bar(LOW.water, 0.42, 0.72, '#1e2028'); bar(LOW.water, 0.72, 1, '#a22c28'); }
            if (!S.nativeRight && U.low.u_val[1] >= 0) bar(LOW.water, Math.max(0, U.low.u_val[1] - 0.03), Math.min(1, U.low.u_val[1] + 0.03), '#ffffff');
        }
    }
    const list = Object.assign({}, tx, mu ? mu.texts(mu.song) : null, page === 'car' && U.word ? { carWord: Object.assign({ px: 960, y: 222 }, Road.carWord(U.word.text, 1, 1, U.word.alert).carWord) } : null);
    if (list.limit && list.limit.text) { const c = P(Road.BAR.sign.cx, Road.BAR.sign.cy), r = Road.BAR.sign.r * k; cv.circle(c[0], c[1], r, '#c40406'); cv.circle(c[0], c[1], r * 0.77, '#f6f9f9'); }
    V.TEXTS.forEach((spec) => {
        const v = list[spec.name];
        if (!v || !v.text || ((mu || map) && /^(title|setup)/.test(spec.name))) return;
        T(v.text, typeof v.px === 'number' ? v.px : spec.x, typeof v.y === 'number' ? v.y : spec.baseline, spec.cap * spec.psize / spec.rect.size * 1.40 * (v.scale || 1), H.hex(v.color.slice(0, 3)), spec.align, /^(bar|limit|title|songT)/.test(spec.name) && !/Unit|Period|Street/.test(spec.name) ? 'bold' : 'label');
    });
    // the cruise control's box: its frame and its bars
    const c8 = U.cruise;
    if (c8 && c8.on) { const B = Road.BAR.box, off = Plus.PLACES[m.theme].cruise, c = H.hex(c8.live ? (c8.lim ? Road.CRUISE.orange : Road.CRUISE.green) : Road.CRUISE.grey), a = P(B.x + off[0] + 12, B.y + off[1] + 4); cv.strokeRoundRect(a[0], a[1], (B.w - 24) * k, (B.h - 8) * k, 10 * k, Math.max(1, 2 * k), c); T((c8.lim ? 'LIM ' : '') + c8.set, B.x + off[0] + B.w / 2, B.y + off[1] + 40, 32, c, 'center'); }
}
module.exports = { draw: drawPlus };
