// Diablo-style loot generator with rarities & Vietnamese dark-fantasy names

export const RARITIES = {
  common:    { id: "common",    name: "Thường",     color: "#e2e6ef", beam: null, priceMul: 1 },
  magic:     { id: "magic",     name: "Ma Thuật",   color: "#52a8ff", beam: ["#102048", "#1c48a8", "#3888ff", "#88ccff", "#e8f6ff"], priceMul: 2.4 },
  rare:      { id: "rare",      name: "Hiếm",       color: "#ffd94a", beam: ["#3b2404", "#7c4c08", "#c88612", "#ffd23f", "#fff6b0"], priceMul: 5.5 },
  legendary: { id: "legendary", name: "Huyền Thoại", color: "#ff7b24", beam: ["#3d1004", "#8a2408", "#d9480f", "#ff8426", "#ffe39e"], priceMul: 12 },
  unique:    { id: "unique",    name: "Unique",     color: "#ff3b3b", beam: ["#3d0408", "#8a0c14", "#d41c28", "#ff4a4a", "#ffd0d0"], priceMul: 20 },
};

const SLOTS = ["weapon", "armor", "relic"];

// The fixed part of each model. fx: a line that never scales with item level or rarity.
// uq: the one Unique made from this model (its own picture in the bag, the model's small picture on the ground).
const ITEM_BASES = {
  weapon: [
    { name: "Kiếm Sắt Cũ",        atk: 7, crit: 2.5,         icon: "001_sword",               wtype: "sword",   legend: "Thánh Kiếm Ánh Dương",
      uq: { id: "spear", name: "Spear of Athena", icon: "unique/u01", text: "Cứ mỗi 2 giây, đòn đánh hoặc kỹ năng kế tiếp chắc chắn chí mạng" } },
    { name: "Quyền Trượng Cổ",    atk: 5, int: 2.5,          icon: "048_star_wand",           wtype: "scepter", legend: "Quyền Trượng Bình Minh",
      uq: { id: "scroll", name: "The Scroll of Odin", icon: "unique/u02", text: "Mọi kỹ năng tốn ít hơn 25% Mana" } },
    { name: "Búa Chiến Thánh",    atk: 5, str: 2.5,          icon: "005_spiked_mace",         wtype: "hammer",  legend: "Búa Thần Phán Xử",
      uq: { id: "mjolnir", name: "Mjolnir", icon: "unique/u03", text: "Đòn đánh thường có 15% gọi sét giáng xuống, gây 120% Công" } },
    { name: "Bình Độc Giả Kim",   atk: 5, dex: 2.5,          icon: "033_green_poison_potion", wtype: "flask",   legend: "Bình Nổ Phượng Hoàng",
      uq: { id: "mephisto", name: "The Book of Mephisto", icon: "unique/u04", text: "Độc và thiêu đốt gây thêm 50% sát thương" } },
    { name: "Đại Kiếm Hắc Thiết", atk: 7, def: 3.5,          icon: "001b_black_greatsword",   wtype: "great",   legend: "Đại Kiếm Diệt Long",
      uq: { id: "excalibur", name: "The Excalibur", icon: "unique/u05", text: "Gây thêm 30% sát thương lên boss và quái tinh anh" } },
    { name: "Trượng Hư Không",    atk: 8, hp: 8, mp: 8,      icon: "009_blue_orb_staff",      wtype: "staff",   legend: "Trượng Ngục Tối Malakor",
      uq: { id: "thunderbolt", name: "Thunderbolt of Zeus", icon: "unique/u06", text: "Hồi chiêu mọi kỹ năng ngắn hơn 20%" } },
  ],
  armor: [
    { name: "Áo Choàng Vải Dày",  hp: 26, def: 2, vit: 2,    icon: "017_green_hood",          legend: "Áo Choàng Sao Băng",
      uq: { id: "gorgon", name: "Gorgon Shield", icon: "unique/u07", text: "20% né hẳn một đòn đánh" } },
    { name: "Giáp Xích Hộ Vệ",    hp: 30, str: 2, atk: 2,    icon: "021_chainmail_armor",     legend: "Chiến Giáp Thánh Điện",
      uq: { id: "viking", name: "The God of Viking", icon: "unique/u08", text: "Giảm 15% sát thương nhận vào" } },
    { name: "Áo Bào Pháp Sư",     hp: 18, mp: 25,            icon: "024_blue_mage_robe",      legend: "Pháp Bào Tinh Tú", fx: { manaShield: 15 },
      uq: { id: "crown", name: "Crown of Invisibility", icon: "unique/u09", text: "Hồi 2% Mana tối đa mỗi giây" } },
    { name: "Giáp Da Luyện Kim",  hp: 24, def: 3,            icon: "023_leather_armor",       legend: "Giáp Da Phượng Hoàng", fx: { spdPct: 15 },
      uq: { id: "nemean", name: "The Nemean Lion Pelt", icon: "unique/u10", text: "Sau khi lướt, +30% sát thương trong 3 giây" } },
    { name: "Giáp Bạch Kim",      hp: 36, def: 6,            icon: "022_plate_armor",         legend: "Giáp Thép Bất Tử", fx: { spdPct: -15 },
      uq: { id: "aegis", name: "Zeus' Aegis", icon: "unique/u11", text: "Đòn chí mạng không giết được: còn 1 Máu và không chết trong 3 giây. Có lại sau 5 phút, hoặc khi vào hầm mới" } },
  ],
  relic: [
    { name: "Nhẫn Tro Tàn",       crit: 4, atk: 3,           icon: "051_ruby_ring",           legend: "Nhẫn Cổ Ngữ Rồng",
      uq: { id: "phoenix", name: "Phoenix Soul", icon: "unique/u12", text: "Mỗi hầm 1 lần: khi gục thì sống lại với 30% Máu" } },
    { name: "Bùa Hộ Mệnh Đá",     hp: 21, def: 3,            icon: "058_sun_amulet",          legend: "Bùa Hộ Mệnh Thạch Thần",
      uq: { id: "eternal", name: "The Amulet or Eternal", icon: "unique/u13", text: "Đứng yên 1 giây: hồi 20% Máu và Mana mỗi giây. Trúng đòn thì ngừng hồi" } },
    { name: "Ngọc Linh Hồn",      mp: 20, int: 2,            icon: "110_crystal_ball",        legend: "Trái Tim Chúa Quỷ", fx: { manaShield: 15 },
      uq: { id: "horn", name: "The Horn Of Minotaur", icon: "unique/u14", text: "Mỗi quái bị hạ hồi 3% Máu và 3% Mana" } },
    { name: "Huy Hiệu Kỵ Sĩ",     str: 3, vit: 1.5,          icon: "012_lion_kite_shield",    legend: "Huy Hiệu Thánh Kỵ",
      uq: { id: "medusa", name: "The Eye of Medusa", icon: "unique/u15", text: "Bình máu và bình mana hồi gấp đôi" } },
    { name: "Ấn Giả Kim",         dex: 2, vit: 1.5, crit: 3, icon: "040_powder_jar",          legend: "Linh Hồn Giả Kim Đế",
      uq: { id: "apollo", name: "The Apollo's arrow", icon: "unique/u16", text: "Đòn chí mạng gây ×2,5 sát thương thay vì ×1,75" } },
  ],
};

