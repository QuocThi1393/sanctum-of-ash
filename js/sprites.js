import { hex } from "../pixelfx/core/color.js";

// Compile ASCII pixel matrix into Uint32Array color + additive light buffers
export function compileSprite(rows, palette, glowKeys = "") {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const color = new Uint32Array(w * h);
  const light = new Uint32Array(w * h);
  const pal = {};
  for (const [k, v] of Object.entries(palette)) {
    pal[k] = hex(v) >>> 0;
  }
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      const c = pal[ch];
      if (!c) continue;
      const idx = y * w + x;
      color[idx] = c;
      if (glowKeys.includes(ch)) light[idx] = c;
    }
  }
  return { w, h, ox: (w / 2) | 0, oy: h - 2, color, light };
}

export function compileAnim(framesRows, palette, glowKeys = "") {
  return framesRows.map((rows) => compileSprite(rows, palette, glowKeys));
}

export function drawCompiledSprite(frame, sprOrFrames, wx, wy, { flip = false, flash = false, tint = 0, scale = 1, alpha = 1, animIdx = 0 } = {}) {
  const spr = Array.isArray(sprOrFrames) ? sprOrFrames[animIdx % sprOrFrames.length] : sprOrFrames;
  const fx0 = Math.round(wx) - spr.ox * scale - (frame.ox | 0);
  const fy0 = Math.round(wy) - spr.oy * scale - (frame.oy | 0);
  const W = frame.w, H = frame.h;
  const C = frame.color, L = frame.light;
  const WHITE = 0xffffffff;

  for (let sy = 0; sy < spr.h; sy++) {
    for (let sx = 0; sx < spr.w; sx++) {
      const srcX = flip ? spr.w - 1 - sx : sx;
      const idx = sy * spr.w + srcX;
      let col = spr.color[idx];
      if (!col) continue;
      if (flash) col = WHITE;
      else if (tint) {
        const r = (((col & 255) + (tint & 255)) >> 1) & 255;
        const g = ((((col >>> 8) & 255) + ((tint >>> 8) & 255)) >> 1) & 255;
        const b = ((((col >>> 16) & 255) + ((tint >>> 16) & 255)) >> 1) & 255;
        col = (255 << 24) | (b << 16) | (g << 8) | r;
      }
      const glw = spr.light[idx];
      for (let dy = 0; dy < scale; dy++) {
        const py = fy0 + sy * scale + dy;
        if (py < 0 || py >= H) continue;
        for (let dx = 0; dx < scale; dx++) {
          const px = fx0 + sx * scale + dx;
          if (px < 0 || px >= W) continue;
          if (alpha < 1 && ((px + py) & 1)) continue;
          const di = py * W + px;
          C[di] = col;
          if (glw) L[di] = glw;
        }
      }
    }
  }
}

// Draw a sprite rotated by `ang` around its pivot (px, py inside the sprite), with the pivot placed at world
// (wx, wy). `flip` mirrors it left-right around the pivot. Nearest-pixel sampling keeps the pixel-art look.
export function drawRotatedSprite(frame, spr, wx, wy, pivX, pivY, ang, { flip = false, flash = false, tint = 0, alpha = 1 } = {}) {
  const W = frame.w, H = frame.h;
  const C = frame.color, L = frame.light;
  const cx = Math.round(wx) - (frame.ox | 0);
  const cy = Math.round(wy) - (frame.oy | 0);
  const R = Math.ceil(Math.hypot(Math.max(pivX, spr.w - pivX), Math.max(pivY, spr.h - pivY))) + 1;
  const cs = Math.cos(ang), sn = Math.sin(ang);
  for (let dy = -R; dy <= R; dy++) {
    const py = cy + dy;
    if (py < 0 || py >= H) continue;
    for (let dx = -R; dx <= R; dx++) {
      const px = cx + dx;
      if (px < 0 || px >= W) continue;
      if (alpha < 1 && ((px + py) & 1)) continue;
      const ddx = flip ? -dx : dx;
      const sx = Math.floor(ddx * cs + dy * sn + pivX + 0.5);
      const sy = Math.floor(-ddx * sn + dy * cs + pivY + 0.5);
      if (sx < 0 || sy < 0 || sx >= spr.w || sy >= spr.h) continue;
      const si = sy * spr.w + sx;
      let col = spr.color[si];
      if (!col) continue;
      if (flash) col = 0xffffffff;
      else if (tint) {
        const r = (((col & 255) + (tint & 255)) >> 1) & 255;
        const g = ((((col >>> 8) & 255) + ((tint >>> 8) & 255)) >> 1) & 255;
        const b = ((((col >>> 16) & 255) + ((tint >>> 16) & 255)) >> 1) & 255;
        col = (255 << 24) | (b << 16) | (g << 8) | r;
      }
      const di = py * W + px;
      C[di] = col;
      if (spr.light[si]) L[di] = spr.light[si];
    }
  }
}

// Weapon swing angle for an attack that is `t` (0..1) of the way through: wind up, slash, settle back.
export function swingAngle(t) {
  const e = Math.max(0, Math.min(1, t)) * 420;
  if (e < 80) return -0.9 * (e / 80);
  if (e < 200) return -0.9 + 2.8 * ((e - 80) / 120);
  return 1.9 * (1 - (e - 200) / 220);
}

// Draw a held weapon at the hand point of a body sprite that was drawn with drawCompiledSprite at (wx, wy).
export function drawHeldWeapon(frame, bodySpr, hand, wx, wy, weaponKey, ang, opts = {}) {
  if (weaponKey === "sword" && HERO_SPRITES.paladin.includes(bodySpr)) weaponKey = "paladin_sword";
  const w = WEAPON_SPRITES[weaponKey];
  const piv = WEAPON_PIVOT[weaponKey];
  if (!w || !piv) return;
  const flip = !!opts.flip;
  const hx = flip ? bodySpr.w - 1 - hand[0] : hand[0];
  const x = Math.round(wx) - bodySpr.ox + hx;
  const y = Math.round(wy) - bodySpr.oy + hand[1] + (opts.yOff || 0);
  drawRotatedSprite(frame, w, x, y, piv[0], piv[1], ang, opts);
}

// Small item pictures for ground drops, made from PNG files in assets/icons/drop/ once they load.
export const DROP_ICONS = {};
export function loadDropIcons(names) {
  for (const name of names) {
    if (DROP_ICONS[name] !== undefined) continue;
    DROP_ICONS[name] = null;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, img.width, img.height).data;
      const color = new Uint32Array(img.width * img.height);
      for (let i = 0; i < color.length; i++) {
        if (d[i * 4 + 3] < 128) continue;
        color[i] = (255 << 24) | (d[i * 4 + 2] << 16) | (d[i * 4 + 1] << 8) | d[i * 4];
      }
      DROP_ICONS[name] = { w: img.width, h: img.height, ox: (img.width / 2) | 0, oy: img.height - 2, color, light: new Uint32Array(color.length) };
    };
    img.src = `assets/icons/drop/${name}.png`;
  }
}

// ============================================================================
// HEROES, MONSTERS & BOSSES — chibi redraw (bold outline, 2-frame idle bob).
// Weapons are separate sprites held at the hand point, so they can swing.
// ============================================================================

const MAGE_PAL = {"k": "#1b1526","h": "#9a6ae0","d": "#3e2273","e": "#6a3bb5","j": "#ffd84a","g": "#c48a1c","n": "#ffd8b0","a": "#241a33","p": "#ffffff","m": "#ff9db0","o": "#eef1f8","f": "#d23d55","l": "#b6bccb","c": "#7a1a33","i": "#e7a47e","b": "#432818"};
const MAGE_F0 = [
  "......................",
  "..............kk......",
  ".............khdk.....",
  "............khedk.....",
  "...........kheedk.....",
  "..........kheeedk.....",
  ".........kheeeeddk....",
  "........kheeeeeedk....",
  ".......kheeeeeeeddk...",
  ".....kkjjjjjjjjjjgkk..",
  "...kkheeeeeeeeeeeeddk.",
  "....kkkkkkkkkkkkkkkk..",
  "......knnnnnnnnnnk....",
  "......knnapnnnapnk....",
  "......knnaannnaank....",
  "......knmoooooomnk....",
  ".....kfoooooooooofk...",
  "....kffkoooooooolkfk..",
  "...kffffkooloollkffk..",
  "...kffjffkkollkkfkkk..",
  "...kffjffffkkkffknnk..",
  "...kcfjfffffffffkiik..",
  "...kccjcccccccccckk...",
  "....kkkkkkkkkkkkkk....",
  "......kbbk...kbbk.....",
  "......kkkk...kkkk.....",
];
const MAGE_F1 = [
  "......................",
  "......................",
  "..............kk......",
  ".............khdk.....",
  "............khedk.....",
  "...........kheedk.....",
  "..........kheeedk.....",
  ".........kheeeeddk....",
  "........kheeeeeedk....",
  ".......kheeeeeeeddk...",
  ".....kkjjjjjjjjjjgkk..",
  "...kkheeeeeeeeeeeeddk.",
  "....kkkkkkkkkkkkkkkk..",
  "......knnnnnnnnnnk....",
  "......knnapnnnapnk....",
  "......knnaannnaank....",
  "......knmoooooomnk....",
  ".....kfoooooooooofk...",
  "....kffkoooooooolkfk..",
  "...kffffkooloollkffk..",
  "...kffjffkkollkkfkkk..",
  "...kffjffffkkkffknnk..",
  "...kcfjfffffffffkiik..",
  "...kccjcccccccccckk...",
  "....kkkkkkkkkkkkkk....",
  "......kkkk...kkkk.....",
];

const PALADIN_PAL = {"a": "#461320", "b": "#302333", "c": "#15101b", "d": "#704019", "e": "#82182d", "f": "#77748e", "g": "#97573b", "h": "#514d65", "i": "#ca8962", "j": "#4a374b", "k": "#bc2038", "l": "#a4a6bc", "m": "#a56c2b", "n": "#f6bd91", "o": "#ced0dd", "p": "#e2a743", "q": "#f3f0ed", "r": "#ffe0b6", "s": "#ed394a"};
const PALADIN_F0 = [
  "......................",
  ".......aeea...........",
  "......ekskka..........",
  ".....akkaaec..........",
  ".....ekeachol.........",
  ".....eeabfooof........",
  ".....eeaflqqllh.......",
  "...caeabffllnrib......",
  "....ac.jgflnoofb......",
  ".......bgghajfh.......",
  "........hhficih.......",
  "........bbfinnj.......",
  "......cfoiaedadb......",
  "......bflfpdkemj......",
  "......dmigdioljdgnm...",
  "......cbhcjmnibpgged..",
  "......bfjcbgllbmkigd..",
  ".....adigcgdgmcmmpid..",
  "....aeblfchgggcmemed..",
  "...akebflhlinijddgea..",
  "..ckkaabjfndnidamed...",
  "..akkaaaadjcnnbcdmd...",
  "..dkeaaahobcnrhh.a....",
  "...mdaabffbcgghb......",
  "...da..bih..cjic......",
  ".......jfj..cdhfj.....",
  "......cbhb..ccbjb.....",
];
const PALADIN_F1 = [
  "......................",
  "......................",
  ".......aeea...........",
  "......ekskka..........",
  ".....akkaaec..........",
  ".....ekeachol.........",
  ".....eeabfooof........",
  ".....eeaflqqllh.......",
  "...caeabffllnrib......",
  "....ac.jgflnoofb......",
  ".......bgghajfh.......",
  "........hhficih.......",
  "........bbfinnj.......",
  "......cfoiaedadb......",
  "......bflfpdkemj......",
  "......dmigdioljdgnm...",
  "......cbhcjmnibpgged..",
  "......bfjcbgllbmkigd..",
  ".....adigcgdgmcmmpid..",
  "....aeblfchgggcmemed..",
  "...akebflhlinijddgea..",
  "..ckkaabjfndnidamed...",
  "..akkaaaadjcnnbcdmd...",
  "..dkeaaahobcnrhh.a....",
  "...da..bih..cjic......",
  ".......jfj..cdhfj.....",
  "......cbhb..ccbjb.....",
];

