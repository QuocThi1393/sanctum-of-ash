import { POTION_PRICE,POTION_RECOVERY,expAward,expRequired,reconcileProgress,normalizeTitles,grantTitle,selectTitle,titleBuff,clampResources } from "./progression.js";
import { DEFENSE,rageStats,enemyDamageMul,shotStats,canShoot,clearShot,clearControl,slowMultiplier,stunned,applySlow,applyStun,stepControl,stepCharge } from "./combatBalance.js";
import { FIEND_HEIGHT,fiendTick,drawFiend,resetFiendDeaths,addFiendDeath,stepFiendDeaths,drawFiendDeaths,FIEND_PROJECTILE_RADIUS,drawFiendProjectile } from "./fiendTV.js";
import { HELLKNIGHT_HEIGHT,hellknightTick,hellknightMoved,drawHellknight,resetHellknightDeaths,addHellknightDeath,stepHellknightDeaths,drawHellknightDeaths } from "./hellknightTV.js";
import { FROST_HEIGHT,frostTick,drawFrost,resetFrostDeaths,addFrostDeath,stepFrostDeaths,drawFrostDeaths,frostLocked,clearFrostFreeze,applyFrostFreeze,stepFrostFreeze,drawFrostFreeze,drawFrostRay } from "./frostTV.js";
import { GHOUL_HEIGHT,ghoulTick,ghoulMoved,drawGhoul,resetGhoulDeaths,addGhoulDeath,stepGhoulDeaths,drawGhoulDeaths } from "./ghoulTV.js";
import { CULTIST_HEIGHT,cultistTick,cultistMoved,drawCultist,resetCultistDeaths,addCultistDeath,stepCultistDeaths,drawCultistDeaths } from "./cultistTV.js";
import { SKELETON_HEIGHT,skeletonTick,skeletonMoved,drawSkeleton,resetSkeletonDeaths,addSkeletonDeath,stepSkeletonDeaths,drawSkeletonDeaths } from "./skeletonTV.js";
import { resetPaladin,stepPaladin,paladinAction,paladinPose } from "./paladinLive.js";
import { drawGroundLoot } from "./groundLoot.js";
import {loadBeast,readyBeast,drawBeastLive,drawBeast} from "./beastTV.js";
import {darkenBeastRoom} from "./beastPalette.js";
import {startBeast,updateBeast,resetBeast,beastPose,beastDistance} from "./beastCombat.js";
import {loadMephisto,readyMephisto,mephPose,drawMephistoLive,drawMephisto} from "./mephistoTV.js";
import {darkenMephistoRoom} from "./mephistoPalette.js";
import { loadIgnis, drawIgnisLive } from "./ignisTV.js";
import {darkenIgnisRoom} from "./ignisPalette.js";
import {clearIgnis,ignisLocked,stepIgnis,castIgnisHook,castIgnisCone,drawIgnisCombat,ignitePose} from "./ignisCombat.js";
import { loadMalakor, drawMalakorLive } from "./malakorTV.js";
import { CLASSES } from "./classes.js";
import { generateFloor, isWalkable, TILE, FLOOR_THEMES, LAIR_FLOOR } from "./dungeon.js";
import { FxManager, FX_LIB } from "./fxManager.js";
import { HERO_SPRITES, MONSTER_SPRITES, PROP_SPRITES, drawCompiledSprite, drawHeldWeapon, swingAngle, HERO_RIG, MONSTER_RIG, DROP_ICONS, loadDropIcons, NPC_SPRITES, NPC_RIG } from "./sprites.js";
import { generateItem, rollRarity, formatItemStats, RARITIES, ITEM_ICONS, itemLabel, itemTag, setNextItemId, takeItemId, UNIQUES, UP_MAX, upgradeCost, upgradeRate, upgradeStat, upgradeBonus, rollUpgradeStat, salvageDust, makeStoryUnique, makeUnique, refreshStoryUnique } from "./loot.js";
import { sfx } from "./audio.js";
import { VfxPlayer, loadVfx } from "./vfx.js";
import { music } from "./music.js";
import { painterFor } from "../pixelfx/core/fx.js";
import { hex } from "../pixelfx/core/color.js";
import { PaladinDetail, NpcDetail, VaelgorDetail } from "./paladinDetail.js";
import { newStory, CHAPTERS, BOSS_STORY, PAGES } from "./story.js";
import { loadVaelgorTV, drawVaelgorTV, duration as vaelDuration, vaelgorTVReady } from "./vaelgorTV.js";

// The camp painted with pixelcore (assets/camp/camp.png, the size of the camp map): once loaded it replaces the
// camp's plain tiles. The fire, braziers, torches, portal, NPCs and their props are still drawn on top of it.
const CAMP_ART = { pixels: null, game: null };
if (typeof Image !== "undefined" && typeof document !== "undefined") {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    CAMP_ART.pixels = new Uint32Array(g.getImageData(0, 0, img.width, img.height).data.buffer);
    const f = CAMP_ART.game?.floor;
    if (f && f.floorNum === 0 && f.w === img.width && f.h === img.height) f.pixels = CAMP_ART.pixels;
  };
  img.src = "assets/camp/camp.png";
}

// The stairs down of a Tầng Trên (assets/props/stairs_down.png, 105 × 48): stamped into the floor's map once loaded
const STAIRS_ART = { pixels: null, w: 0, h: 0, game: null };
if (typeof Image !== "undefined" && typeof document !== "undefined") {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    Object.assign(STAIRS_ART, { pixels: new Uint32Array(g.getImageData(0, 0, img.width, img.height).data.buffer), w: img.width, h: img.height });
    stampStairs(STAIRS_ART.game?.floor);
  };
  img.src = "assets/props/stairs_down.png";
}
function stampStairs(f) {
  const a = STAIRS_ART, st = f?.stairs;
  if (!st || st.stamped || !a.pixels) return;
  st.stamped = true;
  for (let y = 0; y < a.h; y++) {
    for (let x = 0; x < a.w; x++) {
      const c = a.pixels[y * a.w + x];
      const wx = st.artX + x, wy = st.artY + y;
      if ((c >>> 24) >= 128 && wx >= 0 && wy >= 0 && wx < f.w && wy < f.h) f.pixels[wy * f.w + wx] = c;
    }
  }
}

const VIEW_W = 480;
const VIEW_H = 270;
const BOSS_SOFT_HIT = hex("#c9a27e"); // Low graphics: the warm light a hit boss is tinted with

// Difficulty tuning — change these numbers to make the game easier or harder.
const DIFF = {
  mobAtk: 3.12,       // normal monsters & elites: damage ×3,12 (2,4 +30%)
  mobHp: 5.07,        // normal monsters & elites: HP ×5,07 (3,9 +30%)
  eliteHp: 3,         // elites on top of that: HP ×3
  eliteAtk: 2,        // elites on top of that: damage ×2
  mobCount: 2,        // monsters per room ×2
  bossMul: 3,         // bosses: HP, damage, move speed ×3
  bossAtkSpd: 1.5,    // bosses: attack speed ×1,5
  bossEnrage: 1.3,    // bosses below 50% HP: damage, move speed, attack speed ×1,3
  bossSkillMul: 0.85, // every boss special attack hits at 85% of its listed strength
  hellMul: 2,         // Địa Ngục difficulty: monster stats ×2 (items dropped ×2 too)
  hellBossHp: 2.2,    // Địa Ngục bosses: HP ×2,2
  hellBossAtk: 2.4,   // Địa Ngục bosses: damage ×2,4
  hellBossSpd: 1.8,   // Địa Ngục bosses: move speed and attack speed ×1,8
  gearDropMul: 0.5,   // item drop chances ×0.5 (monsters, elites, chests); a boss always drops 2 items
  bossAtkUp: 1.25,    // bosses except Hắc Viêm Ma Khẩu: damage ×1,25
  meleeBossSpd: 0.7,  // close-combat bosses (Vaelgor, Ma Khẩu): move speed ×0,7
  rangedBossShot: 1.5, // ranged bosses (Malakor, Ignis, Mephisto): their shots fly ×1,5 faster
  rangedBossSkillCd: 0.8, // ranged bosses: special attacks come back ×0,8 sooner
  beastBeam: [500, 1000], // Ma Khẩu's three fire beams: damage before armor (Thường, Địa Ngục)
  potionDropMul: 0.5, // potion drop chances from monsters, elites and chests ×0,5 (bosses still drop 1 + 1)
};
// Forging at the camp: price and the chance of each item level, by the hero's level.
// Item levels: Lv 1 = gear of Hầm 1 – 3, Lv 2 = Hầm 4 and Hang Ma Khẩu, Lv 3 and Lv 4 = the same in Địa Ngục; the last share is a Unique.
// The rarity rolls like a chest in the deepest dungeon reached.
export const FORGE = [
  { upTo: 5, cost: 300, after: 250, lv: [60, 40, 0, 0, 0] },
  { upTo: 10, cost: 500, after: 440, lv: [40, 35, 25, 0, 0] },
  { upTo: 15, cost: 700, after: 630, lv: [25, 40, 30, 5, 0] },
  { upTo: 25, cost: 900, after: 820, lv: [0, 30, 44, 25, 1] },
  { upTo: 30, cost: 1200, after: 1110, lv: [0, 0, 40, 55, 5] },
];
// Bụi lấp lánh from forging, by rarity; enough of it buys a random Unique at the smith
export const SPARKLE = { magic: 1, rare: 2, legendary: 3, trade: 350 };
export function forgeRow(level) {
  return FORGE.find((r) => level <= r.upTo) || FORGE[FORGE.length - 1];
}
// Forge price for this hero: cheaper once the golden hammer went back to the smith
export function forgeCost(p) {
  const row = forgeRow(p.level);
  return titleBuff(p).forgeDiscount ? row.after : row.cost;
}
// Búa vàng quest: chance Ignis (boss of dungeon 3) gives the hammer while the quest is on; rewards
export const HAMMER = { chance: 0.33, returnGold: 5000, sellGold: 50000, greedPrice: 100000, buff: 0.05 };
const vnNum = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); // 50000 → 50.000
// Highest level a hero can reach (no more EXP after it)
export const MAX_LEVEL = 30;
// EXP to next level: +42% through 12, +25% through 24, then +20%.
export function expNeed(level) {
  return expRequired(level);
}
// Potions a hero can carry of each kind, and how close gold and potions must be to fly to him (px)
export const POTION_MAX = 25;
const PICKUP_RANGE = 56;
// Giáp: damage taken × (1 − Giáp ÷ (Giáp + ARMOR_K)), the cut never above ARMOR_CAP
const ARMOR_K = 120;
const ARMOR_CAP = 0.6;
// Tôi Luyện: a passive that opens once the five skills are at level 3; each point gives +5 STR, DEX, INT and VIT
export const TEMPER_MAX = 15;
export const TEMPER_PER = 5;
// Skill levels 1–3: damage multiplier and cooldown multiplier
// Two lines each boss says before the fight (the last button reads "Chiến đấu")
const BOSS_LINES = {
  boss_vaelgor: ["Hầm Mộ này là đất của người chết. Kẻ còn thở như ngươi không có chỗ ở đây.",
    "Rút kiếm đi. Ta sẽ cho ngươi một cái chết xứng với hiệp sĩ!"],
  boss_malakor: ["Ba trăm mùa đông ta đã sống nhờ những linh hồn lạc lối như ngươi.",
    "Đứng yên nào... cây trượng của ta đang đói."],
  boss_ignis: ["Mọi thứ rồi sẽ thành tro. Thánh Đường này, thành phố kia... và cả ngươi.",
    "Lại gần ngọn lửa thêm chút nữa đi, kẻ lữ hành!"],
  boss_meshifto: ["Kẻ phàm trần... ngươi dám bước vào Ngục Xích Huyết?",
    "Mỗi sợi xích trên người ta trói một linh hồn. Linh hồn ngươi sẽ là sợi tiếp theo!"],
  boss_beast: ["(Ba cái đầu cùng ngẩng lên. Lửa đen nhỏ giọt từ những hàm răng...)",
    "GRRRAAAOOO!!!"],
};

const SKILL_DMG_MUL = [1, 1.4, 1.9];
const SKILL_CD_MUL = [1, 1, 0.8];
const DASH_CD_MUL = [1, 0.83, 0.67];
const SAVE_PREFIX = "soa_save_";
const META_KEY = "soa_meta";

const MONSTER_DEFS = {
  skeleton: { name: "Chiến Binh Xương", hp: 58, atk: 12, spd: 38, range: 18, cd: 1.1, exp: 19, sprite: "skeleton", ranged: false },
  cultist:  { name: "Tín Đồ Hắc Ám",    hp: 30, atk: 22, spd: 32, range: 220, cd: 1.75, exp: 24, sprite: "cultist", ranged: true, projCol: "#c84bff" },
  ghoul:    { name: "Ma Xác Độc",        hp: 77, atk: 11, spd: 35, range: 12, cd: 0.95, exp: 20, sprite: "ghoul", ranged: false },
  frost_imp:{ name: "Quỷ Băng",          hp: 39, atk: 18, spd: 55, range: 250, cd: 1.3, exp: 38, sprite: "frost_imp", ranged: true, projCol: "#62dcff" },

  boss_vaelgor: { name: "Lord Vaelgor — Kỵ Sĩ Tử Thần", hp: 4200, atk: 36, spd: 40, range: 36, cd: 1.25, exp: 440, sprite: "boss_vaelgor", boss: true },
  boss_malakor: { name: "Archlich Malakor — Đại Pháp Sư", hp: 3600, atk: 47, spd: 36, range: 250, cd: 1.4, exp: 580, sprite: "boss_malakor", boss: true, ranged: true, projCol: "#7fe0ff" },
  boss_ignis:   { name: "Ignis — Chúa Tể Tro Tàn",       hp: 6600, atk: 35, spd: 35, range: 130, cd: 1.5, exp: 800, sprite: "boss_ignis", boss: true, ranged: true, projCol: "#ff8a2e" },

  hellknight:   { name: "Hiệp Sĩ Địa Ngục", hp: 120, atk: 24, spd: 30, range: 15, cd: 1.7, exp: 44, sprite: "hellknight", ranged: false },
  fiend:        { name: "Ác Ma Lửa",        hp: 35, atk: 40, spd: 46, range: 300, cd: 1, exp: 49, sprite: "fiend", ranged: true, projCol: "#ff9a2e" },
  boss_meshifto: { name: "Chúa Quỷ Mephisto", hp: 5700, atk: 32, spd: 40, range: 120, cd: 1.3, exp: 1100, sprite: "boss_meshifto", boss: true, ranged: true, projCol: "#9fdcff" },
  boss_beast:    { name: "Hắc Viêm Ma Khẩu",  hp: 4500, atk: 38, spd: 40, range: 38, cd: 1.1, exp: 1900, sprite: "boss_beast", boss: true },
};

export class Game {
  constructor(canvas, minimapCanvas, uiCallbacks) {
    this.canvas = canvas;
    this.canvas.width = VIEW_W;
    this.canvas.height = VIEW_H;
    this.ctx = canvas.getContext("2d");
    this.paladinDetail = new PaladinDetail(canvas);
    this.vaelgorDetail = null;
    this.devTest = null;
    this.npcDetails = {smith: new NpcDetail(canvas,"smith"), merchant: new NpcDetail(canvas,"merchant")};
    for (const id of ["elra", "mira", "garrick", "garrick_corpse"]) this.npcDetails[id] = new NpcDetail(canvas, id); // story characters

    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas.getContext("2d");

    this.ui = uiCallbacks;
    this.fx = new FxManager(VIEW_W, VIEW_H);
    this.vfx = new VfxPlayer(); // pre-rendered effect clips (assets/vfx)
    // Gamepad state, filled every frame by main.js (gamepad.js): left stick, right-stick angle, RT held
    this.pad = { active: false, move: { x: 0, y: 0 }, aim: null, attack: false, lastMoveAng: null };

    this.keys = new Set();
    this.mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false, worldX: 0, worldY: 0 };

    this.state = "menu"; // menu | playing | dead
    this.floor = null;
    this.highestFloor = 1;
    this.hellUnlocked = false; // this hero beat Hắc Viêm Ma Khẩu: Địa Ngục opens
    this.hellCleared = 0;      // Địa Ngục dungeons 1–4 whose boss is down (its own progress)
    this.player = null;
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.drops = [];
    this.pendingStrikes = [];

    this.camX = 0;
    this.camY = 0;
    this.shakeT = 0;
    this.shakeAmp = 0;
    this.hitStop = 0;
    this.bossAnnounced = false;
    this.campfireHealAcc = 0;
    this.lastHudPush = 0;
    this.lastTime = 0;
    this.running = false;
    this.gfxLow = false; // low graphics mode: no fog, fewer glows, 30 fps, minimap 5 times a second
    this.minimapAt = 0;
    this.perf = { frames: 0, work: 0 }; // for the speed readout in Settings: frames drawn and time spent on them
    this.difficulty = "normal"; // normal | hell
    this.meta = Game.loadMeta(); // { hellUnlocked }
    this.lastSave = 0;

