'use strict';
/**
 * mt_music.js - what the car plays, for the music page of both themes (the BC page 'music'): the song, how far it is, and its cover as the
 * page's two pictures. Node 8. Only listened to: nothing is ever sent to the player.
 *
 *   new Player(now)     fed with what the car says of each source; song() -> { source, title, artist, album, file, playing, at, of } or null:
 *                       the one that plays, else the one that played last. at, of: ms, null where not known
 *   new Covers(o)       reads and decodes the shown song's cover, a slice at a time: want(song), work(ms), art() -> { key, px } or null
 *                       (not known yet). A song without one has a picture made of its name
 *   new Music(o)        both, with the car's signals: start(), stop(), status(), page(wanted) -> what the page shows
 *   new SongPage()      the page's state: step({ want, art, song }, now) -> { show, load, song }
 *   TEX, LOOK, LOOK7    the texture's parts (cover, backdrop); where they are on the panel, in ID8 and in ID7
 */
const crypto = require('crypto');
const fs = require('fs');
const Img = require('./mt_image');
const { mono } = require('./mt_clock');

/** BMW's own player, one instance for each kind of source. */
const IFACE = 'de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer';
const SOURCES = { CarPlayMedia: 'CarPlay', ExternalDeviceBtA: 'Bluetooth', ExternalDeviceBtB: 'Bluetooth', AndroidAutoProjected: 'Android Auto', ExternalDeviceUsbFrontA: 'USB' };
const FIELDS = ['currentItemMetadata', 'currentItemTime', 'playerState'];
/** The metadata's keys, as numbers or as the end of a name. */
const ITEM = { 3: 'title', 5: 'artist', 7: 'album', 9: 'albumArtist', 17: 'file', 32: 'performer' };

const num = (v) => typeof v === 'number' && isFinite(v);
const words = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240) : '');

