'use strict';
const assert=require('assert'),B=require('../apps/elton_id8sport/mt_badge');
for(const style of ['grey',...B.models.models]){
 let last=0;
 for(const n of [75,100,125,150,175,200]){
 const px=Buffer.alloc(300*116*4);
 B.paintTop(px,300,116,{x:810,y:0,w:300,h:116},style,58,true,String(n));
 let lo=300,hi=0;
 for(let i=0;i<px.length;i+=4)if(px[i]+px[i+1]+px[i+2]>20){lo=Math.min(lo,i/4%300);hi=Math.max(hi,i/4%300);}
 assert(hi-lo>last&&lo>15&&hi<285,style+n);last=hi-lo;
 if(style==='M4_CSL')console.log(n,hi-lo+1);
 assert.equal(B.code(style,n)[3],n/100);
 }}
let now=0;
class Client extends require('events'){connect(){}}
const o=new (require('../apps/elton_id8sport/mt_cluster').ClusterOut)({Client,now:()=>now,log:{warn(){},info(){}}});
o._build=()=>{};o._gone=r=>r===21;o.start();
o.cr.emit('refused','drop',21,'no such layer');assert.equal(o.errors.length,0);
o.cr.emit('refused','set',22,'no such layer');assert(o._state().recentError);now=6100;assert(!o._state().recentError);assert.equal(o._state().errors.length,1);
o.names[23]='picture';o.cr.emit('refused','uniform',23,'no such layer');now+=7000;assert(o._state().layerError);
console.log('OK');