import { hex } from "../pixelfx/core/color.js";

export const TILE = 16;

// Tile types: 0 = void/solid wall, 1 = stone floor, 2 = carpet/ornate center, 3 = pillar/obstacle
export const FLOOR_THEMES = {
  0: {
    name: "Thánh Đường Tro Tàn (Khu An Toàn)",
    bg: "#09080f",
    floorA: "#24212e",
    floorB: "#2b2738",
    crack: "#181520",
    carpet: "#4d1d2b",
    carpetTrim: "#8a5a24",
    wallTop: "#14121c",
    wallFace: "#3a354a",
    wallTrim: "#56506b",
    torchTint: null,
  },
  1: {
    name: "Hầm Mộ Kẻ Sa Ngã",
    bg: "#07070c",
    floorA: "#1d1b26",
    floorB: "#23212e",
    crack: "#12101a",
    carpet: "#381826",
    carpetTrim: "#6e4c28",
    wallTop: "#100f17",
    wallFace: "#302d3d",
    wallTrim: "#4a465e",
    torchTint: null,
  },
  2: {
    name: "Băng Ngục Vĩnh Dạ",
    bg: "#060912",
    floorA: "#182233",
    floorB: "#1e2a3e",
    crack: "#0f1624",
    carpet: "#1d3d59",
    carpetTrim: "#538cb8",
    wallTop: "#0c121f",
    wallFace: "#273854",
    wallTrim: "#425c85",
    torchTint: ["#102048", "#1c48a8", "#3888ff", "#88ccff", "#e8f6ff"],
  },
  3: {
    name: "Ngai Vàng Tro Tàn",
    bg: "#0d0608",
    floorA: "#241316",
    floorB: "#2c171b",
    crack: "#4d1914",
    carpet: "#541317",
    carpetTrim: "#b56c1b",
    wallTop: "#160a0c",
    wallFace: "#3d1e22",
    wallTrim: "#662d28",
    torchTint: null,
  },
  4: {
    name: "Ngục Xích Huyết",
    bg: "#0c0507",
    floorA: "#2a1218",
    floorB: "#321620",
    crack: "#170a0e",
    carpet: "#3a0f1a",
    carpetTrim: "#2f8a2a",
    wallTop: "#120709",
    wallFace: "#3a1820",
    wallTrim: "#5e2a30",
    torchTint: ["#0a2a08", "#1a6a14", "#3ccf2a", "#9dff6a", "#efffd8"],
  },
  5: {
    name: "Hang Ma Khẩu",
    bg: "#060408",
    floorA: "#16121a",
    floorB: "#1c1720",
    crack: "#0b080e",
    carpet: "#2a1040",
    carpetTrim: "#6a24c8",
    wallTop: "#08060a",
    wallFace: "#241c2a",
    wallTrim: "#3a2a44",
    torchTint: ["#1a0830", "#3a1260", "#6a24c8", "#c99cff", "#f6eaff"],
  },
};

function hash2(x, y, s = 1337) {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Floor 5 is the beast's lair (reached from floor 4's purple portal).
export const LAIR_FLOOR = 5;

