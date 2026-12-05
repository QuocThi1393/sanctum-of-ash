// Pre-rendered pixel effects from Pixel VFX Codex (MIT, see assets/vfx/LICENSE.txt).
// Each clip is a PNG strip of equal frames; (ax, ay) is the ground point the effect is centred on.
// "ground" clips draw under the characters, "top" clips over them.
import { drawCompiledSprite } from "./sprites.js";

export const VFX_CLIPS = {
  heal_field: { fw: 142, fh: 138, n: 20, fps: 12, ax: 71, ay: 100, layer: "ground" },
  frost_field: { fw: 240, fh: 150, n: 12, fps: 12, ax: 128, ay: 86, layer: "ground" },
  thunder_strike: { fw: 78, fh: 105, n: 10, fps: 12, ax: 39, ay: 84, layer: "top" },
  venom_pool: { fw: 205, fh: 168, n: 22, fps: 12, ax: 86, ay: 108, layer: "ground" },
};

const FRAMES = {};

export function loadVfx() {
  for (const [name, c] of Object.entries(VFX_CLIPS)) {
    if (FRAMES[name] !== undefined) continue;
    FRAMES[name] = null;
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = img.width;
      cv.height = img.height;
      const g = cv.getContext("2d");
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, img.width, img.height).data;
      const list = [];
      for (let f = 0; f < c.n; f++) {
        const color = new Uint32Array(c.fw * c.fh);
        const light = new Uint32Array(c.fw * c.fh);
        for (let y = 0; y < c.fh; y++) {
          for (let x = 0; x < c.fw; x++) {
            const si = (y * img.width + f * c.fw + x) * 4;
            if (d[si + 3] < 128) continue;
            const r = d[si], gr = d[si + 1], b = d[si + 2];
            const col = ((255 << 24) | (b << 16) | (gr << 8) | r) >>> 0;
            color[y * c.fw + x] = col;
            if (r * 0.3 + gr * 0.59 + b * 0.11 > 170) light[y * c.fw + x] = col; // bright pixels glow
          }
        }
        list.push({ w: c.fw, h: c.fh, ox: c.ax, oy: c.ay, color, light });
      }
      FRAMES[name] = list;
    };
    img.src = `assets/vfx/${name}.png`;
  }
}

export class VfxPlayer {
  constructor() {
    this.list = [];
  }
  // opts.delay: seconds before the clip starts
  play(name, x, y, opts = {}) {
    if (!VFX_CLIPS[name]) return;
    this.list.push({ name, x, y, t: -(opts.delay || 0) });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const v = this.list[i];
      v.t += dt;
      const c = VFX_CLIPS[v.name];
      if (v.t >= c.n / c.fps) this.list.splice(i, 1);
    }
  }
  draw(frame, layer) {
    for (const v of this.list) {
      const c = VFX_CLIPS[v.name];
      const frames = FRAMES[v.name];
      if (c.layer !== layer || v.t < 0 || !frames) continue;
      drawCompiledSprite(frame, frames[Math.min(c.n - 1, Math.floor(v.t * c.fps))], v.x, v.y);
    }
  }
  clear() {
    this.list.length = 0;
  }
}
