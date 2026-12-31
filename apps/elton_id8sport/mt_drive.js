'use strict';
/**
 * mt_drive.js - how the car moves on ID8's Overview page: it drives into its place, and turns and opens its doors as the real one does. Pure, Node 8.
 *
 * Every movement is one number going from 0 to 1, from which the shader works out all the rest (mt_light_shaders.js car, doors). Two hands move that
 * number: an animation which the display plays by itself on its own clock, frame by frame, and the app, which says the same number up to 60 times a
 * second, LAG behind. The shader takes the one further on: where the display plays animations nothing of the app's comes through, where it plays none
 * the app moves the car alone. Which of the two a car has need not be known.
 *
 *   Track              one such number, for a layer: start(now, ms) -> { keys } for the display; go(now) -> [the app's number, where this movement
 *                      starts]; done(now). The number only ever grows, a whole one a movement, so the end of the last is the start of the next
 *   PLACE, BOX, EDGE   where the car's picture stands (its corner), the layer, and the blue block's left edge, a corner pointing left
 *   MS, SLOPE, AWAY    the way in: its times, its axis and its length; ahead(t): the part of it still to go at t (0..1), as the shader has it
 *   FLOOR              the rings on the floor, a plane in perspective
 *   Doors              which picture of the car goes with the open doors, and the way there: want(mask), step(now) -> { legs, ms } to play or null
 */
const g22 = require('./mt_art_g22');

const PLACE = { x: 206, y: 288 };
const EDGE = { x: 184, y: 410, slope: 0.5727 };
const F = g22.wheels.front, R = g22.wheels.rear;
/** The axis: down by this much for every px to the right (the line through the two wheels' lowest points). */
const SLOPE = (F[1] + F[4] - R[1] - R[4]) / (F[0] - R[0]);
const AWAY = 500;            // px to the left where it starts: its nose behind the edge
const SMALL = 0.165;         // smaller by this much there, being further away
// the way in, the end of it that is braking, the wheels' change to the picture's own, the blue alone before it, how long after the stop the word
// under the car comes in, how long that takes, and the change to another word
const MS = { all: 2100, brake: 1350, rest: 300, wait: 120, name: 80, fade: 550, change: 250 };
/** The app later than this with a step of a movement (ms): held up; and how much a movement may take longer for it, in all. */
const HELD = 60, SLIP = 500;
const LAG = 200, SURE = 60;  // the app's number is this much late (a display that plays by itself is ahead of it by then); and a little more until all is still
const BOX = { x: 180, y: 140, w: 600, h: 436 };
const FLOOR = { x: 462, horizon: 266, depth: 206, width: 796, rings: [0.30, 0.239, 0.1745], spokes: 16 };

/** The part of the way still ahead, 1 to 0: an even pace, then braking evenly. */
function ahead(t) {
    const ms = t * MS.all, v = 1 / (MS.all - MS.brake / 2), left = MS.all - ms;
    return ms <= 0 ? 1 : left <= 0 ? 0 : left >= MS.brake ? 1 - v * ms : v * left * left / (2 * MS.brake);
}

class Track {
    /** alone: the display is left to it, the app says only where it began, and the end once it is over. */
    constructor(lag, alone) { this.lag = lag === undefined ? LAG : lag; this.alone = alone === true; this.base = 0; this.at = null; this.ms = 0; this.last = null; this.slip = 0; this.gap = 0; this.n = 0; }
    start(now, ms) {
        if (this.at !== null) this.base = this.base >= 500 ? 0 : this.base + 1;
        this.at = now; this.ms = ms; this.last = null; this.slip = 0; this.gap = 0; this.n = 0;
        return { keys: '0:' + this.base + ' ' + Math.round(ms) + ':' + (this.base + 1) };
    }
    go(now) {
        // (the app held up for a moment: the movement goes on from where it was seen, it does not jump to where it would be)
        if (this.at !== null && now - this.at < this.ms + this.lag + this.slip) {
            const gap = this.last === null ? 0 : now - this.last;
            if (gap > this.gap) this.gap = gap;
            if (gap > HELD && this.slip < SLIP) this.slip = Math.min(SLIP, this.slip + gap - 17);
            this.last = now; this.n++;
        }
        if (this.alone && this.at !== null) return [this.base + (now - this.at >= this.ms + this.lag ? 1 : 0), this.base];
        return [this.at === null ? this.base : this.base + Math.round(Math.max(0, Math.min(1, (now - this.at - this.lag - this.slip) / this.ms)) * 1e4) / 1e4, this.base];
    }
    done(now) { return this.at === null || now - this.at >= this.ms + this.lag + this.slip + SURE; }
    /** The end of the movement as it is seen: the display's own clock has no lag, the app's has (what waits for it waits for both). */
    ends() { return this.at === null ? -Infinity : this.at + this.ms + this.lag + this.slip; }
}