export function generateFloor(floorNum, opts = {}) {
  const themeKey = floorNum === 0 ? 0 : floorNum === LAIR_FLOOR ? 5 : ((floorNum - 1) % 4) + 1;
  const theme = FLOOR_THEMES[themeKey];

  if (floorNum === 0) {
    // Safe Sanctuary Camp
    const cols = 46, rows = 30;
    const grid = new Uint8Array(cols * rows);
    const carve = (x0, y0, w, h, val = 1) => {
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          if (x > 1 && y > 2 && x < cols - 2 && y < rows - 2) grid[y * cols + x] = val;
        }
      }
    };
    carve(6, 5, 34, 20, 1);
    carve(19, 10, 8, 9, 2); // central stone dais
    // Decorative pillars
    [[11, 8], [34, 8], [11, 21], [34, 21]].forEach(([px, py]) => {
      grid[py * cols + px] = 3;
    });
    // Tiles under the props painted in assets/camp/camp.png: forge, weapon rack, stall, crates, tent, barrels, benches
    [[8, 5, 3, 2], [14, 5, 3, 1], [17, 5, 5, 2], [27, 5, 2, 1], [36, 5, 4, 4], [7, 23, 2, 2], [21, 11, 4, 1], [21, 17, 4, 1]]
      .forEach(([x, y, w, h]) => carve(x, y, w, h, 3));

    const spawn = { x: 14 * TILE, y: 15 * TILE };
    const campfire = { x: 23 * TILE, y: 14.5 * TILE };
    // Blacksmith (anvil on his right) and merchant (potion crate on his right) replace the old altar
    const npcs = [
      { id: "smith", name: "Thợ Rèn", x: 12.5 * TILE, y: 10 * TILE, prop: "anvil", propX: 14.8 * TILE, propY: 10 * TILE },
      { id: "merchant", name: "Thương Nhân", x: 18.5 * TILE, y: 10 * TILE, prop: "crate", propX: 20.8 * TILE, propY: 10 * TILE },
      // Story: Elra by the fire, Mira behind her, Garrick on the other side (the game hides whoever has left)
      { id: "mira", name: "Mira", x: 19.2 * TILE, y: 14.1 * TILE },
      { id: "elra", name: "Elra", x: 20.7 * TILE, y: 15.3 * TILE },
      { id: "garrick", name: "Garrick", x: 25.6 * TILE, y: 15.4 * TILE },
    ];
    const portal = { x: 34 * TILE, y: 14.5 * TILE, targetFloor: 1, active: true };
    const torches = [
      { x: 12 * TILE, y: 5 * TILE - 2, type: "brazier" },
      { x: 33 * TILE, y: 5 * TILE - 2, type: "brazier" },
      { x: 22.5 * TILE, y: 5 * TILE - 2, type: "torch" },
      { x: 26 * TILE, y: 5 * TILE - 2, type: "torch" },
    ];
    const rooms = [{ x: 6, y: 5, w: 34, h: 20, cx: 23, cy: 15, type: "camp" }];

    const { pixels, w, h } = bakeMapPixels(grid, cols, rows, theme, floorNum);
    return {
      floorNum,
      themeKey,
      name: theme.name,
      cols, rows, w, h, grid, pixels,
      rooms,
      spawn,
      campfire,
      altar: null,
      npcs,
      portal,
      torches,
      chests: [{ x: 10 * TILE, y: 12 * TILE, opened: false }],
      spawns: [],
      bossRoom: null,
    };
  }

  if (floorNum === LAIR_FLOOR) return generateLair(floorNum, theme, themeKey);

  // Combat floors: 9–11 rooms placed at random on a grid of cells, joined as a branching tree.
  // The boss waits in the room farthest from the start. A dungeon's Tầng Trên (opts.upper) has 7–9 rooms
  // and no boss: its farthest room holds the stairs down, guarded by an elite pack.
  const countMul = opts.mobCountMul || 1;
  const CW = 18, CH = 15, GC = 5, GR = 4;
  const cols = GC * CW + 4, rows = GR * CH + 6;
  const grid = new Uint8Array(cols * rows);

  const target = (opts.upper ? 7 : 9) + ((Math.random() * 3) | 0);
  const cells = [{ c: 0, r: (Math.random() * GR) | 0 }];
  const used = new Set([cells[0].c * 10 + cells[0].r]);
  const edges = [];
  for (let guard = 0; cells.length < target && guard < 4000; guard++) {
    const from = (Math.random() * cells.length) | 0;
    const dirs = [[1, 0], [1, 0], [0, 1], [0, -1], [-1, 0]];
    const [dc, dr] = dirs[(Math.random() * dirs.length) | 0];
    const nc = cells[from].c + dc, nr = cells[from].r + dr;
    if (nc < 0 || nr < 0 || nc >= GC || nr >= GR || used.has(nc * 10 + nr)) continue;
    used.add(nc * 10 + nr);
    edges.push([from, cells.length]);
    cells.push({ c: nc, r: nr });
  }

  // Distance from the start (tree walk) picks the boss room; dead ends become treasure rooms
  const adj = cells.map(() => []);
  for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); }
  const dist = cells.map(() => -1);
  dist[0] = 0;
  const queue = [0];
  while (queue.length) {
    const a = queue.shift();
    for (const b of adj[a]) if (dist[b] < 0) { dist[b] = dist[a] + 1; queue.push(b); }
  }
  let bossIdx = 1;
  for (let i = 1; i < cells.length; i++) {
    if (dist[i] > dist[bossIdx] || (dist[i] === dist[bossIdx] && cells[i].c > cells[bossIdx].c)) bossIdx = i;
  }
  const types = cells.map(() => "mob");
  types[0] = "start";
  types[bossIdx] = opts.upper ? "stairs" : "boss";
  const free = () => types.map((t, i) => i).filter((i) => types[i] === "mob");
  const deadEnds = free().filter((i) => adj[i].length === 1).sort(() => Math.random() - 0.5);
  const treasureN = cells.length >= 10 ? 2 : 1;
  for (let k = 0; k < treasureN; k++) {
    const pick = deadEnds.length ? deadEnds.shift() : free()[(Math.random() * free().length) | 0];
    if (pick !== undefined) types[pick] = "treasure";
  }
  const eliteN = cells.length >= 11 ? 2 : 1;
  for (let k = 0; k < eliteN; k++) {
    const pool = free().sort((a, b) => dist[b] - dist[a]);
    if (pool.length) types[pool[(Math.random() * Math.min(3, pool.length)) | 0]] = "elite";
  }

  // The boss room spreads over a 2×2 block of empty cells when it can (else 2×1 or 1×2), so the fight has space
  const bc = cells[bossIdx];
  const emptyCell = (c, r) => c >= 0 && r >= 0 && c < GC && r < GR && !used.has(c * 10 + r);
  let block = null;
  const dirs2 = [[1, 1], [1, -1], [-1, 1], [-1, -1]].sort(() => Math.random() - 0.5);
  for (const [dc, dr] of dirs2) {
    if (!block && emptyCell(bc.c + dc, bc.r) && emptyCell(bc.c, bc.r + dr) && emptyCell(bc.c + dc, bc.r + dr)) {
      block = { c: Math.min(bc.c, bc.c + dc), r: Math.min(bc.r, bc.r + dr), sc: 2, sr: 2 };
    }
  }
  for (const [dc, dr] of dirs2) {
    if (!block && emptyCell(bc.c + dc, bc.r)) block = { c: Math.min(bc.c, bc.c + dc), r: bc.r, sc: 2, sr: 1 };
    if (!block && emptyCell(bc.c, bc.r + dr)) block = { c: bc.c, r: Math.min(bc.r, bc.r + dr), sc: 1, sr: 2 };
  }
  if (!block) block = { c: bc.c, r: bc.r, sc: 1, sr: 1 };
  const bw = block.sc === 2 ? 30 : 16, bh = block.sr === 2 ? 24 : 13;
  const bossRect = {
    w: bw, h: bh,
    x: 2 + block.c * CW + ((block.sc * CW - bw) >> 1),
    y: 3 + block.r * CH + ((block.sr * CH - bh) >> 1),
  };

  const rooms = [];
  cells.forEach((cell, i) => {
    const boss = types[i] === "boss", big = boss || types[i] === "stairs";
    const w = big ? bossRect.w : 10 + ((Math.random() * 4) | 0);
    const h = big ? bossRect.h : 8 + ((Math.random() * 4) | 0);
    const x0 = 2 + cell.c * CW, y0 = 3 + cell.r * CH;
    const x = big ? bossRect.x : Math.max(2, Math.min(cols - 2 - w, x0 + ((CW - w) >> 1) + (((Math.random() * 3) | 0) - 1)));
    const y = big ? bossRect.y : Math.max(3, Math.min(rows - 2 - h, y0 + ((CH - h) >> 1) + (((Math.random() * 3) | 0) - 1)));
    for (let ty = y; ty < y + h; ty++) {
      for (let tx = x; tx < x + w; tx++) grid[ty * cols + tx] = 1;
    }
    if (boss) {
      for (let ty = y + 4; ty < y + h - 4; ty++) {
        for (let tx = x + 3; tx < x + w - 3; tx++) grid[ty * cols + tx] = 2;
      }
      grid[(y + 3) * cols + (x + 3)] = 3;
      grid[(y + 3) * cols + (x + w - 4)] = 3;
      grid[(y + h - 4) * cols + (x + 3)] = 3;
      grid[(y + h - 4) * cols + (x + w - 4)] = 3;
    }
    rooms.push({ id: i, x, y, w, h, cx: x + w / 2, cy: y + h / 2, type: types[i], seen: i === 0 });
  });

  // Corridors remember their own tiles so unexplored paths can be dimmed
  const corridors = edges.map(([a, b]) => {
    const tiles = carveCorridorTiles(grid, cols, rows, rooms[a].cx, rooms[a].cy, rooms[b].cx, rooms[b].cy);
    return { a, b, tiles };
  });

  // Tầng Trên: the stairs down stand against the north wall of the farthest room, 7 tiles wide, clear of
  // corridors; the 2 rows of floor under them are blocked (4: floor that cannot be walked on)
  let stairs = null;
  if (opts.upper) {
    const r = rooms[bossIdx], SW = 7;
    const fits = (x) => {
      for (let tx = x - 1; tx <= x + SW; tx++) if (grid[(r.y - 1) * cols + tx] !== 0) return false;
      for (let ty = r.y; ty < r.y + 2; ty++) for (let tx = x; tx < x + SW; tx++) if (grid[ty * cols + tx] !== 1) return false;
      return true;
    };
    const mid = Math.round(r.cx - SW / 2);
    let sx = -1;
    for (let d = 0; d <= r.w && sx < 0; d++) {
      for (const x of [mid - d, mid + d]) if (sx < 0 && x >= r.x + 3 && x + SW <= r.x + r.w - 3 && fits(x)) sx = x;
    }
    if (sx >= 0) {
      for (let ty = r.y; ty < r.y + 2; ty++) for (let tx = sx; tx < sx + SW; tx++) grid[ty * cols + tx] = 4;
      stairs = { x: (sx + SW / 2) * TILE, y: (r.y + 2) * TILE + 6, artX: sx * TILE + 3, artY: (r.y - 1) * TILE - 6, active: false };
    } else {
      // no clear wall (very rare): the stairs open in the floor at the room's centre, nothing blocked
      stairs = { x: r.cx * TILE, y: r.cy * TILE + 26, artX: r.cx * TILE - 52, artY: r.cy * TILE - 22, active: false };
    }
  }

  const torches = [];
  const chests = [];
  const spawns = [];
  const rand = (r, m = 2) => ({
    x: (r.x + m + Math.random() * (r.w - m * 2)) * TILE,
    y: (r.y + m + Math.random() * (r.h - m * 2)) * TILE,
  });
  const mobKinds =
    themeKey === 2 ? ["skeleton", "frost_imp", "cultist"]
    : themeKey === 4 ? ["hellknight", "fiend", "skeleton", "cultist"]
    : ["skeleton", "cultist", "ghoul"];
  const eliteKind = themeKey === 2 ? "frost_imp" : themeKey === 4 ? "hellknight" : "cultist";
  const guardKinds = themeKey === 4 ? ["fiend", "hellknight"] : ["skeleton", "ghoul"];

  for (const r of rooms) {
    torches.push({ x: (r.x + 2) * TILE, y: r.y * TILE - 2, type: "torch" });
    torches.push({ x: (r.x + r.w - 2) * TILE, y: r.y * TILE - 2, type: "torch" });
    if (r.type === "treasure") {
      chests.push({ x: r.cx * TILE, y: r.cy * TILE, opened: false });
      chests.push({ x: (r.cx - 2) * TILE, y: r.cy * TILE, opened: false });
      for (let i = 0; i < countMul; i++) {
        const pos = rand(r);
        spawns.push({ ...pos, kind: guardKinds[i % guardKinds.length], elite: false });
      }
    } else if (r.type === "mob") {
      const count = (4 + Math.min(3, floorNum)) * countMul;
      for (let i = 0; i < count; i++) {
        spawns.push({ ...rand(r), kind: mobKinds[i % mobKinds.length], elite: false });
      }
    } else if (r.type === "elite") {
      spawns.push({ x: r.cx * TILE, y: r.cy * TILE, kind: eliteKind, elite: true });
      for (let i = 0; i < 2 * countMul; i++) {
        spawns.push({ ...rand(r), kind: guardKinds[i % guardKinds.length], elite: false });
      }
      chests.push({ x: (r.x + r.w - 3) * TILE, y: (r.y + 3) * TILE, opened: false });
    } else if (r.type === "stairs") {
      // the elite pack guarding the stairs down: the stairs open once they are all dead
      spawns.push({ x: r.cx * TILE, y: (r.y + 5) * TILE, kind: eliteKind, elite: true, guard: true });
      for (let i = 0; i < 2 * countMul; i++) {
        spawns.push({ ...rand(r), y: (r.y + 3 + Math.random() * (r.h - 5)) * TILE, kind: guardKinds[i % guardKinds.length], elite: false, guard: true });
      }
    } else if (r.type === "boss") {
      torches.push({ x: (r.x + 2) * TILE, y: (r.y + r.h - 2) * TILE, type: "brazier" });
      torches.push({ x: (r.x + r.w - 2) * TILE, y: (r.y + r.h - 2) * TILE, type: "brazier" });
      const bossKind = ["boss_vaelgor", "boss_malakor", "boss_ignis", "boss_meshifto"][themeKey - 1];
      spawns.push({ x: (r.cx + 2) * TILE, y: r.cy * TILE, kind: bossKind, boss: true });
    }
  }

  const start = rooms[0];
  const bossRoom = rooms[bossIdx];
  const spawn = { x: start.cx * TILE, y: start.cy * TILE };
  let portal = null, portal2 = null;
  if (opts.upper) {
    // Tầng Trên has no boss and no portal onward: the stairs lead down
  } else if (themeKey === 4) {
    // Mephisto's room: gold portal ends the game, purple portal leads to the beast's lair
    portal = { x: (bossRoom.cx - 3) * TILE, y: (bossRoom.cy + 3) * TILE, targetFloor: 0, kind: "end", active: false };
    portal2 = { x: (bossRoom.cx + 3) * TILE, y: (bossRoom.cy + 3) * TILE, targetFloor: LAIR_FLOOR, kind: "lair", active: false };
  } else {
    portal = { x: (bossRoom.x + bossRoom.w - 3) * TILE, y: bossRoom.cy * TILE, targetFloor: floorNum + 1, kind: "next", active: false };
  }
  const backPortal = { x: (start.x + 2.5) * TILE, y: start.cy * TILE, targetFloor: 0, active: true };

  const { pixels, w, h } = bakeMapPixels(grid, cols, rows, theme, floorNum);
  const title = floorNum > 4 ? `Tầng ${floorNum}: Địa Ngục Vô Tận` : `${theme.name} · ${opts.upper ? "Tầng Trên" : "Tầng Dưới"}`;

  return {
    floorNum,
    themeKey,
    name: title,
    cols, rows, w, h, grid, pixels,
    rooms,
    corridors,
    spawn,
    campfire: null,
    altar: null,
    portal,
    portal2,
    backPortal,
    torches,
    chests,
    spawns,
    bossRoom: opts.upper ? null : bossRoom,
    upper: !!opts.upper,
    stairs,
  };
}

