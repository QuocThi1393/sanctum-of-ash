// Diablo-style loot generator with rarities & Vietnamese dark-fantasy names

export const RARITIES = {
  common:    { id: "common",    name: "Thường",     color: "#e2e6ef", beam: null, priceMul: 1 },
  magic:     { id: "magic",     name: "Ma Thuật",   color: "#52a8ff", beam: ["#102048", "#1c48a8", "#3888ff", "#88ccff", "#e8f6ff"], priceMul: 2.4 },
  rare:      { id: "rare",      name: "Hiếm",       color: "#ffd94a", beam: ["#3b2404", "#7c4c08", "#c88612", "#ffd23f", "#fff6b0"], priceMul: 5.5 },
  legendary: { id: "legendary", name: "Huyền Thoại", color: "#ff7b24", beam: ["#3d1004", "#8a2408", "#d9480f", "#ff8426", "#ffe39e"], priceMul: 12 },
};

const SLOTS = ["weapon", "armor", "relic"];

const ITEM_BASES = {
  weapon: [
    { name: "Kiếm Sắt Cũ",        atk: 4, crit: 2,         icon: "001_sword",               wtype: "sword",   legend: "Thánh Kiếm Ánh Dương" },
    { name: "Quyền Trượng Cổ",    atk: 5, mp: 14, int: 1,  icon: "048_star_wand",           wtype: "scepter", legend: "Quyền Trượng Bình Minh" },
    { name: "Búa Chiến Thánh",    atk: 6, str: 1,          icon: "005_spiked_mace",         wtype: "hammer",  legend: "Búa Thần Phán Xử" },
    { name: "Bình Độc Giả Kim",   atk: 5, dex: 1, spd: 4,  icon: "033_green_poison_potion", wtype: "flask",   legend: "Bình Nổ Phượng Hoàng" },
    { name: "Đại Kiếm Hắc Thiết", atk: 8, str: 2,          icon: "001b_black_greatsword",   wtype: "great",   legend: "Đại Kiếm Diệt Long" },
    { name: "Trượng Hư Không",    atk: 7, int: 2, mp: 20,  icon: "009_blue_orb_staff",      wtype: "staff",   legend: "Trượng Ngục Tối Malakor" },
  ],
  armor: [
    { name: "Áo Choàng Vải Dày",  hp: 16, def: 2,          icon: "017_green_hood",          legend: "Áo Choàng Sao Băng" },
    { name: "Giáp Xích Hộ Vệ",    hp: 24, def: 4,          icon: "021_chainmail_armor",     legend: "Chiến Giáp Thánh Điện" },
    { name: "Áo Bào Pháp Sư",     hp: 14, mp: 22, def: 2,  icon: "024_blue_mage_robe",      legend: "Pháp Bào Tinh Tú" },
    { name: "Giáp Da Luyện Kim",  hp: 20, def: 3, spd: 5,  icon: "023_leather_armor",       legend: "Giáp Da Phượng Hoàng" },
    { name: "Giáp Bạch Kim",      hp: 34, def: 6,          icon: "022_plate_armor",         legend: "Giáp Thép Bất Tử" },
  ],
  relic: [
    { name: "Nhẫn Tro Tàn",       crit: 4, atk: 2,         icon: "051_ruby_ring",           legend: "Nhẫn Cổ Ngữ Rồng" },
    { name: "Bùa Hộ Mệnh Đá",     hp: 22, def: 2,          icon: "058_sun_amulet",          legend: "Bùa Hộ Mệnh Thạch Thần" },
    { name: "Ngọc Linh Hồn",      mp: 24, int: 2,          icon: "110_crystal_ball",        legend: "Trái Tim Chúa Quỷ" },
    { name: "Huy Hiệu Kỵ Sĩ",     str: 2, vit: 2,          icon: "012_lion_kite_shield",    legend: "Huy Hiệu Thánh Kỵ" },
    { name: "Ấn Giả Kim",         dex: 2, crit: 5,         icon: "040_powder_jar",          legend: "Linh Hồn Giả Kim Đế" },
  ],
};

// Picture files (assets/icons/<icon>.png, small ground versions in assets/icons/drop/) used by items.
export const ITEM_ICONS = Object.values(ITEM_BASES).flat().map((b) => b.icon);
const BASE_INFO_KEYS = new Set(["name", "icon", "wtype", "legend"]);

