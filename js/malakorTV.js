import { scaleNativeCells } from './actorScale.js';
const W=96,H=90,AX=48,AY=68,COLS=6,COUNT=17;
const SEQ={idle:[[0,1],[200,200]],walk:[[2,3,4],[130,130,130]],bolt:[[5,6,7],[130,130,180]],ice:[[8,9,10],[170,170,210]],summon:[[11,12,13],[170,170,210]],rage:[[14,15],[170,170]],hit:[[16],[160]]};
let frames=null;let loading=false;
export function readyMalakor(){return !!frames;}
export function loadMalakor(){if(loading)return;loading=true;const im=new Image();im.onload=()=>{if(im.width!==W*COLS||im.height!==H*Math.ceil(COUNT/COLS)){loading=false;return;}const cv=document.createElement('canvas');cv.width=W;cv.height=H;const ctx=cv.getContext('2d');const all=[];for(let i=0;i<COUNT;i++){ctx.clearRect(0,0,W,H);ctx.drawImage(im,i%COLS*W,Math.floor(i/COLS)*H,W,H,0,0,W,H);const a=ctx.getImageData(0,0,W,H).data;const pixels=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const j=(y*W+x)*4;if(a[j+3]>=128)pixels.push(x-AX,y-AY,(0xff000000|a[j+2]<<16|a[j+1]<<8|a[j])>>>0);}all.push(scaleNativeCells(pixels,W,H,AX,AY));}frames=all;};im.onerror=()=>loading=false;im.src='assets/sprites/malakor_tv.png';}
export function frameId(name,t){const [ids,ms]=SEQ[name]||SEQ.idle;const total=ms.reduce((a,b)=>a+b,0);let n=(name==='idle'||name==='walk')?t%total:Math.min(total-1,t);for(let i=0;i<ids.length;i++){if(n<ms[i])return ids[i];n-=ms[i];}return ids[ids.length-1];}
export function drawMalakor(frame,e,l,tint=0){if(!frames)return false;const id=frameId(l.name==='death'?'hit':l.done?'idle':l.name,l.t*1000);const a=frames[id],x=Math.round(e.x)-frame.ox,y=Math.round(e.y)-frame.oy-5-Math.round(Math.sin(l.t*6)*1.5),sign=e.flip?-1:1;for(let i=0;i<a.length;i+=3){const px=x+sign*a[i],py=y+a[i+1];if(px<0||px>=frame.w||py<0||py>=frame.h)continue;if(l.name==='death'&&((a[i]*31+a[i+1]*17+4096)&63)/64<Math.min(1,l.t/.95))continue;let c=a[i+2];if(l.name==='hit'&&l.t<.1)c=0xffffffff;else if(tint){const r=((c&255)+(tint&255))>>1,g=(((c>>>8)&255)+((tint>>>8)&255))>>1,b=(((c>>>16)&255)+((tint>>>16)&255))>>1;c=0xff000000|b<<16|g<<8|r;}frame.color[py*frame.w+px]=c;}return true;}

// Production state adapter: only visuals; never delays AI or changes damage.
export function drawMalakorLive(frame,e,tint){
  let name='idle',t=(e.malClock||0);
  if(e.flashT>0){name='hit';t=Math.max(0,.1-e.flashT);}
  else if(e.malSpecial>0){const elapsed=Math.max(0,1.1-e.malSpecial);name=e.malSummoned&&elapsed<.55?'summon':'ice';t=e.malSummoned&&elapsed>=.55?elapsed-.55:elapsed;}
  else if(e.malRage>0){name='rage';t=.34-e.malRage;}
  else if(e.malBolt>0){name='bolt';t=.44-e.malBolt;}
  else if(e.malMoving){name='walk';}
  return drawMalakor(frame,e,{name,t,done:false},tint);
}
