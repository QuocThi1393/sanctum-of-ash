// Fiend .17f: one cached native draw per monster, no HD canvas or separate weapon.
import { FIEND_ATLAS as A } from './fiendAtlas.js';
import { compileSprite, drawCompiledSprite } from './sprites.js';
const chars='123456789abcdef';
const pal=Object.fromEntries(A.palette.map((c,i)=>[chars[i],c]));
const compiled=A.frames.map(f=>{
  const rows=f.split('/').map(row=>{
    let s='';for(let i=0;i<row.length;i+=2)s+=row[i+1].repeat(parseInt(row[i],36));
    if(s.length!==A.w)throw Error('Fiend atlas row width');return s;
  });
  if(rows.length!==A.h)throw Error('Fiend atlas row count');
  let l=A.w,t=A.h,r=0,b=0;
  for(let y=0;y<A.h;y++)for(let x=0;x<A.w;x++)if(rows[y][x]!=='.'){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);}
  const s=compileSprite(rows.slice(t,b).map(x=>x.slice(l,r)),pal);
  s.ox=A.ox-l;s.oy=A.oy-t;
  return [s,{...s,ox:s.w-1-s.ox}];
});
export const FIEND_HEIGHT=30;
export function fiendTick(e,dt){
  if(e.kind!=='fiend')return;
  e.fiendAge=((e.fiendAge||0)+dt)%44;
}
export function fiendFrame(e){
  if(e.flashT>0)return 7;
  if(e.swingT>0){
    const age=(e.swingDur||.4)-e.swingT;
    return age<.12?4:age<.27?5:6;
  }
  return Math.floor((e.fiendAge||0)/.11)%4;
}
function draw(frame,e,i,tint=0,flash=false,lift=0){
  const flip=!!e.flip;
  drawCompiledSprite(frame,compiled[i][flip?1:0],e.x,e.y-lift,{flip,tint,flash});
}
export function drawFiend(frame,e,tint){
  if(e.kind!=='fiend')return false;
  draw(frame,e,fiendFrame(e),tint,e.flashT>.06,6);return true;
}
// Visual-only corpses: removed from simulation immediately, no save data or collision.
const corpses=new WeakMap();
export function resetFiendDeaths(game){corpses.delete(game);}
export function addFiendDeath(game,e){
  if(e.kind!=='fiend'||(game.devTest&&!game.devTest.hd))return;
  let list=corpses.get(game);if(!list){list=[];corpses.set(game,list);}
  if(list.length>=24)list.shift();
  list.push({x:e.x,y:e.y,flip:e.flip,t:0});
}
export function stepFiendDeaths(game,dt){
  const list=corpses.get(game);if(!list)return;
  for(let i=list.length-1;i>=0;i--){list[i].t+=dt;if(list[i].t>=.42)list.splice(i,1);}
}
export function drawFiendDeaths(game,frame){
  if(game.devTest&&!game.devTest.hd)return;
  for(const e of corpses.get(game)||[])draw(frame,e,e.t<.13?8:9,0,false,e.t<.13?Math.max(0,6-Math.round(e.t/.13*6)):0);
}

// Double the ordinary projectile width and collision radius; no extra damage-over-time.
export const FIEND_PROJECTILE_RADIUS=12;
export function drawFiendProjectile(paint,pr,hex){
  const x=pr.x,y=pr.y;
  paint.rect(x-6,y-6,12,12,hex('#7940ea'));
  paint.rect(x-4,y-4,8,8,hex('#177ce9'));
  paint.rect(x-3,y-3,6,6,hex('#baf7ff'));
}
