'use strict';
// Original separated grey M plus complete instrument textures.
// No model-specific text may be composed onto this mark. Full-model emblems use decoded original BMW DKOMBI4 texture assets; unknown legacy choices fall back to grey.
const Models=require('./mt_badge_models');
let pixels=null;
const data=()=>pixels||(pixels=Models.pixels());
const Z={x:88,y:595.16,w:175.68,h:53.68};
// Original MTheme grey mark: independent stripes and thin, open M.
const line=[[141,636],[157,609],[163,609],[163,634],[177,609],[181,609],[181,636]];
const shapes=[99,112,125].map(x=>({pts:[[x,637],[x+10,637],[x+27.31,607],[x+17.31,607]]}));
line.slice(1).forEach(([x,y],i)=>{
 const [a,b]=line[i], n=Math.hypot(x-a,y-b), dx=(y-b)*2/n,dy=(a-x)*2/n;
 shapes.push({pts:[[a+dx,b+dy],[x+dx,y+dy],[x-dx,y-dy],[a-dx,b-dy]]});
});
const widths=[80,115,115,113,116,116,116,144,144,144,144,144,144,144,144,144,144,144];
function factor(size){return [75,100,125,150,175,200].indexOf(Number(size))<0?1:Number(size)/100;}
function code(s,size){const m=Models.models.indexOf(s);return [s==='M'?1:0,m+1,widths[Math.max(0,m)],factor(size)];}
function draw(q,style){
    q([[87,594],[265,594],[265,650],[87,650]],'#000000');
    if(Models.models.indexOf(style)<0) shapes.forEach(s=>q(s.pts,'#343638'));
}
function paint(px,W,H,r,style,shown,top,size) {
    const scale=top?factor(size):Math.min(1.5,factor(size));
    const inside=(a,x,y)=>a.reduce((hit,b,i)=>{const c=a[(i+1)%a.length];return ((b[1]>y)!=(c[1]>y) && x<b[0]+(c[0]-b[0])*(y-b[1])/(c[1]-b[1]))?!hit:hit;},false);
    const kx=W/r.w,ky=H/r.h,xmin=Math.max(0,Math.floor(((top?54:72)-r.x)*kx)),xmax=Math.min(W,Math.ceil(((top?226:88+Z.w*Math.max(1,scale)+1)-r.x)*kx)),ymin=Math.max(0,Math.floor(((top?588:593-32*Math.max(0,scale-1))-r.y)*ky)),ymax=Math.min(H,Math.ceil(((top?656:651+18*Math.max(0,scale-1))-r.y)*ky));
    const model=Models.models.indexOf(style);
    const colors=shapes.map(()=>[52,54,56]);
    for(let y=ymin;y<ymax;y++)for(let x=xmin;x<xmax;x++){
        const c=[0,0,0];
        if(shown && model>=0){
            const X=88+(r.x+(x+.5)/kx-88)/scale,Y=622+(r.y+(y+.5)/ky-622+Math.max(0,scale-1)*8)/scale;
            if(X>=Z.x&&X<Z.x+Z.w&&Y>=Z.y&&Y<Z.y+Z.h){const ix=Math.min(Models.w-1,Math.floor((X-Z.x)*Models.w/Z.w)),iy=Math.min(Models.tile-1,Math.floor((Y-Z.y)*Models.tile/Z.h)),i=( (model*Models.tile+iy)*Models.w+ix)*4,buf=data(),a=buf[i+3]/255;for(let j=0;j<3;j++)c[j]=buf[i+j]*a*16;}
        } else if(shown)for(let yy=0;yy<4;yy++)for(let xx=0;xx<4;xx++){
            const X=140+(r.x+(x+(xx+.5)/4)/kx-140)/scale,Y=622+(r.y+(y+(yy+.5)/4)/ky-622)/scale;
            for(let i=0;i<shapes.length;i++)if(inside(shapes[i].pts,X,Y)){for(let j=0;j<3;j++)c[j]+=colors[i][j];break;}
        }
        const o=(y*W+x)*4;for(let j=0;j<3;j++)px[o+j]=Math.round(c[j]/16);px[o+3]=255;
    }
    return px;
}
function paintTop(px,W,H,r,style,mid,selected,size) {
    if(selected && Models.models.indexOf(style)<0) return paint(px,W,H,Object.assign({},r,{x:r.x-820,y:r.y-mid+622}),style,true,true,size);
    const m=selected?Math.max(0,Models.models.indexOf(style)):0, w=widths[m], scale=selected ? 0.9*factor(size) : 0.55, kx=W/r.w,ky=H/r.h,b=data();
    const x0=Math.max(0,Math.floor((830-r.x)*kx)),x1=Math.min(W,Math.ceil((1090-r.x)*kx)),y0=Math.max(0,Math.floor((mid-40-r.y)*ky)),y1=Math.min(H,Math.ceil((mid+40-r.y)*ky));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const tX=(r.x+(x+.5)/kx-960)/scale+w/2,tY=(r.y+(y+.5)/ky-mid)/scale+Models.tile/2,o=(y*W+x)*4;
        for(let j=0;j<3;j++)px[o+j]=0;
        if(tX>=0&&tX<w&&tY>=0&&tY<Models.tile){const i=((m*Models.tile+Math.floor(tY))*Models.w+Math.floor(tX))*4;for(let j=0;j<3;j++)px[o+j]=Math.round(b[i+j]*b[i+3]/255);}
        px[o+3]=255;
    }
    return px;
}
const num=n=>Number(n).toFixed(5);
const shader = `
uniform vec4 u_model;
uniform sampler2D u_badges;
vec3 atlasMark(vec2 t,float idx){
    vec3 c=vec3(0.0);
        if(t.x<0.0||t.x>=${num(Models.w)}||t.y<0.0||t.y>=${num(Models.tile)}) return c;
        vec4 pix=texture2D(u_badges,vec2(clamp(t.x,0.5,${num(Models.w-.5)})/${num(Models.w)},((idx-1.0)*${num(Models.tile)}+clamp(t.y,0.5,${num(Models.tile-.5)}))/${num(Models.h)}));
        return pix.rgb*pix.a;
}
vec3 topBadge(vec2 p,bool selected){
    float idx=selected?max(1.0,u_model.y):1.0;
    float width=selected?u_model.z:80.0;
    return atlasMark(p/(selected?0.9*u_model.w:0.55)+vec2(width/2.0,22.0),idx);
}
vec3 modelMark(vec2 p){
    return atlasMark((p-vec2(88.0,622.0-8.0*clamp(u_model.w-1.0,0.0,0.5)))/(1.22*min(1.5,u_model.w))+vec2(0.0,22.0),u_model.y);
}
`;
module.exports={code,draw,paint,paintTop,shader,shapes,models:Models};