const ALCH_PAL = {"k": "#1b1526","e": "#4f7363","c": "#2f4a3f","a": "#1c2a24","i": "#ffd84a","m": "#e6dfcf","g": "#45ff6b","l": "#d4ffb8","h": "#a89f8c","d": "#7a4e30","f": "#ff425e","j": "#59d0ff","b": "#3d2618"};
const ALCH_F0 = [
  "......................",
  "........kkkkkkk.......",
  ".......kecccccak......",
  "......kecccccccak.....",
  "......kecccccccak.....",
  "....kkiiiiiiiiiiikk...",
  "..kkecccccccccccccakk.",
  "...kkkkkkkkkkkkkkkkk..",
  ".....kckmmmmmmmmk.....",
  ".....kckmglmmmglmkk...",
  ".....kckmggmmmggmmmkk.",
  ".....kckmmmmmmmhhhhhhk",
  ".....kcckhhhhhhkkkkkk.",
  "....keccckkkkkkk......",
  "...keccddddddddcak....",
  "...keccdfdjdiddcak....",
  "...keccdfdjddddcakkk..",
  "...keccciiiiiiicckdk..",
  "...kecccccccccccckbk..",
  "...kcccccckcccccakk...",
  "...kaccccckccccaak....",
  "....kkkkkkkkkkkkk.....",
  "......kbbk...kbbk.....",
  "......kkkk...kkkk.....",
];
const ALCH_F1 = [
  "......................",
  "......................",
  "........kkkkkkk.......",
  ".......kecccccak......",
  "......kecccccccak.....",
  "......kecccccccak.....",
  "....kkiiiiiiiiiiikk...",
  "..kkecccccccccccccakk.",
  "...kkkkkkkkkkkkkkkkk..",
  ".....kckmmmmmmmmk.....",
  ".....kckmglmmmglmkk...",
  ".....kckmggmmmggmmmkk.",
  ".....kckmmmmmmmhhhhhhk",
  ".....kcckhhhhhhkkkkkk.",
  "....keccckkkkkkk......",
  "...keccddddddddcak....",
  "...keccdfdjdiddcak....",
  "...keccdfdjddddcakkk..",
  "...keccciiiiiiicckdk..",
  "...kecccccccccccckbk..",
  "...kcccccckcccccakk...",
  "...kaccccckccccaak....",
  "....kkkkkkkkkkkkk.....",
  "......kkkk...kkkk.....",
];

const SKEL_PAL = {"k": "#1b1526","d": "#f7f2e4","c": "#d6ccb4","a": "#ff425e","b": "#9a8f7a"};
const SKEL_F0 = [
  "....................",
  "......kkkkkkk.......",
  "....kkdddddddkk.....",
  "...kddddddddddck....",
  "..kddddddddddddck...",
  "..kddkkkdddkkkcck...",
  "..kdkkakkdkkakkck...",
  "..kddkkkdddkkkcbk...",
  "...kddddkdkdddcbk...",
  "....kdkdkdkdkcbk....",
  ".....kkkkkkkkkk.....",
  ".......kcbk.........",
  ".....kkddddkk.......",
  "....kdkkddkkdk.kk...",
  "...kdkddddddkdkdk...",
  "...kkkkkddkkkkkdk...",
  ".....kddddddk.kk....",
  "......kbkkbk........",
  "......kdk.kdk.......",
  ".....kdk...kdk......",
  ".....kkk...kkk......",
];
const SKEL_F1 = [
  "....................",
  "....................",
  "......kkkkkkk.......",
  "....kkdddddddkk.....",
  "...kddddddddddck....",
  "..kddddddddddddck...",
  "..kddkkkdddkkkcck...",
  "..kdkkakkdkkakkck...",
  "..kddkkkdddkkkcbk...",
  "...kddddkdkdddcbk...",
  "....kdkdkdkdkcbk....",
  ".....kkkkkkkkkk.....",
  ".......kcbk.........",
  ".....kkddddkk.......",
  "....kdkkddkkdk.kk...",
  "...kdkddddddkdkdk...",
  "...kkkkkddkkkkkdk...",
  ".....kddddddk.kk....",
  "......kbkkbkk.......",
  ".....kdk...kdk......",
  ".....kkk...kkk......",
];

const CULTIST_PAL = {"k": "#1b1526","c": "#8a4fc4","b": "#5b2a86","a": "#34174f","d": "#ff425e","e": "#ffd84a","f": "#e6dfcf"};
const CULTIST_F0 = [
  "....................",
  ".......kkkk.........",
  "......kcbbbk........",
  ".....kcbbbbbk.......",
  "....kcbbbbbbak......",
  "....kcbkkkkkbak.....",
  "...kcbkkdkkdkbak....",
  "...kcbkkkkkkkbak....",
  "...kcbbkkkkkbbak....",
  "..kcbbbbeeebbbaak...",
  "..kcbbbbbebbbbaak...",
  "..kcbbbbbebbbbaakk..",
  ".kcbbbbbbebbbbakfk..",
  ".kcbbbbbbebbbbaakk..",
  ".kcbbbbbbbbbbbaak...",
  ".kccbbbbbbbbbbaak...",
  ".kkccbbbbbbbbaaakk..",
  "..kkkkkkkkkkkkkkk...",
  "....kaak...kaak.....",
  "....kkkk...kkkk.....",
];
const CULTIST_F1 = [
  "....................",
  "....................",
  ".......kkkk.........",
  "......kcbbbk........",
  ".....kcbbbbbk.......",
  "....kcbbbbbbak......",
  "....kcbkkkkkbak.....",
  "...kcbkkdkkdkbak....",
  "...kcbkkkkkkkbak....",
  "...kcbbkkkkkbbak....",
  "..kcbbbbeeebbbaak...",
  "..kcbbbbbebbbbaak...",
  "..kcbbbbbebbbbaakk..",
  ".kcbbbbbbebbbbakfk..",
  ".kcbbbbbbebbbbaakk..",
  ".kcbbbbbbbbbbbaak...",
  ".kccbbbbbbbbbbaak...",
  ".kkccbbbbbbbbaaakk..",
  "..kkkkkkkkkkkkkkk...",
  "....kkkk...kkkk.....",
];

const GHOUL_PAL = {"k": "#1b1526","f": "#7cc35a","e": "#4a8a3f","h": "#e8ff4a","i": "#ffffff","c": "#8c2432","g": "#45ff6b","b": "#244026","d": "#7a4e30","a": "#3d2618"};
const GHOUL_F0 = [
  "....................",
  ".....kkkkkkk........",
  "....kffffffek.......",
  "...kffefffffek......",
  "...kfkhkffkhkek.....",
  "...kfkkkffkkkek.....",
  "...kfffffffffek.....",
  "....kfkicicikek.....",
  "....kekccgcckbk.....",
  "..kkkeekkgkkebkkkk..",
  ".kffkddddddddkffffkk",
  ".keekdadddaddkeeekik",
  "..kkkddddddddkkkkk.k",
  "....kdaddddadk......",
  "....keeeekeeek......",
  "....keek..keek......",
  "....kbbk..kbbk......",
  "....kkkk..kkkk......",
];
const GHOUL_F1 = [
  "....................",
  "....................",
  ".....kkkkkkk........",
  "....kffffffek.......",
  "...kffefffffek......",
  "...kfkhkffkhkek.....",
  "...kfkkkffkkkek.....",
  "...kfffffffffek.....",
  "....kfkicicikek.....",
  "....kekccgcckbk.....",
  "..kkkeekkgkkebkkkk..",
  ".kffkddddddddkffffkk",
  ".keekdadddaddkeeekik",
  "..kkkddddddddkkkkk.k",
  "....kdaddddadk......",
  "....keek..keek......",
  "....kbbk..kbbk......",
  "....kkkk..kkkk......",
];

const IMP_PAL = {"k": "#1b1526","d": "#e0fbff","c": "#69d2ff","b": "#387acc","e": "#ffffff","a": "#1d4580"};
const IMP_F0 = [
  "....................",
  ".....k......k.......",
  "....kdk....kdk......",
  "....kdckkkkcdk......",
  "...kdccccccccck.....",
  "..kdccccccccccbk....",
  "..kdckeekckeekbk....",
  "..kdckdekckdekbk....",
  "k.kdcccccccccbbk....",
  "kakkcckkkkkkcbk.....",
  "kbakcccccccccbk.....",
  "kbbakdcccccccbk.....",
  "kbkbkkcccccbbk......",
  ".k.k.kkbbbbbk.......",
  "......kak.kak.......",
  "......kk...kk.......",
];
const IMP_F1 = [
  ".....k......k.......",
  "....kdk....kdk......",
  "....kdckkkkcdk......",
  "...kdccccccccck.....",
  "..kdccccccccccbk....",
  "..kdckeekckeekbk....",
  "..kdckdekckdekbk....",
  "k.kdcccccccccbbk....",
  "kakkcckkkkkkcbk.....",
  "kbakcccccccccbk.....",
  "kbbakdcccccccbk.....",
  "kbkbkkcccccbbk......",
  ".k.k.kkbbbbbk.......",
  "......kak.kak.......",
  "......kk...kk.......",
  "....................",
];

