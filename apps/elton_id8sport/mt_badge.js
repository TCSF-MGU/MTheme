'use strict';
// Exact four straight-sided paths from BMW M's official brand SVG (M symbol only).
// https://www.bmw-m.com/etc.clientlibs/settings/wcm/designs/bmwcom/base/resources/ci2020/img/logo-bmw-m.svg
// No model-specific text may be composed onto this mark. Full-model emblems use decoded original BMW DKOMBI4 texture assets; unknown legacy choices fall back to grey.
const Models=require('./mt_badge_models');
let pixels=null;
const data=()=>pixels||(pixels=Models.pixels());
const Z={x:92,y:600,w:144,h:44};
const paths = [
    {color:'#0066B1', pts:[[91.239,13.391],[76.004,39.246],[65.121,39.246],[80.356,13.391]]},
    {color:'#003D78', pts:[[102.122,13.391],[86.885,39.246],[76.004,39.246],[91.239,13.391]]},
    {color:'#E22718', pts:[[113.003,13.391],[97.768,39.246],[86.885,39.246],[102.121,13.391]]},
    {color:'#FFFFFF', pts:[[123.004,13.391],[123.004,24.078],[129.297,13.391],[139.120,13.391],[139.120,39.246],[129.930,39.246],[129.931,28.559],[123.630,39.246],[114.950,39.246],[114.950,28.560],[108.649,39.247],[97.768,39.247],[113.002,13.391]]}
];
const x0=65.121,y0=13.391,scale=108/73.999;
const place = p=>[97+(p[0]-x0)*scale,603+(p[1]-y0)*scale];
const shapes=paths.map(s=>({color:s.color, pts:s.pts.map(place)}));
const widths=[80,115,115,113,116,116,116,144,144,144,144,144,144,144,144,144,144,144];
function code(s){const m=Models.models.indexOf(s);return [s==='M'?1:0,m+1,widths[Math.max(0,m)],0];}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function triangles(ps){
    const v=ps.slice(), out=[], sg=Math.sign(v.reduce((a,p,i)=>a+p[0]*v[(i+1)%v.length][1]-p[1]*v[(i+1)%v.length][0],0));
    while(v.length>3){
        let found=false;
        for(let i=0;i<v.length;i++){
            const a=v[(i+v.length-1)%v.length], b=v[i], c=v[(i+1)%v.length];
            if(sg*cross(a,b,c)<1e-6)continue;
            if(v.some(t=>t!==a&&t!==b&&t!==c&&[cross(a,b,t),cross(b,c,t),cross(c,a,t)].every(k=>sg*k>=-1e-6)))continue;
            out.push([a,b,c]);v.splice(i,1);found=true;break;
        }
        if(!found)throw Error('OEM badge polygon is not simple');
    }
    out.push(v);return out;
}
function draw(q,style){
    q([[91,598],[237,598],[237,645],[91,645]],'#000000');
    if(Models.models.indexOf(style)>=0)return; // software fallback with no image support: never draw a different model
    shapes.forEach(s=>triangles(s.pts).forEach(t=>q(t.concat([t[2]]), style==='M'?s.color:'#35363A')));
}
// The software miniature uses the same outline as the shader, supersampled as a single shape.
function paint(px,W,H,r,style,shown) {
    const inside=(a,x,y)=>a.reduce((hit,b,i)=>{const c=a[(i+1)%a.length];return ((b[1]>y)!=(c[1]>y) && x<b[0]+(c[0]-b[0])*(y-b[1])/(c[1]-b[1]))?!hit:hit;},false);
    const kx=W/r.w,ky=H/r.h,xmin=Math.max(0,Math.floor((91-r.x)*kx)),xmax=Math.min(W,Math.ceil((237-r.x)*kx)),ymin=Math.max(0,Math.floor((598-r.y)*ky)),ymax=Math.min(H,Math.ceil((645-r.y)*ky));
    const model=Models.models.indexOf(style);
    const colors=shapes.map(s=>style==='M'?[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16)):[53,54,58]);
    for(let y=ymin;y<ymax;y++)for(let x=xmin;x<xmax;x++){
        const c=[0,0,0];
        if(shown && model>=0){
            const X=r.x+(x+.5)/kx,Y=r.y+(y+.5)/ky;
            if(X>=Z.x&&X<Z.x+Z.w&&Y>=Z.y&&Y<Z.y+Z.h){const ix=Math.min(Models.w-1,Math.floor((X-Z.x)*Models.w/Z.w)),iy=Math.min(Models.tile-1,Math.floor((Y-Z.y)*Models.tile/Z.h)),i=( (model*Models.tile+iy)*Models.w+ix)*4,buf=data(),a=buf[i+3]/255;for(let j=0;j<3;j++)c[j]=buf[i+j]*a*16;}
        } else if(shown)for(let yy=0;yy<4;yy++)for(let xx=0;xx<4;xx++){
            const X=r.x+(x+(xx+.5)/4)/kx,Y=r.y+(y+(yy+.5)/4)/ky;
            for(let i=0;i<shapes.length;i++)if(inside(shapes[i].pts,X,Y)){for(let j=0;j<3;j++)c[j]+=colors[i][j];break;}
        }
        const o=(y*W+x)*4;for(let j=0;j<3;j++)px[o+j]=Math.round(c[j]/16);px[o+3]=255;
    }
    return px;
}
function paintTop(px,W,H,r,style,mid,selected) {
    const m=selected?Math.max(0,Models.models.indexOf(style)):0, w=widths[m], scale=.55, kx=W/r.w,ky=H/r.h,b=data();
    const x0=Math.max(0,Math.floor((892-r.x)*kx)),x1=Math.min(W,Math.ceil((1028-r.x)*kx)),y0=Math.max(0,Math.floor((mid-31-r.y)*ky)),y1=Math.min(H,Math.ceil((mid+31-r.y)*ky));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const tX=(r.x+(x+.5)/kx-960)/scale+w/2,tY=(r.y+(y+.5)/ky-mid)/scale+Models.tile/2,o=(y*W+x)*4;
        for(let j=0;j<3;j++)px[o+j]=0;
        if(tX>=0&&tX<w&&tY>=0&&tY<Models.tile){const i=((m*Models.tile+Math.floor(tY))*Models.w+Math.floor(tX))*4;for(let j=0;j<3;j++)px[o+j]=Math.round(b[i+j]*b[i+3]/255);}
        px[o+3]=255;
    }
    return px;
}
const num=n=>Number(n).toFixed(5);
const vec=p=>'vec2('+p.map(num).join(',')+')';
const rgb=c=>'vec3('+[1,3,5].map(i=>num(parseInt(c.slice(i,i+2),16)/255)).join(',')+')';
// Exact polygon parity and distance, no internal triangulation seams on GPU.
function polygon(s,i){
    const segs=s.pts.map((p,j)=>'    badgeEdge(p,'+vec(p)+','+vec(s.pts[(j+1)%s.pts.length])+',d,inside);').join('\n');
    return 'float badgePath'+i+'(vec2 p){ float d=1000.0, inside=0.0;\n'+segs+'\n    return clamp(0.5+(inside>0.5?d:-d),0.0,1.0);\n}';
}
const shader = `
uniform vec4 u_model;
uniform sampler2D u_badges;
void badgeEdge(vec2 p, vec2 a, vec2 b, inout float d, inout float inside){
    d=min(d,seg(p,a,b));
    if ((a.y>p.y)!=(b.y>p.y)) {
        if (p.x<a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y)) inside=1.0-inside;
    }
}
${shapes.map(polygon).join('\n')}
vec3 atlasMark(vec2 t,float idx){
    vec3 c=vec3(0.0);
        if(t.x<0.0||t.x>=${num(Models.w)}||t.y<0.0||t.y>=${num(Models.tile)}) return c;
        vec4 pix=texture2D(u_badges,vec2(clamp(t.x,0.5,${num(Models.w-.5)})/${num(Models.w)},((idx-1.0)*${num(Models.tile)}+clamp(t.y,0.5,${num(Models.tile-.5)}))/${num(Models.h)}));
        return pix.rgb*pix.a;
}
vec3 topBadge(vec2 p,bool selected){
    float idx=selected?max(1.0,u_model.y):1.0;
    float width=selected?u_model.z:80.0;
    return atlasMark(p/0.55+vec2(width/2.0,22.0),idx);
}
vec3 modelMark(vec2 p){
    vec3 c=vec3(0.0);
    if(u_model.y>0.5) return atlasMark(p-vec2(92.0,600.0),u_model.y);
    ${shapes.map((s,i)=>'c=max(c,mix(vec3(.205,.211,.219),'+rgb(s.color)+',u_model.x)*badgePath'+i+'(p));').join('\n')}
    return c;
}
`;
module.exports={code,draw,paint,paintTop,shader,shapes,models:Models};
