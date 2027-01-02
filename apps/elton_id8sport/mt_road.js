'use strict';
/**
 * mt_road.js - the ID8 Sport theme (Comfort, Eco Pro), 0-8 x1000 rpm, traced from a picture of the ID8 Sport cluster
 * mapped onto the whole 1920 x 720 panel (all coordinates here are panel px). Pure, Node 8.
 *
 * Everything leans by SLOPE. A slanted line is a constant of x + SLOPE * y ("u") or, for its mirror image, x - SLOPE * y ("v").
 * The big figures are drawn by the shader from its own wide face (mt_road_art.js), so the M Track theme's faces stay as they are.
 */
const C = require('./mt_config');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const { Sheet } = require('./mt_raster');
const ART = require('./mt_road_art');
const Sport = require('./mt_sport');
const { LOOK7 } = require('./mt_music');

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v) => typeof v === 'number' && isFinite(v);
const f = (x) => { const s = Number(x).toFixed(5); return s.indexOf('.') < 0 ? s + '.0' : s; };

const SLOPE = 0.577;
/** Both sheets' size. Left: the left side's static ink, the car, the glyph atlas under them. Right: the gauges' labels. */
const DIAL_W = 720;
const DIAL_H = 720;
const L = { x: 80, y: 200, h: 460, atlasY: 468, shapeDx: 190 };      // the left sheet's top left on the panel; its ink's height
const RT = { x: 1190, y: 80 };
/** Where the left layer ends and the right one begins. */
const SPLIT = 1150;
const SIGN_POS = { cx: 301, cy: 610, r: 43 };

/** The rev band: its left contour's u, the rows of 0 and 8 (x1000 rpm), its ends. */
const TACH = { u: 1520, y0: 611, step: 58.2, top: 118, bottom: 631 };
const tachX = (y) => TACH.u - SLOPE * y;
/** The small gauges: the value bar's middle at y 612 and its lean, the zone bar beside it, the rows of their ends. */
const MINI = { k: 0.567, oilX: 1541, fuelX: 1678, dx: 16, top: 430, bottom: 612, oil0: 603, oilSpan: 163, fuel0: 599, fuelSpan: 164 };

function rpmToS(rpm) {
    return clamp((num(rpm) ? rpm : 0) / 8000, 0, 1);
}

/* ---------------- the wide face ---------------- */
const CELL = { w: ART.cellW, h: ART.cellH, cols: ART.cols, cap: ART.cap, pad: ART.pad, atlasW: Math.ceil(ART.w / 8) * 8, atlasH: ART.h };
const cellW = 1.26, oneW = 1.10;         // a digit's cell, in capital heights (1 is narrower and stands at its cell's right)
/**
 * Lays str out in the wide face, capitals cap px tall, their top at y. `at`: x of its middle, left or right end.
 * tight: a 1 in no wider cell than itself. Returns [x, y, cap, glyph] for each character.
 */
function layout(str, at, y, cap, align, gap, tight) {
    const g = [], sp = gap * cap;
    let x = 0;
    String(str).split('').forEach((ch) => {
        const a = ART.glyphs[ch];
        if (!a) { x += 0.4 * cap; return; }
        const w = ch === '1' ? (tight ? a[1] : oneW) : ch >= '0' && ch <= '9' ? cellW : a[1];
        g.push([x + (ch === '1' ? (w - a[1]) * cap : 0), y, cap, a[0], a[1]]);
        x += w * cap + sp;
    });
    x -= sp;
    const x0 = align === 'left' ? at : align === 'right' ? at - x : at - x / 2;
    return g.map((q) => [Math.round((q[0] + x0) * 10) / 10, q[1], q[2], q[3]]);
}
/** n strings as vec4s: the left edges of up to three figures, and their places in the atlas in one number (31: none). */
function strings(list, n) {
    const out = [];
    for (let i = 0; i < n; i++) {
        const g = (list[i] || []).slice(0, 3), x = (k) => (g[k] ? g[k][0] : 9999), c = (k) => (g[k] ? g[k][3] : 31);
        out.push(x(0), x(1), x(2), c(0) + 32 * c(1) + 1024 * c(2));
    }
    return out;
}
let atlasPx = null;
/** Its rows filled up to CELL.atlasW: a texture's rows must be whole eights of bytes (mt_picture.js _asset). */
const atlas = () => {
    if (atlasPx) return atlasPx;
    const from = Buffer.from(ART.atlas, 'base64'); atlasPx = Buffer.alloc(CELL.atlasW * ART.h);
    for (let y = 0; y < ART.h; y++) from.copy(atlasPx, y * CELL.atlasW, y * ART.w, (y + 1) * ART.w);
    return atlasPx;
};
/** The same face on a sheet, for the labels that never change. thin: px taken off every side of a stroke. */
function wide(sh, str, at, y, cap, align, gap, thin) {
    const px = atlas(), k = CELL.cap / cap;
    layout(str, at, y, cap, align, gap).forEach((q) => {
        const cx = (q[3] % CELL.cols) * CELL.w, cy = Math.floor(q[3] / CELL.cols) * CELL.h;
        for (let sy = Math.max(0, Math.floor(y - sh.oy - 2)); sy < Math.min(sh.h, y - sh.oy + cap + 3); sy++) {
            for (let sx = Math.max(0, Math.floor(q[0] - sh.ox - 2)); sx < Math.min(sh.w, q[0] - sh.ox + cap * 1.5); sx++) {
                const u = (sx + 0.5 + sh.ox - q[0]) * k + CELL.pad - 0.5, v = (sy + 0.5 + sh.oy - q[1]) * k + CELL.pad - 0.5;
                if (u < 0 || v < 0 || u > CELL.w - 2 || v > CELL.h - 2) continue;
                const ix = Math.floor(u), iy = Math.floor(v), fx = u - ix, fy = v - iy, i = (cy + iy) * CELL.atlasW + cx + ix;
                const t = ((px[i] * (1 - fx) + px[i + 1] * fx) * (1 - fy) + (px[i + CELL.atlasW] * (1 - fx) + px[i + CELL.atlasW + 1] * fx) * fy) / 255;
                sh.plot(sx, sy, (t - 0.5) * 2 * CELL.pad / k + 0.5 - (thin || 0));
            }
        }
    });
}

/* ---------------- the sheets ---------------- */
function leftSheet() {
    const sh = new Sheet(DIAL_W, DIAL_H, L.x, L.y);
    [[262, 298], [460, 496]].forEach((r) => {
        sh.text(F.lbl, 'bar', 383, r[0], 15.5, { spacing: 0.4, expand: 0.1 });
        sh.text(F.lbl, '\u00b0C', 384, r[1], 13.5, { spacing: 0.2, expand: 0.1 });
        sh.text(F.lbl, 'bar', 560, r[0], 15.5, { spacing: 0.4, expand: 0.1 });
        sh.text(F.lbl, '\u00b0C', 561, r[1], 13.5, { spacing: 0.2, expand: 0.1 });
    });
    // the mark at the bottom left
    const y0 = 607, y1 = 637, lean = (y1 - y0) * SLOPE;
    [99, 112, 125].forEach((x) => sh.fill([[x, y1], [x + lean, y0], [x + lean + 10, y0], [x + 10, y1]]));
    sh.poly([[141, y1 - 1], [157, y0 + 2], [163, y0 + 2], [163, y1 - 3], [177, y0 + 2], [181, y0 + 2], [181, y1 - 1]], 4);
    // the car (its brightness, its shape beside it) and the figures' distance fields: read by the shader at whole texels
    const put = (b64, w, h, x, y) => { const b = Buffer.from(b64, 'base64'); for (let i = 0; i < h; i++) b.copy(sh.data, (y + i) * DIAL_W + x, i * w, (i + 1) * w); };
    const c = ART.car;
    put(c.lum, c.w, c.h, c.x - L.x, c.y - L.y);
    put(c.shape, c.w, c.h, c.x - L.x + L.shapeDx, c.y - L.y);
    put(ART.atlas, ART.w, ART.h, 0, L.atlasY);
    return sh;
}

