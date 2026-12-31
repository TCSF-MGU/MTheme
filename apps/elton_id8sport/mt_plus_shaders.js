'use strict';
/**
 * mt_plus_shaders.js - what moves in the themes ID8+ and ID8.5 (mt_plus.js), each part over its own rect, see-through elsewhere, with one texture read a pixel at the most.
 * Panel px throughout. A right part is the left one's mirror image: `q` is the place as the left one has it, `p` where it really is (for the figures). Node 8.
 */
const { GLSL } = require('./mt_light_shaders');
const { PLUS, CURVE, SONG, BARS, LOW } = require('./mt_plus');
const { TEX } = require('./mt_music');
const { HEAD, END, P, OVER, FIGURE, SHAPES, f, c3 } = GLSL;

/** x of a contour at a row, in the shader. */
const edge = (c, y) => `(${f(c.ex)} + ${f(c.a)} * (${y} - ${f(c.ey)}) + ${f(c.b)} * sqrt((${y} - ${f(c.ey)}) * (${y} - ${f(c.ey)}) + ${f(c.r * c.r)}))`;
/** Between two slanted contours, smooth over one px. */
const MID = 'float mid(float x, float l, float r) { return in1((x - l) * 0.88) * in1((r - x) * 0.88); }\n';
/** The nearest of some rows, by comparing with the middles between them. */
const nearest = (rows, set) => rows.map((y, i) => (i ? `if (p.y < ${f((rows[i - 1] + y) / 2)}) { ${set(y, i)} }` : set(y, i))).join('\n    ') + '\n';

