// Ignis live combat. Simulation state is transient and never serialized.
import { isWalkable } from './dungeon.js';
import { hex } from '../pixelfx/core/color.js';
export const ignitePose=(e,name,duration)=>{e.ignAction=name;e.ignAge=0;e.ignDuration=duration;};
export const ignisLocked=g=>g.ignisHook?.phase==='pull'||(g.ignisStun||0)>0;
export function clearIgnis(g){g.ignisHook=null;g.ignisStun=0;g.ignisCone=null;if(g.pendingStrikes)g.pendingStrikes=g.pendingStrikes.filter(s=>!s.ignisPillar);}
export function castIgnisHook(g,e,dmg=0){if(g.ignisHook||ignisLocked(g))return false;const p=g.player,side=p.x<e.x?-1:1,ox=e.x+side*27,oy=e.y-24,dx=p.x-ox,dy=p.y-10-oy,d=Math.hypot(dx,dy)||1;e.flip=side<0;g.ignisHook={owner:e,phase:'out',ox,oy,x:ox,y:oy,ux:dx/d,uy:dy/d,dist:0,max:Math.min(250,d+22),dmg};ignitePose(e,'hook',1.04);return true;}
export function castIgnisCone(g,e,dmg){const p=g.player;g.ignisCone={owner:e,x:e.x,y:e.y,angle:Math.atan2(p.y-e.y,p.x-e.x),age:0,hit:false,dmg};ignitePose(e,'eruption',.95);}
const valid=(g,e)=>g.state==='playing'&&g.enemies.includes(e)&&e.hp>0&&!e.dormant;
const blocked=(g,x,y)=>!isWalkable(g.floor,x,y+10,1);
const stun=g=>{g.ignisHook=null;g.ignisStun=1.5;g.player.dashT=0;g.player.swingT=0;g.fx.addText(g.player.x,g.player.y-28,'CHOÁNG 1,5s','#ffda66',true);};
export function stepIgnis(g,dt){const p=g.player;if(!p)return;g.ignisStun=Math.max(0,(g.ignisStun||0)-dt);
 const h=g.ignisHook;if(h){const e=h.owner;if(!valid(g,e)){clearIgnis(g);return;}
 if(h.phase==='out'){let remain=Math.min(250*dt,h.max-h.dist);while(remain>1e-6&&h.phase==='out'){const d=Math.min(3,remain),nx=h.x+h.ux*d,ny=h.y+h.uy*d;if(blocked(g,nx,ny)){h.phase='back';break;}h.x=nx;h.y=ny;h.dist+=d;remain-=d;if(Math.hypot(p.x-nx,p.y-10-ny)<=12){if(h.dmg>0&&g.damagePlayer(h.dmg)!==true&&!g.devTest){h.phase='back';break;}if(g.state!=='playing'){clearIgnis(g);return;}h.phase='pull';h.x=p.x;h.y=p.y-10;p.dashT=0;p.swingT=0;g.addShake(.12,2);}}if(h.phase==='out'&&h.dist>=h.max-1e-6)h.phase='back';}
 else if(h.phase==='back'){h.dist=Math.max(0,h.dist-260*dt);h.x=h.ox+h.ux*h.dist;h.y=h.oy+h.uy*h.dist;if(h.dist===0)g.ignisHook=null;}
 else if(h.phase==='pull'){let dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy);if(d<=29){stun(g);}else{let remaining=Math.min(d-29,230*dt),moved=0;while(remaining>1e-6){const n=Math.min(3,remaining),ox=p.x,oy=p.y;g.tryMovePlayer(dx/d*n,dy/d*n);const delta=Math.hypot(p.x-ox,p.y-oy);moved+=delta;remaining-=n;if(delta<.01)break;}h.x=p.x;h.y=p.y-10;if(moved<.01||Math.hypot(e.x-p.x,e.y-p.y)<=29.01)stun(g);}}
 }
 const c=g.ignisCone;if(c){if(!valid(g,c.owner)){g.ignisCone=null;return;}c.age+=dt;if(!c.hit&&c.age>=.45){c.hit=true;const a=Math.atan2(p.y-c.y,p.x-c.x),dist=Math.hypot(p.x-c.x,p.y-c.y);if(dist<=150&&Math.abs(Math.atan2(Math.sin(a-c.angle),Math.cos(a-c.angle)))<=.55){let clear=true;for(let i=6;i<dist;i+=6)if(!isWalkable(g.floor,c.x+Math.cos(a)*i,c.y+Math.sin(a)*i,1)){clear=false;break;}if(clear)g.damagePlayer(c.dmg);}}if(c.age>=1.25)g.ignisCone=null;}
}
const fire=hex('#ff641c'),hot=hex('#ffdc62'),dark=hex('#662520'),steel=hex('#8a7770');
export function drawIgnisCombat(g,p){if(!g.ignisHook&&!g.ignisStun&&!g.ignisCone)return;p.place(0,0);const h=g.ignisHook;if(h){const dx=h.x-h.ox,dy=h.y-h.oy,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;for(let i=0;i<d;i+=5){const a=h.ox+ux*i,b=h.oy+uy*i;p.line(a-uy*1.4,b+ux*1.4,a+uy*1.4,b-ux*1.4,steel,1);p.line(a,b,a+ux*3,b+uy*3,i%10?dark:fire,1);}p.line(h.x-ux*5,h.y-uy*5,h.x,h.y,hot,1);p.line(h.x,h.y,h.x+uy*4,h.y-ux*4,fire,1);p.line(h.x+uy*4,h.y-ux*4,h.x-ux*4+uy*4,h.y-uy*4-ux*4,hot,1);}
 if(ignisLocked(g)){const q=g.player,t=performance.now()/200;for(let i=0;i<3;i++){const a=t+i*2.094;p.rect(q.x+Math.cos(a)*8-1,q.y-31+Math.sin(a)*3,3,2,hot,1);}}
 const c=g.ignisCone;if(c){if(c.age<.45){for(const s of [-.55,.55])p.line(c.x,c.y,c.x+Math.cos(c.angle+s)*150,c.y+Math.sin(c.angle+s)*150,fire,.85);}else{let r=Math.min(150,(c.age-.45)*190);for(let i=0;i<7;i++){let b=c.angle+(i-3)*.16;for(let j=0;j<4;j++){let rr=Math.max(0,r-j*8);p.rect(c.x+Math.cos(b)*rr-2,c.y+Math.sin(b)*rr-12-j*2,4,4,j===0?hot:fire,Math.max(.12,1-j*.2));}}}}
}