function rightSheet(noNumerals) {
    const sh = new Sheet(DIAL_W, DIAL_H, RT.x, RT.y);
    sh.text(F.lbl, '1/min x 1000', 1543, 111, 15, { align: 'center', spacing: 1.2, expand: 0 });
    for (let k = 0; k <= 8 && !noNumerals; k++) {
        const y = TACH.y0 - TACH.step * k;
        wide(sh, String(k), tachX(y) + (k === 1 ? 203 : 211), y - 14, 28, 'center', 0, 0);
    }
    wide(sh, '150', 1614, 431, 18.5, 'right', 0.09, 0.35);
    sh.text(F.lbl, '\u00b0C', 1571, 491, 18, { align: 'center', spacing: 0.5, expand: 0.2 });
    wide(sh, '100', 1565, 512, 18.5, 'right', 0.09, 0.35);
    wide(sh, '50', 1523, 594, 18.5, 'right', 0.09, 0.35);
    // the oil can
    const o = (x, y) => [1521 + x, 566 + y];
    const line = (sheet, pts, w) => sheet.poly(pts, w);
    line(sh, [o(-9, -3), o(7, -3), o(9, 0), o(18, -5)], 2);
    line(sh, [o(18, -5), o(7, 8), o(-9, 8), o(-9, -3)], 2);
    line(sh, [o(-9, -1), o(-17, -4), o(-15, 2), o(-9, 4)], 1.8);
    line(sh, [o(-1, -3), o(-1, -8)], 2); line(sh, [o(-6, -8.5), o(4, -8.5)], 2);
    sh.disc(1541, 571, 1.8);
    wide(sh, '1', 1756, 425, 20, 'right', 0, 0.35);
    wide(sh, '1/2', 1718, 506, 20, 'right', 0.06, 0.35);
    wide(sh, '0', 1668, 587, 20, 'right', 0, 0.35);
    // the pump, and the side its filler is on
    sh.fill([[1657, 547], [1672, 547], [1672, 569], [1657, 569]]);
    for (let y = 550; y < 557; y++) for (let x = 1660; x < 1669; x++) sh.data[(y - RT.y) * DIAL_W + x - RT.x] = 0;
    line(sh, [[1655, 569.5], [1674, 569.5]], 2.4);
    line(sh, [[1672, 552], [1677, 556], [1677, 565], [1673, 565]], 1.8);
    sh.fill([[1685, 551], [1691, 556], [1685, 561]]);
    return sh;
}

function dialSheet(side, noNumerals) {
    return side > 0 ? rightSheet(noNumerals) : leftSheet();
}

const HEAD = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 v_uv;',
    'uniform vec4 u_rect;',
    'uniform float u_alive;',
    'uniform float u_bright;',
    '',
].join('\n');

/**
 * The theme's two shaders: part 'left' (the panel with the car, the gear and the speed: everything up to x SPLIT) and 'right'
 * (the panel's tip, the rev band, the gauges). Two, and every figure through one read of the atlas, because the instrument
 * cluster's GPU restarts over a heavy shader: 0.8.0 had one over the whole panel with 42 uniform vectors and 33 reads (32 reads
 * and about 22 vectors are known to hold), and the cluster never got to show it. Keep them small.
 */
