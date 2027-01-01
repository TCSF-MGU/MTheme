'use strict';
/**
 * mt_back.js - what lies under everything: the themes' own pictures (mt_back_art.js), drawn by one layer that shows the one or the other. Pure, Node 8.
 *
 * Up to 0.14.0 this was an image whose pixels were sent anew at every change: 2 MB from one theme to the other, for which the display stood still. Now all of the pictures
 * are with the display from the start, and what changes is a few numbers: which one, how bright, and where it is see-through.
 *
 *   of(o)              the numbers for { tile, bright, base, mark, open, cut, win, sign }; the same names as the shader's uniforms
 *   alpha(u, x, y)     how solid it is at a place of the panel (0..1): the shader's own sum in words of ours, for the tests
 *   shader()           its fragment shader; texture `u_pics`
 */
const C = require('./mt_config');
const Art = require('./mt_back_art');
const Road = require('./mt_road');
const { WING, HOST } = require('./mt_map');
const { PLUS, CURVE, at, HOSTS } = require('./mt_plus');

const W = C.CAR.doorWindow, GEAR = C.CAR.gearBlock, G = C.CAR.signWindow, M = Road.MARK, CUT = { none: 0, bar: 1, car: 2 };
/** The message bar's cut in ID8: under the panel's lower edge, and short of the rev band's foot. */
const BAR8 = { y: 598, right: 1158 };
const f = (x) => { const s = Number(x).toFixed(5); return s.indexOf('.') < 0 ? s + '.0' : s; };
const clamp = (v) => Math.max(0, Math.min(1, v));
const TOP = { x: W.top.x, y: W.top.y, w: W.top.w, h: W.bottom.y + 2 * W.fade - W.top.y }, LOW = { x: W.bottom.x, y: W.bottom.y, w: W.bottom.w, h: 999 };

/** The pictures in the first texture; the rest are in a second one (cluster-render's have 2048 rows at the most). */
const FIRST = 3;
/** Where the picture is open for the map (u_see.y): 1 ID8's wing, 2 the inside of ID8+'s bands, 3 of ID8.5's. */
const OPEN = { mroad: 1, mplus: 2, m85: 3 }, INSIDE = { 2: { c: PLUS.thin, top: PLUS.top + 5, foot: PLUS.bottom - 9 }, 3: { c: CURVE.inner, top: CURVE.top + 6, foot: CURVE.bottom - 6 } };
/** win: up to four windows onto BMW's symbols, [x, y, w, h, soft edge]; sign: the one for its speed limit; cut: 'none' 'bar' 'car'; road: ID8's own place for it. */
function of(o) {
    const w = [], s = [];
    for (let i = 0; i < 4; i++) { const r = o.win && o.win[i]; w.push(...(r ? r.slice(0, 4) : [0, 0, 0, 0])); s.push(r ? Math.max(1, r[4]) : 0); }
    const h = HOSTS[o.theme] || HOST;
    return { u_model: require('./mt_badge').code(o.style || 'grey'), u_mapBounds: [h.x,h.y,h.x+h.w,h.y+h.h], u_pic: [o.tile], u_bright: [o.bright], u_base: o.base.slice(0, 3), u_see: [o.mark ? 1 : 0, o.open ? OPEN[o.theme] || 1 : 0, o.sign ? 1 : 0], u_cut: [CUT[o.cut] || 0, o.road ? BAR8.right : W.bottom.x + W.bottom.w, o.road ? BAR8.y : W.bar.y], u_win: w, u_soft: s };
}
function alpha(u, x, y) {
    const out = (r) => Math.max(r.x - x, x - r.x - r.w, r.y - y, y - r.y - r.h);
    let a = 1;
    const g = INSIDE[u.u_see[1]];
    if (g) { const q = Math.min(x, C.PANEL.w - x); a = Math.min(a, 1 - Math.min(clamp((q - at(g.c, y)) * 0.88 - 1), clamp(y - g.top), clamp(g.foot - y))); }
    if (u.u_see[1] === 1 && y < WING.h - 2.7) a = Math.min(a, clamp(x + 0.5 - (WING.edge - WING.slope * y)));
    const b = u.u_mapBounds;
    if (b && (x < b[0] || y < b[1] || x >= b[2] || y >= b[3])) a = 1;
    for (let i = 0; i < 4; i++) if (u.u_soft[i] > 0) { const r = { x: u.u_win[i * 4], y: u.u_win[i * 4 + 1], w: u.u_win[i * 4 + 2], h: u.u_win[i * 4 + 3] }; a = Math.min(a, clamp(1 + out(r) / u.u_soft[i])); }
    if (u.u_see[2] > 0.5) a = Math.min(a, clamp((Math.hypot(x - G.cx, y - G.cy) - G.r + G.fade) / G.fade));
    if (u.u_cut[0] > 1.5) a = Math.min(a, clamp(1 + out(TOP) / W.fade), clamp(1 + out(LOW) / W.fade));
    else if (u.u_cut[0] > 0.5) {
        // from the upper edge of its bright lip down, whose ends slope
        const s = Math.max(0, Math.abs(x - W.bar.cx) - W.bar.half), b = Math.min(s, 35);
        a = Math.min(a, Math.max(clamp(1 + Math.max(W.bottom.x - x, x - u.u_cut[1]) / W.fade), clamp(0.5 - (y - u.u_cut[2] - 0.0085 * b * b - 0.6 * (s - b)) / 2)));
    }
    return a;
}
/**
 * The two M marks, drawn by the shader itself with edges one pixel wide: in the pictures, which have three pixels for the panel's four, they looked out of focus.
 * TOP_M: the coloured one's middle in each picture that has it (px); its strokes' upright edges stand on whole pixels. The grey one is Road.MARK's.
 */