    loadDropIcons([...ITEM_ICONS, "081_gold_coin", "031_red_health_potion", "032_blue_mana_potion", "quest_hammer", "drop_journal_page"]);
    loadVfx();
  }

  // ---------- Save / load (browser storage, one save per class) ----------
  static loadMeta() {
    let m = null;
    try { m = JSON.parse(localStorage.getItem(META_KEY)); } catch { /* storage unavailable */ }
    m = m || { hellUnlocked: false };
    m.collection = m.collection || {}; // Unique items put away, shared by every hero on this device: { uniqueId: item }
    return m;
  }
  static saveInfo(classId) {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_PREFIX + classId));
      return s && s.player ? { level: s.player.level, highestFloor: s.highestFloor || 1 } : null;
    } catch { return null; }
  }
  static deleteSave(classId) {
    try { localStorage.removeItem(SAVE_PREFIX + classId); } catch { /* storage unavailable */ }
  }
  saveMeta() {
    if (this.devTest) return;
    try { localStorage.setItem(META_KEY, JSON.stringify(this.meta)); } catch { /* storage unavailable */ }
  }
  saveGame() {
    if (this.devTest) { this.lastSave = performance.now(); return true; }
    const p = this.player;
    if (!p) return;
    const keep = ["level", "exp", "nextExp", "statPoints", "str", "dex", "int", "vit", "gold", "hpPotions", "mpPotions",
      "equipped", "inventory", "skillLv", "skillPoints", "kills", "playTime", "dust", "sparkle", "autoHp", "autoMp", "quest", "greed", "unlockedTitles", "activeTitle", "story"];
    const data = { classId: p.classId, highestFloor: this.highestFloor, cleared: this.cleared,
      hellUnlocked: this.hellUnlocked, hellCleared: this.hellCleared, player: {} };
    for (const k of keep) data.player[k] = p[k];
    try { localStorage.setItem(SAVE_PREFIX + p.classId, JSON.stringify(data)); } catch { return false; }
    this.lastSave = performance.now();
    return true;
  }

  startClass(classId, opts = {}) {
    const cls = CLASSES[classId];
    if (!cls) return;
    sfx.init();

    this.player = {
      classId,
      cls,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      flip: false,
      level: 1,
      exp: 0,
      nextExp: 50,
      statPoints: 0,
      str: cls.baseStats.str,
      dex: cls.baseStats.dex,
      int: cls.baseStats.int,
      vit: cls.baseStats.vit,
      hp: cls.baseStats.hp,
      mp: cls.baseStats.mp,
      gold: 60,
      hpPotions: 3,
      mpPotions: 2,
      equipped: { weapon: null, armor: null, relic: null, relic2: null },
      inventory: [],
      skillLv: { basic: 0, q: 0, e: 0, r: 0, dash: 0 },
      skillPoints: 1,
      playTime: 0,
      dust: 0,
      autoHp: 30,
      autoMp: 20,
      autoPotCd: 0,
      cooldowns: { basic: 0, q: 0, e: 0, r: 0, dash: 0 },
      shieldT: 0,
      hasteT: 0,
      dashT: 0,
      dashVx: 0,
      dashVy: 0,
      invulnT: 0,
      flashT: 0,
      walkPhase: 0,
      kills: 0,
      quest: "none", // Búa vàng: none (not taken) · active · have (carrying the hammer) · returned · sold
      greed: false,  // bought Price of Greed from the merchant
      story: newStory(), // Lời Kể Bên Tàn Lửa: chapters heard, journal pages, ending (js/story.js)
      unlockedTitles: [], // activeTitle undefined until save migration
      stillT: 0,     // seconds without moving, attacking or being hit (The Amulet or Eternal)
      spearT: 0,     // Spear of Athena: seconds since the last sure crit
      nemeanT: 0,    // The Nemean Lion Pelt: damage bonus time after a dash
      aegisT: 0,     // Zeus' Aegis: time left at 1 Máu without dying
      aegisCd: 0,    // Zeus' Aegis: time until it works again
      phoenixUsed: false, // Phoenix Soul: used in this dungeon
    };

    this.highestFloor = 1;
    this.cleared = 0; // dungeons 1–4 whose boss is down: the next one can be chosen at the camp portal
    this.hellUnlocked = false;
    this.hellCleared = 0;
    this.difficulty = "normal";
    if (opts.continueSave) {
      try {
        const s = JSON.parse(localStorage.getItem(SAVE_PREFIX + classId));
        if (s && s.player) {
          Object.assign(this.player, s.player);
          if (!s.player.story) this.player.story = { ...newStory(), intro: true }; // a save from before the story: no opening cutscene
          this.player.equipped = { weapon: null, armor: null, relic: null, relic2: null, ...s.player.equipped };
          this.highestFloor = s.highestFloor || 1;
          this.cleared = s.cleared ?? Math.max(0, Math.min(4, this.highestFloor - 1)); // older saves: reaching a floor means the boss before it fell
          // Địa Ngục is now per hero with its own progress. Older saves: open if Hell was open and this hero beat Mephisto; progress starts over.
          this.hellUnlocked = s.hellUnlocked ?? (!!this.meta.hellUnlocked && this.cleared >= 4);
          this.hellCleared = s.hellCleared ?? 0;
          reconcileProgress(this.player,MAX_LEVEL); // retain EXP, grant crossed levels
          const uids = [...this.player.inventory, ...Object.values(this.player.equipped)].filter(Boolean).map((i) => i.uid);
          setNextItemId(Math.max(0, ...uids) + 1);
        }
      } catch { /* corrupt save: start fresh */ }
    } else if (!this.devTest) {
      Game.deleteSave(classId);
    }

    normalizeTitles(this.player);
    const oldPhase = this.player.story.phase;
    this.player.story = { ...newStory(), ...this.player.story, pages: [...(this.player.story.pages || newStory().pages)],
      shards: [...(this.player.story.shards || newStory().shards)] };
    if (oldPhase === undefined) this.migrateQuests();
    this.journalSync(true);
    // Quest Uniques (.NV) from before: down to Lv 3 power, in the bag, worn and in the Collection
    const pl = this.player;
    for (const it of [...pl.inventory, ...Object.values(pl.equipped || {}), ...Object.values(this.meta.collection)]) refreshStoryUnique(it);
    const stats = this.getDerivedStats();
    this.player.hp = stats.maxHp;
    this.player.mp = stats.maxMp;

    this.loadFloor(0); // Start at Sanctuary Campfire!
    this.state = "playing";
    this.fx.addText(this.player.x, this.player.y - 26, "SANCTUARY CAMP", "#ffd94a", true);
    this.pushHud(true);
    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  getDerivedStats() {
    const p = this.player;
    const b = p.cls.baseStats;
    const eq = { atk: 0, def: 0, hp: 0, mp: 0, crit: 0, str: 0, dex: 0, int: 0, vit: 0, spd: 0 };
    const fx = { manaShield: 0, spdPct: 0 }; // fixed lines on gear
    const uq = new Set(); // Unique lines worn
    for (const item of Object.values(p.equipped)) {
      if (!item) continue;
      for (const [k, v] of Object.entries(item.stats)) eq[k] = (eq[k] || 0) + v;
      for (const [k, v] of Object.entries(item.fx || {})) fx[k] = (fx[k] || 0) + v;
      if (item.uniqueId) uq.add(item.uniqueId);
      const up = upgradeStat(item);
      if (item.upLv && up) eq[up] = (eq[up] || 0) + upgradeBonus(item);
    }

    const temper = (p.skillLv.temper || 0) * TEMPER_PER; // Tôi Luyện
    const str = p.str + eq.str + temper;
    const dex = p.dex + eq.dex + temper;
    const int = p.int + eq.int + temper;
    const vit = p.vit + eq.vit + temper;

    // Main stat (Pháp Sư INT, Paladin STR, Alchemist DEX): +1,45 Công and +0,45 Giáp a point.
    // STR gives Pháp Sư and Alchemist +1,75 Máu a point; VIT +9 Máu; INT +6 Mana; DEX +0,25% chí mạng.
    const primary = p.classId === "mage" ? int : p.classId === "paladin" ? str : dex;
    const strHp = p.classId === "paladin" ? 0 : str * 1.75;
    // Buffs come exclusively from the equipped title.
    const buff = titleBuff(p);
    const maxHp = Math.round((b.hp + (p.level - 1) * b.hpPerLevel + vit * 9 + strHp + eq.hp) * buff.hp);
    const maxMp = Math.round((b.mp + (p.level - 1) * b.mpPerLevel + int * 6 + eq.mp) * buff.mp);
    const atk = Math.round((b.atk + (p.level - 1) * b.atkPerLevel + primary * 1.45 + eq.atk)*buff.atk);
    const def = Math.round((b.def + primary * 0.45 + eq.def)*buff.def);
    const crit = Math.min(65, Math.round(b.crit + dex * 0.25 + eq.crit + buff.crit));
    const hasteMul = p.hasteT > 0 ? 1.35 : 1.0;
    const spd = Math.round((b.spd + Math.min(34, dex * 0.75) + eq.spd) * (1 + fx.spdPct / 100) * hasteMul * buff.spd);

    return { maxHp, maxMp, atk, def, crit, spd, str, dex, int, vit, hasteMul, manaShield: fx.manaShield, uq };
  }

  // opts.upper: the dungeon's Tầng Trên (entering a dungeon); opts.viaStairs: down to its Tầng Dưới, same dungeon
  loadFloor(floorNum, opts = {}) {
    resetSkeletonDeaths(this);
    resetCultistDeaths(this);
    resetGhoulDeaths(this);
    resetFrostDeaths(this);
    resetHellknightDeaths(this);
    resetFiendDeaths(this);
    clearFrostFreeze(this);
    clearControl(this);
    clearIgnis(this);
    this.floor = generateFloor(floorNum, { mobCountMul: DIFF.mobCount, upper: !!opts.upper });
    darkenIgnisRoom(this.floor);
    darkenMephistoRoom(this.floor);this.mephDeath=null;darkenBeastRoom(this.floor);this.beastDeath=null;
    CAMP_ART.game = this;
    STAIRS_ART.game = this;
    stampStairs(this.floor);
    if (floorNum === 0 && CAMP_ART.pixels && CAMP_ART.pixels.length === this.floor.w * this.floor.h) this.floor.pixels = CAMP_ART.pixels;
    if (floorNum > this.highestFloor) this.highestFloor = floorNum;
    if (this.difficulty === "hell" && floorNum > 0) this.floor.name += " · Ác Mộng";
    this.fx.clearWorld();
    this.vfx.clear();
    this.enemies = [];
    this.projectiles = [];
    this.hazards = [];
    this.drops = [];
    this.pendingStrikes = [];
    this.bossAnnounced = false;
    // Phoenix Soul and Zeus' Aegis come back in every dungeon (not again on its Tầng Dưới)
    if (floorNum > 0 && this.player && !opts.viaStairs) {
      this.player.phoenixUsed = false;
      this.player.aegisCd = 0;
    }

    this.player.x = this.floor.spawn.x;
    this.player.y = this.floor.spawn.y;
    resetPaladin(this.player);
    this.placeStory(opts);

    // Populate ambient pixelfx
    if (this.floor.campfire) {
      this.fx.addAmbient(FX_LIB.campfire, { x: this.floor.campfire.x, y: this.floor.campfire.y });
    }
    if (this.floor.portal && this.floor.portal.active) {
      this.fx.addAmbient(FX_LIB.portal, { x: this.floor.portal.x, y: this.floor.portal.y + 8 });
    }
    if (this.floor.backPortal) {
      this.fx.addAmbient(FX_LIB.portal, {
        x: this.floor.backPortal.x,
        y: this.floor.backPortal.y + 8,
        palette: ["#0c1a30", "#163b6b", "#2a6cb8", "#5eb8ff", "#b8e6ff", "#ffffff"],
      });
    }

    const torchTint = FLOOR_THEMES[this.floor.themeKey]?.torchTint;
    for (const t of this.floor.torches) {
      const mod = t.type === "brazier" ? FX_LIB.brazier : FX_LIB.torch;
      const opts = { x: t.x, y: t.y, seed: ((t.x + t.y) | 0) % 97 };
      if (torchTint) opts.palette = torchTint;
      this.fx.addAmbient(mod, opts);
    }

    // Spawn enemies & Boss
    for (const sp of this.floor.spawns) {
      const def = MONSTER_DEFS[sp.kind];
      const fScale = 1 + (Math.max(1, floorNum) - 1) * 0.42;
      const eliteMul = sp.elite ? DIFF.eliteHp : 1.0;
      const isHell = this.difficulty === "hell";
      const hell = isHell ? DIFF.hellMul : 1;
      const hpMul = sp.boss ? DIFF.bossMul * (isHell ? DIFF.hellBossHp : 1) : DIFF.mobHp * hell;
      const atkMul = sp.boss ? DIFF.bossMul * (isHell ? DIFF.hellBossAtk : 1) * (sp.kind !== "boss_beast" ? DIFF.bossAtkUp : 1) : DIFF.mobAtk * hell;
      const spdMul = sp.boss ? DIFF.bossMul * (isHell ? DIFF.hellBossSpd : 1) * (def.ranged ? 1 : DIFF.meleeBossSpd) : hell;
      const cdDiv = sp.boss ? DIFF.bossAtkSpd * (isHell ? DIFF.hellBossSpd : 1) : hell;
      const hp = Math.round(def.hp * fScale * eliteMul * hpMul);
      this.enemies.push({
        kind: sp.kind,
        name: sp.elite ? `${def.name} (Tinh Anh)` : def.name,
        sprite: def.sprite,
        x: sp.x,
        y: sp.y,
        homeX: sp.x,
        homeY: sp.y,
        hp,
        maxHp: hp,
        damageReductionPct: DEFENSE[sp.kind]||0,
        atk: Math.round(def.atk * fScale * (sp.elite ? DIFF.eliteAtk : 1) * atkMul),
        spd: def.spd * (sp.elite ? 1.12 : 1) * spdMul,
        range: def.range,
        cd: def.cd / cdDiv,
        cdTimer: Math.random() * 0.6,
        exp: Math.round(def.exp * fScale * (sp.elite ? 2.6 : 1)),
        ranged: !!def.ranged,
        projCol: def.projCol || "#ff5566",
        elite: !!sp.elite,
        boss: !!sp.boss,
        guard: !!sp.guard, // guards the stairs down
        scale: sp.boss ? 1 : 1,
        flip: false,
        flashT: 0,
        freezeT: 0,
        stunT: 0,
        burnT: 0,
        burnDmg: 0,
        poisonT: 0,
        poisonDmg: 0,
        bossSkillCd: 3.0,
        phase: 1,
        alerted: false,
        dormant: !!sp.boss, // bosses stand still until the player talks to them
        room: sp.boss ? this.floor.bossRoom : null,
        outT: 0,
      });
    }

    // Decode and compile the approved native-resolution atlas before the boss encounter.
    if (!this.devTest && this.enemies.some(e => e.kind === "boss_vaelgor")) loadVaelgorTV();
    if ((!this.devTest || this.devTest.hd) && this.enemies.some(e => e.kind === "boss_malakor")) loadMalakor();
    if ((!this.devTest || this.devTest.hd) && this.enemies.some(e => e.kind === "boss_ignis")) loadIgnis();
    if ((!this.devTest || this.devTest.hd) && this.enemies.some(e => e.kind === "boss_meshifto")) loadMephisto();
    if ((!this.devTest || this.devTest.hd) && this.enemies.some(e => e.kind === "boss_beast")) loadBeast();
    this.centerCamera();
    music.play(floorNum === 0 ? "camp" : "dungeon");
    this.ui.onFloorChange?.(this.floor);
    this.pushHud(true);
    this.saveGame();
  }

  startDeveloperTest(floorNum, classId, low, hd) {
    if (!this.devTest) this.meta = {hellUnlocked:false, collection:{}};
    this.devTest = {floorNum, classId, hd:!!hd && (floorNum>=1&&floorNum<=5), hdMs:0, samples:[], lastFrame:0};
    if(this.devTest.hd){if(floorNum===1)loadVaelgorTV();else if(floorNum===2)loadMalakor();else if(floorNum===3)loadIgnis();else if(floorNum===4)loadMephisto();else if(floorNum===5)loadBeast();}
    this.setGfx(low);
    this.startClass(classId, {continueSave:false});
    const p=this.player;
    p.level=15; p.skillLv={basic:3,q:3,e:3,r:3,dash:3}; p.skillPoints=0;
    p.hpPotions=99; p.mpPotions=99;
    const stats=this.getDerivedStats();p.hp=stats.maxHp;p.mp=stats.maxMp;
    this.loadFloor(floorNum);
    const e=this.enemies.find(e=>e.boss);
    if(!e) throw new Error("Không tìm thấy Boss");
    // Same arena and AI as the real dungeon, without unrelated wandering enemies.
    this.enemies=[e];
    const offsets=[[64,0],[-64,0],[0,64],[0,-64],[40,24],[-40,24],[0,24]];
    const off=offsets.find(([x,y])=>this.canEnemyStand(e,e.x+x,e.y+y));
    if(!off) throw new Error("Không tìm thấy vị trí thử hợp lệ");
    p.x=e.x+off[0]; p.y=e.y+off[1];this.centerCamera();
    e.dormant=false;e.alerted=true;e.bossSkillCd=2;e.cdTimer=1;
    this.bossAnnounced=true;music.play("boss");this.pushHud(true);
  }
  setDeveloperHD(hd) {
    if(!this.devTest)return;
    this.devTest.hd=!!hd && (this.devTest.floorNum>=1&&this.devTest.floorNum<=5);
    if(this.devTest.hd){if(this.devTest.floorNum===1)loadVaelgorTV();else if(this.devTest.floorNum===2)loadMalakor();else if(this.devTest.floorNum===3)loadIgnis();else if(this.devTest.floorNum===4)loadMephisto();else loadBeast();}
    this.resetDeveloperMetrics();
  }
  resetDeveloperMetrics(){if(this.devTest){this.devTest.samples.length=0;this.devTest.lastFrame=0;}}
  endDeveloperTest(){
    if(!this.devTest)return;
    clearIgnis(this);this.devTest=null;this.meta=Game.loadMeta();
    if(this.vaelgorDetail){this.vaelgorDetail.reset();if(this.vaelgorDetail.overlay)this.vaelgorDetail.overlay.style.display="none";}
  }
  developerSkill(step){
    if(!this.devTest||this.state!=="playing")return false;
    const e=this.enemies.find(e=>e.boss&&e.hp>0);if(!e||e.beamT>0||e.pounceT>0)return false;
    if(e.kind==="boss_vaelgor" && ["heavy","thrust","combo"].includes(step)){
      this.setDeveloperHD(true);
      if(!vaelgorTVReady())return false;
      const dx=this.player.x-e.x,dy=this.player.y-e.y,dist=Math.hypot(dx,dy)||1;
      e.vaelPreview={name:step,elapsed:0,dx:dx/dist,dy:dy/dist};e.flip=dx<0;e.dormant=false;e.alerted=true;e.bossSkillCd=Math.max(2,e.bossSkillCd||0);return true;
    }
    if(e.kind==="boss_malakor" && step==="bolt"){
      e.dormant=false;e.alerted=true;e.flip=this.player.x<e.x;e.cdTimer=e.cd;this.fireEnemyProjectile(e);return true;
    }
    if(e.kind==="boss_ignis" && ["bolt","hook","pillar","eruption"].includes(step)){
      if(this.ignisHook||ignisLocked(this))return false;
      this.setDeveloperHD(true);e.dormant=false;e.alerted=true;e.flip=this.player.x<e.x;e.bossSkillCd=5;e.cdTimer=e.cd;
      if(step==="bolt")this.fireEnemyProjectile(e);else this.triggerBossSkill(e,step);return true;
    }
    if(e.kind==="boss_meshifto" && step==="bolt"){e.dormant=false;e.alerted=true;e.flip=this.player.x<e.x;e.cdTimer=e.cd;this.fireEnemyProjectile(e);return true;}
    if(e.kind==="boss_beast" && ["claw","bite","pounce","breath"].includes(step)){e.dormant=false;e.alerted=true;return startBeast(this,e,step);}
    if(step==="rage"){if(!e.enraged){e.hp=Math.min(e.hp,Math.floor(e.maxHp*.49));this.enrageBoss(e);}return true;}
    if(e.kind==="boss_meshifto"&&Number(step)===2&&!e.enraged){e.hp=Math.min(e.hp,Math.floor(e.maxHp*.49));this.enrageBoss(e);}
    if(e.kind==="boss_meshifto"||e.kind==="boss_beast")e.skillStep=Number(step)||0;
    e.dormant=false;e.alerted=true;e.bossSkillCd=4;this.triggerBossSkill(e);return true;
  }

  mephCameraOffset(){return (!this.devTest||this.devTest.hd)&&this.enemies.some(e=>e.kind==="boss_meshifto"&&Math.hypot(e.x-this.player.x,e.y-this.player.y)<190)?26:0;}

  centerCamera() {
    const targetX = this.player.x - VIEW_W / 2;
    const targetY = this.player.y - VIEW_H / 2 - this.mephCameraOffset();
    this.camX = Math.max(0, Math.min(this.floor.w - VIEW_W, targetX));
    this.camY = Math.max(0, Math.min(this.floor.h - VIEW_H, targetY));
  }

  // Low graphics mode (Settings): passed on to the effects manager
  setGfx(low) {
    this.gfxLow = !!low;
    this.fx.low = this.gfxLow;
  }

  loop(now) {
    // Low graphics: run at most 30 frames a second (an even pace looks smoother on a slow TV than a jumpy 60)
    if (this.gfxLow && now - this.lastTime < 29) {
      if (this.running) requestAnimationFrame((t) => this.loop(t));
      return;
    }
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.state === "playing" && !this.paused) { // paused: phone Settings / Về trại question open
      const t0 = performance.now();
      if(this.devTest)this.devTest.hdMs=0;
      this.update(dt, now);
      this.render();
      this.perf.work += performance.now() - t0;
      this.perf.frames++;
      if(this.devTest && document.visibilityState!=="hidden") { const d=this.devTest; if(d.lastFrame){d.samples.push({dt:rawDt*1000,work:performance.now()-t0,hd:d.hdMs});if(d.samples.length>600)d.samples.shift();} d.lastFrame=now; } else if(this.devTest) this.devTest.lastFrame=0;
    }
    if(this.state==="dead" && (this.player?.classId==="paladin" || this.player?.classId==="mage" || this.player?.classId==="alchemist")){
      const pose=paladinPose(this.player);
      if(pose?.state==="death" && pose.elapsed<(this.player.classId==="paladin"?720:760)){stepPaladin(this.player,dt);this.render();}
    }
    if (this.running) requestAnimationFrame((t) => this.loop(t));
  }

  update(dt, now) {
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.fx.update(dt * 0.15, this.camX, this.camY);
      return;
    }

    const p = this.player;
    const stats = this.getDerivedStats();
    stepControl(this,dt);

    // Timers & passive regen
    for (const k of Object.keys(p.cooldowns)) {
      if (p.cooldowns[k] > 0) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - dt * stats.hasteMul);
    }
    if (p.shieldT > 0) p.shieldT -= dt;
    if (p.hasteT > 0) p.hasteT -= dt;
    if (p.invulnT > 0) p.invulnT -= dt;
    if (p.flashT > 0) p.flashT -= dt;
    if (p.swingT > 0) p.swingT -= dt;
    if (p.lockMsgT > 0) p.lockMsgT -= dt;
    p.playTime = (p.playTime || 0) + dt;
    if (this.shakeT > 0) this.shakeT -= dt;

    p.mp = Math.min(stats.maxMp, p.mp + (2.8 + stats.int * 0.2) * dt);
    p.hp = Math.min(stats.maxHp, p.hp + 0.6 * dt);

    // Auto potions: drink below the chosen % (Tắt / 20% / 30%), at most one every second
    if (p.autoPotCd > 0 || this.floor.floorNum === 0) p.autoPotCd = Math.max(0, p.autoPotCd - dt);
    else if (p.autoHp && p.hpPotions > 0 && p.hp < stats.maxHp * p.autoHp / 100) {
      this.usePotion("hp");
      p.autoPotCd = 1;
    } else if (p.autoMp && p.mpPotions > 0 && p.mp < stats.maxMp * p.autoMp / 100) {
      this.usePotion("mp");
      p.autoPotCd = 1;
    }

    // Campfire healing aura in Sanctuary
    if (this.floor.campfire) {
      const dist = Math.hypot(p.x - this.floor.campfire.x, p.y - this.floor.campfire.y);
      if (dist < 62) {
        p.hp = Math.min(stats.maxHp, p.hp + 16 * dt);
        p.mp = Math.min(stats.maxMp, p.mp + 20 * dt);
        this.campfireHealAcc += dt;
        if (this.campfireHealAcc >= 1.1 && (p.hp < stats.maxHp || p.mp < stats.maxMp)) {
          this.campfireHealAcc = 0;
          this.fx.addText(p.x, p.y - 22, "+REST", "#88ff99");
        }
      }
    }

    // Movement
    const animX=p.x,animY=p.y;
    if (ignisLocked(this) || frostLocked(this) || stunned(this)) { p.dashT=0; } else if (p.dashT > 0) {
      p.dashT -= dt;
      this.tryMovePlayer(p.dashVx * dt, p.dashVy * dt);
    } else {
      let mx = 0, my = 0;
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) my -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) my += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) mx -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) mx += 1;
      // Gamepad left stick (analog: a half push walks at half speed)
      let analog = 1;
      if (!mx && !my && this.pad.active && (this.pad.move.x || this.pad.move.y)) {
        mx = this.pad.move.x;
        my = this.pad.move.y;
        analog = Math.min(1, Math.hypot(mx, my));
      }
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        const boost = this.moveBoost || 1; // phone / tablet: +10% walk speed (set in main.js)
        this.tryMovePlayer(mx * stats.spd * slowMultiplier(this) * analog * boost * dt, my * stats.spd * slowMultiplier(this) * analog * boost * dt);
        p.walkPhase += dt * 11;
        if (mx !== 0) p.flip = mx < 0;
      }
    }

    stepPaladin(p,dt,p.x-animX,p.y-animY,stats.spd,ignisLocked(this)||frostLocked(this)||stunned(this));

    // Update mouse world position & continuous basic attack when holding LMB or J
    this.mouse.worldX = this.camX + this.mouse.x;
    this.mouse.worldY = this.camY + this.mouse.y;
    if (this.pad.active) {
      const pt = this.padAimPoint();
      this.mouse.worldX = pt.x;
      this.mouse.worldY = pt.y;
    }
    if (this.mouse.down || this.keys.has("KeyJ") || this.keys.has("Space") || (this.pad.active && this.pad.attack)) {
      this.useSkill("basic");
    }

    // Unique lines that work over time. Standing still: not moving, not attacking, not hit (The Amulet or Eternal)
    const acting = this.mouse.down || this.keys.has("KeyJ") || this.keys.has("Space") || (this.pad.active && this.pad.attack);
    if (p.x !== p.stillX || p.y !== p.stillY || acting) p.stillT = 0;
    else p.stillT += dt;
    p.stillX = p.x;
    p.stillY = p.y;
    if (stats.uq.has("eternal") && p.stillT >= 1) {
      p.hp = Math.min(stats.maxHp, p.hp + stats.maxHp * 0.2 * dt);
      p.mp = Math.min(stats.maxMp, p.mp + stats.maxMp * 0.2 * dt);
    }
    if (stats.uq.has("crown")) p.mp = Math.min(stats.maxMp, p.mp + stats.maxMp * 0.02 * dt);
    if (stats.uq.has("spear")) p.spearT += dt;
    if (p.nemeanT > 0) p.nemeanT -= dt;
    if (p.aegisT > 0) p.aegisT -= dt;
    if (p.aegisCd > 0) p.aegisCd -= dt;

    // Auto-collect nearby gold & potions
    this.updateDrops(dt);
    stepFrostFreeze(this,dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updatePendingStrikes(dt);
    stepIgnis(this,dt);
    this.updateEnemies(dt);
    if(this.beastDeath){this.beastDeath.t+=dt;if(this.beastDeath.t>=1)this.beastDeath=null;}
    if(this.mephDeath){this.mephDeath.t+=dt;if(this.mephDeath.t>=.95)this.mephDeath=null;}
    this.fx.update(dt, this.camX, this.camY);
    this.vfx.update(dt);

    // Smooth camera follow
    const tx = Math.max(0, Math.min(this.floor.w - VIEW_W, p.x - VIEW_W / 2));
    const ty = Math.max(0, Math.min(this.floor.h - VIEW_H, p.y - VIEW_H / 2 - this.mephCameraOffset()));
    this.camX += (tx - this.camX) * Math.min(1, dt * 10);
    this.camY += (ty - this.camY) * Math.min(1, dt * 10);

    // Check interactable prompt
    this.updateNearbyPrompt();
    this.revealRooms();
    if (now - this.lastSave > 30000) this.saveGame();

    if (now - this.lastHudPush > 80) {
      this.pushHud(false);
      this.lastHudPush = now;
    }
  }

  // Light up a room the first time the player steps into it
  revealRooms() {
    const f = this.floor;
    if (!f.corridors) return;
    const tx = this.player.x / TILE, ty = this.player.y / TILE;
    for (const r of f.rooms) {
      if (!r.seen && tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) r.seen = true;
    }
  }

  learnSkill(slot) {
    const p = this.player;
    if (!p || p.skillPoints <= 0) return;
    if (slot === "temper" ? !this.temperOpen() || (p.skillLv.temper || 0) >= TEMPER_MAX : (p.skillLv[slot] || 0) >= 3) return;
    p.skillLv[slot] = (p.skillLv[slot] || 0) + 1;
    p.skillPoints--;
    sfx.levelUp();
    this.pushHud(true);
    this.saveGame();
  }

  // Tôi Luyện can be raised once every one of the five skills is at level 3
  temperOpen() {
    const p = this.player;
    return !!p && Object.keys(p.cls.skills).every((s) => (p.skillLv[s] || 0) >= 3);
  }

  tryMovePlayer(dx, dy) {
    const p = this.player;
    if (isWalkable(this.floor, p.x + dx, p.y, 5)) p.x += dx;
    if (isWalkable(this.floor, p.x, p.y + dy, 5)) p.y += dy;
  }

  // Gamepad aim: the nearest enemy (towards the right stick when it is pushed), else straight ahead
  padAimPoint() {
    const p = this.player;
    const dir = this.pad.aim;
    let best = null, bestScore = Infinity;
    for (const e of this.enemies) {
      if (e.dormant || e.hp <= 0) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d > 230) continue;
      let score = d;
      if (dir != null) {
        const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - dir), Math.cos(Math.atan2(dy, dx) - dir)));
        if (diff > 0.6) continue;
        score = d * (1 + diff * 2);
      }
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    if (best) return { x: best.x, y: best.y - 8 };
    const ang = dir != null ? dir : this.padMoveAngle();
    return { x: p.x + Math.cos(ang) * 70, y: p.y - 8 + Math.sin(ang) * 70 };
  }

  // Direction of the left stick, or the last one used, or the way the hero faces
  padMoveAngle() {
    const m = this.pad.move;
    if (Math.hypot(m.x, m.y) > 0.3) return Math.atan2(m.y, m.x);
    return this.pad.lastMoveAng ?? (this.player.flip ? Math.PI : 0);
  }

  getAimAngle() {
    const dx = this.mouse.worldX - this.player.x;
    const dy = (this.mouse.worldY) - (this.player.y - 8);
    if (Math.hypot(dx, dy) < 2) return this.player.flip ? Math.PI : 0;
    return Math.atan2(dy, dx);
  }

  useSkill(slot) {
    if (this.state !== "playing" || ignisLocked(this) || frostLocked(this) || stunned(this)) return;
    const p = this.player;
    const sk = p.cls.skills[slot];
    if (!sk || p.cooldowns[slot] > 0) return;
    const lv = p.skillLv[slot] || 0;
    if (lv === 0) {
      if (!(p.lockMsgT > 0)) {
        this.fx.addText(p.x, p.y - 24, "CHƯA HỌC KỸ NĂNG (K)", "#b8a8c8");
        p.lockMsgT = 1.2;
      }
      return;
    }
    const mpCost = Math.round(sk.mp * (this.hasUq("scroll") ? 0.75 : 1)); // The Scroll of Odin
    if (p.mp < mpCost) {
      if (slot !== "basic") this.fx.addText(p.x, p.y - 24, "LOW MANA", "#6bc2ff");
      return;
    }

    p.mp -= mpCost;
    p.cooldowns[slot] = sk.cd * (slot === "dash" ? DASH_CD_MUL : SKILL_CD_MUL)[lv - 1] * (this.hasUq("thunderbolt") ? 0.8 : 1);
    p.stillT = 0;
    if (slot === "dash" && this.hasUq("nemean")) p.nemeanT = 3;
    if (slot !== "dash") p.swingT = 0.28;
    paladinAction(p,slot);

    const stats = this.getDerivedStats();
    if (slot === "basic" && stats.uq.has("mjolnir") && Math.random() < 0.15) this.mjolnirStrike(Math.round(stats.atk * 1.2));
    stats.atk = Math.round(stats.atk * SKILL_DMG_MUL[lv - 1]);
    // With a gamepad the dash follows the left stick, not the auto-aim target
    const ang = slot === "dash" && this.pad.active ? this.padMoveAngle() : this.getAimAngle();
    p.flip = Math.cos(ang) < 0;
    const aimX = Math.max(24, Math.min(this.floor.w - 24, this.mouse.worldX));
    const aimY = Math.max(24, Math.min(this.floor.h - 24, this.mouse.worldY));

    // ---- MAGE SKILLS ----
    if (p.classId === "mage") {
      if (slot === "basic") {
        sfx.cast();
        this.projectiles.push({
          from: "player", x: p.x, y: p.y - 9,
          vx: Math.cos(ang) * 195, vy: Math.sin(ang) * 195,
          r: 5, life: 1.0, dmg: stats.atk, color: "#a86bff", core: "#ffffff",
          fxHit: FX_LIB.hitSpark, hitPal: ["#2c1052", "#7c32d8", "#d29eff", "#ffffff"],
        });
      } else if (slot === "q") {
        // Fireball
        sfx.fireCast();
        const fxInst = this.fx.spawn(FX_LIB.fireball, { x: p.x, y: p.y - 8, angle: ang, flip: false }, 1.2, true);
        this.projectiles.push({
          from: "player", x: p.x, y: p.y - 8,
          vx: Math.cos(ang) * 155, vy: Math.sin(ang) * 155,
          r: 8, life: 1.2, dmg: Math.round(stats.atk * 2.1), color: "#ff7a22", core: "#fff2a0",
          explodeR: 54, burn: Math.round(stats.atk * 0.45), attachFx: fxInst,
        });
      } else if (slot === "e") {
        // Frost Nova
        sfx.ice();
        this.vfx.play("frost_field", p.x, p.y);
        this.damageArea(p.x, p.y, 78, Math.round(stats.atk * 1.45), { freeze: 2.8, stun: 1.0 });
        this.addShake(0.2, 2);
      } else if (slot === "r") {
        // Meteor + Lightning Strike
        sfx.thunderCharge();
        this.fx.spawn(FX_LIB.magicCircle, { x: p.x, y: p.y }, 1.1);
        this.fx.spawn(FX_LIB.meteor, { x: aimX, y: aimY }, 1.7);
        this.vfx.play("thunder_strike", aimX, aimY, { delay: 0.23 });
        this.fx.addTelegraph(aimX, aimY, 64, 0.45, "#ff8c2e");
        this.pendingStrikes.push({
          t: 0.45, x: aimX, y: aimY, r: 66,
          dmg: Math.round(stats.atk * 3.4), burn: Math.round(stats.atk * 0.6), stun: 1.1,
          shake: 3, sound: "lightning",
        });
      } else if (slot === "dash") {
        sfx.blink();
        this.fx.spawn(FX_LIB.blinkOut, { x: p.x, y: p.y }, 0.7);
        const step = 12;
        for (let i = 0; i < 7; i++) {
          this.tryMovePlayer(Math.cos(ang) * step, Math.sin(ang) * step);
        }
        p.invulnT = 0.45;
        this.fx.spawn(FX_LIB.blinkIn, { x: p.x, y: p.y }, 0.7);
      }
      return;
    }

    // ---- PALADIN SKILLS ----
    if (p.classId === "paladin") {
      if (slot === "basic") {
        sfx.slash();
        this.fx.spawn(FX_LIB.swordSlash, {
          x: p.x + Math.cos(ang) * 8, y: p.y,
          flip: Math.cos(ang) < 0,
          palette: ["#4a2a08", "#8f5610", "#d48c1c", "#ffd23f", "#fff099", "#fff9d6", "#ffffff"],
          radius: 36,
        }, 0.55);
        this.damageArc(p.x, p.y, ang, 46, Math.PI * 0.78, Math.round(stats.atk * 1.1), { knock: 20 });
      } else if (slot === "q") {
        // Spin Slash + Divine Shield
        sfx.spin();
        this.fx.spawn(FX_LIB.spinSlash, {
          x: p.x, y: p.y, radius: 48,
          palette: ["#4a2a08", "#8f5610", "#d48c1c", "#ffd23f", "#fff099", "#fff9d6", "#ffffff"],
        }, 0.75);
        this.fx.spawn(FX_LIB.divineShield, { x: p.x, y: p.y }, 3.0);
        p.shieldT = 2.5 + 0.5 * lv;
        this.damageArea(p.x, p.y, 54, Math.round(stats.atk * 1.75), { knock: 26 });
        this.addShake(0.18, 2);
      } else if (slot === "e") {
        // Holy Smite
        sfx.smite();
        this.fx.spawn(FX_LIB.smite, { x: aimX, y: aimY }, 1.4);
        this.fx.addTelegraph(aimX, aimY, 50, 0.35, "#ffd94a");
        this.pendingStrikes.push({
          t: 0.35, x: aimX, y: aimY, r: 52,
          dmg: Math.round(stats.atk * 2.5), stun: 1.5, shake: 2.5, sound: "fireball",
        });
      } else if (slot === "r") {
        // Sanctuary Heal & Holy Pillar
        sfx.heal();
        this.vfx.play("heal_field", p.x, p.y);
        this.fx.spawn(FX_LIB.holyPillar, { x: p.x, y: p.y }, 1.6);
        const healAmt = Math.round(stats.maxHp * (0.35 + 0.1 * lv));
        p.hp = Math.min(stats.maxHp, p.hp + healAmt);
        this.fx.addText(p.x, p.y - 24, `+${healAmt} HP`, "#7cff8b", true);
        this.damageArea(p.x, p.y, 68, Math.round(stats.atk * 2.1), { knock: 30 });
      } else if (slot === "dash") {
        sfx.charge();
        p.dashT = 0.2;
        p.dashVx = Math.cos(ang) * 280;
        p.dashVy = Math.sin(ang) * 280;
        p.invulnT = 0.35;
        this.fx.spawn(FX_LIB.heavyCleave, { x: p.x, y: p.y, flip: Math.cos(ang) < 0 }, 0.9);
        this.damageArea(p.x + Math.cos(ang) * 26, p.y + Math.sin(ang) * 26, 42, Math.round(stats.atk * 1.35), { stun: 0.9, knock: 28 });
      }
      return;
    }

    // ---- ALCHEMIST SKILLS ----
    if (p.classId === "alchemist") {
      if (slot === "basic") {
        sfx.poison();
        this.projectiles.push({
          from: "player", x: p.x, y: p.y - 8,
          vx: Math.cos(ang) * 175, vy: Math.sin(ang) * 175,
          r: 5, life: 0.95, dmg: stats.atk, color: "#68f058", core: "#e8ffd4",
          poison: Math.round(stats.atk * 0.4),
          fxHit: FX_LIB.hitSpark, hitPal: ["#143010", "#348a20", "#82f040", "#ecffd0"],
        });
      } else if (slot === "q") {
        // Poison Bomb
        sfx.bubbles();
        const dist = Math.min(130, Math.hypot(aimX - p.x, aimY - p.y));
        const tx = p.x + Math.cos(ang) * dist;
        const ty = p.y + Math.sin(ang) * dist;
        this.fx.spawn(FX_LIB.acidSplash, { x: tx, y: ty }, 1.3);
        this.fx.spawn(FX_LIB.poisonCloud, { x: tx, y: ty, spread: 0.85 }, 3.4);
        this.hazards.push({
          from: "player", x: tx, y: ty, r: 58, life: 3.4, tick: 0,
          dmg: Math.round(stats.atk * 0.72), slow: true,
        });
      } else if (slot === "e") {
        // Barrel Explosion + Fire Ring
        sfx.barrel();
        const dist = Math.min(110, Math.hypot(aimX - p.x, aimY - p.y));
        const tx = p.x + Math.cos(ang) * dist;
        const ty = p.y + Math.sin(ang) * dist;
        this.fx.spawn(FX_LIB.barrelExplosion, { x: tx, y: ty }, 1.6);
        this.fx.spawn(FX_LIB.fireRing, { x: tx, y: ty }, 1.4);
        this.damageArea(tx, ty, 64, Math.round(stats.atk * 2.4), { burn: Math.round(stats.atk * 0.5), knock: 30 });
        this.addShake(0.24, 3);
      } else if (slot === "r") {
        // Elixir Bloom (Heal HP + MP + Haste)
        sfx.elixir();
        this.fx.spawn(FX_LIB.healingBloom, { x: p.x, y: p.y }, 1.5);
        this.fx.spawn(FX_LIB.manaBurst, { x: p.x, y: p.y }, 1.2);
        const hAmt = Math.round(stats.maxHp * (0.25 + 0.1 * lv));
        const mAmt = Math.round(stats.maxMp * (0.25 + 0.1 * lv));
        p.hp = Math.min(stats.maxHp, p.hp + hAmt);
        p.mp = Math.min(stats.maxMp, p.mp + mAmt);
        p.hasteT = 4.5;
        this.fx.addText(p.x, p.y - 24, `+${hAmt} HP HASTE!`, "#88ff99", true);
      } else if (slot === "dash") {
        sfx.smoke();
        this.fx.spawn(FX_LIB.smokeBomb, { x: p.x, y: p.y }, 1.3);
        p.dashT = 0.22;
        p.dashVx = Math.cos(ang) * 290;
        p.dashVy = Math.sin(ang) * 290;
        p.invulnT = 0.5;
        // Confuse/blind nearby enemies briefly
        this.damageArea(p.x, p.y, 46, Math.round(stats.atk * 0.6), { stun: 1.0 });
      }
    }
  }

  usePotion(kind) {
    if (this.state !== "playing") return;
    const p = this.player;
    const stats = this.getDerivedStats();
    if (kind === "hp") {
      if (p.hpPotions <= 0 || p.hp >= stats.maxHp) return;
      p.hpPotions--;
      const heal = Math.round(stats.maxHp * (POTION_RECOVERY * (stats.uq.has("medusa") ? 2 : 1) + (stats.uq.has("elra_lantern") ? 0.1 : 0)));
      p.hp = Math.min(stats.maxHp, p.hp + heal);
      sfx.potion();
      this.fx.spawn(FX_LIB.collectBurst, { x: p.x, y: p.y - 8, palette: ["#4a0812", "#b81d38", "#ff687c", "#ffffff"] }, 0.8);
      this.fx.addText(p.x, p.y - 22, `+${heal} HP`, "#ff6b7a");
    } else {
      if (p.mpPotions <= 0 || p.mp >= stats.maxMp) return;
      p.mpPotions--;
      const mana = Math.round(stats.maxMp * (POTION_RECOVERY * (stats.uq.has("medusa") ? 2 : 1) + (stats.uq.has("elra_lantern") ? 0.1 : 0)));
      p.mp = Math.min(stats.maxMp, p.mp + mana);
      sfx.potion();
      this.fx.spawn(FX_LIB.collectBurst, { x: p.x, y: p.y - 8, palette: ["#081e4a", "#1c62d8", "#6cc4ff", "#ffffff"] }, 0.8);
      this.fx.addText(p.x, p.y - 22, `+${mana} MP`, "#6bc2ff");
    }
    this.pushHud(true);
  }

  damageEnemy(e, rawDmg, opts = {}) {
    if (!e || e.hp <= 0) return;
    if (e.dormant) {
      const now = performance.now();
      if (now - (this.dormantMsgAt || 0) > 1200) {
        this.dormantMsgAt = now;
        this.fx.addText(e.x, e.y - 34, "NÓI CHUYỆN TRƯỚC (F)", "#c8b6ff");
      }
      return;
    }
    const stats = this.getDerivedStats();
    const p = this.player;
    let isCrit = Math.random() * 100 < stats.crit;
    if (stats.uq.has("spear") && p.spearT >= 2 && !opts.dot) { // Spear of Athena: a sure crit every 2 s
      isCrit = true;
      p.spearT = 0;
    }
    let mul = isCrit ? (stats.uq.has("apollo") ? 2.5 : 1.75) : 1; // The Apollo's arrow
    if (stats.uq.has("excalibur") && (e.boss || e.elite)) mul *= 1.3;
    if (p.nemeanT > 0) mul *= 1.3; // The Nemean Lion Pelt, after a dash
    if (stats.uq.has("merc_badge")) mul *= 1.05; // Huy Hiệu Lính Đánh Thuê
    const dmg = Math.max(1, Math.round(rawDmg * (0.9 + Math.random() * 0.2) * mul * enemyDamageMul(e)));
    e.hp -= dmg;
    e.flashT = 0.1;
    e.alerted = true;

    sfx.hit(isCrit);
    if (isCrit) {
      this.fx.spawn(FX_LIB.critHit, { x: e.x, y: e.y - 10 }, 0.45);
      this.fx.addText(e.x, e.y - 22, `CRIT ${dmg}!`, "#ffd94a", true);
      this.hitStop = Math.max(this.hitStop, 0.035);
    } else {
      this.fx.addText(e.x, e.y - 18, `${dmg}`, "#ffffff", false);
    }

    if (opts.stun && !e.boss) e.stunT = Math.max(e.stunT, opts.stun);
    else if (opts.stun && e.boss) e.stunT = Math.max(e.stunT, opts.stun * 0.35);

    if (opts.freeze) e.freezeT = Math.max(e.freezeT, opts.freeze);
    const dotMul = stats.uq.has("mephisto") ? 1.5 : 1; // The Book of Mephisto
    if (opts.burn) {
      e.burnT = 3.0;
      e.burnDmg = Math.max(e.burnDmg, Math.round(opts.burn * dotMul));
    }
    if (opts.poison) {
      e.poisonT = 3.5;
      e.poisonDmg = Math.max(e.poisonDmg, Math.round(opts.poison * dotMul));
    }
    if (opts.knock) {
      const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
      const k = e.boss ? opts.knock * 0.25 : opts.knock;
      if (this.canEnemyStand(e, e.x + Math.cos(ang) * k, e.y + Math.sin(ang) * k)) {
        e.x += Math.cos(ang) * k;
        e.y += Math.sin(ang) * k;
      }
    }

    if (e.boss && !e.enraged && e.hp > 0 && e.hp < e.maxHp * 0.5) this.enrageBoss(e);

    if (e.hp <= 0) {
      this.onEnemyKilled(e);
    }
  }

  // Bosses below 50% HP: damage, move speed and attack speed ×1,3
  enrageBoss(e) {
    e.preEnrage = { atk:e.atk,spd:e.spd,cd:e.cd,damageReductionPct:e.damageReductionPct??DEFENSE[e.kind]??0 };
    e.enraged = true;
    if(e.kind==="boss_malakor")e.malRage=.34;
    if(e.kind==="boss_ignis")ignitePose(e,"rage",.42);
    if(e.kind==="boss_meshifto")mephPose(e,"rage",.42);
    if(e.kind==="boss_beast"&&!e.beastAction)beastPose(e,"rage");
    const k = DIFF.bossEnrage;
    const def=MONSTER_DEFS[e.kind],hell=this.difficulty==="hell";
    const fScale=1+(Math.max(1,this.floor.floorNum)-1)*.42;
    const atkScale=fScale*DIFF.bossMul*(hell?DIFF.hellBossAtk:1)*(e.kind==="boss_beast"?1:DIFF.bossAtkUp);
    const spdScale=DIFF.bossMul*(hell?DIFF.hellBossSpd:1)*(def.ranged?1:DIFF.meleeBossSpd);
    const cdDiv=DIFF.bossAtkSpd*(hell?DIFF.hellBossSpd:1);
    Object.assign(e,rageStats(e,k,atkScale,spdScale,cdDiv));
    sfx.bossRoar();
    this.addShake(0.4, 3);
    this.fx.addText(e.x, e.y - 40, "NỔI ĐIÊN!", "#ff3b4a", true);
    this.ui.toast?.(`${e.name} nổi điên! Sức mạnh tăng vọt!`, "#ff5252");
  }

  damageArea(cx, cy, r, dmg, opts = {}) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if ((e.kind==="boss_beast"?beastDistance(e,cx,cy):Math.hypot(e.x - cx,e.y - cy)) <= r + (e.boss ? 12 : 6)) {
        this.damageEnemy(e, dmg, opts);
      }
    }
  }

  damageArc(cx, cy, aimAng, r, arcHalfWidth, dmg, opts = {}) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = e.x - cx, dy = e.y - cy;
      const d = e.kind==="boss_beast"?beastDistance(e,cx,cy):Math.hypot(dx, dy);
      if (d > r + (e.boss ? 12 : 6)) continue;
      let diff = Math.atan2(dy, dx) - aimAng;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= arcHalfWidth || d < 14) {
        this.damageEnemy(e, dmg, opts);
      }
    }
  }

  onEnemyKilled(e) {
    addSkeletonDeath(this,e);
    addCultistDeath(this,e);
    addGhoulDeath(this,e);
    addFrostDeath(this,e);
    addHellknightDeath(this,e);
    addFiendDeath(this,e);
    if(e.kind==="boss_ignis")clearIgnis(this);
    if(e.kind==="boss_beast"){resetBeast(this,e);if((!this.devTest||this.devTest.hd)&&readyBeast())this.beastDeath={x:e.x,y:e.y,flip:e.flip,t:0,name:"death",done:false};}
    if(e.kind==="boss_meshifto"&&(!this.devTest||this.devTest.hd)&&readyMephisto())this.mephDeath={x:e.x,y:e.y,flip:e.flip,t:0,name:"death",done:false};
    const p = this.player;
    p.kills++;
    this.gainExp(expAward(e.exp,this.difficulty));
    if (this.hasUq("horn")) { // The Horn Of Minotaur
      const st = this.getDerivedStats();
      p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.03);
      p.mp = Math.min(st.maxMp, p.mp + st.maxMp * 0.03);
    }

    if (e.boss) {
      sfx.bossRoar();
      this.addShake(0.5, 4);
      this.fx.spawn(FX_LIB.smallExplosion, { x: e.x, y: e.y }, 1.8);
      this.fx.spawn(FX_LIB.dissolveBurn, { x: e.x, y: e.y }, 1.5);
      this.fx.addText(e.x, e.y - 30, "BOSS DEFEATED!", "#ffd94a", true);
      music.play("dungeon");

      // Boss Loot explosion!
      this.dropGold(e.x - 10, e.y + 4, 45 + this.floor.floorNum * 25);
      this.dropGold(e.x + 10, e.y + 4, 45 + this.floor.floorNum * 25);
      this.dropPotion(e.x, e.y + 8, "hp");
      this.dropPotion(e.x + 8, e.y + 8, "mp");
      const bossGear = 2; // a boss always drops 2 items
      for (let i = 0; i < bossGear; i++) this.dropGear(e.x - 14 + i * 28, e.y - 2, "boss");

      // The next dungeon can now be chosen at the camp portal
      const fn = this.floor.floorNum;
      if (fn >= 1 && fn <= 4) {
        if (this.difficulty === "hell") this.hellCleared = Math.max(this.hellCleared, fn);
        else this.cleared = Math.max(this.cleared, fn);
      }

      // Unlock the floor's portal(s)
      if (this.floor.portal && !this.floor.portal.active) {
        this.activatePortal(this.floor.portal);
        if (this.floor.portal2) this.activatePortal(this.floor.portal2);
        const kind = this.floor.portal.kind;
        if (kind === "end") this.ui.toast?.(`Đã hạ gục ${e.name}! Cổng vàng: ${this.difficulty === "normal" && !this.player.story?.ending ? "về lửa trại gặp Elra" : "kết thúc"} · Cổng tím: Hang Ma Khẩu`, "#ffd94a");
        else if (kind === "camp") this.ui.toast?.(`Đã hạ gục ${e.name}! Cổng về lửa trại đã mở!`);
        else this.ui.toast?.(`Đã hạ gục ${e.name}! Cổng sang hầm kế tiếp đã mở!`);
      }
      this.questBossDrops(e); // Mảnh Ấn, Búa vàng, Ma Khẩu for the quests
      // Story: the boss's last words; Mephisto in Ác Mộng brings the souls home
      const st = p.story;
      if (this.difficulty === "normal" && BOSS_STORY[e.kind]?.last) {
        setTimeout(() => {
          if (this.state !== "playing") return;
          this.state = "dialog"; this.talkTarget = null; this.mouse.down = false;
          this.ui.showDialog?.({ name: e.name, lines: BOSS_STORY[e.kind].last, sprite: e.sprite });
        }, 1100);
      }
      if (st && e.kind === "boss_meshifto" && this.difficulty === "hell" && !st.souls) {
        st.souls = true;
        if (grantTitle(p, "souls")) this.ui.toast?.("Mở danh hiệu Người Đưa Linh Hồn Về", "#ffd94a");
      }
      this.saveGame();
    } else {
      this.fx.spawn(FX_LIB.poof, { x: e.x, y: e.y }, 0.8);
      if (Math.random() < (e.elite ? 1.0 : 0.72)) {
        this.dropGold(e.x, e.y, (e.elite ? 24 : 6) + ((Math.random() * 8 * Math.max(1, this.floor.floorNum)) | 0));
      }
      if (Math.random() < (e.elite ? 0.8 : 0.22) * DIFF.potionDropMul) {
        this.dropPotion(e.x + 6, e.y + 3, Math.random() < 0.62 ? "hp" : "mp");
      }
      if (Math.random() < (e.elite ? 1 : 0.24) * DIFF.gearDropMul) {
        this.dropGear(e.x - 5, e.y + 2, e.elite ? "elite" : "mob");
      }
    }

    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);
    const st = this.floor.stairs;
    if (e.guard && st && !st.active && !this.enemies.some((x) => x.guard && x.hp > 0)) this.openStairs();
  }

  // The elite pack is down: the stairs to the Tầng Dưới open
  openStairs() {
    const st = this.floor.stairs;
    st.active = true;
    sfx.holy();
    this.fx.spawn(FX_LIB.collectBurst, { x: st.x, y: st.y - 24, palette: ["#3b2404", "#c88612", "#ffd23f", "#ffffff"] }, 1.4);
    this.ui.toast?.("Lối xuống Tầng Dưới đã mở!", "#ffd94a");
  }

  descendStairs() {
    sfx.holy();
    this.loadFloor(this.floor.floorNum, { viaStairs: true });
    this.ui.toast?.(`Tiến vào ${this.floor.name}`);
  }

  gainExp(amount) {
    const p = this.player;
    if (p.level >= MAX_LEVEL) return;
    p.exp += amount;
    this.fx.addText(p.x, p.y - 24, `+${amount} EXP`, "#b89eff");
    while (p.exp >= p.nextExp) {
      p.exp -= p.nextExp;
      p.level++;
      p.nextExp = expNeed(p.level);
      p.statPoints += 3;
      p.skillPoints = (p.skillPoints || 0) + 1;
      const stats = this.getDerivedStats();
      p.hp = stats.maxHp;
      p.mp = stats.maxMp;
      sfx.levelUp();
      this.fx.spawn(FX_LIB.holyPillar, { x: p.x, y: p.y }, 1.6);
      this.fx.addText(p.x, p.y - 34, `LEVEL ${p.level}!`, "#ffd94a", true);
      this.ui.toast?.(`Lên cấp ${p.level}! +3 điểm tiềm năng (bấm I) và +1 điểm kỹ năng (bấm K).`);
      if (p.level >= MAX_LEVEL) p.exp = 0;
      this.saveGame();
      if (p.level >= MAX_LEVEL) break;
    }
    this.pushHud(true);
  }

  dropGold(x, y, amount) {
    this.drops.push({ type: "gold", x, y, amount, bob: Math.random() * 6 });
  }
  dropPotion(x, y, kind) {
    this.drops.push({ type: kind === "hp" ? "hp_pot" : "mp_pot", x, y, bob: Math.random() * 6 });
  }
  dropGear(x, y, source) {
    const item = generateItem(Math.max(1, this.floor.floorNum), source, this.difficulty === "hell");
    this.drops.push({ type: "gear", x, y, item, bob: Math.random() * 6 });
  }

  // Gold and potions near the hero fly to him. A potion stays on the ground while he already carries POTION_MAX of that kind.
  updateDrops(dt) {
    const p = this.player;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.bob += dt * 4;
      if (d.type === "gear") continue;
      const full = (d.type === "hp_pot" && p.hpPotions >= POTION_MAX) || (d.type === "mp_pot" && p.mpPotions >= POTION_MAX);
      if (full) { d.pull = 0; continue; }
      const dx = p.x - d.x, dy = p.y - d.y;
      let dist = Math.hypot(dx, dy);
      if (d.pull || dist < PICKUP_RANGE) {
        d.pull = Math.min(420, (d.pull || 90) + 900 * dt);
        const step = Math.min(dist, d.pull * dt);
        if (dist > 0) { d.x += (dx / dist) * step; d.y += (dy / dist) * step; }
        dist -= step;
      }
      if (dist < 10) {
        if (d.type === "gold") {
          if (this.hasUq("merc_badge")) d.amount = Math.round(d.amount * 1.1); // Huy Hiệu Lính Đánh Thuê
          p.gold += d.amount;
          sfx.coin();
          this.fx.addText(p.x, p.y - 20, `+${d.amount}G`, "#ffd94a");
        } else if (d.type === "hp_pot") {
          p.hpPotions++;
          sfx.coin();
          this.fx.addText(p.x, p.y - 20, "+HP POT", "#ff6b7a");
        } else if (d.type === "mp_pot") {
          p.mpPotions++;
          sfx.coin();
          this.fx.addText(p.x, p.y - 20, "+MP POT", "#6bc2ff");
        } else if (d.type === "page") {
          this.storyPage(d.page);
        } else if (d.type === "quest") {
          p.quest = "have";
          sfx.loot(true);
          this.fx.spawn(FX_LIB.collectBurst, { x: p.x, y: p.y - 10, palette: ["#3b2404", "#c88612", "#ffd23f", "#ffffff"] }, 1);
          this.ui.toast?.("Nhặt được [Búa vàng của thợ rèn]! Đem về trả Thợ Rèn, hoặc bán cho Thương Nhân.", "#ffd94a");
          this.saveGame();
          this.pushHud(true);
        }
        this.drops.splice(i, 1);
      }
    }
  }

  pickupNearestGear() {
    const p = this.player;
    let best = -1, bestDist = 30;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (d.type !== "gear") continue;
      const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best === -1) return false;
    const drop = this.drops[best];
    if (p.inventory.length >= 18) {
      this.ui.toast?.("Túi đồ đã đầy (18/18)! Bấm I để mặc hoặc bán bớt đồ.");
      return true;
    }
    p.inventory.push(drop.item);
    sfx.loot(drop.item.rarity === "legendary" || drop.item.rarity === "unique");
    this.fx.spawn(FX_LIB.collectBurst, { x: drop.x, y: drop.y }, 0.7);
    this.ui.toast?.(`Nhặt được: ${itemLabel(drop.item)} (${itemTag(drop.item)})`, drop.item.color);
    this.drops.splice(best, 1);
    this.pushHud(true);
    this.saveGame();
    return true;
  }

  interact() {
    if (this.state !== "playing" || ignisLocked(this) || frostLocked(this) || stunned(this)) return;
    const p = this.player;

    // 1. Gear pickup first
    if (this.pickupNearestGear()) return;

    // 2. Chests
    for (const ch of this.floor.chests) {
      if (!ch.opened && Math.hypot(ch.x - p.x, ch.y - p.y) < 30) {
        ch.opened = true;
        sfx.loot(true);
        this.fx.spawn(FX_LIB.chestOpen, { x: ch.x, y: ch.y }, 1.6);
        this.dropGold(ch.x - 8, ch.y + 8, 25 + this.floor.floorNum * 15);
        if (Math.random() < DIFF.potionDropMul) this.dropPotion(ch.x + 8, ch.y + 8, Math.random() < 0.5 ? "hp" : "mp");
        if (Math.random() < DIFF.gearDropMul) this.dropGear(ch.x, ch.y + 10, "chest");
        return;
      }
    }

    // 3. Camp NPCs and bosses waiting to be talked to
    const npc = this.nearestNpc();
    if (npc) {
      this.ui.openNpc?.(npc.id);
      return;
    }
    const waiting = this.nearestDormantBoss();
    if (waiting) {
      this.talkToBoss(waiting);
      return;
    }

    // Camp Altar / Merchant
    if (this.floor.altar && Math.hypot(this.floor.altar.x - p.x, this.floor.altar.y - p.y) < 34) {
      this.ui.toggleShop?.();
      return;
    }

    // 4. Stairs down (Tầng Trên)
    const st = this.floor.stairs;
    if (st && Math.hypot(st.x - p.x, st.y - p.y) < 40) {
      if (st.active) this.descendStairs();
      else this.ui.toast?.("Hạ nhóm Tinh Anh canh cầu thang để mở lối xuống");
      return;
    }

    // 5. Portals
    for (const pt of [this.floor.portal, this.floor.portal2]) {
      if (pt && pt.active && Math.hypot(pt.x - p.x, pt.y - p.y) < 34) {
        this.usePortal(pt);
        return;
      }
    }
    if (this.floor.backPortal && Math.hypot(this.floor.backPortal.x - p.x, this.floor.backPortal.y - p.y) < 34) {
      sfx.blink();
      this.loadFloor(0);
      this.ui.toast?.("Đã trở về Doanh Trại Lửa Trại");
      return;
    }
  }

  usePortal(pt) {
    if (pt.kind === "hellroad") {
      this.ui.toast?.("Đường tới Địa Ngục: chờ bản cập nhật sau (Hồi 2).", "#ff8a6a");
      return;
    }
    if (pt.kind === "end") {
      // Normal, story not finished: back to the fire, where Elra takes the last Mảnh Ấn and tells the end
      if (this.difficulty === "normal" && this.player.story && !this.player.story.ending) {
        sfx.holy();
        this.loadFloor(0);
        this.ui.toast?.("Về lửa trại: trao Mảnh Ấn cuối cho Elra để nghe chương cuối.", "#ffd94a");
        return;
      }
      this.endGame();
      return;
    }
    if (this.floor.floorNum === 0) {
      // Camp portal: choose a dungeon (each opens once the boss before it falls) and, once unlocked, Địa Ngục
      if ((this.cleared > 0 || this.hellUnlocked) && this.ui.chooseDungeon) this.ui.chooseDungeon();
      else this.enterDungeon("normal", 1);
      return;
    }
    sfx.holy();
    this.loadFloor(pt.targetFloor, { upper: pt.kind === "next" }); // the next dungeon starts on its Tầng Trên
    this.ui.toast?.(pt.kind === "camp" ? "Đã trở về Doanh Trại Lửa Trại" : `Tiến vào ${this.floor.name}`);
  }

  enterDungeon(difficulty, floorNum = 1) {
    this.difficulty = difficulty === "hell" && this.hellUnlocked ? "hell" : "normal";
    sfx.holy();
    const done = this.difficulty === "hell" ? this.hellCleared : this.cleared;
    this.loadFloor(Math.max(1, Math.min(floorNum, done + 1, 4)), { upper: true });
    this.ui.toast?.(`Tiến vào ${this.floor.name}`);
  }

  activatePortal(pt) {
    pt.active = true;
    const pal = pt.kind === "end" ? ["#3b2404", "#7c4c08", "#c88612", "#ffd23f", "#fff6b0", "#ffffff"]
      : pt.kind === "hellroad" ? ["#2a0404", "#6a0c0c", "#b81c1c", "#ff4a2a", "#ffc8a0", "#ffffff"]
      : pt.kind === "lair" ? ["#1a0830", "#3a1260", "#6a24c8", "#9a4cff", "#e0c8ff", "#ffffff"] : null;
    this.fx.addAmbient(FX_LIB.portal, pal ? { x: pt.x, y: pt.y + 8, palette: pal } : { x: pt.x, y: pt.y + 8 });
  }

  // Gold portal after Mephisto: victory screen, then back to camp keeping level and gear
  endGame() {
    const p = this.player;
    this.state = "victory";
    sfx.levelUp();
    this.saveGame();
    this.ui.onVictory?.({ time: p.playTime || 0, level: p.level, kills: p.kills, difficulty: this.difficulty });
  }

  finishVictory() {
    this.state = "playing";
    this.lastTime = performance.now();
    this.loadFloor(0);
    this.ui.toast?.("Trở về Doanh Trại Lửa Trại. Cấp và đồ được giữ nguyên.");
  }

  returnToCamp() {
    if (this.state !== "playing" || this.floor.floorNum === 0 || ignisLocked(this) || frostLocked(this) || stunned(this)) return;
    sfx.blink();
    this.loadFloor(0);
    this.ui.toast?.("Dịch chuyển về Doanh Trại Lửa Trại (HP/MP sẽ hồi phục quanh lửa).");
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      const oldX=pr.x,oldY=pr.y;
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.attachFx) {
        pr.attachFx.options.x = pr.x;
        pr.attachFx.options.y = pr.y;
      }

      let remove = pr.life <= 0 || !isWalkable(this.floor, pr.x, pr.y + 6, 2) || (pr.from==='enemy'&&!clearShot(this,oldX,oldY+6,pr.x,pr.y+6,isWalkable));

      if (!remove && pr.from === "player") {
        for (const e of this.enemies) {
          if ((e.kind==="boss_beast"?beastDistance(e,pr.x,pr.y,true):Math.hypot(e.x - pr.x,(e.y - 8) - pr.y)) <= pr.r + (e.boss ? 12 : 7)) {
            if (pr.explodeR) {
              sfx.fireball();
              this.fx.spawn(FX_LIB.smallExplosion, { x: pr.x, y: pr.y + 6 }, 1.2);
              this.damageArea(pr.x, pr.y + 6, pr.explodeR, pr.dmg, { burn: pr.burn, knock: 16 });
              this.addShake(0.18, 2);
            } else {
              if (pr.fxHit) this.fx.spawn(pr.fxHit, { x: pr.x, y: pr.y, palette: pr.hitPal }, 0.4);
              this.damageEnemy(e, pr.dmg, { poison: pr.poison, knock: 8 });
            }
            remove = true;
            break;
          }
        }
      } else if (!remove && pr.from === "enemy") {
        const p = this.player;
        const dx=pr.x-oldX,dy=pr.y-oldY,t=Math.max(0,Math.min(1,((p.x-oldX)*dx+(p.y-8-oldY)*dy)/(dx*dx+dy*dy||1)));
        if (Math.hypot(p.x-oldX-t*dx,p.y-8-oldY-t*dy) <= pr.r + 6) {
          this.damagePlayer(pr.dmg,pr.frostRay===true);
          // Low graphics (TV): no impact burst for Mephisto's and Ignis' bolts
          if(pr.mephArt&&!this.gfxLow&&(!this.devTest||this.devTest.hd))this.fx.spawn(FX_LIB.zapHit,{x:pr.x,y:pr.y,light:.6},.4);
          if(pr.ignisBolt&&!this.gfxLow)this.fx.spawn(FX_LIB.smallExplosion,{x:pr.x,y:pr.y+6,light:.65},.8);
          remove = true;
        }
      }

      if (remove) {
        if (pr.attachFx) pr.attachFx.stop();
        if (pr.explodeR && pr.life <= 0) {
          this.fx.spawn(FX_LIB.smallExplosion, { x: pr.x, y: pr.y + 6 }, 1.1);
          this.damageArea(pr.x, pr.y + 6, pr.explodeR, pr.dmg, { burn: pr.burn });
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.55;
        if (h.from === "player") {
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if ((e.kind==="boss_beast"?beastDistance(e,h.x,h.y):Math.hypot(e.x - h.x,e.y - h.y)) <= h.r) {
              this.damageEnemy(e, h.dmg, { poison: h.dmg * 0.5 });
              if (h.slow) e.freezeT = Math.max(e.freezeT, 0.7);
            }
          }
        }
      }
      if (h.life <= 0) this.hazards.splice(i, 1);
    }
  }

  updatePendingStrikes(dt) {
    for (let i = this.pendingStrikes.length - 1; i >= 0; i--) {
      const st = this.pendingStrikes[i];
      if(st.ignisPillar && (!this.enemies.includes(st.owner)||st.owner.dormant||st.owner.hp<=0)){this.pendingStrikes.splice(i,1);continue;}
      st.t -= dt;
      if(st.ignisPillar && !st.fxStarted && st.t<=.55){st.fxStarted=true;this.fx.spawn(FX_LIB.flamePillar,{x:st.x,y:st.y,seed:5,light:.8,height:100},this.gfxLow?1.6:3.3);}
      if (st.t <= 0) {
        if (st.sound === "fireball") sfx.fireball();
        else if (st.sound === "lightning") sfx.lightning();
        if (st.shake) this.addShake(0.22, st.shake);
        if (st.fromEnemy) {
          if (Math.hypot(this.player.x - st.x, this.player.y - st.y) <= st.r) {
            this.damagePlayer(st.dmg,false,st.stunHero?'stun':null);
          }
        } else {
          this.damageArea(st.x, st.y, st.r, st.dmg, { burn: st.burn, stun: st.stun, knock: 20 });
        }
        this.pendingStrikes.splice(i, 1);
      }
    }
  }

  updateEnemies(dt) {
    stepSkeletonDeaths(this,dt);
    stepCultistDeaths(this,dt);
    stepGhoulDeaths(this,dt);
    stepFrostDeaths(this,dt);
    stepHellknightDeaths(this,dt);
    stepFiendDeaths(this,dt);
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      skeletonTick(e,dt);
      cultistTick(e,dt);
      ghoulTick(e,dt);
      frostTick(e,dt);
      fiendTick(e,dt);
      hellknightTick(e,dt);
      if(e.vaelPreview && this.devTest){
        const a=e.vaelPreview,prev=a.elapsed;a.elapsed+=dt;
        // Preview-only dash: move the actual actor with collision checks, no damage.
        if(a.name==='thrust'){
          const overlap=Math.max(0,Math.min(a.elapsed,.45)-Math.max(prev,.25));
          const vx=a.dx*160*overlap,vy=a.dy*160*overlap;
          if(this.canEnemyStand(e,e.x+vx,e.y))e.x+=vx;
          if(this.canEnemyStand(e,e.x,e.y+vy))e.y+=vy;
        }
        if(a.elapsed<vaelDuration(a.name))continue;e.vaelPreview=null;
      }
      if(e.kind==="boss_ignis"){e.ignClock=(e.ignClock||0)+dt;e.ignMoving=false;if(e.ignAction){e.ignAge+=dt;if(e.ignAge>=e.ignDuration)e.ignAction=null;}}
      if(e.kind==="boss_meshifto"){e.mephClock=(e.mephClock||0)+dt;e.mephMoving=false;if(e.mephAction){e.mephAge+=dt;if(e.mephAge>=e.mephDuration)e.mephAction=null;}}
      if(e.kind==="boss_malakor"){e.malClock=(e.malClock||0)+dt;e.malSpecial=Math.max(0,(e.malSpecial||0)-dt);e.malBolt=Math.max(0,(e.malBolt||0)-dt);e.malRage=Math.max(0,(e.malRage||0)-dt);e.malMoving=false;}
      if (e.flashT > 0) e.flashT -= dt;
      if (e.swingT > 0) e.swingT -= dt;
      if(e.kind==='boss_vaelgor'){e.vaelVisual=Math.max(0,(e.vaelVisual||0)-dt);e.vaelMelee=Math.max(0,(e.vaelMelee||0)-dt);e.vaelMoving=false;}
      if (e.freezeT > 0) e.freezeT -= dt;
      if (e.stunT > 0) e.stunT -= dt;
      if (e.cdTimer > 0) e.cdTimer -= dt;

      // DOT ticks (Burn / Poison)
      if (e.burnT > 0) {
        const prev = Math.floor(e.burnT * 2);
        e.burnT -= dt;
        if (Math.floor(e.burnT * 2) !== prev) this.damageEnemy(e, e.burnDmg, { dot: true });
        if (e.hp <= 0) continue;
      }
      if (e.poisonT > 0) {
        const prev = Math.floor(e.poisonT * 2);
        e.poisonT -= dt;
        if (Math.floor(e.poisonT * 2) !== prev) this.damageEnemy(e, e.poisonDmg, { dot: true });
        if (e.hp <= 0) continue;
      }

      // Bosses wait in their room until the player talks to them
      if (e.dormant) continue;
      // Leaving the boss room for a few seconds sends the boss home at full health
      if (e.room) {
        const r = e.room;
        const inRoom = p.x > r.x * TILE && p.x < (r.x + r.w) * TILE && p.y > r.y * TILE && p.y < (r.y + r.h) * TILE;
        e.outT = inRoom ? 0 : e.outT + dt;
        if (e.outT > 2.5) {
          this.resetBoss(e);
          continue;
        }
      }

      const dist = Math.hypot(p.x - e.x, p.y - e.y);
      if (dist < (e.ranged ? Math.max(e.range,e.boss?210:175) : e.boss?210:175)) e.alerted=true;
      if(e.stunT>0){e.charge=null;continue;}
      if (!e.alerted) continue;

      if (e.boss && !this.bossAnnounced && dist < 190) {
        this.bossAnnounced = true;
        sfx.bossRoar();
        this.ui.toast?.(`CHÚA TỂ XUẤT HIỆN: ${e.name}!`, "#ff5252");
      }

      const spdMul = e.freezeT > 0 ? 0.38 : 1.0;
      const dx = p.x - e.x, dy = p.y - e.y;
      e.flip = dx < 0;
      if(e.kind==="skeleton")e.skelWindup=dist<=e.range && e.cdTimer>0 && e.cdTimer<=.12;
      if(e.kind==="ghoul")e.ghoulWindup=dist<=e.range && e.cdTimer>0 && e.cdTimer<=.12;
      if(e.kind==="hellknight")e.hellWindup=dist<=e.range && e.cdTimer>0 && e.cdTimer<=.12;

      if(stepCharge(this,e,dt,dist,isWalkable,hellknightMoved,q=>this.damagePlayer(q.atk)))continue;
      if(e.kind==="boss_beast"){updateBeast(this,e,dt,DIFF.bossSkillMul);continue;}
      if (e.beamT > 0) { // Ma Khẩu gathering its beams: it stands still and does nothing else
        e.beamT -= dt;
        if (e.beamT <= 0) this.fireBeastBeams(e);
        continue;
      }

      if (e.pounceT > 0) {
        e.pounceT -= dt;
        if (this.canEnemyStand(e, e.x + e.pvx * dt, e.y)) e.x += e.pvx * dt;
        if (this.canEnemyStand(e, e.x, e.y + e.pvy * dt)) e.y += e.pvy * dt;
        if (!e.pounceHit && Math.hypot(p.x - e.x, p.y - e.y) < 30) {
          e.pounceHit = true;
          this.addShake(0.25, 4);
          this.damagePlayer(Math.round(e.atk * 1.4 * DIFF.bossSkillMul));
        }
        continue;
      }

      // Finish the hook or spell before another attack. Stun does not stack.
      if(e.kind==="boss_ignis" && (this.ignisHook || (this.ignisStun||0)>0 || e.ignAction==="pillar" || e.ignAction==="eruption"))continue;
      // Boss special attacks
      if (e.boss) {
        e.bossSkillCd -= dt;
        if (e.bossSkillCd <= 0) {
          e.bossSkillCd = (e.hp < e.maxHp * 0.5 ? 2.8 : 4.0) * (e.ranged ? DIFF.rangedBossSkillCd : 1);
          this.triggerBossSkill(e);
          if(e.kind==="boss_ignis")continue;
        }
      }

      if (dist > e.range || (e.ranged && !canShoot(this,e,isWalkable))) {
        const vx = (dx / dist) * e.spd * spdMul * dt;
        const vy = (dy / dist) * e.spd * spdMul * dt;
        const oldX=e.x,oldY=e.y;
        if (this.canEnemyStand(e, e.x + vx, e.y)) e.x += vx;
        if (this.canEnemyStand(e, e.x, e.y + vy)) e.y += vy;
        skeletonMoved(e,oldX,oldY);
        cultistMoved(e,oldX,oldY);
        ghoulMoved(e,oldX,oldY);
        hellknightMoved(e,oldX,oldY);
        if(e.kind==='boss_vaelgor'&&Math.hypot(e.x-oldX,e.y-oldY)>0.01){e.vaelMoving=true;e.vaelWalk=(e.vaelWalk||0)+dt;}
        if(e.kind==='boss_malakor')e.malMoving=Math.hypot(e.x-oldX,e.y-oldY)>0.01;
        if(e.kind==='boss_ignis')e.ignMoving=Math.hypot(e.x-oldX,e.y-oldY)>0.01;
        if(e.kind==='boss_meshifto')e.mephMoving=Math.hypot(e.x-oldX,e.y-oldY)>0.01;
      } else if (e.cdTimer <= 0) {
        e.cdTimer = e.cd * (e.freezeT > 0 ? 1.5 : 1);
        e.swingT = e.swingDur = 0.4;
        if(e.kind==='boss_vaelgor')e.vaelMelee=.4;
        if (e.ranged) {
          this.fireEnemyProjectile(e);
        } else {
          this.fx.spawn(FX_LIB.hitSpark, { x: p.x, y: p.y - 8, palette: ["#4a0810", "#a6182a", "#ff4a5e", "#ffffff"] }, 0.35);
          this.damagePlayer(e.atk,false,e.kind==='ghoul'?'slow':null);
        }
      }
    }
  }

  fireEnemyProjectile(e){
    const sh=shotStats(e,DIFF.rangedBossShot),p=this.player;
    const ox=e.kind==='boss_ignis'?e.x+(e.flip?-1:1)*27:e.x;
    const oy=e.kind==='boss_ignis'?e.y-24:e.y-8;
    if(!this.devTest&&(!canShoot(this,e,isWalkable)||!clearShot(this,ox,oy+6,p.x,p.y-2,isWalkable)))return;
    const ang=Math.atan2(p.y-8-oy,p.x-ox);
    if(e.kind==='boss_malakor'){e.malBolt=.44;e.swingT=e.swingDur=.4;}
    let attachFx;
    if(e.kind==='boss_ignis'){ignitePose(e,'bolt',.48);attachFx=this.fx.spawn(FX_LIB.fireball,{x:ox,y:oy,angle:ang,light:.75},sh.life,true);}
    if(e.kind==='boss_meshifto')mephPose(e,'bolt',.46);
    this.projectiles.push({from:'enemy',mephArt:e.kind==='boss_meshifto',ignisBolt:e.kind==='boss_ignis',attachFx,frostRay:e.kind==='frost_imp',fiendShot:e.kind==='fiend',x:ox,y:oy,vx:Math.cos(ang)*sh.speed,vy:Math.sin(ang)*sh.speed,r:sh.r,life:sh.life,dmg:sh.dmg,color:e.projCol,core:'#ffffff'});
  }

  canEnemyStand(e, x, y) {
    if (!isWalkable(this.floor, x, y, 6)) return false;
    const r = e.room;
    return !r || (x > (r.x + 1) * TILE && x < (r.x + r.w - 1) * TILE && y > (r.y + 1.5) * TILE && y < (r.y + r.h - 0.5) * TILE);
  }

  // Ma Khẩu's three beams go off: a hero inside any lane takes the hit once
  fireBeastBeams(e) {
    const b = e.beam, p = this.player;
    if (!b) return;
    e.beam = null;
    sfx.fireball();
    this.addShake(0.35, 5);
    let hit = false;
    b.angs.forEach((a, i) => {
      this.fx.addBeam(b.ox, b.oy, a, b.lens[i], b.w, 0.35);
      const c = Math.cos(a), sn = Math.sin(a), rx = p.x - b.ox, ry = p.y - 8 - b.oy;
      const along = rx * c + ry * sn, across = Math.abs(-rx * sn + ry * c);
      if (along > -6 && along < b.lens[i] + 6 && across < b.w / 2 + 5) hit = true;
    });
    if (hit && this.state === "playing") this.damagePlayer(b.dmg);
  }

  // The player left the boss room: the boss goes home, heals fully and waits to be talked to again
  resetBoss(e) {
    if(e.kind==="boss_beast")resetBeast(this,e);
    if(e.kind==="boss_ignis"){clearIgnis(this);e.ignAction=null;e.ignStep=0;}
    if (e.enraged && e.preEnrage) Object.assign(e, e.preEnrage);
    e.enraged = false;
    e.mephAction=null;e.mephClock=0;e.mephMoving=false;
    e.malSpecial=e.malBolt=e.malRage=e.malClock=0;e.malMoving=false;e.malSummoned=false;
    e.x = e.homeX;
    e.y = e.homeY;
    e.hp = e.maxHp;
    e.dormant = true;
    e.alerted = false;
    e.outT = 0;
    e.pounceT = 0;
    e.beamT = 0;
    e.beam = null;
    e.burnT = e.poisonT = e.freezeT = e.stunT = 0;
    e.bossSkillCd = 3.0;
    this.bossAnnounced = false;
    music.play("dungeon");
    this.ui.toast?.(`${e.name} trở về chỗ và hồi đầy máu.`, "#c8b6ff");
  }

  nearestNpc(range = 34) {
    const p = this.player;
    return (this.floor.npcs || []).find((n) => Math.hypot(n.x - p.x, n.y - p.y) < range) || null;
  }

  nearestDormantBoss(range = 70) {
    const p = this.player;
    return this.enemies.find((e) => e.dormant && Math.hypot(e.x - p.x, e.y - p.y) < range) || null;
  }

  // Left click on an NPC or a waiting boss talks to it instead of attacking
  tryClickInteract() {
    if (this.state !== "playing" || !this.player || ignisLocked(this) || frostLocked(this) || stunned(this)) return false;
    const p = this.player;
    const wx = this.camX + this.mouse.x, wy = this.camY + this.mouse.y;
    for (const n of this.floor.npcs || []) {
      if (Math.abs(wx - n.x) < 13 && wy > n.y - 30 && wy < n.y + 3) {
        if (Math.hypot(n.x - p.x, n.y - p.y) < 60) this.ui.openNpc?.(n.id);
        else this.ui.toast?.(`Lại gần ${n.name} để nói chuyện.`);
        return true;
      }
    }
    for (const e of this.enemies) {
      if (!e.dormant) continue;
      const spr = MONSTER_SPRITES[e.sprite];
      const f = Array.isArray(spr) ? spr[0] : spr;
      const giant=e.kind==="boss_meshifto"&&readyMephisto()&&(!this.devTest||this.devTest.hd);
      const beast=e.kind==="boss_beast"&&readyBeast()&&(!this.devTest||this.devTest.hd);
      if (Math.abs(wx - e.x) < (beast?90:giant?60:(f ? f.w / 2 : 20)) && wy > e.y - (beast?120:giant?128:(f ? f.h + 6 : 50)) && wy < e.y + 4) {
        if (Math.hypot(e.x - p.x, e.y - p.y) < 110) this.talkToBoss(e);
        else this.ui.toast?.(`Lại gần ${e.name} để nói chuyện.`);
        return true;
      }
    }
    return false;
  }

  talkToBoss(e) {
    if (!e || !e.dormant || this.state !== "playing") return;
    this.state = "dialog";
    this.talkTarget = e;
    this.mouse.down = false;
    this.ui.setPrompt?.("");
    const lines = (this.difficulty === "normal" && BOSS_STORY[e.kind]?.pre) || BOSS_LINES[e.kind] || ["..."];
    this.ui.showDialog?.({ name: e.name, lines, sprite: e.sprite });
  }

  startBossFight() {
    const e = this.talkTarget;
    this.talkTarget = null;
    this.state = "playing";
    this.lastTime = performance.now();
    if (!e) return;
    e.dormant = false;
    e.alerted = true;
    e.outT = 0;
    e.bossSkillCd = 2.0;
    this.addShake(0.4, 3);
    music.play("boss");
  }

  triggerBossSkill(e,forcedIgnisSkill=null) {
    const p = this.player;
    const tx = p.x, ty = p.y;
    const strikeFloor = this.floor;
    e.swingT = e.swingDur = 0.5;
    if (e.kind === "boss_vaelgor") {
      e.vaelVisual=1.12;
      sfx.bossRoar();
      this.fx.spawn(FX_LIB.hexSigil, { x: tx, y: ty }, 1.2);
      this.fx.addTelegraph(tx, ty, 44, 0.85, "#ff3858");
      setTimeout(() => {
        if (this.state === "playing" && this.floor === strikeFloor) this.fx.spawn(FX_LIB.darkExplosion, { x: tx, y: ty }, 1.3);
      }, 650);
      this.pendingStrikes.push({ t: 0.85, fromEnemy: true, x: tx, y: ty, r: 44, dmg: Math.round(e.atk * 1.65 * DIFF.bossSkillMul), shake: 3, sound: "fireball" });
    } else if (e.kind === "boss_malakor") {
      e.malSpecial=1.1;e.malSummoned=this.enemies.length<5;
      sfx.ice();
      this.fx.addTelegraph(tx, ty, 80, 0.85, "#48d8ff");
      this.fx.spawn(FX_LIB.iceSpikes, { x: tx, y: ty }, 1.3);
      this.pendingStrikes.push({ t: 0.85, fromEnemy: true, x: tx, y: ty, r: 80, stunHero:true, dmg: Math.round(e.atk * 2 * DIFF.bossSkillMul), shake: 2.5, sound: "ice" });
      if (this.enemies.length < 5) {
        this.fx.spawn(FX_LIB.poof, { x: e.x - 24, y: e.y }, 0.7);
        const def = MONSTER_DEFS.skeleton;
        this.enemies.push({
          kind: "skeleton", name: def.name, sprite: "skeleton",
          x: e.x - 24, y: e.y, hp: 55 * DIFF.mobHp, maxHp: 55 * DIFF.mobHp, atk: 20 * DIFF.mobAtk, spd: 44, range: 18, cd: 1.1,
          cdTimer: 0.4, exp: 15, ranged: false, flashT: 0, freezeT: 0, stunT: 0, burnT: 0, burnDmg: 0, poisonT: 0, poisonDmg: 0, alerted: true,
        });
      }
    } else if (e.kind === "boss_meshifto") {
      e.skillStep = (e.skillStep || 0) + 1;
      mephPose(e,e.enraged && e.skillStep % 3 === 0 && this.enemies.length < 20 ? "summon" : e.skillStep % 2 === 1 ? "lightning" : "poison",.52);
      if (e.skillStep % 2 === 1) {
        // Lightning from the eyes: a fan of fast bolts
        sfx.lightning();
        const base = Math.atan2(ty - (e.y - 20), tx - e.x);
        for (let i = 0; i < 2 && (this.devTest||canShoot(this,e,isWalkable)); i++) {
          const ang = base + (i-.5) * 0.16;
          this.projectiles.push({
            from: "enemy", mephArt:true, x: e.x, y: e.y - 20, vx: Math.cos(ang) * 210 * DIFF.rangedBossShot, vy: Math.sin(ang) * 210 * DIFF.rangedBossShot,
            r: 4, life: 1.6, dmg: Math.round(e.atk * 1.5 * DIFF.bossSkillMul), color: "#9fdcff", core: "#ffffff",
          });
        }
      } else {
        // Poison ring spreading out from the demon
        sfx.bubbles();
        this.vfx.play("venom_pool", e.x, e.y);
        this.fx.addTelegraph(e.x, e.y, 100, 0.8, "#5cff3a");
        this.pendingStrikes.push({ t: 0.8, fromEnemy: true, x: e.x, y: e.y, r: 100, dmg: Math.round(e.atk * 2.1 * DIFF.bossSkillMul), shake: 2.5 });
      }
      // Below 50% HP: calls two Hellknights every third cast
      if (e.enraged && e.skillStep % 3 === 0 && this.enemies.length < 20) {
        const def = MONSTER_DEFS.hellknight;
        for (const dx of [-30,0,30].slice(0,Math.max(0,20-this.enemies.length))) {
          this.fx.spawn(FX_LIB.poof, { x: e.x + dx, y: e.y + 10 }, 0.7);
          this.enemies.push({
            kind: "hellknight", name: def.name, sprite: "hellknight", x: e.x + dx, y: e.y + 10,
            hp: def.hp * DIFF.mobHp * 2, maxHp: def.hp * DIFF.mobHp * 2, atk: def.atk * DIFF.mobAtk * 2, spd: def.spd, range: def.range,
            cd: def.cd, cdTimer: 0.5, exp: def.exp, ranged: false, flashT: 0, freezeT: 0, stunT: 0, burnT: 0, burnDmg: 0,
            poisonT: 0, poisonDmg: 0, alerted: true,
          });
        }
      }
    } else if (e.kind === "boss_beast") {
      const d=Math.hypot(tx-e.x,ty-e.y);startBeast(this,e,d>125?'breath':d>87?'pounce':'claw');
    } else if(e.kind==="boss_ignis") {
      if(this.ignisHook||ignisLocked(this))return;
      const choice=forcedIgnisSkill||["pillar","hook","eruption"][((e.ignStep||0)%3)];
      if(!forcedIgnisSkill)e.ignStep=(e.ignStep||0)+1;
      if(choice==="hook"){sfx.bossRoar();castIgnisHook(this,e,e.atk);}
      else if(choice==="eruption"){sfx.fireball();castIgnisCone(this,e,Math.round(e.atk*DIFF.bossSkillMul));}
      else {ignitePose(e,"pillar",.9);sfx.bossRoar();this.fx.addTelegraph(tx,ty,62,.9,"#ff7a22");this.pendingStrikes.push({t:.9,fromEnemy:true,x:tx,y:ty,r:62,dmg:Math.round(e.atk*2.8*DIFF.bossSkillMul),shake:4,sound:"fireball",ignisPillar:true,owner:e});}
    }
  }

  damagePlayer(rawDmg, frostHit=false,control=null) {
    if (this.devTest) return;
    const p = this.player;
    if (p.invulnT > 0 || this.state !== "playing") return;
    const stats = this.getDerivedStats();
    p.stillT = 0;
    if (stats.uq.has("gorgon") && Math.random() < 0.2) { // Gorgon Shield: dodge the whole hit
      p.invulnT = 0.25;
      this.fx.addText(p.x, p.y - 22, "NÉ", "#9fe8ff");
      return;
    }
    // Armor cuts damage by a share: Giáp ÷ (Giáp + 120), at most 60%
    const cut = Math.min(ARMOR_CAP, stats.def / (stats.def + ARMOR_K));
    let dmg = Math.max(1, Math.round(rawDmg * (1 - cut) * (stats.uq.has("viking") ? 0.85 : 1))); // The God of Viking
    // Fixed line on some gear: part of the damage is taken from Mana first
    if (stats.manaShield > 0 && p.mp >= 1) {
      const toMp = Math.min(Math.floor(p.mp), Math.round(dmg * Math.min(0.9, stats.manaShield / 100)));
      p.mp -= toMp;
      dmg -= toMp;
    }
    if (p.shieldT > 0) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
      this.fx.addText(p.x, p.y - 22, `BLOCK ${dmg}`, "#ffd94a");
    } else {
      this.fx.addText(p.x, p.y - 22, `-${dmg}`, "#ff4252");
    }
    p.hp -= dmg;
    p.flashT = 0.14;
    paladinAction(p,"hit");
    p.invulnT = 0.25;
    sfx.hurt();
    this.addShake(0.15, 2);

    if (p.hp <= 0) {
      if (p.aegisT > 0) {
        p.hp = 1; // Zeus' Aegis is holding
      } else if (stats.uq.has("aegis") && !(p.aegisCd > 0)) {
        p.hp = 1;
        p.aegisT = 3;
        p.aegisCd = 300;
        this.fx.addText(p.x, p.y - 34, "BẤT TỬ 3 GIÂY", "#ffd94a", true);
      } else if (stats.uq.has("phoenix") && !p.phoenixUsed) {
        p.phoenixUsed = true;
        p.hp = Math.round(stats.maxHp * 0.3);
        p.invulnT = 1;
        this.fx.spawn(FX_LIB.holyPillar, { x: p.x, y: p.y }, 1.4);
        this.fx.addText(p.x, p.y - 34, "PHƯỢNG HOÀNG HỒI SINH", "#ff9a4a", true);
      } else {
        p.hp = 0;
        this.state = "dead";
        clearFrostFreeze(this);
        clearControl(this);
        paladinAction(p,"death");
        this.pushHud(true);
        this.ui.onDeath?.();
      }
    }
    if(frostHit && applyFrostFreeze(this))this.fx.addText(p.x,p.y-34,"ĐÓNG BĂNG 0,5s","#93e8ff",true);
    if(control==="slow"&&applySlow(this))this.fx.addText(p.x,p.y-34,"CHẬM 25% · 2s","#a7e66b",true);
    if(control==="stun"&&applyStun(this))this.fx.addText(p.x,p.y-34,"CHOÁNG 1s","#93e8ff",true);
    return true;
  }

  reviveAtCamp() {
    if (!this.player) return;
    const stats = this.getDerivedStats();
    this.player.hp = stats.maxHp;
    this.player.mp = stats.maxMp;
    this.state = "playing";
    this.loadFloor(0);
    this.ui.toast?.("Hồi sinh tại Doanh Trại Lửa Trại!");
  }

  addShake(dur, amp) {
    this.shakeT = Math.max(this.shakeT, dur);
    this.shakeAmp = Math.max(this.shakeAmp, amp);
  }

  allocateStat(stat) {
    const p = this.player;
    if (!p || p.statPoints <= 0) return;
    p[stat]++;
    p.statPoints--;
    const stats = this.getDerivedStats();
    p.hp = Math.min(stats.maxHp, p.hp + 9);
    p.mp = Math.min(stats.maxMp, p.mp + 6);
    sfx.coin();
    this.pushHud(true);
  }

  equipItem(uid, target) {
    const p = this.player;
    const idx = p.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = p.inventory[idx];
    if (item.reqLv && p.level < item.reqLv) {
      this.ui.toast?.(`Cần cấp ${item.reqLv} để mặc ${itemLabel(item)}.`, "#ff8a8a");
      return;
    }
    // Relics fill the first empty relic slot (two slots); otherwise the chosen one
    let slot = item.slot;
    if (slot === "relic") slot = target || (!p.equipped.relic ? "relic" : !p.equipped.relic2 ? "relic2" : "relic");
    const old = p.equipped[slot];
    p.equipped[slot] = item;
    p.inventory.splice(idx, 1);
    if (old) p.inventory.push(old);
    const stats = this.getDerivedStats();
    p.hp = Math.min(stats.maxHp, p.hp);
    p.mp = Math.min(stats.maxMp, p.mp);
    sfx.loot(false);
    this.pushHud(true);
    this.saveGame();
  }

  // Gear is sold only to the merchant in camp
  sellItem(uid) {
    const p = this.player;
    if (this.floor.floorNum !== 0) return;
    const idx = p.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = p.inventory[idx];
    p.gold += item.price;
    p.inventory.splice(idx, 1);
    sfx.coin();
    this.pushHud(true);
    this.saveGame();
  }

  // Break an item in the bag down into upgrade dust
  salvageItem(uid) {
    const p = this.player;
    const idx = p.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = p.inventory[idx];
    if (item.rarity === "unique" && !this.meta.collection[item.uniqueId]) {
      this.ui.toast?.("Đồ Unique chỉ phân giải được khi bộ sưu tập đã có món này.", "#ff8a8a");
      return;
    }
    const dust = salvageDust(item);
    p.inventory.splice(idx, 1);
    p.dust = (p.dust || 0) + dust;
    sfx.coin();
    this.ui.toast?.(`Phân giải ${itemLabel(item)}: +${dust} Bột trang bị`, "#c8b6ff");
    this.pushHud(true);
    this.saveGame();
  }

  // Bag: break down every white (Thường) item that was never upgraded
  salvageWhite() {
    const p = this.player;
    const list = p.inventory.filter((it) => it.rarity === "common" && !it.upLv);
    if (!list.length) return 0;
    let dust = 0;
    for (const it of list) dust += salvageDust(it);
    p.inventory = p.inventory.filter((it) => !list.includes(it));
    p.dust = (p.dust || 0) + dust;
    sfx.coin();
    this.ui.toast?.(`Phân giải ${list.length} món đồ trắng: +${dust} Bột trang bị`, "#c8b6ff");
    this.pushHud(true);
    this.saveGame();
    return list.length;
  }

  // True when the hero wears the Unique with this id
  hasUq(id) {
    const eq = this.player && this.player.equipped;
    if (!eq) return false;
    for (const it of Object.values(eq)) if (it && it.uniqueId === id) return true;
    return false;
  }

  // Mjolnir: lightning on the monster nearest the aim, close to the hero
  mjolnirStrike(dmg) {
    const p = this.player;
    let best = null, bestD = Infinity;
    for (const e of this.enemies) {
      if (e.dormant || e.hp <= 0 || Math.hypot(e.x - p.x, e.y - p.y) > 150) continue;
      const d = Math.hypot(e.x - this.mouse.worldX, e.y - this.mouse.worldY);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) return;
    this.vfx.play("thunder_strike", best.x, best.y);
    this.pendingStrikes.push({ t: 0.18, x: best.x, y: best.y, r: 26, dmg, shake: 1.5, sound: "lightning" });
  }

  // ---------- Unique collection: one of each Unique, shared by every hero on this device ----------
  collectionPut(uid) {
    const p = this.player;
    const idx = p.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return false;
    const item = p.inventory[idx];
    if (item.rarity !== "unique" || this.meta.collection[item.uniqueId]) return false;
    p.inventory.splice(idx, 1);
    this.meta.collection[item.uniqueId] = item;
    this.saveMeta();
    sfx.loot(true);
    this.ui.toast?.(`Đã đưa ${item.name} vào bộ sưu tập.`, item.color);
    this.pushHud(true);
    this.saveGame();
    return true;
  }
  collectionTake(id) {
    const p = this.player;
    const item = this.meta.collection[id];
    if (!item || !p) return false;
    if (p.level < (item.reqLv || 0)) {
      this.ui.toast?.(`Cần cấp ${item.reqLv} để lấy ${item.name}.`, "#ff8a8a");
      return false;
    }
    if (p.inventory.length >= 18) {
      this.ui.toast?.("Túi đồ đã đầy (18/18)!");
      return false;
    }
    delete this.meta.collection[id];
    item.uid = takeItemId(); // ids are counted per hero: give it a fresh one
    p.inventory.push(item);
    this.saveMeta();
    sfx.loot(false);
    this.ui.toast?.(`Đã lấy ${item.name} ra túi đồ.`, item.color);
    this.pushHud(true);
    this.saveGame();
    return true;
  }
  // Where each Unique is: in the collection, worn or carried by a hero (this one or another save), or nowhere
  // Collection: 350 Bụi lấp lánh buys the Unique the player picked; it goes to the bag
  tradeSparkle(id) {
    const p = this.player;
    if (!p) return false;
    if ((p.sparkle || 0) < SPARKLE.trade) { this.ui.toast?.(`Chưa đủ ${SPARKLE.trade} Bụi lấp lánh (đang có ${p.sparkle || 0}).`); return false; }
    if (p.inventory.length >= 18) { this.ui.toast?.("Túi đồ đã đầy!"); return false; }
    p.sparkle -= SPARKLE.trade;
    const item = makeUnique(id);
    p.inventory.push(item);
    sfx.loot(true);
    this.ui.toast?.(`Đổi ${SPARKLE.trade} Bụi lấp lánh: ${itemLabel(item)} vào túi`, item.color);
    this.pushHud(true);
    this.saveGame();
    return true;
  }

  collectionStatus() {
    const out = {};
    const look = (pl, cls) => {
      if (!pl) return;
      for (const it of Object.values(pl.equipped || {})) if (it && it.uniqueId && !out[it.uniqueId]) out[it.uniqueId] = { state: "worn", who: cls };
      for (const it of pl.inventory || []) if (it && it.uniqueId && !out[it.uniqueId]) out[it.uniqueId] = { state: "bag", who: cls };
    };
    for (const id of Object.keys(this.meta.collection)) out[id] = { state: "in" };
    if (this.player) look(this.player, this.player.cls.name);
    for (const cid of Object.keys(CLASSES)) {
      if (this.player && cid === this.player.classId) continue;
      try { const sv = JSON.parse(localStorage.getItem(SAVE_PREFIX + cid)); if (sv) look(sv.player, CLASSES[cid].name); } catch { /* skip */ }
    }
    return out;
  }

  equipTitle(id) {
    const p=this.player;
    if(this.state!=="playing"||!p||!selectTitle(p,id))return false;
    clampResources(p,this.getDerivedStats());
    this.saveGame();this.pushHud(true);return true;
  }

  // ---------- Story: Lời Kể Bên Tàn Lửa (js/story.js; each hero has their own) ----------
  // Who sits at the camp fire, Garrick's journal page near the stairs, his body in the 4th Tầng Trên
  placeStory(opts = {}) {
    const st = this.player?.story, f = this.floor;
    if (!st) return;
    const block = (x, y) => { const c = (x / TILE) | 0, r = (y / TILE) | 0; if (f.grid[r * f.cols + c] >= 1 && f.grid[r * f.cols + c] <= 2) f.grid[r * f.cols + c] = 4; };
    if (f.floorNum === 0) {
      f.npcs = f.npcs.filter((n) => n.id === "garrick" ? !st.garrickGone : n.id === "elra" ? st.ending !== "B" : n.id === "mira" ? st.ending !== "A" : true);
      for (const n of f.npcs) if (n.id === "elra" || n.id === "mira" || n.id === "garrick") block(n.x, n.y - 2);
      if (st.phase >= 6) this.placeHellRoad();
      return;
    }
    if (!opts.upper || this.difficulty !== "normal" || !f.stairs || f.floorNum > 4) return;
    const n = f.floorNum, sx = f.stairs.x, sy = f.stairs.y;
    if (n === 4) {
      f.npcs = [{ id: "garrick_corpse", name: "Garrick", x: sx - 62, y: sy + 10 }];
      block(sx - 62, sy + 8);
    } else if (!st.pages[n - 1]) {
      const ok = isWalkable(f, sx - 44, sy + 22, 4);
      this.drops.push({ type: "page", page: n, x: ok ? sx - 44 : sx, y: sy + 22, bob: 0 });
    }
  }
  // ---------- Quests: 5 phases, one at a time. Phase 1–4: the Mảnh Ấn of Vaelgor, Malakor, Ignis, Mephisto (a first kill
  // gives it even before the phase is taken); phase 5: beat Ma Khẩu after taking it. Each is handed in at the fire.
  // story.phase: 0 before the opening, 1–5 the phase on, 6 all done. story.shards: Mảnh Ấn held, not handed in yet.
  storyStart() {
    const st = this.player?.story;
    if (!st || st.phase) return;
    st.phase = 1;
    this.ui.toast?.("Nhận nhiệm vụ: Mảnh Ấn 1/4 — hạ Vaelgor", "#ffd23f");
    this.saveGame();
    this.pushHud(true);
  }
  // Nhật ký: parts of Hồi I written on this device (any hero) = phases handed in (0–5), plus the endings seen
  journalSync(quiet) {
    const st = this.player?.story;
    if (!st) return;
    const j = this.meta.journal || (this.meta.journal = { done: 0, A: false, B: false });
    let ch = false;
    const done = Math.max(0, Math.min(5, (st.phase || 0) - 1));
    if (done > j.done) { j.done = done; ch = true; }
    if (st.ending && !j[st.ending]) { j[st.ending] = true; ch = true; }
    if (!ch) return;
    this.saveMeta();
    if (!quiet) this.ui.toast?.("Nhật ký có thêm trang mới (Cài đặt → Bộ sưu tập → Nhật ký)", "#e9d29a");
  }
  // What the Nhật ký shows: the furthest any hero on this device has got, saved or not
  journalState() {
    const j = { done: 0, A: false, B: false, ...(this.meta.journal || {}) };
    const add = (st) => {
      if (!st) return;
      j.done = Math.max(j.done, Math.min(5, (st.phase || 0) - 1));
      if (st.ending) j[st.ending] = true;
    };
    if (this.player) add(this.player.story);
    for (const cid of Object.keys(CLASSES)) {
      try { const sv = JSON.parse(localStorage.getItem(SAVE_PREFIX + cid)); if (sv) add(sv.player?.story); } catch { /* skip */ }
    }
    return j;
  }
  // Saves from before the quests: chapters heard and bosses beaten carry over, nothing is paid twice
  migrateQuests() {
    const st = this.player.story;
    st.phase = !st.intro ? 0 : st.ending ? 5 : Math.min(4, st.heard + 1);
    st.beastDone = !!(st.ending && st.gate);
    for (let i = 0; i < 4; i++) st.shards[i] = this.cleared > i && i + 1 >= st.phase;
  }
  // Who hands out phase 5 and takes it back: Elra, or Mira once Elra is gone (contract torn)
  storyGiver() {
    return this.player?.story?.ending === "B" ? "mira" : "elra";
  }
  // The phase that can be handed in now (1–5), or 0
  storyDue() {
    const st = this.player?.story;
    if (!st || st.phase < 1 || st.phase > 5) return 0;
    if (st.phase <= 4) return st.shards[st.phase - 1] ? st.phase : 0;
    return st.beastDone ? 5 : 0;
  }
  // Above the quest giver: grey ? while a phase is on, yellow ? when it can be handed in
  storyMarker(id) {
    const st = this.player?.story;
    if (!st || st.phase < 1 || st.phase > 5 || id !== this.storyGiver()) return null;
    return this.storyDue() ? { ch: "?", col: "#ffd23f" } : { ch: "?", col: "#9c9c9c" };
  }
  // Boss kills that count for the quests (Thường only)
  questBossDrops(e) {
    const p = this.player, st = p.story;
    if (this.difficulty !== "normal") return;
    const n = { boss_vaelgor: 1, boss_malakor: 2, boss_ignis: 3, boss_meshifto: 4 }[e.kind];
    if (st && n && st.phase >= 1 && st.phase <= n && !st.shards[n - 1]) {
      st.shards[n - 1] = true; // straight into the bag, full or not: a quest item takes no slot
      sfx.loot(true);
      this.ui.toast?.(`Nhận Mảnh Ấn ${n}/4 (vật phẩm nhiệm vụ) — về lửa trại gặp Elra`, "#ffd23f");
    }
    if (n === 3 && p.quest === "active" && Math.random() < HAMMER.chance) {
      p.quest = "have";
      this.ui.toast?.("Nhận Búa vàng của thợ rèn (vật phẩm nhiệm vụ)! Đem về trả Thợ Rèn, hoặc bán cho Thương Nhân.", "#ffd23f");
    }
    if (st && e.kind === "boss_beast") {
      if (st.phase === 5 && !st.beastDone) {
        st.beastDone = true;
        this.ui.toast?.("Đã hạ Ma Khẩu — về lửa trại báo tin", "#ffd23f");
      } else if (st.phase < 5) this.ui.toast?.("Chưa nhận nhiệm vụ hạ Ma Khẩu: lần này không tính", "#c8b6ff");
    }
  }
  // Phase 5 can be fought once from the camp portal (the lair is otherwise only behind Mephisto)
  lairOpen() {
    const st = this.player?.story;
    return !!st && st.phase === 5 && !st.beastDone;
  }
  enterLair() {
    this.difficulty = "normal";
    sfx.holy();
    this.loadFloor(LAIR_FLOOR);
    this.ui.toast?.(`Tiến vào ${this.floor.name}`);
  }
  // Phase 5 handed in: pay, title, and the road to Hồi 2 opens at the fire
  storyGate() {
    const p = this.player, st = p.story;
    if (st.phase !== 5 || !st.beastDone) return;
    st.phase = 6;
    st.gate = true;
    p.gold += 5000;
    sfx.coin();
    grantTitle(p, "gate");
    this.fx.addText(p.x, p.y - 24, "+5.000 vàng", "#ffd94a", true);
    this.ui.toast?.("+5.000 vàng · mở danh hiệu Người Mở Cổng (+4% tốc chạy) · cổng Đường tới Địa Ngục đã mở bên lửa trại", "#ffd94a");
    this.placeHellRoad();
    this.checkNightmare();
    this.journalSync();
    this.saveGame();
    this.pushHud(true);
  }
  // The red portal by the fire, ready for Hồi 2
  placeHellRoad() {
    const f = this.floor;
    if (f.floorNum !== 0 || f.portal2) return;
    const ok = isWalkable(f, 261, 285, 6);
    f.portal2 = { x: ok ? 261 : f.portal.x - 60, y: ok ? 285 : f.portal.y, targetFloor: 0, kind: "hellroad", active: false };
    this.activatePortal(f.portal2);
  }
  // Ác Mộng (the hard difficulty) opens when every quest is done: the 5 phases and the Búa vàng (given back or sold)
  checkNightmare() {
    const p = this.player, st = p.story;
    if (this.hellUnlocked || !st || st.phase < 6 || (p.quest !== "returned" && p.quest !== "sold")) return;
    this.hellUnlocked = true;
    this.meta.hellUnlocked = true;
    this.saveMeta();
    this.ui.toast?.("Đã mở độ khó ÁC MỘNG! Chọn ở cổng lửa trại.", "#ff5252");
  }
  // Elra finished a chapter: that part of the pay, and Garrick leaves after the first one
  storyHeard(n) {
    const p = this.player, st = p.story, ch = CHAPTERS[n];
    if (!ch || st.heard >= n) return;
    st.heard = n;
    st.shards[n - 1] = false; // Mảnh Ấn handed in, next phase taken
    st.phase = Math.max(st.phase, n + 1);
    this.journalSync();
    p.gold += ch.gold;
    sfx.coin();
    this.fx.addText(p.x, p.y - 24, `+${vnNum(ch.gold)} vàng`, "#ffd94a", true);
    if (n === 1 && !st.garrickGone) {
      st.garrickGone = true;
      this.floor.npcs = (this.floor.npcs || []).filter((x) => x.id !== "garrick");
    }
    this.saveGame();
    this.pushHud(true);
  }
  // A journal page picked up (1–3 on the floor, 4 from Garrick's body); all four give a title
  storyPage(n) {
    const st = this.player.story;
    if (st.pages[n - 1]) return;
    st.pages[n - 1] = true;
    sfx.loot(true);
    this.ui.storyPage?.(n, PAGES[n - 1]);
    if (st.pages.every(Boolean) && grantTitle(this.player, "listener")) this.ui.toast?.("Mở danh hiệu Người Nghe Chuyện (+3% chí mạng)", "#ffd94a");
    this.saveGame();
  }
  // Garrick's body: his last page and his badge
  storyLootCorpse() {
    const p = this.player, st = p.story;
    if (st.badge) return false;
    if (p.inventory.length >= 18) { this.ui.toast?.("Túi đồ đã đầy!"); return false; }
    st.badge = true;
    const it = makeStoryUnique("merc_badge");
    it.uid = takeItemId();
    p.inventory.push(it);
    this.ui.toast?.(`Nhận ${it.name}`, "#ff3b3b");
    this.storyPage(4);
    this.pushHud(true);
    return true;
  }
  // The choice at the end: "A" keep the contract (pay + Lưỡi Kiếm Thuê), "B" tear it (Kẻ Xé Khế Ước + Elra's lantern)
  storyEnd(choice) {
    const p = this.player, st = p.story;
    if (st.ending) return;
    st.ending = choice;
    st.shards[3] = false; // the last Mảnh Ấn handed in: phase 5 (Ma Khẩu) is on
    st.phase = 5;
    st.beastDone = false;
    this.journalSync(true); // the ending cutscene is still playing; the toast would hide under it
    this.meta.cutscenes = { ...(this.meta.cutscenes || {}), ["end" + choice]: true };
    this.saveMeta();
    if (choice === "A") {
      p.gold += 30000;
      grantTitle(p, "hired");
      this.ui.toast?.("+30.000 vàng · mở danh hiệu Lưỡi Kiếm Thuê (+6% Công)", "#ffd94a");
    } else {
      grantTitle(p, "oathbreaker");
      const it = makeStoryUnique("elra_lantern");
      it.uid = takeItemId();
      if (p.inventory.length < 18) p.inventory.push(it);
      else this.meta.collection.elra_lantern = it; // bag full: kept safe until there is room
      this.ui.toast?.("Mở danh hiệu Kẻ Xé Khế Ước (+5% Máu, +5% Giáp) · nhận Đèn Lồng Của Elra", "#ffd94a");
    }
    sfx.levelUp();
    this.saveGame();
    this.pushHud(true);
  }

  // ---------- Búa vàng quest (each hero has their own) ----------
  acceptQuest() {
    const p = this.player;
    if (p.quest !== "none") return;
    p.quest = "active";
    sfx.holy();
    this.ui.toast?.("Nhận nhiệm vụ: tìm Búa vàng của thợ rèn. Hạ quái để tìm.", "#ffd94a");
    this.saveGame();
    this.pushHud(true);
  }
  returnHammer() {
    const p = this.player;
    if (p.quest !== "have") return;
    p.quest = "returned";
    p.gold += HAMMER.returnGold;
    grantTitle(p,"honesty");
    sfx.levelUp();
    this.fx.spawn(FX_LIB.holyPillar, { x: p.x, y: p.y }, 1.4);
    this.ui.toast?.(`+${vnNum(HAMMER.returnGold)} vàng · đã mở The Reward for Honesty (+5% HP/MP và giảm giá rèn khi trang bị)`, "#ffd94a");
    this.checkNightmare();
    this.saveGame();
    this.pushHud(true);
  }
  sellHammer() {
    const p = this.player;
    if (p.quest !== "have") return;
    p.quest = "sold";
    p.gold += HAMMER.sellGold;
    sfx.coin();
    this.ui.toast?.(`+${vnNum(HAMMER.sellGold)} vàng. Thương Nhân mở bán Price of Greed.`, "#ffd94a");
    this.checkNightmare();
    this.saveGame();
    this.pushHud(true);
  }
  // Marks over the camp NPCs: ! a quest to take, grey ? on it, gold ? the hammer is in the bag
  npcMarker(id) {
    const q = this.player && this.player.quest;
    if (id === "elra" || id === "mira") return this.storyMarker(id);
    if (id === "garrick_corpse") return this.player.story.badge ? null : { ch: "!", col: "#ffd23f" };
    if (id === "garrick") return null;
    if (id === "smith") {
      if (q === "none") return { ch: "!", col: "#ffd23f" };
      if (q === "active") return { ch: "?", col: "#9c9c9c" };
    }
    if (q === "have") return { ch: "?", col: "#ffd23f" };
    return null;
  }

  // Blacksmith: +1 … +10. A failed try only costs the dust; the level stays.
  upgradeItem(uid) {
    const p = this.player;
    if (this.floor.floorNum !== 0) return null;
    const item = p.inventory.find((i) => i.uid === uid) || Object.values(p.equipped).find((i) => i && i.uid === uid);
    if (!item) return null;
    const lv = item.upLv || 0;
    if (lv >= UP_MAX) return { ok: false, reason: "max" };
    const cost = upgradeCost(lv);
    if ((p.dust || 0) < cost) {
      this.ui.toast?.(`Không đủ Bột trang bị (cần ${cost}).`, "#ff8a8a");
      return { ok: false, reason: "dust" };
    }
    p.dust -= cost;
    item.upSpent = (item.upSpent || 0) + cost;
    const ok = Math.random() < upgradeRate(lv);
    if (ok) {
      item.upLv = lv + 1;
      if (item.slot === "relic" && !item.upStat) item.upStat = rollUpgradeStat();
      sfx.upgradeOk();
      this.fx.spawn(FX_LIB.collectBurst, { x: p.x, y: p.y - 10, palette: ["#3b2404", "#c88612", "#ffd23f", "#ffffff"] }, 1);
      this.ui.toast?.(`Nâng cấp thành công: ${itemLabel(item)}!`, "#ffd94a");
    } else {
      sfx.upgradeFail();
      this.ui.toast?.(`Nâng cấp thất bại, mất ${cost} Bột. ${itemLabel(item)} giữ nguyên.`, "#ff8a8a");
    }
    const stats = this.getDerivedStats();
    p.hp = Math.min(stats.maxHp, p.hp);
    p.mp = Math.min(stats.maxMp, p.mp);
    this.pushHud(true);
    this.saveGame();
    return { ok, cost, item };
  }

  // Potion buttons: Tắt → 20% → 30% → Tắt
  cycleAutoPotion(kind) {
    const p = this.player;
    if (!p) return;
    const key = kind === "hp" ? "autoHp" : "autoMp";
    p[key] = p[key] === 0 ? 20 : p[key] === 20 ? 30 : 0;
    this.pushHud(true);
    this.saveGame();
  }

  buyShop(what) {
    const p = this.player;
    if ((what === "hp_pot" && p.hpPotions >= POTION_MAX) || (what === "mp_pot" && p.mpPotions >= POTION_MAX)) {
      this.ui.toast?.(`Đã mang tối đa ${POTION_MAX} bình ${what === "hp_pot" ? "máu" : "mana"}.`);
      return;
    }
    if (what === "hp_pot" || what === "mp_pot") {
      if(p.gold<POTION_PRICE){this.ui.toast?.("Không đủ vàng (200 vàng/bình).");return;}
      p.gold-=POTION_PRICE;
      if(what==="hp_pot")p.hpPotions++;else p.mpPotions++;
      sfx.coin();
    } else if (what === "sell_common") {
      let earned = 0;
      p.inventory = p.inventory.filter((it) => {
        if (it.rarity === "common") { earned += it.price; return false; }
        return true;
      });
      if (earned > 0) { p.gold += earned; sfx.coin(); this.ui.toast?.(`Đã bán đồ Thường thu được +${earned} Vàng!`); }
    } else if (what === "greed") {
      if (p.quest !== "sold" || p.greed || p.gold < HAMMER.greedPrice) return;
      p.gold -= HAMMER.greedPrice;
      p.greed = true;
      grantTitle(p,"greed");
      sfx.levelUp();
      this.ui.toast?.("Đã mở Price of Greed: +5% HP/MP khi trang bị", "#ffd94a");
    } else if (what === "gacha_gear" && p.gold >= forgeCost(p)) {
      if (p.inventory.length >= 18) { this.ui.toast?.("Túi đồ đã đầy!"); return; }
      const row = forgeRow(p.level);
      p.gold -= forgeCost(p);
      let roll = Math.random() * 100, lv = 0;
      while (lv < 4 && roll >= row.lv[lv]) { roll -= row.lv[lv]; lv++; }
      // lv 0 … 3 → Lv 1 … Lv 4; past them → a Unique
      const item = lv >= 4 ? generateItem(1, "chest", true, { rarity: "unique" })
        : generateItem(1, "chest", false, { lv: lv + 1, rarity: rollRarity(Math.max(1, this.highestFloor), "chest") });
      p.inventory.push(item);
      const sp = SPARKLE[item.rarity] || 0; // blue +1, yellow +2, legendary +3 Bụi lấp lánh
      p.sparkle = (p.sparkle || 0) + sp;
      this.lastForged = { item, sp };
      sfx.loot(item.rarity === "legendary" || item.rarity === "unique");
      this.ui.toast?.(`Rèn được: ${itemLabel(item)} (${itemTag(item)})${sp ? ` · +${sp} Bụi lấp lánh` : ""}`, item.color);
    }
    this.pushHud(true);
    this.saveGame();
  }

  updateNearbyPrompt() {
    const p = this.player;
    let prompt = "";
    for (const d of this.drops) {
      if (d.type === "gear" && Math.hypot(d.x - p.x, d.y - p.y) < 30) {
        prompt = `[F] Nhặt ${itemLabel(d.item)} (${itemTag(d.item)})`;
        break;
      }
    }
    if (!prompt) {
      for (const ch of this.floor.chests) {
        if (!ch.opened && Math.hypot(ch.x - p.x, ch.y - p.y) < 30) {
          prompt = "[F] Mở Rương Báu";
          break;
        }
      }
    }
    if (!prompt) {
      const npc = this.nearestNpc();
      if (npc) prompt = { smith: "[F] Thợ Rèn — nâng cấp và rèn đồ", merchant: "[F] Thương Nhân — mua bình, bán đồ",
        elra: this.storyDue() && this.storyGiver() === "elra" ? "[F] Elra — trả nhiệm vụ" : "[F] Elra",
        mira: this.storyDue() && this.storyGiver() === "mira" ? "[F] Mira — trả nhiệm vụ" : "[F] Mira", garrick: "[F] Garrick",
        garrick_corpse: this.player.story.badge ? "[F] Garrick" : "[F] Lục xác Garrick" }[npc.id] || `[F] ${npc.name}`;
    }
    if (!prompt) {
      const waiting = this.nearestDormantBoss();
      if (waiting) prompt = `[F] Nói chuyện với ${waiting.name}`;
    }
    if (!prompt && this.floor.altar && Math.hypot(this.floor.altar.x - p.x, this.floor.altar.y - p.y) < 34) {
      prompt = "[F] Mở Bệ Rèn & Dược Sư";
    }
    const st = this.floor.stairs;
    if (!prompt && st && Math.hypot(st.x - p.x, st.y - p.y) < 40) {
      prompt = st.active ? "[F] Xuống Tầng Dưới" : "Hạ nhóm Tinh Anh canh cầu thang để mở lối xuống";
    }
    for (const pt of [this.floor.portal, this.floor.portal2]) {
      if (prompt || !pt || !pt.active || Math.hypot(pt.x - p.x, pt.y - p.y) >= 34) continue;
      if (pt.kind === "end") prompt = this.difficulty === "normal" && !this.player.story?.ending ? "[F] Cổng Vàng — về lửa trại gặp Elra" : "[F] Cổng Kết Thúc — hoàn thành game";
      else if (pt.kind === "hellroad") prompt = "[F] Đường tới Địa Ngục";
      else if (pt.kind === "lair") prompt = "[F] Vào Hang Ma Khẩu";
      else if (pt.kind === "camp") prompt = "[F] Về Doanh Trại Lửa Trại";
      else if (this.floor.floorNum === 0) prompt = this.cleared > 0 || this.hellUnlocked ? "[F] Vào Hầm Ngục (chọn hầm)" : "[F] Vào Hầm Ngục";
      else prompt = `[F] Bước vào Cổng → ${FLOOR_THEMES[pt.targetFloor]?.name || "hầm kế tiếp"}`;
    }
    if (!prompt && this.floor.backPortal && Math.hypot(this.floor.backPortal.x - p.x, this.floor.backPortal.y - p.y) < 34) {
      prompt = "[F] Quay về Doanh Trại Lửa Trại";
    }
    this.ui.setPrompt?.(prompt);
  }

  render() {
    const sx = this.shakeT > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeAmp) : 0;
    const sy = this.shakeT > 0 ? Math.round((Math.random() - 0.5) * 2 * this.shakeAmp) : 0;

    this.fx.beginFrame(this.camX + sx, this.camY + sy, this.floor.pixels, this.floor.w, this.floor.h);
    this.fx.drawGroundTelegraphs();
    this.fx.drawLayer("back");

    const frame = this.fx.frame;
    this.paladinDetail.reset();
    this.vaelgorDetail?.reset();
    for(const detail of Object.values(this.npcDetails)) detail.reset();
    const paint = painterFor(frame);
    paint.place(0, 0);
    this.vfx.draw(frame, "ground");

    // Draw Altar & Chests
    if (this.floor.altar) {
      drawCompiledSprite(frame, PROP_SPRITES.altar, this.floor.altar.x, this.floor.altar.y);
    }
    for (const ch of this.floor.chests) {
      drawCompiledSprite(frame, ch.opened ? PROP_SPRITES.chest_open : PROP_SPRITES.chest_closed, ch.x, ch.y);
    }

    drawSkeletonDeaths(this,frame);
    drawCultistDeaths(this,frame);
    drawGhoulDeaths(this,frame);
    drawFrostDeaths(this,frame);
    drawHellknightDeaths(this,frame);
    drawFiendDeaths(this,frame);
    // .16a: native compact ground icons, no changes to drop/pickup gameplay.
    drawGroundLoot(frame, paint, this.drops, this.gfxLow, DROP_ICONS, PROP_SPRITES,
      RARITIES, drawCompiledSprite, hex);

    // Sort actors by Y for crisp 2.5D overlap
    const actors = [
      ...this.enemies.map((e) => ({ kind: "enemy", y: e.y, ref: e })),
      ...(this.beastDeath?[{kind:"beastDeath",y:this.beastDeath.y,ref:this.beastDeath}]:[]),
      ...(this.mephDeath?[{kind:"mephDeath",y:this.mephDeath.y,ref:this.mephDeath}]:[]),
      { kind: "player", y: this.player.y, ref: this.player },
      ...(this.floor.npcs || []).flatMap((n) => n.prop ? [{ kind: "npc", y: n.y, ref: n }, { kind: "prop", y: n.propY, ref: n }] : [{ kind: "npc", y: n.y, ref: n }]),
    ].sort((a, b) => a.y - b.y);

    const nowTick = (performance.now() / 320) | 0;
    for (const item of actors) {
      if(item.kind==="beastDeath"){drawBeast(frame,item.ref,item.ref);continue;}
      if(item.kind==="mephDeath"){drawMephisto(frame,item.ref,item.ref);continue;}
      if (item.kind === "npc" || item.kind === "prop") {
        this.drawNpc(frame, paint, item);
        continue;
      }
      if (item.kind === "player") {
        const p = item.ref;
        const spr = HERO_SPRITES[p.classId];
        const moving = (this.keys.has("KeyW") || this.keys.has("KeyS") || this.keys.has("KeyA") || this.keys.has("KeyD") ||
          this.keys.has("ArrowUp") || this.keys.has("ArrowDown") || this.keys.has("ArrowLeft") || this.keys.has("ArrowRight") ||
          (this.pad.active && (this.pad.move.x || this.pad.move.y))) && p.dashT <= 0;
        const animIdx = moving ? ((p.walkPhase * 0.6) | 0) & 1 : (nowTick & 1);
        // Ground shadow
        paint.rect(p.x - 8, p.y - 1, 16, 2, hex("#08060c"), 0.72);
        // The detailed Paladin keeps the existing hitbox and animation selection.
        const rig = HERO_RIG[p.classId];
        const swingT = p.swingT > 0 ? 1 - p.swingT / 0.28 : 1;
        const weaponKey = p.equipped.weapon?.wtype || rig.weapon;
        if (!((p.classId === "paladin" || p.classId === "mage" || p.classId === "alchemist") && this.paladinDetail.draw(frame, p, animIdx, weaponKey, swingAngle(swingT)))) {
          drawCompiledSprite(frame, spr, p.x, p.y, {
            flip: p.flip,
            flash: p.flashT > 0,
            alpha: p.dashT > 0 ? 0.6 : 1,
            animIdx,
          });
          drawHeldWeapon(frame, spr[animIdx], rig.hand, p.x, p.y, weaponKey, swingAngle(swingT), {
            flip: p.flip,
            alpha: p.dashT > 0 ? 0.6 : 1,
            yOff: animIdx,
          });
        }
        if (p.shieldT > 0 && !this.gfxLow) {
          paint.glow(p.x, p.y - 14, 18, hex("#ffd94a"), 0.35);
        }
      } else {
        const e = item.ref;
        const spr = MONSTER_SPRITES[e.sprite];
        const skeletonNew=e.kind==='skeleton'&&(!this.devTest||this.devTest.hd);
        const cultistNew=e.kind==='cultist'&&(!this.devTest||this.devTest.hd);
        const ghoulNew=e.kind==='ghoul'&&(!this.devTest||this.devTest.hd);
        const frostNew=e.kind==='frost_imp'&&(!this.devTest||this.devTest.hd);
        const hellknightNew=e.kind==='hellknight'&&(!this.devTest||this.devTest.hd);
        const fiendNew=e.kind==='fiend'&&(!this.devTest||this.devTest.hd);
        const sprH = skeletonNew ? SKELETON_HEIGHT : cultistNew ? CULTIST_HEIGHT : ghoulNew ? GHOUL_HEIGHT : frostNew ? FROST_HEIGHT : hellknightNew ? HELLKNIGHT_HEIGHT : fiendNew ? FIEND_HEIGHT : (Array.isArray(spr) ? spr[0].h : spr.h);
        const eAnim = (((performance.now() / (e.boss ? 360 : 280)) + e.x) | 0) & 1;
        paint.rect(e.x - (e.boss ? 14 : 7), e.y - 1, e.boss ? 28 : 14, 2, hex("#08060c"), 0.78);
        let tint = 0;
        if (e.freezeT > 0) tint = hex("#6be0ff");
        else if (e.poisonT > 0) tint = hex("#68f058");
        else if (e.burnT > 0) tint = hex("#ff7722");

        // Elite / Boss ground aura ring
        if (e.elite || e.boss) {
          const auraCol = hex(e.boss ? "#ff384c" : "#ffd94a");
          const rad = e.boss ? 16 : 10;
          for (let a = 0; a < Math.PI * 2; a += 0.35) {
            paint.dot(e.x + Math.cos(a) * rad, e.y + Math.sin(a) * rad * 0.45, auraCol, 0.85);
          }
          if (!this.gfxLow) paint.glow(e.x, e.y - sprH * 0.45, e.boss ? 22 : 14, auraCol, 0.25);
        }

        // Flying monsters hover above their shadow
        const rig = MONSTER_RIG[e.sprite] || {};
        const fly = (frostNew||fiendNew) ? 6 : (rig.fly ? rig.fly + Math.round(Math.sin(performance.now() / 300 + e.x) * 1.5) : 0);

        // Low graphics (TV): a boss that is hit lights up softly instead of turning white
        const softHit=this.gfxLow&&e.boss&&e.flashT>0,hitT=e.flashT;
        if(softHit){e.flashT=0;if(!tint)tint=BOSS_SOFT_HIT;}
        const vaelStart=this.devTest&&e.boss?performance.now():0;
        const vaelHD=(!this.devTest||this.devTest.hd)&&((e.kind==='boss_vaelgor'&&drawVaelgorTV(frame,e,tint))||(e.kind==='boss_malakor'&&drawMalakorLive(frame,e,tint))||(e.kind==='boss_ignis'&&drawIgnisLive(frame,e,tint))||(e.kind==='boss_meshifto'&&drawMephistoLive(frame,e,tint))||(e.kind==='boss_beast'&&drawBeastLive(frame,e,tint)));
        if(vaelHD && this.devTest) this.devTest.hdMs+=performance.now()-vaelStart;
        const skeletonHD=skeletonNew&&drawSkeleton(frame,e,tint);
        const cultistHD=cultistNew&&drawCultist(frame,e,tint);
        const ghoulHD=ghoulNew&&drawGhoul(frame,e,tint);
        const frostHD=frostNew&&drawFrost(frame,e,tint);
        const hellknightHD=hellknightNew&&drawHellknight(frame,e,tint);
        const fiendHD=fiendNew&&drawFiend(frame,e,tint);
        if(!vaelHD&&!skeletonHD&&!cultistHD&&!ghoulHD&&!frostHD&&!hellknightHD&&!fiendHD)drawCompiledSprite(frame, spr, e.x, e.y - fly, {
          flip: e.flip,
          flash: e.flashT > 0,
          tint,
          animIdx: eAnim,
        });

        if (!vaelHD && !skeletonHD && !cultistHD && !ghoulHD && !frostHD && !hellknightHD && !fiendHD && rig.weapon) {
          const st = e.swingT > 0 ? 1 - e.swingT / (e.swingDur || 0.4) : 1;
          let ang = rig.ang || 0;
          if (rig.swing === "melee") ang += swingAngle(st);
          else if (rig.swing === "cast" && e.swingT > 0) ang += 0.5 * Math.sin(Math.PI * st);
          const floatY = rig.swing === "float" ? Math.round(Math.sin(performance.now() / 220 + e.x) * 1.2) : 0;
          drawHeldWeapon(frame, spr[0], rig.hand, e.x, e.y - fly, rig.weapon, ang, {
            flip: e.flip,
            flash: e.flashT > 0,
            tint,
            yOff: eAnim * (rig.fly ? -1 : 1) + floatY,
          });
        }
        if(softHit)e.flashT=hitT;

        if (!e.boss && e.hp < e.maxHp) {
          const bw = 16;
          const fill = Math.max(1, Math.round((e.hp / e.maxHp) * bw));
          paint.rect(e.x - bw / 2 - 1, e.y - sprH - 4 - fly, bw + 2, 4, hex("#0c0912"));
          paint.rect(e.x - bw / 2, e.y - sprH - 3 - fly, fill, 2, e.elite ? hex("#ffd94a") : hex("#e83038"));
        }
      }
    }

    // Draw pixel projectiles
    drawFrostFreeze(this,paint,hex);
    drawIgnisCombat(this,paint);
    for (const pr of this.projectiles) {
      if (pr.attachFx && !pr.ignisBolt) continue;
      if(pr.frostRay){drawFrostRay(paint,pr,hex);continue;}
      if(pr.fiendShot){drawFiendProjectile(paint,pr,hex);continue;}
      const col = hex(pr.color);
      const core = hex(pr.core);
      if(pr.mephArt&&(!this.devTest||this.devTest.hd)){const d=Math.hypot(pr.vx,pr.vy)||1,ux=pr.vx/d,uy=pr.vy/d;for(let j=0;j<4;j++){const x=pr.x-ux*j*3,y=pr.y-uy*j*3,z=j%2?2:-2;paint.line(x,y,x-ux*3-uy*z,y-uy*3+ux*z,col,1-j*.17);}}
      const sz=pr.from==='enemy'?Math.max(4,pr.r):4,cs=Math.max(2,Math.floor(sz/2));
      paint.rect(pr.x-sz/2,pr.y-sz/2,sz,sz,col);
      paint.rect(pr.x-cs/2,pr.y-cs/2,cs,cs,core);
      paint.glow(pr.x, pr.y, 9, col, 0.55);
    }

    this.vfx.draw(frame, "top");
    this.drawFog(paint);

    this.fx.drawLayer("front");
    this.fx.drawFloaters();
    this.fx.endFrame(this.ctx);
    this.paladinDetail.finish(frame, this.fx.bgSlice);
    if(this.devTest && this.vaelgorDetail){const t=performance.now();this.vaelgorDetail.finish(frame,this.fx.bgSlice);if(this.devTest.hd)this.devTest.hdMs+=performance.now()-t;}
    for(const detail of Object.values(this.npcDetails)) detail.finish(frame,this.fx.bgSlice);

    // Low graphics: the minimap is redrawn 5 times a second instead of every frame
    const t = performance.now();
    if (!this.gfxLow || t - this.minimapAt >= 200) {
      this.minimapAt = t;
      this.renderMinimap();
    }
  }

  // Camp NPCs; the blacksmith strikes his anvil every 1.8 s
  drawNpc(frame, paint, item) {
    const n = item.ref;
    if (item.kind === "prop") {
      paint.rect(n.propX - 8, n.propY - 1, 16, 2, hex("#08060c"), 0.6);
      drawCompiledSprite(frame, NPC_SPRITES[n.prop], n.propX, n.propY);
      return;
    }
    const spr = NPC_SPRITES[n.id];
    const animIdx = ((performance.now() / 420) | 0) & 1;
    paint.rect(n.x - 8, n.y - 1, 16, 2, hex("#08060c"), 0.72);
    const detailed = this.npcDetails[n.id]?.drawStatic(frame,n) || false;
    if (!detailed && spr) drawCompiledSprite(frame, spr, n.x, n.y, { animIdx });
    const mk = this.npcMarker(n.id);
    if (mk) this.drawMark(paint, n.x, n.y - (detailed ? this.npcDetails[n.id].lh : ((spr && spr[0] && spr[0].h) || 30)) - 12 + Math.round(Math.sin(performance.now() / 260)), mk);
    const rig = NPC_RIG[n.id];
    if (!rig) return;
    const cyc = (performance.now() / 1000) % 1.8;
    if (cyc < 0.2) n.hitDone = false;
    else if (!n.hitDone) {
      n.hitDone = true;
      const d = Math.hypot(n.x - this.player.x, n.y - this.player.y);
      if (d < 160 && this.state === "playing") sfx.anvil(0.45 * (1 - d / 160));
      this.fx.spawn(FX_LIB.hitSpark, { x: n.propX - 3, y: n.propY - 10, palette: ["#4a1a04", "#c85a10", "#ffb030", "#ffffff"] }, 0.3);
    }
    if (!detailed) drawHeldWeapon(frame, spr[animIdx], rig.hand, n.x, n.y, rig.weapon, swingAngle(cyc < 0.42 ? cyc / 0.42 : 1), { yOff: animIdx });
  }

  // A pixel "!" or "?" with a dark outline, centred on x, top at y
  drawMark(paint, x, y, mk) {
    const rows = mk.ch === "!" ? ["XX", "XX", "XX", "XX", "XX", "..", "XX"] : [".XXX.", "XX.XX", "...XX", "..XX.", "..XX.", ".....", "..XX."];
    const x0 = Math.round(x - rows[0].length / 2), dark = hex("#140c08"), col = hex(mk.col);
    for (let pass = 0; pass < 2; pass++) {
      rows.forEach((r, j) => {
        for (let i = 0; i < r.length; i++) {
          if (r[i] !== "X") continue;
          if (pass === 0) paint.rect(x0 + i - 1, y + j - 1, 3, 3, dark, 0.9);
          else paint.rect(x0 + i, y + j, 1, 1, col, 1);
        }
      });
    }
  }

  renderMinimap() {
    const mctx = this.minimapCtx;
    const f = this.floor;
    const mw = this.minimapCanvas.width;
    const mh = this.minimapCanvas.height;
    mctx.fillStyle = "#09070d";
    mctx.fillRect(0, 0, mw, mh);

    const sx = mw / f.cols;
    const sy = mh / f.rows;
    const roomAt = (wx, wy) => {
      const tx = wx / TILE, ty = wy / TILE;
      return f.rooms.find((r) => tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h);
    };
    if (!f.corridors) {
      mctx.fillStyle = "#363148";
      for (let y = 0; y < f.rows; y++) {
        for (let x = 0; x < f.cols; x++) {
          if (f.grid[y * f.cols + x] > 0) {
            mctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
          }
        }
      }
    } else {
      // Paths to unexplored rooms are dimmed; unexplored rooms show "?"
      for (const c of f.corridors) {
        mctx.fillStyle = f.rooms[c.a].seen && f.rooms[c.b].seen ? "#363148" : "#1d1826";
        for (const t of c.tiles) {
          mctx.fillRect((t % f.cols) * sx, ((t / f.cols) | 0) * sy, Math.ceil(sx), Math.ceil(sy));
        }
      }
      const mark = { treasure: "#ffd94a", elite: "#ff9a3c", boss: "#ff2e4c" };
      mctx.textAlign = "center";
      mctx.textBaseline = "middle";
      for (const r of f.rooms) {
        const x = r.x * sx, y = r.y * sy, w = r.w * sx, h = r.h * sy;
        if (r.seen) {
          mctx.fillStyle = "#363148";
          mctx.fillRect(x, y, w, h);
          if (mark[r.type]) {
            mctx.fillStyle = mark[r.type];
            mctx.fillRect(x + w / 2 - 2, y + h / 2 - 2, 4, 4);
          }
        } else {
          mctx.fillStyle = "#17131f";
          mctx.fillRect(x, y, w, h);
          mctx.strokeStyle = "#2e2838";
          mctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
          mctx.fillStyle = "#7a6e8a";
          mctx.font = "bold 10px sans-serif";
          mctx.fillText("?", x + w / 2, y + h / 2 + 1);
        }
      }
    }
    // Stairs down, once their room has been seen: dull while guarded, gold when open
    if (f.stairs && roomAt(f.stairs.x, f.stairs.y - 8)?.seen) {
      mctx.fillStyle = f.stairs.active ? "#ffd94a" : "#8a7a5a";
      mctx.fillRect((f.stairs.x / TILE) * sx - 3, (f.stairs.y / TILE) * sy - 4, 7, 5);
    }
    // Portals
    for (const pt of [f.portal, f.portal2]) {
      if (!pt || !pt.active) continue;
      mctx.fillStyle = pt.kind === "end" ? "#ffd94a" : pt.kind === "hellroad" ? "#ff4a2a" : "#a86bff";
      mctx.fillRect((pt.x / TILE) * sx - 2, (pt.y / TILE) * sy - 2, 5, 5);
    }
    // Enemies (only where the player has already been)
    for (const e of this.enemies) {
      if (f.corridors) {
        const r = roomAt(e.x, e.y);
        if (r && !r.seen) continue;
      }
      mctx.fillStyle = e.boss ? "#ff2e4c" : e.elite ? "#ffd94a" : "#e05a5a";
      const s = e.boss ? 4 : 2;
      mctx.fillRect((e.x / TILE) * sx - s / 2, (e.y / TILE) * sy - s / 2, s, s);
    }
    // Player
    mctx.fillStyle = "#68ff88";
    mctx.fillRect((this.player.x / TILE) * sx - 2, (this.player.y / TILE) * sy - 2, 4, 4);
  }

  // Unexplored rooms stay dark in the game view; paths leading to them are dimmed
  drawFog(paint) {
    const f = this.floor;
    if (!f.corridors || this.gfxLow) return;
    const black = hex("#020104");
    const x0 = this.camX - TILE, y0 = this.camY - TILE;
    const x1 = this.camX + VIEW_W + TILE, y1 = this.camY + VIEW_H + TILE;
    for (const r of f.rooms) {
      if (r.seen) continue;
      // only the part of the room that is on screen (the painter would visit every pixel of the whole room)
      const rx0 = Math.max(r.x * TILE - 2, x0), ry0 = Math.max((r.y - 1) * TILE, y0);
      const rx1 = Math.min((r.x + r.w) * TILE + 2, x1), ry1 = Math.min((r.y + r.h) * TILE + 2, y1);
      if (rx1 > rx0 && ry1 > ry0) paint.rect(rx0, ry0, rx1 - rx0, ry1 - ry0, black, 0.9);
    }
    for (const c of f.corridors) {
      if (f.rooms[c.a].seen && f.rooms[c.b].seen) continue;
      for (const t of c.tiles) {
        const tx = (t % f.cols) * TILE, ty = ((t / f.cols) | 0) * TILE;
        if (tx < x0 || tx > x1 || ty < y0 || ty > y1) continue;
        paint.rect(tx, ty, TILE, TILE, black, 0.5);
      }
    }
  }

  pushHud(force = false) {
    if (!this.player) return;
    const stats = this.getDerivedStats();
    const boss = this.enemies.find((e) => e.boss && e.alerted) || this.enemies.find((e) => e.boss);
    this.ui.onHudUpdate?.({
      player: this.player,
      stats,
      floor: this.floor,
      boss: boss && (boss.alerted || Math.hypot(boss.x - this.player.x, boss.y - this.player.y) < 230) ? boss : null,
      force,
    });
  }
}