/**
 * The pictures the car can stand in, by the open doors (1 the driver's side, 2 the passenger's), and the ways between them: which frames
 * (mt_art_g22.js: 0 open, 1 turn, 2 both), mirrored or not, from which to which, how long. F is only passed through.
 */
const N = g22.steps[0], M = g22.steps[1];
const WAYS = { 'R P': [0, 0, 0, N, 900], 'R F': [1, 0, 0, M, 720], 'F L': [1, 1, M, 0, 720], 'L D': [0, 1, 0, N, 900], 'P B': [2, 0, 0, M, 1200], 'B D': [2, 1, M, 0, 1200] };
const STANDS = ['R', 'D', 'P', 'B'];
const NEXT = {};
Object.keys(WAYS).forEach((k) => {
    const a = k[0], b = k[2], w = WAYS[k];
    (NEXT[a] = NEXT[a] || {})[b] = w;
    (NEXT[b] = NEXT[b] || {})[a] = [w[0], w[1], w[3], w[2], w[4]];
});
/** The quickest way from one to another: [legs]. */
function way(from, to) {
    const best = {}, line = [[0, from, []]];
    while (line.length) {
        line.sort((x, y) => x[0] - y[0]);
        const x = line.shift();
        if (best[x[1]]) continue;
        best[x[1]] = x[2];
        if (x[1] === to) return x[2];
        Object.keys(NEXT[x[1]]).forEach((n) => line.push([x[0] + NEXT[x[1]][n][4], n, x[2].concat([NEXT[x[1]][n]])]));
    }
    return [];
}
/** Legs as the shader takes them, three of [frames + 4 if mirrored, from, to, where it ends of 1]; ms for all. */
function legs(list) {
    const all = list.reduce((a, l) => a + l[4], 0), out = [];
    let at = 0;
    list.forEach((l) => { at += l[4]; out.push(l[0] + 4 * l[1], l[2], l[3], Math.round(at / all * 1e4) / 1e4); });
    while (out.length < 12) out.push.apply(out, out.slice(-4));
    // (several in one go take less: the pace of the middle is not braked for)
    return { u: out.slice(0, 12), ms: Math.round(all * (list.length > 1 ? 0.92 : 1)) };
}
/** One picture, standing. */
const still = (s) => { const w = s === 'R' ? [0, 0, 0] : s === 'P' ? [0, 0, N] : s === 'D' ? [0, 1, N] : [2, 0, M]; return legs([[w[0], w[1], w[2], w[2], 1]]); };

class Doors {
    constructor() { this.now = 'R'; this.to = 'R'; }
    want(mask) { this.to = STANDS[mask & 3]; }
    /** At once, without a way: the page opens on doors that are open already. */
    set(mask) { this.want(mask); this.now = this.to; return still(this.now); }
    /** The next movement, once the last is over. */
    step() {
        if (this.now === this.to) return null;
        const l = way(this.now, this.to);
        this.now = this.to;
        return l.length ? legs(l) : null;
    }
}

module.exports = { Track, Doors, way, legs, still, ahead, BOX, PLACE, EDGE, FLOOR, MS, LAG, SLOPE, AWAY, SMALL };
