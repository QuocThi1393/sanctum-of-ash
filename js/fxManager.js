// Bridge to patch-gg/pixelfx: manages live VFX instances, frame rendering, telegraphs, & floating pixel text
import { createFrame, clearFrame, createFx, composite, painterFor } from "../pixelfx/core/fx.js";
import { hex } from "../pixelfx/core/color.js";

// Environment & Props
import * as campfireFx from "../pixelfx/fx/fire/campfire.js";
import * as torchFx from "../pixelfx/fx/fire/torch.js";
import * as brazierFx from "../pixelfx/fx/fire/brazier.js";
import * as portalFx from "../pixelfx/fx/arcane/portal.js";
import * as chestOpenFx from "../pixelfx/fx/pickups/chest-open.js";
import * as collectBurstFx from "../pixelfx/fx/pickups/collect-burst.js";

// Class & Combat VFX
import * as swordSlashFx from "../pixelfx/fx/melee/sword-slash.js";
import * as spinSlashFx from "../pixelfx/fx/melee/spin-slash.js";
import * as heavyCleaveFx from "../pixelfx/fx/melee/heavy-cleave.js";
import * as hitSparkFx from "../pixelfx/fx/impacts/hit-spark.js";
import * as critHitFx from "../pixelfx/fx/impacts/crit-hit.js";
import * as shieldBlockFx from "../pixelfx/fx/impacts/shield-block.js";

import * as fireballFx from "../pixelfx/fx/fire/fireball.js";
import * as smallExplosionFx from "../pixelfx/fx/explosions/small-explosion.js";
import * as fireRingFx from "../pixelfx/fx/fire/fire-ring.js";
import * as flamePillarFx from "../pixelfx/fx/fire/flame-pillar.js";
import * as meteorFx from "../pixelfx/fx/fire/meteor.js";

import * as frostNovaFx from "../pixelfx/fx/ice/frost-nova.js";
import * as iceSpikesFx from "../pixelfx/fx/ice/ice-spikes.js";

import * as lightningStrikeFx from "../pixelfx/fx/lightning/lightning-strike.js";
import * as thunderclapFx from "../pixelfx/fx/lightning/thunderclap.js";
import * as zapHitFx from "../pixelfx/fx/lightning/zap-hit.js";

import * as blinkInFx from "../pixelfx/fx/arcane/blink-in.js";
import * as blinkOutFx from "../pixelfx/fx/arcane/blink-out.js";
import * as magicCircleFx from "../pixelfx/fx/arcane/magic-circle-cast.js";
import * as manaBurstFx from "../pixelfx/fx/arcane/mana-burst.js";

import * as smiteFx from "../pixelfx/fx/holy/smite.js";
import * as healAoeFx from "../pixelfx/fx/holy/heal-aoe.js";
import * as holyPillarFx from "../pixelfx/fx/holy/holy-pillar.js";
import * as divineShieldFx from "../pixelfx/fx/holy/divine-shield.js";

import * as acidSplashFx from "../pixelfx/fx/nature/acid-splash.js";
import * as poisonCloudFx from "../pixelfx/fx/nature/poison-cloud.js";
import * as healingBloomFx from "../pixelfx/fx/nature/healing-bloom.js";
import * as barrelExplosionFx from "../pixelfx/fx/explosions/barrel-explosion.js";
import * as smokeBombFx from "../pixelfx/fx/explosions/smoke-bomb.js";

import * as darkExplosionFx from "../pixelfx/fx/shadow/dark-explosion.js";
import * as hexSigilFx from "../pixelfx/fx/shadow/hex-sigil.js";
import * as poofFx from "../pixelfx/fx/spawn/poof.js";
import * as dissolveBurnFx from "../pixelfx/fx/spawn/dissolve-burn.js";

