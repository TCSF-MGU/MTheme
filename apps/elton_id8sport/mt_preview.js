'use strict';
/**
 * mt_preview.js - a live miniature of the M Track cluster for the centre screen, drawn with the MGU App Kit's
 * 2D canvas (the centre screen cannot run the cluster's shaders). Same geometry (mt_geom.js) and values as the
 * real theme, simplified: the rev brackets with ticks, numerals and the pointer, gear and speed, shift lights,
 * the dials and every text the cluster shows.
 * Node 8.
 *
 *   draw(cv, x, y, scale, m)   m: engine.previewModel() ({ view, t, sc, cold, rpm, shift, mode, get })
 */
const C = require('./mt_config');
const G = require('./mt_geom');
const CAR_W = require('./mt_art_car').w;
const V = require('./mt_view');
const S = require('./mt_sheets');
const Road = require('./mt_road');
const F = require('./mt_fonts');
const Th = require('./mt_thumbs');
const PlusView = require('./mt_preview_plus');
const Img = require('./mt_image');
const Art = require('./mt_preview_art');
const MU = require('./mt_music');
const Sport = require('./mt_sport');
const Map_ = require('./mt_map');
const Drive = require('./mt_drive');
const g22 = require('./mt_art_g22');
const f97Art=require('./mt_art_f97');
const { decode } = require('./mt_etc2');

const hex2 = (v) => { const n = Math.max(0, Math.min(255, Math.round(v * 255))); return (n < 16 ? '0' : '') + n.toString(16); };
const hex = (c, k, a) => '#' + hex2(c[0] * (k || 1)) + hex2(c[1] * (k || 1)) + hex2(c[2] * (k || 1)) + (a !== undefined ? hex2(a) : '');
const num = (v) => typeof v === 'number' && isFinite(v);

const INK = '#ffffff';
/** The small car of a door message about (x, y): its open doors (1 FL, 2 FR, 4 RL, 8 RR) as strokes `w` px wide. */
function doorCar(cv, P, k, at, mask, w) {
    const icon = P(at[0], at[1]);
    cv.roundRect(icon[0] - 12 * k, icon[1] - 26 * k, 24 * k, 52 * k, 5 * k, INK);
    [-13, 12].forEach((dy) => cv.fillRect(icon[0] - 8 * k, icon[1] + dy * k, 16 * k, 5 * k, '#24242a'));
    [1, 2, 4, 8].forEach((bit, i) => {
        if (!(mask & bit)) return;
        const s = i % 2 ? 1 : -1, y = icon[1] + (i < 2 ? -11 : 2) * k;
        cv.line(icon[0] + s * 12 * k, y, icon[0] + s * 23 * k, y + 8 * k, w * k, INK);
    });
}
/** The warning triangle about (x, y): 1 white, 2 amber, 3 red. */
function triangle(cv, P, k, at, level) {
    const t = P(at[0], at[1]), color = level === 3 ? '#ff3326' : level === 2 ? '#ffb819' : INK, top = [t[0], t[1] - 17 * k];
    cv.polyline([top, [t[0] - 18 * k, t[1] + 14 * k], [t[0] + 18 * k, t[1] + 14 * k], top], 3.5 * k, color);
    cv.text('!', t[0], t[1] + 8 * k, 21 * k, color, { align: 'center', font: 'bold', literal: true });
}
/** M Track's own message bar (u_msg style 1): its line, and the car while a door is open (the message is a text layer). */
function messageBar(cv, P, k, msg) {
    const b = C.PANELS.message, a = P(b.cx - b.half + b.r, b.y), e = P(b.cx + b.half - b.r, b.y), d = b.r * 0.7 * k;
    cv.polyline([[a[0] - b.r * k, a[1] + d], [a[0], a[1]], [e[0], e[1]], [e[0] + b.r * k, e[1] + d]], Math.max(1, 3 * k), INK);
    if (msg[1]) doorCar(cv, P, k, b.icon, msg[1], 3);
}
/** The cruise control in the tyre block's place, small: the distance's surface with its bars, and a simple car over it. */
function cruise(cv, P, k, U) {
    const A = C.PANELS.acc, B = A.bars, c = U.u_col, n = Math.max(1, c[3]), at = (y) => A.half + A.slope * y;
    const strip = (y0, y1, inset, col) => cv.quad([P(A.cx - at(y0) + inset, A.top + y0), P(A.cx + at(y0) - inset, A.top + y0), P(A.cx + at(y1) - inset, A.top + y1), P(A.cx - at(y1) + inset, A.top + y1)], col);
    strip(0, B.lead + B.tail - B.gap + n * (B.h + B.gap) + n * (n - 1) * B.grow / 2, 0, hex(c.slice(0, 3).map((v) => v * A.surface)));
    for (let i = 0, y = B.lead; i < c[3]; i++) { strip(y, y + B.h + i * B.grow, B.inset, hex(c)); y += B.h + i * B.grow + B.gap; }
    if (!U.u_car[0]) return;
    // (half widths about the middle, heights from the picture's top, for one 180 px wide)
    const z = CAR_W / 180, at2 = (x, y) => P(A.cx + x * z, A.car[1] + y * z);
    const Q = (y0, w0, y1, w1, col) => cv.quad([at2(-w0, y0), at2(w0, y0), at2(w1, y1), at2(-w1, y1)], col);
    const box = (x, y, w, h, col) => { const a = at2(x, y); cv.fillRect(a[0], a[1], w * z * k, h * z * k, col); };
    [-71, 53].forEach((x) => box(x, 110, 18, 30, '#17191d'));
    [-74, 60].forEach((x) => box(x, 28, 14, 10, '#d9dde2'));
    Q(9, 34, 66, 56, '#eef1f4'); Q(64, 56, 82, 66, '#c9ced5'); Q(82, 68, 128, 68, '#9aa2ac'); Q(94, 66, 108, 66, '#eef1f4'); Q(126, 62, 138, 54, '#14171b');
    Q(33, 30, 61, 40, '#2a3038');
    [-65, 35].forEach((x) => box(x, 84, 30, 11, '#e01c20'));
    box(-19, 95, 38, 9, '#c4cad1');
}
/** Where BMW's own door picture shows through (styles 2 and 3): an outline, as for its badge; the miniature cannot show it. */
function doorWindow(cv, P, k, bottom) {
    const t = C.CAR.doorWindow.top, y = t.y, a = P(t.x, y), c = P(t.x + t.w / 2, y + (bottom - y) / 2);
    cv.strokeRoundRect(a[0], a[1], t.w * k, (bottom - y) * k, 4, 1, '#ffffff30');
    cv.text('BMW\'s door picture', c[0], c[1], Math.max(9, 24 * k), '#8d929c', { align: 'center', literal: true });
}
/** BMW's own bar through its window (style 5): its outline along the lip. */
function bmwBar(cv, P, k) {
    const b = C.CAR.doorWindow.bar, w = C.CAR.doorWindow.bottom, pts = [P(w.x + 6, 716)];
    for (let x = w.x + 6; x <= w.x + w.w - 6; x += 10) {
        const s = Math.max(0, Math.abs(x - b.cx) - b.half), bend = Math.min(s, 35);
        pts.push(P(x, b.y + 0.0085 * bend * bend + 0.6 * (s - bend)));
    }
    pts.push(P(w.x + w.w - 6, 716), pts[0]);
    cv.polyline(pts, 1, '#ffffff30');
    const t = P(b.cx, 668);
    cv.text('BMW\'s own bar', t[0], t[1], Math.max(9, 24 * k), '#8d929c', { align: 'center', literal: true });
}
// The head-unit preview can show the notice but cannot sample the factory car underneath.
function doorNotice(cv, P, k, msg) {
    const n = C.PANELS.doorNotice, lip = P(n.cx - n.half, n.lip), ink = INK;
    cv.card(lip[0], lip[1], n.half * 2 * k, (720 - n.lip) * k, 18 * k,
        [[0, '#797981'], [0.46, '#3c3b42'], [1, '#030304']]);
    const edge = [];
    for (let x = -n.half; x <= n.half; x += 7) {
        const d = Math.max(0, Math.abs(x) - n.half + 49);
        edge.push(P(n.cx + x, n.lip + 0.0085 * d * d));
    }
    cv.polyline(edge, Math.max(1, 5 * k), ink);
    const label = P(n.cx, n.baseline);
    cv.text(n.text, label[0], label[1], 35 * k, ink, { font: 'bold', literal: true, align: 'center' });
    doorCar(cv, P, k, n.icon, msg[1], 5);
}

