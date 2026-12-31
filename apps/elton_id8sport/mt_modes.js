'use strict';
/**
 * mt_modes.js - which display each driving mode gets. Pure, Node 8.
 *
 * Slots (mt_decode.driveMode): ecopro, comfort, comfortplus, sport, sportind, sportplus, adaptive. Each has a setting whose
 * value is 'mtrack' (the theme named ID7), 'mroad' (ID8), 'mplus' (ID8+), 'm85' (ID8.5) or 'factory' (BMW's own cluster); Comfort+ has 'comfort' too, the
 * same as Comfort. Defaults (app.json): Eco Pro and Comfort ID8, Comfort+ as Comfort, Sport, Sport Individual and Sport+
 * ID7, Adaptive factory. With no
 * drive mode from the car, modeFallback. The setting `pick` (Home) comes first: one display whatever the mode, or 'modes'.
 */

const SLOTS = ['ecopro', 'comfort', 'comfortplus', 'sport', 'sportind', 'sportplus', 'adaptive'];
const KEY = {
    ecopro: 'modeEcoPro', comfort: 'modeComfort', comfortplus: 'modeComfortPlus', sport: 'modeSport', sportind: 'modeSportInd',
    sportplus: 'modeSportPlus', adaptive: 'modeAdaptive',
};
const DEFAULT = { ecopro: 'mroad', comfort: 'mroad', comfortplus: 'comfort', sport: 'mtrack', sportind: 'mtrack', sportplus: 'mtrack', adaptive: 'factory' };
const LABEL = { ecopro: 'ECO PRO', comfort: 'COMFORT', comfortplus: 'COMFORT+', sport: 'SPORT', sportind: 'SPORT INDIVIDUAL', sportplus: 'SPORT+', adaptive: 'ADAPTIVE' };

/** What each display is called on the centre screen. */
const THEMES = { mtrack: 'ID7', mroad: 'ID8', mplus: 'ID8+', m85: 'ID8.5', factory: 'BMW cluster' };

const theme = (v, d) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(THEMES, v) ? v : d);

/**
 * The display for slot under the settings (get(key)): { theme: 'mtrack' | 'mroad' | 'factory', why }.
 * followMode off: fixedTheme for every mode.
 */
function themeFor(slot, get) {
    const pick = get('pick');                  // chosen on Home: it stands in every mode
    if (theme(pick, '')) return { theme: pick, why: 'pick' };
    if (get('followMode') === false) return { theme: theme(get('fixedTheme'), 'mtrack'), why: 'fixed' };
    if (!slot || !KEY[slot]) return { theme: theme(get('modeFallback'), 'factory'), why: 'fallback' };
    const v = get(KEY[slot]);
    if (slot === 'comfortplus' && !theme(v, '')) return themeFor('comfort', get);
    return { theme: theme(v, DEFAULT[slot]), why: 'mode' };
}

/** The themes any of the driving modes shows under the settings, the likelier first (mt_picture.js makes them ready beforehand). */
function wanted(get) {
    return ['sport', 'comfort', 'sportplus', 'ecopro', 'sportind', 'comfortplus', 'adaptive'].map((s) => themeFor(s, get).theme).filter((t, i, l) => t !== 'factory' && l.indexOf(t) === i);
}

module.exports = { wanted,  SLOTS, KEY, DEFAULT, LABEL, THEMES, themeFor };
