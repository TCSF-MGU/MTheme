'use strict';
// Noto Sans SC fallback only for the music atlas. Original glyphs and advances stay intact.
const fs = require('fs'), z = require('zlib');
let fd, idx, y;
function extend(f) {
    y = f.h;
    const raw = f.raw;
    f.h += 64;
    f.raw = () => Buffer.concat([raw(), Buffer.alloc(64 * f.w)]);
    for (let i = 0; i < 64; i++) f.glyphs[0xe500+i] = [(i%32)*32+1,y+1+(i>>5)*32,30,30,0,12,30];
}
function tile(cp) {
    if (!idx) {
        fd = fs.openSync(require('path').join(__dirname,'tc_han.pack'),'r');
        const b = Buffer.alloc(262152);
        if (fs.readSync(fd,b,0,b.length,0)!==b.length || b.toString('ascii',0,4)!=='TCH1') throw Error('font index');
        idx = b;
    }
    const start = idx.readUInt32LE(cp*4+4), n = idx.readUInt32LE(cp*4+8)-start;
    if (n<=0 || n>2048) return null;
    const b = Buffer.alloc(n);
    if(fs.readSync(fd,b,0,n,start)!==n) return null;
    const p = z.inflateSync(b);
    if(p.length!==1600) return null;
    const out = Buffer.alloc(900);
    for(let j=0;j<30;j++) for(let i=0;i<30;i++) {
        const u=(i+.5)*4/3-.5,v=(j+.5)*4/3-.5,x=Math.floor(u),r=Math.floor(v),k=r*40+x,a=u-x,d=v-r;
        out[j*30+i]=Math.round((p[k]*(1-a)+p[k+1]*a)*(1-d)+(p[k+40]*(1-a)+p[k+41]*a)*d);
    }
    return out;
}
function map(view, song, face) {
    const ref=view.refs['atlas:song'];
    if(!ref) return song;
    let state=view.cnMusic;
    if(!state || state.ref!==ref) state=view.cnMusic={ref,slots:[]};
    function line(str,base) {
        let n=0;
        return Array.from(str||'').map(ch=>{
            const c=ch.codePointAt(0);
            if(c<0x2000 || c>0xffff || face.glyphs[c]) return ch;
            if(n>=32) return '…';
            const i=base+n++, code=0xe500+i;
            if(state.slots[i]!==c) {
                const p=tile(c);
                if(!p) return ch;
                const g=face.glyphs[code];
                if(view.cr.pixels(ref,[{x:g[0],y:g[1],w:30,h:30}],p)===false) throw Error('glyph upload');
                state.slots[i]=c;
            }
            return String.fromCharCode(code);
        }).join('');
    }
    try {
        if(state.title!==song.title || state.artist!==song.artist || !state.mapped) {
            const mapped={title:line(song.title,0),artist:line(song.artist,32)};
            state.title=song.title;state.artist=song.artist;state.mapped=mapped;
        }
        return Object.assign({},song,state.mapped);
    } catch(e) {state.mapped=null;return song;}
}
module.exports={extend,map};
