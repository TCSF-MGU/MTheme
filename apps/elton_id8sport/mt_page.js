'use strict';
/**
 * mt_page.js - MTheme's centre-screen app: Home, Preview, each theme's own settings (its BC pages, its
 * bottom row and signs), what is the same for all, RPM, Shift lights, Driving modes, Diagnostics, About. Drawn on the MGU App Kit's canvas screen (1600 x 520 logical px). With the kit's
 * GPU renderer every element registered with cv.target() takes a tap on the touchscreen and the iDrive
 * controller's turn and press, in drawing order (the rail first, then the page). Without it the same picture
 * goes to the HMI as an image and the kit's own settings list (the bar's "All settings") does the rest.
 * What opens over a page (a setting's values, Diagnostics > Car signals) is a sheet of the kit, which has the controller
 * while it is open: pushed left it closes, and the page's own place is still the one the controller was on.
 * Node 8. Every handler runs inside the engine's error guard.
 */
const G = require('./kit/gauges');
const themes = require('./kit/themes');
const { Recorder } = require('./kit/record');
const C = require('./mt_config');
const M = require('./mt_modes');
const Gd = require('./mt_guard');
const Pv = require('./mt_preview');
const Th = require('./mt_thumbs');
const Own = require('./mt_own');
const Probe = require('./mt_probe');
const { mono } = require('./mt_clock');
let Targets = [];
try { Targets = require('./mt_probe_targets'); if (!Array.isArray(Targets)) Targets = []; } catch (e) { Targets = []; }
const short = (name) => String(name).replace(/^de\.bmw\./, '');
/**
 * How the build on the head unit settled the car's signals (tools/build_app.py), for a photo: how its trial against
 * BMW's interface generator went and what it added (head), and each signal left out with the generator's own reason
 * (left: after the list, so the first photo shows what matters).
 */
function buildLines(t, width) {
    const out = ['# Build: ' + (t.trial || 'not built on a head unit, so nothing was tried or added')];
    const n = t.reduce((a, x) => a + Object.keys(x.fields || {}).length + (x.events || []).length, 0);
    const added = (Array.isArray(t.added) ? t.added.map(short) : []).concat(n ? [n + ' speed-limit signals in ' + t.length + ' interfaces'] : []);
    if (t.trial) out.push('# Added: ' + (added.length ? added.join(', ') : 'nothing'));
    const left = [];
    (Array.isArray(t.rejected) ? t.rejected : []).forEach((r) => {
        const why = String(r.why).replace(/^(Error: )?\w+::\w+\(\) Failed due to (Error: )?/, '');
        Probe.wrap('! left out: ' + short(r.what) + ' - ' + why, width, '      ').forEach((l) => left.push(l));
    });
    return { head: out, left };
}

const W = 1600, H = 520;
const COL = {
    bg: '#050507', top: '#0e0c0a', text: '#eef0f4', dim: '#8d929c', faint: '#5c616b', line: '#ffffff14',
    card0: '#14161b', card1: '#0c0d11', edge: '#23262e', accent: '#f0a024', accentHi: '#ffc56b', red: '#ff3b30', green: '#4cd38a',
    pill: '#1d2027', pillOn: '#3a2a10',
};
const RAIL = { x: 16, y: 52, w: 244, h: 44, gap: 4 };
const CX = 284, CR = 1584;
/** Characters a line of the Car signals lists has room for (14 px, in capitals too). */
const CH = 180;
const TABS = [
    ['home', "主页"], ['preview', "主题预览"], ['modes', "驾驶模式"], ['themes', "各主题设置"], ['look', "通用设置"],
    ['rpm', "转速"], ['shift', "换挡提示灯"], ['diag', "诊断"], ['about', "关于"],
];
/** What is the same for every theme; each one's own settings: mt_own.js KEYS. */
const LOOK_KEYS = ['clusterLang', 'badgeStyle', 'tempEdge', 'brightness', 'nightDim', 'nightLevel', 'blackLevel', 'clock24', 'tankLitres', 'speedCal', 'revFeel', 'frameRate', 'modeTurn', 'goodbye', 'carHold', 'carSymbols', 'bcMode', 'bcPeekSec', 'vehicleModel', 'carMotion', 'powerMax', 'torqueMax'];
const THEMES = Own.IDS;
const RPM_KEYS = ['engineProfile', 'rpmMax', 'redline', 'warnBand', 'coldEngine', 'coldLimit', 'coldWarmC'];
const SHIFT_KEYS = ['shiftLights', 'shiftStart', 'shiftPoint', 'shiftFlash', 'gearFlash', 'shiftStyle', 'shiftLead'];
/** What the BC pages are called here, where a theme calls one otherwise, and the pictures of each theme's (mt_preview_art.js). */
const CARDS = { indiv: "胎压", map: "地图", music: "音乐", car: "车辆概览", sport: "运动仪表", trip: "行程", range: "续航", dist: "距离", temps: "发动机", setup: "车辆设置" };
const CARDS_OF = { mtrack: { indiv: "行程数据" }, mplus: { temps: "发动机仪表" } };
const SHOTS = { mtrack: 's_', mroad: '', mplus: 'p_', m85: 'c_' };
const PICTURE = { mtrack: 'id7', mroad: 'id8', mplus: 'id8plus', m85: 'id85' };
const MODE_KEYS = ['followMode', 'modeEcoPro', 'modeComfort', 'modeComfortPlus', 'modeSport', 'modeSportInd', 'modeSportPlus', 'modeAdaptive', 'modeFallback', 'fixedTheme'];
const SAFETY_KEYS = ['enabled', 'autoStart', 'ccGuard', 'doorView', 'doorSec', 'msgCut', 'speedTimeout'];

// the kit's own chrome (header tabs, the settings list) in MTheme's amber
Object.assign(themes.THEMES.m_tricolour, { sel: COL.accent, selText: '#ffffff', accent2: COL.accentHi, bg: COL.bg });