function roadShader(part) {
    const H = C.CAR.holdWindow, PK = C.CAR.parkWindow, LN = C.CAR.laneWindow;
    const SG = C.CAR.signWindow;
    const PUMP_X = C.PANELS.strip.rangeX - 30;
    const PUMP_Y = C.PANELS.strip.baseline - 22;
    const c3 = (r, g, b) => 'vec3(' + [r, g, b].map((v) => f(v / 255)).join(', ') + ')';
    const car = ART.car;
    const left = part !== 'right';
    if (left) return HEAD + `
uniform vec3 u_base;
uniform vec2 u_sign;
uniform float u_strip;
uniform vec4 u_wheels;
uniform vec4 u_left;
uniform vec2 u_warn;
uniform vec4 u_src[10];
uniform sampler2D u_sheetL;

const float K = ${f(SLOPE)};

float winOpen(vec2 p, vec4 r, float fade) {
    if (r.z <= 0.5 || r.w <= 0.5) return 0.0;
    vec2 d = max(max(r.xy - p, p - (r.xy + r.zw)), vec2(0.0));
    return 1.0 - smoothstep(0.0, fade, length(d));
}
float segDist(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
float boxDist(vec2 p, vec2 c, vec2 h) {
    vec2 q = abs(p - c) - h;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
/* 1 inside (d > 0), 0 outside, over one px */
float in1(float d) { return clamp(d + 0.5, 0.0, 1.0); }
/* a..b on a level row through a slanted shape */
float span(float x, float a, float b) { return in1((x - a) * 0.866) * in1((b - x) * 0.866); }
float rows(float y, float a, float b) { return in1(y - a) * in1(b - y); }
float inkL(vec2 q) { return texture2D(u_sheetL, q / vec2(${f(DIAL_W)}, ${f(DIAL_H)})).r; }
/* a string of up to three figures of the wide face: s has their left edges and, packed in w, their places in the atlas */
float figure(vec2 p, vec4 s, float top, float cap) {
    float m = 0.06 * cap, x = s.x, g = mod(s.w, 32.0);
    if (p.x > s.z - m) { x = s.z; g = floor(s.w / 1024.0); }
    else if (p.x > s.y - m) { x = s.y; g = mod(floor(s.w / 32.0), 32.0); }
    float k = ${f(CELL.cap)} / cap;
    vec2 q = (p - vec2(x, top)) * k + ${f(CELL.pad)};
    if (g > 30.5 || q.x < 0.5 || q.y < 0.5 || q.x > ${f(CELL.w - 0.5)} || q.y > ${f(CELL.h - 0.5)}) return 0.0;
    float row = floor((g + 0.5) / ${f(CELL.cols)});
    float t = inkL(vec2((g - row * ${f(CELL.cols)}) * ${f(CELL.w)}, ${f(L.atlasY)} + row * ${f(CELL.h)}) + q);
    return clamp((t - 0.5) * ${f(2 * CELL.pad)} / k + 0.5, 0.0, 1.0);
}

void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec3 col = u_base;
    float u = p.x + K * p.y, v = p.x - K * p.y;
    float isTyres = 1.0 - step(0.5, u_left.x);

    /* the thin lines behind everything */
    float thinU = max(in1(1.1 - abs(u - 832.4)) * rows(p.y, 103.0, 660.0), in1(1.1 - abs(u - 1123.7)) * rows(p.y, 402.0, 600.0));
    float thinV = max(in1(1.1 - abs(v - 486.7)) * rows(p.y, 330.0, 546.0), in1(1.1 - abs(v - 198.8)) * rows(p.y, 548.0, 660.0));
    float thin = max(max(thinU, thinV), in1(1.0 - abs(p.y - 293.0)) * in1(p.x - 722.0));
    thin = max(thin, in1(1.0 - abs(p.y - 547.0)) * in1(p.x - 1080.0));
    col += ${c3(5, 11, 18)} * thin;

    /* the panel: left block, middle block (a black band through it), right block */
    if (p.y > 154.0 && p.y < 593.0 && p.x > 180.0) {
        float e = min(p.y - 157.0, 590.0 - p.y);
        e = min(e, min(u - 419.0, v + 53.0) * 0.866);
        e = min(e, (1506.8 - u) * 0.866);
        e = min(e, 1756.0 - p.x - p.y);
        float inside = in1(e);
        if (inside > 0.0) {
            float rim = abs(p.y - 400.0) / (p.y < 400.0 ? 262.0 : 190.0);
            vec3 body = mix(${c3(13, 22, 35)}, ${c3(20, 34, 54)}, rim * rim * 0.45 + rim * 0.55);
            float right = in1((u - 1370.5) * 0.866);
            body = mix(body, mix(${c3(22, 31, 44)}, ${c3(28, 40, 58)}, clamp((p.y - 400.0) / 185.0, 0.0, 1.0)), right);
            if (isTyres > 0.5) {
                /* the two stripes, the left one the car's light, and the deeper blue between them */
                float lit = smoothstep(150.0, 245.0, p.y) * (1.0 - smoothstep(330.0, 520.0, p.y));
                body = mix(body, ${c3(9, 22, 44)}, span(u, 692.0, 779.0) * smoothstep(165.0, 260.0, p.y) * (1.0 - smoothstep(380.0, 500.0, p.y)) * 0.85);
                body = mix(body, ${c3(32, 53, 88)}, span(u, 591.0, 692.0) * lit);
                body = mix(body, ${c3(67, 17, 24)}, span(u, 779.0, 872.0) * smoothstep(150.0, 235.0, p.y) * (1.0 - smoothstep(370.0, 570.0, p.y)));
            } else {
                float x0 = 209.0 + max(0.0, 409.0 - p.y) * K + max(0.0, p.y - 409.0) * K, x1 = 975.0 - p.y * K;
                float inCard = smoothstep(x0 - 2.0, x0 + 2.0, p.x) * (1.0 - smoothstep(x1 - 2.0, x1 + 2.0, p.x));
                body = mix(body, mix(vec3(0.14, 0.62, 0.96), vec3(0.88, 0.12, 0.12), smoothstep(340.0, 560.0, p.x)), smoothstep(1.8, 0.4, abs(p.y - 238.0)) * inCard * 0.85);
                float dRow = min(abs(p.y - 306.0), min(abs(p.y - 372.0), abs(p.y - 438.0)));
                body += vec3(0.055, 0.095, 0.155) * smoothstep(1.3, 0.3, dRow) * inCard * 0.55;
                for (int k = 0; k < 5; k++) {
                    float fk = float(k);
                    body = mix(body, mix(vec3(0.22, 0.32, 0.46), vec3(0.95, 0.97, 1.0), 1.0 - step(0.4, abs(u_left.w - fk))), smoothstep(4.2, 2.8, length(p - vec2(342.0 + fk * 18.0, 186.0))));
                }
            }
            body += ${c3(3, 8, 14)} * thin;
            /* cuts: the two slanted seams, the band, and its notch into the right block */
            float seam = max(in1(3.4 - abs(u - 1000.0) * 0.866), in1(2.6 - abs(u - 1370.5) * 0.866));
            float band = in1((u - 1000.0) * 0.866) * in1((1370.5 - u) * 0.866) * rows(p.y, 265.0, 400.0);
            float notch = in1((v - 954.0) * -0.866) * rows(p.y, 340.0, 387.0) * in1(p.x - 1130.0);
            col = mix(col, body, inside * (1.0 - max(max(seam, band), notch)));
        }
    }

    /* the figures: one read of the atlas for a pixel, whichever string it lies in */
    vec4 str = vec4(9999.0); float top = 0.0, cap = 0.0;
    bool low = p.y > 372.0, far = p.x > 492.0;
    bool atTyres = isTyres > 0.5 && p.x > 290.0 && p.x < 700.0 && p.y > 236.0 && p.y < 520.0;
    if (atTyres && (p.x < 426.0 || p.x > 556.0)) {
        float dy = low ? 198.0 : 0.0;
        if (p.y < 274.0 + dy) { str = low ? (far ? u_src[8] : u_src[6]) : (far ? u_src[4] : u_src[2]); top = 244.0 + dy; cap = 20.0; }
        else { str = low ? (far ? u_src[9] : u_src[7]) : (far ? u_src[5] : u_src[3]); top = 283.0 + dy; cap = 16.0; }
    } else if (p.x > 780.0 && p.y > 280.0 && p.y < 500.0) {
        if (p.y < 418.0) { str = u_src[0]; top = 289.0; cap = 107.0; } else { str = u_src[1]; top = 441.0; cap = 50.0; }
    }
    float ink = cap > 0.0 ? figure(p, str, top, cap) : 0.0;

    /* the car with its shadow, the tyres' lines, the units */
    vec2 q = p - vec2(${f(L.x)}, ${f(L.y)});
    float still = (atTyres || (p.y > 602.0 && p.y < 642.0 && p.x > 92.0 && p.x < 190.0)) ? inkL(q) : 0.0;
    if (atTyres) {
        col *= 0.28 + 0.72 * smoothstep(-6.0, 13.0, boxDist(p, vec2(494.0, 370.0), vec2(44.0, 108.0)));
        if (p.x > ${f(car.x + 1)} && p.x < ${f(car.x + car.w - 1)} && p.y > ${f(car.y + 1)} && p.y < ${f(car.y + car.h - 1)}) {
            float b = still;
            vec3 paint = b < 0.45 ? mix(${c3(6, 10, 14)}, ${c3(38, 72, 112)}, b / 0.45) : mix(${c3(38, 72, 112)}, ${c3(60, 107, 178)}, (b - 0.45) / 0.28);
            if (b > 0.73) paint = mix(${c3(60, 107, 178)}, ${c3(80, 148, 248)}, (b - 0.73) / 0.27);
            col = mix(col, paint, inkL(q + vec2(${f(L.shapeDx)}, 0.0)));
        } else if (p.x < 426.0 || p.x > 556.0) {
            float y = low ? 472.0 : 274.0;
            float line = in1(3.0 - abs(p.y - y)) * (far ? in1(p.x - 560.0) * in1(681.0 - p.x) : in1(p.x - 302.0) * in1(424.0 - p.x));
            float part = far ? in1(p.x - 620.0) : in1(362.0 - p.x);
            float s = low ? (far ? u_wheels.w : u_wheels.z) : (far ? u_wheels.y : u_wheels.x);
            vec3 state = s > 0.5 ? ${c3(94, 142, 48)} : (s < -0.5 ? ${c3(236, 120, 30)} : ${c3(82, 90, 102)});
            col = mix(col, mix(${c3(84, 92, 104)}, state, part), line);
            col = mix(col, s < -0.5 ? vec3(1.0, 0.62, 0.22) : ${c3(232, 234, 240)}, ink);
            if ((p.x > 380.0 && p.x < 424.0) || (p.x > 556.0 && p.x < 596.0)) col = mix(col, ${c3(96, 105, 120)}, still);
        }
    } else {
        col = mix(col, ${c3(253, 254, 255)}, ink);
        if (p.y > 602.0) col = mix(col, ${c3(52, 54, 57)}, still);
    }

    /* a Check Control message is active: the triangle under the panel, amber or red (its name stands in the bottom row) */
    if (u_warn.x > 1.5 && p.y > 600.0 && p.y < 660.0 && abs(p.x - u_warn.y) < 34.0) {
        vec2 q = vec2(abs(p.x - u_warn.y), p.y - (u_strip > 0.5 ? 604.0 : 611.0));
        float d = max(q.x * 0.878 - (q.y - 2.0) * 0.479, q.y - 40.0);
        vec3 wc = u_warn.x > 2.5 ? vec3(1.0, 0.16, 0.12) : vec3(1.0, 0.70, 0.10);
        float mark = max(in1(2.2 - q.x) * rows(q.y, 15.0, 28.0), in1(2.6 - length(vec2(q.x, q.y - 33.0))));
        col = mix(col, wc, max(in1(-d) - in1(-d - 4.0), mark));
    }

    if (u_sign.x > 0.5) {
        float sr = length(p - vec2(${f(SIGN_POS.cx)}, ${f(SIGN_POS.cy)}));
        col = mix(col, ${c3(196, 4, 6)}, in1(${f(SIGN_POS.r)} - sr));
        col = mix(col, ${c3(246, 249, 249)}, in1(${f(SIGN_POS.r * 0.77)} - sr));
    }

    if (u_strip > 0.5 && p.x > ${f(PUMP_X - 4)} && p.x < ${f(PUMP_X + 26)} && p.y > ${f(PUMP_Y - 4)} && p.y < ${f(PUMP_Y + 26)}) {
        vec2 q = p - vec2(${f(PUMP_X)}, ${f(PUMP_Y)});
        float pump = clamp((smoothstep(0.8, -0.4, boxDist(q, vec2(9.0, 12.0), vec2(6.0, 9.0))) - smoothstep(0.6, -0.4, boxDist(q, vec2(9.0, 7.5), vec2(3.6, 2.6))) * 0.95) + smoothstep(0.8, -0.4, boxDist(q, vec2(9.0, 21.5), vec2(7.6, 1.2))) + smoothstep(1.3, 0.4, min(segDist(q, vec2(15.5, 8.0), vec2(19.0, 11.0)), segDist(q, vec2(19.0, 11.0), vec2(19.0, 18.5)))), 0.0, 1.0);
        col = mix(col, vec3(0.86, 0.88, 0.92), pump * 0.90);
    }

    float open = winOpen(p, vec4(${f(LN.x)}, ${f(LN.y)}, ${f(LN.w)}, ${f(LN.h)}), ${f(LN.fade)});
    if (u_sign.y > 0.5) open = max(open, 1.0 - smoothstep(${f(SG.r - SG.fade)}, ${f(SG.r)}, length(p - vec2(${f(SG.cx)}, ${f(SG.cy)}))));
    if (u_strip < 0.5 && p.y >= ${f(C.CAR.stripY)}) open = 1.0;

    gl_FragColor = vec4(col * u_bright, (1.0 - open) * u_alive);
}
`;
    return HEAD + `
uniform vec3 u_base;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform float u_strip;
uniform float u_rpm;
uniform vec4 u_aux;
uniform sampler2D u_sheetR;

const float K = ${f(SLOPE)};

float winOpen(vec2 p, vec4 r, float fade) {
    if (r.z <= 0.5 || r.w <= 0.5) return 0.0;
    vec2 d = max(max(r.xy - p, p - (r.xy + r.zw)), vec2(0.0));
    return 1.0 - smoothstep(0.0, fade, length(d));
}
/* 1 inside (d > 0), 0 outside, over one px */
float in1(float d) { return clamp(d + 0.5, 0.0, 1.0); }
/* a..b on a level row through a slanted shape */
float span(float x, float a, float b) { return in1((x - a) * 0.866) * in1((b - x) * 0.866); }
float rows(float y, float a, float b) { return in1(y - a) * in1(b - y); }

void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    vec3 col = u_base;
    float u = p.x + K * p.y, v = p.x - K * p.y;

    /* the thin lines behind everything */
    float thinU = in1(1.1 - abs(u - 1991.8)) * rows(p.y, 575.0, 660.0);
    float thinV = max(in1(1.1 - abs(v - 1079.0)) * rows(p.y, 150.0, 660.0), in1(1.1 - abs(v - 1360.6)) * rows(p.y, 103.0, 515.0));
    float thin = max(max(thinU, thinV), in1(1.0 - abs(p.y - 293.0)) * in1(1822.0 - p.x));
    thin = max(thin, in1(1.0 - abs(p.y - 547.0)) * in1(1165.0 - p.x));
    col += ${c3(5, 11, 18)} * thin;

    /* the panel: left block, middle block (a black band through it), right block */
    if (p.y > 154.0 && p.y < 593.0 && p.x < 1312.0) {
        float e = min(p.y - 157.0, 590.0 - p.y);
        e = min(e, min(1108.8 - v, 1506.8 - u) * 0.866);
        e = min(e, 1756.0 - p.x - p.y);                       /* the clipped corner at the bottom right */
        float inside = in1(e);
        if (inside > 0.0) {
            float rim = abs(p.y - 400.0) / (p.y < 400.0 ? 262.0 : 190.0);
            vec3 body = mix(${c3(13, 22, 35)}, ${c3(20, 34, 54)}, rim * rim * 0.45 + rim * 0.55);
            float right = in1((u - 1370.5) * 0.866);
            body = mix(body, mix(${c3(22, 31, 44)}, ${c3(28, 40, 58)}, clamp((p.y - 400.0) / 185.0, 0.0, 1.0)), right);
            body += ${c3(3, 8, 14)} * thin;
            /* cuts: the two slanted seams, the band, and its notch into the right block */
            float seam = in1(2.6 - abs(u - 1370.5) * 0.866);
            float band = in1((1370.5 - u) * 0.866) * rows(p.y, 265.0, 400.0);
            float notch = in1((v - 954.0) * -0.866) * rows(p.y, 340.0, 387.0) * in1(p.x - 1130.0);
            col = mix(col, body, inside * (1.0 - max(max(seam, band), notch)));
        }
    }

    /* the rev band */
    if (p.x > 1155.0 && p.x < 1640.0 && p.y > 40.0 && p.y < 660.0) {
        float t = p.x - (${f(TACH.u)} - K * p.y);                      /* from the band's left contour */
        float py = ${f(TACH.y0)} - ${f(TACH.step * 8)} * u_rpm;                /* the pointer's row */
        float run = rows(p.y, ${f(TACH.top)}, 622.0);
        float above = in1(py - 11.0 - p.y), below = in1(p.y - py - 6.0);
        /* the frame's fragments at its top left */
        col = mix(col, ${c3(47, 10, 9)}, rows(p.y, 111.0, 123.0) * in1(p.x - 1263.0) * (1.0 - 0.55 * in1(p.x - 1391.0)) * (1.0 - smoothstep(1391.0, 1450.0, p.x)));
        col = mix(col, ${c3(47, 10, 9)}, in1(1.6 - abs(v - 1326.5) * 0.866) * rows(p.y, 44.0, 112.0) * smoothstep(40.0, 100.0, p.y));
        col = mix(col, ${c3(52, 11, 9)}, in1(1.3 - abs(v - 1320.0) * 0.866) * rows(p.y, 318.0, 384.0) * (1.0 - smoothstep(330.0, 388.0, p.y)));
        /* its left edge: a copper double line, and a red one down to the pointer */
        float cu = max(in1(2.4 - abs(t - 4.0) * 0.866), in1(2.4 - abs(t - 10.6) * 0.866));
        col = mix(col, mix(${c3(92, 31, 8)}, ${c3(62, 24, 7)}, smoothstep(560.0, 622.0, p.y)), max(cu, 0.62 * in1(6.0 - abs(t - 7.3) * 0.866)) * run);
        col = mix(col, ${c3(82, 19, 15)}, in1(2.4 - abs(t - 20.5) * 0.866) * run * above);
        /* unlit, lit */
        col = mix(col, ${c3(31, 14, 14)}, span(t, 28.0, 114.0) * rows(p.y, ${f(TACH.top)}, 622.0) * above);
        float deep = clamp((p.y - py - 14.0) / max(620.0 - py - 14.0, 40.0), 0.0, 1.0);
        vec3 lit = mix(${c3(232, 60, 53)}, ${c3(128, 32, 27)}, deep);
        col = mix(col, lit, span(t, 21.0, 149.0) * below * in1(622.0 - p.y));
        col = mix(col, lit * 0.66, span(t, 149.0, 169.0) * below * in1(622.0 - p.y));
        col = mix(col, lit * 0.84, span(t, 157.0, 166.0) * below * in1(622.0 - p.y));
        /* the scale's ticks and the red edge above the pointer */
        float row = clamp(floor((${f(TACH.y0)} - p.y) / ${f(TACH.step)} + 0.5), 0.0, 8.0);
        col = mix(col, ${c3(84, 17, 14)}, in1(2.8 - abs(p.y - (${f(TACH.y0)} - ${f(TACH.step)} * row))) * span(t, 124.0, 149.0) * above);
        vec3 edge = mix(${c3(240, 64, 56)}, ${c3(142, 35, 30)}, smoothstep(0.0, 130.0, py - p.y));
        col = mix(col, edge, in1(5.6 - abs(t - 162.0) * 0.866) * rows(p.y, ${f(TACH.top)}, py - 4.0));
        /* the shift marks: yellow, then red */
        float n = (p.y - 154.0) / 9.75;
        float mark = in1(2.7 - abs(t - 146.0 - (fract(n) - 0.5) * 3.0) * 0.866) * in1(min(fract(n), 1.0 - fract(n)) * 9.75 - 0.9) * rows(p.y, 154.0, 232.0) * above;
        col = mix(col, p.y > 193.0 ? ${c3(196, 184, 44)} : ${c3(190, 26, 18)}, mark);
        /* the pointer */
        float bar = in1(6.0 - abs(p.y - py)) * span(t, 17.0, 168.0);
        col = mix(col, vec3(0.0), in1(11.0 - abs(p.y - py + 5.0)) * span(t, 17.0, 150.0) * (1.0 - bar) * (1.0 - below));
        col = mix(col, mix(${c3(176, 181, 182)}, ${c3(112, 117, 117)}, abs(p.y - py + 1.0) / 6.5), bar);
        /* the foot */
        col = mix(col, ${c3(140, 35, 30)}, rows(p.y, 624.0, 633.0) * in1(p.x - 1163.0) * in1((147.0 + 20.0 - t) * 0.866));
        col = mix(col, mix(${c3(66, 15, 12)}, ${c3(122, 30, 26)}, smoothstep(1296.0, 1312.0, p.x)), rows(p.y, 642.0, 656.0) * in1(p.x - 1163.0) * in1((175.0 - t) * 0.866));
        col = mix(col, ${c3(60, 13, 11)}, in1(1.0 - abs(p.y - 632.0)) * in1(p.x - 1320.0) * (1.0 - smoothstep(1330.0, 1410.0, p.x)));
    }

    /* oil temperature and fuel */
    if (p.x > 1530.0 && p.x < 1810.0 && p.y > 422.0 && p.y < 620.0) {
        float lean = (612.0 - p.y) * ${f(MINI.k)};
        float fuel = step(${f((MINI.oilX + MINI.fuelX) / 2 + 12)}, p.x - lean);
        float t = p.x - lean - mix(${f(MINI.oilX)}, ${f(MINI.fuelX)}, fuel);
        float yb = mix(612.0, 608.0, fuel), yt = mix(430.0, 424.0, fuel);
        float val = mix(u_aux.x, u_aux.y, fuel);
        float vy = val < 0.0 ? 700.0 : mix(${f(MINI.oil0)} - ${f(MINI.oilSpan)} * val, ${f(MINI.fuel0)} - ${f(MINI.fuelSpan)} * val, fuel);
        float len = rows(p.y, yt, yb);
        float cell = (yb - p.y) / (yb - yt) * 4.0;                     /* four segments, with hairlines between them */
        float gaps = 1.0 - 0.65 * in1(1.2 - abs(cell - floor(cell + 0.5)) * 45.0) * step(0.5, cell) * step(cell, 3.5);
        float full = in1(p.y - vy);
        vec3 fill = mix(${c3(248, 251, 253)}, ${c3(112, 114, 116)}, clamp((p.y - vy) / max(yb - vy, 30.0), 0.0, 1.0));
        col = mix(col, mix(${c3(57, 61, 65)}, fill, full) * gaps, span(t, mix(-5.5, -7.0, full), mix(5.0, 7.0, full)) * len);
        vec3 zone = ${c3(48, 51, 55)};
        float bottomZone = in1(p.y - yb + 22.0), topZone = in1(yt + 24.0 - p.y) * (1.0 - fuel);
        zone = mix(zone, mix(${c3(22, 82, 156)}, ${c3(140, 16, 16)}, fuel), bottomZone);
        zone = mix(zone, ${c3(140, 16, 16)}, topZone);
        col = mix(col, zone * mix(gaps, 1.0, max(bottomZone, topZone)), span(t, 9.0, 18.0) * len);
    }

    /* the labels of both */
    if (p.x >= ${f(RT.x)} && p.x < ${f(RT.x + DIAL_W)} && p.y >= ${f(RT.y)} && p.y < 640.0) {
        float r = texture2D(u_sheetR, (p - vec2(${f(RT.x)}, ${f(RT.y)})) / vec2(${f(DIAL_W)}, ${f(DIAL_H)})).r;
        if (r > 0.004) {
            float t = u - ${f(TACH.u)};
            vec3 lab = ${c3(116, 123, 126)};
            if (p.y < 114.0) lab = ${c3(58, 44, 44)};
            else if (t < 262.0) {
                /* the nearer the pointer, the brighter; the one at the pointer white */
                float row = clamp(floor((${f(TACH.y0)} - p.y) / ${f(TACH.step)} + 0.5), 0.0, 8.0);
                float d = abs(row - u_rpm * 8.0);
                lab = mix(${c3(132, 94, 94)}, ${c3(82, 60, 60)}, smoothstep(0.8, 4.0, d));
                lab = mix(${c3(236, 238, 238)}, lab, smoothstep(0.35, 0.65, d));
            } else if (p.x > 1500.0 && p.x < 1545.0 && p.y > 550.0 && p.y < 580.0) lab = ${c3(84, 90, 92)};
            else if (p.x > 1650.0 && p.x < 1700.0 && p.y > 542.0 && p.y < 575.0) lab = ${c3(170, 175, 178)};
            col = mix(col, lab, r);
        }
    }

    float open = max(winOpen(p, u_holdWin, ${f(H.fade)}), winOpen(p, u_parkWin, ${f(PK.fade)}));
    if (u_strip < 0.5 && p.y >= ${f(C.CAR.stripY)}) open = 1.0;

    gl_FragColor = vec4(col * u_bright, (1.0 - open) * u_alive);
}
`;
}