/* ---------------- on the themes' own pictures (mt_thumbs.js) ---------------- */
const WHITE = [0.99, 0.995, 1];
/** Whether this screen shows pixel images at all. */
let images = true;
/** The panel's part r as an image over the miniature at (x0, y0), scale k. */
const piece = (cv, id, key, r, x0, y0, k, make) => images && Th.slot(cv, id, key, x0 + r.x * k, y0 + r.y * k, r.w * k, r.h * k, make);
/** The whole panel's picture, in two halves (no larger image than a screen's renderer takes). */
function backdrop(cv, id, name, x0, y0, k, more) {
    let ok = true;
    [0, 960].forEach((x) => { const r = { x, y: 0, w: 960, h: 720 }; ok = piece(cv, id + x, name + (more ? ' ' + more.key : ''), r, x0, y0, k, function* (W, H) { const px = yield* Th.part(name, r, W, H); return more ? yield* more.draw(px, W, H, r) : px; }) && ok; });
    return ok;
}
const wideAt = () => wideAt.at || (wideAt.at = { w: Road.CELL.atlasW, h: Road.CELL.atlasH, px: Road.atlas() });
/** Figures of ID8's wide face for mt_thumbs.js glyphs(), from Road.layout. */
const wide = (list) => list.map((q) => { const c = Road.CELL, z = q[2] / c.cap; return { sx: q[3] % c.cols * c.w, sy: Math.floor(q[3] / c.cols) * c.h, sw: c.w, sh: c.h, dx: q[0] - c.pad * z, dy: q[1] - c.pad * z, dw: c.w * z, dh: c.h * z }; });
/** ... and from what a shader is sent: the figures' left edges and their places in one number. */
const packed = (v, top, cap) => { const n = v[3], out = []; [n % 32, Math.floor(n / 32) % 32, Math.floor(n / 1024)].forEach((g, i) => { if (g < 31) out.push([v[i], top, cap, g]); }); return wide(out); };
const draw8 = (px, W, H, r, list, color) => Th.glyphs(px, W, H, r, wideAt(), list, Road.CELL.pad, color);
const TH = Road.TACH, numeralAt = (i) => Road.layout(String(i), TH.u - Road.SLOPE * (TH.y0 - TH.step * i) + (i === 1 ? 203 : 211), TH.y0 - TH.step * i - 14, 28, 'center', 0);