/* ---------------- ID8+ ---------------- */
/** A band with its numerals and the small gauge beside its foot (the fuel, the oil). side: 'L' blue, 'R' red. */
const bandPlus = (side) => {
    const L = side === 'L', S = PLUS, G = S.gauge, n = S.numeral.cap;
    return HEAD + `uniform float u_py;
uniform vec2 u_zone;
uniform vec2 u_val;
uniform vec4 u_marks[9];
uniform vec4 u_lab[3];
` + OVER + SHAPES + MID + FIGURE + `void main() {
` + P + `    vec2 q = ${L ? 'p' : 'vec2(1920.0 - p.x, p.y)'};
    float o = ${edge(S.outer, 'p.y')}, t = q.x - o, run = rows(p.y, ${f(S.top)}, ${f(S.bottom)}), yn; vec4 str;
    ${nearest(S.rows, (y, i) => `yn = ${f(y)}; str = u_marks[${i}];`)}
    if (t < -5.0) {
        /* the numerals: white beside the pointer, in the band's colour elsewhere */
        float ink = abs(p.y - yn) < ${f(n / 2 + 3)} ? figure(p, str, yn - ${f(n / 2)}, ${f(n)}) : 0.0;
        over(mix(vec3(1.0), ${L ? c3(128, 164, 244) : c3(240, 132, 138)}, smoothstep(40.0, 60.0, abs(yn - u_py))), ink);
    } else if (t < 106.0) {
        float up = in1(u_py - 9.0 - p.y), low = in1(p.y - u_py - 7.0), h = clamp((p.y - ${f(S.top)}) / ${f(S.bottom - S.top)}, 0.0, 1.0);
        float d0 = ${edge(S.in0, 'p.y')}, d1 = ${edge(S.in1, 'p.y')}, hair = ${edge(S.thin, 'p.y')}, lip = ${edge(S.edge, 'p.y')};
        over(mix(${L ? c3(30, 64, 176) : c3(86, 25, 39)}, ${L ? c3(24, 46, 124) : c3(66, 21, 32)}, h), mid(q.x, d0, d1) * up * run);
        over(mix(${L ? c3(136, 212, 255) : c3(246, 78, 66)}, ${L ? c3(92, 182, 255) : c3(236, 78, 72)}, h), mid(q.x, o, lip) * up * run);
        over(${L ? c3(160, 214, 250) : c3(236, 84, 74)}, in1(1.2 - abs(q.x - hair) * 0.88) * up * run);
        /* a tick beside each numeral, and on the right where amber and red begin */
        over(${L ? c3(140, 180, 246) : c3(236, 92, 88)}, in1(1.4 - abs(p.y - yn)) * mid(t, 18.0, 33.0) * up);
${L ? '' : `        over(${c3(244, 170, 168)}, in1(1.7 - abs(t - 22.0) * 0.88) * rows(p.y, ${f(S.rows[8])}, u_zone.y) * up);
        over(${c3(250, 226, 70)}, in1(1.9 - abs(t - 22.0) * 0.88) * rows(p.y, u_zone.y + 5.0, u_zone.x) * up);
`}        /* lit below the pointer, lightest right under it */
        vec3 lit = mix(${L ? c3(120, 204, 255) : c3(250, 106, 88)}, ${L ? c3(88, 180, 255) : c3(238, 64, 50)}, clamp((p.y - u_py - 8.0) / 24.0, 0.0, 1.0));
        over(lit, mid(t, 0.0, ${f(S.width)} + 14.0 * smoothstep(612.0, 630.0, p.y)) * low * run);
        over(vec3(0.0), in1(9.0 - abs(p.y - u_py + 1.0)) * mid(t, -1.0, 78.0));
        over(vec3(1.0), in1(4.0 - abs(p.y - u_py + 1.0)) * mid(t, 0.0, 76.0));
    }
    /* the small gauge: four pieces, full up to the value, a hairline along it */
    float g = q.x - ${f(G.x)} - ${f(G.slope)} * (p.y - ${f(G.y0)});
    if (p.y > ${f(G.y0 - 2)} && p.y < ${f(G.y1 + 2)} && g > -24.0 && g < 90.0) {
        float len = rows(p.y, ${f(G.y0)}, ${f(G.y1)}), z = (${f(G.y1)} - p.y) / ${f(G.y1 - G.y0)}, cell = z * 4.0, cut = 1.0 - in1(1.6 - abs(cell - floor(cell + 0.5)) * ${f((G.y1 - G.y0) / 4)}) * step(0.4, cell) * step(cell, 3.6);
        float full = u_val.x < 0.0 ? 0.0 : in1((u_val.x - z) * ${f(G.y1 - G.y0)});
        vec3 c = mix(${c3(74, 74, 82)}, ${L ? `mix(${c3(196, 150, 160)}, vec3(1.0), smoothstep(0.0, 0.24, z))` : 'vec3(0.98)'}, full);
        ${L ? `c = mix(c, ${c3(255, 150, 40)}, u_val.y * full);` : ''}
        over(c, mid(g, ${f(-G.half)}, ${f(G.half)}) * len * cut);
        over(${L ? c3(214, 216, 222) : `mix(mix(${c3(110, 190, 250)}, ${c3(222, 224, 230)}, step(0.12, z)), ${c3(240, 90, 96)}, step(0.86, z))`}, mid(g, -17.5, -14.5) * len);
        /* its figures and its symbol */
        float y0 = p.y < 471.0 ? 431.0 : p.y < 553.0 ? 512.0 : 594.0;
        vec4 l = p.y < 471.0 ? u_lab[0] : p.y < 553.0 ? u_lab[1] : u_lab[2];
        if (g > 14.0) over(${c3(224, 226, 232)}, abs(p.y - y0) < 12.0 ? figure(p, l, y0 - 9.5, 19.0) : 0.0);
${L ? `        vec2 e = p - vec2(441.0, 553.0);
        float pump = max(rbox(e, vec2(8.0, 11.0), 1.5), -rbox(e - vec2(0.0, -4.5), vec2(4.8, 3.4), 0.5));
        pump = min(pump, min(rbox(e - vec2(0.0, 12.2), vec2(10.0, 1.2), 0.4), min(min(seg(e, vec2(8.0, -1.0), vec2(12.5, 2.0)), seg(e, vec2(12.5, 2.0), vec2(12.5, 8.0))), min(seg(e, vec2(12.5, 8.0), vec2(16.0, 7.0)), seg(e, vec2(16.0, 7.0), vec2(14.5, -6.0)))) - 1.0));
        float tri = max(-(e.x - 21.0), max(dot(e - vec2(21.0, -4.5), vec2(0.6, -0.8)), dot(e - vec2(21.0, 4.5), vec2(0.6, 0.8))));
        over(${c3(214, 216, 222)}, in1(-min(pump, tri)));
` : `        vec2 e = p - vec2(1477.0, 553.0);
        float can = min(min(min(seg(e, vec2(-9.0, -3.0), vec2(7.0, -3.0)), seg(e, vec2(7.0, -3.0), vec2(18.0, -6.0))), min(seg(e, vec2(18.0, -6.0), vec2(7.0, 8.0)), seg(e, vec2(7.0, 8.0), vec2(-9.0, 8.0)))), min(min(seg(e, vec2(-9.0, 8.0), vec2(-9.0, -3.0)), seg(e, vec2(-9.0, -1.0), vec2(-17.0, -4.0))), min(seg(e, vec2(-1.0, -3.0), vec2(-1.0, -9.0)), seg(e, vec2(-6.0, -9.0), vec2(4.0, -9.0))))) - 1.0;
        over(${c3(112, 178, 236)}, in1(-can));
`}    }
` + END;
};