class Page {
    constructor(ctx, eng) {
        this.ctx = ctx; this.eng = eng;
        this.tab = 'home';
        this.own = 'mtrack';       // Each theme: whose settings, and which half of them
        this.half = 'bc';
        this.box = null;           // the sheet open over the page
        this.overlay = null;       // { mode, page, title, lines }: what it lists (Diagnostics > Car signals)
        this.note = '';
        this.noteAt = 0;
        this.touchedAt = -1e9;     // when something was last pressed here
        this.closedAt = -1e9;      // when a box closed last
        this.g = eng && eng.guard ? eng.guard.guard : (n, fn) => fn;
    }
    start() {
        const ctx = this.ctx;
        Th.onReady(() => this.kick());
        this.loop = ctx.loop('MAIN', 8, () => this.g('page draw', () => this.render())());
        if (this.eng) this.eng.on('status', () => this.kick());
        if (ctx.settings.onChange) ctx.settings.onChange(() => this.kick());
        if (ctx.onLayout) ctx.onLayout(() => this.kick());
    }
    /** The engine, started only now ("Start with the car" off: with the first look at the app, main.js). */
    attach(eng) {
        if (!eng || this.eng) return;
        this.eng = eng;
        if (eng.guard) this.g = eng.guard.guard;
        eng.on('status', () => this.kick());
        this.kick();
    }
    kick() { if (this.loop && this.loop.kick) this.loop.kick(); }
    goTab(id) { if (TABS.some((t) => t[0] === id)) { this.closeBox(); this.tab = id; this.touched(); } }
    /** Something was pressed: drawn at once, whatever the cluster is doing. */
    touched() { this.touchedAt = mono(); this.kick(); }
    get(k) { return this.ctx.settings.get(k); }
    set(k, v) { this.ctx.settings.set(k, v); this.touched(); }
    flash(msg) { this.note = msg; this.noteAt = mono(); this.touched(); }
    item(k) { return this.ctx.settings.item ? this.ctx.settings.item(k) : null; }
    display(k) { return this.ctx.settings.display ? this.ctx.settings.display(k) : String(this.get(k)); }
    /** The version in app.json (the kit hands the manifest over as ctx.spec). */
    version() { return ((this.ctx.spec && this.ctx.spec.version) || '') + ' · OEM-BADGE-V5 · F97-V2 · DISK-FIX'; }

    /* ---------------- drawing ---------------- */
    render() {
        const ctx = this.ctx, d = ctx.display;
        // (the car on its way on the cluster: this screen waits a moment, drawing it would hold the car up; not when someone is using it)
        const out = this.eng && this.eng.out, at = d && d.focusKey, t = mono();
        if (at !== this.focusWas) { this.focusWas = at; this.touchedAt = t; }
        if (this.lastCv && out && out.moving && out.moving() && !(t - this.touchedAt < 1500)) return ctx.ui.image('MAIN_GFX', this.lastCv);
        // a sheet is over the page (ours or the kit's settings) and draws itself: no need for the page's own frames
        if (d && d.sheet && d.canSheet && d.canSheet()) return null;
        // (a screen whose renderer takes no pixel images has the drawn miniatures)
        const gpu = d && d.gpu && d.gpu.info;
        this.pictures = !(gpu && gpu.pixmap === false);
        Pv.images(this.pictures);
        if (this.tab !== 'preview') Th.rest();
        const cv = ctx.canvas(W, H), st = this.eng ? this.eng.status() : null;
        const badges = [];
        if (st && st.demo) badges.push({ text: "演示", color: COL.accent });
        badges.push(st && st.showing ? { text: (M.THEMES[st.demo ? this.eng.lastTheme : st.theme] || "主题") + " 正在显示", color: COL.green } : { text: "原厂仪表", color: COL.dim });
        this.draw(cv, st, badges);
        this.lastCv = cv;
        return ctx.ui.image('MAIN_GFX', cv);
    }
    /** The page: its header with the badges (a sheet has the kit's), the rail, the tab shown and a note. */
    draw(cv, st, badges) {
        const bottom = G.pageBottom(cv);
        cv.clear(COL.bg);
        cv.gradientRect(0, 0, W, bottom + 8, [[0, COL.top], [0.5, '#070708'], [1, COL.bg]]);
        if (badges) G.frame(cv, this.ctx.theme(), [], -1, badges);
        this.rail(cv, bottom, st);
        const body = this[this.tab + 'Tab'];
        if (body) body.call(this, cv, bottom, st);
        if (this.note && mono() - this.noteAt < 3500) {
            const w = cv.textWidth(this.note, 17, { literal: true }) + 48;
            cv.roundRect((W - w) / 2, bottom - 54, w, 40, 20, '#2a2418');
            cv.text(this.note, W / 2, bottom - 27, 17, COL.accentHi, { align: 'center', literal: true });
        }
    }
    /** Something to press on the page. The second tap of a double tap that chose a value in a box is not for what was under it. */
    target(cv, x, y, w, h, run, key, r) { cv.target(x, y, w, h, () => { if (mono() - this.closedAt >= 300) { run(); this.touched(); } }, key, r); }
    /** Text at `size` px where it has the room (w), else smaller, down to 12 px, and only then cut. */
    fit(cv, s, x, y, w, size, color, opts) {
        const o = Object.assign({ literal: true }, opts);
        let t = String(s), z = size;
        while (z > 12 && cv.textWidth(t, z, o) > w) z--;
        if (cv.textWidth(t, z, o) > w) {
            while (t.length > 1 && cv.textWidth(t + '...', z, o) > w) t = t.slice(0, -1);
            t += '...';
        }
        cv.text(t, x, y, z, color, o);
    }

    /**
     * Opens a box over the page, as a sheet of the kit (kit/sheet.js): it has the taps and the controller until it closes.
     * draw(cv, bottom) draws it and returns { box: [x, y, w, h], places: [{ x, y, w, h, r, act }], at }: what can be pressed
     * (act() -> 'close' closes the box) and which of them the controller is on first. Turned, the controller goes through
     * them; pushed left, or with a tap beside it, the box closes. false: the kit does not run the screen now.
     */
    openBox(draw, onClose) {
        const page = this, d = this.ctx.display, g = this.g;
        if (!this.ctx.sheet) return false;
        const box = {
            at: null, places: [], behind: null, size: '',
            controller: !!(d && d.focusKey),               // it was used to open the box: show from the start where it is
            draw(cv) {
                const bottom = G.pageBottom(cv);
                // the page as it was when the box opened, drawn once: the kit draws a sheet 30 times a second
                const size = cv.textScale + ' ' + cv.extra;
                if (box.size !== size) {
                    box.size = size;
                    box.behind = new Recorder(W, H, { textScale: cv.textScale });
                    box.behind.extra = cv.extra;
                    page.draw(box.behind, page.eng ? page.eng.status() : null);
                }
                cv.append(box.behind);
                cv.fillRect(0, 36, W, bottom - 28, '#000000b8');
                const out = draw.call(page, cv, bottom), b = out.box;
                box.places = out.places;
                if (box.at === null) box.at = out.at || 0;
                box.at = Math.max(0, Math.min(box.places.length - 1, box.at));
                const p = box.controller ? box.places[box.at] : null;
                if (p) cv.strokeRoundRect(p.x - 3, p.y - 3, p.w + 6, p.h + 6, (p.r || 8) + 3, 3, COL.accent);
                return box.places.map((q, i) => Object.assign({}, q, { act: () => { box.at = i; return q.act(); } }))
                    .concat([{ x: b[0], y: b[1], w: b[2], h: b[3], act: () => null }, { x: 0, y: 36, w: W, h: bottom, act: () => 'close' }]);
            },
            move(n) {
                if (!box.controller) { box.controller = true; return; }
                box.at = Math.max(0, Math.min(box.places.length - 1, (box.at || 0) + n));
            },
            press() { box.controller = true; const p = box.places[box.at || 0]; return p ? p.act() : null; },
            back() { return 'close'; },
            top() { return !box.at; },
            onClose() { page.closedAt = mono(); if (page.box === box) page.box = null; if (onClose) onClose(); page.touched(); },
        };
        ['draw', 'press'].forEach((k) => { const fn = box[k]; box[k] = g('page ' + k, fn); });
        if (!this.ctx.sheet(box)) return false;
        this.box = box;
        return true;
    }
    closeBox() {
        const d = this.ctx.display;
        if (this.box && d && d.sheet === this.box) d.closeSheet();
        this.box = null;
    }