/** One of the sport displays' bands (mt_light_shaders.js sport), its value `s` 0..1. */
function band(q, x0, s) {
    const B = Sport.BANDS, foot = B.foot - 5, z = B.k, X = (t, y) => x0 + (foot - y) * Q8 + t * B.kx, len = (foot - B.top) / z - 33, py = foot - (11 + len * s) * z;
    const lean = (a, b, ya, yb, c) => { if (yb > ya) q([[X(a, ya), ya], [X(b, ya), ya], [X(b, yb), yb], [X(a, yb), yb]], c); };
    lean(0, 172, B.top, foot, '#000000'); lean(2, 13, B.top, foot, '#4c1c08'); lean(28, 114, B.top, py - 7, '#1f0e0e'); lean(18, 23, B.top, py - 7, '#52130f');
    lean(157, 167, B.top, py - 3, '#a02a24'); lean(21, 169, py + 3, foot, '#c8342d'); lean(149, 157, py + 3, foot, '#8a241f'); lean(17, 168, py - 3.6, py + 3.6, '#b0b5b6'); lean(0, 168, foot + 1, foot + 6, '#8c231e');
}
/** One of the car's standing pictures (mt_art_g22.js) as pixels, a few rows at a time; kept. */
const stills = {};
function* still(i) {
    if (stills[i]) return stills[i];
    const out = Buffer.alloc(g22.w * g22.h * 4), S = g22.sheets.still, blocks = g22.blocks('still'), x = (i % 2) * g22.w, y = Math.floor(i / 2) * g22.h;
    for (let j = 0; j < g22.h; j += 16) { decode(blocks, S[0], S[1], { x, y: y + j, w: g22.w, h: 16 }).copy(out, j * g22.w * 4); yield; }
    // (a wheel lies in the first one's corner)
    if (i === 0) for (let j = 0; j < g22.tile[1] + g22.tile[2] + 3; j++) out.fill(0, (j * g22.w + g22.tile[0] - 3) * 4, (j + 1) * g22.w * 4);
    return (stills[i] = out);
}
/** Exact static F97 pose in the OAP preview, using the same ETC2 atlas as the instrument shader. */
let lastF97=null;
const f97Cache={};
function* f97Pixels(kind){
    if(f97Cache[kind])return f97Cache[kind];
    const [w,h]=f97Art.dimensions[kind],out=Buffer.alloc(w*h*4),blocks=f97Art.blocks(kind);
    for(let y=0;y<h;y+=16){const rows=Math.min(16,h-y);decode(blocks,w,h,{x:0,y,w,h:rows}).copy(out,y*w*4);yield;}
    return (f97Cache[kind]=out);
}
function* f97Still(mask) {
    mask=Math.max(0,Math.min(15,mask|0));
    if(lastF97&&lastF97.mask===mask)return lastF97.px;
    const w=f97Art.w,h=f97Art.h,out=Buffer.alloc(w*h*4),base=yield* f97Pixels('states');
    function* over(src,sw,sx,sy,x,y,W,H,flip){
        for(let iy=0;iy<H;iy++){
            if(y+iy<0||y+iy>=h)continue;
            for(let ix=0;ix<W;ix++){
                if(x+ix<0||x+ix>=w)continue;
                const a=((sy+iy)*sw+sx+(flip?W-1-ix:ix))*4,o=((y+iy)*w+x+ix)*4,inv=1-src[a+3]/255;
                for(let c=0;c<4;c++)out[o+c]=Math.min(255,Math.round(src[a+c]+out[o+c]*inv));
            }
            if(iy%16===15)yield;
        }
    }
    const side=mask&5?1:0;
    function* door(i){
        const key='d'+i,frame=mask&(1<<i)?15:0,rect=f97Art.positions[key][side],d=yield* f97Pixels(key);
        const sw=f97Art.dimensions[key][0],cw=sw/4,ch=f97Art.dimensions[key][1]/8,j=side*16+frame;
        yield* over(d,sw,(j%4)*cw,Math.floor(j/4)*ch,rect[0],rect[1],rect[2],rect[3],false);
    }
    yield* over(base,1024,side*512,mask?300:0,0,0,w,h,false);
    if(mask){const order=side?[3,1,2,0]:[2,0,3,1];for(let i=0;i<4;i++)yield* door(order[i]);}
    lastF97={mask,px:out};return out;
}
function* f97Preview(px,W,H,r,mask,off){
    const src=yield* f97Still(mask),w=f97Art.w,h=f97Art.h,k=1.1328125,ax=169+(off?off[0]:0),ay=235+(off?off[1]:0);
    for(let y=0;y<H;y++){
        const sy=Math.floor((r.y+(y+.5)*r.h/H-ay)/k);if(sy<0||sy>=h)continue;
        for(let x=0;x<W;x++){
            const sx=Math.floor((r.x+(x+.5)*r.w/W-ax)/k);if(sx<0||sx>=w)continue;
            const o=(y*W+x)*4,i=(sy*w+sx)*4,a=src[i+3]/255;
            for(let c=0;c<3;c++)px[o+c]=Math.min(255,px[o+c]*(1-a)+src[i+c]);
        } if(y%8===7)yield;
    } return px;
}
/** What is in the left wing, page by page. */
function wing8(cv, m, page, x0, y0, k, P, q, T) {
    const U = m.view.uniforms, R = U.road, tx = m.view.texts;
    const W8 = Map_.WING, whole = { x: 0, y: 0, w: W8.w, h: W8.h }, inWing = (X, Y) => W8.edge - W8.slope * Y - X;
    if (page === 'indiv') {
        const r = { x: 296, y: 236, w: 396, h: 270 }, src = R.u_src;
        piece(cv, 'wing8', 'tyres ' + src.slice(8, 40).join(' '), r, x0, y0, k, function* (W, H) {
            const px = yield* Th.part('id8', r, W, H), c = [0.91, 0.92, 0.94];
            for (let i = 0; i < 4; i++) { const y = i > 1 ? 198 : 0; draw8(px, W, H, r, packed(src.slice(8 + i * 8, 12 + i * 8), 244 + y, 20), c); draw8(px, W, H, r, packed(src.slice(12 + i * 8, 16 + i * 8), 283 + y, 16), c); yield; }
            return px;
        });
        R.u_wheels.forEach((w, i) => { const a = P(i % 2 ? 620 : 302, i > 1 ? 469 : 271); cv.fillRect(a[0], a[1], 60 * k, Math.max(1, 6 * k), w > 0.5 ? '#5e8e30' : w < -0.5 ? '#ec781e' : '#525a66'); });
        return;
    }
    if (page === 'map') {
        piece(cv, 'wing8', 'map', whole, x0, y0, k, function* (W, H) {
            const px = yield* Th.part('id8trip', whole, W, H), im = yield* Img.job(Art.file('wingmap'), 9999), map = yield* Th.scaled(im, 0, 0, im.w, im.h, W, H);
            for (let y = 0; y < H; y++) { const n = Math.max(0, Math.min(W, Math.round((inWing(0, (y + 0.5) * W8.h / H) + 2) * W / W8.w))); map.copy(px, y * W * 4, y * W * 4, (y * W + n) * 4); }
            return px;
        });
        return;
    }
    const mu = page === 'music' && U.music && U.music.art ? U.music : null;
    if (mu) {
        const L = MU.LOOK, X = MU.TEX, art = mu.art.px;
        piece(cv, 'wing8', 'song ' + mu.art.key, whole, x0, y0, k, function* (W, H) {
            const px = yield* Th.part('id8trip', whole, W, H), at = (u, v) => { const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, i = (iv * X.w + iu) * 4; return [0, 1, 2].map((c) => (art[i + c] * (1 - fu) + art[i + 4 + c] * fu) * (1 - fv) + (art[i + X.w * 4 + c] * (1 - fu) + art[i + X.w * 4 + 4 + c] * fu) * fv); };
            for (let y = 0; y < H; y++) {
                const Y = (y + 0.5) * W8.h / H;
                for (let x = 0; x < W; x++) {
                    const XX = (x + 0.5) * W8.w / W, d = inWing(XX, Y);
                    if (d < -2) break;
                    const o = (y * W + x) * 4, a = (XX - L.x) / L.size, b = (Y - L.y) / L.size;
                    let c, z = 1;
                    if (a >= 0 && a < 1 && b >= 0 && b < 1) c = at(a * (X.cover - 2), b * (X.cover - 2));
                    else {
                        c = at(XX / W8.w * (X.soft.w - 1.01), X.soft.y + Y / W8.h * (X.soft.h - 1.01));
                        z = Math.pow(Math.max(0, Math.min(1, (d + 40) / 330)), 0.6) * Math.max(0, Math.min(1, (W8.h - Y) / 60)) * Math.min(1, (Y + 30) / 90) * (0.66 - 0.26 * Math.max(0, Math.min(1, (Y - 330) / 150)));
                    }
                    for (let n = 0; n < 3; n++) px[o + n] = Math.min(255, c[n] * z);
                }
                if (y % 8 === 7) yield;
            }
            return px;
        });
        const s = mu.song, w = mu.texts(s), f = s.of ? Math.min(1, (s.at || 0) / s.of) : 0, a = P(L.x, L.bar - 2);
        T(w.songTitle.text, L.cx, L.title, 34 * w.songTitle.scale, '#f7faff', 'center', 'label'); T(w.songArtist.text, L.cx, L.artist, 26 * w.songArtist.scale, '#bdc4d1', 'center', 'label');
        if (s.of) { cv.fillRect(a[0], a[1], L.size * k, Math.max(1, 4 * k), '#ffffff44'); cv.fillRect(a[0], a[1], L.size * f * k, Math.max(1, 4 * k), '#f4f6fa'); T(w.songAt.text, L.x, L.times, 20, '#a8b0bd', 'left', 'label'); T(w.songOf.text, L.x + L.size, L.times, 20, '#a8b0bd', 'right', 'label'); }
        return;
    }
    if (page === 'car') {
        // (as it stands, with the doors that are open: the driver's is the passenger's side seen from the other)
        const r = Drive.BOX, at = Drive.PLACE, mask = U.word.mask || 0, back = mask === 1, full=U.word.fullMask||0, useF97=m.view.show.vehicleModel==='f97lci';
        piece(cv, 'wing8', (useF97?'f97'+full:'car'+mask), r, x0, y0, k, function* (W, H) {
            const px=yield* Th.part('id8trip',r,W,H);if(useF97)return yield* f97Preview(px,W,H,r,full);
            const src = yield* still(mask === 3 ? 3 : mask ? 1 : 0), n = Math.round(g22.w * W / r.w), h = Math.round(g22.h * H / r.h), ox = Math.round((at.x - r.x) * W / r.w), oy = Math.round((at.y - r.y) * H / r.h), S2 = g22.w / n;
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < n; x++) {
                    // the mean of the picture's px it covers (their colours are times their alpha already)
                    let q0 = 0, q1 = 0, q2 = 0, al = 0, c = 0;
                    for (let j = Math.floor(y * S2); j < Math.max(Math.floor(y * S2) + 1, Math.floor((y + 1) * S2)); j++) for (let i = Math.floor(x * S2); i < Math.max(Math.floor(x * S2) + 1, Math.floor((x + 1) * S2)); i++) { const p = (Math.min(g22.h - 1, j) * g22.w + Math.min(g22.w - 1, i)) * 4; q0 += src[p]; q1 += src[p + 1]; q2 += src[p + 2]; al += src[p + 3]; c++; }
                    const X = ox + (back ? n - 1 - x : x), Y = oy + y;
                    if (!al || X < 0 || Y < 0 || X >= W || Y >= H) continue;
                    const o = (Y * W + X) * 4, f = 1 - al / c / 255;
                    px[o] = Math.min(255, px[o] * f + q0 / c); px[o + 1] = Math.min(255, px[o + 1] * f + q1 / c); px[o + 2] = Math.min(255, px[o + 2] * f + q2 / c);
                }
                if (y % 8 === 7) yield;
            }
            return px;
        });
    }
    T(tx.title1.text, tx.title1.px, tx.title1.y, 36, '#8cccff', 'left', 'bold');
    if (page === 'sport' && U.sport) {
        const S = U.sport, B = Sport.BANDS, foot = B.foot - 5, len = (foot - B.top) / B.k - 33;
        [0, 1].forEach((i) => {
            band(q, B.x[i], S.u_frac[i]);
            const step = S.u_scale[i * 2], n = S.u_scale[i * 2 + 1], near = Math.round(S.u_frac[i] * n);
            for (let j = 0; j <= n; j++) { const y = foot - (11 + len * j / n) * B.k; T(String(step * j), B.x[i] + (foot - y) * Q8 + B.w + 10, y + 7, 21, j === near ? '#ecEEEE' : '#7c6063', 'left', 'gear'); }
            T(tx['setup' + i].text, tx['setup' + i].px, tx['setup' + i].y, 30, '#8f97a4', 'left', 'label');
        });
        return;
    }
    if (page === 'car') { const n = Road.carWord(U.word.text, 1, 1, U.word.alert).carWord; T(n.text, Drive.PLACE.x + g22.w / 2, 556, 25, hex(n.color.slice(0, 3)), 'center', 'bold'); return; }
    if (page !== 'music') { const d = P(342 + R.u_left[3] * 18, 186); cv.circle(d[0], d[1], Math.max(1.5, 3.6 * k), '#f2f7ff'); }
    ['odoValue', 'r1Value', 'r2Value', 'title2'].forEach((n, i) => { T(tx['setup' + i].text, 318, 292 + 66 * i, 30, '#8f97a4', 'left', 'label'); T(tx[n].text, 556, 292 + 66 * i, 31, '#ffffff', 'left', 'bold'); });
}