/** The speed and the gear (and the speed in mph) of either theme: u_at the rows and capital heights of the first two and of the third. */
const digits = () => HEAD + `uniform vec4 u_src[3];
uniform vec4 u_at;
` + FIGURE + `void main() {
` + P + `    bool second = p.x < 960.0 && p.y > u_at.z - 6.0;
    vec4 s = p.x > 960.0 ? u_src[1] : second ? u_src[2] : u_src[0];
    float top = second ? u_at.z : u_at.x, cap = second ? u_at.w : u_at.y, a = p.y > top - 3.0 && p.y < top + cap + 3.0 ? figure(p, s, top, cap) : 0.0;
    vec3 col = ${c3(253, 254, 255)};
` + END;

/** The inside of either theme's bands, where the map is: how far a pixel is in it, px. kind 0 ID8+, 1 ID8.5. */
const ROOM = `float room(vec2 p, float kind) {
    float x = min(p.x, 1920.0 - p.x);
    if (kind < 0.5) return min((x - ${edge(PLUS.thin, 'p.y')}) * 0.88 - 1.0, min(p.y - ${f(PLUS.top + 4)}, ${f(PLUS.bottom - 8)} - p.y));
    return min((x - ${edge(CURVE.inner, 'p.y')}) * 0.88 - 1.0, min(p.y - ${f(CURVE.top + 5)}, ${f(CURVE.bottom - 5)} - p.y));
}
`;
/** Over the phone's map (mt_map.js): its soft edges, darker where figures stand on it; all black (u_cover 1) while it comes; u_shut 1: no map, the theme's own picture comes out of the black. */
const cover = () => HEAD + ROOM + `uniform float u_cover;
uniform float u_shut;
uniform float u_theme;
void main() {
` + P + `    float d = room(p, u_theme), x = min(p.x, 1920.0 - p.x);
    float m = smoothstep(0.0, 70.0, d) * mix(mix(0.42, 1.0, smoothstep(430.0, 720.0, x)), 1.0, u_theme);
    float a = max((1.0 - mix(0.10, 0.96, m) * mix(1.0, u_bright, 0.7)) * (1.0 - u_shut), u_cover) * in1(d + 1.0);
    vec3 col = vec3(0.0);
` + END;

/** The song: its cover with a thin edge; ID8.5 has it once more behind, smaller and fading out to the right; ID8+ two slanted lines beside it. */
const song = () => HEAD + SHAPES + `uniform sampler2D u_sheet;
uniform float u_show;
uniform float u_theme;
uniform vec3 u_sq;
void main() {
` + P + `    vec2 q = p - u_sq.xy - u_sq.z * 0.5;
    float s = rbox(q, vec2(u_sq.z * 0.5), 0.045 * u_sq.z), on = in1(-s), back = 0.0;
    vec2 uv = q / u_sq.z + 0.5;
    vec3 line = vec3(0.0); float l = 0.0;
    if (u_theme > 0.5 && s > 0.0) {
        /* the one behind: 134 further right, 40 higher */
        vec2 r = p - u_sq.xy - vec2(134.0 + 0.5 * u_sq.z, -40.0 + 0.5 * u_sq.z);
        uv = r / u_sq.z + 0.5;
        back = in1(-rbox(r, vec2(u_sq.z * 0.5), 4.0)) * smoothstep(1.02, 0.35, uv.x) * smoothstep(-0.02, 0.30, uv.y) * 0.62;
    } else if (u_theme < 0.5 && s > 1.0) {
        float a = in1(1.3 - abs(p.x - (755.0 + 0.599 * (p.y - 189.0))) * 0.86) * rows(p.y, 189.0, 578.0), b = in1(1.3 - abs(p.x - (910.0 + 0.604 * (p.y - 368.0))) * 0.86) * rows(p.y, 368.0, 624.0);
        line = mix(${c3(150, 206, 246)}, ${c3(236, 72, 62)}, step(a, b)); l = max(a, b);
    }
    vec3 c = texture2D(u_sheet, (clamp(uv, 0.0, 1.0) * ${f(TEX.cover - 1)} + 0.5) / vec2(${f(TEX.w)}, ${f(TEX.h)})).rgb;
    vec3 col = mix(line, c, max(on, step(0.001, back)));
    col = mix(col, vec3(1.0), 0.28 * in1(1.1 - abs(s + 0.6)));
    float a = max(max(on, back), l) * u_show;
` + END;

