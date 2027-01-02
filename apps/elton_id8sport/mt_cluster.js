'use strict';
/**
 * mt_cluster.js - M Track on the cluster through cluster-render (target `panel`, 1920 x 720). Node 8.
 *
 *   const out = new ClusterOut({ log, now });
 *   out.start()                 connect; assets, fonts and every layer are made hidden at once (the client
 *                               sends them when the socket opens, text once the service says it takes text)
 *   out.apply(view)             send what changed since the last view (uniforms, strings, colours, places)
 *   out.move(uniforms)          the same for a few uniforms alone (the frames between two views)
 *   out.batch(fn)               what fn sends, in one write: the service reads it whole and passes it on as one frame
 *   out.busy()                  the service is behind with reading: a frame may be left out
 *   out.setShown(on)            every layer visible or hidden in one go (cluster-render flushes a target's
 *                               changes together, so the theme appears and goes whole)
 *   out.setPreload(on)          keep the scene loaded while hidden (instant return; iDrive 7)
 *   out.sheets(scale, opts)     redraw the static art for a scale (numerals, ticks)
 *   out.watchdog(on)            re-arm the fade the KOMBI plays if the app stops (no effect if it plays none)
 *   out.testPattern(on)         the calibration pattern alone
 *   out.askSlots()              ask the service what the cluster shows: out.slots = { at, table } (mt_slots), then 'slots'
 *   out.stop()                  close: the service drops every layer and asset at once
 *   out.state()                 { link, target, holder, quarantine, layerError, errors, features, budget, layers }
 *
 * Events: 'change' whenever the state above changes, 'slots' when the service has answered, 'note' (text) for what may be
 * seen as a flicker: the panel or the connection lost, a smaller budget (Diagnostics > Car signals > Display lists them).
 */
const EventEmitter = require('events');
const C = require('./mt_config');
const F = require('./mt_fonts');
const SH = require('./mt_shaders');
const S = require('./mt_sheets');
const Road = require('./mt_road');
const carArt = require('./mt_art_car');
const V = require('./mt_view');
const G = require('./mt_geom');
const Slots = require('./mt_slots');
const { mono } = require('./mt_clock');

let ClusterRender = null;
try { ClusterRender = require('./cluster_render_client').ClusterRender; } catch (e) { /* tested without it */ }

const EPS = 1e-4;
const sameNums = (a, b) => {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > EPS) return false;
    return true;
};
/**
 * Layers whose errors do not stop the theme: the text layers (a refused glyph write hides one label until its
 * string changes) and the parked test pattern (it is not the theme).
 */
const MINOR = { test: true };
V.TEXTS.forEach((t) => { MINOR[t.name] = true; });

/** The uniforms a shader declares: { name: true }. */
const declared = (src) => { const o = {}; src.replace(/^uniform\s+\w+\s+(\w+)/gm, (m, name) => { o[name] = true; return m; }); return o; };
/** Uniform type for an array uniform (u_dst, u_src, u_lines: vec4 arrays). */
const ARRAY_TYPE = { u_dst: 'vec4', u_src: 'vec4', u_lines: 'vec4' };
/** Layers that take the uniforms of another name (the background's three parts): name -> layer names. */
const PARTS = {};
V.EFFECTS.forEach((e) => { if (e.of) (PARTS[e.of] = PARTS[e.of] || []).push(e.name); });
/** The background's windows onto BMW's drawing: the test pattern outlines them where they are. */
const WINDOWS = ['u_gearWin', 'u_badgeWin', 'u_holdWin', 'u_parkWin'];

