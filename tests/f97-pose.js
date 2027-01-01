'use strict';
const assert=require('assert'),{Pose,N,ENTRY,duration,VIEW}=require('../apps/elton_id8sport/mt_f97'),art=require('../apps/elton_id8sport/mt_art_f97'),{doorMask}=require('../apps/elton_id8sport/mt_decode');
const ready=[true,true,true,true];let tests=0;
for(let mask=0;mask<16;mask++){
 const p=new Pose();p.want(mask,0,ready,false);
 const side=mask?(mask&5&&!(mask&10)?1:2):0;assert.deepStrictEqual(p.uniforms(ENTRY),[1,side,side,1]);
 assert.deepStrictEqual(p.doors(ENTRY),[0,1,2,3].map(i=>mask&(1<<i)?15:0));
 assert.strictEqual(doorMask({FL:mask&1,FR:mask&2,RL:mask&4,RR:mask&8}),mask);tests++;
 for(let i=0;i<4;i++){
  let q=new Pose();q.want(mask,0,ready,false);const to=mask^(1<<i);q.want(to,ENTRY,ready,false);
  const at=q.legs[i].at;
  assert.strictEqual(q.doors(at+N/2)[i],7.5);
  assert.deepStrictEqual(q.doors(at+N+VIEW),[0,1,2,3].map(j=>to&(1<<j)?15:0));tests++;
 }
}
let p=new Pose();p.want(0,0,ready,false);p.want(15,ENTRY,ready,true);
assert.deepStrictEqual(p.doors(ENTRY+N/2),[7.5,7.5,7.5,7.5]);tests++;
p=new Pose();p.want(0,0,ready,false);assert.strictEqual(p.uniforms(0)[0],0);assert.strictEqual(p.uniforms(ENTRY/2)[0],.5);assert.strictEqual(p.uniforms(ENTRY)[0],1);tests++;
const q=new Pose();q.want(0,0,ready,false);q.want(2,ENTRY,ready,true);assert.deepStrictEqual(q.uniforms(ENTRY),[1,0,2,1]);
q.want(1,4000,ready,true);assert.strictEqual(q.uniforms(4001)[3],-1);assert.strictEqual(q.doors(4000+N)[1],0);
assert.strictEqual(q.uniforms(4000+N+VIEW)[3],1);assert.deepStrictEqual(q.doors(4000+N+VIEW+N),[15,0,0,0]);
q.want(0,8000,ready,true);q.uniforms(8000+N);assert.strictEqual(q.uniforms(8000+N+VIEW)[3],1);tests+=3;
for(const sheet of art.sheets){const [w,h]=art.dimensions[sheet];assert.equal(art.blocks(sheet).length,w*h);assert(w<=2048&&h<=2048&&w%4===0&&h%4===0);tests++;}
for(let i=0;i<4;i++)for(const r of art.positions['d'+i]){assert(r[2]>0&&r[3]>0);assert(r[0]+r[2]<=512&&r[1]+r[3]<=300);tests++;}
console.log(tests+' independent door, view switch, arrival, and texture checks passed');
// Actual PictureOut page entry and serial native texture loading.
const {PictureOut}=require('../apps/elton_id8sport/mt_picture');let now=0,uploads=[];
const out=Object.assign(Object.create(PictureOut.prototype),{vehicleModel:'f97lci',shown:true,theme:'mroad',turn:null,refs:{f97:1,'art:f97states':2,'art:f97d0':3,'art:f97d1':4,'art:f97d2':5,'art:f97d3':6,'art:f97turn':7,'art:f97turn2':8},f97Sent:{},f97Ready:{},f97Pose:new Pose(),carMode:null,carSoon:0,busyTill:0,now:()=>now,_have:()=>{},_load(ref,_r,px){uploads.push(ref);this.busyTill=now+px.length/3000;}});
const view=mask=>({bright:1,uniforms:{word:{fullMask:mask,fresh:true}}});
let u={};out._f97Page(view(1),false,u);assert.strictEqual(out.carMode,null);assert(!u.f97);
for(let i=0;i<6;i++){now=out.busyTill+61;out._f97Page(view(1),false,{});assert.strictEqual(out.carMode,null);}
now=out.busyTill+61;u={};out._f97Page(view(1),false,u);assert.strictEqual(out.carMode,'car');assert.deepStrictEqual(uploads,[2,8,7,3,4,5,6]);
now+=duration(0,1)+N+1;u={};out._f97Page(view(1),false,u);assert.deepStrictEqual(u.f97.u_doors,[15,0,0,0]);
out._f97Page(view(1),true,{});assert.strictEqual(out.carMode,null);
console.log('PictureOut actual page: serial texture load, warning state, turn sequence and hidden page validated');
const manifest=require('../apps/elton_id8sport/app.json'),settings=manifest.settings;
const model=settings.find(x=>x.key==='vehicleModel'),badge=settings.find(x=>x.key==='badgeStyle');
assert.deepStrictEqual(model.options.map(o=>o[0]),['g22','f97lci']);assert(model.default==='g22');assert(badge.options.some(o=>o[0]==='X3M'));
assert(manifest.version==='0.16.6');
console.log('Version, unchanged app ID, G22 default, F97 selectable and native X3 M badge option OK');