export const FX_LIB = {
  campfire: campfireFx,
  torch: torchFx,
  brazier: brazierFx,
  portal: portalFx,
  chestOpen: chestOpenFx,
  collectBurst: collectBurstFx,

  swordSlash: swordSlashFx,
  spinSlash: spinSlashFx,
  heavyCleave: heavyCleaveFx,
  hitSpark: hitSparkFx,
  critHit: critHitFx,
  shieldBlock: shieldBlockFx,

  fireball: fireballFx,
  smallExplosion: smallExplosionFx,
  fireRing: fireRingFx,
  flamePillar: flamePillarFx,
  meteor: meteorFx,

  frostNova: frostNovaFx,
  iceSpikes: iceSpikesFx,

  lightningStrike: lightningStrikeFx,
  thunderclap: thunderclapFx,
  zapHit: zapHitFx,

  blinkIn: blinkInFx,
  blinkOut: blinkOutFx,
  magicCircle: magicCircleFx,
  manaBurst: manaBurstFx,

  smite: smiteFx,
  healAoe: healAoeFx,
  holyPillar: holyPillarFx,
  divineShield: divineShieldFx,

  acidSplash: acidSplashFx,
  poisonCloud: poisonCloudFx,
  healingBloom: healingBloomFx,
  barrelExplosion: barrelExplosionFx,
  smokeBomb: smokeBombFx,

  darkExplosion: darkExplosionFx,
  hexSigil: hexSigilFx,
  poof: poofFx,
  dissolveBurn: dissolveBurnFx,
};

// Looping ambient effects (torches, braziers, the campfire, portals) only depend on time. Each kind is drawn
// once per animation frame into a small cache and copied after that, which costs far less on a slow TV
// than drawing it pixel by pixel again every frame. The copy is pixel-for-pixel the same picture.
const CACHE_FPS = 20;
const CACHE_MARGIN = 24;

// Low graphics mode: wall torches and braziers are not drawn, small hit sparks are skipped, fewer effects at once
const MINOR_LOOPS = new Set([torchFx, brazierFx]);
const MINOR_HITS = new Set([hitSparkFx, critHitFx]);

function cacheable(mod) {
  const m = mod.meta;
  return !!(m && m.loop && m.size && m.origin && !mod.create && !mod.update);
}