class ClusterOut extends EventEmitter {
    constructor(o) {
        super();
        this.log = o.log;
        this.now = o.now || mono;
        this.socket = o.socket || C.RENDERER.socket;
        this.Client = o.Client || ClusterRender;
        this.cr = null;
        this.reset();
    }
    reset() {
        this.link = 'off';
        this.target = 'idle'; this.holder = ''; this.targetReason = '';
        this.quarantine = '';
        this.layerError = '';
        this.effectErrors = {};  // effect layer name -> the service's reason, while it is in error
        this.refusal = '';       // an op the service refused for an effect layer, an asset or a font (until reconnect)
        this.errors = [];
        this.features = {};
        this.budget = null;
        this.layerStates = {};
        this.takes = {};         // a part of the background -> { uniform its shader declares: true }
        this.refs = {};          // name -> ref
        this.names = {};         // ref -> name
        this.bg = null;          // the background's uniforms as last given (the test pattern outlines its windows)
        this.sent = {};          // name -> { uniform: numbers } / { text, color, x }
        this.shown = false;
        this.preload = false;
        this.test = false;
        this.enabled = {};       // layer name -> allowed (shift lights off, strip, ...)
        this.aliveAnim = 0;
        this.connectAt = 0;
        this.sheetKey = '';      // the scale the bracket sheets hold (a new connection's sheets are empty)
        this.gaugeWord = null;
        this.roadSheetsSent = false;      // the word on the fuel dial's sheet once the dials are sent
        this.textAnims = {};     // text layer -> its fade while the watchdog is armed, and when that was last armed
        this.textArmAt = {};
        this.lostAt = null;      // since when the panel is lost while M Track means to show
        this.asked = [];         // what each status request was for, in order: 'slots' | 'map' (mt_picture.js)
        this.slots = null;       // { at, table }: what the cluster showed when last asked
    }

    start() {
        if (this.cr) return;
        if (!this.Client) { this.link = 'unsupported'; this.emit('change'); return; }
        this.reset();
        const cr = this.cr = new this.Client(C.RENDERER.app, this.socket);
        this.link = 'connecting';
        this.connectAt = this.now();
        cr.on('ready', () => {
            this.link = 'ready';
            this.downLogged = false;
            this.features = { text: !!cr.texts, values: !!cr.values, preload: !!cr.preload, cutout: !!cr.cuts, backend: cr.backend, targets: cr.targets };
            if (!cr.texts) {
                // without text layers the panels and labels would be missing: never show half a theme
                this._err('hello', 'this cluster-render has no text layers: update cluster-render to 0.9.0 or newer');
                this.link = 'unsupported';
            }
            this.log.info('cluster-render ready: ' + JSON.stringify(this.features));
            this.emit('change');
        });
        cr.on('disconnected', () => {
            if (this.link === 'ready') this.emit('note', 'the connection to cluster-render was lost');
            this.link = 'connecting'; this.target = 'idle'; this.connectAt = this.now(); this.lostAt = null; this.asked = [];
            // the client makes every layer again: their errors and refusals are judged afresh
            this.effectErrors = {}; this.refusal = ''; this._layerError();
            this.log.warn('cluster-render connection lost: reconnecting');
            this.emit('change');
        });
        cr.on('layer', (ref, state, reason) => {
            if (this._gone(ref)) return;
            const name = this.names[ref] || String(ref);
            const was = this.layerStates[name];
            this.layerStates[name] = { state, reason: reason || '' };
            if (state === 'error') {
                if (!was || was.state !== 'error' || was.reason !== (reason || '')) this._err('layer ' + name, reason || 'refused by the renderer');
                // a text layer in error is hidden by the service until its string or style changes (a refused glyph
                // write): a missing label, never a reason to give up the theme. An effect layer in error is.
                if (!this._minor(name)) this.effectErrors[name] = reason || 'error';
            } else if (this.effectErrors[name]) {
                delete this.effectErrors[name];
                this.log.info('cluster-render: layer ' + name + ' recovered (' + state + ')');
            }
            this._layerError();
            this.emit('change');
        });
        cr.on('target', (name, state, holder, reason) => {
            if (name !== C.PANEL.target) return;
            // the panel lost and back while M Track means to show: what a flicker of the whole theme would be
            if ((this.shown || this.test) && this.target === 'shown' && state !== 'shown') { this.lostAt = this.now(); this.emit('note', 'the panel is no longer shown: ' + state + (reason ? ' (' + reason + ')' : '')); }
            else if (state === 'shown' && this.lostAt !== null) { this.emit('note', 'the panel is shown again after ' + Math.round((this.now() - this.lostAt) / 10) / 100 + ' s'); this.lostAt = null; }
            this.target = state; this.holder = holder || ''; this.targetReason = reason || '';
            this.emit('change');
        });
        cr.on('quarantine', (reason) => { this.quarantine = reason || ''; this.emit('change'); });
        cr.on('status', (text) => {
            if (this.asked.shift() === 'map') { this._mapStatus(text); return; }
            const table = Slots.parse(text);
            if (table) { this.slots = { at: this.now(), table }; this.emit('slots'); }
        });
        cr.on('budget', (cap, max, reason) => {
            if (this.budget && this.budget.cap !== cap) this.emit('note', 'cluster-render may send ' + cap + ' of ' + max + ' kB a second' + (reason ? ' (' + reason + ')' : ''));
            this.budget = { cap, max, reason };
        });
        cr.on('refused', (op, ref, reason) => {
            const name = this.names[ref] || '';
            if (cr !== this.cr) return;
            if (this._gone(ref) && /^no such layer$/i.test(reason || '')) {
                this.log.info('cluster-render: retired ref ' + ref + ' (' + op + ')');
                return;
            }
            this._err(op + (name ? ' ' + name : '') + ' #' + ref, reason);
            if (/not supported on this car/.test(reason || '')) this.link = 'unsupported';
            // an effect layer, its sheet or a font the service would not make: the theme would be incomplete
            if ((op === 'layer' || op === 'bind' || op === 'asset' || op === 'uniform' || op === 'font') && name && !this._minor(name)) {
                this.refusal = name + ': ' + (reason || op + ' refused');
                this._layerError();
            }
            this.emit('change');
        });
        this._build();
        cr.connect();
    }

