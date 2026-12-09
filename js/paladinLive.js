import { PALADIN_ATLAS } from './paladinAtlas.js';
import { makeAnimator } from './paladinAnimator.js';
// Transient states: never written into save or player object.
const states=new WeakMap();
function animator(p){let a=states.get(p);if(!a){a=makeAnimator(PALADIN_ATLAS);states.set(p,a);}return a;}
export function resetPaladin(p){if(p?.classId==='paladin')states.delete(p);}
export function paladinAction(p,name){if(p?.classId==='paladin')animator(p).action(name);}
export function stepPaladin(p,dt,dx=0,dy=0,speed=80,locked=false){if(p?.classId!=='paladin')return;const a=animator(p);if(locked&&a.sample().state!=='death'){if(a.sample().state!=='idle')a.enter('idle');dx=dy=0;}a.advance(dt*1000,{dx,dy,facing:p.flip?-1:1,walkSpeed:speed});}
export function paladinPose(p){return p?.classId==='paladin'?animator(p).sample():null;}
