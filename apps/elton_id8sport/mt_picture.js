'use strict';
/**
 * mt_picture.js - the themes on the cluster the plain way: one picture under everything, and a few small parts on it.
 * What the engine uses since 0.9.0 (ClusterOut, mt_cluster.js, is what it builds on: the connection, the texts). Node 8.
 *
 * Built like the app that shows on the owner's G22 with none of BMW's black boxes (bmwtechservicesuk/Clusters):
 *   - the picture (mt_back.js) lies far down (z -900) and ends above BMW's own bottom row
 *   - over it only what moves, each part over its own small rect
 *   - BMW's symbols are not let through the picture unless carSymbols is on; cut out of it for a while are only BMW's message bar and, in ID7, its animation of
 *     an open door (_back)
 * Since 0.15.0 the themes' parts and pictures are with the display at the same time, those of the one hidden: when the driving mode changes nothing but a few numbers
 * goes there, and the movement from one to the other (mt_turn.js) is even. The theme wanted first is made whole at once, the other after it, a little at a time
 * while nothing else goes on (_ready). Only the texts are each theme's own while it shows: cluster-render has 64 layers for an app, and ID7's texts alone are up to 30.
 * Of four themes (0.16.0) not every part fits beside them: the pictures and textures of all are there, and of the layers first those of the theme shown, then what each of
 * the others wanted needs as it comes up, then the page that is open, then the rest as far as there is room (_wanted). What is missing is made in the dark of the turn.
 */
const C = require('./mt_config');
const F = require('./mt_fonts');
const SH = require('./mt_shaders');
const LS = require('./mt_light_shaders');
const S = require('./mt_sheets');
const Road = require('./mt_road');
const carArt = require('./mt_art_car');
const V = require('./mt_view');
const Map_ = require('./mt_map');
const g22 = require('./mt_art_g22');
const F97 = require('./mt_f97');
const f97Art = require('./mt_art_f97');
const Drive = require('./mt_drive');
const Music = require('./mt_music');
const Back = require('./mt_back');
const Sheet7 = require('./mt_sheet7');
const Plus = require('./mt_plus');
const PS = require('./mt_plus_shaders');
const { Turn, ALWAYS, Z: TZ } = require('./mt_turn');
const { mono } = require('./mt_clock');
const { ClusterOut, declared } = require('./mt_cluster');

const byName = {};
V.EFFECTS.forEach((e) => { byName[e.name] = e; });
const part = (name, of, fs, rect, more) => Object.assign({ name, of, fs, rect, place: rect }, more);
const box = (x, y, w, h) => ({ x, y, w, h });
const old = (name) => { const e = byName[name]; return part(name, name, () => SH[e.shader](e.part), e.rect, { place: e.place, sheet: e.sheet, atlas: e.atlas, art: e.art }); };
const BAR = Road.BAR, GEAR = C.CAR.gearBlock;
const LM = C.PANELS.limit, LR = LM.r * 1.1 + LM.halo, S8 = Road.SIGN_POS;
/** Over everything while the car is switched off: black, but for the place where BMW's goodbye has its mark (leave(), below). */
const OUT = part('leave', 'leave', LS.leave, box(0, 0, C.PANEL.w, C.PANEL.h), { low: true, z: -700 });
/**
 * Each theme's parts, bottom to top. `of`: whose uniforms it takes; `needs`: without it the theme must not stand (the speed); `page`: only there on this page of the BC
 * button (or at times). A name alone: a part of a theme above, which has it too (where it stands then: mt_plus.js PLACES).
 */