// Keep only the box that holds pixels
function cropFrame(fr) {
  let x0 = fr.w, y0 = fr.h, x1 = -1, y1 = -1;
  for (let y = 0; y < fr.h; y++) {
    for (let x = 0; x < fr.w; x++) {
      const i = y * fr.w + x;
      if (fr.color[i] || fr.light[i]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return { w: 0 };
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const color = new Uint32Array(w * h), light = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    color.set(fr.color.subarray((y0 + y) * fr.w + x0, (y0 + y) * fr.w + x0 + w), y * w);
    light.set(fr.light.subarray((y0 + y) * fr.w + x0, (y0 + y) * fr.w + x0 + w), y * w);
  }
  return { x0, y0, w, h, color, light };
}

class LoopCache {
  constructor(mod, opts) {
    const m = mod.meta;
    this.mod = mod;
    this.D = m.duration || 1;
    this.n = Math.max(1, Math.round(this.D * CACHE_FPS));
    this.w = m.size[0] + CACHE_MARGIN * 2;
    this.h = m.size[1] + CACHE_MARGIN * 2;
    this.cx = m.origin[0] + CACHE_MARGIN;
    this.cy = m.origin[1] + CACHE_MARGIN;
    this.opts = { ...opts, x: this.cx, y: this.cy };
    this.frames = { back: [], front: [] };
    this.warmAt = 0;
  }

  // Draw one not-yet-cached frame (called once per game frame, so the cache fills without a hitch)
  warm() {
    if (this.warmAt >= this.n * 2) return;
    const layer = this.warmAt < this.n ? "front" : "back";
    this.get(layer, this.warmAt % this.n);
    this.warmAt++;
  }

  get(layer, i) {
    let f = this.frames[layer][i];
    if (!f) {
      const fr = createFrame(this.w, this.h, 0, 0);
      const inst = createFx(this.mod, this.opts);
      inst.update((i + 0.5) / CACHE_FPS);
      inst.draw(fr, layer);
      f = this.frames[layer][i] = cropFrame(fr);
    }
    return f;
  }

  // Copy the frame for time t onto `dst` with the effect's origin at world (x, y)
  draw(dst, layer, t, x, y) {
    const i = Math.floor((((t % this.D) + this.D) % this.D) * CACHE_FPS) % this.n;
    const f = this.get(layer, i);
    if (!f.w) return;
    const W = dst.w, H = dst.h, C = dst.color, L = dst.light;
    const bx = Math.round(x) - this.cx + f.x0 - (dst.ox | 0), by = Math.round(y) - this.cy + f.y0 - (dst.oy | 0);
    const xs = Math.max(0, -bx), xe = Math.min(f.w, W - bx);
    const ys = Math.max(0, -by), ye = Math.min(f.h, H - by);
    for (let yy = ys; yy < ye; yy++) {
      let si = yy * f.w + xs, di = (by + yy) * W + bx + xs;
      for (let xx = xs; xx < xe; xx++, si++, di++) {
        const c = f.color[si];
        if (c) {
          const a8 = c >>> 24;
          if (a8 === 255) C[di] = c;
          else {
            // translucent smoke: the same blend the painter uses
            const d = C[di], a = a8 / 255, da = (d >>> 24) / 255, oa = a + da * (1 - a), k = a / oa;
            const r = ((c & 255) * k + (d & 255) * (1 - k)) & 255;
            const g = (((c >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k)) & 255;
            const b = (((c >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k)) & 255;
            C[di] = (((oa * 255) & 255) << 24) | (b << 16) | (g << 8) | r;
          }
        }
        const l = f.light[si];
        if (l) {
          const d = L[di];
          const r = Math.min(255, (d & 255) + (l & 255));
          const g = Math.min(255, ((d >>> 8) & 255) + ((l >>> 8) & 255));
          const b = Math.min(255, ((d >>> 16) & 255) + ((l >>> 16) & 255));
          L[di] = (255 << 24) | (b << 16) | (g << 8) | r;
        }
      }
    }
  }
}

const BEAM_CORE = hex("#ffffff"), BEAM_MID = hex("#ffd060"), BEAM_OUT = hex("#ff5a1e"); // boss beams

export class FxManager {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.frame = createFrame(w, h, 0, 0);
    this.imgData = new ImageData(w, h);
    this.out32 = new Uint32Array(this.imgData.data.buffer); // one write per pixel instead of four
    this.bgSlice = new Uint32Array(w * h);
    this.ambient = [];   // looping world FX (campfire, torches, portal)
    this.dynamic = [];   // transient combat FX
    this.floaters = [];  // floating pixel text (damage, crit, level up)
    this.telegraphs = []; // ground warning circles for boss attacks
    this.loopCaches = new Map(); // one LoopCache per ambient kind and palette
    this.low = false;            // low graphics mode (set from Settings)
  }

  clearWorld() {
    this.ambient = [];
    this.loopCaches.clear();
    this.dynamic = [];
    this.floaters = [];
    this.telegraphs = [];
  }

  addAmbient(mod, opts) {
    const inst = createFx(mod, opts);
    const entry = { inst, opts, minor: MINOR_LOOPS.has(mod) };
    if (cacheable(mod)) {
      const key = `${mod.meta.name}|${JSON.stringify(opts.palette || null)}|${opts.light ?? 1}`;
      if (!this.loopCaches.has(key)) this.loopCaches.set(key, new LoopCache(mod, opts));
      entry.cache = this.loopCaches.get(key);
      // torches of one kind share a cache; a phase offset keeps them from flickering in step
      entry.phase = ((opts.seed ?? 0) * 0.618 + (opts.x ?? 0) * 0.0137 + (opts.y ?? 0) * 0.0071) % mod.meta.duration;
    }
    this.ambient.push(entry);
    return inst;
  }

  spawn(mod, opts = {}, maxDuration = 2.0, keep = false) {
    if (!mod) return null;
    if (this.low && MINOR_HITS.has(mod)) return null;
    // Cap dynamic pixelfx instances to maintain smooth 60fps; an effect that rides a projectile is kept
    if (this.dynamic.length >= (this.low ? 6 : 16)) {
      const old = this.dynamic.findIndex((d) => !d.keep);
      this.dynamic.splice(old < 0 ? 0 : old, 1);
    }
    const inst = createFx(mod, { seed: ((Math.random() * 9999) | 0) + 1, ...opts });
    this.dynamic.push({ inst, age: 0, maxDuration, keep });
    return inst;
  }

  addText(x, y, text, color = "#ffffff", big = false) {
    this.floaters.push({
      x,
      y,
      vy: big ? -22 : -18,
      text: String(text),
      color: hex(color),
      life: big ? 1.5 : 0.9,
      maxLife: big ? 1.5 : 0.9,
      big,
    });
  }

  addTelegraph(x, y, radius, duration, color = "#ff3848") {
    this.telegraphs.push({ x, y, radius, t: 0, duration, color: hex(color) });
  }

  // A straight warning lane for a boss beam: its edges in the warning colour, filling out from the caster as it charges
  addBeamTelegraph(x, y, ang, len, width, duration, color = "#ff3848") {
    this.telegraphs.push({ x, y, ang, len, width, t: 0, duration, color: hex(color), beam: true });
  }

  // The beam itself, for a moment: a white-hot core in a sheath of fire
  addBeam(x, y, ang, len, width, duration) {
    this.telegraphs.push({ x, y, ang, len, width, t: 0, duration, beam: true, blast: true });
  }

  update(dt, camX, camY) {
    // Only update ambient effects near the viewport for speed
    const pad = 140;
    for (const a of this.ambient) {
      if (this.low && a.minor) continue;
      const { x, y } = a.opts;
      if (x >= camX - pad && x <= camX + this.w + pad && y >= camY - pad && y <= camY + this.h + pad) {
        a.inst.update(dt);
      }
    }

    for (const c of this.loopCaches.values()) if (!(this.low && MINOR_LOOPS.has(c.mod))) c.warm();

    for (let i = this.dynamic.length - 1; i >= 0; i--) {
      const item = this.dynamic[i];
      item.age += dt;
      if (item.maxDuration && item.age >= item.maxDuration) {
        item.inst.stop();
      }
      item.inst.update(dt);
      if (item.inst.done()) {
        this.dynamic.splice(i, 1);
      }
    }

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.y += f.vy * dt;
      f.vy *= 0.94;
      f.life -= dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }

    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      tg.t += dt;
      if (tg.t >= tg.duration) this.telegraphs.splice(i, 1);
    }
  }

  beginFrame(camX, camY, mapPixels, mapW, mapH) {
    this.frame.ox = camX | 0;
    this.frame.oy = camY | 0;
    clearFrame(this.frame);

    // Slice visible background into bgSlice
    const sx = Math.max(0, Math.min(mapW - this.w, this.frame.ox));
    const sy = Math.max(0, Math.min(mapH - this.h, this.frame.oy));
    for (let y = 0; y < this.h; y++) {
      const srcStart = (sy + y) * mapW + sx;
      this.bgSlice.set(mapPixels.subarray(srcStart, srcStart + this.w), y * this.w);
    }
  }

  drawGroundTelegraphs() {
    if (!this.telegraphs.length) return;
    const p = painterFor(this.frame);
    for (const tg of this.telegraphs) {
      const u = Math.min(1, tg.t / tg.duration);
      if (tg.beam) {
        const c = Math.cos(tg.ang), s = Math.sin(tg.ang), hw = tg.width / 2;
        p.place(tg.x, tg.y);
        if (tg.blast) {
          const a = 1 - u * 0.8;
          for (let d = 0; d <= tg.len; d += 1) {
            for (let k = -hw; k <= hw; k += 1) {
              const e = Math.abs(k) / hw, col = e < 0.3 ? BEAM_CORE : e < 0.65 ? BEAM_MID : BEAM_OUT;
              p.dot(c * d - s * k, s * d + c * k, col, a);
            }
          }
        } else {
          for (let d = 0; d <= tg.len; d += 3) {
            p.dot(c * d - s * hw, s * d + c * hw, tg.color, 0.85);
            p.dot(c * d + s * hw, s * d - c * hw, tg.color, 0.85);
          }
          for (let k = -hw; k <= hw; k += 2) p.dot(c * tg.len - s * k, s * tg.len + c * k, tg.color, 0.85);
          for (let d = 0; d <= tg.len * u; d += 3) for (let k = 2 - hw; k <= hw - 2; k += 3) p.dot(c * d - s * k, s * d + c * k, tg.color, 0.35);
        }
        continue;
      }
      const r = tg.radius;
      const fillR = r * u;
      p.place(tg.x, tg.y);
      // Isometric ellipse warning ring
      for (let a = 0; a < Math.PI * 2; a += 0.14) {
        p.dot(Math.cos(a) * r, Math.sin(a) * r * 0.58, tg.color, 0.85);
        if (fillR > 2) {
          p.dot(Math.cos(a) * fillR, Math.sin(a) * fillR * 0.58, 0xffffffff, 0.45);
        }
      }
    }
  }

  drawLayer(layer) {
    const pad = 160;
    const ox = this.frame.ox, oy = this.frame.oy;
    for (const a of this.ambient) {
      if (this.low && a.minor) continue;
      const { x, y } = a.opts;
      if (x >= ox - pad && x <= ox + this.w + pad && y >= oy - pad && y <= oy + this.h + pad) {
        if (a.cache) a.cache.draw(this.frame, layer, a.inst.t + a.phase, x, y);
        else a.inst.draw(this.frame, layer);
      }
    }
    for (const item of this.dynamic) {
      item.inst.draw(this.frame, layer);
    }
  }

  drawFloaters() {
    if (!this.floaters.length) return;
    const p = painterFor(this.frame);
    p.place(0, 0);
    for (const f of this.floaters) {
      const alpha = Math.min(1, (f.life / f.maxLife) * 1.6);
      p.fade = alpha;
      p.text(f.text.toUpperCase(), f.x, f.y, f.color, {
        align: "center",
        font: f.big ? "big" : "mini",
        outline: 0xff0d0a14,
      });
    }
  }

  // Same result as pixelfx's composite() over the map, written as whole pixels, with a fast path for the
  // many pixels that only show the map
  endFrame(ctx) {
    const f = this.frame, n = f.w * f.h, C = f.color, L = f.light, bg = this.bgSlice, out = this.out32;
    for (let i = 0; i < n; i++) {
      const c = C[i], l = L[i] & 0xffffff, ca = c >>> 24;
      let r, g, b;
      if (ca === 0) {
        if (!l) {
          out[i] = bg[i] | 0xff000000;
          continue;
        }
        const k = bg[i];
        r = k & 255; g = (k >>> 8) & 255; b = (k >>> 16) & 255;
      } else if (ca === 255) {
        r = c & 255; g = (c >>> 8) & 255; b = (c >>> 16) & 255;
      } else {
        const k = bg[i], a = ca / 255;
        r = ((c & 255) * a + (k & 255) * (1 - a) + 0.5) | 0;
        g = (((c >>> 8) & 255) * a + ((k >>> 8) & 255) * (1 - a) + 0.5) | 0;
        b = (((c >>> 16) & 255) * a + ((k >>> 16) & 255) * (1 - a) + 0.5) | 0;
      }
      if (l) {
        r = Math.min(255, r + (l & 255));
        g = Math.min(255, g + ((l >>> 8) & 255));
        b = Math.min(255, b + ((l >>> 16) & 255));
      }
      out[i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
    ctx.putImageData(this.imgData, 0, 0);
  }
}
