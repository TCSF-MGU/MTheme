'use strict';
/**
 * mt_plus.js - the two themes ID8+ (id 'mplus') and ID8.5 ('m85'): where everything of them is on the panel, and what their layers and texts show. Pure, Node 8.
 *
 * Both have two bands bent like a chevron, the speed's on the left and the revs' on the right, its mirror image, and the page of the BC button between them.
 *   ID8+    a blue and a red band, the speed and the gear on blue plates; pages: map, song, engine, sport, the car, tyres, trip values
 *   ID8.5   two white contours whose light rises from orange to red, the speed and the gear outside them; pages: map, song
 * Drawn in the car by mt_plus_shaders.js, over what never moves (mt_back.js; tools/bake_plus.js draws that).
 *
 *   PLUS, CURVE          a band's shape: its contours by top, elbow and foot, the rows of its scale
 *   at(shape, name, y)   x of one of its contours (the left band's)
 *   row(shape, side, v)  the row of a value: km/h on the left, x1000 rpm on the right
 *   applyView(input, ctx)  uniforms, texts and layers of either theme (called by mt_view.js build)
 *   HOSTS, PLACES        the phone's map; where the layers shared with ID8 stand here
 */
const C = require('./mt_config');
const F = require('./mt_fonts');
const Fm = require('./mt_format');
const Road = require('./mt_road');
const Sport = require('./mt_sport');
const { HOST } = require('./mt_map');

const num = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * A contour is two straight lines with a rounded elbow: x = ex + a d + b sqrt(d^2 + r^2), d = y - ey. Given by a point of the upper one and a point of the lower one
 * with their slopes (px across for one down).
 */
function contour(up, down, sUp, sDown, r) {
    // up: x falls by sUp a px; down: x rises by sDown a px
    const ey = (up[0] + sUp * up[1] - down[0] + sDown * down[1]) / (sUp + sDown), ex = up[0] - sUp * (ey - up[1]);
    return { ex, ey, a: (sDown - sUp) / 2, b: (sDown + sUp) / 2, r };
}
const at = (c, y) => c.ex + c.a * (y - c.ey) + c.b * Math.sqrt((y - c.ey) * (y - c.ey) + c.r * c.r);

/** ID8+. Rows: 0 at the foot, eight equal steps. */
const PLUS = {
    top: 95, bottom: 630,
    outer: contour([227.6, 94.5], [324, 630], 0.53, 0.640, 9), edge: contour([242.6, 94.5], [338, 630], 0.53, 0.640, 9),
    in0: contour([263, 94.5], [351, 630], 0.53, 0.640, 9), in1: contour([318, 94.5], [414, 630], 0.53, 0.640, 9),
    thin: contour([325.5, 94.5], [390.5, 630], 0.53, 0.640, 9),
    rows: [611.5, 554.6, 497.7, 440.8, 383.9, 327, 270.1, 213.2, 156.3],
    width: 74,                              // the lit part's, and its pointer's
    numeral: { cap: 23, gap: 15 },
    gauge: { x: 320.5, y0: 421, y1: 604, slope: 0.587, half: 10 },
};
/** ID8.5. Its steps differ, as its contour's length does. */
const CURVE = {
    top: 74, bottom: 639,
    outer: contour([531, 74], [566, 639], 0.808, 0.622, 5), edge: contour([548, 74], [579, 639], 0.808, 0.622, 4),
    inner: contour([638.7, 76], [673, 639], 0.657, 0.541, 3),
    rows: [[636, 553, 469, 383, 297, 221, 150, 77], [638, 564, 490, 417, 344, 274, 209, 144, 80]],
    numeral: { cap: 22, gap: 15 },
};
/** km/h of the rows. */
const KMH = { mplus: [0, 30, 60, 90, 120, 150, 180, 220, 260], m85: [0, 30, 60, 90, 120, 160, 200, 260] };