/** The speed-limit sign, where it stands: in ID8's own bottom row, or over BMW's. */
function sign8(cv, P, T, k, m) {
    const S = m.view.show.bar === true ? Road.BAR.sign : Road.SIGN_POS, c = P(S.cx, S.cy), z = S.r / Road.SIGN_POS.r, text = m.view.texts.limit.text;
    if (!(m.view.uniforms.road.u_sign[0] > 0.5) || !text) return;
    cv.circle(c[0], c[1], S.r * k, '#c40406'); cv.circle(c[0], c[1], S.r * 0.77 * k, '#f6f9f9');
    T(text, S.cx, S.cy + 12 * z, 34 * z, '#101010', 'center', 'bold');
}
/** The ID8 theme, small: its picture (mt_pictures.js) with what moves over it, as on the cluster. */
const Q8 = 0.577;
function drawId8(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], q = (pts, c) => cv.quad(pts.map((p) => P(p[0], p[1])), c);
    // a leaning shape: its u (x + slope * y) from a to b, between two rows
    const lean = (a, b, ya, yb, c) => q([[a - Q8 * ya, ya], [b - Q8 * ya, ya], [b - Q8 * yb, yb], [a - Q8 * yb, yb]], c);
    const T = (s, x, y, size, c, align, font) => { if (!s) return; const p = P(x, y); cv.text(s, p[0], p[1], Math.max(7, size * k), c, { align: align || 'left', font: font || 'num', literal: true }); };
    cv.roundRect(x0 - 6, y0 - 6, 1920 * k + 12, 720 * k + 12, 14, '#0a0b0e');
    cv.fillRect(x0, y0, 1920 * k, 720 * k, '#000000');
    if (!m || !m.view) return;
    const R = m.view.uniforms.road, tx = m.view.texts, page = m.view.show.map ? 'map' : m.view.show.music ? 'music' : m.view.show.car ? 'car' : m.view.show.sport ? 'sport' : R.u_left[0] < 0.5 ? 'indiv' : 'trip', name = page === 'indiv' ? 'id8' : 'id8trip';
    // (the rev band's numerals dim: the one at the pointer comes over them)
    backdrop(cv, 'back8', name, x0, y0, k, { key: 'numerals '+m.view.show.badgeStyle+' '+m.view.show.mark, draw: function* (px, W, H, r) { if (!r.x) require('./mt_badge').paint(px,W,H,r,m.view.show.badgeStyle,m.view.show.mark!==false); if (r.x) for (let i = 0; i <= 8; i++) draw8(px, W, H, r, wide(numeralAt(i)), [0.36, 0.265, 0.265]); yield; return px; } });
    // (all images before the first slanted shape: after one the kit's recording for the renderer has them no more)
    // gear and speed
    // (the map's and the song's picture reaches beyond the wing's edge, which is at x 833 here: it lies under the figures, and theirs starts right of it)
    const under = page === 'map' || page === 'music', left = under ? 836 : 780;
    if (under) wing8(cv, m, page, x0, y0, k, P, q, T);
    const r = { x: left, y: 284, w: 1180 - left, h: 212 }, src = R.u_src;
    piece(cv, 'fig8', left + name + src.slice(0, 8).join(' '), r, x0, y0, k, function* (W, H) { const px = yield* Th.part(name, r, W, H); draw8(px, W, H, r, packed(src.slice(0, 4), 289, 107), WHITE); yield; return draw8(px, W, H, r, packed(src.slice(4, 8), 441, 50), WHITE); });
    const s = R.u_rpm[0], py = 611 - 465.6 * s;
    const near = Math.max(0, Math.min(8, Math.round(s * 8))), g = numeralAt(near)[0], nr = { x: Math.floor(g[0]) - 6, y: g[1] - 6, w: 50, h: 40 };
    piece(cv, 'near8', name + near, nr, x0, y0, k, function* (W, H) { const px = yield* Th.part(name, nr, W, H); return draw8(px, W, H, nr, wide(numeralAt(near)), WHITE); });
    if (!under) wing8(cv, m, page, x0, y0, k, P, q, T);
    T('km/h', 1104, 487, 27, '#394049', 'left', 'label');
    // the rev band
    if (py < 616) { lean(1541, 1669, py + 6, 622, '#b8302a'); lean(1541, 1669, py + 6, Math.min(622, py + 6 + (616 - py) * 0.45), '#d6382f'); lean(1669, 1689, py + 6, 622, '#8a241f'); lean(1677, 1686, py + 6, 622, '#a62b26'); }
    if (py > 122) lean(1676, 1688, 118, py - 4, '#a02a24');
    lean(1537, 1688, py - 6, py + 6, '#b0b5b6');
    // the oil's and the fuel's fill
    [[1541, 612, 603, 163, R.u_aux[0]], [1678, 608, 599, 164, R.u_aux[1]]].forEach((b) => {
        const X = (y) => b[0] + (612 - y) * 0.567, top = b[2] - b[3] * b[4];
        if (b[4] >= 0 && top < b[1]) q([[X(top) - 7, top], [X(top) + 7, top], [X(b[1]) + 7, b[1]], [X(b[1]) - 7, b[1]]], '#dfe2e5');
    });
    // the cruise control's box
    const C8 = m.view.uniforms.cruise, BX = Road.BAR.box;
    if (C8 && C8.on) {
        const c = hex(C8.live ? (C8.lim ? Road.CRUISE.orange : Road.CRUISE.green) : Road.CRUISE.grey), z = BX.scale, mx = BX.x + BX.w / 2, my = BX.y + BX.h / 2, at = (x, y) => [mx + (x - mx) * z, my + (y - my) * z];
        const a = P.apply(null, at(BX.x, BX.y)), w = Math.max(1, 2 * k), X = BX.x + 44, Y = BX.y + 29, bw = BX.w * z * k, bh = BX.h * z * k;
        cv.roundRect(a[0], a[1], bw, bh, BX.r * z * k, c); cv.roundRect(a[0] + w, a[1] + w, bw - 2 * w, bh - 2 * w, BX.r * z * k - w, '#070a0e');
        if (C8.lim) { const p = at(X, Y + 8); T('LIM', p[0], p[1], 22 * z, c, 'center', 'label'); }
        else for (let n = 0; n < 4; n++) { const y = Y - 18 + n * 9.5, h = 10 + n * 3.6; q([[X - h, y], [X + h, y], [X + h + 2.3, y + 6.8], [X - h - 2.3, y + 6.8]].map((p) => at(p[0], p[1])), C8.bars && n < 4 - C8.bars ? c + '4d' : c); }
        T(C8.set, 1008, 554, 33, c, 'left', 'label');
    }
    // the bottom row: ID8's own, or BMW's with the texts over it; and the sign
    const own = m.view.show.bar === true, B8 = Road.BAR;
    if (own) {
        if (m.view.uniforms.bar.u_fields[0]) (m.view.show.nativeRight ? [1] : [0, 1, 2]).forEach((i) => {
            const a = B8.fields[i], b = B8.fields[i + 1] - (i < 2 ? B8.gap : 0), y = B8.top + 1, h = B8.h, at = (u, Y) => [u - B8.slope * (Y - B8.top), Y];
            q([at(a, y), at(b, y), at(b, y + h), at(a, y + h)], '#3a58ba'); q([at(a, y + h / 2), at(b, y + h / 2), at(b, y + h), at(a, y + h)], '#3049a4');
        });
        V.TEXTS.forEach((spec) => {
            const v = tx[spec.name];
            if (v && v.text && /^bar/.test(spec.name)) T(v.text, typeof v.px === 'number' ? v.px : spec.x, spec.baseline, spec.cap * 1.42 * (v.scale || 1), hex(v.color.slice(0, 3)), spec.align, /Unit|Period|Street/.test(spec.name) ? 'label' : 'bold');
        });
        const g = P(B8.pump.x - 8, B8.pump.y - 12); cv.roundRect(g[0], g[1], 17 * k, 25 * k, 3 * k, '#e6ebf2');
    }
    sign8(cv, P, T, k, m);
    if (!own && m.view.show.strip !== false) V.TEXTS.forEach((spec) => {
        const v = tx[spec.name];
        if (!v || !v.text || V.STRIP_TEXTS.indexOf(spec.name) < 0) return;
        T(v.text, typeof v.x === 'number' ? v.x : spec.x, spec.baseline, spec.cap * 1.45, hex(v.color.slice(0, 3)), spec.align, 'label');
    });
}

