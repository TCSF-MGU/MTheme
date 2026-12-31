'use strict';
/**
 * mt_bc.js - the BC (on-board computer) button and pages. Pure, Node 8, read-only by design: M Track only
 * watches what the car reports about the button; the factory button keeps doing what it does.
 *
 * Two independent sources, either one is enough:
 *   - body.Light.IndicatorSteeringColumn.operationColumnStalks, bit 0x40 (car-verified by Cockpit+ on a
 *     KOMBI4): a press then a release within 1.2 s is a click; a longer hold is BMW's trip reset, not a click.
 *     The stalk's other bits (indicators, high beam, flash) never count.
 *   - KombiIF.statusKombiSelection.statusActivationInstrumentPackBC: changes when the cluster's BC page
 *     changes, i.e. after a click.
 * A click seen on both within the debounce counts once.
 *
 *   const bc = new BcButton();  bc.feedStalk(raw, now) / bc.feedSelection(id, now) -> true on a new click
 *   const pages = new BcPages(); pages.set(['trip', 'range']); pages.next(); pages.current()
 *   const peek = new Peek(); peek.press(now, ms); peek.active(now)
 */
const C = require('./mt_config');
const D = require('./mt_decode');
const Own = require('./mt_own');

class BcButton {
    constructor(opts) {
        this.maxPress = (opts && opts.maxPressMs) || C.TIMING.bcPressMaxMs;
        this.debounce = (opts && opts.debounceMs) || C.TIMING.bcDebounceMs;
        this.down = null;          // when the BC bit went down (stalk)
        this.stalkSeen = false;    // the stalk source has reported at least once
        this.selBase = null;       // the last BC page id
        this.selSeen = false;
        this.lastClick = -1e12;
        this.clicks = 0;
        this.lastSource = null;
    }
    _click(now, source) {
        if (now - this.lastClick < this.debounce) return false;
        this.lastClick = now;
        this.clicks++;
        this.lastSource = source;
        return true;
    }
    /** raw: operationColumnStalks (0..254) or null. */
    feedStalk(raw, now) {
        if (typeof raw !== 'number') return false;
        const pressed = (raw & D.STALK_BC) !== 0;
        if (!this.stalkSeen) { this.stalkSeen = true; this.down = pressed ? now : null; return false; }
        if (pressed) { if (this.down === null) this.down = now; return false; }
        if (this.down === null) return false;
        const held = now - this.down;
        this.down = null;
        return held >= 0 && held <= this.maxPress ? this._click(now, 'stalk') : false;
    }
    /** id: statusActivationInstrumentPackBC or null. The first value is the baseline, not a click. */
    feedSelection(id, now) {
        if (typeof id !== 'number') return false;
        if (!this.selSeen) { this.selSeen = true; this.selBase = id; return false; }
        if (id === this.selBase) return false;
        this.selBase = id;
        return this._click(now, 'selection');
    }
    available() { return this.stalkSeen || this.selSeen; }
}

/** The M Track BC panel's pages. */
const PAGES = {
    indiv: { title: 'Valori da', sub: 'Individuale', rows: ['tripKm', 'avgSpeed'] },
    trip: { title: 'Consumo medio', sub: 'Da azzeramento', rows: ['consumption', 'avgSpeed'] },
    range: { title: 'Autonomia', sub: 'Serbatoio', rows: ['range', 'fuelL'] },
    dist: { title: 'Da partenza', sub: 'Distanza e tempo', rows: ['tripKm', 'tripTime'] },
    temps: { title: 'Temperature', sub: 'Motore e esterna', rows: ['coolant', 'oil'] },
};
const PAGE_ORDER = Own.PAGES.mroad;
/** (true and false: as ID8 and ID7) */
const themeOf = (t) => (t === true ? 'mroad' : t === false || !Own.PAGES[t] ? 'mtrack' : t);

/** Each theme's pages, those of them that are on; and the page chosen last, which every theme shows that has it (else its first one). */
class BcPages {
    constructor() { this.lists = {}; Own.IDS.forEach((t) => { this.lists[t] = Own.PAGES[t].slice(); }); this.page = PAGE_ORDER[0]; }
    /** ids: the pages that are on, for one theme or (none given) for all. */
    set(ids, theme) {
        (theme ? [theme] : Own.IDS).forEach((t) => { this.lists[t] = Own.PAGES[t].filter((p) => ids.indexOf(p) >= 0); });
        if (!theme) this.page = this.lists.mroad.indexOf(this.page) >= 0 ? this.page : this.lists.mroad[0] || null;
    }
    of(theme) {
        const list = this.lists[themeOf(theme)], i = Math.max(0, list.indexOf(this.page));
        return { page: list.length ? list[i] : null, index: i, count: list.length };
    }
    /** The theme's next page (from the one it shows, where it has not the one chosen last). */
    nextOf(theme) {
        const list = this.lists[themeOf(theme)];
        if (list.length) this.page = list[(list.indexOf(this.of(theme).page) + 1) % list.length];
        return this.page;
    }
    next() { return this.nextOf('mroad'); }
    current() { return this.page; }
    index() { return Math.max(0, this.lists.mroad.indexOf(this.page)); }
    count() { return this.lists.mroad.length; }
}

/** Native BC peek: M Track steps aside for a while after each click, so BMW's own BC card shows. */
class Peek {
    constructor() { this.until = 0; }
    press(now, ms) { this.until = now + ms; this.from = now; }
    /** A clock that went back before the press ends the peek (it never lasts longer than asked). */
    active(now) { return now < this.until && now >= (this.from || 0); }
    cancel() { this.until = 0; }
    left(now) { return this.active(now) ? this.until - now : 0; }
}

module.exports = { BcButton, BcPages, Peek, PAGES, PAGE_ORDER };