function motion(rpm) { return { road: { u_rpm: [rpmToS(rpm)] } }; }
function fmtTime(mins) {
    if (!num(mins) || mins < 0) return '--';
    const h = Math.floor(mins / 60), m = Math.round(mins % 60);
    return h > 0 ? (h + 'h ' + (m < 10 ? '0' : '') + m + 'm') : (m + ' min');
}

/** The gear as it is shown: P, R, N, D, or D, S or M with the gear's number. */
function gearText(t) {
    if (t.stage !== 'D') return t.stage || 'P';
    return (t.program === 'M' || t.program === 'S' ? t.program : 'D') + (num(t.gear) && t.gear > 0 ? String(t.gear) : '');
}

/** The sport displays: two bands (mt_light_shaders.js sport), their units over them. */
function sportPage(g, ctx) {
    const { U, TX, bright, lblCol } = ctx, B = Sport.BANDS, frac = (v, max) => Math.round(clamp((num(v) ? v : 0) / max, 0, 1) * 1000) / 1000;
    const cvMax = g.cvMax || 250, nmMax = g.nmMax || 500, a = Sport.stepOf(cvMax), b = Sport.stepOf(nmMax), k = 0.9;
    U.sport = { u_bright: [bright], u_frac: [frac(g.cv, cvMax), frac(g.nm, nmMax)], u_scale: [a, cvMax / a, b, nmMax / b] };
    ['CV', 'Nm'].forEach((s, i) => { TX['setup' + i] = { text: s, color: lblCol, scale: k, px: Math.round(B.x[i] + (B.foot - 5 - B.label) * SLOPE + (B.w - F.width(F.lbl, s, 22 * k, 0.3)) / 2), y: B.label }; });
}
/**
 * What stands under the car: what is open, else ALL GOOD while it stands still (not with a Check Control message active), DRIVE on the way.
 * doors: { mask (1 the driver's side, 2 the passenger's), lids (the names the car has for an open boot or bonnet), fresh: just opened }.
 */