// Picture files (assets/icons/<icon>.png, small ground versions in assets/icons/drop/) used by items.
export const ITEM_ICONS = Object.values(ITEM_BASES).flat().map((b) => b.icon);
const BASE_INFO_KEYS = new Set(["name", "icon", "wtype", "legend", "fx", "uq"]);
// The 16 Unique items, in the order of their pictures (u01 … u16)
export const UNIQUES = Object.entries(ITEM_BASES).flatMap(([slot, list]) => list.map((b) => ({ ...b.uq, slot, model: b.name })));
export const UNIQUE_LEVEL = 15; // hero level needed to wear one

const PREFIXES = ["Bóng Đêm", "Lửa Thiêng", "Băng Giá", "Huyết Nguyệt", "Thiên Lôi", "Tro Tàn", "Vĩnh Cửu", "Cuồng Nộ"];
const SUFFIXES = ["của Pháp Sư", "của Thánh Kỵ Sĩ", "của Giả Kim Sư", "Hủy Diệt", "Bất Bại", "Cổ Đại"];

let nextItemId = 1;
// After loading a save, continue numbering items after the highest saved id
export function setNextItemId(n) {
  nextItemId = Math.max(nextItemId, n);
}
// A fresh id, for an item coming in from somewhere else (the shared Unique collection)
export function takeItemId() {
  return nextItemId++;
}

