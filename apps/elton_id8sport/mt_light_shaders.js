'use strict';
/**
 * mt_light_shaders.js - the small moving parts that stand on a theme's picture (mt_picture.js). Node 8.
 *
 * The picture (mt_pictures.js, baked by tools/bake_pictures.js from the full shaders of mt_road.js and mt_shaders.js) has all that
 * never moves; these draw only what does, each over its own small rect, see-through everywhere else, with one texture read a
 * pixel at the most. Panel px throughout. ID7's own parts (brackets, dials, gear and speed) are those of mt_shaders.js.
 */
const C = require('./mt_config');
const Road = require('./mt_road');
const { WING, BLUE } = require('./mt_map');
const g22 = require('./mt_art_g22');
const Drive = require('./mt_drive');
const { EDGE } = Drive;
const { TEX, LOOK, LOOK7 } = require('./mt_music');
const G = require('./mt_geom');
const { BANDS } = require('./mt_sport');
const { PLUS, CURVE } = require('./mt_plus');
const { TACH, MINI, CELL, SIGN_POS, SLOPE, BAR } = Road;
/** Where the rev band's numerals are: the piece of their sheet that is sent. */
const SCALE = { x: 1350, y: 124, w: 336, h: 512 };

const f = (x) => { const s = Number(x).toFixed(5); return s.indexOf('.') < 0 ? s + '.0' : s; };
const c3 = (r, g, b) => 'vec3(' + [r, g, b].map((v) => f(v / 255)).join(', ') + ')';
const HEAD = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 v_uv;', 'uniform vec4 u_rect;', 'uniform float u_bright;', '',
].join('\n') + `const float K = ${f(SLOPE)};
/* 1 inside (d > 0), 0 outside, over one px */
float in1(float d) { return clamp(d + 0.5, 0.0, 1.0); }
/* a..b on a level row through a slanted shape */
float span(float x, float a, float b) { return in1((x - a) * 0.866) * in1((b - x) * 0.866); }
float rows(float y, float a, float b) { return in1(y - a) * in1(b - y); }
`;
const END = '    gl_FragColor = vec4(col * u_bright, a);\n}\n';
const P = '    vec2 p = u_rect.xy + v_uv * u_rect.zw;\n';
/** Paints c over what is there so far (straight alpha): col and a. */
const OVER = `vec3 col = vec3(0.0); float a = 0.0;
void over(vec3 c, float m) { float n = m + a * (1.0 - m); col = n > 0.0 ? (c * m + col * a * (1.0 - m)) / n : col; a = n; }
`;
const FIGURE = `uniform sampler2D u_sheetL;
float inkL(vec2 q) { return texture2D(u_sheetL, q / vec2(${f(CELL.atlasW)}, ${f(CELL.atlasH)})).r; }
/* a string of up to three figures of the wide face: s has their left edges and, packed in w, their places in the atlas */
float figure(vec2 p, vec4 s, float top, float cap) {
    float m = 0.06 * cap, x = s.x, g = mod(s.w, 32.0);
    if (p.x > s.z - m) { x = s.z; g = floor(s.w / 1024.0); }
    else if (p.x > s.y - m) { x = s.y; g = mod(floor(s.w / 32.0), 32.0); }
    float k = ${f(CELL.cap)} / cap;
    vec2 q = (p - vec2(x, top)) * k + ${f(CELL.pad)};
    if (g > 30.5 || q.x < 0.5 || q.y < 0.5 || q.x > ${f(CELL.w - 0.5)} || q.y > ${f(CELL.h - 0.5)}) return 0.0;
    float row = floor((g + 0.5) / ${f(CELL.cols)});
    float t = inkL(vec2((g - row * ${f(CELL.cols)}) * ${f(CELL.w)}, row * ${f(CELL.h)}) + q);
    return clamp((t - 0.5) * ${f(2 * CELL.pad)} / k + 0.5, 0.0, 1.0);
}
`;

/** The tyres: the states' halves of the four lines, and eight strings (pressure and temperature of each corner). */
const tyres = () => HEAD + `uniform vec4 u_wheels;
uniform vec4 u_src[10];
` + FIGURE + `void main() {
` + P + `    bool low = p.y > 372.0, far = p.x > 492.0;
    float dy = low ? 198.0 : 0.0, y = 274.0 + dy;
    float s = low ? (far ? u_wheels.w : u_wheels.z) : (far ? u_wheels.y : u_wheels.x);
    vec3 col = s > 0.5 ? ${c3(94, 142, 48)} : (s < -0.5 ? ${c3(236, 120, 30)} : ${c3(82, 90, 102)});
    float a = in1(3.0 - abs(p.y - y)) * (far ? in1(p.x - 620.0) * in1(681.0 - p.x) : in1(p.x - 302.0) * in1(362.0 - p.x));
    vec4 str; float top, cap;
    if (p.y < y) { str = low ? (far ? u_src[8] : u_src[6]) : (far ? u_src[4] : u_src[2]); top = 244.0 + dy; cap = 20.0; }
    else { str = low ? (far ? u_src[9] : u_src[7]) : (far ? u_src[5] : u_src[3]); top = 283.0 + dy; cap = 16.0; }
    float ink = figure(p, str, top, cap);
    if (ink > 0.0) { col = s < -0.5 ? vec3(1.0, 0.62, 0.22) : ${c3(232, 234, 240)}; a = ink; }
` + END;

/** The gear and the speed. */
const figures = () => HEAD + `uniform vec4 u_src[10];
` + FIGURE + `void main() {
` + P + `    bool up = p.y < 418.0;
    vec3 col = ${c3(253, 254, 255)};
    float a = figure(p, up ? u_src[0] : u_src[1], up ? 289.0 : 441.0, up ? 107.0 : 50.0);
` + END;

/** The rev band's lit part, its pointer, and the red edge above it (the picture has the band unlit). */
const tach = () => HEAD + `uniform float u_rpm;
` + OVER + `void main() {
` + P + `    float t = p.x - (${f(TACH.u)} - K * p.y);
    float py = ${f(TACH.y0)} - ${f(TACH.step * 8)} * u_rpm;
    if (t > 12.0 && t < 172.0 && p.y > ${f(TACH.top - 1)} && p.y < 623.0) {
        float below = in1(p.y - py - 6.0), foot = in1(622.0 - p.y);
        over(vec3(0.0), max(in1(11.0 - abs(p.y - py + 5.0)) * span(t, 17.0, 152.0), below * foot * span(t, 17.0, 24.0)));
        vec3 lit = mix(${c3(232, 60, 53)}, ${c3(128, 32, 27)}, clamp((p.y - py - 14.0) / max(606.0 - py, 40.0), 0.0, 1.0));
        over(lit, span(t, 21.0, 149.0) * below * foot);
        over(lit * 0.66, span(t, 149.0, 169.0) * below * foot);
        over(lit * 0.84, span(t, 157.0, 166.0) * below * foot);
        over(mix(${c3(240, 64, 56)}, ${c3(142, 35, 30)}, smoothstep(0.0, 130.0, py - p.y)), in1(5.6 - abs(t - 162.0) * 0.866) * rows(p.y, ${f(TACH.top)}, py - 4.0));
        over(mix(${c3(176, 181, 182)}, ${c3(112, 117, 117)}, abs(p.y - py + 1.0) / 6.5), in1(6.0 - abs(p.y - py)) * span(t, 17.0, 168.0));
    }
` + END;

