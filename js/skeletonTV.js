// Skeleton .17a: one cached native draw per monster, no HD canvas or separate weapon.
import { SKELETON_ATLAS as A } from './skeletonAtlas.js';
import { compileSprite, drawCompiledSprite } from './sprites.js';
const chars='123456789abcd';
const pal=Object.fromEntries(A.palette.map((c,i)=>[chars[i],c]));
const compiled=A.frames.map(f=>{
  const rows=f.split('/').map(row=>{
    let s='';for(let i=0;i<row.length;i+=2)s+=row[i+1].repeat(parseInt(row[i],36));
    if(s.length!==A.w)throw Error('Skeleton atlas row width');return s;
  });
  if(rows.length!==A.h)throw Error('Skeleton atlas row count');
  let l=A.w,t=A.h,r=0,b=0;
  for(let y=0;y<A.h;y++)for(let x=0;x<A.w;x++)if(rows[y][x]!=='.'){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);}
  const s=compileSprite(rows.slice(t,b).map(x=>x.slice(l,r)),pal);
  s.ox=A.ox-l;s.oy=A.oy-t;
  return [s,{...s,ox:s.w-1-s.ox}];
});
export const SKELETON_HEIGHT=26;
export function skeletonTick(e,dt){
  if(e.kind!=='skeleton')return;
  e.skelAge=((e.skelAge||0)+dt)%900;e.skelMoving=false;e.skelWindup=false;
}
export function skeletonMoved(e,x,y){
  if(e.kind!=='skeleton')return;
  const d=Math.hypot(e.x-x,e.y-y);e.skelMoving=d>.01;
  e.skelStride=((e.skelStride||0)+d)%180;
}
export function skeletonFrame(e){
  if(e.flashT>0)return 10;
  if(e.stunT>0)return 0;
  if(e.swingT>0){
    // Damage remains immediate. Strike is displayed on the same update.
    const age=(e.swingDur||.4)-e.swingT;
    return age<.12?8:age<.27?9:6;
  }
  if(e.skelWindup)return 7;
  if(e.skelMoving)return 2+Math.floor((e.skelStride||0)/4.5)%4;
  return Math.floor((e.skelAge||0)/.45)%2;
}
function draw(frame,e,i,tint=0,flash=false){
  const flip=!!e.flip;
  drawCompiledSprite(frame,compiled[i][flip?1:0],e.x,e.y,{flip,tint,flash});
}
export function drawSkeleton(frame,e,tint){
  if(e.kind!=='skeleton')return false;
  draw(frame,e,skeletonFrame(e),tint,e.flashT>.06);return true;
}
// Visual-only corpses: removed from simulation immediately, no save data or collision.
const corpses=new WeakMap();
export function resetSkeletonDeaths(game){corpses.delete(game);}
export function addSkeletonDeath(game,e){
  if(e.kind!=='skeleton'||(game.devTest&&!game.devTest.hd))return;
  let list=corpses.get(game);if(!list){list=[];corpses.set(game,list);}
  if(list.length>=24)list.shift();
  list.push({x:e.x,y:e.y,flip:e.flip,t:0});
}
export function stepSkeletonDeaths(game,dt){
  const list=corpses.get(game);if(!list)return;
  for(let i=list.length-1;i>=0;i--){list[i].t+=dt;if(list[i].t>=.42)list.splice(i,1);}
}
export function drawSkeletonDeaths(game,frame){
  if(game.devTest&&!game.devTest.hd)return;
  for(const e of corpses.get(game)||[])draw(frame,e,e.t<.13?11:12);
}