const PARTS = {
    mtrack: [
        // the side blocks where something changes: a piece of the background's own shader over the same place
        part('sideL', 'side', () => SH.background('left'), box(200, 170, 304, 320), { panel: true }),
        part('sideR', 'side', () => SH.background('right'), box(1395, 180, 375, 300), { panel: true }),
        part('music7', 'music', LS.music7, Music.LOOK7.box, { art: 'song', page: 'music' }),
        part('sign7', 'sign', () => LS.sign('id7'), box(Math.floor(LM.cx - LR), Math.floor(LM.cy - LR), Math.ceil(2 * LR) + 1, Math.ceil(2 * LR) + 1)),
        old('fuel'), old('oil'), old('revL'), old('revR'), Object.assign(old('centre'), { needs: true }), old('shift'), old('lim'), old('acc'),
    ],
    mroad: [
        part('wing', 'map', LS.wing, box(0, 0, Map_.WING.w, Map_.WING.h), { page: 'map' }),
        part('car', 'car', LS.car, box(Drive.BOX.x, Drive.BOX.y, Drive.BOX.w, Drive.BOX.h), { arts: { u_still: 'still' }, page: 'car' }),
        part('doors', 'doors', LS.doors, box(Drive.BOX.x, Drive.BOX.y, Drive.BOX.w, Drive.BOX.h), { arts: { u_still: 'still', u_open: 'open', u_turn: 'turn', u_both: 'both', u_flow: 'flow' }, page: 'car' }),
        part('f97', 'f97', LS.f97, box(Drive.BOX.x, Drive.BOX.y, Drive.BOX.w, Drive.BOX.h), { arts: { u_states:'f97states',u_d0:'f97d0',u_d1:'f97d1',u_d2:'f97d2',u_d3:'f97d3',u_turn97:'f97turn',u_turn97b:'f97turn2' }, page:'car' }),
        part('sport', 'sport', LS.sport, box(300, 280, 540, 292), { road: 'L', page: 'sport' }),
        part('music', 'music', LS.music, box(0, 0, Map_.WING.w, Map_.WING.h), { art: 'song', page: 'music' }),
        part('tyres', 'road', LS.tyres, box(296, 236, 396, 270), { road: 'L', page: 'indiv' }),
        part('dots', 'road', LS.dots, box(334, 178, 88, 16), { page: 'trip' }),
        part('tach', 'road', LS.tach, box(1160, 116, 480, 508)),
        part('numerals', 'road', LS.numerals, box(1350, 124, 330, 510), { road: 'R' }),
        part('mini', 'road', LS.mini, box(1532, 422, 278, 194)),
        part('figures', 'road', LS.figures, box(780, 284, 400, 212), { road: 'L', needs: true }),
        part('sign', 'sign', () => LS.sign('id8'), box(S8.cx - 45, S8.cy - 45, 90, 90)),
        part('cruise', 'cruise', LS.cruise, box(BAR.box.x, BAR.box.y, BAR.box.w, BAR.box.h), { page: 'cruise' }),
        // (over BMW's own bottom row, but never over its gear: anything there, and its cluster draws black boxes over the theme)
        part('bar', 'bar', LS.bar, box(0, BAR.top, GEAR.x, GEAR.h), { low: true }),
        part('barNear', 'bar', LS.bar, box(GEAR.x, BAR.top, GEAR.near - GEAR.x, GEAR.h), { low: true }),
        part('barRight', 'bar', LS.bar, box(GEAR.x + GEAR.w, BAR.top, C.PANEL.w - GEAR.x - GEAR.w, GEAR.h), { low: true }),
        part('barSign', 'sign', () => LS.sign('bar'), box(BAR.sign.cx - 30, BAR.sign.cy - 30, 60, 60), { low: true }),
    ],
    mplus: [
        part('cover', 'map', PS.cover, box(190, 76, 1540, 566), { page: 'map' }),
        part('plusL', 'bandL', () => PS.bandPlus('L'), box(14, 90, 502, 545), { road: 'L' }), part('plusR', 'bandR', () => PS.bandPlus('R'), box(1404, 90, 502, 545), { road: 'L' }),
        part('gauges', 'gauges', PS.gauges, box(768, 240, 400, 300), { road: 'L', page: 'bars' }),
        part('song2', 'music', PS.song, box(700, 180, 520, 446), { art: 'song', page: 'music' }),
        part('digits', 'digits', PS.digits, box(30, 290, 1760, 240), { road: 'L', needs: true }),
        'car', 'doors', 'f97', 'cruise', 'bar', 'barNear', 'barRight', 'barSign',
    ],
    m85: [
        'cover',
        part('curveL', 'bandL', () => PS.bandCurve('L'), box(170, 66, 600, 578), { road: 'L' }), part('curveR', 'bandR', () => PS.bandCurve('R'), box(1150, 66, 600, 578), { road: 'L' }),
        'song2', 'digits', 'cruise',
        part('lowL', 'low', () => PS.low('L'), box(0, BAR.top, GEAR.x, GEAR.h), { low: true }), 'barNear',
        part('lowR', 'low', () => PS.low('R'), box(GEAR.x + GEAR.w, BAR.top, C.PANEL.w - GEAR.x - GEAR.w, GEAR.h), { low: true }),
        'barSign',
    ],
};
const THEMES = Object.keys(PARTS);
/** Every part of all themes once, with its place among those of the first theme that has it: { e, themes, z }. */
const ALL = [], HOME = {};
THEMES.forEach((t) => {
    PARTS[t] = PARTS[t].map((e, i) => {
        if (typeof e === 'string') { HOME[e].themes.push(t); return HOME[e].e; }
        ALL.push(HOME[e.name] = { e, themes: [t], z: e.z || -899 + i });
        return e;
    });
});
ALL.push(HOME.leave = { e: OUT, themes: [], z: OUT.z });
/** The most texts each theme has at a time: room kept for them. */
const WORDS = { mtrack: 31, mroad: 24, mplus: 24, m85: 14 };
const KIND = { mtrack: 0, mroad: 1, mplus: 2, m85: 3 };
/** ID7's sheets are one texture (mt_sheet7.js): the shader's reads go to its own piece of it. */
const onSheet = (e, fs) => { ['panel', 'sheet'].forEach((k) => { if (!e[k]) return; const n = k === 'panel' ? 'panel' : e.sheet; fs = fs.split('texture2D(u_' + k + ',').join('piece_(u_' + k + ',').replace('uniform sampler2D u_' + k + ';', 'uniform sampler2D u_' + k + ';\n' + Sheet7.reader('piece_', n)); }); return fs; };
/** Bytes a ms that pictures reach the display with (2.5 MB took 0.6 s on the owner's G22: with something in hand). */
const LINK = 3000;
/** The layers cluster-render has for an app; and how many texts are made at once while a turn plays. */
const LAYERS = 64, TEXTS = 6;
const ARRAY = { u_src: 'vec4', u_dst: 'vec4', u_lines: 'vec4', u_leg: 'vec4', u_marks: 'vec4', u_lab: 'vec4' };
const DOOR_ART = ['still', 'open', 'turn', 'both', 'flow'];
/** The car's page brought up by a door: how fast the car comes; the cruise control's box coming, going and changing its colour; the word's fading (ms). */
const SOFT = { car: 260, box: 240, colour: 260, blink: 1900 };
const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const SHUT = [0, 0, 0, 0];
/** The map page's lines while there is no map: away once it is there. */
const NO_WAIT = {};
['title1', 'title2', 'setup0', 'setup1'].forEach((k) => { NO_WAIT[k] = { text: '', color: [0, 0, 0, 0] }; });
class PictureOut extends ClusterOut {
    reset() {
        super.reset();
        this.theme = '';         // whose parts are there
        this.parts = [];
        this.texts = {};         // name -> true: the text layers made
        this.made = {};          // theme -> what of its textures and fonts is still to be made: [] all there
        this.at = {};            // name -> [x, y]: how far a part shared by themes stands from its first place
        this.page = '';
        this.dropped = {};       // refs let go: what the service still says of them counts for nothing
        this.scaleArgs = null;
        this.map = new Map_.MapPage();
        this.carAt = null;       // when the car of the car page set off (mt_drive.js)
        this.holed = false;      // the picture is see-through in the wing
        this.mapWhy = '';
        this.word = ''; this.wordAt = 0;
        this.busyTill = 0;       // when the pictures sent so far are on the display, as far as can be told (_load)
        this.mapSince = null;    // since when the map's page is open, and the song's
        this.songSince = null;
        this.song = new Music.SongPage();
        this.carSoon = 0;
        this.vehicleModel = 'g22'; this.f97Pose = new F97.Pose(); this.f97Sent = {}; this.f97Ready = {};
        this._carReset();
        this.leaving = false; this.alone = false;      // on the way out: leave()
        this.turn = null; this.born = 0; this.timed = false;      // from one theme to the other (mt_turn.js); when the curtain's layer was made
        this.wasMode = null;
        this.keepAt = 0; this.sheetSent = '';
        this.box = null;         // the cruise control's box as it is now
    }
    /** Pictures on their way to the display hold up everything sent after them. */
    _load(ref, rects, px) { this._busy(px.length); this.cr.pixels(ref, rects, px); }
    _busy(bytes) {
        const now = this.now();
        if (this.busyTill > now + 20000) this.busyTill = now;       // (a clock that went back)
        this.busyTill = Math.max(this.busyTill, now) + bytes / LINK;
    }
    _gone(ref) { return this.dropped[ref] === true; }
    /** A small part the cluster refuses is missing, no more; without the picture or the speed the theme gives way to BMW's. */
    _minor(name) {
        if (name === 'picture') return false;
        const p = HOME[name];
        return p ? !p.e.needs || p.themes.indexOf(this.theme) < 0 : !/^(atlas|font|sheet:roadL|asset)/.test(name);
    }
    _list() { return ['picture', 'footL', 'footR', 'curtain'].filter((k) => this.refs[k]).map((name) => ({ name })).concat(ALL.map((q) => q.e).filter((e) => this.refs[e.name]), V.TEXTS.filter((t) => this.texts[t.name])); }
    /** A part of the theme that shows */
    _mine(name) { const q = HOME[name]; return !q || !q.themes.length || q.themes.indexOf(this.theme) >= 0; }