// Item type shown after the name, e.g. "Thánh Kiếm Ánh Dương [Vũ khí]"
export const SLOT_LABEL = { weapon: "Vũ khí", armor: "Giáp", relic: "Cổ vật" };
export function itemLabel(it) {
  return `${it.name}${it.upLv ? ` +${it.upLv}` : ""} [${SLOT_LABEL[it.slot] || it.slot}]`;
}

// ---------- Blacksmith upgrades (+1 … +10) and salvage dust ----------
export const DUST_BY_RARITY = { common: 2, magic: 5, rare: 8, legendary: 11, unique: 20 };
export const UP_MAX = 10;
const RAR_MUL = { common: 1.0, magic: 1.45, rare: 1.75, legendary: 2.1, unique: 2.2 };
// Share of the item's own main stat added at +1 … +10 (+10 = +180%)
const UP_PCT = [0, 0.12, 0.24, 0.375, 0.525, 0.69, 0.87, 1.065, 1.275, 1.5, 1.8];
const UP_RELIC_STATS = ["str", "dex", "int", "vit"];
export const upgradeCost = (lv) => 8 + 4 * lv;           // dust to go from +lv to +lv+1 (8 … 44)
export const upgradeRate = (lv) => 1 - (0.5 * lv) / 9;   // success: 100% for +1 … 50% for +10
// Weapons gain Công, armour gains HP, relics gain the attribute rolled on their first upgrade
export function upgradeStat(it) {
  return it.slot === "weapon" ? "atk" : it.slot === "armor" ? "hp" : it.upStat || null;
}
export function rollUpgradeStat() {
  return UP_RELIC_STATS[(Math.random() * UP_RELIC_STATS.length) | 0];
}
// Upgrades add a share of the fixed part only (items made before the 3-part items count their whole stat)
function upgradeBase(it) {
  const fixed = it.base || it.stats;
  if (it.slot === "weapon") return fixed.atk || 1;
  if (it.slot === "armor") return fixed.hp || 10;
  const tier = it.tier || (1 + ((it.floor || 1) - 1) * 0.45) * (RAR_MUL[it.rarity] || 1);
  return 5 * tier;
}
export function upgradeBonus(it, lv = it.upLv || 0) {
  if (!lv) return 0;
  return Math.max(lv, Math.round(upgradeBase(it) * UP_PCT[Math.min(UP_MAX, lv)]));
}
// Salvage: dust by rarity, plus half of the dust already spent upgrading the item
export function salvageDust(it) {
  return (DUST_BY_RARITY[it.rarity] || 2) + Math.floor((it.upSpent || 0) / 2);
}
export function formatUpgrade(it) {
  const st = upgradeStat(it);
  if (!it.upLv || !st) return "";
  return `Nâng cấp +${it.upLv}: +${upgradeBonus(it)} ${STAT_LABELS[st] || st}`;
}

// hell = Địa Ngục difficulty: Rare and Legendary come twice as often
export function rollRarity(floor = 1, source = "mob", hell = false) {
  const r = Math.random() * (hell ? 0.5 : 1);
  if (source === "boss") {
    if (r < 0.45) return "legendary";
    if (r < 0.90) return "rare";
    return "magic";
  }
  if (source === "elite" || source === "chest") {
    if (r < 0.14 + floor * 0.04) return "legendary";
    if (r < 0.55) return "rare";
    return "magic";
  }
  if (r < 0.03 + floor * 0.015) return "legendary";
  if (r < 0.16 + floor * 0.04) return "rare";
  if (r < 0.48) return "magic";
  return "common";
}