    rail(cv, bottom, st) {
        cv.fillRect(RAIL.x + RAIL.w + 11, 52, 1, bottom - 58, COL.line);
        TABS.forEach((tb, i) => {
            const x = RAIL.x, y = RAIL.y + i * (RAIL.h + RAIL.gap), w = RAIL.w, h = RAIL.h, sel = tb[0] === this.tab;
            if (sel) {
                cv.card(x, y, w, h, 10, [[0, '#2a1f0e'], [1, '#15110b']]);
                cv.strokeRoundRect(x, y, w, h, 10, 1, '#f0a02455');
                cv.roundRect(x, y + 10, 4, h - 20, 2, COL.accent);
            }
            cv.text(tb[1], x + 20, y + 29, 19, sel ? '#ffffff' : COL.text, { font: sel ? 'bold' : 'label', literal: true });
            const v = this.railValue(tb[0], st);
            if (v) cv.text(v, x + w - 14, y + 28, 14, sel ? COL.accentHi : COL.faint, { align: 'right', literal: true });
            this.target(cv, x, y, w, h, () => { this.tab = tb[0]; this.kick(); }, 'tab:' + tb[0], 10);
        });
    }
    railValue(id, st) {
        if (!st) return '';
        if (id === 'home') return this.get('enabled') === false ? "关闭" : st.showing ? "开启" : "就绪";
        if (id === 'rpm') return st.scale ? (st.scale.max / 1000) + 'k \u00b7 ' + (st.scale.profile === 'petrol' ? 'petrol' : 'diesel') : '';
        if (id === 'shift') return this.get('shiftLights') === false ? "关闭" : (st.scale ? st.scale.shiftPoint + '' : '');
        if (id === 'themes') return M.THEMES[this.own];
        if (id === 'modes') return st.mode ? M.LABEL[st.mode] : "无信号";
        if (id === 'diag') return st.errors ? st.errors + ' err' : (st.renderer && st.renderer.link === 'ready' ? 'OK' : '');
        if (id === 'about') return this.version();
        return '';
    }

    card(cv, x, y, w, h) {
        cv.card(x, y, w, h, 12, [[0, COL.card0], [1, COL.card1]]);
        cv.strokeRoundRect(x, y, w, h, 12, 1, COL.edge);
    }
    title(cv, x, y, s) { cv.text(s.toUpperCase(), x, y, 14, COL.faint, { font: 'bold', spacing: 2, literal: true }); }

    button(cv, x, y, w, h, text, run, key, kind) {
        this.pill(cv, x, y, w, h, text, kind);
        this.target(cv, x, y, w, h, this.g('button ' + key, () => { run(); this.kick(); }), 'btn:' + key, h / 2);
    }
    pill(cv, x, y, w, h, text, kind) {
        const prim = kind === 'primary', warn = kind === 'warn';
        cv.roundRect(x, y, w, h, h / 2, prim ? COL.accent : warn ? '#3a1714' : COL.pill);
        if (!prim) cv.strokeRoundRect(x, y, w, h, h / 2, 1, warn ? '#ff3b3055' : COL.edge);
        cv.text(text, x + w / 2, y + h / 2 + 6, 17, prim ? '#1a1206' : warn ? '#ff8a80' : COL.text, { align: 'center', font: 'bold', literal: true });
    }

    /** One setting (h px tall): its label, and a toggle (bool) or its value with a chevron (opens the picker). */
    row(cv, x, y, w, key, h) {
        const it = this.item(key);
        if (!it) return;
        h = h || 48;
        const base = y + Math.round(h / 2) + 6;
        cv.roundRect(x, y, w, h, 10, '#ffffff06');
        const narrow = w < 500, room = narrow ? w - 58 - Math.min(170, cv.textWidth(it.type === 'bool' ? '' : this.display(key), 15, { literal: true }) + 12) : w;
        this.fit(cv, it.label, x + (narrow ? 12 : 18), base, room, narrow ? 15 : 17, COL.text);
        if (it.type === 'bool') {
            const on = this.get(key) === true;
            const sx = x + w - 70, sy = y + Math.round((h - 24) / 2);
            cv.roundRect(sx, sy, 52, 24, 12, on ? COL.accent : '#2a2d35');
            cv.circle(on ? sx + 40 : sx + 12, sy + 12, 9, on ? '#1a1206' : '#9aa0aa');
            this.target(cv, x, y, w, h, this.g('toggle ' + key, () => this.set(key, !on)), 'set:' + key, 10);
        } else {
            const v = this.display(key);
            this.fit(cv, v, x + w - (narrow ? 32 : 40), base, narrow ? 170 : w, narrow ? 15 : 16, COL.accentHi, { align: 'right' });
            cv.text('>', x + w - (narrow ? 17 : 22), base, 18, COL.dim, { align: 'center', literal: true });
            this.target(cv, x, y, w, h, this.g('pick ' + key, () => { this.pick(key); }), 'set:' + key, 10);
        }
    }
    /** A setting with its choices side by side: one press chooses. A switch, and a choice of too many, is a plain row. */
    choiceRow(cv, x, y, w, key, h, st) {
        const it = this.item(key);
        if (!it || it.type !== 'choice') { this.row(cv, x, y, w, key, h); return; }
        const cur = this.get(key), follow = this.get('followMode') !== false;
        const short = (t) => String(t).replace("原厂仪表", 'BMW');
        const unused = key === 'fixedTheme' ? follow : !follow;             // it does nothing as things are
        const active = !!(st && follow && st.mode && M.KEY[st.mode] === key);
        cv.roundRect(x, y, w, h, 10, active ? '#f0a0241a' : '#ffffff06');
        const sw = it.options.length > 4 ? 106 : 112, gap = 6, x0 = x + w - 8 - it.options.length * (sw + gap) + gap;
        this.fit(cv, it.label, x + 18, y + Math.round(h / 2) + 6, x0 - x - 30, 17, unused ? COL.faint : active ? COL.accentHi : COL.text);
        it.options.forEach((o, i) => {
            const sx = x0 + i * (sw + gap), on = o[0] === cur;
            cv.roundRect(sx, y + 4, sw, h - 8, 8, on ? (unused ? '#3a2a10' : COL.accent) : COL.pill);
            this.fit2(cv, it.options.length > 4 ? short(o[1]) : o[1], sx + sw / 2, y + Math.round(h / 2) + 5, sw - 10, 15, on ? (unused ? COL.accentHi : '#1a1206') : unused ? COL.faint : COL.text, on);
            this.target(cv, sx, y + 4, sw, h - 8, this.g('choose ' + key, () => this.set(key, o[0])), 'set:' + key + ':' + o[0], 8);
        });
    }
    /** Text about x, smaller where it is too wide. */
    fit2(cv, s, x, y, w, size, color, bold) {
        const o = { align: 'center', literal: true, font: bold ? 'bold' : 'label' };
        while (size > 10 && cv.textWidth(s, size, o) > w) size--;
        cv.text(s, x, y, size, color, o);
    }
    /** Settings in columns; the rows close up (to 30 px) so that every one of them has its place, also with no room below the page. */
    rows(cv, keys, x, y, colW, cols, bottom) {
        const per = Math.ceil(keys.length / cols);
        const pitch = Math.max(34, Math.min(52, Math.floor((bottom - y + 4) / per))), h = pitch - 4;
        keys.forEach((k, i) => {
            const c = Math.floor(i / per), r = i % per;
            const yy = y + r * pitch;
            if (yy + h <= bottom) this.row(cv, x + c * (colW + 16), yy, colW, k, h);
        });
    }