/** The rev band's numerals: the nearer the pointer, the brighter; the one at the pointer white. */
const numerals = () => HEAD + `uniform float u_rpm;
uniform sampler2D u_sheetR;
void main() {
` + P + `    float a = 0.0, t = p.x + K * p.y - ${f(TACH.u)};
    float d = abs(clamp(floor((${f(TACH.y0)} - p.y) / ${f(TACH.step)} + 0.5), 0.0, 8.0) - u_rpm * 8.0);
    vec3 col = mix(${c3(132, 94, 94)}, ${c3(82, 60, 60)}, smoothstep(0.8, 4.0, d));
    col = mix(${c3(236, 238, 238)}, col, smoothstep(0.35, 0.65, d));
    if (t < 262.0) a = texture2D(u_sheetR, (p - vec2(${f(SCALE.x)}, ${f(SCALE.y)})) / vec2(${f(SCALE.w)}, ${f(SCALE.h)})).r;
` + END;

/** The fill of the oil temperature and the fuel (the picture has both empty). */
const mini = () => HEAD + `uniform vec4 u_aux;
void main() {
` + P + `    float lean = (612.0 - p.y) * ${f(MINI.k)};
    float fuel = step(${f((MINI.oilX + MINI.fuelX) / 2 + 12)}, p.x - lean);
    float t = p.x - lean - mix(${f(MINI.oilX)}, ${f(MINI.fuelX)}, fuel);
    float yb = mix(612.0, 608.0, fuel), yt = mix(430.0, 424.0, fuel), val = mix(u_aux.x, u_aux.y, fuel);
    float vy = val < 0.0 ? 700.0 : mix(${f(MINI.oil0)} - ${f(MINI.oilSpan)} * val, ${f(MINI.fuel0)} - ${f(MINI.fuelSpan)} * val, fuel);
    float cell = (yb - p.y) / (yb - yt) * 4.0;
    float gaps = 1.0 - 0.65 * in1(1.2 - abs(cell - floor(cell + 0.5)) * 45.0) * step(0.5, cell) * step(cell, 3.5);
    vec3 col = mix(${c3(248, 251, 253)}, ${c3(112, 114, 116)}, clamp((p.y - vy) / max(yb - vy, 30.0), 0.0, 1.0)) * gaps;
    float a = in1(p.y - vy) * span(t, -7.0, 7.0) * rows(p.y, yt, yb);
` + END;

/** The trip pages' dot of the page shown (the picture has all five dark). */
const dots = () => HEAD + `uniform vec4 u_left;
void main() {
` + P + `    vec3 col = vec3(0.95, 0.97, 1.0);
    float a = smoothstep(4.2, 2.8, length(p - vec2(342.0 + u_left.w * 18.0, 186.0)));
` + END;

/**
 * The phone's map in the left wing (mt_map.js): the soft edges over it, darker towards the middle blocks, up to all black
 * (u_cover 1) while the picture under it changes. u_shut 1: the blue block in place of the map, black around it. Nothing right of the slanted gap
 * (into it by 3 px: the picture's own edge there is smoothed).
 */
const wing = () => HEAD + `uniform float u_cover;
uniform float u_shut;
void main() {
` + P + `    float d = ${f(WING.edge)} - ${f(WING.slope)} * p.y - p.x;
    float m = pow(clamp((d + 40.0) / 330.0, 0.0, 1.0), 0.6) * clamp((${f(WING.h)} - p.y) / 60.0, 0.0, 1.0) * clamp((p.y + 30.0) / 90.0, 0.0, 1.0);
    vec3 col = vec3(0.0);
    float blue = in1((p.x - ${f(BLUE.x - 3)} - ${f(WING.slope)} * abs(p.y - ${f(BLUE.y)})) * 0.87) * in1(p.y - ${f(BLUE.top - 2)});
    float a = max(1.0 - mix(m * mix(1.0, u_bright, 0.7), blue, u_shut), u_cover) * in1(d + 3.0);          /* (dimmed with the theme at night) */
` + END;

/** Where a movement stands (mt_drive.js Track): the display's own number, or the app's where that is further on. */
const MOVE = `uniform vec2 u_go;
uniform float u_play;
float moved() { return clamp(max(u_play, u_go.x) - u_go.y, 0.0, 1.0); }
`;
/** The floor under the car: rings and spokes on a plane in perspective, turned by yaw; nothing of it or the car outside the blue block. */
const FL = Drive.FLOOR;
const FLOORS = `uniform float u_free;
float inBlock(vec2 p) { return u_free > 0.5 ? smoothstep(${f(Drive.BOX.x)}, ${f(Drive.BOX.x + 60)}, p.x) : clamp((p.x - ${f(EDGE.x)} - ${f(EDGE.slope)} * abs(p.y - ${f(EDGE.y)})) * 0.8, 0.0, 1.0) * clamp((${f(WING.edge - 9)} - ${f(WING.slope)} * p.y - p.x) * 0.8, 0.0, 1.0); }
float ground(vec2 p, float yaw) {
    float h = p.y - ${f(FL.horizon)};
    if (h < 60.0 || u_free > 0.5) return 0.0;
    float z = ${f(FL.depth)} / h, x = (p.x - ${f(FL.x)}) * z / ${f(FL.width)}, r = length(vec2(x, z - 1.0)) + 1e-5;
    vec2 n = vec2(x, z - 1.0) / r;
    /* how much one px is there, across a ring and along it */
    float across = z * length(vec2(n.x / ${f(FL.width)}, (n.y + n.x * x / z) / h)), along = z * length(vec2(n.y / ${f(FL.width)}, (n.x - n.y * x / z) / h));
    float d = min(min(abs(r - ${f(FL.rings[0])}), abs(r - ${f(FL.rings[1])})), abs(r - ${f(FL.rings[2])})) / across;
    float s = fract((atan(n.x, n.y) + yaw) * ${f(FL.spokes / 2 / Math.PI)}) - 0.5;
    float e = (0.5 - abs(s)) * ${f(2 * Math.PI / FL.spokes)} * r / along;
    return max(0.62 * clamp(1.5 - d, 0.0, 1.0), 0.34 * clamp(1.25 - e, 0.0, 1.0)) * smoothstep(0.42, 0.27, r) * smoothstep(0.02, 0.12, r);
}
`;
const LINES = 'vec3(0.30, 0.52, 0.74)';
/**
 * The car driving into its place, and standing there (mt_drive.js: the way in is worked out here from how far the movement is). Each rim is drawn from
 * the one kept flat beside the picture while it turns, by the road covered, inside the lip, whose light stays where it is.
 */