const VAELGOR_PAL = {"a": "#120e1a","q": "#ffe27a","s": "#fbf5e4","h": "#9a6a16","n": "#e8b23a","m": "#8f8670","p": "#d8ceb2","o": "#8c96b8","g": "#3e4460","c": "#1e2132","i": "#c4304a","d": "#4a0d1c","k": "#0c0912","l": "#ff2e4c","r": "#ffd0d8","j": "#5a6282","e": "#2a2e44","b": "#15172a","f": "#8c1a30"};
const VAELGOR_F0 = [
  "........................................",
  "....a............aqa.aqa............a...",
  "...asa...........aqqaqha...........asa..",
  "....asaa........aqnhaqnqa........aasa...",
  "....asssa......aaqnnqnnhaa......assma...",
  ".....aspsa...aaoqhhhhhhhqoaa...aspma....",
  ".....asppsa.aoogooooooooogooa.aspmma....",
  "......aspmsaocccccccccccccccoasppma.....",
  "......aspmiiiiiiiiiiiiiiiiiiiiismma.....",
  ".......asmiddddddddddddddddddddsma......",
  "........aaoooooooooooooooooooooaa.......",
  ".........aogggggggggggggggggggca........",
  "........aogccccccccccccccccccggoa.......",
  "........aogckkkkkkkkkkkkkkkkkogca.......",
  "........aogcklrlkkkkkkkkklrlkogca.......",
  "........aogckkkkkkkkkkkkkkkkkogca.......",
  ".......ajoggoooooookkkooooooogccja......",
  ".......ajaogggggggckkkogggggggcaja......",
  "......ajejogggggggckkkogggggggcjeja.....",
  "......ajebogggggggckkkoggggggccjeba.....",
  "......ajbbjoggggggckkkoggggggcjbeba.....",
  "......ajboogggggggckkkogggggggoojba.....",
  ".....ajboggggggggggoooggggggggggojja....",
  ".....ajogggggggggggggggggggggggggoja....",
  ".....aogggggggggggggggggggggggggggoa....",
  ".....aogggggggggggggggggggggggggggca....",
  ".....aoccccccccgggccccgggcccccccccca....",
  "......aiiiiiiiiogcciiioggciiiiiiiia.....",
  ".......aoooooooggcifffioggoooooooa......",
  ".......aiocggggggcifffdogggggggggoa.....",
  "......aifiiogggggciffddoggggggggggoa....",
  ".....aifffdoggggggoiddoggggggggggggoa...",
  ".....aifffdogggggggooogggggggggggggca...",
  ".....aifffdoggggggggggggggggccggggcca...",
  ".....aiffffioccccccccccccccccaoggcca....",
  ".....aiffffdqqqqqqqqqqqqqqqqqaaocca.....",
  ".....aiffffdqhhhhhhhhhhhhhhhha.aaa......",
  ".....aifffffiioooooooooooooia...........",
  "....aifffffffdjocggggggcccjia...........",
  "....aifffffffdjjjoccccccjjbia...........",
  "....aifffffffdjeejjaiijjeeba............",
  "....aifffffffdjeeebaaijeeeba............",
  "....aiffffffddjbbbba.ajbbbba............",
  "....aidddfffdooooooa.aooooooa...........",
  ".....aaaaidddoggggca.aoggggca...........",
  ".........aaaaoccccca.aoccccca...........",
  ".............aaaaaa...aaaaaa............",
];
const VAELGOR_F1 = [
  "........................................",
  "........................................",
  "....a............aqa.aqa............a...",
  "...asa...........aqqaqha...........asa..",
  "....asaa........aqnhaqnqa........aasa...",
  "....asssa......aaqnnqnnhaa......assma...",
  ".....aspsa...aaoqhhhhhhhqoaa...aspma....",
  ".....asppsa.aoogooooooooogooa.aspmma....",
  "......aspmsaocccccccccccccccoasppma.....",
  "......aspmiiiiiiiiiiiiiiiiiiiiismma.....",
  ".......asmiddddddddddddddddddddsma......",
  "........aaoooooooooooooooooooooaa.......",
  ".........aogggggggggggggggggggca........",
  "........aogccccccccccccccccccggoa.......",
  "........aogckkkkkkkkkkkkkkkkkogca.......",
  "........aogcklrlkkkkkkkkklrlkogca.......",
  "........aogckkkkkkkkkkkkkkkkkogca.......",
  ".......ajoggoooooookkkooooooogccja......",
  ".......ajaogggggggckkkogggggggcaja......",
  "......ajejogggggggckkkogggggggcjeja.....",
  "......ajebogggggggckkkoggggggccjeba.....",
  "......ajbbjoggggggckkkoggggggcjbeba.....",
  "......ajboogggggggckkkogggggggoojba.....",
  ".....ajboggggggggggoooggggggggggojja....",
  ".....ajogggggggggggggggggggggggggoja....",
  ".....aogggggggggggggggggggggggggggoa....",
  ".....aogggggggggggggggggggggggggggca....",
  ".....aoccccccccgggccccgggcccccccccca....",
  "......aiiiiiiiiogcciiioggciiiiiiiia.....",
  ".......aoooooooggcifffioggoooooooa......",
  ".......aiocggggggcifffdogggggggggoa.....",
  "......aifiiogggggciffddoggggggggggoa....",
  ".....aifffdoggggggoiddoggggggggggggoa...",
  ".....aifffdogggggggooogggggggggggggca...",
  ".....aifffdoggggggggggggggggccggggcca...",
  ".....aiffffioccccccccccccccccaoggcca....",
  ".....aiffffdqqqqqqqqqqqqqqqqqaaocca.....",
  ".....aiffffdqhhhhhhhhhhhhhhhha.aaa......",
  ".....aifffffiioooooooooooooia...........",
  "....aifffffffdjocggggggcccjia...........",
  "....aifffffffdjjjoccccccjjbia...........",
  "....aifffffffdjeejjaiijjeeba............",
  "....aifffffffdjeeebaaijeeeba............",
  "....aiffffffddjbbbba.ajbbbbaa...........",
  ".....aaaaidddoggggca.aoggggca...........",
  ".........aaaaoccccca.aoccccca...........",
  ".............aaaaaa...aaaaaa............",
];

const MALAKOR_PAL = {"a": "#120e1a","o": "#e8fdff","m": "#7fe6ff","i": "#2d9dff","n": "#fbf5e4","j": "#d8ceb2","g": "#8f8670","k": "#0c0912","l": "#6cf4ff","e": "#4a3a8a","d": "#2c2160","b": "#181238","h": "#7a5ad6","f": "#45309a","c": "#24175a"};
const MALAKOR_F0 = [
  "........................................",
  "............a....aoa.aoa....a...........",
  "...........aoa...aoa.aoa...aoa..........",
  "...........aooa.aomoaomoa.aoia..........",
  "...........aoia.aomiaomia.aoia..........",
  "...........aomoaommmommmoaomia..........",
  "..........aommiaommmmmmmiaommoa.........",
  "..........aommmommmmmmmmmommmia.........",
  "..........aommmmmmmmmmmmmmmmmia.........",
  "..........aommmmmmmmmmmmmmmmmia.........",
  "..........aoiiiiiiiiiiiiiiiiiia.........",
  "...........annnnnnnnnnnnnnnnna..........",
  "...........anjggggjjjjggggjjga..........",
  "..........angggkkknggggkkkngjna.........",
  "..........angkkkkkkknkkkkkkknga.........",
  "..........angkkklokknkkklokknga.........",
  "..........angkkkkkkknkkkkkkknga.........",
  "..........anjnnkkknngnnkkknngga.........",
  "...........anjjnnngkkknnnnjjga..........",
  "...........anjjjjjjnknjjjjjgga..........",
  "............anggggggknggggjga...........",
  "..........aaangnknknknknknngaaa.........",
  ".........aeeeenkkkkkkkkkkkneeeea........",
  ".......aaeddddeennnnnnnnneeddddeaa......",
  "......aeedddddddeenggggeedddddddeea.....",
  "......aeddddddddddeeeeeddddddddddba.....",
  "......aebddddddddddddddddddddddbbba.....",
  ".......aaeddddddddddddddddddddbbaa......",
  ".......aaaebbbddddbbbbddddbbbbbaaa......",
  ".....aannnhhhhebdbboooedbbbhhhhnnnaa....",
  "....annjjjnnhfhhebommmoebhhfcnnjjjnna...",
  "....anjjjjjghfffheommmiehfffcnjjjjjga...",
  "....angjjggghfffceommiiehfffcngjjggga...",
  ".....aangghhffffceeoiiebhffffhhnggaa....",
  ".......aahffffffcedeeedbhffffffhaa......",
  "........ahffffffcedddddbhffffffca.......",
  ".......ahfffffffcedddddbhfffffffha......",
  ".......ahfffffffcedddddbhfffffffca......",
  ".......ahfffffffceddddbbhfffffffca......",
  ".......ahffffffffhedddbhffffffffca......",
  "......ahfffffffffcedddbhfffffffffha.....",
  "......ahfffffffffcedddbhfffffffffca.....",
  "......ahfcccfffffcebbbbhffffcccffca.....",
  "......ahlcaahflfffhhlhhffflccaahlca.....",
  ".....ahccaalahffflcaaahlfffcalaahcha....",
  ".....ahaa..aahffcca...ahffccaa..aaha....",
  "......a......ahcca.....ahcca......a.....",
  "..............aha.......aha.............",
  "...............a.........a..............",
];
const MALAKOR_F1 = [
  "............a....aoa.aoa....a...........",
  "...........aoa...aoa.aoa...aoa..........",
  "...........aooa.aomoaomoa.aoia..........",
  "...........aoia.aomiaomia.aoia..........",
  "...........aomoaommmommmoaomia..........",
  "..........aommiaommmmmmmiaommoa.........",
  "..........aommmommmmmmmmmommmia.........",
  "..........aommmmmmmmmmmmmmmmmia.........",
  "..........aommmmmmmmmmmmmmmmmia.........",
  "..........aoiiiiiiiiiiiiiiiiiia.........",
  "...........annnnnnnnnnnnnnnnna..........",
  "...........anjggggjjjjggggjjga..........",
  "..........angggkkknggggkkkngjna.........",
  "..........angkkkkkkknkkkkkkknga.........",
  "..........angkkklokknkkklokknga.........",
  "..........angkkkkkkknkkkkkkknga.........",
  "..........anjnnkkknngnnkkknngga.........",
  "...........anjjnnngkkknnnnjjga..........",
  "...........anjjjjjjnknjjjjjgga..........",
  "............anggggggknggggjga...........",
  "..........aaangnknknknknknngaaa.........",
  ".........aeeeenkkkkkkkkkkkneeeea........",
  ".......aaeddddeennnnnnnnneeddddeaa......",
  "......aeedddddddeenggggeedddddddeea.....",
  "......aeddddddddddeeeeeddddddddddba.....",
  "......aebddddddddddddddddddddddbbba.....",
  ".......aaeddddddddddddddddddddbbaa......",
  ".......aaaebbbddddbbbbddddbbbbbaaa......",
  ".....aannnhhhhebdbboooedbbbhhhhnnnaa....",
  "....annjjjnnhfhhebommmoebhhfcnnjjjnna...",
  "....anjjjjjghfffheommmiehfffcnjjjjjga...",
  "....angjjggghfffceommiiehfffcngjjggga...",
  ".....aangghhffffceeoiiebhffffhhnggaa....",
  ".......aahffffffcedeeedbhffffffhaa......",
  "........ahffffffcedddddbhffffffca.......",
  ".......ahfffffffcedddddbhfffffffha......",
  ".......ahfffffffcedddddbhfffffffca......",
  ".......ahfffffffceddddbbhfffffffca......",
  ".......ahffffffffhedddbhffffffffca......",
  "......ahfffffffffcedddbhfffffffffha.....",
  "......ahfffffffffcedddbhfffffffffca.....",
  "......ahfcccfffffcebbbbhffffcccffca.....",
  "......ahlcaahflfffhhlhhffflccaahlca.....",
  ".....ahccaalahffflcaaahlfffcalaahcha....",
  ".....ahaa..aahffcca...ahffccaa..aaha....",
  "......a......ahcca.....ahcca......a.....",
  "..............aha.......aha.............",
  "...............a.........a..............",
  "........................................",
];