function carState(t, doors, warned) {
    const d = doors || {}, m = d.mask || 0, lids = d.lids || [], hood = lids.some((k) => /bonnet|hood|heck.?front|front|^bn|BN$/i.test(k)), still = num(t.speed) && t.speed < 1;
    const open = m === 3 ? 'BOTH DOORS OPEN' : m === 1 ? 'DRIVER\'S DOOR OPEN' : m === 2 ? 'PASSENGER DOOR OPEN' : lids.length ? (hood && lids.length > 1 ? 'BOOT, BONNET OPEN' : hood ? 'BONNET OPEN' : 'BOOT OPEN') : '';
    return { text: open || (still ? (warned ? 'CHECK MESSAGES' : 'ALL GOOD') : num(t.speed) ? 'DRIVE' : ''), alert: !!open || (still && !!warned), blink: !!open, mask: m, fullMask: d.fullMask === undefined ? m : d.fullMask, fresh: d.fresh === true, still };
}
/** The word as a text; mt_picture.js brings it in once the car stands (level: how much of it is there). */
const WORD = { color: [0.66, 0.88, 1], alert: [1, 0.66, 0.30] };
function carWord(text, level, bright, alert) {
    const c = (alert ? WORD.alert : WORD.color).map((v) => clamp(v * bright, 0, 1));
    return { carWord: { text: level > 0 ? text : '', color: c.concat([Math.round(level * 100) / 100]) } };
}
/** A line for the music page: what its face lacks left out, in full where it has the room, else smaller, else cut. */
function songLine(s, cap, room, spacing) {
    let x = String(s || '');
    if (!F.covers(F.song, x)) x = x.split('').map((c) => (F.covers(F.song, c) ? c : F.covers(F.song, c.normalize('NFD')[0]) ? c.normalize('NFD')[0] : '')).join('').replace(/\s+/g, ' ').replace(/\(\s*\)|\[\s*\]/g, '').trim();
    const w = (t) => F.width(F.song, t, cap, spacing);
    // (first without what stands in brackets at its end: "[Radio Edit]", "(feat. ...)")
    for (let y = x; w(y) > room * 1.18;) { y = y.replace(/\s*[([][^()[\]]*[)\]]\s*$/, ''); if (!y || y === x) break; x = y; }
    if (w(x) <= room) return { text: x, scale: 1 };
    const scale = Math.max(0.84, Math.floor(room / w(x) * 100) / 100);
    if (w(x) * scale <= room && x.length <= 64) return { text: x, scale };
    while (x.length > 1 && (w(x + '\u2026') * scale > room || x.length > 62)) x = x.slice(0, -1);
    return { text: x.replace(/[\s,;(\-\u2013]+$/, '') + '\u2026', scale };
}
const clockOf = (ms) => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60); return (m >= 60 ? Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2) : m) + ':' + ('0' + s % 60).slice(-2); };
/** The song's lines and its bar; its picture is sent by mt_picture.js, which says how much of the page is there (song.show). */
function songText(song, bright, rgba, look) {
    const white = rgba([0.97, 0.98, 1], bright), grey = rgba([0.74, 0.77, 0.82], bright), dim = rgba([0.66, 0.69, 0.74], bright);
    if (!song) return { songTitle: { text: '', color: white }, songArtist: { text: '', color: grey }, songAt: { text: '', color: dim }, songOf: { text: '', color: dim } };
    if (look) {      // ID7's: smaller, in its own place
        const at = (s, cap, own, room, sp, color, px, y) => { const l = songLine(s, cap, room, sp); return { text: l.text, scale: Math.round(l.scale * cap / own * 1000) / 1000, color, px, y }; }, end = look.x + look.size;
        return { songTitle: at(song.title || song.artist, look.titleCap, 24, look.room, 0.1, white, look.cx, look.title), songArtist: at(song.title ? song.artist : '', look.artistCap, 18, look.room - 20, 0.2, grey, look.cx, look.artist),
            songAt: !look.timeCap ? { text: '', color: dim } : at(num(song.at) ? clockOf(song.at) : '', look.timeCap, 14, 90, 0.3, dim, look.x, look.times), songOf: !look.timeCap ? { text: '', color: dim } : at(num(song.of) ? clockOf(song.of) : '', look.timeCap, 14, 90, 0.3, dim, end, look.times) };
    }
    const line = (s, cap, room, sp, color) => Object.assign(songLine(s, cap, room, sp), { color });
    return { songTitle: line(song.title || song.artist, 24, 456, 0.1, white), songArtist: line(song.title ? song.artist : '', 18, 430, 0.2, grey),
        songAt: { text: num(song.at) ? clockOf(song.at) : '', color: dim }, songOf: { text: num(song.of) ? clockOf(song.of) : '', color: dim } };
}
function songPage(m, ctx) {
    const { U, TX, bright, rgba } = ctx;
    Object.assign(TX, songText(null, bright, rgba));
    if (m && m.song) U.music = { u_bright: [bright], song: m.song, art: m.art, texts: (s) => songText(s, bright, rgba, ctx.look) };
}

