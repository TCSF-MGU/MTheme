'use strict';
/**
 * mt_own.js - which settings each theme has for itself. Pure, Node 8.
 *
 * Until 0.15.1 one choice counted for both themes. Now each theme has its own BC pages, bottom row, sign and so on, under a key of its own: ID8 keeps the old
 * keys (`bar8`, `bcPage_map`), the others have them with an ending (`bar8_p`). A theme without its own value of a key gets the old one.
 *
 *   key(theme, k)        the key under which the theme keeps setting k
 *   of(get, theme)       a getter that gives each setting as the theme has it
 *   move(settings)       once, at the first start with these: ID7 takes over what was chosen for both
 *   PAGES, KEYS          the BC pages of each theme in the button's order; the settings on its own page of the centre screen
 */
const END = { mtrack: '_7', mroad: '', mplus: '_p', m85: '_5' };
const IDS = Object.keys(END);
const PAGES = {
    mtrack: ['indiv', 'music', 'trip', 'range', 'dist', 'temps', 'setup'],
    mroad: ['map', 'music', 'car', 'sport', 'indiv', 'trip', 'range', 'dist', 'temps', 'setup'],
    mplus: ['map', 'music', 'temps', 'car', 'sport', 'indiv', 'trip', 'range', 'dist', 'setup'],
    m85: ['map', 'music'],
};
/** The settings of each theme, in the order of its page. Those of ID7 that no other theme has keep their one key. */
const KEYS = {
    mtrack: ['strip', 'carSign', 'limSymbol', 'accLook', 'leftBlock', 'modeTag', 'speed2', 'revFill', 'scaleLabels', 'palette', 'leftTop', 'leftBottom', 'rightTop', 'rightBottom'],
    mroad: ['bar8', 'barTag', 'streetEnd', 'mMark', 'carSign', 'signFade', 'limSymbol', 'accLook', 'doorPage'],
    mplus: ['bar8', 'barTag', 'streetEnd', 'mMark', 'speed2', 'carSign', 'signFade', 'limSymbol', 'accLook', 'doorPage'],
    m85: ['bar8', 'streetEnd', 'carSign', 'signFade', 'limSymbol', 'accLook'],
};
/** What ID7 had together with ID8. */
const SHARED = ['carSign', 'limSymbol', 'accLook'].concat(PAGES.mtrack.map((p) => 'bcPage_' + p));
const OWN = {};
IDS.forEach((t) => { OWN[t] = {}; KEYS[t].concat(PAGES[t].map((p) => 'bcPage_' + p)).forEach((k) => { if (t !== 'mtrack' || SHARED.indexOf(k) >= 0) OWN[t][k] = true; }); });

const key = (theme, k) => (OWN[theme] && OWN[theme][k] ? k + END[theme] : k);
const of = (get, theme) => (k) => {
    const v = get(key(theme, k));
    if (v !== undefined) return v;
    return get(k);
};
const MARK = '_ownV';
function move(settings) {
    if (settings.get(MARK) === 1) return false;
    SHARED.forEach((k) => { const v = settings.get(k); if (v !== undefined && v !== settings.get(k + END.mtrack)) settings.set(k + END.mtrack, v); });
    settings.set(MARK, 1);
    return true;
}
/** Whether a theme has a page. */
const hasPage = (theme, p) => !!PAGES[theme] && PAGES[theme].indexOf(p) >= 0;

module.exports = { IDS, END, PAGES, KEYS, SHARED, key, of, move, hasPage };