/** ID7 as it is by default has its picture too (mt_preview_art.js 'id7blank'); with another scale, block or palette it is drawn. */
const pictured = (m) => images && m && m.view && m.sc && m.sc.max === 6000 && m.sc.redline === 5000 && (m.get('palette') || 'track') === 'track' && (m.get('scaleLabels') || 'both') === 'both' && m.view.uniforms.bg.u_pod[2] > 0.5 && !m.view.show.acc && !(m.view.uniforms.bg.u_setup[0] >= 0);
/** The gear and the speed of ID7 in their own face. */
function figures7(cv, x0, y0, k, m) {
    const U = m.view.uniforms.centre, z = G.zoomOf('centre'), A = F.num, r = { x: 800, y: 260, w: 330, h: 300 }, list = [];
    for (let i = 0; i < 6; i++) {
        const d = U.u_dst.slice(i * 4, i * 4 + 4), s = U.u_src.slice(i * 4, i * 4 + 4);
        if (!(d[2] > 0)) continue;
        const a = G.toPanel(z, d[0], d[1]), b = G.toPanel(z, d[0] + d[2], d[1] + d[3]);
        list.push([{ sx: Math.round(s[0] * A.w), sy: Math.round(s[1] * A.h), sw: Math.round(s[2] * A.w), sh: Math.round(s[3] * A.h), dx: a[0], dy: a[1], dw: b[0] - a[0], dh: b[1] - a[1] }, i === 2 ? U.u_stageCol : i < 2 ? U.u_gearCol : U.u_speedCol, s[1] * A.h > 130 && s[0] * A.w > 1280 ? F.track.sdf : A.sdf]);
    }
    return piece(cv, 'fig7', JSON.stringify([U.u_dst, U.u_src, U.u_gearCol]), r, x0, y0, k, function* (W, H) { const px = yield* Th.part('id7blank', r, W, H); for (let i = 0; i < list.length; i++) { Th.glyphs(px, W, H, r, { w: A.w, h: A.h, px: A.pixels() }, [list[i][0]], list[i][2], list[i][1]); yield; } return px; });
}

/** The same without its picture, on a screen that shows no pixel images: its panel, the car with the tyres, gear and speed, the rev band, the two gauges (mt_road.js). */
function plainId8(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k], q = (pts, c) => cv.quad(pts.map((p) => P(p[0], p[1])), c);
    // a leaning shape: its u (x + slope * y) from a to b, between two rows
    const lean = (a, b, ya, yb, c) => q([[a - Q8 * ya, ya], [b - Q8 * ya, ya], [b - Q8 * yb, yb], [a - Q8 * yb, yb]], c);
    const T = (s, x, y, size, c, align, font) => { const p = P(x, y); cv.text(s, p[0], p[1], Math.max(7, size * k), c, { align: align || 'left', font: font || 'num', literal: true }); };
    cv.roundRect(x0 - 6, y0 - 6, 1920 * k + 12, 720 * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, 1920 * k, 720 * k, 10, '#000000');
    if (!m || !m.view) return;
    const R = m.view.uniforms.road, tx = m.view.texts, t = m.t || {}, tyres = R.u_left[0] < 0.5;
    // the panel's three blocks
    q([[183, 409], [328, 157], [905, 157], [760, 409]], '#101c2c'); q([[183, 409], [760, 409], [655, 590], [288, 590]], '#101c2c');
    q([[914, 157], [1199, 157], [1237, 223], [876, 223]], '#111e2f'); q([[876, 223], [1237, 223], [1213, 265], [851, 265]], '#111e2f');
    q([[772, 400], [1135, 400], [1026, 590], [663, 590]], '#101c2c');
    q([[1241, 231], [1308, 345], [1166, 590], [1034, 590]], '#1a2532');
    if (tyres) {
        lean(591, 692, 180, 470, '#1d3254'); lean(779, 872, 180, 490, '#3b1219');
        const c = P(446, 255);
        cv.roundRect(c[0], c[1], 92 * k, 222 * k, 10 * k, '#3c6bb2');
        q([[450, 264], [534, 264], [534, 324], [450, 324]], '#4f92f4');
        q([[457, 328], [527, 328], [516, 354], [468, 354]], '#14263b');
        q([[465, 357], [519, 357], [520, 413], [464, 413]], '#4078cc');
        q([[467, 417], [517, 417], [516, 448], [468, 448]], '#101d2c');
        const tp = t.tyreP || {}, tt = t.tyreT || {}, w = R.u_wheels;
        [['FL', 302, 274], ['FR', 560, 274], ['RL', 302, 472], ['RR', 560, 472]].forEach((c4, i) => {
            const far = i % 2, a = P(c4[1], c4[2] - 3), col = w[i] > 0.5 ? '#5e8e30' : w[i] < -0.5 ? '#ec781e' : '#525a66';
            cv.fillRect(a[0], a[1], 122 * k, Math.max(1, 6 * k), '#545c68');
            cv.fillRect(a[0] + (far ? 61 * k : 0), a[1], 61 * k, Math.max(1, 6 * k), col);
            T(num(tp[c4[0]]) ? tp[c4[0]].toFixed(1) : '--', c4[1] + (far ? 92 : 45), c4[2] - 9, 34, '#e8eaf0', 'center');
            T(num(tt[c4[0]]) ? String(Math.round(tt[c4[0]])) : '--', c4[1] + (far ? 88 : 55), c4[2] + 27, 28, '#c8ccd4', 'center');
        });
    } else {
        T(tx.title1.text, 334, 226, 36, '#8cccff', 'left', 'bold');
        ['odoValue', 'r1Value', 'r2Value', 'title2'].forEach((n, i) => {
            T(tx['setup' + i].text, 318, 292 + 66 * i, 32, '#8f97a4', 'left', 'label');
            T(tx[n].text, 556, 292 + 66 * i, 34, '#ffffff', 'left', 'bold');
        });
    }
    // gear and speed
    T(Road.gearText(t), 992, 392, 152, '#ffffff', 'center', 'gear');
    T(num(t.speed) ? String(Math.round(Number(m.speedText) || 0)) : '--', 990, 490, 72, '#ffffff', 'center');
    T('km/h', 1104, 487, 28, '#4a525e', 'left', 'label');
    // the rev band
    const s = R.u_rpm[0], py = 611 - 465.6 * s;
    lean(1524, 1534, 118, 622, '#5c1f08');
    if (py > 122) { lean(1548, 1634, 118, py - 8, '#1f0e0e'); lean(1676, 1688, 118, py, '#a02a24'); }
    if (py < 616) lean(1541, 1688, py + 5, 622, '#c8342d');
    lean(1538, 1688, py - 6, py + 6, '#b0b5b6');
    cv.fillRect(P(1163, 624)[0], P(1163, 624)[1], 163 * k, Math.max(1, 9 * k), '#8c231e');
    for (let i = 0; i <= 8; i++) {
        const y = 611 - 58.2 * i, near = Math.abs(i - s * 8) < 0.5;
        T(String(i), 1520 - Q8 * y + 211, y + 14, 42, near ? '#ffffff' : '#7a5858', 'center');
    }
    // oil and fuel
    [[1541, 612, 430, 603, 163, R.u_aux[0], '#16529c', ['50', '100', '150'], [603, 521, 440]], [1678, 608, 424, 599, 164, R.u_aux[1], '#8c1010', ['0', '1/2', '1'], [597, 516, 435]]].forEach((g) => {
        const X = (y) => g[0] + (612 - y) * 0.567, bar = (dx, w, ya, yb, c) => q([[X(ya) + dx - w, ya], [X(ya) + dx + w, ya], [X(yb) + dx + w, yb], [X(yb) + dx - w, yb]], c);
        bar(0, 5, g[2], g[1], '#393d41'); bar(14, 4, g[2], g[1], '#303337'); bar(14, 4, g[1] - 22, g[1], g[6]);
        if (g[5] >= 0) bar(0, 7, g[3] - g[4] * g[5], g[1], '#e4e7ea');
        g[7].forEach((l, i) => T(l, X(g[8][i]) - 22, g[8][i] + 10, 28, '#8b9396', 'right'));
    });
    if (m.view.show.mark !== false) require('./mt_badge').draw(q, m.view.show.badgeStyle);
    // the sign, and the bottom row
    sign8(cv, P, T, k, m);
    if (m.view.show.bar === true) V.TEXTS.forEach((spec) => {
        const v = tx[spec.name];
        if (v && v.text && /^bar/.test(spec.name)) T(v.text, typeof v.px === 'number' ? v.px : spec.x, spec.baseline, spec.cap * 1.42 * (v.scale || 1), hex(v.color.slice(0, 3)), spec.align, 'label');
    });
    else if (m.view.show.strip !== false) V.TEXTS.forEach((spec) => {
        const v = tx[spec.name];
        if (!v || !v.text || V.STRIP_TEXTS.indexOf(spec.name) < 0) return;
        T(v.text, typeof v.x === 'number' ? v.x : spec.x, spec.baseline, spec.cap * 1.45, hex(v.color.slice(0, 3)), spec.align, 'label');
    });
}