    stop() {
        if (this.cr) { try { this.cr.close(); } catch (e) { /* closing anyway */ } }
        this.cr = null;
        const errs = this.errors;
        this.reset();
        this.errors = errs;
        this.emit('change');
    }

    /** A layer whose error does not stop the theme; a layer dropped meanwhile (none here: they all stay). */
    _minor(name) { return MINOR[name] === true; }
    _gone() { return false; }
    /** A layer that may show now (mt_picture.js: of the theme that shows). */
    _mine() { return true; }
    /** Every layer of the theme, and the one of a text (made already). */
    _list() { return V.EFFECTS.concat(V.TEXTS); }
    _textRef(spec) { return this.refs[spec.name]; }

    askSlots() { if (this.cr && this.link === 'ready') { this.asked.push('slots'); this.cr.status(); } }
    _mapStatus() {}

    /** The first effect layer in error, or a refusal: the guard's layerError (cleared when the layer recovers). */
    _layerError() {
        const k = Object.keys(this.effectErrors);
        this.layerError = this.refusal || (k.length ? k[0] + ': ' + this.effectErrors[k[0]] : '');
    }

    _err(what, reason) {
        const e = { at: this.now(), what, reason: String(reason || '') };
        this.errors.push(e);
        if (this.errors.length > 20) this.errors.shift();
        this.log.warn('cluster-render: ' + what + ': ' + e.reason);
    }