const IGNIS_PAL = {"a": "#120e1a","q": "#fff3a0","i": "#6a5a62","n": "#ffb22e","j": "#ff6a1a","c": "#1f171c","e": "#3a2c34","m": "#ff7a4a","h": "#c8301e","f": "#7a1410","k": "#0c0912","d": "#4e0c08","g": "#8a1c12","p": "#fff36b","b": "#2a0808","s": "#fff4dc","r": "#fff6b0","l": "#ff7a1a","o": "#ffc23a"};
const IGNIS_F0 = [
  "..............................................",
  "....a...........aqa...aqa...aqa...........a...",
  "...aia..........aqqa.aqnqa.aqja..........aia..",
  "...aiia........aqnja.aqnja.aqnqa........aica..",
  "....aiiaa......aqnnqaqjjjqaqnnja......aaica...",
  "....aieiia.....aqjjjmmmmmmmqjjja.....aiieca...",
  "....aieeeiaa..aqjmmmhhhhhhhmmmqqa..aaieeeca...",
  "....aieeeeiiaaaqmhhhhhhhhhhhhhmqaaaiieeecca...",
  ".....aieeeeeiimmhhhhhhhhhhhhhhhmmiieeeeeca....",
  ".....aiceeeecmhhhhhhhhhhhhhhhhhhhmieeeccca....",
  "......aaieeccmhhhhhhhhhhhhhhhhhhhfieeccaa.....",
  "........aiccmhhhhhhhhhhhhhhhhhhhhhmicca.......",
  "..a......aaimffhhhhhhhhhhhhhhhhffhfiaa......a.",
  ".aha......amhfkmffhhhhhhhhhhffffkmhma......aha",
  ".ahha.....amhfkkkkmffhhhhffffkkkkmhfa.....ahda",
  ".ahgha....amhfkkppkkkmhhhfkkkppkkmhfa....ahgda",
  ".ahgda....amhfkkkkkkmhhhhhmkkkkkkmhfa....ahgda",
  ".ahggha...amhhmmmmmkmhhhhhfkmmmmmhffa...ahggda",
  ".ahgggha...amhhhfffmfffffffmffhhhhfa...ahgggda",
  ".ahggggha..amhhhfbsbsbbbbbsbsbmhhffa..ahggggda",
  "ahggggggha..amhhhmsbsbbbbbsbsmhhhfa..ahggggggh",
  "ahggggggda..amhhhfbbbbbbbbbbbmhhffa..ahggggggd",
  "ahgggggggha..amfhhmrrrbbbrrrmhfffa..ahgggggggd",
  "ahgggggggdha..aamhfbrlrrrllbmhfaa..ahggggggggd",
  "ahgggggggda..ammhhhmmmmmmmmmhhhmma..ahgggggggd",
  "ahggggggdda.amhhhhhhhhhhhhhhhhhhhma.ahggggggdd",
  ".ahgggggda.amhhhhhhhhhhhhhhhhhhhhhma.ahggggdda",
  "..ahgggddaamhhhhhhhhffffffhhhhffhhhmaahgggdda.",
  "...ahdddaamhhffhhhhffrrrrrmhhhfrmhhhmaahdgda..",
  "...ahdmmmmhhhfrmhhffrooooormhffrmhhhhmmmmhda..",
  "....amhhhhhhhhmrmffrooooooormfrmhhhhhhhhhma...",
  "...amhhhhhhhhhhmrmrooooooooormrmhhhhhhhhhhma..",
  "..amhhhhhhhhhhhfrmrooooooooolmrmhhhhhhhhhhhma.",
  "..amhhhhhhhhhhhhmrooooooooollrmhhhhhhhhhhhhfa.",
  "..amhhhhhhhhhhhhfmrloooooollmrmhhhhhhhhhhhhfa.",
  "..amhhhhhhhhhhhhfrmmroooollmhmrmhhhhhhhhhhhfa.",
  "..amhhhhhhhhhhhffrmhmrllllmhhhmrmhhhhhhhhhffa.",
  "...amhhhhhhhhhhfrmhhhmmmmmhhhhfrmhhhhhhhhffa..",
  "....amhhhhfffhhfrmhhhhhhhhhhhhhmrmffhhhhffa...",
  ".....amffffaamhhmhhhhhhhhhhhhhhhmfaamffffa....",
  "......aaaaa..amfhhhhhhhhhhhhhhfffa..aaaaa.....",
  "..............ahmffhhhhhhhhffffha.............",
  "..............ahhhhmffffffffhhhda.............",
  "..............ahdddhhaaaaahhdddda.............",
  ".............aiiiiiiia...aiiiiiiia............",
  ".............aicccccca...aicccccca............",
  "..............aaaaaaa.....aaaaaaa.............",
];
const IGNIS_F1 = [
  "..............................................",
  "..............................................",
  "....a...........aqa...aqa...aqa...........a...",
  "...aia..........aqqa.aqnqa.aqja..........aia..",
  "...aiia........aqnja.aqnja.aqnqa........aica..",
  "....aiiaa......aqnnqaqjjjqaqnnja......aaica...",
  "....aieiia.....aqjjjmmmmmmmqjjja.....aiieca...",
  "....aieeeiaa..aqjmmmhhhhhhhmmmqqa..aaieeeca...",
  "....aieeeeiiaaaqmhhhhhhhhhhhhhmqaaaiieeecca...",
  ".....aieeeeeiimmhhhhhhhhhhhhhhhmmiieeeeeca....",
  ".....aiceeeecmhhhhhhhhhhhhhhhhhhhmieeeccca....",
  "......aaieeccmhhhhhhhhhhhhhhhhhhhfieeccaa.....",
  "........aiccmhhhhhhhhhhhhhhhhhhhhhmicca.......",
  "..a......aaimffhhhhhhhhhhhhhhhhffhfiaa......a.",
  ".aha......amhfkmffhhhhhhhhhhffffkmhma......aha",
  ".ahha.....amhfkkkkmffhhhhffffkkkkmhfa.....ahda",
  ".ahgha....amhfkkppkkkmhhhfkkkppkkmhfa....ahgda",
  ".ahgda....amhfkkkkkkmhhhhhmkkkkkkmhfa....ahgda",
  ".ahggha...amhhmmmmmkmhhhhhfkmmmmmhffa...ahggda",
  ".ahgggha...amhhhfffmfffffffmffhhhhfa...ahgggda",
  ".ahggggha..amhhhfbsbsbbbbbsbsbmhhffa..ahggggda",
  "ahggggggha..amhhhmsbsbbbbbsbsmhhhfa..ahggggggh",
  "ahggggggda..amhhhfbbbbbbbbbbbmhhffa..ahggggggd",
  "ahgggggggha..amfhhmrrrbbbrrrmhfffa..ahgggggggd",
  "ahgggggggdha..aamhfbrlrrrllbmhfaa..ahggggggggd",
  "ahgggggggda..ammhhhmmmmmmmmmhhhmma..ahgggggggd",
  "ahggggggdda.amhhhhhhhhhhhhhhhhhhhma.ahggggggdd",
  ".ahgggggda.amhhhhhhhhhhhhhhhhhhhhhma.ahggggdda",
  "..ahgggddaamhhhhhhhhffffffhhhhffhhhmaahgggdda.",
  "...ahdddaamhhffhhhhffrrrrrmhhhfrmhhhmaahdgda..",
  "...ahdmmmmhhhfrmhhffrooooormhffrmhhhhmmmmhda..",
  "....amhhhhhhhhmrmffrooooooormfrmhhhhhhhhhma...",
  "...amhhhhhhhhhhmrmrooooooooormrmhhhhhhhhhhma..",
  "..amhhhhhhhhhhhfrmrooooooooolmrmhhhhhhhhhhhma.",
  "..amhhhhhhhhhhhhmrooooooooollrmhhhhhhhhhhhhfa.",
  "..amhhhhhhhhhhhhfmrloooooollmrmhhhhhhhhhhhhfa.",
  "..amhhhhhhhhhhhhfrmmroooollmhmrmhhhhhhhhhhhfa.",
  "..amhhhhhhhhhhhffrmhmrllllmhhhmrmhhhhhhhhhffa.",
  "...amhhhhhhhhhhfrmhhhmmmmmhhhhfrmhhhhhhhhffa..",
  "....amhhhhfffhhfrmhhhhhhhhhhhhhmrmffhhhhffa...",
  ".....amffffaamhhmhhhhhhhhhhhhhhhmfaamffffa....",
  "......aaaaa..amfhhhhhhhhhhhhhhfffa..aaaaa.....",
  "..............ahmffhhhhhhhhffffha.............",
  "..............ahhhhmffffffffhhhda.............",
  ".............aahdddhhaaaaahhddddaa............",
  ".............aicccccca...aicccccca............",
  "..............aaaaaaa.....aaaaaaa.............",
];

const W_SWORD_PAL = {"k": "#1b1526","e": "#ffffff","d": "#a3b3cf","c": "#ffd84a","b": "#c48a1c","a": "#432818"};
const W_SWORD_F0 = [
  "..kk...",
  ".kedk..",
  ".kedk..",
  ".kedk..",
  ".kedk..",
  ".kedk..",
  ".kedk..",
  ".kedk..",
  ".kedk..",
  "kkedkkk",
  "kccccbk",
  "kkkakkk",
  "..kak..",
  "..kak..",
  "..kck..",
  "..kkk..",
];

const W_SCEPTER_PAL = {"k": "#1b1526","c": "#ffd84a","d": "#59d0ff","e": "#ffffff","b": "#c48a1c","a": "#432818"};
const W_SCEPTER_F0 = [
  "...k...",
  "..kck..",
  ".kcdck.",
  "kcdedck",
  ".kcdck.",
  "..kbk..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kck..",
  "..kkk..",
];

const W_HAMMER_PAL = {"k": "#1b1526","e": "#e3eaf7","d": "#a3b3cf","c": "#ffd84a","b": "#5f6c8c","a": "#432818"};
const W_HAMMER_F0 = [
  "kkkkkkkkk",
  "keeeeeedk",
  "kecccccdk",
  "keeeeeedk",
  "kbdddddbk",
  "kkkkakkkk",
  "...kak...",
  "...kak...",
  "...kak...",
  "...kak...",
  "...kak...",
  "...kck...",
  "...kkk...",
];

const W_FLASK_PAL = {"k": "#1b1526","a": "#7a4a30","d": "#ffffff","b": "#45ff6b","c": "#d4ffb8"};
const W_FLASK_F0 = [
  "..kkk..",
  "..kak..",
  "..kdk..",
  ".kbbbk.",
  "kbcbbbk",
  "kbbbbbk",
  "kbbbbbk",
  ".kkkkk.",
];

const W_GREAT_PAL = {"k": "#1b1526","g": "#e3eaf7","c": "#5f6c8c","e": "#7d88a3","d": "#e8414f","b": "#8f1f3a","a": "#432818","f": "#ffd84a"};
const W_GREAT_F0 = [
  "...kk....",
  "..kgck...",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "..kgeck..",
  "kkkgeckkk",
  "kddddddbk",
  "kkkkakkkk",
  "...kak...",
  "...kak...",
  "...kak...",
  "...kfk...",
  "...kkk...",
];

const W_STAFF_PAL = {"k": "#1b1526","c": "#8a4fe0","e": "#6cf4ff","f": "#ffffff","b": "#c48a1c","a": "#432818","d": "#ffd84a"};
const W_STAFF_F0 = [
  "..kkk..",
  ".kceck.",
  "kcefeck",
  "kceeeck",
  ".kccck.",
  "..kbk..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kak..",
  "..kdk..",
  "..kkk..",
];

const W_RUSTY_PAL = {"k": "#1b1526","e": "#c9d3e8","c": "#7d88a3","a": "#8a5330","b": "#9a8f7a","d": "#d6ccb4"};
const W_RUSTY_F0 = [
  ".kk..",
  "keck.",
  "keck.",
  "keak.",
  "keck.",
  "kack.",
  "keck.",
  "kkkkk",
  "kbdbk",
  ".kak.",
  ".kk..",
];

const W_ORB_PAL = {"k": "#1b1526","b": "#e07bff","c": "#ffffff","a": "#8a4fe0"};
const W_ORB_F0 = [
  "...k...",
  "..kbk..",
  ".kbcbk.",
  "kbcccbk",
  ".kbcbk.",
  "..kak..",
  "...k...",
];