const AR = g22, SH = (k) => 'vec2(' + AR.sheets[k].map(f).join(', ') + ')', CW = AR.w, CH = AR.h, TI = AR.tile;
/** The pictures the car can stand in: 0 shut, 1 the passenger's door open, 2 from the front shut, 3 from the front both open. The first has a wheel in its corner. */
const STILL = `uniform sampler2D u_still;
vec4 still(float i, vec2 q) {
    if (i < 0.5 && q.x > ${f(TI[0] - 3)} && q.y < ${f(TI[1] + TI[2] + 3)}) return vec4(0.0);
    return texture2D(u_still, (vec2(mod(i, 2.0), floor(i * 0.5 + 0.01)) * vec2(${f(CW)}, ${f(CH)}) + clamp(q, vec2(0.5), vec2(${f(CW - 0.5)}, ${f(CH - 0.5)}))) / ${SH('still')});
}
`;
const WITHIN = `q.x > 0.5 && q.y > 0.5 && q.x < ${f(CW - 0.5)} && q.y < ${f(CH - 0.5)}`;
/** c (colour times alpha) over the floor's lines. */
const ONFLOOR = `    a = c.a + g * (1.0 - c.a);
    vec3 col = a > 0.0 ? (c.rgb + ${LINES} * g * (1.0 - c.a)) / a : vec3(0.0);
    a *= inBlock(p);
`;
const rim = (w) => `    z = vec2(q.x - ${f(w[0])}, q.y - ${f(w[1])}); z.x /= ${f(w[2])}; z.y = (z.y - ${f(w[3])} * z.x) / ${f(w[4])};
    r = dot(z, z);
    if (r < 0.77) { m = mixed * smoothstep(0.77, 0.68, r); uv = vec2(${f(TI[0] + TI[2] / 2)}, ${f(TI[1] + TI[2] / 2)}) + ${f(TI[2] / 2)} * vec2(z.x * cs - z.y * sn, z.x * sn + z.y * cs); }
`;
const WF = AR.wheels.front, MS_ = Drive.MS;
const car = () => HEAD + STILL + MOVE + FLOORS + `void main() {
` + P + `    float ms = moved() * ${f(MS_.all)}, left = ${f(MS_.all)} - ms, e = left >= ${f(MS_.brake)} ? 1.0 - ms * ${(1 / (MS_.all - MS_.brake / 2)).toFixed(9)} : left * left * ${(1 / (MS_.all - MS_.brake / 2) / 2 / MS_.brake).toFixed(12)};
    float k = 1.0 - ${f(Drive.SMALL)} * e, mixed = min(1.0, left / ${f(MS_.rest)}), turn = ${f(Drive.AWAY / (WF[2] * AR.tire) / Drive.SMALL)} * -log(k), cs = cos(turn), sn = sin(turn);
    vec2 at = vec2(${f(Drive.PLACE.x + WF[0])} - ${f(Drive.AWAY)} * e - ${f(WF[0])} * k, ${f(Drive.PLACE.y + WF[1] + WF[4])} - ${f(Drive.AWAY * Drive.SLOPE)} * e - ${f(WF[1] + WF[4])} * k);
    vec2 q = (p - at) / k, z, uv = vec2(0.0);
    float r, m = 0.0, a, g = ground(p, 0.0) * smoothstep(0.0, 500.0, ms);
    vec4 c = vec4(0.0);
    if (${WITHIN}) {
        c = still(0.0, q);
        if (mixed > 0.0) {
` + rim(AR.wheels.front) + rim(AR.wheels.rear) + `        }
        if (m > 0.0) c.rgb = mix(c.rgb, texture2D(u_still, uv / ${SH('still')}).rgb * c.a, m);
    }
` + ONFLOOR + END;

/**
 * The car's doors opening and shutting, and the car turning to show them: up to three legs of frames (u_leg: which frames, 4 more if mirrored; from,
 * to; where it ends) in one movement. Between two frames nothing is faded: each point moves along its own way (u_flow, mt_art_g22.js), out of both
 * frames at once, so there is a true picture for every moment the display draws, not only for the frames there are.
 */