    /** Assets, fonts, the watchdog value and every layer, all hidden. */
    _build() {
        const cr = this.cr, target = C.PANEL.target;
        const add = (name, ref) => { this.refs[name] = ref; this.names[ref] = name; return ref; };
        // fonts: the two distance-field atlases (bilinear: a field must be filtered)
        const atlas = (face) => {
            const a = add('atlas:' + face.name, cr.asset({ target, format: 'r8', w: face.w, h: face.h, sampling: 'bilinear' }));
            cr.pixels(a, null, face.pixels());
            const f = add('font:' + face.name, cr.font(a, { line: face.line, glyphs: F.glyphTable(face), kerning: F.kerningTable(face), sdf: face.sdf }));
            return { asset: a, font: f };
        };
        const fn = atlas(F.num), fl = atlas(F.lbl);
        this.fontRef = { num: fn.font, lbl: fl.font };
        const panel = S.panelSheet();
        const art = add('panel', cr.asset({ target, format: 'r8', w: panel.w, h: panel.h, sampling: 'bilinear' }));
        cr.pixels(art, null, panel.data);
        // sheets (filled by sheets())
        add('sheet:roadL', cr.asset({ target, format: 'r8', w: Road.DIAL_W, h: Road.DIAL_H, sampling: 'bilinear' }));
        add('sheet:roadR', cr.asset({ target, format: 'r8', w: Road.DIAL_W, h: Road.DIAL_H, sampling: 'bilinear' }));
        V.EFFECTS.forEach((e) => {
            if (e.sheet) add('sheet:' + e.sheet, cr.asset({ target, format: 'r8', w: e.sheetW || e.rect.w, h: e.sheetH || (e.rect.h * (e.shader === 'gauge' ? 2 : e.rows || 1)), sampling: 'bilinear' }));
        });
        // the car ahead: a picture in colour (RGBA, straight alpha as the shaders give theirs)
        const car = add('art:car', cr.asset({ target, format: 'rgba8', w: carArt.w, h: carArt.h, sampling: 'bilinear' }));
        cr.pixels(car, null, carArt.pixels());
        // the watchdog: one shared value every layer's u_alive follows; its own value 1
        this.alive = add('value:alive', cr.value({ target, type: 'float', v: 1 }));
        const shaders = {}, source = (e) => { const k = e.shader + (e.part || ''); return shaders[k] || (shaders[k] = SH[e.shader](e.part)); };
        V.EFFECTS.forEach((e) => {
            // placed on the panel at e.place (the zoom); the shader keeps working in its design rect (u_rect)
            const r = e.rect, pl = e.place;
            const ref = add(e.name, cr.effect({ target, klass: 'content', z: e.z, x: pl.x, y: pl.y, w: pl.w, h: pl.h, visible: false, fs: source(e) }));
            cr.uniform(ref, 'u_rect', [r.x, r.y, r.w, r.h].map((v) => Math.round(v * 100) / 100));
            cr.uniform(ref, 'u_alive', [1]);
            cr.uniform(ref, 'u_bright', [1]);
            if (e.sheet) cr.bind(ref, 'u_sheet', this.refs['sheet:' + e.sheet]);
            if (e.roadSheet) cr.bind(ref, 'u_sheet' + e.roadSheet, this.refs['sheet:road' + e.roadSheet]);
            if (e.art) cr.bind(ref, 'u_sheet', this.refs['art:' + e.art]);
            if (e.shader === 'background') cr.bind(ref, 'u_panel', art);
            if (e.of) this.takes[e.name] = declared(source(e));
            if (e.atlas) cr.bind(ref, 'u_atlas', fn.asset);
            if (this.alive) cr.link(ref, 'u_alive', this.alive);
            this.enabled[e.name] = true;
        });
        // (cut from the start: a box over BMW's strip even for a moment brings its black boxes)
        this.clear = undefined;
        this._clearStrip(true);
        V.TEXTS.forEach((t) => {
            const r = t.place;
            const extraH = (t.name === 'doorSpeed' || t.name === 'speed2') ? Math.min(C.PANEL.h - r.y, r.h + 80) : t.name === 'msg' ? r.h - 6 : r.h;
            const ref = add(t.name, cr.text({ target, klass: 'content', z: 30, x: r.x, y: r.y, w: r.w, h: extraH, visible: false,
                font: this.fontRef[t.face], max: t.max, align: t.align, spacing: Math.round(t.spacing * (t.place.w / t.rect.w) * 100) / 100, size: Math.round(t.psize * 100) / 100, color: [1, 1, 1, 1], text: '' }));
            if (!ref) this._err('text ' + t.name, 'the client refused the text layer');
            this.enabled[t.name] = true;
        });
    }