/**
 * ID8's own bottom row, over BMW's (setting bar8): the clock, the range, the sign, three slanted fields (the driving mode, what drives it, an empty
 * one) or the street, the temperature. The gear is BMW's own, left as it is (C.CAR.gearBlock). Clear of BMW's seat-belt light, which the cluster draws over everything (x 587-626).
 */
/** The place of the grey M at the bottom left (setting mMark). */
const MARK = { x: 88, y: 595, w: 176, h: 54 };
const BAR = {
    y: 646, top: 660, h: 52, slope: 0.62, fields: [797, 985, 1096, 1162], gap: 7,
    pump: { x: 330, y: 687 }, sign: { cx: 690, cy: 687, r: 28 }, flake: { x: 1668, y: 687 }, tempEnd: 1862, mid: 994,
    box: { x: 906, y: 512, w: 172, h: 58, r: 13, scale: 0.86 },      // (its layer's place; drawn this much smaller about its middle)
};
const CRUISE = { green: [0.30, 0.86, 0.36], orange: [1, 0.60, 0.16], grey: [0.66, 0.70, 0.75] };
const MODE_WORDS = { ecopro: 'ECO PRO', comfort: 'COMFORT', comfortplus: 'COMFORT+', sport: 'SPORT', sportind: 'INDIVIDUAL', sportplus: 'SPORT+', adaptive: 'ADAPTIVE' };
const modeWord = (m) => MODE_WORDS[m] || '';
function bar8(input, ctx) {
    const { U, TX, show, bright, rgba, get, t } = ctx, kind = get('bar8') || 'mode', white = rgba([0.95, 0.96, 0.98], bright), soft = rgba([0.68, 0.71, 0.76], bright);
    show.bar = kind !== 'bmw';
    show.mark = get('mMark') !== false;
    show.badgeSize = get('badgeSize') || '100'; show.badgeStyle = get('badgeStyle') || 'grey';
    show.nativeRight = get('tempEdge') !== 'grid'; // OEM mode/temperature lie in the protected strip for all modern themes
    show.barNear = !show.nativeRight;
    if (show.nativeRight && !show.bar) show.strip = false;
    const put = (name, text, o) => { TX[name] = Object.assign({ text, color: white }, o); };
    if (show.bar) {
        const c = Fm.clock(t.clock, get('clock24') !== false), r = num(t.rangeKm) ? Fm.int(t.rangeKm) : Fm.DASH, o = Fm.outside(t.outside), street = kind === 'street' && t.street ? songLine(t.street, 21, 410, 0.2) : null;
        put('barClock', c);
        put('barPeriod', get('clock24') === false && t.clock && num(t.clock.h) ? (t.clock.h < 12 ? 'am' : 'pm') : '', { color: soft, px: Math.round(128 + F.width(F.bar, c, 24, 0) + 6) });
        put('barRange', r);
        put('barRangeUnit', 'km', { color: soft, px: Math.round(372 + F.width(F.bar, r, 24, 0) + 6) });
        const uw = F.width(F.lbl, '\u00b0C', 17, 0), tw = F.width(F.bar, o, 24, 0), tx = Math.round(BAR.tempEnd - uw - 6 - tw);
        put('barTemp', show.nativeRight ? '' : o, { px: tx });
        put('barTempUnit', show.nativeRight ? '' : '\u00b0C', { color: soft, px: Math.round(BAR.tempEnd - uw) });
        const fields = kind === 'mode' || (kind === 'street' && !street), q = BAR.fields, mid = (i) => Math.round((q[i] + q[i + 1] - BAR.gap) / 2 - BAR.slope * BAR.h / 2);
        const fit = (s, room, cap) => Math.min(1, Math.floor(room / Math.max(1, F.width(F.lbl, s, cap, 0.4)) * 100) / 100);
        const word = modeWord(input.mode), tag = { rwd: 'RWD', xdrive: 'xDRIVE', awd: '4WD', none: '' }[get('barTag') || 'rwd'] || '';
        put('barMode', fields && !show.nativeRight ? word : '', { px: mid(0), scale: fit(word, q[1] - q[0] - 48, 19) });
        put('barTag', fields ? tag : '', { px: mid(1), scale: fit(tag || ' ', q[2] - q[1] - 46, 19) });
        if (street) put('barStreet', street.text, { px: BAR.mid, scale: street.scale });
        const cold = num(t.outside) && t.outside <= 3 ? 1 : 0;
        U.bar = { u_bright: [bright], u_fields: [fields ? (show.nativeRight ? (tag ? 2 : 0) : 1) : 0], u_cold: [show.nativeRight ? 0 : cold, tx - 26] };
    }
    // the cruise control, else the limiter: green or orange while it holds, grey while it waits
    const a = input.acc && input.acc.state > 0 ? input.acc : null, l = input.lim && input.lim.state > 0 ? input.lim : null, x = a || l;
    U.sign8 = num(input.sign && input.sign.level) ? input.sign.level : 1;
    U.cruise = x ? { on: true, lim: !a, live: x.state === 2, set: num(x.set) && x.set > 0 ? String(Math.round(x.set)) : '--', bars: a ? Math.max(0, Math.min(4, a.bars || 0)) : 0, bright } : { on: false, bright };
}