    /** The curtain's layer. The renderer counts from here (u_time), and so does the app (born). */
    _curtain() {
        const h = C.CAR.stripY;         // (clear of BMW's bottom row, as every part is)
        if (this.refs.curtain) this._textGone('curtain');
        const ref = this._add('curtain', this.cr.effect({ target: C.PANEL.target, klass: 'content', z: TZ.curtain, x: 0, y: 0, w: C.PANEL.w, h, visible: false, fs: LS.curtain(), time_fps: 60 }));
        this.born = this.now();
        this.cr.uniform(ref, 'u_rect', [0, 0, C.PANEL.w, h]); this.cr.uniform(ref, 'u_bright', [1]); this.cr.uniform(ref, 'u_leg', [0, 1e6, 1]);
        this.enabled.curtain = false;
    }
    /** On connecting: the pictures of both themes, and the curtain. */
    _build() {
        // the curtain before the pictures: its clock starts as its layer is made
        this._curtain();
        // (all layers are sent on connecting, and again after a connection lost: their clocks start then)
        this.cr.on('ready', () => { this.born = this.now(); this.timed = false; this._endTurn(); if (this.map.hosting) this.map.moved = true; });
        // (two textures, for one may have 2048 rows at the most: the older themes' three pictures, the newer ones' two)
        const px = Back.art.blocks(), rows = Back.FIRST * Back.art.tile, at = Back.art.w * rows;
        this._asset('pics', Back.art.w, rows, px.slice(0, at), 'etc2rgba');
        this._asset('pics2', Back.art.w, Back.art.h - rows, px.slice(at), 'etc2rgba');
        const badges=require('./mt_badge').models;
        this._asset('badges',badges.w,badges.h,badges.pixels(),'rgba8');
        this._under('picture');
        this.enabled.picture = true;
        // the phone's map: gone with the connection, or drawn elsewhere again
        this.cr.on('disconnected', () => this.map.lost());
        this.cr.on('host', (target, ev) => { if (target === 'map' && (!ev || ev.into !== C.PANEL.target)) this.map.lost(); });
    }
    /** A layer with the picture, over one of its places. */
    _under(name) {
        const r = Object.assign({}, Back.PLACES[name]);
        const ref = this._add(name, this.cr.effect({ target: C.PANEL.target, klass: 'content', z: -900, x: r.x, y: r.y, w: r.w, h: r.h, visible: false, fs: Back.shader() }));
        this.cr.uniform(ref, 'u_rect', [r.x, r.y, r.w, r.h]);
        this.cr.bind(ref, 'u_pics', this.refs['asset:pics']);
        this.cr.bind(ref, 'u_pics2', this.refs['asset:pics2']);
        this.cr.bind(ref, 'u_badges', this.refs['asset:badges']);
        this.enabled[name] = false;
    }
    /** cluster-render's answer about the map (mt_map.js). */
    _mapStatus(text) {
        const app = C.RENDERER.app, ok = Map_.live(text, app), why = ok ? 'the phone\'s map is in the wing' : 'no map in the wing: ' + Map_.why(text, app);
        this.map.heard(ok, this.now());
        if (why !== this.mapWhy) { this.mapWhy = why; this.emit('note', why); }
    }
    /** The map's page: its place asked for and given back, the picture see-through while the map is there. Returns { n, cover, shut }. */
    _map(view) {
        const s = this.map.step({ want: view.show.map === true, shown: this.shown && !this.test, hold: this.driving(view.show.car === true), later: !!this.turn }, this.now());
        const preset = Plus.HOSTS[this.theme];
        const HOST = preset ? Map_.fitHost(preset, this.cr.targets) : Map_.HOST;
        if (s.host && HOST) this.cr.host(C.PANEL.target, HOST);
        // left: at once nowhere (the black is over its place in the same frame). Kept under the whole picture, the cluster came to a
        // frame every 200 ms on the owner's G22, the car driving in fits and starts
        if (s.away) { if (this.cr.hostHide && HOST) this.cr.host(C.PANEL.target, Object.assign({}, HOST, { shown: false, hide: true })); else this.cr.unhost(Map_.HOST.target); }
        if (s.unhost) this.cr.unhost(Map_.HOST.target);
        if (s.ask && this.link === 'ready' && this.asked.length < 4) { this.asked.push('map'); this.cr.status(); }
        this.mapSince = view.show.map === true ? this.mapSince || this.now() : null;
        let n = 0;
        if (s.open !== this.holed) { this.holed = s.open; n++; }
        if (s.open && this.map.thereAt === null) this.map.there(this.now() + 60);
        if (s.shut && s.cover !== null && this.map.wholeAt === null) this.map.whole(this.map.at + Map_.TIMES.closeMs + Map_.TIMES.blueMs);
        return { n, cover: s.cover, shut: s.shut };
    }
    /** The car as on a display that has not had it yet. */
    _carReset() {
        this.carGone();
        this.tracks = {}; this.anims = {}; this.doorSent = {};
    }
    /** Its page left (its layers and their pictures stay). */
    carGone() {
        this.carMode = null;     // null not there, 'car' driving in or standing, 'doors' turning and opening its doors (or standing so)
        if (this.f97Pose) this.f97Pose.reset();
        this.doors = new Drive.Doors(); this.leg = Drive.still('R'); this.doorAt = null; this.doorSoon = 0; this.carAt = null; this.carSoon = 0;
    }
    /** The car is on its way, about to set off, or its doors are moving (wanted: its page is open). */
    driving(wanted, more) {
        if (!wanted) return false;
        if (this.vehicleModel === 'f97lci') return this.f97Pose.moving(this.now());
        if (this.carMode === 'doors') return !this._track('doors').done(this.now());
        return this.carMode === null || this.now() - this.carAt < Drive.MS.all + this._track('car').slip + (more || Drive.LAG + 60);
    }
    _track(name) {
        const k = this.tracks[name] || (this.tracks[name] = new Drive.Track());
        k.lag = this.carMotion === 'app' ? 0 : Drive.LAG; k.alone = this.carMotion === 'cluster';       // (the setting may change on the way)
        return k;
    }
    /** A movement of the car's or the doors' layer: told to the display as one order, which plays it by itself; the app's own number follows (mt_drive.js). */
    _play(name, ms) {
        const k = this._track(name).start(this.now(), ms), ref = this.refs[name];
        if (this.carMotion === 'app' || !ref) return;
        this.anims[name] = this.cr.animate(ref, { property: 'uniform', name: 'u_play', keys: k.keys, loop: false, anim: this.anims[name] || 0 });
    }
    /** Each movement once it is over, for Diagnostics > Car signals > Display: how evenly the app moved it. */
    _told() {
        ['car', 'doors'].forEach((n) => {
            const k = this.tracks[n];
            if (!k || k.at === null || k.noted === k.at || !k.done(this.now())) return;
            k.noted = k.at;
            this.emit('note', (n === 'car' ? 'the car drove in: ' : 'the doors moved: ') + k.n + ' steps in ' + (k.ms / 1000).toFixed(1) + ' s, the longest wait ' + Math.round(k.gap) + ' ms');
        });
    }
    /** The car on its way, moved by the app too: the engine then calls frame() between its ticks, 60 times a second in all. */
    moving() { if (this.turn && this.shown) return true; if (this.vehicleModel === 'f97lci') return !!this.shown && !!this.carMode && this.f97Pose.moving(this.now()); const k = this.shown && this.carMode ? this._track(this.carMode) : null; return !!k && !k.alone && k.at !== null && !k.done(this.now()); }
    frame() { if (this.vehicleModel === 'f97lci') return this.cr && this.moving() && !this.turn ? this.move({ f97:{u_pose:this.f97Pose.uniforms(this.now()),u_doors:this.f97Pose.doors(this.now())} }) : 0; return this.cr && !this.turn && this.moving() ? this.move({ [this.carMode]: { u_go: this._track(this.carMode).go(this.now()) } }) : 0; }
    /** The frames of the doors, once each: one at a time while the car stands (each holds up the display for a moment), all at once when a door needs them. */
    _doorArt(all) {
        if (this.turn || this.vehicleModel === 'f97lci') return;
        const now = this.now(), left = DOOR_ART.filter((k) => !this.doorSent[k] && this.refs['art:' + k]);
        if (!left.length || (!all && (now < this.busyTill + 400 || now < this.doorSoon))) return;
        (all ? left : left.slice(0, 1)).forEach((k) => { this.doorSent[k] = true; this._load(this.refs['art:' + k], null, g22.blocks(k)); });
        this.doorSoon = now + 1500;
    }
    _doorsThere() { return DOOR_ART.every((k) => this.doorSent[k]) && this.now() >= this.busyTill + 60; }
    /** The car's page: where it is now, and what its two layers are to be told. */
    _carPage(view, black, u) {
        if (this.vehicleModel === 'f97lci') return this._f97Page(view,black,u);
        const now = this.now(), W = view.uniforms.word || { mask: 0 }, D = this.doors;
        if (!this.shown || black || this.turn) { this.carMode = null; this.carAt = null; this.carSoon = 0; return; }
        this._carPixels();
        if (W.mask && !(this.carMode === 'car' && this.driving(true))) this._doorArt(true);      // (not while it drives in: that would hold it up)
        const clear = now >= this.busyTill;
        if (this.carMode === null) {
            this.carSoon = this.carSoon || Math.max(now, this.busyTill) + Drive.MS.wait;
            if (W.mask && this._doorsThere()) {
                // a door brought the page: no driving in. Just opened, it is seen opening; open for long, it is open
                this.carMode = 'doors'; this.doorAt = now;
                if (W.fresh) { D.now = 'R'; this.leg = Drive.still('R'); this._play('doors', 200); } else { this.leg = D.set(W.mask); this._play('doors', 200); }
            } else if (now >= this.carSoon && clear && !W.mask) { this.carMode = 'car'; this.carAt = now; D.now = 'R'; this._play('car', Drive.MS.all); }
        }
        D.want(W.mask);
        if (this.carMode === 'car' && D.to !== 'R' && this._doorsThere() && this._track('car').done(now)) { this.carMode = 'doors'; this.doorAt = null; }
        if (this.carMode === 'doors' && this._track('doors').done(now)) { const l = D.step(); if (l) { this.leg = l; this._play('doors', l.ms); } }
        this._told();
        const free = [this.theme === 'mroad' ? 0 : 1];
        if (this.carMode === 'car') u.car = { u_free: free, u_bright: [view.bright], u_go: this._track('car').go(now) };
        if (this.carMode === 'doors') u.doors = { u_free: free, u_bright: [view.bright], u_go: this._track('doors').go(now), u_leg: this.leg.u, u_show: [this.doorAt === null ? 1 : Math.round(ease((now - this.doorAt) / SOFT.car) * 100) / 100] };
    }
    /** Load one original F97 texture at a time. The exact door state is shown even when optional animation tiles are not ready. */
    _f97Art(all) {
        if (this.vehicleModel !== 'f97lci' || this.turn || !this.refs.f97) return;
        const now=this.now(), k=f97Art.sheets.find(x=>!this.f97Sent[x]);
        if (!k || (!all && (now < this.busyTill+400 || this.f97Pose.moving(now)))) return;
        const ref=this.refs['art:f97'+k]; if (!ref) return;
        this._load(ref,null,f97Art.blocks(k)); this.f97Sent[k]=true; this.f97Ready[k]=this.busyTill+60;
    }
    _f97Page(view,black,u) {
        const now=this.now(), W=view.uniforms.word||{}, mask=F97.maskOf(W.fullMask);
        if(!this.shown||black||this.turn) { this.carMode=null;this.carAt=null;this.f97Pose.reset();return; }
        this._have('f97');
        if(!this.f97Sent.states && now>=this.busyTill) this._f97Art(true);
        if(!this.f97Sent.states||now<this.f97Ready.states) {this.carMode=null;return;}
        if(!this.f97Sent.turn2 || now<this.f97Ready.turn2){if(now>=this.busyTill+60)this._f97Art(true);this.carMode=null;return;}
        const ready=[0,1,2,3].map(i=>this.f97Sent['d'+i]&&now>=this.f97Ready['d'+i]);
        // Never display a closed or partially loaded vehicle when actual doors are open.
        // Load missing layers serially, and keep the real warning text visible meanwhile.
        if(mask && (!ready.every(Boolean)||!this.f97Sent.turn||now<this.f97Ready.turn||!this.f97Sent.turn2||now<this.f97Ready.turn2)){if(now>=this.busyTill+60)this._f97Art(true);this.carMode=null;this.f97Pose.reset();return;}
        if(this.carMode===null){
            this.carSoon=this.carSoon||now+Drive.MS.wait;
            if(!mask&&now<this.carSoon)return;
            this.carAt=mask?now-Drive.MS.all:now;
        }
        this.carMode='car';
        this.f97Pose.want(mask,now,ready,W.fresh);
        u.f97={u_free:[this.theme==='mroad'?0:1],u_bright:[view.bright],u_pose:this.f97Pose.uniforms(now),u_doors:this.f97Pose.doors(now)};
    }
    /** The cruise control's box: it fades in and out, and from one colour to the other. */
    _cruise(c) {
        const now = this.now(), b = this.box || (this.box = { level: 0, col: null, at: now, c: null }), dt = Math.max(0, Math.min(200, now - b.at)), W = Road.CRUISE;
        b.at = now;
        if (c && c.on) b.c = c;
        b.level = Math.max(0, Math.min(1, b.level + (c && c.on ? dt : -dt) / SOFT.box));
        if (!b.c || !b.level) { b.col = null; return { level: 0, texts: {} }; }
        const want = b.c.live ? (b.c.lim ? W.orange : W.green) : W.grey;
        b.col = b.col ? b.col.map((v, i) => v + Math.max(-dt / SOFT.colour, Math.min(dt / SOFT.colour, want[i] - v))) : want.slice();
        const l = Math.round(ease(b.level) * 50) / 50, col = b.col.map((v) => Math.round(v * 100) / 100), ink = col.map((v) => Math.min(1, v * b.c.bright)).concat([l]);
        return { level: l, u: { u_bright: [b.c.bright], u_col: col, u_kind: [b.c.lim ? 1 : 0, b.c.bars], u_level: [l] }, texts: { cruiseSet: { text: b.c.set, color: ink }, cruiseWord: { text: b.c.lim ? 'LIM' : '', color: ink } } };
    }
    /** The standing pictures, once: ahead of the car's page, while the map's or the song's is open. */
    _carPixels() {
        if (this.vehicleModel === 'f97lci' || this.turn || this.doorSent.still || !this.refs['art:still']) return;
        this.doorSent.still = true;
        this._load(this.refs['art:still'], null, g22.blocks('still'));
    }
    /** The song's page (mt_music.js SongPage): its cover sent when nothing of the last one is seen, or ahead of it while the map is open. */
    _song(view) {
        const m = view.uniforms.music, now = this.now(), here = view.show.music === true;
        this.songSince = here ? this.songSince || now : null;
        // (a cover not sent yet waits until the turn is over)
        const s = this.song.step({ want: here && this.shown && !(this.turn && m && (!m.art || m.art.key !== this.song.key)), song: m && m.song, art: m && m.art }, now);
        if (!here && m && m.art && m.art.key !== this.song.key && this.mapSince !== null && now - this.mapSince > Map_.TIMES.aheadMs / 2 && now >= this.busyTill && !this.turn && this.refs['art:song']) s.load = m.art;
        if (s.load) { this._load(this.refs['art:song'], null, s.load.px); this.song.sent(s.load.key, this.busyTill + 80); }
        const q = s.song;
        s.show = here && m ? Math.round((s.show || 0) * 100) / 100 : null;
        s.prog = q && q.of ? Math.round(Math.min(1, (q.at || 0) / q.of) * Music.LOOK.size * 2) / Music.LOOK.size / 2 : -1;
        s.texts = q && s.show > 0.35 && m ? m.texts(require('./mt_song_cn').map(this, q, F.song)) : {};
        return s;
    }
    /** The word under the car: once it stands; what is open at once, fading softly up and down. */
    _word(W, bright) {
        const now = this.now(), T = Drive.MS, moving = this.carMode === 'doors' && !this._track('doors').done(now);
        const text = this.carMode === null && !W.alert ? '' : moving && !W.blink ? '' : W.text, from = (this.vehicleModel==='f97lci' && W.alert) || W.blink || this.carMode !== 'car' ? -Infinity : this.carAt + T.all + T.name;
        if (text !== this.word) { this.word = text; this.wordAt = now; }
        const e = from >= this.wordAt ? (now - from) / T.fade : (now - this.wordAt) / T.change, up = W.blink ? 0.68 + 0.32 * Math.cos((now - this.wordAt) / SOFT.blink * 2 * Math.PI) : 1;
        const w = Road.carWord(text, ease(e) * up, bright, W.alert);
        if (Plus.has(this.theme)) Object.assign(w.carWord, { px: 960, y: 222 });
        return w;
    }
    _add(name, ref) { if (name === 'atlas:song') this.cnMusic = null; this.refs[name] = ref; this.names[ref] = name; return ref; }
    /**
     * A texture. Its rows must be whole eights of bytes: BMW's own drawing may leave the display's GPU reading rows so, and then one of 714 bytes is read as 720, each
     * row further along than the last: the wide figures came out as slanted stripes on the owner's G22 at a start, until another theme had them sent anew (test/plus.test.js).
     */
    _asset(name, w, h, px, format) {
        const ref = this._add(/:/.test(name) ? name : 'asset:' + name, this.cr.asset({ target: C.PANEL.target, format: format || 'r8', w, h, sampling: 'bilinear' }));
        if (px) this._load(ref, null, px);
        return ref;
    }
    /** ID7's sheets for the scale there is, drawn anew only when that changes. */
    _sheet7() {
        if (!this.scaleArgs || !this.refs['asset:sheet7']) return;
        const scale = this.scaleArgs[0], opts = this.scaleArgs[1], key = JSON.stringify([scale.max, scale.redline, opts && opts.numerals, scale.profile]);
        if (key === this.sheetSent) return;
        this.sheetSent = key;
        this._load(this.refs['asset:sheet7'], null, Sheet7.draw(scale, opts));
    }
    /**
     * All of a theme that is not there yet, hidden: its textures and fonts, then its parts; while another one shows (the dark between two), only those it always has.
     */
    _ready(theme) {
        const todo = this._todo(theme);
        while (todo.length) todo.shift()();
        PARTS[theme].forEach((e) => { if (!e.page || !this.shown) this._have(e.name); });
        this._have('leave');
    }
    /** (the themes but ID7 have theirs in common) */
    _todo(theme) { const k = theme === 'mtrack' ? theme : 'mroad'; return this.made[k] || (this.made[k] = this._steps(k)); }
    /** The themes by how soon they may be wanted: this one, those of the driving modes (want, set by the engine). */
    _order() { return [this.theme].concat(this.want || ['mtrack', 'mroad']).filter((t, i, l) => PARTS[t] && l.indexOf(t) === i); }
    /** A part, made now if it is not there. */
    _have(name) {
        if (name==='f97' && this.vehicleModel!=='f97lci') return;
        if ((name==='car'||name==='doors') && this.vehicleModel==='f97lci') return;
        if (this.refs[name]) return;
        if(name==='f97') f97Art.sheets.forEach(k=>{if(!this.refs['art:f97'+k])this._asset('art:f97'+k,f97Art.dimensions[k][0],f97Art.dimensions[k][1],null,f97Art.format);});
        while (this.layerCount() >= LAYERS && this._evict()) { /* until there is room */ }
        this._part(HOME[name]);
    }
    /** Lets go of the part of another theme that is missed least (one of a single page first), else of a text without words. */
    _evict(core) {
        const order = this._order(), far = (q) => Math.min(...q.themes.map((t) => (order.indexOf(t) < 0 ? 9 : order.indexOf(t))));
        const l = ALL.filter((q) => q.themes.length && q.themes.indexOf(this.theme) < 0 && this.refs[q.e.name] && (core || q.e.page)).sort((a, b) => far(b) - far(a))[0];
        if (l) { delete this.takes[l.e.name]; delete this.anims[l.e.name]; this._textGone(l.e.name); return true; }
        const idle = Object.keys(this.texts).filter((k) => !(this.sent[k] && this.sent[k].text))[0];
        if (idle) { this._textGone(idle); return true; }
        return core ? false : this._evict(true);
    }
    /** The next thing to make while nothing goes on, or null: a few parts, or one texture. */
    _wanted() {
        const order = this._order(), room = LAYERS - this.layerCount() - Math.max(0, WORDS[this.theme] - Object.keys(this.texts).length);
        const some = (of) => { const l = of.filter((n) => !this.refs[n]).slice(0, Math.min(3, room)); return l.length ? () => l.forEach((n) => this._have(n)) : null; }, names = (t, f) => PARTS[t].filter(f).map((e) => e.name).filter(n=>this.vehicleModel==='f97lci' ? n!=='car'&&n!=='doors' : n!=='f97');
        const own = room > 0 && some(names(this.theme, () => true));
        if (own) return own;
        for (let i = 1; i < order.length; i++) { const todo = this._todo(order[i]); if (todo.length) return () => todo.shift()(); }
        if (room <= 0) return null;
        // (what each always has, then the page that is open now, then the others)
        for (const f of [(e) => !e.page, (e) => e.page === this.page, () => true]) for (const t of order.slice(1)) { const go = some(names(t, f)); if (go) return go; }
        return null;
    }
    _steps(theme) {
        const list = [], once = (name, f) => { if (!this.refs[name]) f(); }, face = (k) => list.push(() => this._font(F[k]));
        list.push(() => once('art:song', () => this._asset('art:song', Music.TEX.w, Music.TEX.h, null, 'rgba8')));      // (its pixels with the first song)
        if (theme === 'mtrack') {
            // (drawn one by one, each a moment's work for the head unit)
            Sheet7.names.forEach((k) => list.push(() => { if (this.scaleArgs) Sheet7.one(k, this.scaleArgs[0], this.scaleArgs[1]); }));
            list.push(() => { this._asset('sheet7', Sheet7.w, Sheet7.h); this._sheet7(); this._asset('art:car', carArt.w, carArt.h, carArt.pixels(), 'rgba8'); });
            face('num'); face('lbl'); face('song');
        } else {
            // ID8's figures, and its rev band's numerals (of the dials' sheets only what is still drawn): the newer themes' as well
            list.push(() => {
                if (this.refs['sheet:roadL']) return;
                const R = LS.SCALE, from = Road.dialSheet(1).data, ink = Buffer.alloc(R.w * R.h);
                for (let y = 0; y < R.h; y++) from.copy(ink, y * R.w, (R.y - Road.RT.y + y) * Road.DIAL_W + R.x - Road.RT.x, (R.y - Road.RT.y + y) * Road.DIAL_W + R.x - Road.RT.x + R.w);
                this._asset('sheet:roadL', Road.CELL.atlasW, Road.CELL.atlasH, Road.atlas());
                this._asset('sheet:roadR', R.w, R.h, ink);
                // (the car's sheets: their pixels before its page needs them)
                DOOR_ART.forEach((k) => this._asset('art:' + k, g22.sheets[k][0], g22.sheets[k][1], null, k === 'flow' ? 'rgba8' : g22.format));
            });
            face('lbl'); face('bar'); face('song');
        }
        return list;
    }
    /** One part's layer. */
    _part(q) {
        const cr = this.cr, e = q.e;
        // (nothing drawn reaches BMW's bottom row, nor does a part's box)
        const pl = Object.assign({}, e.place), h = e.low ? pl.h : Math.min(pl.h, C.CAR.stripY - pl.y), r = Object.assign({}, e.rect, { h: e.rect.h * h / pl.h }), fs = onSheet(e, e.fs());
        pl.h = h;
        const off = this.at[e.name] = this._place(e.name); pl.x += off[0]; pl.y += off[1];
        const ref = this._add(e.name, cr.effect({ target: C.PANEL.target, klass: 'content', z: q.z, x: pl.x, y: pl.y, w: pl.w, h: pl.h, visible: false, fs }));
        this.takes[e.name] = declared(fs);
        cr.uniform(ref, 'u_rect', [r.x, r.y, r.w, r.h].map((v) => Math.round(v * 100) / 100));
        if (this.takes[e.name].u_alive) cr.uniform(ref, 'u_alive', [1]);
        if (e.panel) cr.bind(ref, 'u_panel', this.refs['asset:sheet7']);
        if (e.sheet) cr.bind(ref, 'u_sheet', this.refs['asset:sheet7']);
        if (e.road) cr.bind(ref, 'u_sheet' + e.road, this.refs['sheet:road' + e.road]);
        if (e.art) cr.bind(ref, 'u_sheet', this.refs['art:' + e.art]);
        if (e.arts) Object.keys(e.arts).forEach((k) => cr.bind(ref, k, this.refs['art:' + e.arts[k]]));
        if (e.atlas) { this._font(F[e.atlas]); cr.bind(ref, 'u_atlas', this.refs['atlas:' + e.atlas]); }
        if (this.takes[e.name].u_free) cr.uniform(ref, 'u_free', [0]);
        this.enabled[e.name] = e.name !== 'leave' || this.leaving;
    }
    /** How far a part that themes share stands from its first place in this one. */
    _place(name) { const p = Plus.PLACES[this.theme]; return (p && p[name]) || [0, 0]; }
    _places() {
        Object.keys(this.at).forEach((n) => {
            const to = this._place(n), was = this.at[n], e = HOME[n].e, ref = this.refs[n];
            if (!ref || (to[0] === was[0] && to[1] === was[1])) return;
            this.at[n] = to; this.cr.set(ref, { x: e.place.x + to[0], y: e.place.y + to[1] });
        });
    }
    /** What the other themes will need, a step at a time while nothing else is going on: it is there when the driving mode changes. */
    _keep(car) {
        const now = this.now();
        if (!this.shown || this.turn || now < this.busyTill + 300 || (now >= this.keepAt && now - this.keepAt < 350)) return;
        if (car && (this.carMode === null || this.driving(true, 900))) return;
        // (at the start the app is busy, and hears late that its layers are there: the curtain is made anew in a quiet moment, so both count from the same one)
        if (!this.timed) { this.timed = true; this.keepAt = now; this._curtain(); return; }
        const next = this._wanted();
        if (next) { this.keepAt = now; next(); }
    }