/** ID8+'s engine and sport pages: up to four bars with their symbols and figures; or (u_kind.x 1) the car from above, each tyre in its state's colour. */
const gauges = () => HEAD + `uniform vec2 u_kind;
uniform vec4 u_of;
uniform vec4 u_icon;
uniform vec4 u_wheels;
uniform vec4 u_lab[12];
` + OVER + SHAPES + FIGURE + `float ring(vec2 p, float r, float w) { return abs(length(p) - r) - w; }
void main() {
` + P + `    vec3 grey = ${c3(224, 226, 232)};
    if (u_kind.x > 0.5) {
        vec2 c = vec2(abs(p.x - 960.0), p.y - 392.0);
        float w = 38.0 - 5.0 * smoothstep(70.0, 118.0, abs(c.y)), body = max(rbox(c, vec2(w, 116.0), 24.0), -1e3);
        over(${c3(22, 38, 78)}, in1(-body));
        over(${c3(116, 160, 236)}, in1(1.5 - abs(body + 1.0)));
        over(${c3(10, 15, 28)}, in1(-max(rbox(c - vec2(0.0, 6.0), vec2(29.0, 62.0), 12.0), -1e3)));
        over(${c3(34, 58, 118)}, in1(-rbox(c - vec2(0.0, 6.0), vec2(26.0, 30.0), 7.0)));
        float s = p.y < 392.0 ? (p.x < 960.0 ? u_wheels.x : u_wheels.y) : (p.x < 960.0 ? u_wheels.z : u_wheels.w);
        over(s > 0.5 ? ${c3(94, 190, 70)} : s < -0.5 ? ${c3(250, 126, 34)} : ${c3(130, 138, 150)}, in1(-rbox(c - vec2(46.0, c.y < 0.0 ? -72.0 : 76.0), vec2(6.0, 21.0), 3.0)));
    } else {
        float i = floor((p.y - ${f(BARS.y - 16)}) / ${f(BARS.step)}), y = p.y - ${f(BARS.y)} - i * ${f(BARS.step)};
        if (i >= 0.0 && i < u_kind.y) {
            float of = i < 0.5 ? u_of.x : i < 1.5 ? u_of.y : i < 2.5 ? u_of.z : u_of.w, icon = i < 0.5 ? u_icon.x : i < 1.5 ? u_icon.y : i < 2.5 ? u_icon.z : u_icon.w;
            /* the bar: leaning ends, a gap at its middle, white as far as the value; red at the end of a temperature, blue at the start of the oil's */
            float x = p.x + 0.55 * (y - 31.0), along = (x - ${f(BARS.x0)}) / ${f(BARS.x1 - BARS.x0)}, len = in1((x - ${f(BARS.x0)}) * 0.88) * in1((${f(BARS.x1)} - x) * 0.88), hot = step(0.5, icon) * step(icon, 2.5);
            float gap = 1.0 - in1(1.6 - abs(along - 0.5) * ${f(BARS.x1 - BARS.x0)}), full = of < 0.0 ? 0.0 : in1((of - along) * ${f(BARS.x1 - BARS.x0)});
            over(mix(mix(${c3(60, 62, 72)}, ${c3(92, 26, 34)}, hot * step(0.84, along)), vec3(0.99), full), len * rows(y, 25.0, 36.0) * gap);
            over(of < 0.0 ? ${c3(120, 122, 130)} : vec3(0.99), in1(1.6 - abs(x - ${f(BARS.x0)} - ${f(BARS.x1 - BARS.x0)} * max(of, 0.0))) * rows(y, 22.0, 39.0));
            over(mix(${c3(150, 154, 164)}, icon > 1.5 && icon < 2.5 && along < 0.16 ? ${c3(100, 184, 250)} : ${c3(150, 154, 164)}, 1.0), len * rows(y, 39.5, 41.5));
            float n = 3.0 * i + (p.x < ${f(BARS.x0 + 74)} ? 0.0 : p.x < ${f(BARS.x1 - 74)} ? 1.0 : 2.0);
            vec4 l = vec4(9999.0, 9999.0, 9999.0, 32767.0);
            for (int k = 0; k < 12; k++) if (abs(float(k) - n) < 0.5) l = u_lab[k];
            if (y < ${f(BARS.cap + 3)} && y > -3.0) over(grey, figure(p, l, p.y - y, ${f(BARS.cap)}));
            /* the symbols: a turbo, water, oil, power, torque */
            vec2 e = p - vec2(${f(BARS.icon)}, p.y - y + 24.0); float d;
            if (icon < 0.5) d = min(min(ring(e, 11.0, 1.1), length(e) - 3.4), min(min(seg(e, vec2(0.0, -11.0), vec2(16.0, -11.0)), seg(e, vec2(11.0, -3.0), vec2(16.0, -3.0))) - 1.1, abs(dot(e, vec2(0.7, 0.7))) + step(8.5, length(e)) * 9.0 - 0.9));
            else if (icon < 1.5) d = min(min(seg(e, vec2(0.0, -14.0), vec2(0.0, 2.0)) - 1.9, length(e - vec2(0.0, 4.0)) - 4.4), min(min(seg(e, vec2(3.0, -12.0), vec2(8.0, -12.0)), seg(e, vec2(3.0, -6.0), vec2(8.0, -6.0))) - 1.0, abs(e.y - 11.0 - 1.6 * sin(e.x * 0.62)) + step(14.0, abs(e.x)) * 9.0 - 1.1));
            else if (icon < 2.5) d = min(min(min(seg(e, vec2(-9.0, -3.0), vec2(7.0, -3.0)), seg(e, vec2(7.0, -3.0), vec2(18.0, -6.0))), min(seg(e, vec2(18.0, -6.0), vec2(7.0, 8.0)), seg(e, vec2(7.0, 8.0), vec2(-9.0, 8.0)))), min(min(seg(e, vec2(-9.0, 8.0), vec2(-9.0, -3.0)), seg(e, vec2(-9.0, -1.0), vec2(-17.0, -4.0))), min(seg(e, vec2(-1.0, -3.0), vec2(-1.0, -9.0)), seg(e, vec2(-6.0, -9.0), vec2(4.0, -9.0))))) - 1.1;
            else if (icon < 3.5) d = min(min(seg(e, vec2(4.0, -13.0), vec2(-6.0, 2.0)), seg(e, vec2(-6.0, 2.0), vec2(5.0, 0.0))), seg(e, vec2(5.0, 0.0), vec2(-4.0, 13.0))) - 1.4;
            else d = min(max(ring(e, 11.0, 1.2), e.x - e.y - 9.0), min(min(seg(e, vec2(10.0, -4.0), vec2(6.0, -9.0)), seg(e, vec2(10.0, -4.0), vec2(14.5, -8.5))), length(e) - 2.6) - 0.8);
            if (abs(e.x) < 22.0 && abs(e.y) < 17.0) over(grey, in1(-d));
        }
    }
` + END;