    /** The values of a setting, to choose one. */
    pick(key) {
        const it = this.item(key);
        if (!it) return false;
        const opts = it.type === 'choice' ? it.options.map((o) => [o[0], o[1]])
            : (it.steps || []).map((s) => [s, (it.labels && it.labels[String(s)] !== undefined) ? it.labels[String(s)] : s + (it.unit ? ' ' + it.unit : '')]);
        const cols = opts.length > 7 ? 2 : 1, per = Math.ceil(opts.length / cols);
        const rowH = 42, w = cols * 360 + (cols - 1) * 12 + 40, h = per * rowH + 92;
        return this.openBox((cv, bottom) => {
            const x = (W - w) / 2, y = Math.max(44, (bottom - h) / 2 + 10);
            this.card(cv, x, y, w, h);
            cv.text(it.label, x + 22, y + 36, 19, '#ffffff', { font: 'bold', literal: true });
            const cur = this.get(key);
            const places = opts.map((o, i) => {
                const c = Math.floor(i / per), r = i % per;
                const ox = x + 20 + c * 372, oy = y + 56 + r * rowH, sel = o[0] === cur;
                cv.roundRect(ox, oy, 360, rowH - 6, 8, sel ? '#3a2a10' : '#ffffff08');
                cv.text(String(o[1]), ox + 16, oy + 25, 16, sel ? COL.accentHi : COL.text, { literal: true });
                if (sel) cv.circle(ox + 340, oy + 18, 6, COL.accent);
                return { x: ox, y: oy, w: 360, h: rowH - 6, r: 8, act: this.g('choose', () => { this.set(key, o[0]); return 'close'; }) };
            });
            return { box: [x, y, w, h], places, at: Math.max(0, opts.findIndex((o) => o[0] === cur)) };
        });
    }

