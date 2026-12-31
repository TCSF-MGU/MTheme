'use strict';
/**
 * mt_sport.js - the sport displays of ID8 (the BC page 'sport'): the engine's torque, as the car says it, and its power, from the
 * torque and the revs. Pure, Node 8.
 *
 *   power(nm, rpm)      metric horsepower (CV)
 *   new Gauges()        at({ torque, rpm, cvMax, nmMax }, now) -> { cv, nm, cvMax, nmMax }: the values to draw now (null: the car says none),
 *                       and the scales' ends (cvMax, nmMax 0: chosen here, large enough for the most seen)
 *   stepOf(max)         what a scale counts in: 3 to 6 steps, each a round number
 *   BANDS               the two bands on the panel, built like ID8's rev band and leaning like it
 */
const num = (v) => typeof v === 'number' && isFinite(v);
/** kW = Nm x rpm / 9549.3, and 1 kW = 1.35962 CV. */
const power = (nm, rpm) => nm * rpm / 7023.5;
const CV = [200, 250, 300, 400, 500, 600, 800], NM = [400, 500, 600, 800];
const FIRST = { cv: 250, nm: 500 };
const stepOf = (max) => (max <= 300 && max % 50 === 0 && max / 50 <= 6 ? 50 : max <= 600 ? 100 : 200);
/** Closing in on the car's value: quick enough to go with the foot, slow enough for no twitching (ms). */
const EASE = { up: 90, down: 140 };

class Gauges {
    constructor() { this.nm = null; this.cv = null; this.at0 = null; this.top = { cv: 0, nm: 0 }; }
    at(s, now) {
        const dt = this.at0 === null || now < this.at0 ? 0 : Math.min(200, now - this.at0);
        this.at0 = now;
        // (the engine braking: nothing at the wheels' side of the scale)
        const nm = num(s.torque) ? Math.max(0, s.torque) : null, cv = nm !== null && num(s.rpm) ? power(nm, Math.max(0, s.rpm)) : null;
        const ease = (x, to) => (to === null ? null : x === null ? to : x + (to - x) * (1 - Math.exp(-dt / (to > x ? EASE.up : EASE.down))));
        this.nm = ease(this.nm, nm); this.cv = ease(this.cv, cv);
        if (nm !== null) this.top.nm = Math.max(this.top.nm, nm);
        if (cv !== null) this.top.cv = Math.max(this.top.cv, cv);
        const end = (own, list, first, top) => (own > 0 ? own : list.filter((m) => m >= first && m >= top * 1.02)[0] || list[list.length - 1]);
        return { cv: this.cv, nm: this.nm, cvMax: end(s.cvMax, CV, FIRST.cv, this.top.cv), nmMax: end(s.nmMax, NM, FIRST.nm, this.top.nm) };
    }
}

/** x of a band's left contour at the foot, its rows, its size against the rev band's (kx: across), its width; the units' row. */
const BANDS = { foot: 562, top: 292, k: 0.6, kx: 0.38, w: 65, x: [312, 484], label: 278 };

module.exports = { power, Gauges, stepOf, BANDS, CV, NM };