const W_BOSS_GREAT_PAL = {"k": "#120e1a","h": "#9aa6c8","d": "#4a5272","b": "#262a3e","j": "#6cf4ff","i": "#ffe27a","g": "#e8b23a","e": "#9a6a16","f": "#8a5a3a","c": "#5a3a22","a": "#2e1d12"};
const W_BOSS_GREAT_F0 = [
  ".....kkk.....",
  "....khhhk....",
  "....khdbk....",
  "...khbbdhk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  "...khbjhbk...",
  ".kkkhbhbbkkk.",
  "kiiiiiiiiiiik",
  "kigggggggggek",
  "kieeeeeeeeeek",
  ".kkkkfffkkkk.",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfaak....",
  "....kiiik....",
  "....kieek....",
  ".....kkk.....",
];

const W_SOUL_STAFF_PAL = {"k": "#120e1a","d": "#4a3a8a","j": "#e8fdff","i": "#7fe6ff","l": "#ffffff","g": "#2d9dff","b": "#181238","f": "#8a5a3a","h": "#ffe27a","e": "#9a6a16","c": "#5a3a22","a": "#2e1d12"};
const W_SOUL_STAFF_F0 = [
  ".............",
  "......k......",
  ".....kdk.....",
  "....kjjjk....",
  "...kjiiijk...",
  "..kjiliiijk..",
  "..kjiiiiigk..",
  "..kjiiiiggk..",
  "..kdjiiggdk..",
  ".kdbdjggdbdk.",
  "..kkddddbkk..",
  "....kfdfk....",
  "...khhhhhk...",
  "...kheeeek...",
  "....kfffk....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfcak....",
  "....kfaak....",
  ".....kkk.....",
];

const HELLKNIGHT_PAL = {"a": "#120e1a","p": "#efe6cf","m": "#9aa0b4","o": "#c9bd9e","h": "#5a6074","j": "#857b63","e": "#2c3040","k": "#0c0912","n": "#9dff6a","g": "#9a2a3a","l": "#b07a4a","d": "#40220f","i": "#6a7084","b": "#300810","c": "#1e2130","f": "#3c4152"};
const HELLKNIGHT_F0 = [
  "..........................",
  "...a.................a....",
  "..apaa....aaaaa....aapa...",
  "...appa.aammmmmaa.appa....",
  "...apopammhhhhhmmapjja....",
  "....apjmhhhhhhhhhmpja.....",
  "....apmhhhhhhhhhhhmpa.....",
  "....ameeeeeeeeeeeehma.....",
  "....amekkkkkkkkkkkmea.....",
  "....amekknnkkknnkkmea.....",
  "...apmekkkkkkkkkkkmepa....",
  "...apmhmmmmmmmmmmmeepa....",
  "..apjpmhhhhhhhhhhhepjpa...",
  "..apmmhhhhhhhhhhhhhmmpa...",
  "..amhhhhhhhhhhhhhhhhhma...",
  ".amhhhhhhhhhhhhhhhhhhhma..",
  ".amhhhhhhhhhhhhhhhhhhhea..",
  ".amhhhhhhhhhhhhhhhhhheea..",
  "..amhhhhhhhhhhhhhhhhhea...",
  "...amhhhhhhhhhhhhhhhhea...",
  "....amhhhhhhhhhhhhhhhhma..",
  "....amhhhhhhhhhhhhhhhhea..",
  "....ameeeeeeeeeeeeehheea..",
  "....aglllllllllllllmeea...",
  "....aglddddddddddddgaa....",
  "....agggmmmmmmmmmigba.....",
  ".....agbiimeeeeiicgba.....",
  "......aaifiiaaiffcaga.....",
  ".......aiffcaaiffcaa......",
  ".......aicccaaiccca.......",
  "........aaaa..aaaa........",
];
const HELLKNIGHT_F1 = [
  "..........................",
  "..........................",
  "...a.................a....",
  "..apaa....aaaaa....aapa...",
  "...appa.aammmmmaa.appa....",
  "...apopammhhhhhmmapjja....",
  "....apjmhhhhhhhhhmpja.....",
  "....apmhhhhhhhhhhhmpa.....",
  "....ameeeeeeeeeeeehma.....",
  "....amekkkkkkkkkkkmea.....",
  "....amekknnkkknnkkmea.....",
  "...apmekkkkkkkkkkkmepa....",
  "...apmhmmmmmmmmmmmeepa....",
  "..apjpmhhhhhhhhhhhepjpa...",
  "..apmmhhhhhhhhhhhhhmmpa...",
  "..amhhhhhhhhhhhhhhhhhma...",
  ".amhhhhhhhhhhhhhhhhhhhma..",
  ".amhhhhhhhhhhhhhhhhhhhea..",
  ".amhhhhhhhhhhhhhhhhhheea..",
  "..amhhhhhhhhhhhhhhhhhea...",
  "...amhhhhhhhhhhhhhhhhea...",
  "....amhhhhhhhhhhhhhhhhma..",
  "....amhhhhhhhhhhhhhhhhea..",
  "....ameeeeeeeeeeeeehheea..",
  "....aglllllllllllllmeea...",
  "....aglddddddddddddgaa....",
  "....agggmmmmmmmmmigba.....",
  ".....agbiimeeeeiicgba.....",
  ".......aiffcaaiffcaa......",
  ".......aicccaaiccca.......",
  "........aaaa..aaaa........",
];

const FIEND_PAL = {"b": "#120e1a","h": "#fff3a0","f": "#ffb22e","e": "#ff5a1a","d": "#5a4a52","c": "#2e242c","g": "#fff36b","a": "#160f14","k": "#1a0508"};
const FIEND_F0 = [
  "......................",
  "..........bhb.........",
  ".....b....bhb....b....",
  "....bhb..bhfhb..bhb...",
  "....bhhb.bhfeb.bheb...",
  "....bhebbhfffhbbheb...",
  "....bhfhbheeeebheeb...",
  ".....bhehdddddheeb....",
  ".....bhddcccccddhb....",
  ".....bdcccccccccdb....",
  "....bdcccccccccccdb...",
  "...bdcccccccccccccdb..",
  "...bdcccggcccggcccab..",
  "...bdcccccccccccccab..",
  "...bdccaaaaaaaaccccdb.",
  "...bdccakfkkfkkdccccdb",
  "....bdcakkkkkkkdccccab",
  ".....bdcdddddddaaccaab",
  "....b.bdcccccccabdaab.",
  "...bdbdcccccccccdbdb..",
  "...bddcccccccccccdab..",
  "..bdaaaccccccccaaacdb.",
  "..bdabbdaccccaaabbdab.",
  ".bdbb..bbdaaaabb..bbdb",
  "..b......bbbbb......b.",
];
const FIEND_F1 = [
  "..........bhb.........",
  ".....b....bhb....b....",
  "....bhb..bhfhb..bhb...",
  "....bhhb.bhfeb.bheb...",
  "....bhebbhfffhbbheb...",
  "....bhfhbheeeebheeb...",
  ".....bhehdddddheeb....",
  ".....bhddcccccddhb....",
  ".....bdcccccccccdb....",
  "....bdcccccccccccdb...",
  "...bdcccccccccccccdb..",
  "...bdcccggcccggcccab..",
  "...bdcccccccccccccab..",
  "...bdccaaaaaaaaccccdb.",
  "...bdccakfkkfkkdccccdb",
  "....bdcakkkkkkkdccccab",
  ".....bdcdddddddaaccaab",
  "....b.bdcccccccabdaab.",
  "...bdbdcccccccccdbdb..",
  "...bddcccccccccccdab..",
  "..bdaaaccccccccaaacdb.",
  "..bdabbdaccccaaabbdab.",
  ".bdbb..bbdaaaabb..bbdb",
  "..b......bbbbb......b.",
  "......................",
];