    /**
     * Diagnostics > Car signals, over the page. Three lists, a page at a time, each made to be photographed:
     *   live      the newest value of each speed-limit and limiter signal the build found on this head unit
     *   history   each of those signals' changes since they were first read, with the time and the car's speed then
     *             (recorded in the background, mt_probe.Live: after a drive past a few signs it tells how the car
     *             says a limit)
     *   limiter   everything that may say whether the limiter is on, for a car on which LIM ASSIST is not shown: the values,
     *             what changed and when, and every such name in the head unit's interface list
     *   display   what BMW's cluster shows, slot by slot (cluster-render), what changed there and when, with the doors
     *   types     how the car says each of them: the members of every related signal and the names of its values,
     *             from the head unit's interface list (no drive needed)
     *   names     every related name in the head unit's own interface list, with its full interface name
     * All read only.
     */
    drawOverlay(cv, bottom) {
        const o = this.overlay, x = 40, y = 44, w = W - 80, h = bottom - 52, now = mono();
        const live = this.live();
        this.card(cv, x, y, w, h);
        let lines, title;
        const none = ['This build reads none of the car\'s speed-limit signals (see the Build lines above).', 'Photograph the Names list instead.'];
        const off = this.eng && this.eng.probeOff ? ['! ' + this.eng.probeOff] : [];
        // what MTheme's own sign and LIM ASSIST say now and why, and which of the sources this car has at all
        const about = (assistants) => {
            const s = live.limit(live.now()), l = live.limiter(live.now()), a = live.cruise(live.now());
            return (assistants ? [] : ['# MTheme\'s sign: ' + (s.limit ? s.limit + ' km/h, ' + s.why + (s.warn ? ', with BMW\'s speed warning' : '') : 'BMW\'s own instead - ' + s.why)]).concat([
                '# MTheme\'s LIM ASSIST: ' + (l.known ? (l.assist ? 'LIM ASSIST ' : 'LIM ') + ['off', 'standby (white)', 'active (green)'][l.state] + (l.state ? l.set ? ', set to ' + l.set : ', no set speed' : '') + ', from ' : 'not shown - ') + l.why,
                '# MTheme\'s cruise control: ' + (a.known ? ['off', 'on, not holding (white)', 'active (green)'][a.state] + (a.state ? (a.car ? ', a car ahead' : ', no car ahead') + (a.bars ? ', distance ' + a.bars : ', distance not known') : '')
                    + ', from ' : 'not shown - ') + a.why, live.accLast && !a.state ? '# ... while it was on last: ' + live.accLast : '']).filter(Boolean)
                .reduce((all, l) => all.concat(Probe.wrap(l, CH, '#     ')), []).concat(assistants ? [] : live.providers(CH));
        };
        // the lists of what comes from the car: made anew four times a second, not with each frame
        const fresh = (make) => { if (!o.lines || now - o.at >= 250) { o.at = now; o.lines = make(); } return o.lines; };
        if (o.mode === 'live') {
            const n = live.targets.length;
            title = "车辆信号 · 实时数据" + (live.running && live.ready < n ? ' (reading ' + live.ready + " / " + n + ' interfaces)' : '');
            lines = n ? fresh(() => off.concat(about(), live.lines(CH))) : none;
        } else if (o.mode === 'history') {
            title = 'Car signals, history (each change, with the time and the car\'s speed)';
            lines = !live.targets.length ? none : fresh(() => {
                const hl = live.history(CH);
                return off.concat(about(), hl.length ? hl : ['Nothing recorded yet. Drive past a few speed-limit signs, then photograph this list while parked.']);
            });
        } else if (o.mode === 'limiter') {
            // read again while its first page is open; the later pages stay as they were then, to be photographed one by one
            if (!o.lines || (o.page === 0 && now - o.at >= 1000)) {
                o.at = now;
                o.lines = off.concat(about(true), [live.limiter(live.now()).known ? '# If MTheme\'s symbol differs from BMW\'s own, photograph every page of this list while parked.'
                    : '# Switch the limiter on, set a speed and switch it off again: what changes is kept below. Then, parked, photograph every page of this list.'], live.limiterLines(CH), live.limiterNames(this.names(), CH));
            }
            title = 'Car signals, what may say the limiter\'s state';
            lines = o.lines;
        } else if (o.mode === 'display') {
            // (its later pages stay as they were, as above)
            if (!o.lines || (o.page === 0 && now - o.at >= 500)) { o.at = now; o.lines = this.eng && this.eng.slotLines ? this.eng.slotLines() : ["服务未启动。"]; }
            title = 'What BMW\'s cluster shows (its slots)';
            lines = o.lines;
        } else {
            title = o.title;
            lines = o.lines;
        }
        const build = buildLines(Targets, CH);
        if (o.mode !== 'display') lines = build.head.concat(lines, build.left);
        const per = Math.max(4, Math.floor((h - 122) / 20)), pages = Math.max(1, Math.ceil(lines.length / per));
        if (o.page >= pages) o.page = 0;
        cv.text(title + '   \u00b7   page ' + (o.page + 1) + " / " + pages, x + 22, y + 32, 18, '#ffffff', { font: 'bold', literal: true });
        lines.slice(o.page * per, (o.page + 1) * per).forEach((l, i) => {
            this.fit(cv, l, x + 22, y + 60 + i * 20, w - 44, 14, l[0] === '>' ? COL.accentHi : l[0] === '#' ? COL.green : l[0] === '!' ? COL.accent : COL.text);
        });
        const by = y + h - 54, places = [];
        let bx = x + 22;
        const button = (px, pw, text, run, kind) => {
            this.pill(cv, px, by, pw, 42, text, kind);
            places.push({ x: px, y: by, w: pw, h: 42, r: 21, act: this.g('button ' + text, run) });
        };
        [['live', "实时数据", 150], ['history', "历史记录", 120], ['limiter', "限速器", 110], ['display', "显示", 110], ['types', "类型", 100], ['names', "名称", 110]].forEach((m) => {
            button(bx, m[2], m[1], () => { this.carSignals(m[0]); return null; }, o.mode === m[0] ? 'primary' : '');
            bx += m[2] + 10;
        });
        button(bx, 140, "下一页", () => { o.page = (o.page + 1) % pages; return null; }, '');
        button(bx + 150, 110, "关闭", () => 'close', '');
        cv.text("只读数据，可逐页拍照。", bx + 280, by + 27, 14, COL.faint, { literal: true });
        return { box: [x, y, w, h], places, at: 6 };
    }
    /** Shows a list: in the box that is open already, or in one of its own. */
    list(o) {
        this.overlay = o;
        if (!this.box && !this.openBox(this.drawOverlay, () => { this.overlay = null; })) this.overlay = null;
        this.kick();
    }
    /** What the head unit's interface list has about them: read at the first need and kept (it does not change while the app runs). */
    names() {
        if (this.found) return this.found;
        const sig = this.ctx.signals, log = this.ctx.log;
        const res = Probe.survey(CH, sig && typeof sig.loadConfig === 'function' ? sig.loadConfig : null);
        if (!res.ok) { if (log) log.warn('car signals: ' + res.error); return res; }
        if (log) {
            log.info('car signals: ' + res.count + ' in ' + res.interfaces + ' interfaces');
            res.names.forEach((l) => log.info('car signal ' + l));
            res.types.forEach((l) => log.info('car signal type ' + l));
            this.live().limiterNames(res, CH).forEach((l) => log.info('car signal ' + l));
        }
        return (this.found = res);
    }
    /** The engine's reader of the car's speed-limit signals (one of its own only if the engine did not start). */
    live() {
        if (this.eng && this.eng.probe) return this.eng.probe;
        if (!this.ownLive) this.ownLive = new Probe.Live({ signals: this.ctx.signals, targets: Targets, log: this.ctx.log });
        return this.ownLive;
    }
    /** Opens a list: 'live' (when the build found signals), 'history', 'limiter', 'display', 'types' or 'names'. */
    carSignals(mode) {
        const log = this.ctx.log, live = this.live();
        const m = mode || (live.targets.length ? 'live' : 'names');
        if (m === 'display') { this.list({ mode: m, page: 0 }); return; }
        if (m === 'live' || m === 'history' || m === 'limiter') {
            this.list({ mode: m, page: 0 });
            // read them now if they are not read yet (the background start is still ahead, or was left out)
            if (live.targets.length && !live.running) {
                if (this.eng && this.eng.startProbe) this.eng.startProbe();
                else live.start().then(null, (e) => { if (log) log.warn('car signals: ' + e); });
            }
            return;
        }
        const res = this.names(), none = ['None of this car\'s interface names look related.'];
        if (!res.ok) this.list({ mode: m, page: 0, title: "车辆信号", lines: [res.error, Probe.CATALOG] });
        else if (m === 'types') this.list({ mode: m, page: 0, title: "车辆信号 · 数据类型和字段名称", lines: res.types.length ? res.types : none });
        else this.list({ mode: 'names', page: 0, title: 'Car signals by name (' + res.count + ' in ' + res.interfaces + ' interfaces)', lines: res.names.length ? res.names : none });
    }