/* ---------------- ID8.5 ---------------- */
/** A band: its white contour, its ticks and numerals, the light below the pointer inside and outside it. side: 'L' the speed, 'R' the revs. */
const bandCurve = (side) => {
    const L = side === 'L', S = CURVE, R = S.rows[L ? 0 : 1], n = S.numeral.cap, all = [];
    R.forEach((y, i) => { if (i) all.push([(y + R[i - 1]) / 2, 0]); all.push([y, 1]); });
    return HEAD + `uniform float u_py;
uniform vec2 u_zone;
uniform vec4 u_marks[9];
` + OVER + SHAPES + MID + FIGURE + `/* the light's colour, from the pointer down to the foot */
vec3 glow(float z) { return z < 0.32 ? mix(${c3(226, 184, 140)}, ${c3(224, 124, 60)}, z / 0.32) : z < 0.62 ? mix(${c3(224, 124, 60)}, ${c3(206, 54, 40)}, (z - 0.32) / 0.30) : mix(${c3(206, 54, 40)}, ${c3(126, 32, 48)}, (z - 0.62) / 0.38); }
void main() {
` + P + `    vec2 q = ${L ? 'p' : 'vec2(1920.0 - p.x, p.y)'};
    float o = ${edge(S.outer, 'p.y')}, lip = ${edge(S.edge, 'p.y')}, ins = ${edge(S.inner, 'p.y')}, run = rows(p.y, ${f(S.top)}, ${f(S.bottom)}), span_ = max(${f(S.bottom)} - u_py, 1.0), z = clamp((p.y - u_py) / span_, 0.0, 1.0), on = smoothstep(0.0, 40.0, span_ - 4.0);
    float yn, ym, major; vec4 str;
    ${nearest(R, (y, i) => `yn = ${f(y)}; str = u_marks[${i}];`)}
    ${nearest(all.map((a) => a[0]), (y, i) => `ym = ${f(y)}; major = ${f(all[i][1])};`)}
    if (q.x < o + 2.0) {
        /* outside: a red glow as high as the pointer, going over into violet; the numerals on it */
        float tall = min(span_, 290.0), r = max(tall * 0.68, 60.0); vec2 c = vec2(${edge(S.outer, `(${f(S.bottom)} - 0.46 * tall)`)} - 4.0, ${f(S.bottom)} - 0.50 * tall), e = (vec2(q.x, p.y) - c) / vec2(min(r * 1.28, 190.0), r);
        float d = length(e), g = (1.0 - smoothstep(0.42, 1.04, d)) * on * smoothstep(${f(S.bottom + 1)}, ${f(S.bottom - 30)}, p.y);
        over(mix(${c3(228, 60, 38)}, ${c3(88, 26, 84)}, smoothstep(0.50, 0.98, d)), g);
        float low = step(${f(R[0] - 1)}, yn), ink = abs(p.y - yn + 14.0 * low) < ${f(n / 2 + 3)} ? figure(p, str, yn - ${f(n / 2)} - 14.0 * low, ${f(n)}) : 0.0;
        over(${c3(8, 8, 12)}, 0.55 * g * smoothstep(0.0, 1.0, ink));
        over(${c3(222, 224, 232)}, ink);
    } else if (q.x < ins + 96.0) {
        float up = in1(u_py - 2.0 - p.y), low = in1(p.y - u_py), in_ = mid(q.x, lip, ins) * run;
        /* unlit: dark at the top, violet towards the pointer, with a fine grain */
        float near = clamp(1.0 - (u_py - p.y) / 300.0, 0.0, 1.0), grain = 0.90 + 0.10 * sin((p.x * ${L ? '1.0' : '-1.0'} + p.y * 2.4) * 1.05);
        over(mix(${c3(15, 18, 27)}, ${c3(66, 50, 116)}, near * near) * grain, in_ * up);
        over(${c3(74, 72, 92)}, in1(0.9 - abs(q.x - ins) * 0.88) * run * up * 0.8);
${L ? '' : `        /* where red begins: lines closing up into a solid piece at the top */
        float rz = clamp((u_zone.y - p.y) / max(u_zone.y - ${f(S.top)}, 1.0), 0.0, 1.0), stripe = step(fract(p.y / 6.0), rz * 1.6);
        over(${c3(238, 62, 48)}, mid(q.x, lip + 1.0, lip + 26.0 + 14.0 * rz) * run * up * stripe * step(p.y, u_zone.y));
`}        vec3 g = glow(z);
        over(g, in_ * low * on);
        /* beside it, past a dark gap, the light once more, fading out */
        float s = q.x - ins, fade = (1.0 - smoothstep(10.0, 58.0, s)) * (1.0 - smoothstep(0.80, 0.93, z)) * smoothstep(0.0, 0.10, z + 0.02);
        over(mix(${c3(150, 84, 58)}, ${c3(188, 48, 50)}, smoothstep(0.0, 0.6, z)), in1(s - 9.0) * fade * 0.60 * low * on * run);
        over(g * 1.1, in1(1.0 - abs(s - 9.0)) * low * on * run * 0.5);
        /* the ticks */
        float len = mix(16.0, 45.0, major), lead = mix(26.0, 6.0, major);
        over(vec3(mix(0.62, 0.92, major)), in1(mix(1.1, 1.4, major) - abs(p.y - ym)) * mid(q.x, lip + lead, lip + lead + len) * mix(0.75, 1.0, major) * step(${f(R[R.length - 1] + 6)}, p.y) * step(p.y, ${f(S.bottom - 8)}));
    }
    /* the contour, and the pointer across the band */
    over(mix(${c3(222, 224, 234)}, ${c3(196, 198, 210)}, clamp((p.y - 74.0) / 560.0, 0.0, 1.0)), mid(q.x, o, lip) * run);
    over(vec3(1.0, 0.98, 0.95), in1(2.0 - abs(p.y - u_py)) * mid(q.x, lip, ins + 34.0));
` + END;
};