const MESHIFTO_PAL = {"b": "#120e1a","s": "#9aa0b4","n": "#5a6074","h": "#2c3040","o": "#c43a4c","i": "#7a1830","v": "#e6ffb0","y": "#f4ffe0","t": "#9dff6a","d": "#3e0a18","m": "#2fb83a","r": "#7dff5a","k": "#1a0508","x": "#fff4dc","w": "#efe6cf","u": "#c9bd9e","q": "#857b63","p": "#6a7084","j": "#8a2234","e": "#1e2130","g": "#561022","c": "#2a0610","l": "#5a4a52","f": "#2e242c","a": "#160f14"};
const MESHIFTO_F0 = [
  "....................................................",
  "........................b...b.......................",
  ".......................bsb.bsb......................",
  "..................b....bsb.bsb....b.................",
  ".................bsb..bsnsbsnsb..bsb................",
  ".................bssb.bsnhbsnhb.bshb................",
  ".................bshbbsnnhbsnnsbbshb................",
  ".................bsnsbsnnnsnnnhbsnhb................",
  "................bsnnnsnnnnnnnnnsnnnsb...............",
  "................bsnnnnnnnnnnnnnnnnnhb...............",
  "................bsnnnnnnnnnnnnnnnnnhb...............",
  "................bshhhhhhhhhhhhhhhhhhb...............",
  ".................booooooooooooooooob................",
  "...............bboiiiiiiiiiiiiiiiiiobb..............",
  "...........b..bvboiiiiiiiiytiiiiiiidbvb..b..........",
  "..........bvb.bvoiiiittiiiiiiittiiiiovb.bvb.........",
  "..........bvbbvmoiiiiytiiiiiiiytiiiidvvbbvb.........",
  "..........bvvbvmoiiiittiiiiiiittiiiidvmbvmb.........",
  ".........bvrmbvmoiiiiiiiiiiiiiiiiiiidvmbvrvb........",
  ".........bvrrvrmoiiiddddddddddddiiiddvrvrrmb........",
  ".........bvrrrrrvoiidkxkkxkkxkxkoiidvrrrrrmb........",
  ".........bvrrrrrmoiidkkkkkkkkkkkoiddvrrrrrmb........",
  "........bvrrrrrrrvoidkkkkkkkkkkkoidvrrrrrrrvb.......",
  "........bvmmmmmmmmoiioooooooooooiidvmmmmmmmmb.......",
  ".......bbbbssbssooiiiiiiiiiiiiiiiiiooobbbbbbbb......",
  "......booobbbbshoddiiiiiiiiiiiiiiiiiiiob..booob.....",
  ".....boiiiobbooodssoddiiittiiiiiiiiiiiiobboiiiob....",
  "....boiiiiiooiiidshossoiiytiiiiiiiiiiiiiooiiiiiob...",
  "...boiiiiiiiiiiiioodshoddttiiiiiiiiiiiiiiiiiiiiiob..",
  "...boiiiiiiiiiiiiiiioodssoddiiiiiiiiiiiiiiiiiiiidb..",
  "..boiiiiiiiiiiiittiiiidshossoiiiiiittiiiiiiiiiiiiob.",
  "..boiiiiiiiiiiiiytiiiiioodshoddiiiiytiiiiiiiiiiiidb.",
  "..boiiiiiiiiiiiittiiiiiiiioodssoddittiiiiiiiiiiiidb.",
  "..boiiiiiiiiiiiiiiiiiidddddddshossoiiiiiiiiiiiiiidb.",
  "..boiiiiiiiiiiiiiiiidddkkkkkkkodshoddiiiiiiiiiiiidb.",
  "..boiiiiiiiiiiiiiiiddxkkxkkxkkxkoodssodiiiiiiiiiidb.",
  "..boiiiiiiiiiiiiiiddkkkkkkkkkkkkkodshosoiiiiiiiiddb.",
  "...boddddddddiiiiidkkkkkkkkkkkkkkkooodssoddddddddb..",
  "...bsssssssssoiiiidkkkkkkkkkkkkkkkoiiioosssssssssb..",
  "...bsnnnnnnnhoiiiidkkkkkkkkkkkkkkkoiiiidsnnnnnnnhb..",
  "...bsnnnnnnnhoiiiiiokkkkkkkkkkkkkoiiiiidsnnnnnnnhb..",
  "...bshhhhhhhhoiiiiiiokxkkxkkxkkxoiiiiiidshhhhhhhhb..",
  "...bwwwwwwwwwoiiiiiiiookkkkkkkooiiiiiiddwwwwwwwwwb..",
  "....bwuqquuqbboiiiiiiiioooooooiiiiiiiddbbwuqquuqb...",
  "....bwuqbwqqb.boiiiiiiiiiiiiiiiiiiiiddb.bwuqbwqqb...",
  ".....bwqbwqb...boddiiiiiiiiiiiiiiddddb...bwqbwqpb...",
  ".....bwpbbwb....bjjoddiiiiiiiiddddjjb....bwb.bwpb...",
  ".....bpeb.b.....bjgjjjoddddddddjjjgcb.....b..bpeb...",
  ".....bpeb.......bjggggjbbbbbbbjggggcb........bpeb...",
  "....bpeb........bjggggcb.....bjggggcb.........bppb..",
  "....bpeb........bjcccccb.....bjcccccb.........bpeb..",
  "....bpeb.......bllllllllb...bllllllllb........bpeb..",
  ".....bb........blffffffab...blffffffab.........bb...",
  "...............blaaaaaaab...blaaaaaaab..............",
  "................bbbbbbbb.....bbbbbbbb...............",
];
const MESHIFTO_F1 = [
  "....................................................",
  "....................................................",
  "........................b...b.......................",
  ".......................bsb.bsb......................",
  "..................b....bsb.bsb....b.................",
  ".................bsb..bsnsbsnsb..bsb................",
  ".................bssb.bsnhbsnhb.bshb................",
  ".................bshbbsnnhbsnnsbbshb................",
  ".................bsnsbsnnnsnnnhbsnhb................",
  "................bsnnnsnnnnnnnnnsnnnsb...............",
  "................bsnnnnnnnnnnnnnnnnnhb...............",
  "................bsnnnnnnnnnnnnnnnnnhb...............",
  "................bshhhhhhhhhhhhhhhhhhb...............",
  ".................booooooooooooooooob................",
  "...............bboiiiiiiiiiiiiiiiiiobb..............",
  "...........b..bvboiiiiiiiiytiiiiiiidbvb..b..........",
  "..........bvb.bvoiiiittiiiiiiittiiiiovb.bvb.........",
  "..........bvbbvmoiiiiytiiiiiiiytiiiidvvbbvb.........",
  "..........bvvbvmoiiiittiiiiiiittiiiidvmbvmb.........",
  ".........bvrmbvmoiiiiiiiiiiiiiiiiiiidvmbvrvb........",
  ".........bvrrvrmoiiiddddddddddddiiiddvrvrrmb........",
  ".........bvrrrrrvoiidkxkkxkkxkxkoiidvrrrrrmb........",
  ".........bvrrrrrmoiidkkkkkkkkkkkoiddvrrrrrmb........",
  "........bvrrrrrrrvoidkkkkkkkkkkkoidvrrrrrrrvb.......",
  "........bvmmmmmmmmoiioooooooooooiidvmmmmmmmmb.......",
  ".......bbbbssbssooiiiiiiiiiiiiiiiiiooobbbbbbbb......",
  "......booobbbbshoddiiiiiiiiiiiiiiiiiiiob..booob.....",
  ".....boiiiobbooodssoddiiittiiiiiiiiiiiiobboiiiob....",
  "....boiiiiiooiiidshossoiiytiiiiiiiiiiiiiooiiiiiob...",
  "...boiiiiiiiiiiiioodshoddttiiiiiiiiiiiiiiiiiiiiiob..",
  "...boiiiiiiiiiiiiiiioodssoddiiiiiiiiiiiiiiiiiiiidb..",
  "..boiiiiiiiiiiiittiiiidshossoiiiiiittiiiiiiiiiiiiob.",
  "..boiiiiiiiiiiiiytiiiiioodshoddiiiiytiiiiiiiiiiiidb.",
  "..boiiiiiiiiiiiittiiiiiiiioodssoddittiiiiiiiiiiiidb.",
  "..boiiiiiiiiiiiiiiiiiidddddddshossoiiiiiiiiiiiiiidb.",
  "..boiiiiiiiiiiiiiiiidddkkkkkkkodshoddiiiiiiiiiiiidb.",
  "..boiiiiiiiiiiiiiiiddxkkxkkxkkxkoodssodiiiiiiiiiidb.",
  "..boiiiiiiiiiiiiiiddkkkkkkkkkkkkkodshosoiiiiiiiiddb.",
  "...boddddddddiiiiidkkkkkkkkkkkkkkkooodssoddddddddb..",
  "...bsssssssssoiiiidkkkkkkkkkkkkkkkoiiioosssssssssb..",
  "...bsnnnnnnnhoiiiidkkkkkkkkkkkkkkkoiiiidsnnnnnnnhb..",
  "...bsnnnnnnnhoiiiiiokkkkkkkkkkkkkoiiiiidsnnnnnnnhb..",
  "...bshhhhhhhhoiiiiiiokxkkxkkxkkxoiiiiiidshhhhhhhhb..",
  "...bwwwwwwwwwoiiiiiiiookkkkkkkooiiiiiiddwwwwwwwwwb..",
  "....bwuqquuqbboiiiiiiiioooooooiiiiiiiddbbwuqquuqb...",
  "....bwuqbwqqb.boiiiiiiiiiiiiiiiiiiiiddb.bwuqbwqqb...",
  ".....bwqbwqb...boddiiiiiiiiiiiiiiddddb...bwqbwqpb...",
  ".....bwpbbwb....bjjoddiiiiiiiiddddjjb....bwb.bwpb...",
  ".....bpeb.b.....bjgjjjoddddddddjjjgcb.....b..bpeb...",
  ".....bpeb.......bjggggjbbbbbbbjggggcb........bpeb...",
  "....bpeb........bjggggcb.....bjggggcb.........bppb..",
  "....bpeb........bjcccccb.....bjcccccb.........bpeb..",
  "....bpeb.......bllllllllb...bllllllllb........bpeb..",
  "...............blaaaaaaab...blaaaaaaab..............",
  "................bbbbbbbb.....bbbbbbbb...............",
];

