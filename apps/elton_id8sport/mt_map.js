'use strict';
/**
 * mt_map.js - the phone's map in ID8's left wing (the BC page 'map'). Pure, Node 8.
 *
 * MTheme draws no map. The app "Maps on cluster" (robertnisipeanu/idrive-apps) puts CarPlay's on the cluster through
 * cluster-render, and a theme may host it there (PROTOCOL.md "Hosting from layers"): MTheme names the place, Maps on cluster
 * draws its map in it, under the theme's picture. The page is black from its first moment (as the song's), the picture made see-through behind that black at once, and the map comes out of it
 * as soon as cluster-render says that it is really on screen: nothing of BMW's own cluster ever shows in its place. Only without a map for
 * waitMs is there the blue block, with its two lines.
 *
 *   HOST                 what MapPage asks cluster-render for: the place and the part of the map shown in it
 *   live(text, app)      cluster-render's status text says that the map is drawn in this app's place
 *   why(text, app)       why not, in its words ('' when it does not say)
 *   WING, BLUE           where the picture is made see-through (mt_back.js), and the blue block there without a map
 *   new MapPage(now)     the page's state: step({ want, shown, hold }, now) -> { host, away, unhost, ask, open, cover, shut }; there(at): from
 *                        then on the picture is see-through; whole(at): from then on it is whole again
 */
/** The wing: left of the slanted gap before the middle blocks, from the top down to the blocks' foot (clear of BMW's messages). */
const WING = { edge: 996, slope: 0.5727, h: 596, w: 1000 };
/**
 * The phone's map is 1088 x 480 with its arrow in the middle: this part of it puts the arrow at about x 473 of the panel.
 * src_w: a multiple of 64, always. Maps on cluster sends the display just that part, a byte a pixel, in rows of that width. At 804 (up to 0.13.2) the G22's display
 * at times read the rows 4 pixels longer than they were, at 808: the map slanted and its colours in bands (photo of 29 December 2026; the bands are where 4 a
 * row puts them, to the pixel). A row of 832 is as long however it is rounded up. What of it lies right of the wing is behind the theme's own picture.
 */
const HOST = { target: 'map', x: 0, y: 56, w: 1080, h: 540, src_x: 124, src_y: 0, src_w: 960, src_h: 480,
    card_x: 474, card_top: 104, card_w: 420 };
/** Fit a centered host to the renderer's advertised map target, at 1:1.
 * In particular 1088 requested from a 1024-wide map is rejected, not clipped.
 * Reposition the panel rectangle by the same crop delta to keep its center.
 * When no dimension was advertised use the proven 960x480 center region. */