const TOP_M = { x: 960, y: { id7: 102, id8plus: 80, id85: 58 }, h: 24 }, GREY = { x: [99, 112, 125], y0: 607, y1: 637, w: 10, line: [[141, 636], [157, 609], [163, 609], [163, 634], [177, 609], [181, 609], [181, 636]] };
const marks = () => {
    const at = Art.tiles.map((n, i) => (TOP_M.y[n] ? `u_pic > ${f(i - 0.5)} && u_pic < ${f(i + 0.5)} ? ${f(TOP_M.y[n])} : ` : '')).join('') + '-99.0', L = GREY.line, h = GREY.y1 - GREY.y0, k = Road.SLOPE, n = Math.sqrt(1 + k * k);
    return { fs: `float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
/* z: px from the middle. Three leaning stripes, and an M whose left strokes lean as they do */
vec3 markTop(vec2 z) {
    float s = z.x + 0.74 * (z.y + 12.0), rows = clamp(12.5 - abs(z.y), 0.0, 1.0), y = (z.y + 12.0) / 24.0;
    vec3 c = mix(mix(vec3(0.14, 0.66, 0.96), vec3(0.09, 0.23, 0.62), clamp((s + 11.2) * 0.8 + 0.5, 0.0, 1.0)), vec3(0.92, 0.12, 0.16), clamp((s + 2.3) * 0.8 + 0.5, 0.0, 1.0));
    c = min(c * (0.80 + 0.28 * exp(-pow((y - 0.28) / 0.32, 2.0)) + 0.08 * (1.0 - smoothstep(0.0, 0.18, y))), 1.0) * clamp(0.5 - max(-20.0 - s, s - 6.6) * 0.8, 0.0, 1.0);
    vec2 lean = clamp(vec2(5.3 - abs(s - 12.7), 5.3 - abs(s - 32.7)) * 0.8 + 0.5, 0.0, 1.0), up = clamp(vec2(5.0 - abs(z.x - 13.5), 5.0 - abs(z.x - 33.5)), 0.0, 1.0);
    float chrome = mix(0.96, 0.66, smoothstep(0.18, 0.76, y)) + 0.22 * exp(-pow((y - 0.22) / 0.22, 2.0)) + 0.14 * smoothstep(0.76, 1.0, y);
    return mix(c, min(vec3(0.88, 0.91, 0.96) * chrome, 1.0), max(max(lean.x, lean.y), max(up.x, up.y))) * rows;
}
${require('./mt_badge').shader}
float markLow(vec2 p) {
    float s = p.x - ${f(k)} * (${f(GREY.y1)} - p.y), d = min(abs(s - ${f(GREY.x[0] + GREY.w / 2)}), min(abs(s - ${f(GREY.x[1] + GREY.w / 2)}), abs(s - ${f(GREY.x[2] + GREY.w / 2)})));
    float m = ${L.slice(1).reduce((q, b, i) => { const v = (e) => 'vec2(' + e.map(f).join(', ') + ')', t = `seg(p, ${v(L[i])}, ${v(b)})`; return q ? `min(${q}, ${t})` : t; }, '')};
    return max(clamp(0.5 - (d - ${f(GREY.w / 2)}) * ${f(1 / n)}, 0.0, 1.0) * clamp(${f(h / 2 + 0.5)} - abs(p.y - ${f((GREY.y0 + GREY.y1) / 2)}), 0.0, 1.0), clamp(2.5 - m, 0.0, 1.0));
}
`, main: `    float my = p.y - (${at});
    if (abs(p.x - ${f(TOP_M.x)}) < 68.0 && abs(my) < 31.0) c = markTop(vec2(p.x - ${f(TOP_M.x)}, my));
    if (u_pic > ${f(Art.tiles.indexOf('id8') - 0.5)} && u_pic < ${f(Art.tiles.indexOf('id8plus') + 0.5)} && p.x > ${f(M.x - 1.4)} && p.x < ${f(M.x + M.w + 1.4)} && p.y > ${f(M.y - 1.4)} && p.y < ${f(M.y + M.h + 1.4)}) c = u_see.x < 0.5 ? vec3(0.0) : (u_model.x > 0.5 ? modelMark(p) : vec3(0.205, 0.211, 0.219) * markLow(p));
` };
};
const inside = (k) => { const g = INSIDE[k], c = g.c, d = `(p.y - ${f(c.ey)})`; return `1.0 - min(clamp((q - ${f(c.ex)} - ${f(c.a)} * ${d} - ${f(c.b)} * sqrt(${d} * ${d} + ${f(c.r * c.r)})) * 0.88 - 1.0, 0.0, 1.0), min(clamp(p.y - ${f(g.top)}, 0.0, 1.0), clamp(${f(g.foot)} - p.y, 0.0, 1.0)))`; };
const shader = () => `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform vec4 u_rect;
uniform sampler2D u_pics;
uniform sampler2D u_pics2;
uniform float u_pic;
uniform float u_bright;
uniform vec3 u_base;
uniform vec3 u_see;
uniform vec4 u_mapBounds;
uniform vec3 u_cut;
uniform vec4 u_win[4];
uniform vec4 u_soft;
float hole(vec2 p, vec4 r, float soft) { vec2 d = max(r.xy - p, p - r.xy - r.zw); return clamp(1.0 + max(d.x, d.y) / soft, 0.0, 1.0); }
${marks().fs}void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    /* (never into the picture above or below) */
    float at = clamp(p.y * ${f(Art.tile / C.PANEL.h)}, 0.5, ${f(Art.tile - 0.5)});
    vec4 t = u_pic < ${f(FIRST - 0.5)} ? texture2D(u_pics, vec2(p.x / ${f(C.PANEL.w)}, (u_pic * ${f(Art.tile)} + at) / ${f(FIRST * Art.tile)}))
        : texture2D(u_pics2, vec2(p.x / ${f(C.PANEL.w)}, ((u_pic - ${f(FIRST)}) * ${f(Art.tile)} + at) / ${f(Art.h - FIRST * Art.tile)}));
    vec3 c = t.rgb * t.a * t.a;
${marks().main}    float a = 1.0;
    if (u_see.y > 1.5) {
        float q = min(p.x, 1920.0 - p.x);
        a = u_see.y < 2.5 ? ${inside(2)} : ${inside(3)};
    } else if (u_see.y > 0.5 && p.y < ${f(WING.h - 2.7)}) a = clamp(p.x + 0.5 - (${f(WING.edge)} - ${f(WING.slope)} * p.y), 0.0, 1.0);
    vec2 edge = min(p - u_mapBounds.xy, u_mapBounds.zw - p);
    a = max(a, 1.0 - smoothstep(0.0, 6.0, min(edge.x, edge.y)));
    if (u_soft.x > 0.0) a = min(a, hole(p, u_win[0], u_soft.x));
    if (u_soft.y > 0.0) a = min(a, hole(p, u_win[1], u_soft.y));
    if (u_soft.z > 0.0) a = min(a, hole(p, u_win[2], u_soft.z));
    if (u_soft.w > 0.0) a = min(a, hole(p, u_win[3], u_soft.w));
    if (u_see.z > 0.5) a = min(a, clamp((length(p - vec2(${f(G.cx)}, ${f(G.cy)})) - ${f(G.r - G.fade)}) / ${f(G.fade)}, 0.0, 1.0));
    if (u_cut.x > 1.5) a = min(a, min(hole(p, vec4(${[TOP.x, TOP.y, TOP.w, TOP.h].map(f).join(', ')}), ${f(W.fade)}), hole(p, vec4(${[LOW.x, LOW.y, LOW.w, LOW.h].map(f).join(', ')}), ${f(W.fade)})));
    else if (u_cut.x > 0.5) {
        float s = max(0.0, abs(p.x - ${f(W.bar.cx)}) - ${f(W.bar.half)}), b = min(s, 35.0);
        a = min(a, max(clamp(1.0 + max(${f(W.bottom.x)} - p.x, p.x - u_cut.y) / ${f(W.fade)}, 0.0, 1.0), clamp(0.5 - (p.y - u_cut.z - 0.0085 * b * b - 0.6 * (s - b)) / 2.0, 0.0, 1.0)));
    }
    gl_FragColor = vec4(min((c + u_base) * u_bright, 1.0), a);
}
`;
/** Where it may lie: above BMW's bottom row, and (ID7's own row) in it beside BMW's gear, never over that (C.CAR.gearBlock). */
const PLACES = { picture: { x: 0, y: 0, w: C.PANEL.w, h: C.CAR.stripY }, footL: { x: 0, y: C.CAR.stripY, w: GEAR.x - 3, h: C.PANEL.h - C.CAR.stripY }, footR: { x: GEAR.x + GEAR.w + 3, y: C.CAR.stripY, w: C.PANEL.w - GEAR.x - GEAR.w - 3, h: C.PANEL.h - C.CAR.stripY } };

module.exports = { of, alpha, shader, PLACES, TILES: Art.tiles, FIRST, art: Art };