const lerp = (rows, marks, v) => {
    if (v <= marks[0]) return rows[0];
    for (let i = 1; i < marks.length; i++) if (v <= marks[i]) return rows[i - 1] + (rows[i] - rows[i - 1]) * (v - marks[i - 1]) / (marks[i] - marks[i - 1]);
    return rows[rows.length - 1];
};
const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];
/** The row of a speed (side 0) or of revs (side 1, rpm). */
function row(theme, side, v) {
    const x = num(v) ? v : 0;
    if (theme === 'mplus') return lerp(PLUS.rows, side ? NINE : KMH.mplus, side ? x / 1000 : x);
    return lerp(CURVE.rows[side], side ? NINE : KMH.m85, side ? x / 1000 : x);
}
const r2 = (v) => Math.round(v * 100) / 100;

/* ---------------- the scales' numerals ---------------- */
/** The wide face's strings as the bands' shader takes them (mt_road.js strings), one for each row: beside the contour, outside it. */
function numerals(theme, side) {
    const plus = theme === 'mplus', S = plus ? PLUS : CURVE, rows = plus ? S.rows : S.rows[side], marks = side ? NINE : KMH[theme], cap = S.numeral.cap;
    const list = rows.map((y, i) => {
        // (by its own middle, clear of the contour where that bends)
        const x = Math.min(at(S.outer, y - cap / 2), at(S.outer, y + cap / 2)) - S.numeral.gap;
        const lift = !plus && i === 0 ? 14 : 0;
        return Road.layout(String(marks[i]), side ? 1920 - x + (lift ? 4 : 0) : x - (lift ? 4 : 0), 0, cap, side ? 'left' : 'right', 0.10, true);
    });
    return Road.strings(list, 9);
}

/* ---------------- where things are ---------------- */
/** The figures: speed, gear, and (ID8+) the speed in mph under it. x: middle (ID8.5's speed: its right end). */
const FIG = {
    mplus: { speed: { x: 527, y: 302, cap: 61, align: 'center' }, gear: { x: 1440, y: 302, cap: 61 }, second: { x: 606, y: 423, cap: 30 }, unit: { x: 606, y: 398 }, unit2: { x: 606, y: 480 } },
    m85: { speed: { x: 300, y: 448, cap: 65, align: 'right' }, gear: { x: 1644, y: 448, cap: 65 }, unit: { x: 312, y: 512 } },
};
/** The song: its cover's square, title and artist (mt_plus_shaders.js song). */
const SONG = { mplus: { x: 953, y: 300, size: 108, cx: 1007, title: 240, artist: 279, titleCap: 30, artistCap: 21, room: 440 }, m85: { x: 866, y: 226, size: 189, cx: 960, title: 500, artist: 546, titleCap: 30, artistCap: 21, room: 440 } };
/** The phone's map in each theme (mt_map.js HOST; src_w a multiple of 64). */
const HOSTS = {
    mplus: Object.assign({}, HOST, { x: 416, y: 122, w: 1088, h: 480, src_x: 0, src_y: 0, src_w: 1088, src_h: 480, card_x: 960, card_top: 141, card_w: 460 }),
    m85: Object.assign({}, HOST, { x: 480, y: 116, w: 960, h: 480, src_x: 64, src_y: 0, src_w: 960, src_h: 480, card_x: 960, card_top: 132, card_w: 460 }),
};
/** How far the layers that ID8 has too stand from their place there. */
const PLACES = { mplus: { car: [498, 4], doors: [498, 4], f97: [498, 4], cruise: [-428, 4] }, m85: { cruise: [-772, 30] } };
/** The engine's bars: x of a bar's ends, the first one's row, the way to the next. */
const BARS = { x0: 846, x1: 1104, y: 262, step: 70, cap: 17, icon: 792 };
/** ID8.5's bottom row: the fuel and coolant bars, x of their ends, their row. */
const LOW = { fuel: [106, 320], water: [1712, 1876], y: 693, h: 9, pump: { x: 48, y: 683 } };

