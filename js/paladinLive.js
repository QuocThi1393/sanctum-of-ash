import { PALADIN_ATLAS } from './paladinAtlas.js';
import { WIZARD_ATLAS } from './wizardAtlas.js';
import { ALCHEMIST_ATLAS } from './alchemistAtlas.js';
import { makeAnimator } from './paladinAnimator.js';
// Transient states: never written into save or player object.
const states=new WeakMap();
const metaFor=p=>p?.classId==='paladin'?PALADIN_ATLAS:p?.classId==='mage'?WIZARD_ATLAS:p?.classId==='alchemist'?ALCHEMIST_ATLAS:null;
function animator(p){let a=states.get(p);if(!a){a=makeAnimator(metaFor(p));states.set(p,a);}return a;}
export function resetPaladin(p){if(metaFor(p))states.delete(p);}
export function paladinAction(p,name){if(metaFor(p))animator(p).action(name);}
export function stepPaladin(p,dt,dx=0,dy=0,speed=80,locked=false){if(!metaFor(p))return;const a=animator(p);if(locked&&a.sample().state!=='death'){if(a.sample().state!=='idle')a.enter('idle');dx=dy=0;}a.advance(dt*1000,{dx,dy,facing:p.flip?-1:1,walkSpeed:speed});}
export function paladinPose(p){return metaFor(p)?animator(p).sample():null;}