/** The miniature of the theme the model is of. */
function draw(cv, x0, y0, k, m) {
    if (m && m.view && (m.theme === 'mplus' || m.theme === 'm85')) return PlusView.draw(cv, x0, y0, k, m, { backdrop, piece, draw8, packed, still, f97Preview, hex });
    return m && m.theme === 'mroad' ? (images ? drawId8 : plainId8)(cv, x0, y0, k, m) : drawId7(cv, x0, y0, k, m);
}

function drawId7(cv, x0, y0, k, m) {
    const P = (x, y) => [x0 + x * k, y0 + y * k];
    // the cluster's size groups (C.ZOOM): a design point of a group onto the miniature
    const Pz = (group) => { const z = G.zoomOf(group); return (x, y) => { const q = G.toPanel(z, x, y); return P(q[0], q[1]); }; };
    const PC = Pz('centre'), ZK = (G.zoomOf('centre') || { k: 1 }).k;
    const W = C.PANEL.w, H = C.PANEL.h;
    cv.roundRect(x0 - 6, y0 - 6, W * k + 12, H * k + 12, 14, '#0a0b0e');
    cv.roundRect(x0, y0, W * k, H * k, 10, '#030304');
    if (!m || !m.sc) return;
    const pal = V.palette(m.get);
    const sc = m.sc, view = m.view, B = C.BRACKET;
    const rpmF = num(m.rpm) ? Math.max(0, Math.min(1, m.rpm / sc.max)) : -1;
    const warnF = sc.warn / sc.max, redF = sc.redline / sc.max;
    const fill = m.get('revFill') || 'trail', own = pictured(m) && backdrop(cv, 'back7', 'id7blank', x0, y0, k, {key:'OEM '+m.view.show.badgeStyle,draw:function*(px,W,H,r){require('./mt_badge').paintTop(px,W,H,r,m.view.show.badgeStyle,102,true);yield;return px;}}), faces = own && figures7(cv, x0, y0, k, m);
    const mu = view && view.uniforms.music && view.uniforms.music.art && view.uniforms.music.art.px ? view.uniforms.music : null;
    if (own && view.show.song7) noValues7(cv, x0, y0, k);
    if (mu) song7(cv, mu, x0, y0, k);
    if (!own) [-1, 1].forEach((side) => {
        for (let i = 0; i < 16; i++) {
            const edge = (j) => {
                const y = 172 + j * 25;
                const x = G.wingEdgeX(y) + 7;
                const PS = Pz(side < 0 ? 'left' : 'right'); return [PS(G.mirrorX(x, side), y), PS(G.mirrorX(524, side), y)];
            };
            const a = edge(i), b = edge(i + 1);
            cv.quad([a[0], a[1], b[1], b[0]], '#07182c');
        }
    });
    // where the car's own badge, AUTO H, (P) and lane symbol show through (M Track draws none of them)
    const bgU = (m.view && m.view.uniforms.bg) || {}, ln = C.CAR.laneWindow;
    [bgU.u_badgeWin, bgU.u_holdWin, bgU.u_parkWin, [ln.x, ln.y, ln.w, ln.h]].forEach((w) => {
        if (w && w[2] > 0 && !own) { const a = P(w[0], w[1]); cv.strokeRoundRect(a[0], a[1], w[2] * k, w[3] * k, 4, 1, '#ffffff30'); }
    });
    // the rev brackets: the band in slices, the zones, the fill, the contours, ticks, numerals, the pointer
    const N = 48;
    [-1, 1].forEach((side) => {
        const X = (x) => G.mirrorX(x, side);
        for (let i = 0; i < N; i++) {
            const ya = B.top + (B.bottom - B.top) * i / N, yb = B.top + (B.bottom - B.top) * (i + 1) / N;
            const s = G.bracketS((ya + yb) / 2);
            let col = [pal.unlit[0] * 1.3, pal.unlit[1] * 1.3, pal.unlit[2] * 1.3];
            if (own) {
                // (over the picture: the fill alone, see-through, short of the outline)
                if (rpmF < 0 || s > rpmF || fill === 'pointer') continue;
                const a = Math.exp(-(rpmF - s) * G.bracketLen / 130) * 0.62, e = 3;
                cv.quad([[X(G.bracketOuterX(ya) + e), ya], [X(G.bracketInnerX(ya) - e), ya], [X(G.bracketInnerX(yb) - e), yb], [X(G.bracketOuterX(yb) + e), yb]].map((p) => PC(p[0], p[1])), hex(pal.red, 0.9, a));
                continue;
            }
            if (rpmF >= 0 && s <= rpmF && fill !== 'pointer') {
                const k2 = fill === 'full' ? 0.36 : 0.46 * Math.exp(-(rpmF - s) * G.bracketLen / 72);
                col = [col[0] + (pal.lit[0] - col[0]) * k2, col[1] + (pal.lit[1] - col[1]) * k2, col[2] + (pal.lit[2] - col[2]) * k2];
            }
            const q = [[X(G.bracketOuterX(ya)), ya], [X(G.bracketInnerX(ya)), ya], [X(G.bracketInnerX(yb)), yb], [X(G.bracketOuterX(yb)), yb]].map((p) => PC(p[0], p[1]));
            cv.quad(q, hex(col));
            // the warning and red zones glow along the outer edge only
            if (s >= warnF) {
                const z = [[X(G.bracketOuterX(ya)), ya], [X(G.bracketOuterX(ya) + G.bracketWidth(ya) * 0.3), ya], [X(G.bracketOuterX(yb) + G.bracketWidth(yb) * 0.3), yb], [X(G.bracketOuterX(yb)), yb]].map((p) => PC(p[0], p[1]));
                cv.quad(z, hex(s >= redF ? pal.red : pal.warn, 0.8));
            }
        }
        const outer = [], inner = [];
        for (let y = B.top; y <= B.bottom && !own; y += 12) { outer.push(PC(X(G.bracketOuterX(y)), y)); inner.push(PC(X(G.bracketInnerX(y)), y)); }
        if (!own) {
            cv.polyline(outer, Math.max(1, 2.2 * k * ZK), hex(pal.silver));
            cv.polyline(inner, Math.max(1, 1 * k), hex(pal.silver, 0.5));
            cv.polyline(outer.map((pt) => [pt[0] - side * 9 * k, pt[1]]), Math.max(1, k), hex(pal.silver));
        }
        if (!own) G.scaleMarks(sc.max).forEach((mk) => {
            const y = G.bracketY(mk.s), xo = G.bracketOuterX(y), w = G.bracketWidth(y);
            if (mk.s > 0.004 && mk.s < 0.996) { const a = PC(X(xo + 2), y), b = PC(X(xo + w * (mk.major ? B.tick.major : B.tick.minor)), y); cv.line(a[0], a[1], b[0], b[1], Math.max(1, 2.4 * k), hex(pal.value)); }
            if (mk.label === null) return;
            const n = S.numeralPos(mk.s, side), pp = PC(n.x, n.baseline);
            cv.text(mk.label, pp[0], pp[1], B.numeral.cap * k * ZK * 1.42, hex(pal.value), { align: n.align, font: 'num', literal: true });
        });
        if (rpmF >= 0) {
            const half = B.pointer.h / 2;   // the view's clamp
            const y = Math.max(B.top + half, Math.min(B.bottom - half, G.bracketY(rpmF)));
            const a = PC(X(G.bracketOuterX(y) - 1), y), b = PC(X(G.bracketInnerX(y) + 1), y);
            cv.line(a[0], a[1], b[0], b[1], Math.max(2, B.pointer.h * k * ZK), hex(pal.red));
        }
    });
    // shift lights (dark until lit; none when switched off; white when mono, red at the shift point)
    const lit = m.shift ? m.shift.lit : 0, flash = m.shift && (m.shift.atPoint || m.shift.flash);
    const mono = m.get('shiftStyle') === 'mono';
    for (let i = 0; m.get('shiftLights') !== false && i < C.SHIFT.perSide; i++) {
        const on = flash ? m.shift.on : i < lit;
        if (!on) continue;
        const t = i / (C.SHIFT.perSide - 1);
        const col = flash ? pal.red : mono ? pal.lit : (t < 0.5 ? pal.warn : t < 0.8 ? [1, 0.4, 0.1] : pal.red);
        [-1, 1].forEach((side) => cv.quad(G.shiftSegment(i, side).map((p) => P(p[0], p[1])), hex(col)));
    }
    // Both side dials share the cluster's scale lines and needle positions.
    const dial = (side, v, zone) => {
        const gauge = C.GAUGE, kind = side > 0 ? 'oil' : 'fuel', P = Pz(side > 0 ? 'right' : 'left'), L = S.gaugeLine(kind);
        const at = (p) => P(G.mirrorX(p[0], side), p[1]);
        const stroke = (pts, w, colour, alpha) => cv.polyline(pts.map(at), Math.max(1, w * k), hex(colour, alpha));
        const low = side > 0 ? pal.cold : pal.red, first = gauge.line.upper[0], last = gauge.line.lower[gauge.line.lower.length - 1];
        const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (!own) gauge.ticks[kind].forEach((t, i) => stroke(t, gauge.ticks.w, i > 1 ? pal.red : pal.silver));
        if (v >= 0) {
            // the fill's light edge from the needle to empty, and the needle: the piece up to its fold, then the rest
            const edge = [];
            for (let s = v; s > 0; s -= 0.04) edge.push(G.gaugePoint(s, -1));
            const colour = zone[3] ? pal.warn : side > 0 && v >= zone[1] ? (v >= zone[2] ? pal.red : pal.warn) : pal.silver;
            if (edge.length > 1) stroke(edge.concat([G.gaugePoint(0, -1), gauge.edge[0], mid(gauge.edge[0], gauge.edge[1])]), gauge.rim, colour, 0.75);
            const n = G.gaugeNeedle(v), part = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
            const u = n.upper, l = n.lower, colour_ = (g) => hex([pal.red[0], pal.red[1] + g, pal.red[2] + 0.07]);
            cv.quad([u[1], part(u[1], u[2], 0.7), part(l[1], l[2], 0.7), l[1]].map(at), colour_(0.16));
            cv.quad([u[0], u[1], l[1], l[0]].map(at), colour_(0.23));
        }
        if (own) return;
        L.white.forEach((pts) => stroke(pts, gauge.line.w, pal.value));
        stroke(gauge.notch.pts, gauge.notch.w, pal.value);
        stroke(L.low, gauge.line.w, low);
        if (L.high) stroke(L.high, gauge.line.w, pal.red);
        stroke([first, mid(first, gauge.returns.top)], gauge.returns.w[0], side > 0 ? pal.red : pal.value, 0.6);
        stroke([last, mid(last, gauge.returns.bottom)], gauge.returns.w[0], low, 0.6);
        gauge.numbers[kind].forEach((label, i) => {
            const pos = S.gaugeLabelPos(i / 2, side), at_ = P(pos[0], pos[1] + gauge.labelCap / 2);
            cv.text(label, at_[0], at_[1], gauge.labelCap * k * 1.42, hex(pal.value), { align: 'center', font: 'num', literal: true });
        });
        const word = side > 0 ? (v >= 0 && v < zone[0] ? 'COLD' : '') : m.sc.profile === 'diesel' ? 'DIESEL' : '', w = at(gauge.symbol.word[kind]);
        if (word) cv.text(word, w[0], w[1], gauge.symbol.cap * k * 1.42, hex(zone[3] ? pal.warn : pal.label), { align: 'center', font: 'lbl', literal: true });
    };
    if (view) {
        dial(-1, view.uniforms.fuel.u_value[0], view.uniforms.fuel.u_zone);
        dial(1, view.uniforms.oil.u_value[0], view.uniforms.oil.u_zone);
        const tx = view.texts, CE = C.CENTRE;
        if (bgU.u_msg[3] && tx.limit.text) {
            const sign = C.PANELS.limit, p = P(sign.cx, sign.cy), radius = sign.r * k;
            cv.circle(p[0], p[1], radius, '#f5f5f5');
            cv.circle(p[0], p[1], radius * sign.ring[1], '#db0f14');
            cv.circle(p[0], p[1], radius * sign.ring[0], '#f5f5f5');
        }
        if (view.show.lim) {
            // LIM ASSIST: its speedometer, LIM beside it, ASSIST under both; the cruise control's: a car in LIM's stead
            const L = C.PANELS.lim, U = view.uniforms.lim, acc = U.u_row[0] > 0, x = L.cx - L.size[0] / 2 + (acc ? 27 : 0), y = L.cy - L.size[1] / 2 + (acc ? 6 : 0), g = L.gauge, col = hex(U.u_col), arc = [];
            for (let d = 43; d <= 226; d += 15.25) arc.push(P(x + g[0] + g[2] * Math.cos(d * G.RAD), y + g[1] - g[2] * Math.sin(d * G.RAD)));
            cv.polyline(arc, Math.max(1, g[3] * k), col);
            const a = P(x + g[0] - 8, y + g[1] - 8), b = P(x + g[0] + 2.5, y + g[1] + 2.5);
            cv.line(a[0], a[1], b[0], b[1], Math.max(1, 5 * k), col);
            if (acc) {
                const q = (pts) => cv.polyline(pts.map((v) => P(L.cx - L.size[0] / 2 + v[0], L.cy - L.size[1] / 2 + v[1])), Math.max(1, 3.5 * k), col);
                q([[0.5, 18], [2, 3.5], [7, -7.5], [26, -7.5], [32, 5]]); q([[5, 0], [29, 0]]);
            }
            [['LIM', L.lim, !acc], ['ASSIST', L.assist, U.u_part[0] > 0]].forEach((w) => {
                if (!w[2]) return;
                const x = L.cx - L.size[0] / 2, y = L.cy - L.size[1] / 2;
                const p = P(x + w[1][0] + w[1][2] / 2, y + w[1][1]);
                cv.text(w[0], p[0], p[1], L.cap * k * 1.22, col, { align: 'center', font: 'bold', literal: true });
            });
            const s = P(L.cx, L.set.baseline);
            if (tx.limSet.text) cv.text(tx.limSet.text, s[0], s[1], L.set.cap * k * 1.42, col, { align: 'center', font: 'lbl', literal: true });
        }
        if (view.show.acc) cruise(cv, P, k, view.uniforms.acc);
        const levels = view.uniforms.bg.u_setup;
        if (levels[0] >= 0) levels.forEach((v, i) => {
            for (let j = 0; j < (i === 3 ? 2 : 3); j++) {
                const SU = C.PANELS.setup, x = SU.x - 4 + SU.pitch * j, y = SU.top + SU.barY + SU.rowH * i;
                const color = j + 1 === v ? (i < 2 ? '#ff4040' : '#ffffff') : hex(pal.silver, v ? 0.88 : 0.25);
                const PR = Pz('right'); cv.quad([PR(x, y + 4), PR(x + 8, y - 4), PR(x + SU.bar + 8, y - 4), PR(x + SU.bar, y + 4)], color);
            }
        });
        // the message bar, the notice, or where BMW's own door picture is; the triangle by itself too
        const msg = bgU.u_msg, style = msg[0], notice = style === 3 || style === 4;
        if (style > 1 && style < 4) doorWindow(cv, P, k, notice ? C.PANELS.doorNotice.tri[1] - 24 : C.CAR.doorWindow.bottom.y + C.CAR.doorWindow.bottom.h);
        if (notice) doorNotice(cv, P, k, msg);
        else if (style === 1) messageBar(cv, P, k, msg);
        else if (style === 5) bmwBar(cv, P, k);
        if (msg[2]) triangle(cv, P, k, style === 5 ? [C.PANELS.doorNotice.tri[0], C.CAR.doorWindow.bar.triY] : style > 2 ? C.PANELS.doorNotice.tri : C.PANELS.message.tri, msg[2]);
        if (view.show.centre !== false) {
            // gear, setup bars, rule, speed
            const gg = V.gearGlyphs(m.t || {});
            const gp = PC(CE.gear.x, CE.gear.baseline), spd = PC(CE.speed.x, CE.speed.baseline);
            if (!faces) cv.text(gg.big, gp[0], gp[1], CE.gear.cap * k * ZK * 1.42, hex(m.shift && m.shift.atPoint && m.shift.on && m.get('gearFlash') !== false ? pal.red : pal.value), { align: 'center', font: 'gear', literal: true });
            if (gg.small && !faces) { const sp = PC(CE.gear.x - 62, CE.gear.baseline - CE.gear.cap + CE.stage.cap); cv.text(gg.small, sp[0], sp[1], CE.stage.cap * k * ZK * 1.42, hex(pal.silver), { align: 'right', font: 'gear', literal: true }); }
            const st = view.uniforms.centre.u_stack;
            for (let j = 0; j < 3; j++) {
                const y = st[1] - CE.stack.bar - j * (CE.stack.bar + CE.stack.barGap), a = PC(st[0], y);
                cv.roundRect(a[0], a[1], (CE.stack.w - Math.abs(j - 1) * 6) * k, CE.stack.bar * k, CE.stack.bar * k / 2, hex(pal.silver, j < st[2] ? 1 : 0.2));
            }
            const ra = PC(960 - CE.rule.half, CE.rule.y);
            if (!own) cv.fillRect(ra[0], ra[1], CE.rule.half * 2 * k, 1, hex(pal.silver, 0.5));
            if (!faces) cv.text(m.speedText || '', spd[0], spd[1], CE.speed.cap * k * ZK * 1.42, hex(pal.value), { align: 'center', font: 'num', literal: true });
        }
        if (own) {
            // the coolant's and the turbo's bars
            const D = C.PANELS.pod, PL = Pz('left'), v = view.uniforms.bg.u_pod, w = D.x1 - D.x0;
            [[v[0], D.coolY, v[0] > 0.75 ? '#fa2924' : '#f5f7ff'], [v[1], D.turboY, '#f5f7ff']].forEach((b) => { if (b[0] > 0.01) for (let i = 0; i < 12; i++) { const a = PL(D.x0 + w * b[0] * i / 12, b[1] - 4.5), c = PL(D.x0 + w * b[0] * (i + 1) / 12, b[1] + 4.5); cv.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1], b[2] + hex2(0.25 + 0.72 * (i + 1) / 12)); } });
        }
        // every text layer that shows something
        V.TEXTS.forEach((spec) => {
            const s = tx[spec.name];
            if (!s || !s.text || (mu && (spec.name === 'title1' || spec.name === 'title2')) || (spec.name === 'demo') || (own && SCALE_WORDS.indexOf(spec.name) >= 0)) return;
            if (V.STRIP_TEXTS.indexOf(spec.name) >= 0 && view.show.strip === false) return;
            // a smaller string keeps its baseline, or (mid) its middle
            const lift = s.mid ? spec.cap * (1 - (s.scale || 1)) / 2 : 0;
            const xx = typeof s.x === 'number' ? s.x : spec.x, p = Pz(spec.zoom)(xx, spec.baseline - lift);
            const isNum = spec.face === 'num', zk = (G.zoomOf(spec.zoom) || { k: 1 }).k;
            cv.text(s.text, p[0], p[1], Math.max(8, spec.cap * k * zk * (isNum ? 1.42 : 1.45) * (s.scale || 1)), hex([s.color[0], s.color[1], s.color[2]]),
                { align: spec.align, font: isNum ? 'num' : (spec.name === 'mode' ? 'bold' : 'label'), literal: true });
        });
        if (tx.demo && tx.demo.text) { const dp = PC(960, V.TEXT.demo.baseline); cv.text('DEMO', dp[0], dp[1], 15 * k * 1.6, hex(pal.warn), { align: 'center', font: 'bold', spacing: 3, literal: true }); }
    }
}