// Carve a 3-wide L-shaped corridor between two room centres; returns the tiles it opened.
function carveCorridorTiles(grid, cols, rows, ax, ay, bx, by) {
  const tiles = [];
  let x = Math.round(ax), y = Math.round(ay);
  const tx = Math.round(bx), ty = Math.round(by);
  const paint = (cx, cy) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx > 1 && ny > 2 && nx < cols - 2 && ny < rows - 2 && grid[ny * cols + nx] === 0) {
          grid[ny * cols + nx] = 1;
          tiles.push(ny * cols + nx);
        }
      }
    }
  };
  while (x !== tx) { paint(x, y); x += Math.sign(tx - x); }
  while (y !== ty) { paint(x, y); y += Math.sign(ty - y); }
  paint(tx, ty);
  return tiles;
}

// The beast's lair: a small entry room and a large dark arena.
function generateLair(floorNum, theme, themeKey) {
  const cols = 58, rows = 34;
  const grid = new Uint8Array(cols * rows);
  const defs = [
    { x: 3, y: 12, w: 11, h: 9, type: "start" },
    { x: 22, y: 5, w: 30, h: 24, type: "boss" },
  ];
  const rooms = defs.map((r, i) => {
    for (let ty = r.y; ty < r.y + r.h; ty++) {
      for (let tx = r.x; tx < r.x + r.w; tx++) grid[ty * cols + tx] = 1;
    }
    return { ...r, id: i, cx: r.x + r.w / 2, cy: r.y + r.h / 2, seen: i === 0 };
  });
  const arena = rooms[1];
  for (let ty = arena.y + 5; ty < arena.y + arena.h - 5; ty++) {
    for (let tx = arena.x + 5; tx < arena.x + arena.w - 5; tx++) grid[ty * cols + tx] = 2;
  }
  [[arena.x + 4, arena.y + 4], [arena.x + arena.w - 5, arena.y + 4], [arena.x + 4, arena.y + arena.h - 5], [arena.x + arena.w - 5, arena.y + arena.h - 5]]
    .forEach(([px, py]) => { grid[py * cols + px] = 3; });
  const corridors = [{ a: 0, b: 1, tiles: carveCorridorTiles(grid, cols, rows, rooms[0].cx, rooms[0].cy, arena.cx, arena.cy) }];
  const torches = [];
  for (const r of rooms) {
    torches.push({ x: (r.x + 2) * TILE, y: r.y * TILE - 2, type: "torch" });
    torches.push({ x: (r.x + r.w - 2) * TILE, y: r.y * TILE - 2, type: "torch" });
  }
  torches.push({ x: (arena.x + 2) * TILE, y: (arena.y + arena.h - 2) * TILE, type: "brazier" });
  torches.push({ x: (arena.x + arena.w - 2) * TILE, y: (arena.y + arena.h - 2) * TILE, type: "brazier" });
  const spawns = [{ x: (arena.cx + 4) * TILE, y: arena.cy * TILE, kind: "boss_beast", boss: true }];
  const { pixels, w, h } = bakeMapPixels(grid, cols, rows, theme, floorNum);
  return {
    floorNum,
    themeKey,
    name: theme.name,
    cols, rows, w, h, grid, pixels,
    rooms,
    corridors,
    spawn: { x: rooms[0].cx * TILE, y: rooms[0].cy * TILE },
    campfire: null,
    altar: null,
    portal: { x: arena.cx * TILE, y: (arena.cy + 6) * TILE, targetFloor: 0, kind: "camp", active: false },
    portal2: null,
    backPortal: { x: (rooms[0].x + 2.5) * TILE, y: rooms[0].cy * TILE, targetFloor: 0, active: true },
    torches,
    chests: [],
    spawns,
    bossRoom: arena,
  };
}