const PT = AR.part, WAY = AR.flow, ST = AR.steps;
const doors = () => HEAD + STILL + `uniform sampler2D u_open;
uniform sampler2D u_turn;
uniform sampler2D u_both;
uniform sampler2D u_flow;
uniform vec4 u_leg[3];
uniform float u_show;
` + MOVE + FLOORS + `/* frame i of one of the ways: its ends are the still pictures */
vec4 opening(float i, vec2 q) {
    if (i > ${f(ST[0] - 0.5)}) return still(1.0, q);
    vec2 u = q - vec2(${f(PT[0])}, ${f(PT[1])});
    if (i < 0.5 || u.x < 0.5 || u.y < 0.5 || u.x > ${f(PT[2] - 0.5)} || u.y > ${f(PT[3] - 0.5)}) return still(0.0, q);
    return texture2D(u_open, (vec2(mod(i - 1.0, 4.0), floor((i - 1.0) / 4.0 + 0.01)) * vec2(${f(PT[2])}, ${f(PT[3])}) + u) / ${SH('open')});
}
vec2 cell(float i, vec2 q, vec2 size) { return (vec2(mod(i - 1.0, 2.0), floor((i - 1.0) / 2.0 + 0.01)) * vec2(${f(CW)}, ${f(CH)}) + clamp(q, vec2(0.5), vec2(${f(CW - 0.5)}, ${f(CH - 0.5)}))) / size; }
vec4 frame(float which, float i, vec2 q) {
    if (which < 0.5) return opening(i, q);
    float both = step(1.5, which);
    if (i < 0.5) return still(both, q);
    if (i > ${f(ST[1] - 0.5)}) return still(2.0 + both, q);
    return both > 0.5 ? texture2D(u_both, cell(i, q, ${SH('both')})) : texture2D(u_turn, cell(i, q, ${SH('turn')}));
}
/* how far the point here goes from frame i to the next one */
vec2 going(float which, float i, vec2 q) {
    float n = i + (which < 0.5 ? 0.0 : which < 1.5 ? ${f(ST[0])} : ${f(ST[0] + ST[1])}), c = floor(n * 0.5 + 0.01);
    vec4 v = texture2D(u_flow, (vec2(mod(c, 4.0), floor(c * 0.25 + 0.01)) * vec2(${f(WAY.w)}, ${f(WAY.h)}) + clamp(q * vec2(${f(WAY.w / CW)}, ${f(WAY.h / CH)}), vec2(0.5), vec2(${f(WAY.w - 0.5)}, ${f(WAY.h - 0.5)}))) / ${SH('flow')});
    return ((n - 2.0 * c < 0.5 ? v.rg : v.ba) * 255.0 - 128.0) / 127.0 * (which < 0.5 ? ${f(WAY.reach[0])} : which < 1.5 ? ${f(WAY.reach[1])} : ${f(WAY.reach[2])});
}
void main() {
` + P + `    float t = moved(), s = t * t * (3.0 - 2.0 * t);
    s = mix(s, t * t * t * (t * (6.0 * t - 15.0) + 10.0), 0.4);
    vec4 l = u_leg[0]; float from = 0.0;
    if (s > u_leg[0].w && u_leg[1].w > u_leg[0].w) { l = u_leg[1]; from = u_leg[0].w; }
    if (s > u_leg[1].w && u_leg[2].w > u_leg[1].w) { l = u_leg[2]; from = u_leg[1].w; }
    float mirrored = step(3.5, l.x), which = l.x - 4.0 * mirrored, a, last = which < 0.5 ? ${f(ST[0])} : ${f(ST[1])};
    float n = clamp(mix(l.y, l.z, clamp((s - from) / max(l.w - from, 0.001), 0.0, 1.0)), 0.0, last), i = min(floor(n + 0.001), last - 1.0), w = clamp(n - i, 0.0, 1.0);
    float yaw = which < 0.5 ? 0.0 : n * ${f(0.733 / ST[1])}, g = ground(p, mirrored > 0.5 ? 1.466 - yaw : yaw);
    vec2 q = p - vec2(${f(Drive.PLACE.x)}, ${f(Drive.PLACE.y)});
    if (mirrored > 0.5) q.x = ${f(CW)} - q.x;
    vec4 c = vec4(0.0);
    if (${WITHIN}) {
        if (w < 0.002) c = frame(which, i, q);
        else if (w > 0.998) c = frame(which, i + 1.0, q);
        else { vec2 v = going(which, i, q); c = mix(frame(which, i, q - w * v), frame(which, i + 1.0, q + (1.0 - w) * v), w); }
    }
` + ONFLOOR + `    a *= u_show;
` + END;

/** F97 LCI: approved V2 original MGU mesh render, exact separately depth-clipped door layers. */
const F97Art = require('./mt_art_f97');
const f97Rect = (i,side) => 'vec4('+F97Art.positions['d'+i][side].map(f).join(',')+')';
const f97Cell = i => 'vec2('+[F97Art.dimensions['d'+i][0]/4,F97Art.dimensions['d'+i][1]/8].map(f).join(',')+')';
const f97 = () => HEAD + FLOORS + `uniform sampler2D u_states;
uniform sampler2D u_d0;
uniform sampler2D u_d1;
uniform sampler2D u_d2;
uniform sampler2D u_d3;
uniform sampler2D u_turn97;
uniform sampler2D u_turn97b;
uniform vec4 u_pose; // arrival, old view, new view, view transition
uniform vec4 u_doors; // physical FL, FR, RL, RR
vec4 onTop(vec4 bottom,vec4 top){return top+bottom*(1.0-top.a);}
vec4 f97door(sampler2D tex,float frame,vec2 q,vec4 rect,vec2 cell,float side){
    vec2 pt=q-rect.xy;
    if(pt.x<.5||pt.y<.5||pt.x>rect.z-.5||pt.y>rect.w-.5)return vec4(0.);
    float i=side*16.0+clamp(floor(frame+.5),0.,15.);
    return texture2D(tex,(vec2(mod(i,4.),floor(i/4.))*cell+pt)/(cell*vec2(4.,8.)));
}
vec4 base(vec2 q,float side,float bare){return texture2D(u_states,(q+vec2(side*512.,bare*300.))/vec2(1024.,600.));}
vec4 standing(vec2 q,float side) {
    float opened=step(.01,max(max(u_doors.x,u_doors.y),max(u_doors.z,u_doors.w)));
    vec4 c=base(q,side,opened);
    if(opened<.5)return c;
    vec4 l1=f97door(u_d0,u_doors.x,q,side<.5?${f97Rect(0,0)}:${f97Rect(0,1)},${f97Cell(0)},side);
    vec4 r1=f97door(u_d1,u_doors.y,q,side<.5?${f97Rect(1,0)}:${f97Rect(1,1)},${f97Cell(1)},side);
    vec4 l2=f97door(u_d2,u_doors.z,q,side<.5?${f97Rect(2,0)}:${f97Rect(2,1)},${f97Cell(2)},side);
    vec4 r2=f97door(u_d3,u_doors.w,q,side<.5?${f97Rect(3,0)}:${f97Rect(3,1)},${f97Cell(3)},side);
    if(side<.5){c=onTop(c,l2);c=onTop(c,l1);c=onTop(c,r2);c=onTop(c,r1);}
    else {c=onTop(c,r2);c=onTop(c,r1);c=onTop(c,l2);c=onTop(c,l1);}
    return c;
}
vec4 sequence(sampler2D tex,vec2 q,float frame,vec2 cell,vec2 dims,float cols){
    vec2 pt=clamp(q*cell/vec2(512.,300.),vec2(.5),cell-vec2(.5));
    return texture2D(tex,(vec2(mod(frame,cols),floor(frame/cols))*cell+pt)/dims);
}
void main(){
` + P + `    float left=2100.*(1.-u_pose.x),v=1./(2100.-1350./2.);
    float e=left>=1350.?1.-v*(2100.-left):v*left*left/(2.*1350.);
    float scale=1.-.165*e,k=1.1328125*scale;
    // G22's braking curve and the actual F97 front tyre contact point; no yaw during entry.
    vec2 at=vec2(169.,235.)-vec2(500.,51.125)*e+vec2(354.46,274.97)*(1.-scale);
    vec2 q=(p-at)/k;
    float a0=1.-step(.5,abs(u_pose.y-1.)),a1=1.-step(.5,abs(u_pose.z-1.));
    float turning=step(.5,abs(a0-a1))*(1.-step(.9999,u_pose.w));
    vec4 c=vec4(0.);
    if(q.x>.5&&q.y>.5&&q.x<511.5&&q.y<299.5){
      if(left>.001)c=sequence(u_turn97b,q,floor(u_pose.x*47.+.5),vec2(320.,188.),vec2(1920.,1504.),6.);
      else if(turning>.5&&u_pose.w<0.)c=standing(q,a0);
      else if(turning>.5){
        float t=u_pose.w*u_pose.w*(3.-2.*u_pose.w);
        float i=floor(31.*(a0>.5?1.-t:t)+.5);
        c=sequence(u_turn97,q,i,vec2(384.,224.),vec2(1920.,1568.),5.);
      }else c=standing(q,a1);
    }
    float a=c.a*inBlock(p);vec3 col=c.a>0.?c.rgb/c.a:vec3(0.);
` + END;
/**
 * The song's page: over the wing, in the map's place and with its soft edges, the cover small and blurred (dimmer, so that the
 * texts stand out), and on it the cover itself with a thin edge and a shadow, and the bar of how far the song is (u_prog, under 0
 * none). u_show 0: black. One texture for both (mt_music.js TEX), read once a pixel.
 */