/* ---------------- the view ---------------- */
const TEXTS = ['title1', 'title2', 'setup0', 'setup1', 'setup2', 'setup3', 'odoValue', 'r1Value', 'r2Value'];
const VALUES = ['odoValue', 'r1Value', 'r2Value', 'title2'];
/** The BC pages with values, as ID8 has them: a title and four rows. */
function lines(page, t, input) {
    const v = (x, unit, digits) => (num(x) ? (digits ? x.toFixed(digits) : String(Math.round(x))) + unit : '--');
    const trip = num(t.tripKm) ? (t.tripKm < 100 ? t.tripKm.toFixed(1) : Math.round(t.tripKm)) + ' km' : '--', cons = v(t.consumption, ' l/100', 1), avg = v(t.avgSpeed, ' km/h'), range = v(t.rangeKm, ' km'), time = Road.fmtTime(t.tripMin);
    if (page === 'range') return ['RANGE', [['Range', range], ['Fuel', v(t.fuelL, ' L')], ['Consumption', cons], ['Outside temp.', Fm.outside(t.outside) + ' \u00b0C']]];
    if (page === 'dist') return ['DISTANCE', [['Distance', trip], ['Driving time', time], ['Avg. speed', avg], ['Range', range]]];
    if (page === 'setup') return ['SETUP', [['Mode', String(input.mode || 'COMFORT').toUpperCase()], ['Gear', Road.gearText(t)], ['Oil temp.', v(t.oil, ' \u00b0C')], ['Fuel', v(t.fuelL, ' L')]]];
    return ['TRIP', [['Consumption', cons], ['Avg. speed', avg], ['Distance', trip], ['Driving time', time]]];
}
/** The gear's own figure: its number alone in D, with S or M before it there; the lever's letter else. */
function gearWord(t) {
    const s = Road.gearText(t);
    return /^D\d+$/.test(s) ? s.slice(1) : s;
}
const part = (v, lo, hi) => (num(v) ? Math.round(clamp((v - lo) / (hi - lo), 0, 1) * 1000) / 1000 : 0);
/** The engine's bars: each with its three figures, how full it is, and where red (or blue) begins on it. */
function bars(page, t, sport) {
    const s = sport || {}, cv = s.cvMax || 250, nm = s.nmMax || 500, on = (v, f) => (num(v) ? f : -1);
    const power = { kind: 3, of: on(s.cv, part(s.cv, 0, cv)), marks: ['0', String(cv / 2), String(cv)], unit: 'CV' }, boost = { kind: 0, of: on(t.boost, part(t.boost, 0, 2)), marks: ['0', '1', '2'], unit: 'bar' };
    if (page === 'sport') return [power, { kind: 4, of: on(s.nm, part(s.nm, 0, nm)), marks: ['0', String(nm / 2), String(nm)], unit: 'Nm' }, boost];
    return [boost, { kind: 1, of: on(t.coolant, part(t.coolant, 70, 130)), marks: ['70', '100', '130'], unit: '\u00b0C' }, { kind: 2, of: on(t.oil, part(t.oil, 50, 150)), marks: ['50', '100', '150'], unit: '\u00b0C' }, power];
}
/** A text at x (its left end, middle or right end) in its layer's own size (mt_view.js TEXTS) times scale. */
function place(ctx, name, text, o) {
    if (name === "setup0" || name === "setup1" || name === "title1") text = require("./mt_local").tr(text,ctx.en);
    const s = ctx.TEXT[name], k = s.psize / s.rect.size * (o.scale || 1), w = F.width(F[s.face], text, s.cap * k, s.spacing * k), x0 = o.align === 'right' ? o.x - w : o.align === 'center' ? o.x - w / 2 : o.x;
    ctx.TX[name] = { text, color: o.color, scale: o.scale || 1, px: Math.round(s.align === 'center' ? x0 + w / 2 : s.align === 'right' ? x0 + w : x0), y: o.y };
}
const PAGES = { mplus: ['map', 'music', 'car', 'temps', 'sport', 'indiv', 'trip', 'range', 'dist', 'setup'], m85: ['map', 'music'] };