function fitHost(host, targets) {
    const m = /(?:^|,)\s*map:(\d+)x(\d+)(?:\s*,|$)/.exec(String(targets || ''));
    const sw = m ? Number(m[1]) : 960, sh = m ? Number(m[2]) : 480;
    const w = Math.min(host.src_w, Math.floor(sw / 64) * 64);
    const h = Math.min(host.src_h, sh);
    if (w < 64 || h < 32) return null; // below the renderer’s minimum host dimensions
    const sx = Math.floor((sw - w) / 2), sy = Math.floor((sh - h) / 2);
    if (w === host.src_w && h === host.src_h && sx === host.src_x && sy === host.src_y) return host;
    const x = host.x + Math.floor((host.w - w) / 2), y = host.y + Math.floor((host.h - h) / 2);
    const cardW = Math.min(w, host.card_w);
    return Object.assign({}, host, {
        x, y, w, h, src_x: sx, src_y: sy, src_w: w, src_h: h,
        card_w: cardW, card_x: Math.max(x + Math.ceil(cardW / 2), Math.min(x + w - Math.ceil(cardW / 2), host.card_x)),
        card_top: Math.max(y, Math.min(y + h - 1, host.card_top))
    });
}
const T = {
    askMs: 500,          // how often cluster-render is asked whether the map is there, on this page alone; ...
    soonMs: 150,         // ... and while the page waits for it
    waitMs: 4000,        // black this long without a map, then the blue block says that there is none
    coverMs: 100,        // the black is drawn this long before the picture under it opens
    staleMs: 2600,       // no answer for this long: as if it were not there
    fadeMs: 300,         // the map comes out of the black
    closeMs: 120,        // black while the picture closes, ...
    blueMs: 180,         // ... then the blue block comes out
    aheadMs: 1800,       // the car's pixels (ID8's next page) go ahead of it, once this page has been open so long
    leaveMs: 2200,       // the page left, the map is shown nowhere for this long, then it has its own slot again (under MTheme)
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The line about this app's hosting, or ''. */
const hostLine = (text, app) => { const m = new RegExp('^' + esc(app) + ' hosts map from its layers on panel .*$', 'm').exec(String(text || '')); return m ? m[0] : ''; };
function live(text, app) {
    if (!/; live$/.test(hostLine(text, app))) return false;
    const re = /^layer \d+ video of (\S+) on panel, .*: shown\b/gm;
    for (let m = re.exec(text); m; m = re.exec(text)) if (m[1] !== app) return true;
    return false;
}
function why(text, app) {
    const l = hostLine(text, app);
    if (!l) return 'cluster-render does not list the place for the map';
    const m = /; waiting: (.*)$/.exec(l);
    return m ? m[1] : live(text, app) ? '' : 'no map from the phone (Maps on cluster sends none)';
}

/** The blue block without the map (panel px): a corner pointing left at x, y; its right edge goes along the wing's. */
const BLUE = { x: 184, y: 410, top: 157, foot: 590 };
class MapPage {
    constructor() { this.reset(); }
    reset() {
        this.hosting = false; this.leftAt = null; this.askAt = null; this.heardAt = null; this.ok = false; this.open = false; this.at = null; this.wholeAt = null;
        this.since = null;       // the page open and no map, since when
        this.darkAt = null;      // black, or the map, since when
        this.thereAt = null;     // when the picture is see-through on the display
        this.moved = false;      // another theme has the map elsewhere: its place is asked for anew
        this.upAt = null;        // when the map began to come out
    }
    /** The picture sent see-through is there from `at` on; the rest of the whole one likewise. */
    there(at) { this.thereAt = at; }
    whole(at) { this.wholeAt = at; }
    /** cluster-render's answer. */
    heard(ok, now) { this.heardAt = now; this.ok = ok; }
    /** The map is gone at once: its connection, the panel, the theme off the display. */
    lost() { this.ok = false; }
    step(s, now) {
        const out = { host: false, away: false, unhost: false, ask: false };
        if (s.want && s.later) { this.since = now; this.ok = false; }        // (black, and asked for in a moment: its first pictures would hold up what moves now)
        else if (s.want) {
            if (!this.hosting || this.leftAt !== null || this.moved) { this.moved = false; this.hosting = out.host = true; this.leftAt = null; this.ok = false; this.askAt = null; this.heardAt = now; }
            if (!s.shown || now - this.heardAt > T.staleMs || now < this.heardAt) this.ok = false;
            const every = this.ok || (this.since !== null && now - this.since > T.waitMs) ? T.askMs : T.soonMs;
            if (s.shown && (this.askAt === null || now - this.askAt >= every || now < this.askAt)) { out.ask = true; this.askAt = now; }
            // (the theme not on the display yet: the wait has not begun; a map that stops gets the same time to come back)
            if (this.since === null || !s.shown || this.ok || now < this.since) this.since = now;
        } else {
            this.since = null;
            if (this.hosting) {
                if (this.leftAt === null || now < this.leftAt) { out.away = this.leftAt === null; this.leftAt = now; }
                if (now - this.leftAt >= T.leaveMs && !s.hold) { this.hosting = false; out.unhost = true; }
            }
        }
        const dark = s.want && (this.ok || now - this.since < T.waitMs);
        if (!dark) this.darkAt = null; else if (this.darkAt === null || (!s.shown && !this.open) || now < this.darkAt) this.darkAt = now;
        const open = dark && now - this.darkAt >= T.coverMs;
        if (open !== this.open) { this.open = open; this.at = now; this.wholeAt = null; this.thereAt = null; }
        const up = open && this.ok && this.thereAt !== null && now >= this.thereAt;
        this.upAt = up ? (this.upAt === null || now < this.upAt ? now : this.upAt) : null;
        out.open = open; out.shut = !dark;
        // cover: 1 black, 0 the map with its soft edges, or (shut) the blue block with black around it; null: no cover at all
        if (dark) out.cover = up ? Math.max(0, 1 - (now - this.upAt) / T.fadeMs) : 1;
        else {
            const t = this.at === null || now < this.at ? Infinity : now - this.at;
            out.cover = this.at === null || (this.wholeAt !== null && now >= this.wholeAt) ? null : t < T.closeMs ? 1 : Math.max(0, 1 - (t - T.closeMs) / T.blueMs);
        }
        return out;
    }
}

function wingHost(targets) {
    const m=/(?:^|,)\s*map:(\d+)x(\d+)/.exec(String(targets||''));
    if (!m) return HOST;
    const sw=Number(m[1]),sh=Number(m[2]);
    const w=Math.min(960,Math.floor(sw/64)*64),h=Math.min(480,sh);
    if(w<832||h<420)return fitHost(Object.assign({},HOST,{src_x:-1}),targets);
    return Object.assign({},HOST,{src_x:Math.min(sw-w,Math.round(sw/2-w*420/960)),src_y:Math.floor((sh-h)/2),src_w:w,src_h:h,w:Math.round(w*1.125),h:Math.round(h*1.125)});
}
module.exports = { wingHost, WING, BLUE, HOST, TIMES: T, live, why, MapPage, fitHost };