/** The line and the signs of the trip's values are on ID7's picture: the wing drawn over them, from what is above to what is below. */
function noValues7(cv, x0, y0, k) {
    [{ x: 1412, y: 262, w: 348, h: 36 }, { x: 1474, y: 388, w: 44, h: 104 }].forEach((r, i) => piece(cv, 'plain7' + i, 'plain', r, x0, y0, k, function* (W, H) {
        const px = yield* Th.part('id7blank', r, W, H), last = (H - 1) * W * 4;
        for (let y = 1; y < H - 1; y++) for (let x = 0; x < W * 4; x++) px[y * W * 4 + x] = Math.round(px[x] + (px[last + x] - px[x]) * y / (H - 1));
        return px;
    }));
}

/** The song in ID7's right block: its cover, and in letters what stands under it. */
function song7(cv, mu, x0, y0, k) {
    const L = MU.LOOK7, X = MU.TEX, art = mu.art.px, r = { x: L.x, y: L.y, w: L.size, h: L.size };
    piece(cv, 'song7', mu.art.key, r, x0, y0, k, function* (W, H) {
        const px = Buffer.alloc(W * H * 4);
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                // (the mean of what it covers)
                const u0 = Math.floor(x * X.cover / W), u1 = Math.max(u0 + 1, Math.floor((x + 1) * X.cover / W)), v0 = Math.floor(y * X.cover / H), v1 = Math.max(v0 + 1, Math.floor((y + 1) * X.cover / H)), c = [0, 0, 0], o = (y * W + x) * 4;
                for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) for (let n = 0; n < 3; n++) c[n] += art[(v * X.w + u) * 4 + n];
                for (let n = 0; n < 3; n++) px[o + n] = Math.round(c[n] / ((u1 - u0) * (v1 - v0)));
                px[o + 3] = 255;
            }
            if (y % 8 === 7) yield;
        }
        return px;
    });
    const s = mu.song, w = mu.texts(s), f = s.of ? Math.min(1, (s.at || 0) / s.of) : 0, a = [x0 + L.x * k, y0 + (L.bar - 1.5) * k];
    [['songTitle', '#f7faff', 'center', 24], ['songArtist', '#bdc4d1', 'center', 18], ['songAt', '#a8b0bd', 'left', 14], ['songOf', '#a8b0bd', 'right', 14]].forEach((q) => {
        const t = w[q[0]]; if (t.text) cv.text(t.text, x0 + t.px * k, y0 + t.y * k, Math.max(7, q[3] * 1.42 * t.scale * k), q[1], { align: q[2], font: 'label', literal: true });
    });
    if (s.of) { cv.fillRect(a[0], a[1], L.size * k, Math.max(1, 3 * k), '#ffffff44'); cv.fillRect(a[0], a[1], L.size * f * k, Math.max(1, 3 * k), '#f4f6fa'); }
}

/** The scales' words are on ID7's picture (tools/bake_preview.js keeps them). */
const SCALE_WORDS = ['scaleUnit', 'unit2', 'podC', 'pod70', 'pod100', 'pod130', 'podBar', 'pod00', 'pod10', 'pod20'];

module.exports = { draw, hex, images: (on) => { images = on; } };