// ---------- Item levels and the 3 parts of an item ----------
// Lv 1: Hầm 1 – 3 Thường · Lv 2: Hầm 4 and Hang Ma Khẩu Thường · Lv 3, Lv 4: the same in Địa Ngục.
// base: the fixed part is multiplied by one number rolled in this range (then by the rarity);
// line: each random line is its base value times a number rolled in this range.
export const ITEM_LEVELS = {
  1: { base: [1, 2], line: [1.5, 3] },
  2: { base: [1.6, 2.6], line: [2.5, 3.75] },
  3: { base: [2.3, 3.3], line: [3.25, 4.5] },
  4: { base: [3, 4.4], line: [4.25, 5.25] },
  U: { base: [4.6, 4.6], line: [5.5, 5.5] },
};
export const itemLevelFor = (floor, hell) => (floor >= 4 ? 2 : 1) + (hell ? 2 : 0);
// Random lines: stat, base value, the kinds of item that can roll it (w weapon, a armour, r relic)
const LINES = [["atk", 3, "wr"], ["hp", 18, "ar"], ["mp", 14, "war"], ["def", 2, "ar"], ["crit", 3, "wr"],
  ["str", 2, "war"], ["dex", 2, "war"], ["int", 2, "war"], ["vit", 2, "war"], ["spd", 4, "ar"]];
const LINE_COUNT = { common: 0, magic: 1, rare: 2, legendary: 3, unique: 3 };
// Unique share of the drops in Địa Ngục, taken from Huyền Thoại
const UNIQUE_CHANCE = { mob: 0.01, elite: 0.02, chest: 0.02, boss: 0.05 };
const pick = (a) => a[(Math.random() * a.length) | 0];
const inRange = ([lo, hi]) => lo + Math.random() * (hi - lo);

function itemPrice(stats, rarity) {
  const power = (stats.atk || 0) * 3 + (stats.def || 0) * 3 + (stats.hp || 0) * 0.35 + (stats.mp || 0) * 0.3 +
    ((stats.str || 0) + (stats.dex || 0) + (stats.int || 0) + (stats.vit || 0)) * 4 + (stats.crit || 0) * 2;
  return Math.max(12, Math.round(power * RARITIES[rarity].priceMul * 0.8));
}

// floor and hell give the item level (opts.lv overrides it). opts.rarity: use this rarity instead of rolling one
// ("unique" makes a Unique, opts.uniqueId picks which).
export function generateItem(floor = 1, source = "mob", hell = false, opts = {}) {
  const lv = opts.lv || itemLevelFor(floor, hell);
  const rarityKey = opts.rarity || (hell && Math.random() < (UNIQUE_CHANCE[source] || 0) ? "unique" : rollRarity(floor, source, hell));
  if (rarityKey === "unique") return makeUnique(opts.uniqueId);
  const slot = SLOTS[(Math.random() * SLOTS.length) | 0];
  const rarity = RARITIES[rarityKey];
  const base = pick(ITEM_BASES[slot]);
  const L = ITEM_LEVELS[lv];
  const tier = inRange(L.base) * RAR_MUL[rarityKey];

  let name = base.name;
  if (rarityKey === "legendary") {
    name = base.legend;
  } else if (rarityKey === "rare") {
    name = `${base.name} ${pick(PREFIXES)} ${pick(SUFFIXES)}`;
  } else if (rarityKey === "magic") {
    name = `${base.name} ${pick(PREFIXES)}`;
  }
  return buildItem({ name, slot, model: base, rarity: rarityKey, itemLv: lv, tier, lineRange: L.line, lines: LINE_COUNT[rarityKey] });
}

// Story Uniques: given by the story, never dropped, not in the 16-piece collection
export const STORY_UNIQUES = [
  { id: "merc_badge", name: "Huy Hiệu Lính Đánh Thuê .NV", icon: "story/unique_mercenary_badge", slot: "relic", model: "Huy Hiệu Kỵ Sĩ", text: "+10% vàng nhặt được, +5% sát thương" },
  { id: "elra_lantern", name: "Đèn Lồng Của Elra .NV", icon: "story/unique_elra_lantern", slot: "relic", model: "Bùa Hộ Mệnh Đá", text: "Bình máu và bình mana hồi thêm 10% Máu/Mana tối đa" },
];
// Quest Uniques (".NV"): no level needed, so their power is that of a Lv 3 item; they can go into the Collection
export function makeStoryUnique(id) {
  const u = STORY_UNIQUES.find((x) => x.id === id);
  const model = ITEM_BASES[u.slot].find((b) => b.name === u.model);
  const it = buildItem({ name: u.name, slot: u.slot, model, rarity: "unique", itemLv: 3,
    tier: ITEM_LEVELS[3].base[0] * RAR_MUL.unique, lineRange: ITEM_LEVELS[3].line, lines: LINE_COUNT.unique });
  it.icon = u.icon;
  it.dropIcon = model.icon;
  it.uniqueId = u.id;
  it.uqText = u.text;
  it.reqLv = 1;
  it.storyUnique = true;
  return it;
}
// Quest Uniques made before the change (Unique power, old name): rebuilt in place, keeping their upgrade level
export function refreshStoryUnique(it) {
  if (!it || !it.storyUnique || it.itemLv === 3) return false;
  const { uid, upLv } = it;
  Object.assign(it, makeStoryUnique(it.uniqueId), { uid, upLv });
  return true;
}

