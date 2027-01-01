'use strict';
process.chdir(require('path').join(__dirname,'../apps/elton_id8sport'));
const assert=require('assert'), V=require('../apps/elton_id8sport/mt_view'),O=require('../apps/elton_id8sport/mt_own'),F=require('../apps/elton_id8sport/mt_fonts'),M=require('../apps/elton_id8sport/mt_map'),B=require('../apps/elton_id8sport/mt_badge');
let n=0;
for(let theme of O.IDS)for(let page of O.PAGES[theme])for(let lang of ['zh','en'])for(let profile of ['grid','native','stock']){
let a=V.build({theme,mode:'comfort',get:k=>({clusterLang:lang,badgeStyle:'X6M',tempEdge:profile,vehicleModel:'f97lci'})[k],t:{speed:30,stage:'D'},sc:{max:8000,warn:6300,redline:7000},bc:{page}});
assert(a.show.nativeRight===(profile!=='grid'));assert(a.show.vehicleModel==='g22');
n++;for(let [k,t] of Object.entries(a.texts))if(t&&t.text&&V.TEXT[k])assert(F.covers(F[V.TEXT[k].face],String(t.text)),k+t.text)}
for(let w of [832,960,1024,1088,1632]){let h=M.wingHost('map:'+w+'x480');assert(h.src_x>=0&&h.src_x+h.src_w<=w&&h.h/h.src_h===h.w/h.src_w);assert(h.card_x-h.card_w/2>=h.x&&h.card_x+h.card_w/2<=Math.min(h.x+h.w,M.WING.edge-M.WING.slope*(h.card_top+120)));assert(h.card_top>=h.y&&h.card_top+120<=h.y+h.h)}
console.log(n,'views OK');let c=require('../kit/runtime/fonts/cjk.json').sizes[0];const fs=require('fs');for(let f of fs.readdirSync('.').filter(f=>f==='app.json'||f.endsWith('.js'))){let u=[...new Set([...fs.readFileSync(f,'utf8')].filter(x=>/[\u4e00-\u9fff]/.test(x)&&!c.glyphs[x.charCodeAt(0)]))];assert(!u.length,f+u.join(''))} console.log('CJK OK')
