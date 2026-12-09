// Paladin .16b animation playback, independent of damage, cooldowns and saves.
export function makeAnimator(meta) {
  let state='idle', elapsed=0, direction=1, moving=false, locked=false, stride=0;
  const clips=meta.clips;
  function enter(name){ if(!clips[name]) return false;state=name;elapsed=0;return true; }
  function reset(){ state='idle';elapsed=0;direction=1;moving=false;locked=false;stride=0; }
  function action(name){ if(locked && name!=='death')return false; if(!clips[name]||clips[name].loop)return false; if(state==='death')return false; if(name==='death')locked=true;return enter(name); }
  function advance(ms,{dx=0,dy=0,facing=0,walkSpeed=80,loop=false}={}){
    if(facing)direction=facing<0?-1:1;else if(dx)direction=dx<0?-1:1;
    moving=Math.hypot(dx,dy)>0.001; ms=Math.max(0,ms);
    // Measure actual displacement, not keys. Walk phase is based on traveled distance.
    stride+=Math.hypot(dx,dy)/Math.max(1,walkSpeed)*1000;
    if(clips[state].loop){const next=moving?'walk':'idle';if(state!==next)enter(next);elapsed=state==='walk'?stride:elapsed+ms;}
    else {
      elapsed+=ms;
      if(elapsed>=clips[state].ms){
        if(loop) elapsed%=clips[state].ms;
        else if(state==='death') elapsed=clips[state].ms;
        else enter(moving?'walk':'idle');
      }
    }
    return sample();
  }
  function sample(){const c=clips[state];const phase=c.loop?elapsed%c.ms:Math.min(elapsed,c.ms-.001);const local=Math.min(c.count-1,Math.floor(phase/c.ms*c.count));return {state,local,index:c.start+local,direction,elapsed,locked,moving};}
  function seek(name,frame){if(!clips[name])return false;state=name;locked=name==='death';elapsed=Math.min(clips[name].count-1,Math.max(0,frame))*clips[name].ms/clips[name].count+.001;return sample();}
  return {reset,action,advance,sample,seek,enter};
}