function applyView(input, ctx) {
    const { U, TX, show, bright, pal, rgba } = ctx, theme = input.theme, plus = theme === 'mplus', t = input.t || {}, get = input.get || (() => undefined);
    ctx.en = get("clusterLang") === "en";
    const bg = U.bg || {}, keep = { limit: 1, msg: 1 };
    Object.keys(TX).forEach((k) => { if (!keep[k] && TX[k]) TX[k] = { text: '', color: TX[k].color }; });
    delete U.road; delete U.side;
    show.theme = theme; show.road = false; show.strip = false; show.lim = show.acc = show.song7 = false; show.centre = true;
    const cal = 1 + (Number(get('speedCal')) || 0) / 100, v = num(t.speed) ? t.speed * cal : null, wanted = (get('bcMode') || 'mtrack') === 'mtrack' && input.bc ? input.bc.page : null;
    const page = PAGES[theme].indexOf(wanted) >= 0 ? wanted : plus ? 'trip' : 'none';
    show.map = page === 'map'; show.music = page === 'music'; show.car = page === 'car'; show.sport = false; show.bars = page === 'temps' || page === 'sport' || page === 'indiv';
    show.page = page;

    /* the bands */
    const R = FIG[theme], sc = input.sc || { max: 8000, warn: 5000, redline: 6000 }, soft = rgba(pal.label, bright * 0.95), white = rgba([0.97, 0.98, 1], bright);
    U.bandL = { u_bright: [bright], u_py: [r2(row(theme, 0, num(input.glideSpeed) ? input.glideSpeed * cal : v))], u_marks: numerals(theme, 0), u_zone: [-1, -1] };
    U.bandR = { u_bright: [bright], u_py: [r2(row(theme, 1, input.rpm))], u_marks: numerals(theme, 1), u_zone: [r2(row(theme, 1, Math.min(8000, sc.warn))), r2(row(theme, 1, Math.min(8000, sc.redline)))] };
    if (plus) {
        const G = PLUS.gauge, tank = Number(get('tankLitres')) || 59, fuel = num(t.fuelL) ? clamp(t.fuelL / tank, 0, 1) : -1, oil = num(t.oil) ? clamp((t.oil - 50) / 100, 0, 1) : -1;
        const low = (num(t.rangeKm) && t.rangeKm < C.GAUGE.fuel.reserveKm) || (fuel >= 0 && fuel < C.GAUGE.fuel.low);
        const lab = (s, y, side) => { const x = G.x + G.slope * (y - G.y0) + 24; return Road.layout(s, side ? 1920 - x : x, 0, 19, side ? 'right' : 'left', 0.09, true); };
        U.bandL.u_val = [fuel, low ? 1 : 0]; U.bandR.u_val = [oil, 0];
        U.bandL.u_lab = Road.strings([lab('1', 431, 0), lab('1/2', 512, 0), lab('0', 594, 0)], 3);
        U.bandR.u_lab = Road.strings([lab('150', 431, 1), lab('100', 512, 1), lab('50', 594, 1)], 3);
        place(ctx, 'podC', '\u00b0C', { color: soft, x: 1530, align: 'center', y: 482, scale: 0.85 });
    }
    /* the figures */
    const sp = num(v) ? String(Math.round(v)).slice(0, 3) : '--', mph = plus && get('speed2') === 'mph', mp = mph && num(v) ? String(Math.round(v / 1.609344)).slice(0, 3) : '';
    U.digits = {
        u_bright: [bright], u_src: Road.strings([Road.layout(sp, R.speed.x, 0, R.speed.cap, R.speed.align, plus ? 0.16 : 0.08, true), Road.layout(gearWord(t), R.gear.x, 0, R.gear.cap, 'center', 0.14, true), mp ? Road.layout(mp, R.second.x, 0, R.second.cap, 'right', 0.14, true) : []], 3),
        u_at: [R.speed.y, R.speed.cap, mp ? R.second.y : 9999, mp ? R.second.cap : 1],
    };
    place(ctx, 'unit2', 'km/h', { color: plus ? white : soft, scale: 1.25, x: R.unit.x, align: plus ? 'right' : 'left', y: R.unit.y });
    if (mp) place(ctx, 'unit', 'mph', { color: rgba([0.49, 0.63, 0.94], bright), x: R.unit2.x, align: 'right', y: R.unit2.y });

    /* the page */
    const q = SONG[theme];
    if (show.map || show.music || page === 'none') {
        const none = show.map ? ['No map', 'Start CarPlay'] : show.music ? (input.music && input.music.deaf ? ['No player answers', 'See BC widgets'] : ['Nothing playing', 'Start the music']) : ['', ''];
        place(ctx, 'setup0', none[0], { color: rgba(pal.value, bright), x: 960, align: 'center', y: plus ? 250 : 340 });
        place(ctx, 'setup1', none[1], { color: rgba(pal.label, bright * 0.8), scale: 0.85, x: 960, align: 'center', y: plus ? 282 : 372 });
    }
    Road.songWords(show.music ? input.music : null, { U, TX, bright, rgba, look: q });
    if (U.music) { const of = U.music.texts; U.music.texts = (s) => { const x = of(s); x.songArtist.color = rgba([0.55, 0.72, 0.98], bright); return x; }; }
    if (plus && !show.map && !show.music && !show.car) {
        if (show.bars) {
            const tyres = page === 'indiv', list = tyres ? [] : bars(page, t, input.sport), ink = rgba([0.90, 0.92, 0.95], bright);
            U.gauges = { u_bright: [bright], u_kind: [tyres ? 1 : 0, list.length], u_of: list.map((b) => b.of).concat([-1, -1, -1, -1]).slice(0, 4), u_icon: list.map((b) => b.kind).concat([0, 0, 0, 0]).slice(0, 4), u_wheels: bg.u_wheels || [0, 0, 0, 0],
                u_lab: Road.strings([].concat(...list.map((b, i) => b.marks.map((m, j) => Road.layout(m, [BARS.x0 - 2, (BARS.x0 + BARS.x1) / 2, BARS.x1 + 2][j], 0, BARS.cap, ['left', 'center', 'right'][j], 0.08, true)))), 12) };
            list.forEach((b, i) => { place(ctx, 'setup' + i, b.unit, { color: soft, scale: 0.8, x: BARS.x1 + 18, y: BARS.y + BARS.step * i + BARS.cap }); });
            if (tyres) {
                const tp = t.tyreP || {}, tt = t.tyreT || {}, fp = (x) => (num(x) ? clamp(x, 0, 9.9).toFixed(1) + ' bar' : '-- bar'), ft = (x) => (num(x) ? clamp(Math.round(x), -99, 999) + ' \u00b0C' : '-- \u00b0C');
                ['FL', 'FR', 'RL', 'RR'].forEach((w, i) => {
                    const x = i % 2 ? 1052 : 868, y = i < 2 ? 322 : 482, right = !(i % 2), a = fp(tp[w]), b = ft(tt[w]);
                    place(ctx, 'setup' + i, a, { color: ink, x, align: right ? 'right' : 'left', y });
                    place(ctx, VALUES[i], b, { color: soft, scale: 0.8, x, align: right ? 'right' : 'left', y: y + 28 });
                });
            }
        } else {
            const L = lines(page, t, input);
            place(ctx, 'title1', L[0], { color: rgba([0.55, 0.80, 1.0], bright * 0.96), scale: 1.15, x: 960, align: 'center', y: 226 });
            L[1].forEach((r, i) => {
                TX['setup' + i] = { text: r[0], color: rgba(pal.label, bright * 0.86), scale: 0.90, px: 796, y: 282 + i * 62 };
                TX[VALUES[i]] = { text: r[1], color: rgba(pal.value, bright), scale: 1.04, px: 1000, y: 282 + i * 62 };
            });
        }
    }
    U.word = Road.carState(t, input.doors, input.warned);

    /* the bottom row, the sign, the cruise control */
    Road.bar8(input, { U, TX, show, bright, rgba, get, t });
    if (!plus && show.bar) low85(input, { U, TX, show, bright, rgba, get, t });
    if (TX.limit && TX.limit.text) {
        const S = Road.BAR.sign, scale = Math.round((TX.limit.text.length >= 3 ? 0.80 : 0.96) * S.r / Road.SIGN_POS.r * 100) / 100, seen = num(input.sign && input.sign.level) ? input.sign.level : 1;
        if (!show.bar) TX.limit = { text: '', color: TX.limit.color };
        else TX.limit = Object.assign({}, TX.limit, { px: S.cx, y: Math.round(S.cy + (25 * scale) / 2), scale, color: TX.limit.color.slice(0, 3).concat([seen]) });
    }
}
/** ID8.5's own bottom row: the range over the fuel, the clock, the driving mode in red (or the street), the temperature and the coolant's bar beside BMW's gear. */
function low85(input, ctx) {
    const { U, TX, show, bright, rgba, get, t } = ctx, white = rgba([0.90, 0.91, 0.94], bright), soft = rgba([0.62, 0.64, 0.68], bright);
    const r = num(t.rangeKm) ? Fm.int(t.rangeKm) : Fm.DASH, c = Fm.clock(t.clock, get('clock24') !== false), o = Fm.outside(t.outside), k = 0.86;
    const kind = get('bar8') || 'mode', street = kind === 'street' && t.street, word = kind === 'plain' ? '' : Road.modeWord(input.mode);
    const w = F.width(F.bar, r, 24 * k, 0) + 6 + F.width(F.lbl, 'km', 15, 0), x = (LOW.fuel[0] + LOW.fuel[1]) / 2 - w / 2;
    TX.barRange = { text: r, color: white, scale: k, px: Math.round(x), y: 681 };
    TX.barRangeUnit = { text: 'km', color: soft, scale: 0.88, px: Math.round(x + F.width(F.bar, r, 24 * k, 0) + 6), y: 681 };
    TX.barClock = { text: c, color: white, scale: 0.92, px: 366, y: 699 };
    TX.barPeriod = Object.assign({}, TX.barPeriod, { px: Math.round(366 + F.width(F.bar, c, 24 * 0.92, 0) + 6) });
    TX.barMode = { text: street || show.nativeRight ? '' : word, color: rgba([0.90, 0.20, 0.16], bright), px: 960, y: 693, scale: 1.05 };
    TX.barTag = { text: '', color: soft };
    const tw = F.width(F.bar, o, 24 * 0.92, 0);
    TX.barTemp = { text: show.nativeRight ? '' : o, color: white, scale: 0.92, px: 1562 };
    TX.barTempUnit = { text: show.nativeRight ? '' : '\u00b0C', color: soft, px: Math.round(1562 + tw + 6) };
    const tank = Number(get('tankLitres')) || 59;
    U.low = { u_bright: [bright], u_val: [num(t.fuelL) ? part(t.fuelL, 0, tank) : -1, num(t.coolant) ? part(t.coolant, 50, 130) : -1] };
}
/** What the revs and the speed move between two whole views. */
const motion = (theme, rpm, speed) => { const o = { bandR: { u_py: [r2(row(theme, 1, rpm))] } }; if (num(speed)) o.bandL = { u_py: [r2(row(theme, 0, speed))] }; return o; };

module.exports = { PLUS, CURVE, KMH, FIG, SONG, HOSTS, PLACES, BARS, LOW, PAGES, TEXTS, at, contour, row, numerals, applyView, motion, has: (theme) => theme === 'mplus' || theme === 'm85' };
