// Frost Imp .17d: one cached native draw per monster, no HD canvas or separate weapon.
import { FROST_ATLAS as A } from './frostAtlas.js';
import { compileSprite, drawCompiledSprite } from './sprites.js';
const chars='123456789abc';
const pal=Object.fromEntries(A.palette.map((c,i)=>[chars[i],c]));
const compiled=A.frames.map(f=>{
  const rows=f.split('/').map(row=>{
    let s='';for(let i=0;i<row.length;i+=2)s+=row[i+1].repeat(parseInt(row[i],36));
    if(s.length!==A.w)throw Error('Frost atlas row width');return s;
  });
  if(rows.length!==A.h)throw Error('Frost atlas row count');
  let l=A.w,t=A.h,r=0,b=0;
  for(let y=0;y<A.h;y++)for(let x=0;x<A.w;x++)if(rows[y][x]!=='.'){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);}
  const s=compileSprite(rows.slice(t,b).map(x=>x.slice(l,r)),pal);
  s.ox=A.ox-l;s.oy=A.oy-t;
  return [s,{...s,ox:s.w-1-s.ox}];
});
export const FROST_HEIGHT=24;
export function frostTick(e,dt){
  if(e.kind!=='frost_imp')return;
  e.frostAge=((e.frostAge||0)+dt)%44;
}
export function frostFrame(e){
  if(e.flashT>0)return 7;
  if(e.swingT>0){
    const age=(e.swingDur||.4)-e.swingT;
    return age<.12?4:age<.27?5:6;
  }
  return Math.floor((e.frostAge||0)/.11)%4;
}
function draw(frame,e,i,tint=0,flash=false,lift=0){
  const flip=!!e.flip;
  drawCompiledSprite(frame,compiled[i][flip?1:0],e.x,e.y-lift,{flip,tint,flash});
}
export function drawFrost(frame,e,tint){
  if(e.kind!=='frost_imp')return false;
  draw(frame,e,frostFrame(e),tint,e.flashT>.06,6);return true;
}
// Visual-only corpses: removed from simulation immediately, no save data or collision.
const corpses=new WeakMap();
export function resetFrostDeaths(game){corpses.delete(game);}
export function addFrostDeath(game,e){
  if(e.kind!=='frost_imp'||(game.devTest&&!game.devTest.hd))return;
  let list=corpses.get(game);if(!list){list=[];corpses.set(game,list);}
  if(list.length>=24)list.shift();
  list.push({x:e.x,y:e.y,flip:e.flip,t:0});
}
export function stepFrostDeaths(game,dt){
  const list=corpses.get(game);if(!list)return;
  for(let i=list.length-1;i>=0;i--){list[i].t+=dt;if(list[i].t>=.42)list.splice(i,1);}
}
export function drawFrostDeaths(game,frame){
  if(game.devTest&&!game.devTest.hd)return;
  for(const e of corpses.get(game)||[])draw(frame,e,e.t<.13?8:9,0,false,e.t<.13?Math.max(0,6-Math.round(e.t/.13*6)):0);
}
// Freeze only on a landed hit; no duration stacking and no persisted save fields.
const frozen=new WeakMap();
export const FROST_FREEZE_SECONDS=.5;
export function frostLocked(game){return game.state==='playing' && (frozen.get(game.player)||0)>0;}
export function clearFrostFreeze(game){if(game.player)frozen.delete(game.player);}
export function applyFrostFreeze(game){
  const p=game.player;
  if(!p||game.state!=='playing'||p.hp<=0||frostLocked(game))return false;
  frozen.set(p,FROST_FREEZE_SECONDS);p.dashT=0;p.swingT=0;
  return true;
}
export function stepFrostFreeze(game,dt){
  if(!frostLocked(game))return;
  const t=frozen.get(game.player)-Math.max(0,dt);
  if(t<=1e-8)clearFrostFreeze(game);else frozen.set(game.player,t);
}
export function drawFrostFreeze(game,paint,hex){
  if(!frostLocked(game))return;
  const {x,y}=game.player,c=hex('#62dcff'),h=hex('#e0fbff');
  for(const side of [-1,1]){
    const sx=x+side*9;
    paint.line(sx,y-2,sx+side*3,y-10,c,.85);
    paint.line(sx+side*3,y-10,sx,y-16,h,.9);
    paint.line(sx,y-16,sx,y-2,c,.65);
  }
  paint.rect(x-7,y-1,14,2,c,.85);
}
export function drawFrostRay(paint,pr,hex){
  const speed=Math.hypot(pr.vx,pr.vy)||1,ux=pr.vx/speed,uy=pr.vy/speed;
  const len=Math.min(12,Math.max(0,(2-pr.life)*speed));
  paint.line(pr.x-ux*len,pr.y-uy*len,pr.x,pr.y,hex('#62dcff'),.9);
  paint.line(pr.x-ux*len*.65,pr.y-uy*len*.65,pr.x,pr.y,hex('#e0fbff'),1);
  paint.rect(pr.x-4,pr.y-4,8,8,hex('#62dcff'),.85);
  paint.rect(pr.x-2,pr.y-2,4,4,hex('#b5f4ff'),.95);
}