/** An enum's value, which may come as itself or as { name, value }. */
const bare = (v) => { if (!v || typeof v !== 'object') return v; if (v.name !== undefined) return v.name; if (v.value !== undefined) return v.value; const k = Object.keys(v); return k.length === 1 ? v[k[0]] : undefined; };
/** The text in a value: as itself, or in a union ({ stringValue: 'text' }, as the car sends it). */
function inner(v, depth) {
    if (typeof v === 'string') return words(v);
    if (!v || typeof v !== 'object' || depth > 3) return '';
    if (v.stringValue !== undefined) return inner(v.stringValue, depth + 1);
    return Object.keys(v).reduce((a, k) => a || inner(v[k], depth + 1), '');
}
const listOf = (v) => [v, v && v.items, v && v.metadata, v && v.list, v && v.currentItemMetadata].filter(Array.isArray)[0] || null;
/** currentItemMetadata: a list of { key, value }. */
function metadata(v) {
    const o = {};
    // Shared by all MediaPlayer instances. Only accept a current line, never a lyric sheet.
    const fields = { TITLE:'title', ARTIST:'artist', ALBUM:'album', ALBUMARTIST:'albumArtist', PERFORMER:'performer', COVERFILE:'file',
        CURRENTLYRIC:'line', CURRENTLYRICLINE:'line', LYRICLINE:'line', SYNCHRONIZEDLYRICLINE:'line', LYRIC:'line', LYRICS:'line' };
    function take(key, value) {
        const name = String(key).toUpperCase().replace(/^.*KEY_/, '').replace(/_/g,'');
        const k = /^\d+$/.test(name) ? ITEM[Number(name)] : fields[name];
        if (!k || o[k]) return;
        if (k === 'line') {
            const raw = typeof value === 'string' ? value : value && value.stringValue;
            o.line = typeof raw === 'string' && raw.length <= 120 && !/[\r\n]|\[\d+:\d+/.test(raw) ? words(raw) : '';
        } else o[k] = inner(value, 0);
    }
    (listOf(v) || []).forEach((e) => {
        if (e && typeof e === 'object') take(bare(e.key), e.value);
    });
    [v,v && v.metadata,v && v.currentItemMetadata].forEach(obj=>{
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) Object.keys(obj).forEach(k=>take(k,obj[k]));
    });
    const file = (o.file || '').replace(/^file:\/\/(?=\/)/, '');
    return { line: o.line, title: o.title || '', artist: o.artist || o.albumArtist || o.performer || '', album: o.album || '', file: file[0] === '/' ? file : '' };
}
/** What a message looks like, without what it says: for the line under BC widgets, when no song can be read. */
function shape(v) {
    const l = listOf(v), one = l ? l[0] : v;
    let s; try { s = JSON.stringify(one === undefined ? null : one, (k, x) => (typeof x === 'string' ? (/^[A-Z_]{3,}$/.test(x) ? x : 'text' + x.length) : x)); } catch (e) { s = '?'; }
    return (l ? l.length + ' of ' : '') + String(s).replace(/"/g, '').slice(0, 90);
}
/** playerState: 1 plays, 4 and 5 wind; 2 stopped, 3 paused. */
function plays(v) {
    if (v && typeof v === 'object') { const b = bare(v); return b === undefined || (b && typeof b === 'object') ? false : plays(b); }
    return num(v) ? v === 1 || v === 4 || v === 5 : /(PLAY|FORWARD|FFWD|BACKWARD|FBWD|REWIND)$/i.test(String(v));
}
const span = (v) => (num(v) && v >= 0 && v < 864e5 ? v : null);

class Player {
    constructor(now) { this.now = now || mono; this.of = {}; }
    _src(s) { return this.of[s] || (this.of[s] = { meta: null, at: null, total: null, set: 0, on: false, since: 0 }); }
    /** How far a source's song is. */
    _where(o) { if (o.at === null) return null; const at = o.at + (o.on ? Math.max(0, this.now() - o.set) : 0); return o.total === null ? at : Math.min(o.total, at); }
    hear(source, field, v) {
        const o = this._src(source), now = this.now();
        if (field === 'currentItemMetadata') { this.heard = this.heard || {}; this.heard[source] = v; }
        if (field === 'currentItemMetadata') { const m = metadata(v); if (m.line !== undefined && !m.title && !m.artist && !m.album && !m.file && o.meta) { o.meta.line = m.line; return; } if (o.meta && (m.title !== o.meta.title || m.artist !== o.meta.artist)) { o.at = 0; o.set = now; o.total = null; } o.meta = m; }
        else if (field === 'currentItemTime') { o.at = span(v && v.elapsed); o.total = span(v && v.total) || null; if (o.total !== null && o.at > o.total) o.at = o.total = null; o.set = now; }
        else if (field === 'playerState') { const on = plays(v); if (on !== o.on) { o.at = this._where(o); o.set = now; o.on = on; if (on) o.since = now; } }
    }
    gone(source) { delete this.of[source]; if (this.heard) delete this.heard[source]; }
    song() {
        const rank = (s) => (this.of[s].on ? 1e15 : 0) + this.of[s].since;
        const s = Object.keys(this.of).filter((k) => { const m = this.of[k].meta; return m && (m.title || m.artist); }).sort((a, b) => rank(b) - rank(a))[0];
        if (!s) return null;
        const o = this.of[s];
        return Object.assign({ source: SOURCES[s] || s, playing: o.on, at: this._where(o), of: o.total }, o.meta);
    }
}

/* ---------------- the pictures ---------------- */
/** The one texture of the page: the cover, and under it its middle band small and blurred, which fills the wing. */
const TEX = { w: 256, h: 320, cover: 256, soft: { y: 259, w: 100, h: 60, r: 2 } };
/** On the panel: the square, and what stands under it. */
const LOOK = { x: 330, y: 112, size: 274, cx: 467, title: 430, artist: 465, bar: 489, times: 517 };
/** The same in ID7's right wing: the layer, the square, what stands under it; k: the sizes of the letters there. */
const LOOK7 = { box: { x: 1300, y: 84, w: 512, h: 494 }, x: 1494, y: 178, size: 170, cx: 1579, title: 392, titleCap: 20, artist: 419, artistCap: 15.5, bar: 441, times: 463, timeCap: 12, room: 284 };
const MAX_FILE = 4e6;

function* texture(rgb) {
    const sq = yield* Img.square(rgb, TEX.cover), S = TEX.soft, soft = Img.soft(sq, TEX.cover, S.w, S.h, S.r), px = Buffer.alloc(TEX.w * TEX.h * 4);
    yield;
    const put = (src, w, h, y0) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 3, d = ((y + y0) * TEX.w + x) * 4; px[d] = src[s]; px[d + 1] = src[s + 1]; px[d + 2] = src[s + 2]; px[d + 3] = 255; } };
    put(sq, TEX.cover, TEX.cover, 0);
    put(soft, S.w, S.h, S.y);
    return px;
}
/** Two colours of a name, always the same ones. */
function hues(name) { const h = crypto.createHash('md5').update(name).digest(); return [h[0] / 256, (h[0] / 256 + 0.08 + h[1] / 256 * 0.2) % 1]; }
const colour = (h, s, v) => [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); });
/** A sleeve for a song without a cover: two colours with a note on them. */
function sleeve(name) {
    const n = 128, h = hues(name), a = colour(h[0], 0.62, 0.62), b = colour(h[1], 0.72, 0.2), data = Buffer.alloc(n * n * 3);
    const oval = (x, y, cx, cy) => { const u = x - cx, v = y - cy, p = u * 0.93 - v * 0.36, q = u * 0.36 + v * 0.93; return 1 - Math.sqrt(p * p / 100 + q * q / 49); };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const t = (x + y) / (2 * n), top = 40 - (x - 52) * 0.2;
        const note = Math.max(oval(x, y, 44, 88) * 8, oval(x, y, 80, 81) * 8, Math.min(x - 49, 53 - x, y - top, 88 - y), Math.min(x - 85, 89 - x, y - top, 81 - y), Math.min(x - 49, 89 - x, y - top, top + 11 - y));
        const m = Math.max(0, Math.min(1, note + 0.5)) * 0.82;
        for (let c = 0; c < 3; c++) data[(y * n + x) * 3 + c] = (a[c] + (b[c] - a[c]) * t) * (1 - m) + 238 * m;
    }
    return { w: n, h: n, data };
}