const music = () => HEAD + `uniform sampler2D u_sheet;
uniform float u_show;
uniform float u_prog;
float block(vec2 q, vec2 half_, float r) { vec2 e = abs(q) - half_ + r; return min(max(e.x, e.y), 0.0) + length(max(e, 0.0)) - r; }
void main() {
` + P + `    float d = ${f(WING.edge)} - ${f(WING.slope)} * p.y - p.x;
    float m = pow(clamp((d + 40.0) / 330.0, 0.0, 1.0), 0.6) * clamp((${f(WING.h)} - p.y) / 60.0, 0.0, 1.0) * clamp((p.y + 30.0) / 90.0, 0.0, 1.0);
    vec2 q = p - vec2(${f(LOOK.x + LOOK.size / 2)}, ${f(LOOK.y + LOOK.size / 2)});
    float s = block(q, vec2(${f(LOOK.size / 2)}), 7.0), on = step(s, 0.0);
    vec2 uv = mix(vec2(0.5, ${f(TEX.soft.y + 0.5)}) + p / vec2(${f(WING.w)}, ${f(WING.h)}) * vec2(${f(TEX.soft.w - 1)}, ${f(TEX.soft.h - 1)}),
        clamp(q / ${f(LOOK.size)} + 0.5, 0.0, 1.0) * ${f(TEX.cover - 1)} + 0.5, on);
    vec3 c = texture2D(u_sheet, uv / vec2(${f(TEX.w)}, ${f(TEX.h)})).rgb;
    /* (steps of one level over so wide a slope would show: broken up) */
    float grain = (fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    float low = smoothstep(330.0, 480.0, p.y);
    vec3 back = mix(vec3(dot(c, vec3(0.30, 0.59, 0.11))), c, 1.25) * mix(0.66, 0.40, low) * m * (1.0 - 0.55 * smoothstep(34.0, 0.0, s) * smoothstep(-6.0, 6.0, q.y + ${f(LOOK.size / 2)})) + grain;
    vec3 col = mix(back, c, on);
    col = mix(col, vec3(1.0), 0.34 * in1(1.1 - abs(s + 0.4)));
    float bar = in1(2.0 - abs(p.y - ${f(LOOK.bar)})) * in1(p.x - ${f(LOOK.x)}) * in1(${f(LOOK.x + LOOK.size)} - p.x) * step(0.0, u_prog);
    float at = ${f(LOOK.x)} + ${f(LOOK.size)} * u_prog;
    col = mix(col, vec3(1.0), bar * mix(0.26, 0.95, in1(at - p.x)));
    col = mix(col, vec3(1.0), in1(5.0 - length(p - vec2(at, ${f(LOOK.bar)}))) * step(0.0, u_prog));
    col *= u_show;
    float a = in1(d + 3.0);
` + END;

/**
 * The song in ID7's right wing: the same, within the wing's own contour (mt_shaders.js background) and fading out towards the rev bracket and the oil's dial. The
 * backdrop is the blurred cover over the wing's height, its middle behind the square.
 */
const W7 = C.WING, Z7 = G.zoomOf('right') || { k: 1, cx: 0, cy: 0 }, B7 = LOOK7.box;
const music7 = () => HEAD + `uniform sampler2D u_sheet;
uniform float u_show;
uniform float u_prog;
float block(vec2 q, vec2 half_, float r) { vec2 e = abs(q) - half_ + r; return min(max(e.x, e.y), 0.0) + length(max(e, 0.0)) - r; }
void main() {
` + P + `    vec2 z = vec2(${f(Z7.cx)}, ${f(Z7.cy)}) + (p - vec2(${f(Z7.cx)}, ${f(Z7.cy)})) * ${f(1 / Z7.k)};
    float x = 1920.0 - z.x, dy = z.y - ${f(W7.midY)}, t = x - ${f(W7.topX)};
    vec2 w = vec2(${f(W7.edge)} + (sqrt(${f(W7.a2)} + dy * dy) - ${f(Math.sqrt(W7.a2))}) * ${f(W7.k)} - x, max(${f(W7.top)} + ${f(W7.topK)} * t * t - z.y, z.y - ${f(W7.bottom)}));
    float sd = (length(max(w + ${f(W7.round)}, 0.0)) + min(max(w.x, w.y) + ${f(W7.round)}, 0.0) - ${f(W7.round)}) * ${f(Z7.k)};
    float h = (p.y - 345.0) / 285.0, inner = p.x - 1432.0 - (40.0 - 109.0 * h) * h;
    float dial = length((p - vec2(1800.0, 545.0)) * vec2(1.0, 0.9));
    float m = smoothstep(-6.0, 130.0, inner) * smoothstep(60.0, 215.0, dial) * clamp(0.5 - (sd + 1.0) / 1.6, 0.0, 1.0);
    vec2 q = p - vec2(${f(LOOK7.x + LOOK7.size / 2)}, ${f(LOOK7.y + LOOK7.size / 2)});
    float s = block(q, vec2(${f(LOOK7.size / 2)}), 6.0), on = step(s, 0.0);
    vec2 uv = mix(vec2(${f(TEX.soft.w / 2)}, ${f(TEX.soft.y + TEX.soft.h / 2)}) + (p - vec2(${f(LOOK7.cx)}, ${f(B7.y + B7.h / 2)})) * ${f((TEX.soft.h - 1) / B7.h)},
        clamp(q / ${f(LOOK7.size)} + 0.5, 0.0, 1.0) * ${f(TEX.cover - 1)} + 0.5, on);
    vec3 c = texture2D(u_sheet, uv / vec2(${f(TEX.w)}, ${f(TEX.h)})).rgb;
    float grain = (fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    float low = smoothstep(340.0, 420.0, p.y);
    vec3 back = mix(vec3(dot(c, vec3(0.30, 0.59, 0.11))), c, 1.25) * mix(0.62, 0.36, low) * (1.0 - 0.55 * smoothstep(28.0, 0.0, s) * smoothstep(-6.0, 6.0, q.y + ${f(LOOK7.size / 2)})) + grain;
    /* (the wing's own hairline goes on over it) */
    back = mix(back, vec3(0.30, 0.31, 0.33), 0.5 * clamp(1.4 - abs(sd + 1.0), 0.0, 1.0));
    vec3 col = mix(back, c, on);
    col = mix(col, vec3(1.0), 0.34 * in1(1.1 - abs(s + 0.4)));
    float bar = in1(1.6 - abs(p.y - ${f(LOOK7.bar)})) * in1(p.x - ${f(LOOK7.x)}) * in1(${f(LOOK7.x + LOOK7.size)} - p.x) * step(0.0, u_prog);
    float at = ${f(LOOK7.x)} + ${f(LOOK7.size)} * u_prog, knob = in1(4.2 - length(p - vec2(at, ${f(LOOK7.bar)}))) * step(0.0, u_prog);
    col = mix(mix(col, vec3(1.0), bar * mix(0.26, 0.95, in1(at - p.x))), vec3(1.0), knob);
    float a = max(m, max(in1(-s), max(bar, knob))) * u_show;
` + END;

