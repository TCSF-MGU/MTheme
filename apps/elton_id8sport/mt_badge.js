'use strict';
// Each stroke has the same geometry in the preview and on the cluster.
const segments = [[2,1,15,1],[15,1,15,11],[15,11,15,21],[2,21,15,21],[2,11,2,21],[2,1,2,11],[2,11,15,11]];
const masks=[0,6,91,79,102,109,125,7,127];
function code(s) {
    const x = /^X/.test(s), d = Number((s.match(/[1-8]/)||[0])[0]);
    return [s==='grey'?0:1,x?1:0,masks[d],d?1:0];
}
function draw(q,style) {
    if (!style || style==='grey') return;
    const v=code(style), x=v[1], d=v[3], base=x?(d?165:160):(d?134:151);
    q([[92,600],[210,600],[210,644],[92,644]],'#000000');
    const stroke=(a,b,c,e,r,col)=>{
        const n=Math.hypot(c-a,e-b), h=(c-a)*r/n,k=(e-b)*r/n;
        q([[a-k-h,b+h-k],[a+k-h,b-h-k],[c+k+h,e-h+k],[c-k+h,e+h+k]],col||'#dae1ef');
    };
    ['#28aaff','#2247a4','#ef1833'].forEach((col,i)=>{
        const p=base-19+i*9;
        q([p,p+8,p-10,p-18].map((v,j)=>[base+(v-base)/(x?1.23:1),j<2?610:634]),col);
    });
    stroke(base+12,613,base-1,631,4);stroke(base+13,614,base+13,630,4);
    stroke(base+32,613,base+19,631,4);stroke(base+33,614,base+33,630,4);
    if(x){const off=d?0:12;stroke(99+off,612,112+off,632,2);stroke(116+off,612,95+off,632,2);}
    segments.forEach((s,i)=>{if(v[2]&(1<<i))stroke(...[0,2].reduce((o,j)=>o.concat((x?118:180)+s[j]-.2*(s[j+1]-11),611+s[j+1]),[]),1.7);});
}
const shader = `
uniform vec4 u_model;
vec3 modelMark(vec2 p) {
    float mid = mix(151.0,134.0,u_model.w) + u_model.y * mix(9.0,31.0,u_model.w);
    vec3 m = markTop(p - vec2(mid,622.0));
    float ink = 0.0;
    if (u_model.y > 0.5) {
        m = markTop(vec2((p.x-mid)*1.23,p.y-622.0));
        vec2 xp = p - vec2(12.0*(1.0-u_model.w),0.0);
        ink = clamp(2.7-min(seg(xp,vec2(99.,612.),vec2(112.,632.)),seg(xp,vec2(116.,612.),vec2(95.,632.))),0.,1.);
    }
    vec2 b = p - vec2(180.-62.*u_model.y,611.);
    b.x += .2*(b.y-11.);
    ${segments.map((s,i)=>'if (mod(floor(u_model.z / '+(1<<i)+'.0), 2.0) > 0.5) ink = max(ink,clamp(2.35-seg(b,vec2('+s.slice(0,2).map(n=>n+'.').join(',')+'),vec2('+s.slice(2).map(n=>n+'.').join(',')+')),0.,1.));').join('\n')}
    return max(m, vec3(.90,.93,.98)*ink);
}
`;
module.exports={code,draw,shader};
