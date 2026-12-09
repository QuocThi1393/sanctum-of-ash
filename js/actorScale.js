// Visual scale only. Rasterize once; never use fractional scale in drawCompiledSprite.
export const HERO_SCALE = 1.2, NPC_SCALE = 1.2, BOSS_SCALE = 1.1;
const cache = new WeakMap();
export function scaleSprite(src, factor, quantum=1) {
  if (factor===1) return src;
  let variants=cache.get(src);if(!variants)cache.set(src,variants=new Map());
  const key=`${factor}/${quantum}`;if(variants.has(key))return variants.get(key);
  const w=Math.max(quantum,Math.round(src.w*factor/quantum)*quantum),h=Math.max(quantum,Math.round(src.h*factor/quantum)*quantum);
  const color=new Uint32Array(w*h),light=new Uint32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=Math.min(src.h-1,Math.floor((y+.5)*src.h/h))*src.w+Math.min(src.w-1,Math.floor((x+.5)*src.w/w));
    color[y*w+x]=src.color[j];light[y*w+x]=src.light?.[j]||0;
  }
  const out={w,h,ox:Math.round(src.ox*w/src.w),oy:Math.round(src.oy*h/src.h),color,light};
  variants.set(key,out);return out;
}
export function scalePoint(p,src,dst){return [Math.round(p[0]*dst.w/src.w),Math.round(p[1]*dst.h/src.h)];}
// Existing native Boss loader emits opaque (x-anchor,y-anchor,color) triples.
// Rebuild a contiguous raster once, then compile the scaled opaque cells.
export function scaleNativeCells(cells,w,h,ax,ay,factor=BOSS_SCALE){
  const color=new Uint32Array(w*h);
  for(let i=0;i<cells.length;i+=3)color[(cells[i+1]+ay)*w+cells[i]+ax]=cells[i+2];
  const s=scaleSprite({w,h,ox:ax,oy:ay,color},factor),out=[];
  for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++){const c=s.color[y*s.w+x];if(c)out.push(x-s.ox,y-s.oy,c);}
  return Int32Array.from(out);
}
