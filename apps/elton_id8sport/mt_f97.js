'use strict';
// Physical FL/FR/RL/RR independent; original factory 3D route bridge before native opening sprites.
const N=620,ENTRY=2100,VIEW=970;
const clamp=x=>Math.max(0,Math.min(1,x));
const maskOf=n=>Math.max(0,Math.min(15,Number(n)|0));
const duration=(a,b)=>(a===1)===(b===1)?0:VIEW;
class Pose {
    constructor(){this.reset();}
    reset(){this.startAt=null;this.nowMask=0;this.viewFrom=this.viewTo=0;this.viewAt=null;this.viewMs=0;this.legs=[0,1,2,3].map(()=>({from:0,to:0,at:0,ms:0}));}
    value(i,now){const l=this.legs[i];if(now<l.at)return l.from;if(!l.ms||now-l.at>=l.ms-1e-6)return l.to;const t=clamp((now-l.at)/l.ms);return l.from+(l.to-l.from)*t;}
    progress(now){return this.viewAt===null||!this.viewMs?1:now<this.viewAt?-1:clamp((now-this.viewAt)/this.viewMs);}
    side(mask){const left=!!(mask&5),right=!!(mask&10);return left&&right?(this.viewTo===1?1:2):left?1:right?2:0;}
    view(next,now){
        if(next===this.viewTo)return;
        const s=this.progress(now);
        if(next===this.viewFrom&&s>=0&&s<1){const old=this.viewTo;this.viewTo=next;this.viewFrom=old;this.viewAt=now-(1-s)*this.viewMs;return;}
        this.viewFrom=s<.5?this.viewFrom:this.viewTo;this.viewTo=next;this.viewAt=now;this.viewMs=duration(this.viewFrom,next);
        if(this.viewMs&&this.legs.some((l,i)=>this.value(i,now)>.01 && (this.nowMask&(1<<i)))){this.viewFrom=next;this.viewMs=0;}
        else if(this.viewMs){this.viewAt+=Math.max(0,...this.legs.map((l,i)=>(this.nowMask&(1<<i))?0:this.value(i,now)*N/15));}
    }
    want(mask,now,ready,fresh){
        mask=maskOf(mask);
        if(this.startAt===null){
            this.startAt=mask?now-ENTRY:now;this.nowMask=0;
            if(!fresh){this.nowMask=mask;this.legs.forEach((l,i)=>{l.from=l.to=(mask&(1<<i))?15:0;l.ms=0;});if(mask){this.viewFrom=this.viewTo=this.side(mask);this.viewAt=null;}return;}
        }
        const old=this.nowMask;this.nowMask=mask;
        if(mask){this.startAt=Math.min(this.startAt,now-ENTRY);this.view(this.side(mask),now);}
        const end=this.viewAt===null?now:Math.max(now,this.viewAt+this.viewMs);
        for(let i=0;i<4;i++){
            const to=mask&(1<<i)?15:0;
            if((old&(1<<i))===(mask&(1<<i)))continue;
            const from=this.value(i,now);const at=to>from?end:now;
            this.legs[i]={from,to,at,ms:ready[i]?Math.abs(to-from)/15*N:0};
        }
    }
    uniforms(now){if(!this.nowMask&&this.doors(now).every(x=>x<.01))this.view(0,now);return [clamp((now-this.startAt)/ENTRY),this.viewFrom,this.viewTo,this.progress(now)];}
    doors(now){return this.legs.map((l,i)=>this.value(i,now));}
    moving(now){return this.startAt!==null&&(now-this.startAt<ENTRY||this.legs.some(l=>l.ms&&now-l.at<l.ms)||this.progress(now)<1||(this.nowMask===0&&this.viewTo!==0));}
}
module.exports={Pose,maskOf,N,ENTRY,VIEW,duration};
