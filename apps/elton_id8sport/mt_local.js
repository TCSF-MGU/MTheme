'use strict';
// Translate display strings only. Never translate signal names, media, units or gear letters.
const english = {Totale:'Total','Valori da':'Trip data',Individuale:'Individual','Consumo medio':'Avg. consumption','Da azzeramento':'Since reset',Autonomia:'Range',Serbatoio:'Fuel tank','Da partenza':'Since start','Distanza e tempo':'Distance & time',Temperature:'Temperatures','Motore e esterna':'Engine & outside',Musica:'Music','Nessun lettore':'No player','Nessun brano':'Nothing playing',MED:'SPD'};
const zh = {
 Total:'总计','Trip data':'行程数据',Individual:'自定义','Avg. consumption':'平均油耗','Since reset':'自复位后','Fuel tank':'油箱','Since start':'自启动后','Distance & time':'里程与时间',Temperatures:'温度','Engine & outside':'发动机与车外',Music:'音乐','No player':'未连接播放器',
 OIL:'油温',COOL:'水温',OUT:'车外',RNG:'续航',FUEL:'油量',AVG:'油耗',SPD:'均速',DIST:'里程',TIME:'时长',
 TRIP:'行程数据',Consumption:'平均油耗','Avg. speed':'平均车速',Distance:'行驶里程','Driving time':'行驶时间',RANGE:'续航信息',Range:'续航里程',Fuel:'剩余油量','Outside temp.':'车外温度',DISTANCE:'里程统计',ENGINE:'发动机','Coolant temp.':'冷却液温度','Oil temp.':'机油温度','Turbo boost':'增压压力',
 OVERVIEW:'车辆概览',MUSIC:'音乐','No player answers':'播放器无响应','See BC widgets':'请检查车载信息设置','Nothing playing':'暂无播放','Start the music':'请播放音乐','SPORT DISPLAY':'运动仪表',MAP:'地图','No map':'暂无地图','Start CarPlay':'请启动 CarPlay',SETUP:'车辆设置',Mode:'驾驶模式',Gear:'挡位',
 'BOTH DOORS OPEN':'两侧车门未关',"DRIVER'S DOOR OPEN":'驾驶侧车门未关','PASSENGER DOOR OPEN':'乘客侧车门未关','BOOT, BONNET OPEN':'前后舱盖未关','BONNET OPEN':'发动机盖未关','BOOT OPEN':'行李厢未关','CHECK MESSAGES':'请查看车辆提示','ALL GOOD':'车辆正常','Door open':'车门未关','Check Control message':'车辆检查提示',
 'ECO PRO':'节能',COMFORT:'舒适','COMFORT+':'舒适+','COMFORT PLUS':'舒适增强',SPORT:'运动','SPORT+':'运动+','SPORT PLUS':'运动增强','SPORT INDIVIDUAL':'运动个性化',INDIVIDUAL:'个性化',ADAPTIVE:'自适应',TRACK:'赛道',EFFICIENT:'高效',DRIVE:'前进挡',MANUAL:'手动',PARK:'驻车',REVERSE:'倒挡',NEUTRAL:'空挡',DEMO:'演示',RWD:'后驱','4WD':'四驱'
};
const tr=(s,en)=>{const has=Object.prototype.hasOwnProperty;const v=has.call(english,s)?english[s]:s;return en||!has.call(zh,v)?v:zh[v];};
function apply(tx,u,en) {
    for(const k of Object.keys(tx)){
        if(!/^(title[12]|odoLabel|r[12]Label|setup[0-3]|mode|demo|barMode|barTag|r[12]Value|title2|odoValue)$/.test(k))continue;
        const t=tx[k]; if(t && t.text)t.text=tr(t.text,en);
    }
    if(u.word && u.word.text)u.word.text=!en && u.word.text==='DRIVE'?'行驶中':tr(u.word.text,en);
}
// Append tiles to the existing atlas. All original coordinates and Latin metrics are retained.
function install(face) {
    const chars=Array.from(new Set(Object.values(zh).join(''))).filter(c=>c.charCodeAt(0)>127);
    const h=face.h, w=face.w, cols=Math.floor(w/42), tiles=require('./mt_song_cn').tile;
    const ext=Buffer.alloc(w*42*Math.ceil(chars.length/cols));
    chars.forEach((c,i)=>{
        const n=c.charCodeAt(0), t=tiles(n,40);
        if(!t)throw Error('Missing dashboard glyph '+n);
        const x=i%cols*42+1,y=Math.floor(i/cols)*42+1;
        for(let j=0;j<40;j++)t.copy(ext,(y+j)*w+x,40*j,40*j+40);
        face.glyphs[n]=[x,h+y,40,40,0,13,41];
    });
    const data=face.data;
    face.raw=()=>Buffer.concat([Buffer.from(data,'base64'),ext]);
    face.h+=ext.length/w;
}
module.exports={install,apply,tr,zh};