const BEAST_PAL = {"c": "#120e1a","r": "#efe6cf","t": "#f0d8ff","n": "#9a4cff","l": "#857b63","g": "#3a1260","m": "#ff3b4a","s": "#ffd0d6","i": "#6a5a64","f": "#33282f","b": "#140e12","a": "#1a0508","u": "#fff4dc","q": "#c99cff","j": "#6a24c8","e": "#26083e","h": "#4a3c44","p": "#c9bd9e","d": "#241b21","k": "#0e090c","o": "#ffb070"};
const BEAST_F0 = [
  "..........................................................................",
  ".............................................crc.ctcrc....................",
  ".............................................ctrcctcrrc...................",
  ".............................................ctrrtntrlc...................",
  "............................................ctntrtngrltc..................",
  "............................................ctngrtngrtgc..................",
  "............................................ctnntnnntngrc.................",
  "................................c...........ctnnnnnnnngc..................",
  "...............................ctc......c..ctnnnnnnnnnntccccccc...........",
  "........................c......ctc.....ctc.ctggnnnnmsmngiiiiiiic..........",
  ".......................ctc....ctntc....ctc.ciiitggggggggifffffbc..........",
  ".......................ctc....ctngc...ctntcciffiitiiiiiibbbbbbbc..........",
  "..c..............c....ctntc..ctggntc..ctngcciffffifffbrauauauaac..........",
  ".ctc............ctc...ctngc..ctgqtgc.ctgggc.cifffffffbaranatarc...........",
  "..ctc...........ctc..ctggntc.ctgqtntcctgqttccifffffffbarraaaarrc..........",
  "..cttc.........ctntc.ctgqtgcctgqjqtgctgqetgcctibffffbbiirrriirlc..........",
  "...ctc.........ctngcctgqjqttctgqjetntggqjqtctgthibbbbhibrpprirprc.........",
  "....ctc........ctnntctgqjetntgqjjjqtngqjjettnghdhhhhhccccrllrlplc.........",
  "....cttc.......ctnnntgqjjjqtggqjjjetggqjjjqtnghdddddkc.cciiiiirlrc........",
  "....ccttc.....ctnnnnggqjjjjqtqjjjjjqtqjjjjetgghddddkkcciifffffiic.........",
  ".cccttnntc....ctnnnngqjjjjjetqjjjjjetqjjjjjqthdddddkcciffffffffficcccccc..",
  "ctttnnnngc....ctnnnggqjjjjjjqjjjjjjjqjjjjjjethdddddkccifffffmsmffiiiiiiic.",
  ".ctnnnnnntc..ctnnnngqeeeeeeeeeeeeeeeeeeeeeeehddddddkiifffffffffffffffffbc.",
  "..ctgnnnnntc.ctgggggtttttttttttttttttttttttthkkddddkifffffffffbbbbbbbbbbc.",
  "...cctnnnngc..ciiiiiiitgggggggggggggggoiiiiiiiihkdddhiffffffffbaauauauaac.",
  ".....ctnnnntc.ciffffffiiiiiiiitiiiiiiioiffffffbrihdddhifffffffbaaanataac..",
  "......ctnnngcciffffffbbfffffffifffffboiffffffbbirhdddkriffffffbaaaaaaaac..",
  ".......ctgggtifffffffboiffffffffffffboiffffffbhhrrhkdkrriffffbbiiiiiiiic..",
  "........cccctiffffffffioiffffffffffbboifffffffihhrrrhkrlibbbbbcibbbbbbc...",
  "............cifffffffffioifffffffffboiffffffffbohrpprhrpricccc.cccccic....",
  "............ciffffffffffioiffffffffboifffffffbboihrllrlplic.........c.....",
  "............cifffffffffffioiffffffffioiffffffbhibiiiiiirlrc...............",
  ".............ciffffffffffbioiffffffffioiffffbbhhhifffffiiccccccc..........",
  "..............cifffffffffboifffffffffboiffffbohkiffffmsmfiiiiiiic.........",
  "..............ciffffffffbboiffffffffffioiffffihifffffffffffffffbc.........",
  "..............chibffffffboiffffffffffffioifffbhiffffffbbbbbbbbbbc.........",
  "..............chhhifffffboifffffffffffffifffffifffffffbaauauauaac.........",
  "..............chddhibbfffiffffffffffffffffffffffffffffbaaanataac..........",
  "..............chdddhhcibffffffffffffffffffffffbbbbffffbaaaaaaaac..........",
  "..............chddddkcccibbbbffffffffffffbbbbbbhhhibbbbiiiiiiiic..........",
  "..............chddddkc.chhhhhibbbbbbbbbbbbcccchdddhhcchibbbbbbc...........",
  "..............chddddkc.chdddkccccccccccccc...chddddkcchhhhhcic............",
  "..............chddddkc.chdddkc...............chddddkcchdddkcc.............",
  "..............chddddkc.chdddkc...............chddddkcchdddkc..............",
  "..............chddddkc.chdddkc...............chddddkcchdddkc..............",
  "..............chddddkc.chdddkc...............chddddkcchdddkc..............",
  "..............chddddkc.chdddkc...............chddddkcchdddkc..............",
  "..............chkkkkkc.chkkkkc...............chkkkkkcchkkkkc..............",
  ".............crrrrrrrccrrrrrrrc.............crrrrrrrcrrrrrrrc.............",
  ".............crppppplccrppppplc.............crppppplcrppppplc.............",
  "............crlllllllrrlllllllrc...........crlllllllrlllllllrc............",
  ".............cccccccccccccccccc.............ccccccccccccccccc.............",
  "..........................................................................",
  "..........................................................................",
  "..........................................................................",
];
const BEAST_F1 = [
  "..........................................................................",
  "..........................................................................",
  ".............................................crc.ctcrc....................",
  ".............................................ctrcctcrrc...................",
  ".............................................ctrrtntrlc...................",
  "............................................ctntrtngrltc..................",
  "............................................ctngrtngrtgc..................",
  "............................................ctnntnnntngrc.................",
  "................................c...........ctnnnnnnnngc..................",
  "...............................ctc......c..ctnnnnnnnnnntccccccc...........",
  "........................c......ctc.....ctc.ctggnnnnmsmngiiiiiiic..........",
  ".......................ctc....ctntc....ctc.ciiitggggggggifffffbc..........",
  ".......................ctc....ctngc...ctntcciffiitiiiiiibbbbbbbc..........",
  "..c..............c....ctntc..ctggntc..ctngcciffffifffbrauauauaac..........",
  ".ctc............ctc...ctngc..ctgqtgc.ctgggc.cifffffffbaranatarc...........",
  "..ctc...........ctc..ctggntc.ctgqtntcctgqttccifffffffbarraaaarrc..........",
  "..cttc.........ctntc.ctgqtgcctgqjqtgctgqetgcctibffffbbiirrriirlc..........",
  "...ctc.........ctngcctgqjqttctgqjetntggqjqtctgthibbbbhibrpprirprc.........",
  "....ctc........ctnntctgqjetntgqjjjqtngqjjettnghdhhhhhccccrllrlplc.........",
  "....cttc.......ctnnntgqjjjqtggqjjjetggqjjjqtnghdddddkc.cciiiiirlrc........",
  "....ccttc.....ctnnnnggqjjjjqtqjjjjjqtqjjjjetgghddddkkcciifffffiic.........",
  ".cccttnntc....ctnnnngqjjjjjetqjjjjjetqjjjjjqthdddddkcciffffffffficcccccc..",
  "ctttnnnngc....ctnnnggqjjjjjjqjjjjjjjqjjjjjjethdddddkccifffffmsmffiiiiiiic.",
  ".ctnnnnnntc..ctnnnngqeeeeeeeeeeeeeeeeeeeeeeehddddddkiifffffffffffffffffbc.",
  "..ctgnnnnntc.ctgggggtttttttttttttttttttttttthkkddddkifffffffffbbbbbbbbbbc.",
  "...cctnnnngc..ciiiiiiitgggggggggggggggoiiiiiiiihkdddhiffffffffbaauauauaac.",
  ".....ctnnnntc.ciffffffiiiiiiiitiiiiiiioiffffffbrihdddhifffffffbaaanataac..",
  "......ctnnngcciffffffbbfffffffifffffboiffffffbbirhdddkriffffffbaaaaaaaac..",
  ".......ctgggtifffffffboiffffffffffffboiffffffbhhrrhkdkrriffffbbiiiiiiiic..",
  "........cccctiffffffffioiffffffffffbboifffffffihhrrrhkrlibbbbbcibbbbbbc...",
  "............cifffffffffioifffffffffboiffffffffbohrpprhrpricccc.cccccic....",
  "............ciffffffffffioiffffffffboifffffffbboihrllrlplic.........c.....",
  "............cifffffffffffioiffffffffioiffffffbhibiiiiiirlrc...............",
  ".............ciffffffffffbioiffffffffioiffffbbhhhifffffiiccccccc..........",
  "..............cifffffffffboifffffffffboiffffbohkiffffmsmfiiiiiiic.........",
  "..............ciffffffffbboiffffffffffioiffffihifffffffffffffffbc.........",
  "..............chibffffffboiffffffffffffioifffbhiffffffbbbbbbbbbbc.........",
  "..............chhhifffffboifffffffffffffifffffifffffffbaauauauaac.........",
  "..............chddhibbfffiffffffffffffffffffffffffffffbaaanataac..........",
  "..............chdddhhcibffffffffffffffffffffffbbbbffffbaaaaaaaac..........",
  "..............chddddkcccibbbbffffffffffffbbbbbbhhhibbbbiiiiiiiic..........",
  "..............chddddkc.chhhhhibbbbbbbbbbbbcccchdddhhcchibbbbbbc...........",
  "..............chddddkc.chdddkccccccccccccc...chddddkcchhhhhcic............",
  "..............chddddkc.chdddkc...............chddddkcchdddkcc.............",
  "..............chddddkc.chdddkc...............chddddkcchdddkc..............",
  "..............chddddkc.chdddkc...............chddddkcchdddkc..............",
  "..............chddddkc.chdddkc...............chddddkcchdddkc..............",
  "..............chddddkc.chdddkc...............chddddkcchdddkc..............",
  ".............crrrrrrrccrrrrrrrc.............crrrrrrrcrrrrrrrc.............",
  ".............crppppplccrppppplc.............crppppplcrppppplc.............",
  "............crlllllllrrlllllllrc...........crlllllllrlllllllrc............",
  ".............cccccccccccccccccc.............ccccccccccccccccc.............",
  "..........................................................................",
  "..........................................................................",
  "..........................................................................",
];

const W_FLAIL_PAL = {"k": "#120e1a","i": "#9aa0b4","j": "#efe6cf","f": "#5a6074","c": "#2c3040","g": "#6a7084","d": "#3c4152","a": "#1e2130","h": "#b07a4a","e": "#7a4a2a","b": "#40220f"};
const W_FLAIL_F0 = [
  "..kijik..",
  ".kifffik.",
  "kifffffik",
  "jifffffcj",
  "kiffffcck",
  ".kiffcck.",
  "..kicck..",
  "..kgggk..",
  "..kgdak..",
  "..kgdak..",
  "..kgdak..",
  "..kgdak..",
  "..kgdak..",
  "..kgaak..",
  "..khhhk..",
  "..khebk..",
  "..khebk..",
  "..khebk..",
  "..khebk..",
  "..khebk..",
  "..khebk..",
  "..khbbk..",
];

export const HERO_SPRITES = {
  mage: compileAnim([MAGE_F0, MAGE_F1], MAGE_PAL, ""),
  paladin: compileAnim([PALADIN_F0, PALADIN_F1], PALADIN_PAL, ""),
  alchemist: compileAnim([ALCH_F0, ALCH_F1], ALCH_PAL, "gl"),
};

export const MONSTER_SPRITES = {
  skeleton: compileAnim([SKEL_F0, SKEL_F1], SKEL_PAL, "a"),
  cultist: compileAnim([CULTIST_F0, CULTIST_F1], CULTIST_PAL, "d"),
  ghoul: compileAnim([GHOUL_F0, GHOUL_F1], GHOUL_PAL, "gh"),
  frost_imp: compileAnim([IMP_F0, IMP_F1], IMP_PAL, "e"),
  boss_vaelgor: compileAnim([VAELGOR_F0, VAELGOR_F1], VAELGOR_PAL, "lr"),
  boss_malakor: compileAnim([MALAKOR_F0, MALAKOR_F1], MALAKOR_PAL, "lo"),
  boss_ignis: compileAnim([IGNIS_F0, IGNIS_F1], IGNIS_PAL, "jlnopqr"),
  hellknight: compileAnim([HELLKNIGHT_F0, HELLKNIGHT_F1], HELLKNIGHT_PAL, "n"),
  fiend: compileAnim([FIEND_F0, FIEND_F1], FIEND_PAL, "efgh"),
  boss_meshifto: compileAnim([MESHIFTO_F0, MESHIFTO_F1], MESHIFTO_PAL, "mrtvy"),
  boss_beast: compileAnim([BEAST_F0, BEAST_F1], BEAST_PAL, "gmnost"),
};

export const WEAPON_SPRITES = {
  sword: compileSprite(W_SWORD_F0, W_SWORD_PAL, ""),
  paladin_sword: compileSprite(["...k...", "..kwk..", ".kwsdk.", ".kwsdk.", ".kwsdk.", ".kwsdk.", ".kwsdk.", ".kwsdk.", ".kwsdk.", ".kgbgk.", "kggrggk", ".kkhkk.", "..krk..", "..khk..", "..kgk..", "...k..."], {"k": "#18121e", "w": "#f5f1ec", "s": "#b8c2d4", "d": "#696d87", "g": "#ffd77b", "b": "#a87528", "r": "#b12d42", "h": "#56222e"}, ""),
  scepter: compileSprite(W_SCEPTER_F0, W_SCEPTER_PAL, "d"),
  hammer: compileSprite(W_HAMMER_F0, W_HAMMER_PAL, ""),
  flask: compileSprite(W_FLASK_F0, W_FLASK_PAL, "bc"),
  great: compileSprite(W_GREAT_F0, W_GREAT_PAL, ""),
  staff: compileSprite(W_STAFF_F0, W_STAFF_PAL, "ef"),
  rusty: compileSprite(W_RUSTY_F0, W_RUSTY_PAL, ""),
  orb: compileSprite(W_ORB_F0, W_ORB_PAL, "abc"),
  boss_great: compileSprite(W_BOSS_GREAT_F0, W_BOSS_GREAT_PAL, "j"),
  soul_staff: compileSprite(W_SOUL_STAFF_F0, W_SOUL_STAFF_PAL, "gijl"),
  flail: compileSprite(W_FLAIL_F0, W_FLAIL_PAL, ""),
};

// Grip point of each weapon sprite (rotation centre).
export const WEAPON_PIVOT = {"sword": [3,12],"paladin_sword": [3,12],"scepter": [3,9],"hammer": [4,9],"flask": [3,5],"great": [4,18],"staff": [3,12],"rusty": [2,9],"orb": [3,3],"boss_great": [6,28],"soul_staff": [6,26],"flail": [4,17]};

// Hand point on each hero sprite (unflipped, from top-left) and the weapon shown when nothing is equipped.
export const HERO_RIG = {"mage": {"hand": [18,20],"weapon": "staff"},"paladin": {"hand": [8,19],"weapon": "paladin_sword"},"alchemist": {"hand": [18,17],"weapon": "flask"}};

// Monster extras: held weapon, hand point, idle angle, attack motion, hover height.
export const MONSTER_RIG = {"skeleton": {"weapon": "rusty","hand": [16,14],"ang": 0.5,"swing": "melee"},"cultist": {"weapon": "orb","hand": [19,12],"ang": 0,"swing": "float"},"ghoul": {},"frost_imp": {"fly": 6},"boss_vaelgor": {"weapon": "boss_great","hand": [32,32],"ang": 0.15,"swing": "melee"},"boss_malakor": {"weapon": "soul_staff","hand": [32,31],"ang": -0.1,"swing": "cast","fly": 5},"boss_ignis": {},"hellknight": {"weapon": "flail","hand": [20,21],"ang": 0.3,"swing": "melee"},"fiend": {"fly": 6},"boss_meshifto": {},"boss_beast": {}};