    /* ---------------- from one theme to the other (mt_turn.js) ---------------- */
    _may() { return this.modeTurn === true && this.shown && !this.leaving && !this.test && !!this.refs.curtain; }
    /** Tells the curtain what is to come. The rest is the renderer's (mt_turn.js). */
    _leg(theme) {
        const g = this.turn.leg(), ref = this.refs.curtain;
        this.cr.uniform(ref, 'u_kind', [KIND[theme] || 0, this.turn.light ? 1 : 0]);
        this.cr.uniform(ref, 'u_leg', [g.phase, Math.round(g.start - this.born) / 1e3, g.ms / 1e3]);
    }
    /** The gear and speed of a theme over the curtain, or at their own place again. */
    _raise(theme, up) { const name = ALWAYS[theme], ref = this.refs[name]; if (ref) this.cr.set(ref, { z: up ? TZ.always : HOME[name].z }); }
    _begin(light) {
        this.turn = new Turn(this.now(), light);
        this.enabled.curtain = true;
        if (!light) this._raise(this.theme, true);
        this._leg(this.theme);
        this._visibility();
    }
    /** The new theme's layers are shown, behind the curtain: up with it. */
    _open() {
        const now = this.now();
        this.turn.wait = Math.round(now - this.turn.at);
        this._raise(this.theme, true);
        this.turn.open(now, this.busyTill > now ? this.busyTill + 60 : now);
        this._leg(this.theme);
        this._visibility();
    }
    _endTurn() {
        if (!this.turn) return;
        // (for Diagnostics > Car signals > Display)
        this.emit('note', this.turn.light ? 'another mode of the same theme' : 'from one theme to the other: the parts changed after ' + this.turn.wait + ' ms, ' + this.turn.hold + ' ms more in the dark');
        this.turn = null;
        this.enabled.curtain = false;
        THEMES.forEach((t) => this._raise(t, false));
        this._visibility();
    }
    /** The other theme's parts in place of these. Its texts go: there is no room for those of both. */
    _swap(theme, view) {
        const was = this.theme;
        this.theme = theme; this.parts = PARTS[theme].concat([OUT]);
        this._ready(theme);
        this._places();
        if (was && this.map.hosting && Plus.HOSTS[was] !== Plus.HOSTS[theme]) this.map.moved = true;
        this.carGone();
        this._sheet7();
        Object.keys(this.texts).forEach((k) => { const w = view.texts[k]; if (!w || !w.text || this.enabled[k] === false) this._textGone(k); });
        // (a refusal of the one theme's says nothing of the other)
        this.refusal = ''; Object.keys(this.effectErrors).forEach((k) => { if (this._minor(k)) delete this.effectErrors[k]; });
        const L = this.layerStates[ALWAYS[theme]]; if (L && L.state === 'error') this.effectErrors[ALWAYS[theme]] = L.reason || 'error';
        this._layerError();
    }
    /** The cruise control's words, moved with its box. */
    _moved(T) {
        const off = this._place('cruise');
        if (off[0] || off[1]) ['cruiseSet', 'cruiseWord'].forEach((k) => { if (T[k]) T[k] = Object.assign({ px: V.TEXT[k].x + off[0], y: V.TEXT[k].baseline + off[1] }, T[k]); });
        return T;
    }
    _textGone(k) {
        const ref = this.refs[k];
        this.cr.drop(ref);
        this.dropped[ref] = true;
        delete this.names[ref]; delete this.refs[k]; delete this.texts[k]; delete this.sent[k]; delete this.sent['vis:' + k]; delete this.layerStates[k]; delete this.effectErrors[k]; delete this.enabled[k]; delete this.textAnims[k];
    }
    _font(face) {
        const k = 'font:' + face.name;
        if (!this.refs[k]) this._add(k, this.cr.font(this._asset('atlas:' + face.name, face.w, face.h, face.pixels()),
            { line: face.line, glyphs: F.glyphTable(face), kerning: F.kerningTable(face), sdf: face.sdf }));
        return this.refs[k];
    }
    /** A text's layer, made with its first words. */
    _textRef(t, want) {
        if (this.refs[t.name] || !want.text || (this.stripOff && V.STRIP_TEXTS.indexOf(t.name) >= 0)) return this.refs[t.name] || 0;
        if (this.turn && ++this.textsNow > TEXTS) return 0;      // (the next with the next view)
        if (this.layerCount() >= LAYERS && !this._evict()) return 0;
        const r = t.place;
        const h = (t.name === 'doorSpeed' || t.name === 'speed2') ? Math.min(C.PANEL.h - r.y, r.h + 80) : t.name === 'msg' ? r.h - 6 : r.h;
        const ref = this._add(t.name, this.cr.text({ target: C.PANEL.target, klass: 'content', z: -800, x: r.x, y: r.y, w: r.w, h, visible: false,
            font: this._font(F[t.face]), max: t.max, align: t.align, spacing: Math.round(t.spacing * (t.place.w / t.rect.w) * 100) / 100, size: Math.round(t.psize * 100) / 100, color: [1, 1, 1, 1], text: '' }));
        if (!ref) { this._err('text ' + t.name, 'the client refused the text layer'); return 0; }
        this.texts[t.name] = true; this.enabled[t.name] = true;
        this.textNew = true;
        return ref;
    }