    /** Draws and sends the static art for a scale. */
    sheets(scale, opts) {
        if (!this.cr) return;
        const key = JSON.stringify([scale.max, scale.redline, opts && opts.numerals, scale.profile]);
        if (key === this.sheetKey) return;
        const t0 = mono();
        const l = S.bracketSheet(-1, scale, opts), r = S.bracketSheet(1, scale, opts);
        this.cr.pixels(this.refs['sheet:revL'], null, l.sheet.data);
        this.cr.pixels(this.refs['sheet:revR'], null, r.sheet.data);
        // BMW prints the fuel under the pump; M Track knows it as the engine profile (the car's, or the setting)
        const word = '';
        if (this.gaugeWord !== word) {
            this.cr.pixels(this.refs['sheet:fuel'], null, S.gaugeSheet('fuel', { word }).sheet.data);
            if (this.gaugeWord === null) {
                this.cr.pixels(this.refs['sheet:oil'], null, S.gaugeSheet('oil').sheet.data);
                this.cr.pixels(this.refs['sheet:lim'], null, S.limSheet().sheet.data);
            }
            this.gaugeWord = word;
        }
        if (!this.roadSheetsSent && this.refs['sheet:roadL'] && this.refs['sheet:roadR']) {
            this.cr.pixels(this.refs['sheet:roadL'], null, Road.dialSheet(-1).data);
            this.cr.pixels(this.refs['sheet:roadR'], null, Road.dialSheet(1).data);
            this.roadSheetsSent = true;
        }
        this.sheetKey = key;     // only once sent: a draw that throws is tried again next time
        this.log.info('static art drawn in ' + Math.round(mono() - t0) + ' ms (max ' + scale.max + ', numerals ' + ((opts && opts.numerals) || 'both') + ')');
    }

    /**
     * Where the layers end: at the panel's foot, or (clear) above BMW's bottom strip. BMW's cluster draws solid black boxes in
     * the middle of the panel as soon as a layer's box lies over its gear and programme there, clear pixels or not (seen on
     * M cars, G20 and G22, most of all with a coded cluster), and leaves them there until the next gear change. So not one layer that shows may reach
     * into the strip: the boxes are cut, with u_rect, and nothing a shader draws moves.
     */
    _clearStrip(clear) {
        if (!this.cr || this.clear === clear) return 0;
        this.clear = clear;
        this.cut = {};
        let n = 0;
        const Y = C.CAR.stripY;
        V.EFFECTS.forEach((e) => {
            const r = e.rect, pl = e.place, ref = this.refs[e.name];
            if (!ref || pl.y + pl.h <= Y) return;
            const h = clear ? Y - pl.y : pl.h;
            this.cut[e.name] = clear;
            this.cr.set(ref, { h });
            this.cr.uniform(ref, 'u_rect', [r.x, r.y, r.w, r.h * h / pl.h].map((v) => Math.round(v * 100) / 100));
            n += 2;
        });
        if (this.refs.msg) { this.cr.set(this.refs.msg, { h: V.TEXT.msg.place.h - (clear ? 6 : 0) }); n++; }
        if (this.refs.test) n += this._testRect();
        return n;
    }
    _testRect() {
        const h = this.clear ? C.CAR.stripY : C.PANEL.h;
        this.cr.set(this.refs.test, { h });
        this.cr.uniform(this.refs.test, 'u_rect', [0, 0, C.PANEL.w, h]);
        return 2;
    }

    /** Sends the uniforms of { layer: { name: [numbers] } } that changed. Returns the number of messages sent. */
    move(U) {
        if (!this.cr) return 0;
        let n = 0;
        Object.keys(U).forEach((of) => (PARTS[of] || [of]).forEach((layer) => {
            const ref = this.refs[layer], takes = this.takes[layer];
            if (!ref) return;
            const sent = this.sent[layer] || (this.sent[layer] = {});
            const u = U[of];
            Object.keys(u).forEach((name) => {
                // a part has its own place, and only the uniforms its shader declares
                if (takes && (name === 'u_rect' || !takes[name])) return;
                if (name === 'u_rect' && this.clear && this.cut[layer]) return;     // (its own, shorter: _clearStrip)
                if (sameNums(sent[name], u[name])) return;
                sent[name] = u[name].slice();
                const type = ARRAY_TYPE[name];
                this.cr.uniform(ref, name, u[name], type ? { type } : undefined);
                n++;
            });
        }));
        return n;
    }
    /**
     * Runs fn and sends all it sends in one write. The service passes on what it has read as soon as it has read it:
     * written one by one, the two brackets of a frame could go to the KOMBI as two frames.
     */
    batch(fn) {
        const sock = this.cr && this.cr.sock;
        if (!sock || !sock.cork) { fn(); return; }
        sock.cork();
        try { fn(); } finally { sock.uncork(); }
    }
    busy() { return !!(this.cr && this.cr.blocked); }

