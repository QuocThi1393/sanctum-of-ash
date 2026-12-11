import { HERO_SCALE,NPC_SCALE,scaleSprite,scalePoint } from './actorScale.js';
import { PALADIN_ATLAS } from './paladinAtlas.js';
import { WIZARD_ATLAS } from './wizardAtlas.js';
import { ALCHEMIST_ATLAS } from './alchemistAtlas.js';
import { paladinPose } from './paladinLive.js';
// Local 3x art patch, not a higher resolution world. A low-res proxy participates in the
// existing actor/foreground order; cells touched by foreground effects keep that proxy.
import { WEAPON_SPRITES, WEAPON_PIVOT, drawCompiledSprite, drawRotatedSprite } from './sprites.js';
import { createFrame, clearFrame } from '../pixelfx/core/fx.js';
const S=3;
function pixels(img,x,y,w,h) {
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const ctx=cv.getContext('2d');ctx.drawImage(img,x,y,w,h,0,0,w,h);
  const d=ctx.getImageData(0,0,w,h).data;
  const color=new Uint32Array(w*h);
  for(let i=0;i<color.length;i++) if(d[i*4+3]>=128) color[i]=(0xff000000 | d[i*4] | d[i*4+1]<<8 | d[i*4+2]<<16)>>>0;
  return {w,h,ox:33,oy:75,color,light:new Uint32Array(w*h)};
}
function load(path,fn){const im=new Image();im.onload=()=>{try{fn(im)}catch(e){console.warn('Paladin detail unavailable',e)}};im.src=path;}
const body=[], mageBody=[], alchBody=[], paladinNew=[], wizardNew=[], alchemistNew=[];let sword=null, mageStaff=null, alchFlask=null;
if(typeof Image!=='undefined'&&typeof document!=='undefined'){
  load('assets/sprites/alchemist_hd.png',im=>{if(im.width!==132||im.height!==72)return;for(let i=0;i<2;i++){const b=pixels(im,i*66,0,66,72);b.oy=66;alchBody.push(b);}});
  // Alchemist .16d: original approved body atlas; preserve equipment rendering.
  load('assets/sprites/alchemist_16d_body.png',im=>{
    const meta=ALCHEMIST_ATLAS,[w,h]=meta.cell;
    if(im.width!==w*meta.cols||im.height!==h*meta.rows)return;
    const all=meta.frames.map(m=>{
      const [l,t,r,d]=m.bounds,b=pixels(im,m.x+l,m.y+t,r-l,d-t);
      b.ox=meta.anchor[0]-l;b.oy=meta.anchor[1]-t;scaleSprite(b,HERO_SCALE);
      return {body:b,hand:[m.hand[0]-l,m.hand[1]-t],angle:m.flaskAngle*Math.PI/180,visibility:m.visibility};
    });
    alchemistNew.push(...all);
  });
  load('assets/sprites/alchemist_flask_hd.png',im=>{if(im.width===21&&im.height===24)alchFlask=pixels(im,0,0,21,24);});
  load('assets/sprites/mage_hd.png',im=>{if(im.width!==132||im.height!==78)return;for(let i=0;i<2;i++){const b=pixels(im,i*66,0,66,78);b.oy=72;mageBody.push(b);}});
  // Wizard .16c: compact shared clips and the approved six-frame staff raise.
  load('assets/sprites/wizard_16c_body.png',im=>{
    const meta=WIZARD_ATLAS,[w,h]=meta.cell;
    if(im.width!==w*meta.cols||im.height!==h*meta.rows)return;
    const extract=m=>{
      const [l,t,r,d]=m.bounds,b=pixels(im,m.x+l,m.y+t,r-l,d-t);
      b.ox=meta.anchor[0]-l;b.oy=meta.anchor[1]-t;scaleSprite(b,HERO_SCALE);return b;
    };
    const all=meta.frames.map(m=>{
      const [l,t]=m.bounds;
      return {body:extract(m),hand:[m.hand[0]-l,m.hand[1]-t],angle:m.staffAngle*Math.PI/180,
        visibility:m.visibility,baked:m.baked?extract(m.baked):null};
    });
    wizardNew.push(...all);
  });
  load('assets/sprites/mage_staff_hd.png',im=>{if(im.width===21&&im.height===60)mageStaff=pixels(im,0,0,21,60);});
  load('assets/sprites/paladin_hd.png',im=>{if(im.width!==132||im.height!==81)return;body.push(pixels(im,0,0,66,81),pixels(im,66,0,66,81));});
  load('assets/sprites/paladin_16b_body.png',im=>{
    const [w,h]=PALADIN_ATLAS.cell; if(im.width!==w*8||im.height!==h*7)return;
    for(const m of PALADIN_ATLAS.frames){const [l,t,r,d]=m.bounds,b=pixels(im,m.x+l,m.y+t,r-l,d-t);b.ox=PALADIN_ATLAS.anchor[0]-l;b.oy=PALADIN_ATLAS.anchor[1]-t;scaleSprite(b,HERO_SCALE);paladinNew.push({body:b,hand:[m.hand[0]-l,m.hand[1]-t],angle:m.swordAngle*Math.PI/180});}
  });
  load('assets/sprites/paladin_sword_hd.png',im=>{if(im.width===21&&im.height===48)sword=pixels(im,0,0,21,48);});
}
const weapons=new Map();
const fadedWeapons=new WeakMap();
function fadeWizardWeapon(sprite,visibility){
  if(visibility===undefined||visibility>=1)return sprite;
  let variants=fadedWeapons.get(sprite);if(!variants)fadedWeapons.set(sprite,variants=new Map());
  if(variants.has(visibility))return variants.get(visibility);
  const color=sprite.color.slice(),light=sprite.light.slice();
  for(let y=0;y<sprite.h;y++)for(let x=0;x<sprite.w;x++)if(((x*17+y*29)%100)>=visibility*100){color[y*sprite.w+x]=0;light[y*sprite.w+x]=0;}
  const result={...sprite,color,light};variants.set(visibility,result);return result;
}
function upscale(w){const a={w:w.w*S,h:w.h*S,color:new Uint32Array(w.w*w.h*S*S),light:new Uint32Array(w.w*w.h*S*S)};for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const i=(y/S|0)*w.w+(x/S|0),j=y*a.w+x;a.color[j]=w.color[i];a.light[j]=w.light[i];}return a;}
function weapon(key,isMage=false,isAlch=false){if(isAlch&&key==='flask'&&alchFlask)return {sprite:alchFlask,pivot:[10,22]};if(isMage&&key==='staff'&&mageStaff)return {sprite:mageStaff,pivot:[10,36]};if(!isMage&&!isAlch&&(key==='sword'||key==='paladin_sword')){key='paladin_sword';if(sword)return {sprite:sword,pivot:[10,37]};}const w=WEAPON_SPRITES[key],p=WEAPON_PIVOT[key];if(!w||!p)return null;if(!weapons.has(key))weapons.set(key,upscale(w));return {sprite:weapons.get(key),pivot:p.map(x=>x*S)};}
function mixed(c,b,l){const a=(c>>>24)/255,ia=1-a;const r=Math.min(255,Math.round((c&255)*a+(b&255)*ia)+(l&255));const g=Math.min(255,Math.round((c>>>8&255)*a+(b>>>8&255)*ia)+(l>>>8&255));const bl=Math.min(255,Math.round((c>>>16&255)*a+(b>>>16&255)*ia)+(l>>>16&255));return (0xff000000|bl<<16|g<<8|r)>>>0;}
export class PaladinDetail {
  constructor(canvas){this.base=canvas;this.patch=null;this.active=false;this.cells=[];this.n=0;this.out=null;this.overlay=null;this.box=null;this.updateBox=()=>{this.box=null;};if(typeof window!=='undefined')window.addEventListener('resize',this.updateBox);}
  reset(){this.active=false;this.n=0;}
  // Cell records are reused every frame instead of creating new objects (less garbage collection on TV)
  addCell(idx,start,before,proxy){const c=this.cells[this.n]||(this.cells[this.n]={idx:0,start:0,before:0,proxy:0});c.idx=idx;c.start=start;c.before=before;c.proxy=proxy;this.n++;}
  // Place the detail at exactly the original logical footprint/anchor.
  draw(frame,p,animIdx,weaponKey,angle){
    const isMage=p.classId==='mage', isAlch=p.classId==='alchemist', frames=isAlch?alchBody:isMage?mageBody:body;
    if(!this.base.parentElement)return false;
    const pose=isAlch?(alchemistNew.length===ALCHEMIST_ATLAS.frames.length?alchemistNew[paladinPose(p)?.index]:null):isMage?(wizardNew.length===WIZARD_ATLAS.frames.length?wizardNew[paladinPose(p)?.index]:null):(paladinNew.length===55?paladinNew[paladinPose(p)?.index]:null);
    if(!pose&&frames.length!==2)return false;
    const baked=isMage&&weaponKey==='staff'&&pose?.baked;
    const raw=baked|| (pose?pose.body:frames[animIdx]),scaled=scaleSprite(raw,HERO_SCALE),b=p.flip?{...scaled,ox:scaled.w-1-scaled.ox}:scaled;
    const original=weapon(weaponKey,isMage,isAlch);if(!original)return false;
    const ws=scaleSprite(original.sprite,HERO_SCALE),pivot=scalePoint(original.pivot,original.sprite,ws),w={sprite:ws,pivot};
    const hand=baked?[raw.ox,raw.oy]:pose?pose.hand:[isAlch?52:isMage?56:24,(isAlch?29:isMage?32:53)+animIdx*((isMage||isAlch)?1:2)];
    const [hx0,hy]=scalePoint(hand,raw,b),hx=p.flip?b.w-1-hx0:hx0;
    const px=Math.round(p.x),py=Math.round(p.y),wx=px*S-b.ox+hx,wy=py*S-b.oy+hy;
    const r=baked?0:Math.ceil(Math.hypot(Math.max(pivot[0],ws.w-pivot[0]),Math.max(pivot[1],ws.h-pivot[1]))/S)+1;
    // Bound by the actual padded sprite and weapon, not the old 22x27 crop.
    const x=Math.max(0,Math.floor(Math.min(px-b.ox/S,wx/S-r))-frame.ox),y=Math.max(0,Math.floor(Math.min(py-b.oy/S,wy/S-r))-frame.oy);
    const x2=Math.min(frame.w,Math.ceil(Math.max(px+(b.w-b.ox)/S,wx/S+r+1))-frame.ox),y2=Math.min(frame.h,Math.ceil(Math.max(py+(b.h-b.oy)/S,wy/S+r+1))-frame.oy);
    const lw=x2-x,lh=y2-y;if(lw<=0||lh<=0)return false;
    if(!this.patch||this.patch.w!==lw*S||this.patch.h!==lh*S)this.patch=createFrame(lw*S,lh*S);
    else clearFrame(this.patch);
    const f=this.patch;f.ox=(frame.ox+x)*S;f.oy=(frame.oy+y)*S;
    drawCompiledSprite(f,b,px*S,py*S,{flip:p.flip,flash:p.hp>0&&p.flashT>0});
    const swordKey=!isMage&&!isAlch&&(weaponKey==='sword'||weaponKey==='paladin_sword');
    if(!baked)drawRotatedSprite(f,isMage?fadeWizardWeapon(w.sprite,pose?.visibility):w.sprite,wx,wy,w.pivot[0],w.pivot[1],pose?pose.angle:angle+(swordKey?1.65:0),{flip:p.flip});
    this.x=x;this.y=y;this.lw=lw;this.lh=lh;
    for(let j=0;j<lh;j++)for(let i=0;i<lw;i++){
      let proxy=0;const start=j*S*f.w+i*S;for(let dy=0;dy<S;dy++)for(let dx=0;dx<S;dx++){const c=f.color[start+dy*f.w+dx];if(c)proxy=c;}
      if(!proxy || (p.dashT>0 && ((x+i+y+j)&1)))continue;const idx=(y+j)*frame.w+x+i;
      const center=f.color[start+f.w+1];if(center)proxy=center;
      this.addCell(idx,start,frame.color[idx],proxy);frame.color[idx]=proxy;
      const glow=f.light[start+f.w+1];if(glow)frame.light[idx]=glow;
    }
    this.active=true;return true;
  }
  finish(frame,bg){
    if(!this.active){if(this.overlay&&this.overlay.style.display!=='none')this.overlay.style.display='none';return;}
    if(!this.overlay){const cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');Object.assign(cv.style,{position:'absolute',left:'0',top:'0',pointerEvents:'none',zIndex:'1',imageRendering:'pixelated'});this.base.parentElement.appendChild(cv);this.overlay=cv;}
    const cv=this.overlay,f=this.patch;
    // The canvas only grows: resizing it every frame (the patch changes size with each pose) was the main TV cost.
    // The patch sits in its top-left corner; the rest stays transparent.
    const cw=Math.max(cv.width,f.w),ch=Math.max(cv.height,f.h);
    if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;this.ctx=null;}
    if(!this.out||this.out.width!==cw||this.out.height!==ch){this.out=new ImageData(cw,ch);this.out32=new Uint32Array(this.out.data.buffer);}
    const out=this.out32;out.fill(0);
    for(let k=0;k<this.n;k++){const c=this.cells[k];
      // Later actor / fog / VFX changed the cell: preserve engine's final pixel & depth order.
      if(frame.color[c.idx]!==c.proxy)continue;
      const back=mixed(c.before,bg[c.idx],0),light=frame.light[c.idx],row=(c.start/f.w)|0,o=c.start+row*(cw-f.w);
      for(let dy=0;dy<S;dy++)for(let dx=0;dx<S;dx++){const i=c.start+dy*f.w+dx;out[o+dy*cw+dx]=mixed(f.color[i]||back,back,light);}
    }
    (this.ctx||(this.ctx=cv.getContext('2d'))).putImageData(this.out,0,0);
    if(!this.box){const r=this.base.getBoundingClientRect(),pr=this.base.parentElement.getBoundingClientRect(),s=Math.min(r.width/frame.w,r.height/frame.h);this.box={s,x:r.left-pr.left+(r.width-frame.w*s)/2,y:r.top-pr.top+(r.height-frame.h*s)/2};}
    // Style is written only when it changes
    const {s,x,y}=this.box,st=cv.style,w=`${cw/S*s}px`,h=`${ch/S*s}px`,tr=`translate(${x+this.x*s}px,${y+this.y*s}px)`;
    if(st.display!=='block')st.display='block';if(this._w!==w)st.width=this._w=w;if(this._h!==h)st.height=this._h=h;if(this._tr!==tr)st.transform=this._tr=tr;
  }
}