/** ID8.5's bottom row (black over BMW's): the fuel's bar with a pump on the left, the coolant's from blue to red on the right. Never over BMW's gear. */
const low = (side) => {
    const L = side === 'L', B = L ? LOW.fuel : LOW.water;
    return HEAD + `uniform vec2 u_val;
` + OVER + SHAPES + `void main() {
` + P + `    over(vec3(0.0), 1.0);
    float x = p.x + 0.55 * (p.y - ${f(LOW.y)}), along = (x - ${f(B[0])}) / ${f(B[1] - B[0])}, len = in1((x - ${f(B[0])}) * 0.88) * in1((${f(B[1])} - x) * 0.88), run = rows(p.y, ${f(LOW.y)}, ${f(LOW.y + LOW.h)});
` + (L ? `    float cell = along * 4.0, cut = 1.0 - in1(1.6 - abs(cell - floor(cell + 0.5)) * ${f((B[1] - B[0]) / 4)}) * step(0.4, cell) * step(cell, 3.6), full = u_val.x < 0.0 ? 0.0 : in1((u_val.x - along) * ${f(B[1] - B[0])});
    over(mix(${c3(62, 64, 72)}, u_val.x < 0.12 ? ${c3(255, 140, 40)} : ${c3(224, 226, 232)}, full), len * run * cut);
    over(${c3(224, 226, 232)}, max(in1(1.2 - abs(x - ${f(B[0] - 5)})), in1(1.2 - abs(x - ${f(B[1] + 5)}))) * rows(p.y, ${f(LOW.y - 3)}, ${f(LOW.y + LOW.h + 3)}));
    vec2 e = p - vec2(${f(LOW.pump.x)}, ${f(LOW.pump.y + 4)});
    float pump = max(rbox(e, vec2(8.0, 11.0), 1.5), -rbox(e - vec2(0.0, -4.5), vec2(4.8, 3.4), 0.5));
    pump = min(pump, min(rbox(e - vec2(0.0, 12.2), vec2(10.0, 1.2), 0.4), min(min(seg(e, vec2(8.0, -1.0), vec2(12.5, 2.0)), seg(e, vec2(12.5, 2.0), vec2(12.5, 8.0))), min(seg(e, vec2(12.5, 8.0), vec2(16.0, 7.0)), seg(e, vec2(16.0, 7.0), vec2(14.5, -6.0)))) - 1.0));
    float tri = max(-(e.x - 21.0), max(dot(e - vec2(21.0, -4.5), vec2(0.6, -0.8)), dot(e - vec2(21.0, 4.5), vec2(0.6, 0.8))));
    over(${c3(170, 173, 182)}, in1(-min(pump, tri)));
` : `    vec3 c = along < 0.42 ? mix(${c3(96, 136, 255)}, ${c3(30, 34, 62)}, along / 0.42) : along > 0.72 ? mix(${c3(54, 24, 28)}, ${c3(238, 50, 40)}, (along - 0.72) / 0.28) : ${c3(30, 32, 40)};
    over(c, len * run);
    over(vec3(0.88), max(in1(1.0 - abs(x - ${f(B[0] - 4)})), in1(1.0 - abs(x - ${f(B[1] + 4)}))) * rows(p.y, ${f(LOW.y - 3)}, ${f(LOW.y + LOW.h + 3)}));
    over(vec3(1.0), u_val.y < 0.0 ? 0.0 : in1(5.0 - abs(x - ${f(B[0])} - ${f(B[1] - B[0])} * u_val.y)) * rows(p.y, ${f(LOW.y - 3)}, ${f(LOW.y + LOW.h + 3)}));
`) + END;
};

module.exports = { bandPlus, bandCurve, digits, cover, song, gauges, low, ROOM, edge };