    /** Sends what changed in view (mt_view.build()). Returns the number of messages sent. */
    apply(view) {
        if (!this.cr) return 0;
        const U = view.uniforms;
        let n = this._clearStrip(view.show.strip === false) + this.move(U), texts = false;
        // the test pattern's boxes follow the windows
        this.bg = U.bg;
        if (this.refs.test && U.bg) n += this._testWindows(U.bg);
        const q = this._texts(view.texts);
        n += q.n; texts = q.changed;
        // which layers may show at all (shift lights off, BMW's strip)
        const en = Object.assign({}, this.enabled);
        const isRoad = view.show.road === true;
        en.bgL = !isRoad; en.bgC = !isRoad; en.bgR = !isRoad;
        en.revL = !isRoad; en.revR = !isRoad; en.fuel = !isRoad; en.oil = !isRoad;
        en.shift = !isRoad && view.show.shift !== false;
        en.lim = !isRoad && view.show.lim === true;
        en.acc = !isRoad && view.show.acc === true;
        en.centre = !isRoad && view.show.centre !== false;
        en.road = isRoad; en.roadL = isRoad;
        V.STRIP_TEXTS.forEach((k) => { en[k] = view.show.strip !== false; });
        let changed = false;
        Object.keys(en).forEach((k) => { if (this.enabled[k] !== en[k]) { this.enabled[k] = en[k]; changed = true; } });
        if (changed) this._visibility();
        if (changed || texts) this._armChanged();
        return n;
    }

    /** The text layers' strings, colours, sizes and places. Returns { n, changed }: messages sent, whether one came or went. */
    _texts(T) {
        let n = 0, texts = false;
        V.TEXTS.forEach((spec) => {
            const want = T[spec.name];
            const ref = want ? this._textRef(spec, want) : 0;
            if (!want || !ref) return;
            const sent = this.sent[spec.name] || (this.sent[spec.name] = {});
            const text = F.covers(F[spec.face], want.text) ? want.text : String(want.text).replace(/[^\x20-\x7e\u00b0\u00b7\u00d7]/g, '?');
            if (sent.text !== text) { if (!sent.text !== !text) texts = true; this.cr.setText(ref, text); sent.text = text; n++; }
            if (!sameNums(sent.color, want.color)) {
                this.cr.textStyle(ref, { color: want.color.map((c) => Math.round(c * 1000) / 1000) });
                sent.color = want.color.slice(); n++;
                if (this.textAnims[spec.name]) { this._armText(spec.name); n++; }   // the fade carries the colour
            }
            // a size factor (a long string made to fit): the size and spacing, and the layer lower so the baseline stays
            // (mid: so the middle of the figures stays, in a sign)
            const scale = typeof want.scale === 'number' ? want.scale : 1;
            const k = spec.psize / spec.rect.size;
            if ((sent.scale === undefined ? 1 : sent.scale) !== scale) {
                this.cr.textStyle(ref, { size: Math.round(spec.psize * scale * 100) / 100, spacing: Math.round(spec.spacing * k * scale * 100) / 100 });
                sent.scale = scale; n++;
            }
            const yTarget = typeof want.y === 'number'
                ? Math.round(want.y - (spec.baseline - spec.rect.y) * k * scale)
                : spec.place.y + Math.round((1 - scale) * (spec.baseline - (want.mid ? spec.cap / 2 : 0) - spec.rect.y) * k);
            if ((sent.y === undefined ? spec.place.y : sent.y) !== yTarget) {
                this.cr.set(ref, { y: yTarget });
                sent.y = yTarget; n++;
            }
            const grow = typeof want.grow === 'number' ? want.grow : 1;
            if ((sent.grow === undefined ? 1 : sent.grow) !== grow) {
                const yOff = Math.round((1 - scale) * (spec.baseline - spec.cap / 2 - spec.rect.y) * k);
                this.cr.set(ref, { sx: grow, sy: grow, px: spec.place.w / 2, py: Math.round((spec.baseline - spec.cap / 2 - spec.rect.y) * k) - yOff });
                sent.grow = grow; n++;
            }
            let xTarget = spec.place.x;
            if (typeof want.px === 'number') {
                xTarget = Math.round(spec.align === 'right' ? want.px - spec.place.w : spec.align === 'center' ? want.px - spec.place.w / 2 : want.px);
            } else if (typeof want.x === 'number') {
                const w = spec.place.w, X = G.toPanel(G.zoomOf(spec.zoom), want.x, 0)[0];
                xTarget = Math.round(spec.align === 'right' ? X - w : spec.align === 'center' ? X - w / 2 : X);
            }
            if ((sent.x === undefined ? spec.place.x : sent.x) !== xTarget) {
                this.cr.set(ref, { x: xTarget });
                sent.x = xTarget; n++;
            }
        });
        return { n, changed: texts };
    }