// Static high-resolution NPC artwork. Cached opaque cells, no weapon rotation or extra effects.
const npcArt = new Map();
if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
  for (const [id, w, h] of [['smith',78,90],['merchant',66,81],['elra',57,81],['mira',45,48],['garrick',72,83],['garrick_corpse',109,35]]) {
    load(`assets/sprites/${id}_hd.png`, im => {
      if (im.width !== w || im.height !== h) return;
      const sprite=scaleSprite(pixels(im,0,0,w,h),NPC_SCALE,S), cells=[];
      const sw=sprite.w,sh=sprite.h;
      for(let j=0;j<sh/S;j++) for(let i=0;i<sw/S;i++){
        const start=j*S*sw+i*S; let proxy=0;
        for(let dy=0;dy<S;dy++) for(let dx=0;dx<S;dx++){const c=sprite.color[start+dy*sw+dx];if(c)proxy=c;}
        if(proxy)cells.push({i,j,start,proxy:sprite.color[start+sw+1]||proxy});
      }
      npcArt.set(id,{sprite,cells});
    });
  }
}
export class NpcDetail extends PaladinDetail {
  constructor(canvas,id){super(canvas);this.id=id;}
  drawStatic(frame,n){
    const a=npcArt.get(this.id);if(!a||!this.base.parentElement)return false;
    this.patch=a.sprite;this.lw=a.sprite.w/S;this.lh=a.sprite.h/S;
    this.x=Math.round(n.x)-Math.floor(this.lw/2)-frame.ox;
    this.y=Math.round(n.y)-this.lh+2-frame.oy;
    if(this.x>=frame.w||this.y>=frame.h||this.x+this.lw<=0||this.y+this.lh<=0)return false;
    for(const c of a.cells){const x=this.x+c.i,y=this.y+c.j;if(x<0||y<0||x>=frame.w||y>=frame.h)continue;
      const idx=y*frame.w+x;this.addCell(idx,c.start,frame.color[idx],c.proxy);frame.color[idx]=c.proxy;
    }
    this.active=true;return true;
  }
  hide(){this.reset();if(this.overlay)this.overlay.style.display='none';}
}