// One of the 16 Unique items: fixed part ×4,6 × 2,2, three random lines ×5,5, its own Unique line
export function makeUnique(id) {
  const u = UNIQUES.find((x) => x.id === id) || pick(UNIQUES);
  const model = ITEM_BASES[u.slot].find((b) => b.name === u.model);
  const it = buildItem({ name: u.name, slot: u.slot, model, rarity: "unique", itemLv: "U",
    tier: ITEM_LEVELS.U.base[0] * RAR_MUL.unique, lineRange: ITEM_LEVELS.U.line, lines: LINE_COUNT.unique });
  it.icon = u.icon;
  it.dropIcon = model.icon;
  it.uniqueId = u.id;
  it.uqText = u.text;
  it.reqLv = UNIQUE_LEVEL;
  return it;
}

function buildItem({ name, slot, model, rarity, itemLv, tier, lineRange, lines }) {
  const fixed = {};
  for (const [k, v] of Object.entries(model)) {
    if (BASE_INFO_KEYS.has(k)) continue;
    fixed[k] = Math.max(1, Math.round(v * tier));
  }
  const stats = { ...fixed };
  const rolled = [];
  const pool = LINES.filter((l) => l[2].includes(slot[0]));
  for (let i = 0; i < lines; i++) {
    const [stat, val] = pick(pool);
    const v = Math.max(1, Math.round(val * inRange(lineRange)));
    rolled.push([stat, v]);
    stats[stat] = (stats[stat] || 0) + v;
  }
  const r = RARITIES[rarity];
  return {
    uid: nextItemId++,
    name,
    slot,
    icon: model.icon,
    wtype: model.wtype || null,
    rarity,
    color: r.color,
    rarityName: r.name,
    itemLv,
    tier,
    base: fixed,
    lines: rolled,
    fx: model.fx ? { ...model.fx } : null,
    stats,
    price: itemPrice(stats, rarity),
  };
}

// "Lv 3 · Hiếm" under an item's name; Unique is both its level and its rarity. Items made before levels count as Lv 1.
export function itemTag(it) {
  if (it.storyUnique) return `Lv ${it.itemLv} · Unique nhiệm vụ`;
  return it.rarity === "unique" ? "Unique" : `Lv ${it.itemLv || 1} · ${it.rarityName}`;
}
// Fixed lines that never scale (fx) and the Unique line, as short texts
const FX_TEXT = {
  manaShield: (v) => `${v}% sát thương chuyển vào Mana`,
  spdPct: (v) => `${v > 0 ? "+" : "−"}${Math.abs(v)}% tốc độ chạy`,
};
export function itemExtras(it) {
  const out = [];
  for (const [k, v] of Object.entries(it.fx || {})) if (FX_TEXT[k]) out.push({ cls: "item-fx", text: FX_TEXT[k](v) });
  if (it.uqText) out.push({ cls: "item-uq", text: it.uqText });
  return out;
}

const STAT_LABELS = {
  atk: "Công", def: "Giáp", hp: "HP", mp: "MP",
  crit: "Chí mạng%", str: "STR", dex: "DEX", int: "INT", vit: "VIT", spd: "Tốc chạy"
};
export function formatItemStats(stats) {
  return Object.entries(stats)
    .map(([k, v]) => `+${v} ${STAT_LABELS[k] || k}`)
    .join(" · ");
}