    _visibility() {
        if (!this.cr) return;
        this._list().forEach((l) => {
            const ref = this.refs[l.name];
            if (!ref) return;
            const vis = this.shown && !this.test && this.enabled[l.name] !== false && this._mine(l.name) && !(this.alone && l.name !== 'leave');
            const key = 'vis:' + l.name;
            if (this.sent[key] === vis) return;
            this.sent[key] = vis;
            this.cr.set(ref, { visible: vis });
        });
        if (this.refs.test) {
            const vis = this.test;
            if (this.sent['vis:test'] !== vis) { this.sent['vis:test'] = vis; this.cr.set(this.refs.test, { visible: vis }); }
        }
    }

    setShown(on) {
        if (!this.cr || this.shown === !!on) return;
        this.shown = !!on;
        this._visibility();
        if (!on) this.watchdog(false);
        this.log.info(on ? 'theme shown' : 'theme hidden');
    }

    setPreload(on) {
        if (!this.cr || this.preload === !!on || !this.refs.bgC) return;
        this.preload = !!on;
        this.cr.set(this.refs.bgC, { preload: this.preload });
    }

    /**
     * The watchdog: while shown, every TIMING.watchdogArmMs the app restarts an animation of the shared value
     * that holds 1 for watchdogHoldMs and then fades to 0. If the app hangs, a KOMBI that plays renderer
     * animations fades the theme out and BMW's cluster shows. A KOMBI that plays none keeps the own value 1
     * (seen on a G01): then only the connection closing (crash, exit) removes the theme, at once.
     * Text layers cannot follow the shared value: the colour of each one that shows something gets a fade of its own,
     * re-armed every textArmMs, a few at a time, the oldest first (the KOMBI makes every one of them anew): also after
     * all were armed at once (at the start, a new colour for the night, the app held up). One whose fade is near comes
     * at once, however many they are.
     */
    watchdog(arm) {
        if (!this.cr || !this.alive || !this.features.values) return;
        const T = C.TIMING;
        if (arm) {
            this.aliveAnim = this.cr.animate(this.alive, { property: 'value', anim: this.aliveAnim || undefined,
                keys: '0:1 ' + T.watchdogHoldMs + ':1 ' + (T.watchdogHoldMs + T.watchdogFadeMs) + ':0' });
            const now = this.now(), age = (t) => (this.textArmAt[t.name] === undefined ? Infinity : now - this.textArmAt[t.name]);
            const due = V.TEXTS.filter((t) => this._textUp(t.name) && !(age(t) < T.textArmMs)).map((t, i) => ({ t, i, age: age(t) }));
            due.sort((a, b) => (a.age === b.age ? a.i - b.i : b.age - a.age));
            due.forEach((x, n) => { if (n < T.textsAtOnce || x.age >= T.textHoldMs - 2 * T.watchdogArmMs) this._armText(x.t.name); });
        } else {
            if (this.aliveAnim) { this.cr.stop(this.alive, this.aliveAnim); this.aliveAnim = 0; }
            Object.keys(this.textAnims).forEach((name) => { if (this.textAnims[name]) this.cr.stop(this.refs[name], this.textAnims[name]); });
            this.textAnims = {};
            this.textArmAt = {};
        }
    }
    /** Whether a text layer shows anything. */
    _textUp(name) { return this.enabled[name] !== false && !!(this.sent[name] && this.sent[name].text); }
    /** Texts that came or went while the watchdog is armed: a fade for each new one, none left on one that is empty or hidden. */
    _armChanged() {
        if (!this.aliveAnim) return;
        V.TEXTS.forEach((t) => {
            const up = this._textUp(t.name), a = this.textAnims[t.name];
            if (up && !a) this._armText(t.name);
            else if (!up && a) { this.cr.stop(this.refs[t.name], a); delete this.textAnims[t.name]; delete this.textArmAt[t.name]; }
        });
    }
    /**
     * One text layer's fade: its colour held for textHoldMs, then to transparent (the KOMBI plays it, if it plays
     * any). The keys go into the text shader's u_color as they are, and that colour is premultiplied (the service
     * premultiplies only a text message's colour): so the keys are premultiplied, and transparent is 0,0,0,0 (a
     * colour with alpha 0 alone would be drawn added on top, at full strength).
     */
    _armText(name) {
        const ref = this.refs[name], sent = this.sent[name];
        if (!ref || !sent || !sent.color) return;
        const T = C.TIMING, a = sent.color[3];
        const on = [sent.color[0] * a, sent.color[1] * a, sent.color[2] * a, a].map((x) => Math.round(x * 1000) / 1000).join(',');
        const off = '0,0,0,0';
        this.textArmAt[name] = this.now();
        this.textAnims[name] = this.cr.animate(ref, { property: 'uniform', name: 'u_color', anim: this.textAnims[name] || undefined,
            keys: '0:' + on + ' ' + T.textHoldMs + ':' + on + ' ' + (T.textHoldMs + T.watchdogFadeMs) + ':' + off });
    }