    /* ---------------- tabs ---------------- */
    /** A theme as it looks on the cluster: its picture. */
    theme(cv, id, x, y, k) {
        if (this.pictures === false) { if (this.eng) Pv.draw(cv, x, y, k, this.eng.previewModel(id)); return; }
        cv.roundRect(x - 6, y - 6, 1920 * k + 12, 720 * k + 12, 14, '#0a0b0e');
        Th.shot(cv, PICTURE[id], x, y, 1920 * k, 720 * k);
    }
    /** The four themes, as they look: a tap puts one on the cluster, whatever the driving mode. */
    homeTab(cv, bottom, st) {
        // following the driving mode: the modes that show each theme stand under it
        const modesOf = (id) => ['ecopro', 'comfort', 'sport', 'sportplus', 'sportind'].filter((s) => M.themeFor(s, (k) => this.get(k)).theme === id).map((s) => M.LABEL[s].replace('SPORT INDIVIDUAL', 'INDIVIDUAL')).join('  \u00b7  ');
        const eng = this.eng, pick = this.get('pick') || 'modes', off = this.get('enabled') === false, bw = 250;
        const gap = 22, k = Math.min((CR - CX - bw - 2 * gap) / 2 / 1920, (bottom - 60 - 2 * 44 - 40) / 2 / 720), w = 1920 * k, h = 720 * k;
        THEMES.forEach((id, i) => {
            const x = CX + (i % 2) * (w + gap), y = 58 + Math.floor(i / 2) * (h + 44), sel = !off && pick === id, on = !!(st && st.showing && (st.demo ? eng.lastTheme : st.theme) === id);
            this.theme(cv, id, x, y, k);
            cv.strokeRoundRect(x - 5, y - 5, w + 10, h + 10, 13, sel ? 4 : 1, sel ? COL.accent : COL.edge);
            cv.text(M.THEMES[id], x + 4, y + h + 28, 21, sel ? COL.accentHi : COL.text, { font: 'bold', literal: true });
            this.fit(cv, on ? "当前仪表" : sel ? "已选择" : pick === 'modes' ? modesOf(id) : "点击显示", x + 72, y + h + 27, w - 76, 15, on ? COL.green : sel ? COL.accentHi : COL.dim);
            this.target(cv, x - 5, y - 5, w + 10, h + 40, this.g('theme ' + id, () => this.choose(id)), 'pick:' + id, 13);
        });
        const bx = CR - bw, bh = 50, by = (i) => 58 + i * (bh + 14);
        this.button(cv, bx, by(0), bw, bh, "跟随驾驶模式", () => this.choose('modes'), 'modes', !off && pick === 'modes' ? 'primary' : '');
        this.button(cv, bx, by(1), bw, bh, "原厂仪表", () => this.choose('factory'), 'factory', !off && pick === 'factory' ? 'primary' : '');
        if (st && st.demo) this.button(cv, bx, by(2), bw, bh, "停止演示", () => eng.stopDemo('stopped'), 'demo', 'warn');
        else this.button(cv, bx, by(2), bw, bh, "开始演示", () => { const r = eng && eng.startDemo(); if (r) this.flash(r); }, 'demo', '');
        this.button(cv, bx, by(3), bw, bh, off ? "应用已关闭" : "应用已开启", () => this.set('enabled', off), 'enabled', off ? 'warn' : '');
        // what the cluster does and why, with the service's own words: a photo of this page says what to fix
        const ty = bottom - 16, name = st ? M.THEMES[st.demo ? eng.lastTheme : st.theme] || '' : '';
        const r = st && st.renderer, err = st && (st.reasonDetail || (r && (r.quarantine || r.layerError || ((r.errors || []).slice(-1)[0] || {}).reason)));
        this.fit(cv, !st ? "服务未启动，请查看诊断" : st.showing ? name + " 正在显示" : "原厂仪表  ·  " + st.reasonText, CX + 4, ty - (err ? 20 : 0), CR - CX - 8, 18, st && st.showing ? COL.green : COL.text);
        if (err) this.fit(cv, String(err), CX + 4, ty, CR - CX - 8, 14, COL.red);
    }
    /** One of the themes, 'factory' or 'modes': it is wanted now, so whatever keeps the themes away by hand ends. */
    choose(v) {
        if (this.eng && this.eng.restoreOn) this.eng.resume();
        if (this.get('enabled') === false) this.set('enabled', true);
        this.set('pick', v);
    }

    previewTab(cv, bottom, st) {
        const eng = this.eng;
        const k = Math.min((CR - CX) / 1920, (bottom - 140) / 720), w = 1920 * k, x = CX + (CR - CX - w) / 2;
        if (eng) Pv.draw(cv, x, 62, k, eng.previewModel(this.shown));
        const by = 62 + 720 * k + 26, bh = 48;
        if (st && st.demo) this.button(cv, CX, by, 190, bh, "停止演示", () => eng.stopDemo('stopped'), 'pdemo', 'warn');
        else this.button(cv, CX, by, 190, bh, "开始演示", () => { const r = eng && eng.startDemo(); if (r) this.flash(r); }, 'pdemo', 'primary');
        if (st && st.test) this.button(cv, CX + 202, by, 210, bh, "关闭测试图", () => eng.testPattern(false), 'ptest', 'warn');
        else this.button(cv, CX + 202, by, 210, bh, "测试图", () => { const r = eng && eng.testPattern(true); if (r) this.flash(r); }, 'ptest', '');
        this.button(cv, CX + 424, by, 180, bh, "BC 页面", () => eng && eng.simulateBc(), 'pbc', '');
        [null].concat(THEMES).forEach((id, i) => this.button(cv, CR - 5 * 118 + i * 118 + 8, by, 110, bh, id ? M.THEMES[id] : "当前", () => { this.shown = id; }, 'pshow' + (id || ''), (this.shown || null) === id ? 'primary' : ''));
    }