const PREFIXES = ["Bóng Đêm", "Lửa Thiêng", "Băng Giá", "Huyết Nguyệt", "Thiên Lôi", "Tro Tàn", "Vĩnh Cửu", "Cuồng Nộ"];
const SUFFIXES = ["của Pháp Sư", "của Thánh Kỵ Sĩ", "của Giả Kim Sư", "Hủy Diệt", "Bất Bại", "Cổ Đại"];

let nextItemId = 1;
// After loading a save, continue numbering items after the highest saved id
export function setNextItemId(n) {
  nextItemId = Math.max(nextItemId, n);
}

// Item type shown after the name, e.g. "Thánh Kiếm Ánh Dương [Vũ khí]"
export const SLOT_LABEL = { weapon: "Vũ khí", armor: "Giáp", relic: "Cổ vật" };
export function itemLabel(it) {
  return `${it.name}${it.upLv ? ` +${it.upLv}` : ""} [${SLOT_LABEL[it.slot] || it.slot}]`;
}

// ---------- Blacksmith upgrades (+1 … +10) and salvage dust ----------
export const DUST_BY_RARITY = { common: 2, magic: 5, rare: 8, legendary: 11 };
export const UP_MAX = 10;
const RAR_MUL = { common: 1.0, magic: 1.25, rare: 1.55, legendary: 2.1 };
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
function upgradeBase(it) {
  if (it.slot === "weapon") return it.stats.atk || 1;
  if (it.slot === "armor") return it.stats.hp || 10;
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

// opts.rarity: use this rarity instead of rolling one
export function generateItem(floor = 1, source = "mob", hell = false, opts = {}) {
  const slot = SLOTS[(Math.random() * SLOTS.length) | 0];
  const rarityKey = opts.rarity || rollRarity(floor, source, hell);
  const rarity = RARITIES[rarityKey];
  const pool = ITEM_BASES[slot];
  const base = pool[(Math.random() * pool.length) | 0];

  const scale = (1 + (floor - 1) * 0.45) * (hell ? 2 : 1);
  const rarMul = rarityKey === "legendary" ? 2.1 : rarityKey === "rare" ? 1.55 : rarityKey === "magic" ? 1.25 : 1.0;

  const stats = {};
  for (const [k, v] of Object.entries(base)) {
    if (BASE_INFO_KEYS.has(k)) continue;
    stats[k] = Math.max(1, Math.round(v * scale * rarMul));
  }

  // Bonus affixes based on rarity
  const bonusCount = rarityKey === "legendary" ? 3 : rarityKey === "rare" ? 2 : rarityKey === "magic" ? 1 : 0;
  const affixPool = [
    ["atk", 3], ["hp", 18], ["mp", 14], ["def", 2],
    ["crit", 4], ["str", 2], ["dex", 2], ["int", 2], ["vit", 2], ["spd", 4]
  ];
  for (let i = 0; i < bonusCount; i++) {
    const [stat, val] = affixPool[(Math.random() * affixPool.length) | 0];
    stats[stat] = (stats[stat] || 0) + Math.max(1, Math.round(val * scale * (0.8 + Math.random() * 0.5)));
  }

  let name = base.name;
  if (rarityKey === "legendary") {
    name = base.legend;
  } else if (rarityKey === "rare") {
    name = `${base.name} ${PREFIXES[(Math.random() * PREFIXES.length) | 0]} ${SUFFIXES[(Math.random() * SUFFIXES.length) | 0]}`;
  } else if (rarityKey === "magic") {
    name = `${base.name} ${PREFIXES[(Math.random() * PREFIXES.length) | 0]}`;
  }

  const power = (stats.atk || 0) * 3 + (stats.def || 0) * 3 + (stats.hp || 0) * 0.35 + (stats.mp || 0) * 0.3 +
    ((stats.str || 0) + (stats.dex || 0) + (stats.int || 0) + (stats.vit || 0)) * 4 + (stats.crit || 0) * 2;

  return {
    uid: nextItemId++,
    name,
    slot,
    icon: base.icon,
    wtype: base.wtype || null,
    rarity: rarityKey,
    color: rarity.color,
    rarityName: rarity.name,
    floor,
    tier: scale * rarMul,
    stats,
    price: Math.max(12, Math.round(power * rarity.priceMul * 0.8)),
  };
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