// ---------- WORLD PROPS ----------
export const PROP_SPRITES = {
  chest_closed: compileSprite([
    "..kkkkkkkkkkkkkk..",
    ".kbbbbbbbbbbbbbbk.",
    "kbbGGGGGGGGGGGGbbk",
    "kbbbbbbbGGbbbbbbbk",
    "kGGGGGGGGGGGGGGGGk",
    "kbbbbbbbYYbbbbbbbk",
    "kbbbbbbbGGbbbbbbbk",
    "kddddddddddddddddk",
    ".kkkkkkkkkkkkkkkk.",
  ], { k: "#120c0a", b: "#7d4c26", d: "#4f2d14", G: "#d4a135", Y: "#ffe97d" }, "Y"),

  chest_open: compileSprite([
    "..kkkkkkkkkkkkkk..",
    ".kGGGGGGGGGGGGGGk.",
    "kbbbbbbbbbbbbbbbbk",
    ".kkkkkkkkkkkkkkkk.",
    "kYYYYYYYYYYYYYYYYk",
    "kbbbbbbbGGbbbbbbbk",
    "kddddddddddddddddk",
    ".kkkkkkkkkkkkkkkk.",
  ], { k: "#120c0a", b: "#7d4c26", d: "#4f2d14", G: "#d4a135", Y: "#ffe97d" }, "Y"),

  altar: compileSprite([
    ".....kkkkkkkk.....",
    "....kSSSSSSSSk....",
    "...kSSccccccSSk...",
    "..kSSccWWWWccSSk..",
    "...kSSccccccSSk...",
    "..kSSSSSSSSSSSSk..",
    ".kSSDDDDDDDDDDSSk.",
    ".kkkkkkkkkkkkkkkk.",
  ], { k: "#0f1018", S: "#7c8499", D: "#494f61", c: "#3ec8ff", W: "#d8f8ff" }, "cW"),

  hp_pot: compileSprite([
    "...kkk...",
    "...kGk...",
    "..krrrk..",
    ".krrrrRk.",
    ".krrrWRk.",
    ".krrrrrk.",
    "..kkkkk..",
  ], { k: "#14080c", G: "#c29b61", r: "#c92038", R: "#ff6b7a", W: "#ffffff" }, "RW"),

  mp_pot: compileSprite([
    "...kkk...",
    "...kGk...",
    "..kbbbk..",
    ".kbbbbBk.",
    ".kbbbWBk.",
    ".kbbbbbk.",
    "..kkkkk..",
  ], { k: "#080e18", G: "#c29b61", b: "#2068d9", B: "#6bc2ff", W: "#ffffff" }, "BW"),

  gold_coin: compileSprite([
    ".kkkk.",
    "kGYYGk",
    "kYWWYk",
    "kGGGGk",
    ".kkkk.",
  ], { k: "#1f1204", G: "#d99b1e", Y: "#fff07a", W: "#ffffff" }, "YW"),

  gear_drop: compileSprite([
    "...kk...",
    "..kGGk..",
    ".kGSSGk.",
    "kGSSWSSk",
    ".kGSSGk.",
    "..kGGk..",
    "...kk...",
  ], { k: "#100e18", G: "#b88a32", S: "#98a2bd", W: "#ffffff" }, "W"),
};

// ============================================================================
// CAMP NPCs — blacksmith (with anvil) and merchant (with potion crate).
// ============================================================================
const NPC_SMITH_PAL = {"k": "#1b1526","i": "#e8414f","d": "#8f1f3a","o": "#ffffff","n": "#ffd8b0","b": "#432818","a": "#241a33","m": "#ff9db0","j": "#e7a47e","e": "#7a4a30","g": "#6e7686","f": "#8a5a36","h": "#b5793f","l": "#ffd84a","c": "#5a3820"};
const NPC_SMITH_F0 = [
  "........................",
  "........kkkkkkk.........",
  "......kkiiiiiiikk.......",
  ".....kiiiiiiiiiidk......",
  "....kiiooiiiiiiiidk.....",
  "...kiioiiiiiiiiiiidk....",
  "...kiiiiiiiiiiiiiidkkk..",
  "...kdddddddddddddddkidk.",
  "...knnnnnnnnnnnnnnnkkdk.",
  "...knnnnnnnnnnnnnnnk.kk.",
  "...knbbbnnnnnnnbbbnk....",
  "...knnaonnnnnnnaonnk....",
  "...knnaannnnnnnaannk....",
  "...knmnnnnnnnnnnnmjk....",
  "...kjeeeeeeeeeeeeejk....",
  "...keeeeeebbbeeeeeek....",
  "....keeeeeeeeeeeeek.....",
  ".....kkeeeeeeeeekk......",
  "...kkkgkkeeeeekkgkkk....",
  "..knnkggfffffffggknnk...",
  "..knnkgffhffffffgknnk...",
  "..knjkgfffflffffgkjjk...",
  "..kjjkkfffffffffkkjjk...",
  "...kkk.kfffffffck.kkk...",
  "......kkkkkkkkkkk.......",
  ".......keek.keek........",
  ".......kbbk.kbbk........",
  ".......kkkk.kkkk........",
];
const NPC_SMITH_F1 = [
  "........................",
  "........................",
  "........kkkkkkk.........",
  "......kkiiiiiiikk.......",
  ".....kiiiiiiiiiidk......",
  "....kiiooiiiiiiiidk.....",
  "...kiioiiiiiiiiiiidk....",
  "...kiiiiiiiiiiiiiidkkk..",
  "...kdddddddddddddddkidk.",
  "...knnnnnnnnnnnnnnnkkdk.",
  "...knnnnnnnnnnnnnnnk.kk.",
  "...knbbbnnnnnnnbbbnk....",
  "...knnaonnnnnnnaonnk....",
  "...knnaannnnnnnaannk....",
  "...knmnnnnnnnnnnnmjk....",
  "...kjeeeeeeeeeeeeejk....",
  "...keeeeeebbbeeeeeek....",
  "....keeeeeeeeeeeeek.....",
  ".....kkeeeeeeeeekk......",
  "...kkkgkkeeeeekkgkkk....",
  "..knnkggfffffffggknnk...",
  "..knnkgffhffffffgknnk...",
  "..knjkgfffflffffgkjjk...",
  "..kjjkkfffffffffkkjjk...",
  "...kkk.kfffffffck.kkk...",
  "......kkkkkkkkkkk.......",
  ".......kbbk.kbbk........",
  ".......kkkk.kkkk........",
];

const NPC_MERCHANT_PAL = {"k": "#1b1526","j": "#e8414f","e": "#8f1f3a","h": "#8a5a36","i": "#b5793f","c": "#5a3820","n": "#ffd84a","q": "#ffd8b0","a": "#241a33","r": "#ffffff","p": "#ff9db0","m": "#e7a47e","f": "#7a4a30","b": "#432818","g": "#2f8f5a","l": "#4fc27f","d": "#1d5c3a","o": "#ffd27a"};
const NPC_MERCHANT_F0 = [
  "........................",
  "...........kk...........",
  "..........kjjk..........",
  "........kkkjekkk........",
  ".......khhhhhhhhk.......",
  "......khiihhhhhhck......",
  "...kkkknnnnnnnnnnkkkk...",
  "..khhhhhhhhhhhhhhhhhck..",
  "...kkkkkkkkkkkkkkkkkk...",
  ".....kqqqqqqqqqqqqqk....",
  ".....kqqqqqqqqqqqqqk....",
  ".....kqqarqqqqqarqqk....",
  ".....kqqaaqqqqqaaqqk....",
  ".....kqpqqqqqqqqqpmk....",
  ".....kmqqffbbbffqqmk....",
  "......kmqqqqqqqqqmk.....",
  ".kkk...kkkkkkkkkkk......",
  "kfffk.kggggllggggk......",
  "kfbbkkgggllggggggdk.....",
  "kfbbkggggggggggggdk.....",
  "kfbbkqkggnnnggggkqk.....",
  "kfbbkmkggnonggggkmk.....",
  "kbbbkkkgggggggggkkk.....",
  ".kkk..kdddddddddk.......",
  "......kkkkkkkkkkk.......",
  ".......kbbk.kbbk........",
  ".......kbbk.kbbk........",
  ".......kkkk.kkkk........",
];
const NPC_MERCHANT_F1 = [
  "........................",
  "........................",
  "...........kk...........",
  "..........kjjk..........",
  "........kkkjekkk........",
  ".......khhhhhhhhk.......",
  "......khiihhhhhhck......",
  "...kkkknnnnnnnnnnkkkk...",
  "..khhhhhhhhhhhhhhhhhck..",
  "...kkkkkkkkkkkkkkkkkk...",
  ".....kqqqqqqqqqqqqqk....",
  ".....kqqqqqqqqqqqqqk....",
  ".....kqqarqqqqqarqqk....",
  ".....kqqaaqqqqqaaqqk....",
  ".....kqpqqqqqqqqqpmk....",
  ".....kmqqffbbbffqqmk....",
  "......kmqqqqqqqqqmk.....",
  ".kkk...kkkkkkkkkkk......",
  "kfffk.kggggllggggk......",
  "kfbbkkgggllggggggdk.....",
  "kfbbkggggggggggggdk.....",
  "kfbbkqkggnnnggggkqk.....",
  "kfbbkmkggnonggggkmk.....",
  "kbbbkkkgggggggggkkk.....",
  ".kkk..kdddddddddk.......",
  "......kkkkkkkkkkk.......",
  ".......kbbk.kbbk........",
  ".......kkkk.kkkk........",
];

const PROP_ANVIL_PAL = {"k": "#1b1526","b": "#7d88a3","c": "#b6bccb","a": "#3a4258"};
const PROP_ANVIL_F0 = [
  "....kkkkkkkkkkkkkk",
  "kkkkbbbbbbbbbbbbbk",
  "kccbbbbbbbbbbbbbak",
  ".kkaaaaaaaaaaaaaak",
  "....kkabbbbbaakk..",
  ".....kaabbbbaak...",
  ".....kaaaaaaak....",
  "....kkaaaaaaaakk..",
  "...kbbbbbbbbbbbak.",
  "...kkkkkkkkkkkkkk.",
];

const PROP_CRATE_PAL = {"k": "#1b1526","j": "#ffffff","f": "#e8414f","g": "#45ff6b","h": "#59d0ff","i": "#d4ffb8","b": "#8f1f3a","d": "#2a6cc8","e": "#b5793f","c": "#8a5a36","a": "#5a3820"};
const PROP_CRATE_F0 = [
  "...kk..kk...kk....",
  "..kjfk.kjk.kgk....",
  "..kffkkhhk.kggk...",
  ".kffffkhhhkkgigk..",
  ".kfbfbkhdhkggggk..",
  "kkkkkkkkkkkkkkkkkk",
  "keccccccccccccccek",
  "kcaaaaaaaaaaaaack.",
  "kceccccccccccecck.",
  "kcaccccccccccacck.",
  "kccecccccccceccck.",
  "kcaaaaaaaaaaaaack.",
  "kkkkkkkkkkkkkkkkk.",
];
export const NPC_SPRITES = {
  smith: compileAnim([NPC_SMITH_F0, NPC_SMITH_F1], NPC_SMITH_PAL, ""),
  merchant: compileAnim([NPC_MERCHANT_F0, NPC_MERCHANT_F1], NPC_MERCHANT_PAL, "o"),
  anvil: compileSprite(PROP_ANVIL_F0, PROP_ANVIL_PAL, ""),
  crate: compileSprite(PROP_CRATE_F0, PROP_CRATE_PAL, "ij"),
};
export const NPC_RIG = { smith: { hand: [19, 21], weapon: "hammer" } };