function bakeMapPixels(grid, cols, rows, theme, seed) {
  const w = cols * TILE;
  const h = rows * TILE;
  const pixels = new Uint32Array(w * h);

  const C = {
    bg: hex(theme.bg),
    floorA: hex(theme.floorA),
    floorB: hex(theme.floorB),
    crack: hex(theme.crack),
    carpet: hex(theme.carpet),
    carpetTrim: hex(theme.carpetTrim),
    wallTop: hex(theme.wallTop),
    wallFace: hex(theme.wallFace),
    wallTrim: hex(theme.wallTrim),
    pillarDark: hex("#1a1824"),
    pillarMid: hex("#423f54"),
    pillarLit: hex("#6e6a87"),
  };
  pixels.fill(C.bg);

  const setPx = (x, y, c) => {
    if (x >= 0 && y >= 0 && x < w && y < h) pixels[y * w + x] = c;
  };

  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const t = grid[ty * cols + tx];
      const px0 = tx * TILE, py0 = ty * TILE;
      const rnd = hash2(tx, ty, seed + 7);

      if (t >= 1 && t <= 4) {
        // Draw cobblestone floor
        const base = t === 2 ? C.carpet : ((tx + ty) & 1) ? C.floorA : C.floorB;
        for (let y = 0; y < TILE; y++) {
          for (let x = 0; x < TILE; x++) {
            let col = base;
            // Stone tile seams
            if (x === 0 || y === 0 || (x === 8 && y < 8) || (y === 8 && x >= 8)) {
              col = t === 2 ? C.carpetTrim : C.crack;
            } else if (hash2(px0 + x, py0 + y, seed) < 0.08) {
              col = C.crack;
            }
            setPx(px0 + x, py0 + y, col);
          }
        }
        if (t === 3) {
          // Gothic stone pillar
          for (let y = 2; y < TILE - 1; y++) {
            for (let x = 3; x < TILE - 3; x++) {
              const col = (x === 3 || x === TILE - 4 || y === 2 || y === TILE - 2)
                ? C.pillarDark
                : x < 6 ? C.pillarLit : C.pillarMid;
              setPx(px0 + x, py0 + y, col);
            }
          }
        }
        // Wall face above floor tile if north tile is void (0)
        if (ty > 0 && grid[(ty - 1) * cols + tx] === 0) {
          const wy0 = (ty - 1) * TILE;
          for (let y = 0; y < TILE; y++) {
            for (let x = 0; x < TILE; x++) {
              let col = C.wallTop;
              if (y >= 4 && y <= 5) col = C.wallTrim;
              else if (y > 5) {
                const brickEdge = (y === 10 || y === 15 || ((y < 10 ? x : x + 8) % 8 === 0));
                col = brickEdge ? C.wallTop : C.wallFace;
              }
              if (y === TILE - 1 && rnd > 0.65 && x % 4 === 0) col = C.wallTop;
              setPx(px0 + x, wy0 + y, col);
            }
          }
        }
      }
    }
  }

  return { pixels, w, h };
}

export function isWalkable(map, wx, wy, radius = 5) {
  const pts = [
    [wx - radius, wy - radius],
    [wx + radius, wy - radius],
    [wx - radius, wy + 2],
    [wx + radius, wy + 2],
  ];
  for (const [x, y] of pts) {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= map.cols || ty >= map.rows) return false;
    const t = map.grid[ty * map.cols + tx];
    if (t === 0 || t === 3 || t === 4) return false;
  }
  return true;
}