    layerCount() { return Object.keys(this.refs).filter((k) => !/:/.test(k) && k !== 'test').length; }

    /** ID7's static art for a scale (numerals, ticks): kept for when its parts are made. */
    sheets(scale, opts) {
        this.scaleArgs = [scale, opts];
        if (this.cr) this._sheet7();
    }

    /** The picture: which one, its brightness, and where it is see-through (the map's wing; BMW's own message bar above its bottom row; with a door just opened its animation in ID7's middle). */
    _back(view) {
        const bg = view.uniforms.bg, road = view.show.road === true, st = view.show.bar === true ? 0 : bg.u_msg[0], strip = view.show.strip !== false;
        const car = !road && !Plus.has(this.theme) && st === 2, bar = car || st === 5 || (this.cutAlways === true && view.show.bar !== true);
        const win = this.symbols ? [bg.u_badgeWin.concat(bg.u_fade[1]), bg.u_holdWin.concat(bg.u_fade[2]), bg.u_parkWin.concat(bg.u_fade[3]),
            [C.CAR.laneWindow.x, C.CAR.laneWindow.y, C.CAR.laneWindow.w, C.CAR.laneWindow.h, C.CAR.laneWindow.fade]].filter((w, i) => w[2] > 0 && i !== 0) : [];
        const own = Plus.has(this.theme), u = Back.of({ tile: Back.TILES.indexOf(own ? { mplus: 'id8plus', m85: 'id85' }[this.theme] : !road ? 'id7' : view.uniforms.road.u_left[0] > 0.5 ? 'id8trip' : 'id8'), theme: this.theme, bright: Math.round(view.bright * 100) / 100, base: bg.u_base.map((v) => Math.round(v * 255) / 255),
            style: view.show.badgeStyle, mark: (!road && this.theme !== 'mplus') || view.show.mark !== false, open: this.holed, cut: car ? 'car' : bar ? 'bar' : 'none', win, sign: this.symbols && bg.u_fade[0] % 2 > 0.5, road: road || own });
        this.back = u;
        // ID7's own bottom row has a ground of its own, beside BMW's gear
        if (strip && !this.refs.footL) { this._under('footL'); this._under('footR'); }
        let n = 0;
        ['picture', 'footL', 'footR'].forEach((name) => {
            const ref = this.refs[name], sent = this.sent[name] || (this.sent[name] = {});
            if (!ref) return;
            if (name !== 'picture') this.enabled[name] = strip && !(name === 'footR' && view.show.nativeRight);
            Object.keys(u).forEach((k) => { const v = u[k], was = sent[k]; if (was && was.every((x, i) => Math.abs(x - v[i]) <= 1e-4)) return; sent[k] = v; this.cr.uniform(ref, k, v, k === 'u_win' ? { type: 'vec4' } : undefined); n++; });
        });
        return n;
    }

