'use strict';
/**
 * mt_turn.js - from one theme to the other when the driving mode changes: its times, and the number that moves it. Pure, Node 8.
 *
 *   0          a line of light comes down and draws a black curtain over the old theme (close). Its gear and speed stay, on top of all
 *   swap       behind it the other theme's layers are shown instead: they are all with the display already, so nothing has to be sent (mt_picture.js _ready)
 *   rise       the light goes up again and uncovers the new theme from its foot: the rev gauge right under the light, the rest coming out of the dark a little
 *              behind it
 *
 * It is the renderer's own service that moves it, not the app: the curtain's shader gets the seconds since its layer was made (u_time, `time_fps`), and the app says no more
 * than when a part of the way began and how long it takes. What the app is busy with meanwhile does not show.
 * In the owner's videos of 29 and 30 December 2026: 0.14.0 stood still twice, 0.3 s each, while 2 MB of pictures were on their way; in 0.15.0 nothing was on its way, but the
 * light came 0.2 s late, was cut off a fifth of the way down, and stopped for up to 0.2 s: the display had not played its animation at all (its clock is not
 * the head unit's, cluster-render's PROTOCOL.md), and what was seen were the app's own numbers, meant as a stand-in and sent whenever it came to it.
 */
const T = { close: 280, slack: 70, rise: 1150, sweep: 800, sure: 120 };
/** The parts always seen: over the curtain. */
const ALWAYS = { mtrack: 'centre', mroad: 'figures', mplus: 'digits', m85: 'digits' };
const Z = { curtain: -742, always: -740 };

class Turn {
    /** light: no curtain at all, only the light going up once. */
    constructor(now, light) { this.at = now; this.light = light === true; this.openAt = this.light ? now : null; this.hold = 0; this.rise = this.light ? T.sweep : T.rise; }
    /** The curtain is down as far as can be told: the layers may change. */
    down(now) { return now < this.at || now - this.at >= T.close + T.slack; }
    /** Up with it, once all of the new theme is with the display (ready). */
    open(now, ready) { this.openAt = now; this.hold = Math.max(0, Math.round(ready - now)); }
    /** What the shader is told: { phase: 0 down, 1 up; start: ms by the app's clock; ms: how long }. */
    leg() { return this.openAt === null ? { phase: 0, start: this.at, ms: T.close } : { phase: 1, start: this.openAt + this.hold, ms: this.rise }; }
    /** All but the last of the light is over: another change need not wait any longer. */
    late(now) { return now < this.at || (this.openAt !== null && now - this.openAt >= this.hold + this.rise * 0.8); }
    done(now) { return now < this.at || (this.openAt !== null && now - this.openAt >= this.hold + this.rise + T.sure); }
}

module.exports = { Turn, TIMES: T, ALWAYS, Z };