// Vaelgor experimental multi-pose animation; one local patch, independent of the hero.
const vaelgorFrames=[];
let vaelgorRequested=false;
function requestVaelgor(){if(vaelgorRequested||typeof Image==='undefined'||typeof document==='undefined')return;vaelgorRequested=true;load('assets/sprites/vaelgor_anim_trial.png',im=>{
  if(im.width!==960||im.height!==141)return;
  for(let i=0;i<8;i++){const b=pixels(im,i*120,0,120,141);b.ox=60;b.oy=135;vaelgorFrames.push(b);}
});}
export class VaelgorDetail extends PaladinDetail {
  constructor(canvas){super(canvas);requestVaelgor();}
  get ready(){return vaelgorFrames.length===8;}
  drawBoss(frame,e,tint){
    if(vaelgorFrames.length!==8||!this.base.parentElement)return false;
    const px=Math.round(e.x),py=Math.round(e.y),v=e.vaelVisual||0;
    if(px-frame.ox < -48||px-frame.ox>frame.w+48||py-frame.oy < -30||py-frame.oy>frame.h+80)return false;
    let pose=0;
    if(v>0)pose=v>.98?3:v>.5?6:v>.27?4:5;
    else if(e.flashT>0)pose=7;
    else if(e.vaelMelee>0)pose=e.vaelMelee>.25?4:5;
    else if(e.vaelMoving&&!e.dormant)pose=1+(Math.floor((e.vaelWalk||0)*7)%2);
    const b=vaelgorFrames[pose],w=weapon('boss_great',true),hands=[[99,66],[72,82],[80,80],[40,48],[104,88],[98,99],[48,12],[108,73]];
    const hand=hands[pose],wx=px*S-b.ox+(e.flip?119-hand[0]:hand[0]),wy=py*S-b.oy+hand[1];
    const angle=[.30,.48,.50,-1.1,1.6,2.1,0,1.0][pose];
    const x=Math.max(0,px-46-frame.ox),y=Math.max(0,py-83-frame.oy),x2=Math.min(frame.w,px+47-frame.ox),y2=Math.min(frame.h,py+29-frame.oy);
    const lw=x2-x,lh=y2-y;if(lw<=0||lh<=0)return false;
    if(!this.patch||this.patch.w!==lw*S||this.patch.h!==lh*S)this.patch=createFrame(lw*S,lh*S);else clearFrame(this.patch);
    const f=this.patch;f.ox=(frame.ox+x)*S;f.oy=(frame.oy+y)*S;
    drawCompiledSprite(f,b,px*S,py*S,{flip:e.flip,flash:e.flashT>0,tint});
    if(w)drawRotatedSprite(f,w.sprite,wx,wy,w.pivot[0],w.pivot[1],angle,{flip:e.flip,flash:e.flashT>0,tint});
    this.x=x;this.y=y;this.lw=lw;this.lh=lh;
    for(let j=0;j<lh;j++)for(let i=0;i<lw;i++){
      const start=j*S*f.w+i*S;let proxy=0;for(let dy=0;dy<S;dy++)for(let dx=0;dx<S;dx++){const c=f.color[start+dy*f.w+dx];if(c)proxy=c;}
      if(!proxy)continue;const idx=(y+j)*frame.w+x+i;proxy=f.color[start+f.w+1]||proxy;this.addCell(idx,start,frame.color[idx],proxy);frame.color[idx]=proxy;const glow=f.light[start+f.w+1];if(glow)frame.light[idx]=glow;
    }
    this.active=true;return true;
  }
}
