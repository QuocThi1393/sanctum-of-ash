// Combat Rebalance .18 — approved 103 values, 21 notes and follow-up.
export const DEFENSE={hellknight:20,boss_vaelgor:20,boss_malakor:0,boss_ignis:0,boss_meshifto:20,boss_beast:20};
export const RAGE={boss_vaelgor:{atk:46,cd:1,def:0},boss_malakor:{spd:56,cd:1,def:20},boss_ignis:{atk:45,spd:45,cd:1.2,def:-20},boss_meshifto:{atk:48,spd:50,cd:.9,def:0},boss_beast:{atk:48,spd:60,cd:.8,def:0}};
export function rageStats(e,k,atkScale,spdScale,cdDiv){const r=RAGE[e.kind]||{};return {atk:r.atk==null?Math.round(e.atk*k):Math.round(r.atk*atkScale),spd:r.spd==null?e.spd*k:r.spd*spdScale,cd:r.cd==null?e.cd/k:r.cd/cdDiv,damageReductionPct:r.def??(DEFENSE[e.kind]||0)};}
export function enemyDamageMul(e){return 1-(e.damageReductionPct??DEFENSE[e.kind]??0)/100;}
export const SHOTS={cultist:{speed:140,r:4,life:1.5,coef:1},frost_imp:{speed:135,r:8,life:2,coef:1.2},fiend:{speed:250,r:12,life:2,coef:1.5},boss_malakor:{speed:250,r:6,life:2,coef:1},boss_ignis:{speed:250,r:8,life:2,coef:1.3},boss_meshifto:{speed:160,r:6,life:2,coef:1}};
export function shotStats(e,bossShotMul){const p=SHOTS[e.kind]||{speed:115,r:4,life:1.5,coef:1};return {...p,speed:p.speed*(e.boss?bossShotMul:1),dmg:Math.round(e.atk*p.coef)};}
export function visibleShooter(g,e){return e.x>=g.camX+8&&e.x<=g.camX+472&&e.y>=g.camY+24&&e.y<=g.camY+262;}
export function clearShot(g,x,y,tx,ty,walkable){const d=Math.hypot(tx-x,ty-y),n=Math.max(1,Math.ceil(d/6));for(let j=1;j<=n;j++)if(!walkable(g.floor,x+(tx-x)*j/n,y+(ty-y)*j/n,2))return false;return true;}
export function canShoot(g,e,walkable){return visibleShooter(g,e)&&clearShot(g,e.x,e.y-2,g.player.x,g.player.y-2,walkable);}
const slow=new WeakMap(),stun=new WeakMap();
export function clearControl(g){slow.delete(g);stun.delete(g);}
export function slowMultiplier(g){return (slow.get(g)||0)>0?.75:1;}
export function stunned(g){return g.state==='playing'&&(stun.get(g)||0)>0;}
export function applySlow(g){if(g.state!=='playing'||(slow.get(g)||0)>0)return false;slow.set(g,2);return true;}
export function applyStun(g){if(g.state!=='playing'||stunned(g))return false;stun.set(g,1);g.player.dashT=0;g.player.swingT=0;return true;}
export function stepControl(g,dt){for(const m of [slow,stun]){const t=(m.get(g)||0)-dt;if(t>1e-8)m.set(g,t);else m.delete(g);}}
export const CHARGE={min:44,max:100,windup:.25,duration:.45,cooldown:4,speed:200};
export function stepCharge(g,e,dt,dist,walkable,onMoved,onHit){
 if(e.kind!=='hellknight')return false;
 e.chargeCd=Math.max(0,(e.chargeCd||0)-dt);
 if(e.stunT>0){e.charge=null;return false;}
 let a=e.charge;
 if(!a){
  if(e.chargeCd>0||dist<CHARGE.min||dist>CHARGE.max||!canShoot(g,e,walkable))return false;
  const dx=g.player.x-e.x,dy=g.player.y-e.y,d=Math.hypot(dx,dy)||1;
  e.charge={t:0,ux:dx/d,uy:dy/d,travel:Math.min(90,Math.max(0,d-e.range*.6))};e.chargeCd=CHARGE.cooldown;
  g.fx.addTelegraph(g.player.x,g.player.y,18,CHARGE.windup+CHARGE.duration,'#ff8c45');return true;
 }
 const prev=a.t;a.t+=dt;
 const overlap=Math.max(0,Math.min(a.t,CHARGE.windup+CHARGE.duration)-Math.max(prev,CHARGE.windup));
 let remain=Math.min(a.travel,overlap*CHARGE.speed*(e.freezeT>0?.38:1));const ox=e.x,oy=e.y;
 while(remain>1e-7){const n=Math.min(3,remain),nx=e.x+a.ux*n,ny=e.y+a.uy*n;if(!g.canEnemyStand(e,nx,ny)){a.travel=0;break;}e.x=nx;e.y=ny;remain-=n;a.travel-=n;}
 onMoved(e,ox,oy);const hit=Math.hypot(g.player.x-e.x,g.player.y-e.y)<=e.range;
 if((hit&&a.t>=CHARGE.windup)||a.travel<=1e-6||a.t>=CHARGE.windup+CHARGE.duration){e.charge=null;e.cdTimer=e.cd;e.swingT=e.swingDur=.4;if(hit&&clearShot(g,e.x,e.y,g.player.x,g.player.y,walkable))onHit(e);}
 return true;
}