class Covers {
    /** o: { now, log, read(path, max, cb(err, buf)) } */
    constructor(o) {
        this.now = o.now || mono; this.log = o.log; this.read = o.read || readFile;
        this.key = null; this.path = ''; this.since = 0; this.looks = []; this.sum = ''; this.ready = null; this.it = null; this.note = ''; this.turn = 0;
    }
    /** The song whose cover is wanted, or null. The player may put the file there only a moment after the song's name: it is looked at again. */
    want(song) {
        if (!song) return;
        const key = [song.album || song.title, song.artist, song.file].join('\n'), now = this.now();
        if (key !== this.key) {
            this.key = key; this.path = song.file; this.name = (song.album || song.title) + '\n' + song.artist; this.since = now; this.it = null; this.turn++;
            this.looks = song.file ? [0, 900, 2200, 4500, 8000] : []; this.found = false;
            if (!song.file) this._sleeve('');
        }
        if (this.found === false && this.path && now - this.since > 1500 && !this.busy && !this.it) this._sleeve(this.note);
        if (this.looks.length && !this.busy && !this.it && now - this.since >= this.looks[0]) { this.looks.shift(); this._look(); }
    }
    _say(s) { if (s !== this.note) { this.note = s; if (this.log && s) this.log.info('song cover: ' + s); } }
    _sleeve(why) { this.found = null; this._make('sleeve ' + this.name, () => texture(sleeve(this.name))); this._say(why); }
    _look() {
        const turn = this.turn;
        this.busy = true;
        this.read(this.path, MAX_FILE, (e, buf) => {
            this.busy = false;
            if (turn !== this.turn) return;
            if (e || !buf || !buf.length) { this._say('no cover: ' + (e ? e.code || e.message : 'an empty file')); return; }
            const sum = crypto.createHash('md5').update(buf).digest('hex');
            if (this.found && this.sum === sum) return;
            this._make(sum, function* () { return yield* texture(yield* Img.job(buf, TEX.cover)); }, () => { this.found = true; this.sum = sum; this._say('read, ' + Math.round(buf.length / 1024) + ' KB'); });
        });
    }
    _make(key, start, then) { if (this.ready && this.ready.key === key) { this.it = null; if (then) then(); return; } this.it = start(); this.itKey = key; this.then = then; }
    /** Works on the picture for about ms. */
    work(ms) {
        if (!this.it) return;
        try {
            const px = Img.run(this.it, ms, this.now);
            if (!px) return;
            this.ready = { key: this.itKey, of: this.key, px };
            const then = this.then; this.it = this.then = null; if (then) then();
        } catch (e) { this.it = this.then = null; this._say('cannot be read: ' + e.message); }
    }
    /** The newest picture there is, once it is one of the song wanted; before that null. */
    art() {
        const r = this.ready;
        if (!r) return null;
        // (the same picture for another song: its own as well once that is known)
        if (r.of !== this.key && !this.it && (this.found || this.found === null)) r.of = this.key;
        return r.of === this.key ? r : null;
    }
}
function readFile(path, max, cb) {
    fs.stat(path, (e, s) => {
        if (e || !s.isFile() || s.size > max) { cb(e || new Error(s.isFile() ? 'a file of ' + Math.round(s.size / 1e6) + ' MB' : 'not a file')); return; }
        fs.readFile(path, cb);
    });
}