/**
 * The sport displays: two bands like the rev band (mt_road.js), smaller and narrower, with their scales (u_scale: a step and how many, of
 * either). u_frac: how full.
 */
const sport = () => HEAD + `uniform vec2 u_frac;
uniform vec4 u_scale;
` + OVER + FIGURE + `const float Q = ${f(BANDS.k)};
const float QX = ${f(BANDS.kx)};
float i1(float d) { return clamp(d * Q + 0.5, 0.0, 1.0); }
float ix(float d) { return clamp(d * QX + 0.5, 0.0, 1.0); }
float sp(float x, float l, float r) { return ix((x - l) * 0.866) * ix((r - x) * 0.866); }
float ro(float y, float l, float r) { return i1(y - l) * i1(r - y); }
void main() {
` + P + `    float lean = (${f(BANDS.foot - 5)} - p.y) * K, nm = step(${f(BANDS.x[1] - 14)}, p.x - lean);
    float x0 = mix(${f(BANDS.x[0])}, ${f(BANDS.x[1])}, nm), full = mix(u_frac.x, u_frac.y, nm);
    float t = (p.x - lean - x0) / QX, y = 622.0 - (${f(BANDS.foot - 5)} - p.y) / Q;
    const float top = ${f(622 - (BANDS.foot - 5 - BANDS.top) / BANDS.k)};
    float len = 611.0 - top - 22.0, py = 611.0 - len * full;
    float run = ro(y, top, 622.0), above = i1(py - 11.0 - y), below = i1(y - py - 6.0);
    vec2 scale = mix(u_scale.xy, u_scale.zw, nm);
    float gap = len / scale.y, row = clamp(floor((611.0 - y) / gap + 0.5), 0.0, scale.y);
    if (t > -4.0 && t < 180.0) {
        over(vec3(0.0), sp(t, 0.0, 172.0) * run);
        over(mix(${c3(92, 31, 8)}, ${c3(62, 24, 7)}, smoothstep(560.0, 622.0, y)), 0.8 * ix(6.5 - abs(t - 7.3) * 0.866) * run);
        over(${c3(82, 19, 15)}, ix(2.4 - abs(t - 20.5) * 0.866) * run * above);
        over(${c3(31, 14, 14)}, sp(t, 28.0, 114.0) * run * above);
        over(${c3(84, 17, 14)}, i1(2.8 - abs(y - 611.0 + gap * row)) * sp(t, 124.0, 149.0) * above * run);
        vec3 lit = mix(${c3(232, 60, 53)}, ${c3(128, 32, 27)}, clamp((y - py - 14.0) / max(606.0 - py, 40.0), 0.0, 1.0));
        over(lit, sp(t, 21.0, 149.0) * below * i1(622.0 - y));
        over(lit * 0.66, sp(t, 149.0, 169.0) * below * i1(622.0 - y));
        over(lit * 0.84, sp(t, 157.0, 166.0) * below * i1(622.0 - y));
        over(mix(${c3(240, 64, 56)}, ${c3(142, 35, 30)}, smoothstep(0.0, 130.0, py - y)), ix(6.6 - abs(t - 161.0) * 0.866) * ro(y, top, py - 4.0));
        over(mix(${c3(176, 181, 182)}, ${c3(112, 117, 117)}, abs(y - py + 1.0) / 6.5), i1(6.0 - abs(y - py)) * sp(t, 17.0, 168.0));
        over(${c3(140, 35, 30)}, ro(y, 624.0, 633.0) * sp(t, 0.0, 168.0));
    } else if (p.y > ${f(BANDS.top - 10)}) {
        /* the scale's figures, each at its row; the nearest to the pointer white */
        const float cap = 14.0;
        float n = row * scale.x, h = floor(n / 100.0), e = floor(mod(n, 100.0) / 10.0), yr = ${f(BANDS.foot - 5)} - (11.0 + gap * row) * Q;
        float xs = x0 + (${f(BANDS.foot - 5)} - yr) * K + ${f(BANDS.w + 11)}, one = h > 0.5 && h < 1.5 ? 11.6 : 18.6;
        vec4 s = h > 0.5 ? vec4(xs, xs + one, xs + one + 18.6, h + 32.0 * e) : e > 0.5 ? vec4(xs, xs + 18.6, 9999.0, e + 1024.0 * 31.0) : vec4(xs, 9999.0, 9999.0, 1024.0 * 31.0 + 992.0);
        float near = abs(row - full * scale.y);
        vec3 ink = mix(${c3(236, 238, 238)}, mix(${c3(150, 112, 112)}, ${c3(104, 82, 84)}, smoothstep(0.6, 2.5, near)), smoothstep(0.35, 0.65, near));
        over(ink, figure(p, s, yr - cap / 2.0, cap));
    }
` + END;