function applyView(input, ctx) {
    const U = ctx.U, TX = ctx.TX, show = ctx.show, bright = ctx.bright, pal = ctx.pal, rgba = ctx.rgba;
    const isRoad = input.theme === 'mroad';
    show.road = isRoad;
    const t = input.t || {}, get = input.get || (() => undefined);
    const speedRaw = num(t.speed) ? t.speed * (1 + (Number(get('speedCal')) || 0) / 100) : null;
    const rpmVal = num(input.rpm) ? input.rpm : 0;
    const oilNorm = num(t.oil) ? clamp((t.oil - 50) / 100, 0, 1) : -1;
    const tankL = Number(get('tankLitres')) || 59;
    const fuelNorm = num(t.fuelL) ? clamp(t.fuelL / tankL, 0, 1) : -1;
    const bcMode = get('bcMode') || 'mtrack';
    const bcPage = (bcMode === 'mtrack' && input.bc && input.bc.page) ? input.bc.page : 'indiv';
    const PAGE_IDX = { indiv: 0, map: 0, music: 0, car: 0, sport: 0, trip: 1, range: 2, dist: 3, temps: 4, setup: 4 };
    const pageIdx = PAGE_IDX[bcPage] !== undefined ? PAGE_IDX[bcPage] : 0;
    const isTyres = (bcPage === 'indiv');
    show.car = isRoad && bcPage === 'car';           // the car, driving in (mt_drive.js)
    show.map = isRoad && bcPage === 'map';           // the phone's map in the wing (mt_picture.js); the lines below while there is none
    show.music = isRoad && bcPage === 'music';       // the song that plays (mt_music.js)
    show.sport = isRoad && bcPage === 'sport';       // power and torque (mt_sport.js)
    const bgU = U.bg || {};

    U.road = {
        u_bright: [bright],
        u_base: bgU.u_base || [0, 0, 0],
        u_holdWin: bgU.u_holdWin || [0, 0, 0, 0],
        u_parkWin: bgU.u_parkWin || [0, 0, 0, 0],
        u_sign: bgU.u_sign || [0, 0],
        u_strip: bgU.u_strip || [1],
        u_rpm: [rpmToS(rpmVal)],
        u_aux: [oilNorm, fuelNorm, 7000 / 8000, 6400 / 8000],
        u_wheels: bgU.u_wheels || [1, 1, 1, 1],
        u_left: [isTyres ? 0 : (bcPage === 'temps' ? 2 : 1), 0, 0, pageIdx],
        u_warn: [isRoad && bgU.u_msg ? bgU.u_msg[2] : 0, 960],
        u_src: strings([], 10),
    };
    // (nothing for layers that do not show; the song has its place in ID7 too)
    if (!isRoad) { delete U.road; show.music = show.song7 === true; songPage(show.music ? input.music : null, { U, TX, bright, rgba, look: LOOK7 }); return; }

    const valCol = rgba(pal.value, bright);
    const lblCol = rgba(pal.label, bright * 0.74);
    const hdrCol = rgba([0.55, 0.80, 1.0], bright * 0.96);
    const keep = { limit: 1, mode: 1, range: 1, rangeUnit: 1, clock: 1, period: 1, msg: 1, temp: 1, tempUnit: 1 };
    if (!isTyres) keep.title1 = keep.setup0 = keep.setup1 = keep.setup2 = keep.setup3 = keep.odoValue = keep.r1Value = keep.r2Value = keep.title2 = 1;
    Object.keys(TX).forEach((k) => { if (!keep[k] && TX[k]) TX[k].text = ''; });

    // (BMW's bottom row left clear: the message stands beside the triangle, not under it)
    if (TX.msg && TX.msg.text && show.strip === false) U.road.u_warn[1] = Math.round(960 - F.width(F.lbl, TX.msg.text, C.PANELS.message.cap, 0.4) * TX.msg.scale / 2 - 40);
    const gStr = gearText(t);
    // the gear and the speed: figures of the wide face, drawn by the shader
    const spStr = num(speedRaw) ? String(Math.round(speedRaw)).slice(0, 3) : '--';
    const figures = [layout(gStr, 992, 289, 107, 'center', 0.14, true), layout(spStr, 990, 441, 50, 'center', 0.26)];
    TX.unit2 = { text: 'km/h', color: rgba([0.22, 0.25, 0.30], bright), scale: 1.16, px: 1104, y: 487 };

    if (isTyres) {
        const tp = t.tyreP || {}, tt = t.tyreT || {};
        const fmtP = (v) => (num(v) ? clamp(v, 0, 9.9).toFixed(1) : '--'), fmtT = (v) => (num(v) ? String(clamp(Math.round(v), -99, 999)) : '--');
        [['FL', 0, 0], ['FR', 1, 0], ['RL', 0, 1], ['RR', 1, 1]].forEach((w) => {
            const y = w[2] ? 198 : 0;
            figures.push(layout(fmtP(tp[w[0]]), w[1] ? 623 : 377, 244 + y, 20, w[1] ? 'left' : 'right', 0.13),
                layout(fmtT(tt[w[0]]), w[1] ? 623 : 378, 283 + y, 16, w[1] ? 'left' : 'right', 0.16));
        });
    } else {
        const consStr = num(t.consumption) ? t.consumption.toFixed(1) + ' l/100' : '--';
        const avgStr  = num(t.avgSpeed) ? Math.round(t.avgSpeed) + ' km/h' : '--';
        const tripStr = num(t.tripKm) ? (t.tripKm < 100 ? t.tripKm.toFixed(1) : Math.round(t.tripKm)) + ' km' : '--';
        const timeStr = fmtTime(t.tripMin);
        const rngStr  = num(t.rangeKm) ? Math.round(t.rangeKm) + ' km' : '--';
        const fuelStr = num(t.fuelL) ? Math.round(t.fuelL) + ' L' : '--';
        const oilStr  = num(t.oil) ? Math.round(t.oil) + ' \u00b0C' : '--';
        const coolStr = num(t.coolant) ? Math.round(t.coolant) + ' \u00b0C' : '--';
        const bstStr  = num(t.boost) ? t.boost.toFixed(2) + ' bar' : '--';
        const outStr  = Fm.outside(t.outside) + ' \u00b0C';
        const none = ['', ''];
        let header = 'TRIP', rows = [['Consumption', consStr], ['Avg. speed', avgStr], ['Distance', tripStr], ['Driving time', timeStr]];
        if (bcPage === 'range') { header = 'RANGE'; rows = [['Range', rngStr], ['Fuel', fuelStr], ['Consumption', consStr], ['Outside temp.', outStr]]; }
        else if (bcPage === 'dist') { header = 'DISTANCE'; rows = [['Distance', tripStr], ['Driving time', timeStr], ['Avg. speed', avgStr], ['Range', rngStr]]; }
        else if (bcPage === 'temps') { header = 'ENGINE'; rows = [['Coolant temp.', coolStr], ['Oil temp.', oilStr], ['Turbo boost', bstStr], ['Outside temp.', outStr]]; }
        else if (bcPage === 'car') { header = 'OVERVIEW'; rows = [none, none, none, none]; }
        else if (bcPage === 'music') { header = 'MUSIC'; rows = (input.music && input.music.deaf ? ['No player answers', 'See BC widgets'] : ['Nothing playing', 'Start the music']).map((x) => [x, '']).concat([none, none]); }
        else if (bcPage === 'sport') { header = 'SPORT DISPLAY'; rows = [none, none, none, none]; }
        else if (bcPage === 'map') { header = 'MAP'; rows = [['No map', ''], ['Start CarPlay', ''], none, none]; }
        else if (bcPage === 'setup') { header = 'SETUP'; rows = [['Mode', String(input.mode || 'COMFORT').toUpperCase()], ['Gear', gStr], ['Oil temp.', oilStr], ['Fuel', fuelStr]]; }
        TX.title1 = { text: header, color: hdrCol, scale: 1.15, px: 334, y: 226 };
        const ys = [292, 358, 424, 490], valNames = ['odoValue', 'r1Value', 'r2Value', 'title2'];
        for (let i = 0; i < 4; i++) {
            TX['setup' + i] = { text: rows[i][0], color: lblCol, scale: 0.90, px: 318, y: ys[i] };
            TX[valNames[i]] = { text: rows[i][1], color: valCol, scale: 1.04, px: 556, y: ys[i] };
        }
        if (show.sport) sportPage(input.sport || {}, { U, TX, bright, lblCol });
    }
    U.word = carState(t, input.doors, input.warned);
    songPage(show.music || show.map ? input.music : null, { U, TX, bright, rgba });
    U.road.u_src = strings(figures, 10);
    bar8(input, { U, TX, show, bright, rgba, get, t });
    if (TX.limit && TX.limit.text) {
        const S = show.bar ? BAR.sign : SIGN_POS, lScale = Math.round((TX.limit.text.length >= 3 ? 0.80 : 0.96) * S.r / SIGN_POS.r * 100) / 100, seen = num(input.sign && input.sign.level) ? input.sign.level : 1;
        TX.limit = Object.assign({}, TX.limit, { px: S.cx, y: Math.round(S.cy + (25 * lScale) / 2), scale: lScale, color: TX.limit.color.slice(0, 3).concat([seen]) });
    }
}

module.exports = { strings, fmtTime, bar8, modeWord, songWords: songPage, songLine, clamp, MARK, atlas, layout, carWord, carState, BAR, CRUISE, WORD, TACH, MINI, CELL, L, RT, SIGN_POS, SLOPE, SPLIT, DIAL_W, DIAL_H, dialSheet, roadShader, motion, applyView, rpmToS, gearText };