    /** The calibration pattern on its own, over the whole panel (made on first use). */
    testPattern(on) {
        if (!this.cr) return;
        if (on && !this.refs.test) {
            const ref = this.cr.effect({ target: C.PANEL.target, klass: 'content', z: 900, x: 0, y: 0, w: C.PANEL.w, h: C.PANEL.h, visible: false, fs: SH.testPattern() });
            this.refs.test = ref; this.names[ref] = 'test';
            this._testRect();
            this.cr.uniform(ref, 'u_alive', [1]);
            if (this.alive) this.cr.link(ref, 'u_alive', this.alive);        // it goes with the watchdog like the theme
            this.cr.uniform(ref, 'u_bright', [1]);
            WINDOWS.forEach((w) => this.cr.uniform(ref, w, [0, 0, 0, 0]));
            this.sent.test = {};
            if (this.bg) this._testWindows(this.bg);
        }
        this.test = !!on;
        this._visibility();
    }
    /** The background's windows (as sent to it) onto the test pattern. */
    _testWindows(bg) {
        const ref = this.refs.test, sent = this.sent.test || (this.sent.test = {});
        let n = 0;
        WINDOWS.forEach((w) => {
            if (!bg[w] || sameNums(sent[w], bg[w])) return;
            sent[w] = bg[w].slice();
            this.cr.uniform(ref, w, bg[w]);
            n++;
        });
        return n;
    }

    state() {
        // no service after 10 s (cluster-render not installed, or not starting): say so rather than "connecting"
        if (this.link === 'connecting' && this.now() - this.connectAt > 10000) {
            if (!this.downLogged) { this.downLogged = true; this.log.warn('cluster-render does not answer on ' + this.socket + ': is it installed?'); }
            return Object.assign(this._state(), { link: 'down' });
        }
        return this._state();
    }
    _state() {
        const counts = {};
        Object.keys(this.layerStates).forEach((k) => { const s = this.layerStates[k].state; counts[s] = (counts[s] || 0) + 1; });
        return {
            link: this.link, target: this.target, holder: this.holder, targetReason: this.targetReason,
            quarantine: this.quarantine, layerError: this.layerError, errors: this.errors.slice(-6), recentError: this.errors.length && this.now()-this.errors[this.errors.length-1].at < 6000 ? this.errors[this.errors.length-1] : null,
            features: this.features, budget: this.budget, layers: counts, shown: this.shown, preload: this.preload,
            refs: Object.keys(this.refs).length,
        };
    }
}

module.exports = { ClusterOut, sameNums, declared };