/** Distances to simple shapes, for the small drawings of the bottom row and the cruise control. */
const SHAPES = `float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
float rbox(vec2 p, vec2 h, float r) { vec2 e = abs(p) - h + r; return min(max(e.x, e.y), 0.0) + length(max(e, 0.0)) - r; }
`;
const BF = BAR.fields;
/** ID8's own bottom row (mt_road.js bar8): black over BMW's, three slanted fields, the fuel pump by the range, a snowflake by the temperature at 3 °C or colder.
 * Drawn in pieces beside BMW's gear (C.CAR.gearBlock), never over it. */
const bar = () => HEAD + `uniform float u_fields;
uniform vec2 u_cold;
` + OVER + SHAPES + `void main() {
` + P + `    over(vec3(0.0), in1(p.y - ${f(BAR.top)}));
    /* the fields: blue, brighter at the top */
    float s = p.x + ${f(BAR.slope)} * (p.y - ${f(BAR.top)}), y = p.y - ${f(BAR.top + 1)};
    if (u_fields > 0.5 && (u_fields < 1.5 || (s >= ${f(BF[1])} && s <= ${f(BF[2] - BAR.gap)})) && s > ${f(BF[0] - 4)} && s < ${f(BF[3] + 4)} && y > -2.0) {
        float l = ${f(BF[0])}, r = ${f(BF[1] - BAR.gap)};
        if (s > ${f(BF[1] - BAR.gap / 2)}) { l = ${f(BF[1])}; r = ${f(BF[2] - BAR.gap)}; }
        if (s > ${f(BF[2] - BAR.gap / 2)}) { l = ${f(BF[2])}; r = ${f(BF[3])}; }
        float m = in1((s - l) * 0.85) * in1((r - s) * 0.85) * in1(y) * in1(${f(BAR.h)} - y), g = clamp(y / ${f(BAR.h)}, 0.0, 1.0);
        vec3 c = mix(${c3(70, 104, 206)}, ${c3(40, 62, 150)}, g);
        c += ${c3(60, 74, 92)} * in1(1.6 - y);
        over(c, m);
    }
    /* an arrow to a fuel pump */
    vec2 q = p - vec2(${f(BAR.pump.x)}, ${f(BAR.pump.y)});
    if (abs(q.x) < 34.0 && abs(q.y) < 18.0) {
        float d = min(seg(q, vec2(-27.0, 1.0), vec2(-15.0, 1.0)), min(seg(q, vec2(-19.0, -4.0), vec2(-14.0, 1.0)), seg(q, vec2(-19.0, 6.0), vec2(-14.0, 1.0)))) - 1.4;
        float pump = max(rbox(q - vec2(1.0, 0.0), vec2(8.0, 11.5), 2.0), -rbox(q - vec2(1.0, -5.0), vec2(4.6, 3.4), 0.5));
        float hose = min(min(seg(q, vec2(9.0, -1.0), vec2(13.0, 1.0)), seg(q, vec2(13.0, 1.0), vec2(13.0, 8.0))), min(seg(q, vec2(13.0, 8.0), vec2(16.6, 8.0)), min(seg(q, vec2(16.6, 8.0), vec2(16.6, -4.0)), seg(q, vec2(16.6, -4.0), vec2(12.6, -9.0))))) - 1.1;
        d = min(d, min(pump, min(hose, rbox(q - vec2(1.0, 12.4), vec2(10.0, 1.2), 0.4))));
        over(vec3(0.90, 0.92, 0.95), in1(-d));
    }
    /* a snowflake */
    if (u_cold.x > 0.0) {
        vec2 z = p - vec2(u_cold.y, ${f(BAR.flake.y)});
        float r = length(z);
        if (r < 14.0) {
            float an = mod(atan(z.y, z.x) + 0.5235988, 1.0471976) - 0.5235988;
            vec2 w = vec2(cos(an), abs(sin(an))) * r;
            over(${c3(130, 206, 255)}, u_cold.x * in1(1.2 - min(seg(w, vec2(0.0), vec2(11.0, 0.0)), seg(w, vec2(6.2, 0.0), vec2(9.4, 3.4)))));
        }
    }
` + END;

/**
 * The cruise control's box under the speed, and the limiter's in the same shape: a dark plate with an edge in its colour, and its symbol: the road
 * ahead in bars (u_kind.y of four lit, 0 all), or a gauge over LIM. u_level: how much of it is there.
 */
const BX = BAR.box;
const cruise = () => HEAD + `uniform vec3 u_col;
uniform vec2 u_kind;
uniform float u_level;
` + OVER + SHAPES + `void main() {
` + P + `    vec2 c = p - vec2(${f(BX.x + BX.w / 2)}, ${f(BX.y + BX.h / 2)});
    c /= ${f(BX.scale)}; p = c + vec2(${f(BX.x + BX.w / 2)}, ${f(BX.y + BX.h / 2)});
    float d = rbox(c, vec2(${f(BX.w / 2 - 2)}, ${f(BX.h / 2 - 2)}), ${f(BX.r)});
    over(vec3(0.020, 0.028, 0.038), 0.86 * in1(-d));
    over(u_col, 0.72 * in1(0.9 - abs(d + 0.4)));
    vec2 q = p - vec2(${f(BX.x + 44)}, ${f(BX.y + BX.h / 2)});
    if (u_kind.x < 0.5) {
        /* four bars, each wider than the one above */
        float n = floor((q.y + 18.0) / 9.5), yy = q.y + 18.0 - n * 9.5;
        if (n >= 0.0 && n < 4.0) over(u_col, (u_kind.y < 0.5 || n > 3.5 - u_kind.y ? 1.0 : 0.30) * in1(yy) * in1(6.8 - yy) * in1((10.0 + n * 3.6 + yy * 0.34 - abs(q.x)) * 0.92));
    } else {
        vec2 z = q - vec2(0.0, -5.0);
        float r = length(z), arc = abs(r - 14.0) - 1.7;
        if (z.y > 7.0 && abs(z.x) < z.y * 1.25) arc = 9.0;
        float hand = seg(z, vec2(0.0), vec2(7.0, -7.0)) - 1.5, dot_ = r - 3.0;
        float mark = max(max(abs(dot(z - vec2(14.6, -14.6), vec2(0.7071, 0.7071))) - 4.6 + 0.9 * dot(z - vec2(14.6, -14.6), vec2(-0.7071, 0.7071)), -dot(z - vec2(14.6, -14.6), vec2(-0.7071, 0.7071)) - 4.0), dot(z - vec2(14.6, -14.6), vec2(-0.7071, 0.7071)) - 5.0);
        over(u_col, in1(-min(min(arc, mark), min(hand, dot_))));
    }
    a *= u_level;
` + END;

