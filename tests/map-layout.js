'use strict';
const assert = require('assert');
const { fitHost } = require('../apps/elton_id8sport/mt_map');
const { HOSTS } = require('../apps/elton_id8sport/mt_plus');
for (const width of [960, 1000, 1024, 1088]) {
    for (const key of ['mplus', 'm85']) {
        const h = fitHost(HOSTS[key], 'map:' + width + 'x480,panel:1920x720');
        assert(h.src_x >= 0 && h.src_x + h.src_w <= width);
        assert.strictEqual(h.w, h.src_w);
        assert.strictEqual(h.h, h.src_h);
        assert.strictEqual(h.x + h.w / 2, 960);
        assert.strictEqual(h.src_w % 64, 0);
        assert(h.card_x - h.card_w / 2 >= h.x && h.card_x + h.card_w / 2 <= h.x + h.w);
        assert.strictEqual(h.card_x, 960);
    }
}
assert.strictEqual(fitHost(HOSTS.mplus, '').w, 960);
assert.strictEqual(fitHost(HOSTS.mplus, 'map:1088x480,panel:1920x720'), HOSTS.mplus);
console.log('adaptive ID8+/ID8.5 host and centered ID8.5 card OK');
const { PictureOut } = require('../apps/elton_id8sport/mt_picture');
const { MapPage } = require('../apps/elton_id8sport/mt_map');
const { ClusterRender } = require('../apps/elton_id8sport/cluster_render_client');
function wire(theme, targets) {
    const messages = [];
    const output = Object.assign(Object.create(PictureOut.prototype), {
        shown: true, theme, map: new MapPage(), asked: [], link: 'ready', now: () => 100,
        cr: { targets, host(into, h) { messages.push(ClusterRender.prototype._hostMsg({ op: 'host', into }, h)); }, status() {} },
        driving() { return false; }
    });
    output._map({ show: { map: true } });
    return messages;
}
const ID8Plus = wire('mplus', 'map:1024x480,panel:1920x720')[0];
assert.strictEqual(ID8Plus.w, 1024);
assert.strictEqual(ID8Plus.src_w, 1024);
assert.strictEqual(ID8Plus.x, 448);
assert.strictEqual(ID8Plus.src_x, 0);
const ID85 = wire('m85', 'map:1024x480,panel:1920x720')[0];
assert.strictEqual(ID85.x, 480);
assert.strictEqual(ID85.w, 960);
assert.strictEqual(ID85.src_x, 32);
assert.strictEqual(ID85.card_x, 960);
assert.strictEqual(wire('mplus', 'map:63x480,panel:1920x720').length, 0);
console.log('actual PictureOut host protocol paths OK');
const tall = wire('mplus', 'map:874x749,panel:1920x720')[0];
assert.strictEqual(tall.src_w, 832);
assert.strictEqual(tall.src_x, 21);
assert.strictEqual(tall.src_y, 134);
assert.strictEqual(tall.w, tall.src_w);
assert.strictEqual(tall.h, tall.src_h);