class Music {
    constructor(o) {
        this.source = o.source; this.log = o.log; this.now = o.now || mono; this.guard = o.guard || ((n, fn) => fn);
        this.player = new Player(this.now);
        this.covers = new Covers({ now: this.now, log: o.log, read: (p, m, cb) => (o.read || readFile)(p, m, this.guard('song cover', cb)) });
        this.subs = {}; this.goneAt = {}; this.was = {}; this.state = 'not started';
    }
    async start() {
        const src = this.source;
        if (!src || typeof src.watch !== 'function') { this.state = 'no signals'; return; }
        if (typeof src.loadConfig === 'function') { try { src.loadConfig(IFACE); } catch (e) { this.state = 'not in this build'; return; } }
        this.state = 'listening';
        const names = Object.keys(SOURCES);
        for (let i = 0; i < names.length && !this.stopped; i++) {
            const s = names[i], h = {};
            FIELDS.forEach((f) => { h[f] = this.guard('song ' + f, (v) => { this.player.hear(s, f, v); }); });
            try { const sub = await src.watch(IFACE, s, h, null); if (this.stopped) this._close(sub); else this.subs[s] = sub; if (sub && sub.error) this.state = String(sub.error); } catch (e) { this.state = String(e && e.message || e); }
        }
        if (this.log) this.log.info('music: ' + this.state);
    }
    _close(sub) { try { if (sub && sub.shutdown) sub.shutdown(); } catch (e) { /* closing */ } }
    stop() { this.stopped = true; Object.keys(this.subs).forEach((s) => this._close(this.subs[s])); this.subs = {}; }
    /** Sources whose provider went (the phone left): their song with them, after a moment. */
    _alive() {
        const now = this.now();
        Object.keys(this.subs).forEach((s) => {
            // (only one that was there can go: where the car says nothing about it, what it sends still counts)
            if (this.subs[s] && this.subs[s].available) this.was[s] = true;
            if (this.was[s] && this.subs[s] && this.subs[s].available === false) { if (this.goneAt[s] === undefined) this.goneAt[s] = now; else if (now - this.goneAt[s] > 3000) this.player.gone(s); } else delete this.goneAt[s];
        });
    }
    /** What the page shows: { song, art }. wanted: the page, or the one before it, is open: the cover is made ready. */
    page(wanted) {
        this._alive();
        const song = this.player.song();
        if (wanted) { this.covers.want(song); this.covers.work(5); }
        const display = song && song.line && song.line !== song.title && song.line !== song.artist ?
            Object.assign({}, song, { title: song.line, artist: [song.title, song.artist].filter(Boolean).join(' · ') }) : song;
        return { song: display, art: song ? this.covers.art() : null, deaf: !song && !this._answers().length };
    }
    /** The sources that are there, or have said something. */
    _answers() { const h = this.player.heard || {}; return Object.keys(SOURCES).filter((s) => h[s] !== undefined || (this.subs[s] && this.subs[s].available)); }
    /** Where the music stands; without a song: who is there, and what the last message looked like (no words of it). */
    status() {
        const s = this.player.song(), h = this.player.heard || {};
        if (s) return s.source + (s.playing ? ', playing' : ', paused') + (this.covers.note ? ' \u00b7 cover: ' + this.covers.note : '');
        if (this.state !== 'listening') return this.state;
        const there = this._answers();
        if (!there.length) return 'no player answers (' + Object.keys(this.subs).length + ' of ' + Object.keys(SOURCES).length + ' asked)';
        return 'nothing playing \u00b7 ' + there.map((n) => SOURCES[n] + ': ' + (h[n] === undefined ? 'there, silent' : shape(h[n]))).join(', ');
    }
}

/* ---------------- the page ---------------- */
const TIMES = { inMs: 420, outMs: 200 };
class SongPage {
    constructor() { this.reset(); }
    reset() { this.key = null; this.readyAt = 0; this.level = 0; this.at = null; this.song = null; }
    /** The picture sent is on the display from `at` on. */
    sent(key, at) { this.key = key; this.readyAt = at; }
    /**
     * show: null no page, else 0 (black) to 1; song: what stands on it; load: the picture to send now, nothing of the old one
     * being seen any more. A new song whose cover is not known yet (art null) leaves the old one standing until it is.
     */
    step(s, now) {
        const dt = this.at === null || now < this.at ? 0 : Math.min(100, now - this.at);
        this.at = now;
        if (!s.want || !s.song) { this.level = 0; this.song = null; return { show: null, song: null, load: null }; }
        let load = null;
        if (s.art && s.art.key === this.key) {
            if (now >= this.readyAt) { this.song = s.song; this.level = Math.min(1, this.level + dt / TIMES.inMs); }
        } else if (s.art) {
            // (black has been drawn for a frame before the pixels change)
            if (!this.level && now >= this.readyAt) load = s.art;
            this.level = Math.max(0, this.level - dt / TIMES.outMs);
        }
        return { show: this.level, song: this.song, load };
    }
}

module.exports = { IFACE, SOURCES, FIELDS, TEX, LOOK, LOOK7, TIMES, Player, Covers, Music, SongPage, metadata, plays, shape, sleeve, texture };