/** The speed-limit sign without its figure. part: 'id7' (it grows and glows while it changes), 'id8', or 'bar' (in ID8's own bottom row). u_seen: it fades over the limit. */
const sign = (part) => {
    const S = C.PANELS.limit;
    const SP = part === 'bar' ? BAR.sign : SIGN_POS;
    return HEAD + (part === 'id7' ? '' : 'uniform float u_seen;\n') + `uniform vec2 u_sign;
` + OVER + `void main() {
` + P + (part !== 'id7' ? `    float r = length(p - vec2(${f(SP.cx)}, ${f(SP.cy)}));
    over(${c3(196, 4, 6)}, in1(${f(SP.r)} - r));
    over(${c3(246, 249, 249)}, in1(${f(SP.r * 0.77)} - r));
    a *= u_seen;
` : `    float r = length(p - vec2(${f(S.cx)}, ${f(S.cy)})), z = u_sign.x;
    float halo = max(0.0, 1.0 - max(0.0, r - ${f(S.r)} * z) / ${f(S.halo)});
    over(vec3(1.0, 0.55, 0.50), 0.6 * min(u_sign.y, 1.0) * halo * halo);
    over(vec3(0.96), 1.0 - smoothstep(-0.55, 0.55, r - ${f(S.r)} * z));
    over(vec3(0.86, 0.06, 0.08), (1.0 - smoothstep(-0.55, 0.55, abs(r - ${f(S.r * (S.ring[0] + S.ring[1]) / 2)} * z) - ${f(S.r * (S.ring[1] - S.ring[0]) / 2)} * z)) * step(0.05, z));
`) + END;
};

/** The way out: black over all, u_leave.x how far; y: how far the place of BMW's own mark is open. Never over BMW's gear. */
const leave = () => { const W = C.LEAVE.window, G = C.CAR.gearBlock; return HEAD + `uniform vec2 u_leave;
void main() {
` + P + `    float d = max(max(${f(W.x)} - p.x, p.x - ${f(W.x + W.w)}), max(${f(W.y)} - p.y, p.y - ${f(W.y + W.h)}));
    float a = u_leave.x * (1.0 - u_leave.y * (1.0 - smoothstep(0.0, ${f(W.fade)}, d)));
    if (p.y > ${f(G.y - 1)} && p.x > ${f(G.x - 1)} && p.x < ${f(G.x + G.w + 1)}) a = 0.0;
    gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`; };

/** Where a turn stands (mt_turn.js): went 0 to 1 the curtain coming down, 1 to 2 going up. u_time is the renderer's (seconds, highp for a long drive); u_leg: phase, start, how long. */
const TURNED = `uniform highp float u_time;
uniform highp vec3 u_leg;
float went() { return u_leg.x + clamp((u_time - u_leg.y) / u_leg.z, 0.0, 1.0); }
`;
/**
 * The curtain: black above a level line of light, which comes down and goes up again. The light is on the rev gauge (u_kind.x 0: ID7's two brackets, 1: ID8's
 * slanted band), as if its pointer drew it. Going up it uncovers the gauge at once, the rest over some way behind it. u_kind.y 1: the light alone, going up.
 */
const band = (c) => [c.ex, c.ey, c.a, c.b].map(f).join(', ');
const curtain = () => HEAD + TURNED + `uniform vec2 u_kind;
void main() {
` + P + `    float s = went(), up = step(1.0, s), t = up > 0.5 ? s - 1.0 : s, e = t * t * (3.0 - 2.0 * t);
    /* down: gathering way; up: setting off softly, then at an even pace, and out at the top until the last of the dark behind it has gone too */
    float y = up > 0.5 ? mix(672.0, u_kind.y > 0.5 ? -90.0 : -330.0, mix(t, e, 0.55)) : mix(-60.0, 672.0, mix(t * t, e, 0.5)), d = p.y - y;
    float h = (p.y - 345.0) / 285.0, x;
    if (u_kind.x < 0.5) x = (abs(p.x - 960.0) - 422.0 - (40.0 - 109.0 * h) * h) / 78.0;
    else if (u_kind.x < 1.5) x = (p.x - ${f(TACH.u + 92)} + K * p.y) / 104.0;
    /* (ID8+ and ID8.5: both bands) */
    else { vec4 c = u_kind.x < 2.5 ? vec4(${band(PLUS.outer)}) : vec4(${band(CURVE.outer)}); h = p.y - c.y; x = (min(p.x, 1920.0 - p.x) - c.x - c.z * h - c.w * sqrt(h * h + 80.0) - (u_kind.x < 2.5 ? 42.0 : 60.0)) / 92.0; }
    float near = 1.0 / (1.0 + x * x * x * x), lit = 0.0;
    if (abs(d) < 170.0) {
        float core = clamp(1.0 - abs(d) / 3.0, 0.0, 1.0), halo = 1.0 / (1.0 + d * d / 110.0), tail = d > 0.0 ? 1.0 - d / 170.0 : 0.0;
        lit = near * (core + 0.55 * halo + 0.24 * tail * tail) + 0.16 * core + 0.05 * halo;
        lit *= smoothstep(0.0, 0.08, t) * (up > 0.5 ? 1.0 : 1.0 - smoothstep(0.92, 1.0, t)) * mix(1.0, 0.75, u_kind.y);
    }
    float white = near * clamp(1.0 - abs(d) / 2.5, 0.0, 1.0), dark = 0.0;
    if (u_kind.y < 0.5) {
        dark = clamp(0.5 - d / 8.0, 0.0, 1.0);
        if (up > 0.5) dark = max(dark, smoothstep(1.7, 3.0, abs(x)) * (1.0 - smoothstep(0.0, 300.0, d)));
        else dark = max(dark, 0.35 * e);
        if (s <= 0.0 || s >= 2.0) dark = 0.0;
    }
    vec3 c = mix(vec3(1.0, 0.17, 0.12), vec3(1.0, 0.86, 0.80), white);
    lit = clamp(lit, 0.0, 1.0);
    float a = lit + dark * (1.0 - lit);
    vec3 col = a > 0.0 ? c * lit / a : vec3(0.0);
` + END;

module.exports = { GLSL: { HEAD, END, P, OVER, FIGURE, SHAPES, f, c3 }, curtain, music7, SCALE, leave, bar, cruise, wing, music, sport, car, doors, f97, tyres, figures, tach, numerals, mini, dots, sign };
