// .16a Ground Loot — visual only. All dimensions are world pixels (480x270 buffer).
const CACHE = new WeakMap();
export function groundBounds(d) {
  if (d.type === 'gold') return [5, 5];
  if (d.type === 'hp_pot' || d.type === 'mp_pot') return [6, 8];
  if (d.type === 'quest') return [10, 10];
  if (d.type === 'page') return [9, 9];
  const icon = d.item?.dropIcon || d.item?.icon || '';
  if (icon === '051_ruby_ring') return [6, 7];
  if (icon === '009_blue_orb_staff') return [8, 10];
  if (d.item?.slot === 'relic') return [7, 8];
  if (d.item?.slot === 'weapon') return [9, 10];
  return [10, 10];
}
// Native integer raster. Area sampling avoids dropping thin diagonal edges. Pick a
// representative original palette color, rather than inventing blurry interpolated RGB.
// Alpha threshold applies to covered area; transparent cells stay transparent.
export function groundSprite(src, maxW, maxH) {
  if (!src || !src.w || !src.h) return src;
  if (src.w <= maxW && src.h <= maxH) return src;
  let variants = CACHE.get(src);
  if (!variants) CACHE.set(src, variants = new Map());
  const key = `${maxW}x${maxH}`;
  if (variants.has(key)) return variants.get(key);
  const scale = Math.min(maxW / src.w, maxH / src.h, 1);
  const w = Math.max(1, Math.round(src.w * scale)), h = Math.max(1, Math.round(src.h * scale));
  const color = new Uint32Array(w * h), light = new Uint32Array(w * h);
  const area = src.w / w * src.h / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = x * src.w / w, r = (x + 1) * src.w / w;
    const t = y * src.h / h, b = (y + 1) * src.h / h;
    let weight = 0, rr = 0, gg = 0, bb = 0, bestLight = 0, glowWeight = 0;
    const samples = [];
    for (let sy = Math.floor(t); sy < Math.ceil(b) && sy < src.h; sy++) {
      for (let sx = Math.floor(l); sx < Math.ceil(r) && sx < src.w; sx++) {
        const i = sy * src.w + sx, c = src.color[i];
        if (!c || !(c >>> 24)) continue;
        const a = (Math.min(r, sx + 1) - Math.max(l, sx)) * (Math.min(b, sy + 1) - Math.max(t, sy)) * (c >>> 24) / 255;
        if (a <= 0) continue;
        samples.push([c, a]); weight += a; rr += (c & 255) * a; gg += ((c >>> 8) & 255) * a; bb += ((c >>> 16) & 255) * a;
        if (src.light?.[i] && a > glowWeight) { bestLight = src.light[i]; glowWeight = a; }
      }
    }
    if (weight < area * .28 || !samples.length) continue;
    rr /= weight; gg /= weight; bb /= weight;
    let best = Infinity, chosen = 0;
    for (const [c, a] of samples) {
      const dist = ((c & 255) - rr)**2 + (((c >>> 8) & 255) - gg)**2 + (((c >>> 16) & 255) - bb)**2 - 2 * a;
      if (dist < best) { best = dist; chosen = c; }
    }
    color[y*w+x] = chosen;
    if (glowWeight >= area*.25) light[y*w+x] = bestLight;
  }
  // A very thin source should never disappear entirely.
  if (!color.some(Boolean)) {
    const first = src.color.find(Boolean);
    if (first) color[Math.floor(h/2)*w+Math.floor(w/2)] = first;
  }
  const result = { w, h, ox: w >> 1, oy: Math.max(0,h-2), color, light };
  variants.set(key, result); return result;
}
export function groundSource(d, icons, props) {
  if (d.type === 'gold') return icons['081_gold_coin'] || props.gold_coin;
  if (d.type === 'hp_pot') return icons['031_red_health_potion'] || props.hp_pot;
  if (d.type === 'mp_pot') return icons['032_blue_mana_potion'] || props.mp_pot;
  if (d.type === 'quest') return icons.quest_hammer || props.gear_drop;
  if (d.type === 'page') return icons.drop_journal_page || props.gear_drop;
  return icons[d.item?.dropIcon || d.item?.icon] || props.gear_drop;
}
export function drawGroundLoot(frame, paint, drops, low, icons, props, rarities, draw, hex) {
  for (const d of drops) {
    const [maxW,maxH] = groundBounds(d);
    const sprite = groundSprite(groundSource(d,icons,props),maxW,maxH);
    if (!sprite) continue;
    const yOff = Math.round(Math.sin(d.bob) * (d.type === 'gold' ? .65 : 1));
    const shadow = Math.max(4, Math.min(8,sprite.w - 1));
    paint.rect(d.x-shadow/2,d.y-1,shadow,2,hex('#08060c'),.6);
    if (d.type === 'quest' || d.type === 'page') { // Búa vàng, Garrick's journal: a gold beam
      const col = hex('#ffd23f');
      for (let h=2; h<40; h++) paint.dot(d.x,d.y-h,col,(1-h/40)*.6);
      if (!low) paint.glow(d.x,d.y-1,8,col,.35+.15*Math.sin(d.bob*1.6));
    } else if (d.type === 'gear') {
      const rar = rarities[d.item.rarity];
      const big = d.item.rarity === 'legendary' || d.item.rarity === 'unique';
      const fancy = big || d.item.rarity === 'rare';
      if (rar && fancy) {
        const auraCol = hex(rar.color), rr = big ? 8 : 6, spin = d.bob*.35;
        if (!low) paint.glow(d.x,d.y-1,big?10:8,auraCol,(.55+.25*Math.sin(d.bob*1.6))*.5);
        for (let a=0;a<Math.PI*2;a+=big?.3:.4) paint.dot(d.x+Math.cos(a+spin)*rr,d.y-1+Math.sin(a+spin)*rr*.42,auraCol,.85);
        const n=big?6:4;
        for (let k=0;k<n;k++) {
          const ph=(d.bob*.22+k/n)%1;
          paint.dot(d.x+Math.sin(k*2.399+d.x)*4,d.y-3-ph*18,k%2?hex('#ffffff'):auraCol,1-ph);
        }
      }
      // Preserve the original 34 px rarity beacon and all its colors.
      if (rar?.beam) {
        const beamCol=hex(rar.color);
        for (let h=2;h<34;h++) {
          const a=(1-h/34)*.55;
          paint.dot(d.x,d.y-h,beamCol,a);
          if (fancy&&!low) paint.glow(d.x,d.y-h,3,beamCol,a*.45);
        }
      }
    }
    draw(frame,sprite,d.x,d.y+yOff);
  }
}