    lookTab(cv, bottom) {
        this.title(cv, CX, 74, "全部主题通用");
        this.rows(cv, LOOK_KEYS, CX, 88, (CR - CX - 32) / 3, 3, bottom);
    }
    rpmTab(cv, bottom, st) {
        this.title(cv, CX, 74, "转速刻度");
        this.rows(cv, RPM_KEYS, CX, 88, 620, 1, bottom);
        // the scale as it is now: zones and the cold limit
        const sc = st && st.scale;
        if (!sc) return;
        const x = CX + 660, w = CR - x, y = 120;
        this.card(cv, x, 88, w, 300);
        this.title(cv, x + 22, 116, "当前量程");
        const bx = x + 28, bw = w - 56, by = 170;
        const px = (rpm) => bx + bw * rpm / sc.max;
        cv.fillRect(bx, by, bw, 18, '#262931');
        cv.fillRect(px(0), by, px(sc.warn) - px(0), 18, '#d9dce2');
        cv.fillRect(px(sc.warn), by, px(sc.redline) - px(sc.warn), 18, COL.accent);
        cv.fillRect(px(sc.redline), by, px(sc.max) - px(sc.redline), 18, COL.red);
        if (st.cold) {
            cv.fillRect(px(st.cold), by - 8, 3, 34, COL.accentHi);
            cv.text("冷机上限 " + st.cold, px(st.cold), by - 14, 14, COL.accentHi, { align: 'center', literal: true });
        }
        for (let r = 0; r <= sc.max; r += 1000) cv.text(String(r / 1000), px(r), by + 44, 15, COL.dim, { align: 'center', literal: true });
        const lines = ["发动机 " + (sc.profile === 'petrol' ? 'petrol' : 'diesel') + (st.engine ? "（原始值 " + st.engine + ')' : ' (no engine type from the car yet)'),
            "黄色起点 " + sc.warn + " rpm，红线起点 " + sc.redline + ' rpm',
            st.cold ? "冷机转速请低于 " + st.cold + ' rpm (from the oil temperature)' : "冷机限制 " + (this.get('coldEngine') === false ? 'off' : "当前不限制（已暖机或无油温数据）"),
            "柴油机默认值参考 B47，请按实际转速表设置。"];
        lines.forEach((l, i) => cv.text(l, x + 22, 260 + i * 28, 15, i === 3 ? COL.faint : COL.text, { literal: true }));
    }
    shiftTab(cv, bottom, st) {
        this.title(cv, CX, 74, "换挡提示灯");
        this.rows(cv, SHIFT_KEYS, CX, 88, 620, 1, bottom);
        const sc = st && st.scale;
        if (!sc) return;
        const x = CX + 660, w = CR - x;
        this.card(cv, x, 88, w, 250);
        this.title(cv, x + 22, 116, "使用中");
        cv.text("首灯 " + sc.shiftStart + " rpm · 全红转速 " + (st.shift ? st.shift.point : sc.shiftPoint) + ' rpm', x + 22, 152, 17, COL.text, { literal: true });
        if (st.cold) cv.text("冷机时换挡点跟随冷机限制", x + 22, 180, 15, COL.accentHi, { literal: true });
        // a strip of the lights as they are now
        const n = C.SHIFT.perSide, lit = st.shift ? st.shift.lit : 0, sw = (w - 80) / (2 * n);
        const flash = !!(st.shift && st.shift.flash), mono = this.get('shiftStyle') === 'mono', off = this.get('shiftLights') === false;
        for (let side = 0; side < 2; side++) for (let i = 0; i < n; i++) {
            const idx = side ? n - 1 - i : i, on = !off && (flash ? st.shift.on : idx < lit);
            const t = idx / (n - 1);
            const col = !on ? '#2a2d35' : flash ? COL.red : mono ? '#f2f2f2' : (t < 0.5 ? COL.accent : t < 0.8 ? '#ff6a1a' : COL.red);
            const xx = x + 40 + (side * n + i) * sw + (side ? 12 : 0);
            cv.roundRect(xx, 220, sw - 6, 16, 3, col);
        }
        cv.text("提示灯由外向内亮起，闪烁频率为 4 Hz。", x + 22, 290, 15, COL.faint, { literal: true });
    }
    /** Each theme's own settings: first the theme, then its BC pages (in the button's order, each as it looks: a tap takes one in or leaves it out) or the rest. */
    themesTab(cv, bottom, st) {
        const id = this.own, name = M.THEMES[id], y0 = 58, bh = 42, get = Own.of((k) => this.get(k), id), chip = (x, w, text, on, run, key) => this.button(cv, x, y0, w, bh, text, run, key, on ? 'primary' : '');
        THEMES.forEach((t, i) => chip(CX + i * 150, 140, M.THEMES[t], t === id, () => { this.own = t; }, 'own:' + t));
        cv.fillRect(CX + 4 * 150 + 8, y0 + 4, 1, bh - 8, COL.line);
        chip(CX + 4 * 150 + 28, 190, "BC 页面", this.half === 'bc', () => { this.half = 'bc'; }, 'half:bc');
        chip(CX + 4 * 150 + 228, 240, "样式与底部信息", this.half !== 'bc', () => { this.half = 'look'; }, 'half:look');
        const top = y0 + bh + 34;
        if (this.half !== 'bc') {
            this.title(cv, CX, top - 12, name + " 专用");
            const keys = Own.KEYS[id].map((k) => Own.key(id, k)), pw = 420, pk = pw / 1920;
            const cols = keys.length > 10 ? 2 : 1, cw = CR - CX - pw - 30; this.rows(cv, keys, CX, top, (cw - 16 * (cols - 1)) / cols, cols, bottom - 6);
            this.theme(cv, id, CR - pw, top + 6, pk);
            return;
        }
        const list = Own.PAGES[id], on = list.filter((p) => get('bcPage_' + p) !== false), used = (this.get('bcMode') || 'mtrack') === 'mtrack', gap = 10, w = (CR - CX - 4 * gap) / 5;
        this.title(cv, CX, top - 12, name + " BC 页面");
        this.fit(cv, on.length + " / " + list.length + " 已开启，依次显示" + (used ? '' : " · 请在通用设置中启用主题 BC 面板"), CX + 460, top - 12, 700, 14, used ? COL.dim : COL.accentHi);
        const label = 30, ih = Math.min((w - 2) / 2, Math.floor((bottom - 30 - top - 2 * (label + gap)) / 2)), h = ih + label, page = st && st.theme === id && st.bc && st.bc.page;
        list.forEach((p, i) => {
            const key = Own.key(id, 'bcPage_' + p), yes = get('bcPage_' + p) !== false, x = CX + (i % 5) * (w + gap), y = top + Math.floor(i / 5) * (h + gap), n = on.indexOf(p) + 1, pw = Math.min(w - 2, ih * 2);
            cv.roundRect(x, y, w, h, 8, yes ? '#15171c' : '#0c0d10');
            if (this.pictures !== false) Th.shot(cv, SHOTS[id] + p, x + (w - pw) / 2, y + 1, pw, pw / 2);
            if (!yes) cv.fillRect(x + (w - pw) / 2, y + 1, pw, pw / 2, '#08090bc8');
            cv.strokeRoundRect(x, y, w, h, 8, yes && p === page && used ? 2 : 1, yes ? (p === page && used ? COL.accentHi : '#f0a02466') : COL.edge);
            if (yes) { cv.circle(x + 17, y + 17, 11, COL.accent); cv.text(String(n), x + 17, y + 22, 14, '#1a1206', { align: 'center', font: 'bold', literal: true }); }
            this.fit(cv, (CARDS_OF[id] || {})[p] || CARDS[p], x + 10, y + h - 9, w - 74, 15, yes ? COL.text : COL.faint, { font: yes ? 'bold' : 'label' });
            const sx = x + w - 48, sy = y + h - 24;
            cv.roundRect(sx, sy, 40, 18, 9, yes ? COL.accent : '#2a2d35'); cv.circle(yes ? sx + 31 : sx + 9, sy + 9, 7, yes ? '#1a1206' : '#9aa0aa');
            this.target(cv, x, y, w, h, this.g('toggle ' + key, () => { if (yes && on.length === 1) this.flash("请至少保留一个页面"); else this.set(key, !yes); }), 'set:' + key, 8);
        });
        const bc = st && st.bc;
        if (!bc) return;
        const ago = bc.ago !== null ? Math.round(bc.ago / 1000) + " 秒前" : "暂无";
        this.fit(cv, (bc.available ? "已收到 BC 按键 " + bc.clicks + " 次，上次 " + ago : "尚未收到车辆 BC 按键信号") + (bc.peekLeft ? ' \u00b7 peek ' + Math.ceil(bc.peekLeft / 1000) + ' s' : '')
            + '   \u00b7   Music: ' + (st.music || '-') + '   \u00b7   Torque: ' + (st.torque || '-') + (st.street ? '   \u00b7   Street: ' + st.street : ''), CX, bottom - 8, CR - CX, 14, COL.dim);
    }
    /** Which theme each driving mode has: every choice in sight, and the themes beside them as they look. */
    modesTab(cv, bottom, st) {
        this.title(cv, CX, 74, "按驾驶模式设置主题");
        if (this.get('pick') !== 'modes') cv.text("在主页选择跟随驾驶模式后生效", CX + 330, 74, 14, COL.accentHi, { literal: true });
        const w = 960, n = MODE_KEYS.length, pitch = Math.max(34, Math.min(44, Math.floor((bottom - 40 - 88 + 4) / n)));
        MODE_KEYS.forEach((k, i) => this.choiceRow(cv, CX, 88 + i * pitch, w, k, pitch - 4, st));
        const px = CX + w + 24, step = (bottom - 40 - 88 + 8) / 4, k = Math.min((CR - px - 80) / 1920, (step - 16) / 720);
        THEMES.forEach((id, i) => {
            const y = 88 + i * step, now = st && st.theme === id;
            this.theme(cv, id, px, y, k);
            if (now) cv.strokeRoundRect(px - 5, y - 5, 1920 * k + 10, 720 * k + 10, 13, 2, COL.accent);
            cv.text(M.THEMES[id], px + 1920 * k + 14, y + 360 * k + 2, 17, now ? COL.accentHi : COL.text, { font: 'bold', literal: true });
            if (now) cv.text('now', px + 1920 * k + 14, y + 360 * k + 22, 14, COL.dim, { literal: true });
        });
        cv.text("当前 " + (st && st.mode ? M.LABEL[st.mode] : st && st.modeRaw !== null ? "未知驾驶模式" : "未收到驾驶模式") + (st && st.modeRaw !== null ? "（原始值 " + st.modeRaw + ')' : '') + ' \u00b7 ' + (st ? M.THEMES[st.theme] || '' : ''), CX, bottom - 14, 16, COL.accentHi, { literal: true });
    }
    diagTab(cv, bottom, st) {
        const eng = this.eng;
        this.title(cv, CX, 74, "诊断");
        if (!st) { cv.text("服务未启动，请查看日志。", CX, 110, 17, COL.red, { literal: true }); return; }
        const r = st.renderer || {};
        const lines = [
            ["显示状态", (st.showing ? 'showing' : "未显示") + ' - ' + st.reasonText],
            ["渲染服务", (r.link || 'off') + ' \u00b7 panel ' + (r.target || '-') + (r.holder ? ' (' + r.holder + ')' : '') + ' \u00b7 ' + Object.keys(r.layers || {}).map((k) => r.layers[k] + ' ' + k).join(', ')],
            ["功能", r.features ? Object.keys(r.features).filter((k) => r.features[k] === true).join(', ') : '-'],
            ["消息", st.msgRate + ' per second to cluster-render'],
            ["转速", this.motionInfo(st.motion)],
            ["错误", st.errors + (st.tripped ? ' (stopped: switch MTheme off and on)' : '') + (r.layerError ? ' \u00b7 ' + r.layerError : '')],
            ["停止标记", (st.killed ? "已发现" : 'absent') + ' \u00b7 ' + (st.killPath || '')],
            ["中控屏", this.screenInfo()],
        ];
        lines.forEach((l, i) => {
            cv.text(l[0], CX, 108 + i * 26, 15, COL.faint, { font: 'bold', literal: true });
            this.fit(cv, l[1], CX + 120, 108 + i * 26, 700, 15, COL.text);
        });
        (r.errors || []).slice(-1).forEach((e) => this.fit(cv, '\u00b7 ' + e.what + ': ' + e.reason, CX, 312, 820, 14, COL.red));
        // signals
        const tx = CX + 840;
        this.title(cv, tx, 74, "信号");
        const fmt = (x) => {
            if (x === null || x === undefined) return '';
            if (typeof x === 'number') return String(Math.round(x * 10) / 10);
            if (typeof x === 'object' && 'FL' in x) return ['FL', 'FR', 'RL', 'RR'].map((c) => (typeof x[c] === 'number' ? String(Math.round(x[c] * 10) / 10) : '-')).join(' ');
            if (typeof x === 'object' && typeof x.h === 'number' && typeof x.m === 'number') return x.h + ':' + (x.m < 10 ? '0' : '') + x.m;
            return typeof x === 'object' ? JSON.stringify(x) : String(x);
        };
        const rowsT = st.telemetry || [], pitch = Math.min(15.5, (bottom - 106) / Math.max(1, rowsT.length));
        rowsT.forEach((row, i) => {
            const ok = row[1] === 'present', col = ok ? COL.green : row[1] === 'missing' ? COL.faint : COL.accent, y = 98 + i * pitch;
            cv.text(row[0], tx, y, 13, COL.dim, { literal: true });
            cv.text(row[1], tx + 110, y, 13, col, { literal: true });
            cv.text(fmt(row[2]).slice(0, 24), tx + 190, y, 13, COL.text, { literal: true });
        });
        // actions and safety settings
        const by = 326;
        if (st.test) this.button(cv, CX, by, 190, 44, "关闭测试图", () => eng.testPattern(false), 'dtest', 'warn');
        else this.button(cv, CX, by, 190, 44, "测试图", () => { const m = eng.testPattern(true); if (m) this.flash(m); }, 'dtest', '');
        this.button(cv, CX + 202, by, 200, 44, "返回原厂仪表", () => eng.restore(), 'drestore', '');
        this.button(cv, CX + 414, by, 190, 44, "车辆信号", () => this.carSignals(), 'dsig', '');
        this.rows(cv, SAFETY_KEYS.slice(1), CX, by + 52, 396, 2, bottom);
    }
    /** The rev pointers' motion: frames sent, the longest wait between two, and how often the car gives a new rpm. */
    motionInfo(m) {
        if (!m) return '-';
        return (m.fps ? m.fps + " 帧/秒，最长等待 " + Math.round(m.gap) + ' ms)' : "未显示") +
            ' \u00b7 new rpm from the car: ' + m.sent + '/s sent, ' + m.read + '/s read';
    }
    /** What the centre screen can do here: the kit's GPU renderer (touch on these pages) and the controller gate (the knob). */
    screenInfo() {
        const d = this.ctx.display, g = d && d.gpu;
        if (!g || !g.ready) return "软件渲染，请使用顶部的全部设置";
        const touch = !!g.touch, knob = !!(g.info && g.info.controller);
        return "GPU 渲染 · 触控 " + (touch ? 'on' : 'off') + " · 旋钮 " + (knob ? 'yes' : "不可用");
    }
    aboutTab(cv, bottom) {
        this.title(cv, CX, 74, "关于");
        cv.text('MTheme', CX, 124, 40, '#ffffff', { font: 'bold', literal: true });
        cv.text("基于 markwwd 的 M Track  版本 " + this.version(), CX + 200, 122, 18, COL.accentHi, { literal: true });
        const lines = [
            "适用于 BMW iDrive 7，支持 ID7、ID8、ID8+ 和 ID8.5，可按驾驶模式切换。",
            "仅读取车辆数据，不修改车辆编码和固件。",
            "原厂警告灯优先显示。车辆检查信息、警告、车速或转速缺失、",
            "渲染错误或选择原厂仪表时，主题会让出画面。",
            "非宝马官方产品，使用风险自负。请停车后设置。",
            '',
            'Built on: MGU App Kit (MIT, cauliflowermossgrape/idrive7-apps) \u00b7 cluster-render client (MPL-2.0,',
            'robertnisipeanu/idrive-apps) \u00b7 Saira and Saira Semi Condensed typefaces (SIL OFL 1.1). Research credits: README.',
            "关闭主题即可恢复原厂画面，也可在应用商店卸载。",
        ];
        lines.forEach((l, i) => cv.text(l, CX, 166 + i * 28, 16, i === 4 ? COL.accentHi : COL.text, { literal: true }));
    }
}

module.exports = { Page, TABS };
void Gd;