    /**
     * The car is switched off and left (ms since then; null: not, or no longer): the theme goes into black, softly, and then only the place is open where
     * BMW's cluster draws the mark of its own goodbye. Its dials, coming and going under it, are not seen.
     */
    leave(ms) {
        if (!this.cr || !this.refs.leave) return 0;
        if (ms === null) { if (this.leaving) { this.leaving = false; this.alone = false; this.enabled.leave = false; this._visibility(); } return 0; }
        const L = C.LEAVE, r = (v) => Math.round(ease(v) * 100) / 100, n = this.move({ leave: { u_leave: [r(ms / L.blackMs), r((ms - L.openAt) / L.openMs)] } });
        const alone = ms >= L.blackMs + 30;
        this._endTurn();
        if (!this.leaving || alone !== this.alone) {
            // (the phone's map lies under the theme: it must not be in that place)
            if (alone && this.holed) this.cr.unhost(Map_.HOST.target);
            if (alone) this.map.lost();
            this.leaving = true; this.alone = alone; this.enabled.leave = true; this._visibility();
        }
        return n;
    }

    move(U) {
        if (!this.cr) return 0;
        let n = 0;
        this.parts.forEach((e) => {
            const u = U[e.of], ref = this.refs[e.name], takes = this.takes[e.name];
            if (!u || !ref) return;
            const sent = this.sent[e.name] || (this.sent[e.name] = {});
            Object.keys(u).forEach((k) => {
                if (!takes[k] || k === 'u_rect' || k === 'u_alive') return;
                const v = u[k], was = sent[k];
                if (was && was.length === v.length && v.every((x, i) => Math.abs(x - was[i]) <= 1e-4)) return;
                sent[k] = v.slice();
                this.cr.uniform(ref, k, v, ARRAY[k] ? { type: ARRAY[k] } : undefined);
                n++;
            });
        });
        return n;
    }

    apply(view) {
        if (!this.cr) return 0;
        const model = view.show.vehicleModel==='f97lci'?'f97lci':'g22';
        if(model!==this.vehicleModel) {this.vehicleModel=model;this.carGone();}
        const road = view.show.road === true, theme = Plus.has(view.show.theme) ? view.show.theme : road ? 'mroad' : 'mtrack', U = view.uniforms, seven = theme === 'mtrack';
        this.textsNow = 0; this.stripOff = view.show.strip === false || view.show.bar === true;
        if (this.turn && (!this._may() || this.turn.done(this.now()))) this._endTurn();
        if (this.theme !== theme) {
            if (this.theme && this._may() && (!this.turn || this.turn.openAt !== null)) {
                if (this.turn && !this.turn.late(this.now())) return 0;      // (changed back at once: this one first)
                this._endTurn(); this._begin(false);
            }
            if (this.turn !== null && !this.turn.down(this.now())) return 0;
            this._swap(theme, view);
        } else if (this.mode && this.wasMode && this.mode !== this.wasMode && !this.turn && this._may()) this._begin(true);
        if (this.mode) this.wasMode = this.mode;
        const map = this._map(view);
        let n = map.n + this._back(view);
        this.page = view.show.map ? 'map' : view.show.music ? 'music' : view.show.car ? 'car' : view.show.sport ? 'sport' : view.show.bars ? 'bars' : road && U.road.u_left[0] < 0.5 ? 'indiv' : 'trip';
        this._keep(view.show.car === true);
        this.bg = U.bg;
        const u = Object.assign({}, U, { sign: { u_sign: U.bg.u_sign, u_bright: [view.bright] } });
        const show_ = view.show;
        if (map.cover !== null) u.map = { u_cover: [map.cover], u_shut: [map.shut ? 1 : 0], u_theme: [theme === 'm85' ? 1 : 0], u_bright: [view.bright] };
        if (show_.car === true) this._carPage(view, map.cover !== null, u);
        else {
            this.carMode = null; this.carAt = null; this.carSoon = 0; this.f97Pose.reset();
            const ahead = (t) => t !== null && this.now() - t > Map_.TIMES.aheadMs;
            if ((ahead(this.mapSince) || ahead(this.songSince)) && this.now() >= this.busyTill) this._carPixels();
        }
        if (!seven && theme !== 'm85' && this.shown && U.word && U.word.still && !this.driving(show_.car === true)) {
            if(this.vehicleModel==='f97lci'){this._have('f97');this._f97Art(false);}else this._doorArt(false);
        }
        const cruise = !seven ? this._cruise(U.cruise) : { level: 0, texts: {} };
        if (cruise.u) u.cruise = cruise.u;
        if (!seven) u.sign = Object.assign(u.sign, { u_seen: [U.sign8 === undefined ? 1 : U.sign8] });
        const song = this._song(view);
        if (song.show !== null) u.music = { u_show: [song.show], u_prog: [song.prog], u_theme: [theme === 'm85' ? 1 : 0], u_sq: Plus.has(theme) ? [Plus.SONG[theme].x, Plus.SONG[theme].y, Plus.SONG[theme].size] : [0, 0, 0], u_bright: [view.bright] };
        // the side blocks alone: the sign, the messages and the windows are not theirs here
        if (seven) u.side = Object.assign({}, U.bg, { u_msg: SHUT, u_sign: [0, 0], u_strip: [1], u_gearWin: SHUT, u_badgeWin: SHUT, u_holdWin: SHUT, u_parkWin: SHUT, u_fade: SHUT });
        // (what only this page has: there before it is seen)
        PARTS[theme].forEach((e) => { if (e.page && !this.refs[e.name] && (e.page === this.page || (e.page === 'cruise' && cruise.level > 0) || (e.page === 'map' && map.cover !== null))) this._have(e.name); });
        n += this.move(u);
        if (this.refs.test) n += this._testWindows(U.bg);
        this.textNew = false;
        // (the car page's title comes with the blue block)
        // the word under the car comes in once it stands, and anew when it changes
        const word = show_.car === true ? this._word(U.word, view.bright) : null;
        const bare = (show_.map === true && !map.shut) || song.show !== null || ((show_.car === true || show_.sport === true) && map.cover === 1);
        const q = this._texts(Object.assign({}, view.texts, bare ? NO_WAIT : null, bare ? song.texts : null, word, this._moved(cruise.texts))), show = view.show, trip = road && U.road.u_left[0] > 0.5;
        const sign = U.bg.u_sign[0] > 0.02, on = { sign: sign && show.bar !== true, sign7: sign, barSign: sign && show.bar === true, bar: show.bar === true, barNear: show.bar === true && show.barNear === true, barRight: show.bar === true && !show.nativeRight, cruise: cruise.level > 0, wing: map.cover !== null, car: this.vehicleModel!=='f97lci'&&show.car === true && this.carMode === 'car', doors: this.vehicleModel!=='f97lci'&&show.car === true && this.carMode === 'doors', f97:this.vehicleModel==='f97lci'&&show.car===true&&this.carMode==='car', tyres: !trip, dots: trip && show.map !== true && show.car !== true && show.music !== true && show.sport !== true,
            cover: map.cover !== null, song2: song.show !== null, gauges: show.bars === true && map.cover === null, lowL: show.bar === true, lowR: show.bar === true && !show.nativeRight,
            music: song.show !== null, music7: song.show !== null, sport: show.sport === true && map.cover !== 1, shift: show.shift !== false, lim: show.lim === true, acc: show.acc === true, centre: show.centre !== false };
        V.STRIP_TEXTS.forEach((k) => { on[k] = show.strip !== false && show.bar !== true && !(show.nativeRight && (k === 'mode' || k === 'temp' || k === 'tempUnit')); });
        ['barMode','barTemp','barTempUnit'].forEach((k) => { on[k] = !show.nativeRight && show.bar === true; });
        let changed = this.textNew;
        Object.keys(on).forEach((k) => { if (this.enabled[k] !== undefined && this.enabled[k] !== on[k]) { this.enabled[k] = on[k]; changed = true; } });
        if (this.turn && this.turn.openAt === null) this._open(); else if (changed || this.shown) this._visibility();
        return n + q.n;
    }

    /** Nothing of these here: no scene kept loaded, no fade played by the KOMBI. */
    setPreload() {}
    watchdog() {}
    _armChanged() {}
}
/** The engine leaves BMW's door picture and cold warning out of the view: nothing here is a window onto them. */
PictureOut.plain = true;

module.exports = { PictureOut, PARTS };
