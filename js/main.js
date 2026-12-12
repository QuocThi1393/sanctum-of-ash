import { TITLES,activeTitle,ownsTitle,POTION_PRICE,POTION_RECOVERY } from "./progression.js";
import {readyBeast} from "./beastTV.js";
import {readyMephisto} from "./mephistoTV.js";
import {readyIgnis} from "./ignisTV.js";
import { readyMalakor } from "./malakorTV.js";
import { vaelgorTVReady } from "./vaelgorTV.js";
import { CLASSES } from "./classes.js";
import { Game, MAX_LEVEL, TEMPER_MAX, TEMPER_PER, forgeCost, HAMMER, SPARKLE } from "./game.js";
import { FLOOR_THEMES } from "./dungeon.js";
import { HERO_SPRITES, MONSTER_SPRITES, drawCompiledSprite, drawHeldWeapon, HERO_RIG } from "./sprites.js";
import { formatItemStats, itemLabel, itemTag, itemExtras, UNIQUES, STORY_UNIQUES, SLOT_LABEL, formatUpgrade, salvageDust, upgradeCost, upgradeRate, upgradeBonus, upgradeStat, UP_MAX } from "./loot.js";
import { sfx } from "./audio.js";
import { music } from "./music.js";
import { playCutscene, cutsceneActive, cutsceneInput } from "./cutscene.js";
import { INTRO, ENDING, END_A, END_B, CHOICE, CHAPTERS, GARRICK, MIRA_DRAWS, ELRA_IDLE, CORPSE_DONE, SMITH_IGNIS, EPILOGUE, JOURNAL } from "./story.js";
import { PadInput, PAD_LABELS } from "./gamepad.js";
import { createFrame, clearFrame, createFx, composite } from "../pixelfx/core/fx.js";
import { hex } from "../pixelfx/core/color.js";
import * as campfireFx from "../pixelfx/fx/fire/campfire.js";

const canvas = document.getElementById("game-canvas");
const minimap = document.getElementById("minimap");
const menuScreen = document.getElementById("menu-screen");
const hud = document.getElementById("hud");
const charModal = document.getElementById("char-modal");
const smithModal = document.getElementById("smith-modal");
const merchantModal = document.getElementById("merchant-modal");
const dialogModal = document.getElementById("dialog-modal");
const deathModal = document.getElementById("death-modal");
const skillModal = document.getElementById("skill-modal");
const diffModal = document.getElementById("diff-modal");
const victoryModal = document.getElementById("victory-modal");
const SLOT_KEYS = { basic: "Chuột trái", q: "Q", e: "E", r: "R", dash: "Shift" };
const PAD_SLOT = { basic: "RT", q: "X", e: "Y", r: "B", dash: "LT" };

// Static skill artwork: one atlas for all classes, old text stays as a loading/error fallback.
const SKILL_ART_CLASSES = ["mage", "paladin", "alchemist"];
const SKILL_ART_SLOTS = ["basic", "q", "e", "r", "dash"];
function skillArt(classId, key) {
  const x = SKILL_ART_SLOTS.indexOf(key), y = SKILL_ART_CLASSES.indexOf(classId);
  return x < 0 || y < 0 ? "" : `<span class="skill-art-icon" aria-hidden="true" style="--art-x:${x * 25}%;--art-y:${y * 50}%"></span>`;
}
const skillAtlas = new Image();
skillAtlas.onload = () => document.body.classList.add("skill-art-ready");
skillAtlas.src = "assets/menu/skills.png";


// ---------- TV and input mode (keyboard + mouse, or gamepad: on-screen key names follow the one in use) ----------
const IS_TV = /SanctumTV/.test(navigator.userAgent) || new URLSearchParams(location.search).has("tv");
// Phone or tablet (a touch screen is the main pointer): on-screen controls, compact HUD, Low graphics
const IS_TOUCH = !IS_TV && matchMedia("(pointer: coarse)").matches;
if (IS_TOUCH) document.body.classList.add("touch");
const uiPrefs = { big: "auto", labels: "auto", gfx: "auto", fps: "off" }; // big: auto | on | off · labels: auto | xbox | ps · gfx: auto | high | low · fps: off | on
try { Object.assign(uiPrefs, JSON.parse(localStorage.getItem("soa_ui")) || {}); } catch { /* storage unavailable */ }
let padMode = false;
let padFam = "xbox";
const padL = () => PAD_LABELS[uiPrefs.labels === "auto" ? padFam : uiPrefs.labels];
// Key name for the current input mode: keyboard name, or the gamepad button (A, LB, START …)
const keyName = (kb, pad) => (padMode ? padL()[pad] || pad : kb);

// Animated pixelfx campfire background on Title Menu!
const menuBg = document.getElementById("menu-bg-canvas");
menuBg.width = 240;
menuBg.height = 135;
const menuCtx = menuBg.getContext("2d");
const menuFrame = createFrame(240, 135, 0, 0);
const menuImg = new ImageData(240, 135);
const menuFire = createFx(campfireFx, { x: 120, y: 112 });
let menuAlive = true;
const menuArtwork = new Image();
menuArtwork.onload = () => menuScreen.classList.add("menu-art-ready");
menuArtwork.src = "assets/menu/sanctuary.jpg";
let lastMenuT = performance.now(), menuRaf = 0;
function tickMenu(now) {
  menuRaf = 0;
  if (!menuAlive || menuScreen.classList.contains("menu-art-ready")) return;
  const dt = Math.min(0.05, (now - lastMenuT) / 1000);
  lastMenuT = now;
  menuFire.update(dt);
  clearFrame(menuFrame);
  menuFire.draw(menuFrame);
  composite(menuFrame, menuImg.data, hex("#0a0810"), 1.15);
  menuCtx.putImageData(menuImg, 0, 0);
  menuRaf = requestAnimationFrame(tickMenu);
}
menuRaf = requestAnimationFrame(tickMenu);

function showToast(msg, color = "#f4d27a") {
  const stack = document.getElementById("toast-stack");
  const el = document.createElement("div");
  el.className = "toast";
  el.style.borderLeftColor = color;
  el.style.color = color;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

// The HUD is refreshed about 12 times a second: touch the page only where a value changed,
// because every change makes the browser lay out and repaint, which is slow on a TV
const hudEls = new Map(), hudVals = new Map();
const hudEl = (id) => hudEls.get(id) || hudEls.set(id, document.getElementById(id)).get(id);
function setText(id, s) {
  if (hudVals.get(id) === s) return;
  hudVals.set(id, s);
  hudEl(id).textContent = s;
}
function setStyle(id, prop, v) {
  const k = id + "." + prop;
  if (hudVals.get(k) === v) return;
  hudVals.set(k, v);
  hudEl(id).style[prop] = v;
}

const game = new Game(canvas, minimap, {
  toast: showToast,
  setPrompt(text) {
    const el = document.getElementById("prompt-banner");
    if (text) {
      el.textContent = padMode ? text.replace("[F]", `[${padL().A}]`) : IS_TOUCH ? text.replace("[F] ", "") : text; // phone: the button says it
      el.style.display = "block";
    } else {
      el.style.display = "none";
    }
  },
  storyPage(n, text) { npcSay("journal", "page", text, [["Đóng"]], `Nhật ký Garrick · trang ${n}/4`); },
  playEnding(after) { playEnding(after); },
  openNpc(id) {
    charModal.style.display = "none";
    skillModal.style.display = "none";
    smithModal.style.display = "none";
    merchantModal.style.display = "none";
    talkTo(id);
  },
  showDialog: showBossDialog,
  chooseDungeon() {
    renderDungeonChooser();
    diffModal.style.display = "block";
  },
  onVictory({ time, level, kills, difficulty }) {
    const t = Math.floor(time);
    const hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = t % 60;
    const timeTxt = (hh ? `${hh}:${String(mm).padStart(2, "0")}` : `${mm}`) + `:${String(ss).padStart(2, "0")}`;
    document.getElementById("victory-sub").textContent =
      `Chúa Quỷ Mephisto đã bị tiêu diệt${difficulty === "hell" ? " ở độ khó Ác Mộng" : ""}.`;
    document.getElementById("victory-stats").innerHTML =
      `<div>Thời gian<b>${timeTxt}</b></div><div>Cấp độ<b>${level}</b></div><div>Quái đã diệt<b>${kills}</b></div>`;
    skillModal.style.display = "none";
    charModal.style.display = "none";
    smithModal.style.display = "none";
    merchantModal.style.display = "none";
    diffModal.style.display = "none";
    victoryModal.style.display = "block";
  },
  onDeath() {
    document.getElementById("death-summary").textContent =
      `${game.player.cls.name} Cấp ${game.player.level} · Đã tiêu diệt ${game.player.kills} quái vật.`;
    deathModal.style.display = "block";
  },
  onHudUpdate({ player, stats, floor, boss, force }) {
    setText("hud-floor", floor.name);
    setText("hud-hero-sub", `${player.cls.name} Lv.${player.level} · ${player.gold} Vàng · Giết: ${player.kills}`);
    const title=activeTitle(player);
    setText("hud-title",title?title.name:"");
    setStyle("hud-title","display",title?"block":"none");

    const hpPct = Math.max(0, Math.min(100, (player.hp / stats.maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (player.mp / stats.maxMp) * 100));
    // Orb levels in whole art px (2 screen px each, 40 in the orb); --sy puts the surface line's row under the level
    for (const [id, pct] of [["hp-fill", hpPct], ["mp-fill", mpPct]]) {
      const h = (pct > 0 ? Math.max(1, Math.round((pct / 100) * 40)) : 0) * 2;
      const el = document.getElementById(id);
      if (el.dataset.h !== String(h)) {
        el.dataset.h = h;
        el.style.height = `${h}px`;
        el.style.setProperty("--sy", `${h - 80}px`);
      }
    }
    setText("hp-val", `${Math.ceil(player.hp)}/${stats.maxHp}`);
    setText("mp-val", `${Math.floor(player.mp)}/${stats.maxMp}`);
    if (IS_TOUCH) syncTouch(player);
    setText("btn-hp-pot", `[${keyName("1", "LB")}] Máu: ${player.hpPotions}`);
    const qt = questLines(player).join("<br>"), qEl = hudEl("quest-track");
    if (qEl.dataset.q !== qt) { qEl.dataset.q = qt; qEl.innerHTML = qt; }
    setStyle("quest-track", "display", qt ? "block" : "none");
    setText("btn-mp-pot", `[${keyName("2", "RB")}] Mana: ${player.mpPotions}`);

    const maxed = player.level >= MAX_LEVEL;
    const expPct = maxed ? 100 : Math.min(100, (player.exp / player.nextExp) * 100);
    setStyle("exp-fill", "width", `${expPct.toFixed(1)}%`);
    setText("exp-text", maxed ? `Lv.${player.level} · Cấp tối đa` : `Lv.${player.level} · EXP ${player.exp}/${player.nextExp}`);

    // Boss bar
    const bossBar = document.getElementById("boss-bar");
    if (boss) {
      bossBar.style.display = "block";
      document.getElementById("boss-name").textContent = boss.name;
      document.getElementById("boss-fill").style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    } else {
      bossBar.style.display = "none";
    }

    // Skill bar cooldowns
    const slotOrder = [
      ["basic", keyName("LMB", "RT")],
      ["q", keyName("Q", "X")],
      ["e", keyName("E", "Y")],
      ["r", keyName("R", "B")],
      ["dash", keyName("Shift", "LT")],
    ];
    const row = document.getElementById("skill-row");
    if (row.childElementCount === 0 || force) {
      row.innerHTML = "";
      for (const [key, hotkey] of slotOrder) {
        const sk = player.cls.skills[key];
        const lv = player.skillLv[key] || 0;
        const div = document.createElement("div");
        div.className = lv ? "skill-slot" : "skill-slot locked";
        div.title = `${sk.name}: ${sk.desc}`;
        div.dataset.slot = key;
        div.innerHTML = `
          <span class="skill-key">${hotkey}</span>
          ${skillArt(player.cls.id, key)}
          <span class="skill-label">${sk.name}</span>
          ${sk.mp > 0 ? `<span class="skill-cost">${sk.mp}</span>` : ""}
          ${lv ? "" : `<span class="skill-lock">Khóa</span>`}
          <span class="pips">${pipsHtml(lv)}</span>
          <div class="skill-cd" style="display:none;"></div>
        `;
        div.addEventListener("click", () => game.useSkill(key));
        row.appendChild(div);
      }
    }
    for (const el of row.children) {
      const cd = player.cooldowns[el.dataset.slot] || 0;
      const cdEl = el.querySelector(".skill-cd");
      if (cd > 0.05) {
        cdEl.style.display = "flex";
        cdEl.textContent = cd.toFixed(1);
      } else {
        cdEl.style.display = "none";
      }
    }

    const skBtn = document.getElementById("btn-skill");
    setText("btn-skill", `[${keyName("K", "BACK")}] Kỹ Năng` + (player.skillPoints > 0 ? ` (${player.skillPoints})` : ""));
    skBtn.classList.toggle("has-points", player.skillPoints > 0);

    if (charModal.style.display === "block" && force) renderCharModal();
    if (skillModal.style.display === "block" && force) renderSkillModal();
    if (smithModal.style.display === "block" && force) renderSmith();
    if (merchantModal.style.display === "block" && force) renderMerchant();
    setText("btn-hp-auto", `Tự uống: ${player.autoHp ? player.autoHp + "%" : "Tắt"}`);
    setText("btn-mp-auto", `Tự uống: ${player.autoMp ? player.autoMp + "%" : "Tắt"}`);
  },
});

function renderCharModal() {
  const p = game.player;
  const st = game.getDerivedStats();
  if (IS_TOUCH) return renderCharPhone(p, st);
  document.getElementById("char-modal-title").textContent = `${p.cls.name} — Cấp ${p.level}`;
  document.getElementById("stat-points").textContent = p.statPoints;
  document.getElementById("inv-gold").textContent = p.gold;
  document.getElementById("inv-dust").textContent = p.dust || 0;
  document.getElementById("inv-spark").textContent = p.sparkle || 0;
  document.getElementById("inv-count").textContent = p.inventory.length;

  const statList = document.getElementById("stat-list");
  statList.innerHTML = "";
  // The words in brackets are hidden on the TV, where the stats sit in two columns
  const allocs = [
    ["str", "STR", "(Sức mạnh)", st.str],
    ["dex", "DEX", "(Nhanh nhẹn / Crit)", st.dex],
    ["int", "INT", "(Phép thuật / Mana)", st.int],
    ["vit", "VIT", "(Sinh lực)", st.vit],
  ];
  for (const [k, label, hint, val] of allocs) {
    const row = document.createElement("div");
    row.className = `stat-row st-${k}`;
    row.innerHTML = `<span>${label} <span class="st-hint">${hint}</span></span><span><b>${val}</b> ${p.statPoints > 0 ? `<button class="btn-small" data-add="${k}">+</button>` : ""}</span>`;
    statList.appendChild(row);
  }
  statList.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => game.allocateStat(btn.dataset.add));
  });

  const derived = [
    ["hp", "Máu", "(HP)", `${Math.ceil(p.hp)}/${st.maxHp}`, "#ff8a8a"],
    ["mp", "Mana", "(MP)", `${Math.floor(p.mp)}/${st.maxMp}`, "#8ab8ff"],
    ["atk", "Công", "(ATK)", st.atk],
    ["def", "Giáp", "(DEF)", st.def],
    ["crit", "Chí mạng", "", `${st.crit}%`],
    ["spd", "Tốc chạy", "", st.spd],
  ];
  for (const [k, label, hint, val, col] of derived) {
    const row = document.createElement("div");
    row.className = `stat-row st-${k}`;
    row.innerHTML = `<span style="color:${col || "#9a9080"};">${label} <span class="st-hint">${hint}</span></span><b>${val}</b>`;
    statList.appendChild(row);
  }

  const eqList = document.getElementById("equipped-list");
  eqList.innerHTML = "";
  const slotNames = { weapon: "Vũ Khí", armor: "Giáp", relic: "Cổ Vật 1", relic2: "Cổ Vật 2" };
  for (const [slot, label] of Object.entries(slotNames)) {
    const it = p.equipped[slot];
    const div = document.createElement("div");
    div.className = "slot-box";
    if (it) {
      div.classList.add("has-icon");
      div.innerHTML = `${it.icon ? `<img class="item-icon" src="assets/icons/${it.icon}.png" alt="" style="border-color:${it.color};">` : ""}<div><div style="color:${it.color}; font-weight:bold;">${label}: ${itemLabel(it)}</div><div class="item-tag${it.rarity === "unique" ? " uq" : ""}">${itemTag(it)}</div><div class="item-stats">${formatItemStats(it.stats)}</div>${itemExtras(it).map((x) => `<div class="${x.cls}">${x.text}</div>`).join("")}${upLine(it)}</div>`;
    } else {
      div.innerHTML = `<span style="color:#706878;">${label}: (Trống)</span>`;
    }
    eqList.appendChild(div);
  }

  const invGrid = document.getElementById("inv-grid");
  invGrid.innerHTML = "";
  const held = p.story ? p.story.shards.filter(Boolean).length : 0;
  if (held) {
    const q = document.createElement("div");
    q.className = "item-card quest-card";
    q.innerHTML = `<img class="item-icon" src="assets/icons/story/item_seal_shard.png" alt="" style="border-color:#ffd23f;">
      <div class="item-info"><div class="item-name" style="color:#ffd23f;">Mảnh Ấn ×${held}</div>
      <div class="item-tag">Vật phẩm nhiệm vụ</div><div class="item-stats">Trao cho Elra bên lửa trại, từng mảnh một.</div></div>`;
    invGrid.appendChild(q);
  }
  if (p.quest === "have") {
    const q = document.createElement("div");
    q.className = "item-card quest-card";
    q.innerHTML = `<img class="item-icon" src="assets/icons/quest/hammer.png" alt="" style="border-color:#ffd23f;">
      <div class="item-info"><div class="item-name" style="color:#ffd23f;">Búa vàng của thợ rèn</div>
      <div class="item-tag">Vật phẩm nhiệm vụ</div><div class="item-stats">Đem về trả Thợ Rèn, hoặc bán cho Thương Nhân.</div></div>`;
    invGrid.appendChild(q);
  }
  if (p.inventory.length === 0) {
    invGrid.insertAdjacentHTML("beforeend", `<div style="color:#706878; font-size:12px;">Túi đồ trống. Đánh quái hoặc mở rương để kiếm trang bị!</div>`);
  } else {
    for (const it of p.inventory) {
      const card = document.createElement("div");
      card.className = "item-card";
      card.innerHTML = `
        ${it.icon ? `<img class="item-icon" src="assets/icons/${it.icon}.png" alt="" style="border-color:${it.color};">` : ""}
        <div class="item-info">${itemInfo(it)}</div>
        <div class="item-btns">
          ${it.slot === "relic" && p.equipped.relic && p.equipped.relic2
            ? `<button class="btn-small" data-eq="${it.uid}" data-target="relic">Thay ô 1</button>
          <button class="btn-small" data-eq="${it.uid}" data-target="relic2">Thay ô 2</button>`
            : `<button class="btn-small" data-eq="${it.uid}">Mặc</button>`}
          ${it.rarity === "unique" && !game.meta.collection[it.uniqueId]
            ? `<button class="btn-small" data-collect="${it.uid}">Vào bộ sưu tập</button>`
            : `<button class="btn-small" data-salvage="${it.uid}">Phân giải +${salvageDust(it)} bột</button>`}
        </div>
      `;
      invGrid.appendChild(card);
    }
    invGrid.querySelectorAll("[data-eq]").forEach((b) =>
      b.addEventListener("click", () => game.equipItem(Number(b.dataset.eq), b.dataset.target))
    );
    invGrid.querySelectorAll("[data-collect]").forEach((b) =>
      b.addEventListener("click", () => game.collectionPut(Number(b.dataset.collect)))
    );
    invGrid.querySelectorAll("[data-salvage]").forEach((b) =>
      b.addEventListener("click", async () => {
        const it = p.inventory.find((i) => i.uid === Number(b.dataset.salvage));
        // Ask first for legendary, Unique or upgraded items
        if (it && (it.rarity === "legendary" || it.rarity === "unique" || it.upLv) && !(await askConfirm(`Phân giải ${itemLabel(it)}?`))) return;
        game.salvageItem(Number(b.dataset.salvage));
      })
    );
  }
}

// ---------- Quests: the lines under the floor name, a green tick when a phase can be handed in ----------
const QUEST_BOSS = ["Vaelgor", "Malakor", "Ignis", "Mephisto"];
const Q_TICK = ' <b class="q-tick">✓</b>';
function questLines(p) {
  const out = [], st = p.story;
  if (st && st.phase >= 1 && st.phase <= 4) out.push(`Mảnh Ấn ${st.phase}/4: hạ ${QUEST_BOSS[st.phase - 1]}${st.shards[st.phase - 1] ? Q_TICK : ""}`);
  else if (st && st.phase === 5) out.push(`Hạ Ma Khẩu (Hang Ma Khẩu)${st.beastDone ? Q_TICK : ""}`);
  if (p.quest === "active" || p.quest === "have") out.push(`Búa vàng: hạ Ignis (hầm 3)${p.quest === "have" ? Q_TICK : ""}`);
  return out;
}
// Phone bag: quest items (no bag slot)
function questItemsHtml(p) {
  const held = p.story ? p.story.shards.filter(Boolean).length : 0;
  const chip = (icon, txt) => `<span class="cp-qchip"><img src="assets/icons/${icon}.png" alt="">${txt}</span>`;
  const chips = (held ? chip("story/item_seal_shard", `Mảnh Ấn ×${held}`) : "") + (p.quest === "have" ? chip("quest/hammer", "Búa vàng") : "");
  return chips ? `<div class="cp-qi">Vật phẩm nhiệm vụ: ${chips}</div>` : "";
}

// ---------- Phone bag: stats + worn | 6×3 bag grid | the item touched, compared with what is worn ----------
let cpSel = null; // item uid in the bag, or "w:weapon" … for a worn piece
const CMP_LABEL = { atk: "Công", def: "Giáp", hp: "HP", mp: "MP", crit: "Chí mạng%", str: "STR", dex: "DEX", int: "INT", vit: "VIT", spd: "Tốc chạy" };
const cpTile = (it, sel, attr) => it
  ? `<button class="cp-t${sel ? " sel" : ""}" ${attr} style="border-color:${it.color};">${it.icon ? `<img src="assets/icons/${it.icon}.png" alt="">` : ""}${it.upLv ? `<i>+${it.upLv}</i>` : ""}</button>`
  : `<div class="cp-t empty"></div>`;
function renderCharPhone(p, st) {
  document.getElementById("char-modal-title").textContent = `${p.cls.name} — Cấp ${p.level}`;
  document.getElementById("cp-money").innerHTML = `Vàng <b>${p.gold}</b>G · <span style="color:#c8b6ff;">Bột <b>${p.dust || 0}</b></span> · <span class="spark-txt">Bụi lấp lánh <b>${p.sparkle || 0}</b></span>`;
  const slots = [["weapon", "Vũ khí"], ["armor", "Giáp"], ["relic", "Cổ vật 1"], ["relic2", "Cổ vật 2"]];
  const worn = cpSel && String(cpSel).startsWith("w:") ? p.equipped[cpSel.slice(2)] : null;
  let sel = worn || p.inventory.find((i) => i.uid === cpSel);
  if (!sel && p.inventory.length) { sel = p.inventory[0]; cpSel = sel.uid; }
  const alloc = [["str", "STR", st.str], ["dex", "DEX", st.dex], ["int", "INT", st.int], ["vit", "VIT", st.vit]]
    .map(([k, n, v]) => `<div><span>${n}</span><b>${v}</b>${p.statPoints > 0 ? `<button class="cp-plus" data-add="${k}">+</button>` : ""}</div>`).join("");
  const der = [["Máu", `${Math.ceil(p.hp)}/${st.maxHp}`], ["Mana", `${Math.floor(p.mp)}/${st.maxMp}`], ["Công", st.atk], ["Giáp", st.def], ["Chí mạng", `${st.crit}%`], ["Tốc chạy", st.spd]]
    .map(([n, v]) => `<div><span>${n}</span><b>${v}</b></div>`).join("");
  const wornT = slots.map(([k, n]) => `<div>${cpTile(p.equipped[k], cpSel === "w:" + k, `data-sel="w:${k}"`)}<small>${n}</small></div>`).join("");
  let grid = "";
  for (let i = 0; i < 18; i++) { const it = p.inventory[i]; grid += cpTile(it, it && it.uid === cpSel, it ? `data-sel="${it.uid}"` : ""); }
  let det = `<div class="cp-none">Túi đồ trống. Đánh quái hoặc mở rương để kiếm trang bị!</div>`;
  if (sel) {
    const inBag = !worn;
    const vs = sel.slot === "relic" ? p.equipped.relic || p.equipped.relic2 : p.equipped[sel.slot];
    let cmp = "";
    if (inBag) {
      const keys = [...new Set([...Object.keys(sel.stats), ...Object.keys(vs ? vs.stats : {})])];
      const diffs = keys.map((k) => [k, (sel.stats[k] || 0) - ((vs && vs.stats[k]) || 0)]).filter(([, d]) => d);
      cmp = `<div class="cp-cmp">${vs ? "So với đồ đang mặc: " : "Ô này đang trống: "}${diffs.map(([k, d]) => `<b class="${d > 0 ? "up" : "dn"}">${d > 0 ? "+" : ""}${d} ${CMP_LABEL[k] || k}</b>`).join(" · ") || "ngang nhau"}</div>`;
    }
    const btns = !inBag ? `<div class="cp-worn">Đang mặc</div>`
      : `${sel.slot === "relic"
          ? `<button class="btn-gold" data-eq="${sel.uid}" data-target="relic">Thay ô 1</button><button class="btn-gold" data-eq="${sel.uid}" data-target="relic2">Thay ô 2</button>`
          : `<button class="btn-gold" data-eq="${sel.uid}">Mặc</button>`}
         ${sel.rarity === "unique" && !game.meta.collection[sel.uniqueId]
          ? `<button class="btn-small" data-collect="${sel.uid}">Vào bộ sưu tập</button>`
          : `<button class="btn-small" data-salvage="${sel.uid}">Phân giải +${salvageDust(sel)} bột</button>`}`;
    det = `<div class="cp-dh">${cpTile(sel, false, "")}<div class="cp-di">${itemInfo(sel)}</div></div>${cmp}<div class="cp-btns">${btns}</div>`;
  }
  const root = document.getElementById("char-phone");
  root.innerHTML = `
    <div class="cp-a"><div class="cp-pts">Điểm tiềm năng: <b>${p.statPoints}</b></div><div class="cp-alloc">${alloc}</div><div class="cp-der">${der}</div>
      <div class="cp-lab">Đang trang bị</div><div class="cp-worn-row">${wornT}</div></div>
    <div class="cp-b"><div class="cp-top">Túi đồ ${p.inventory.length}/18<span style="flex:1"></span><button class="btn-small" data-white>Phân giải đồ trắng</button></div>
      ${questItemsHtml(p)}<div class="cp-grid">${grid}</div></div>
    <div class="cp-det">${det}</div>`;
  root.querySelectorAll("[data-sel]").forEach((b) => b.addEventListener("click", () => {
    cpSel = b.dataset.sel.startsWith("w:") ? b.dataset.sel : Number(b.dataset.sel);
    renderCharPhone(game.player, game.getDerivedStats());
  }));
  root.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => game.allocateStat(b.dataset.add)));
  root.querySelector("[data-white]").addEventListener("click", () => document.getElementById("inv-salvage-white").click());
  root.querySelectorAll("[data-eq]").forEach((b) => b.addEventListener("click", () => game.equipItem(Number(b.dataset.eq), b.dataset.target)));
  root.querySelectorAll("[data-collect]").forEach((b) => b.addEventListener("click", () => game.collectionPut(Number(b.dataset.collect))));
  root.querySelectorAll("[data-salvage]").forEach((b) => b.addEventListener("click", async () => {
    const it = p.inventory.find((i) => i.uid === Number(b.dataset.salvage));
    if (it && (it.rarity === "legendary" || it.rarity === "unique" || it.upLv) && !(await askConfirm(`Phân giải ${itemLabel(it)}?`))) return;
    game.salvageItem(Number(b.dataset.salvage));
  }));
}

function upLine(it) {
  const t = formatUpgrade(it);
  return t ? `<div class="item-up">${t}</div>` : "";
}
// Name, then "Lv 3 · Hiếm" (or Unique), stats, fixed and Unique lines, upgrade; red "Cần cấp 15" while the hero is too low
function itemInfo(it, extra = "") {
  const need = it.reqLv && game.player && game.player.level < it.reqLv ? ` <span class="item-req">Cần cấp ${it.reqLv}</span>` : "";
  return `<div class="item-name" style="color:${it.color};">${itemLabel(it)}${extra}</div>
    <div class="item-tag${it.rarity === "unique" ? " uq" : ""}">${itemTag(it)}${need}</div>
    <div class="item-stats">${formatItemStats(it.stats)}</div>${itemExtras(it).map((x) => `<div class="${x.cls}">${x.text}</div>`).join("")}${upLine(it)}`;
}

function iconHtml(it, cls = "item-icon") {
  return it.icon ? `<img class="${cls}" src="assets/icons/${it.icon}.png" alt="" style="border-color:${it.color};">` : "";
}

// ---------- Blacksmith: pick an item (worn or in the bag), then upgrade it ----------
const UP_LABEL = { atk: "Công", hp: "HP", str: "STR", dex: "DEX", int: "INT", vit: "VIT" };
let smithSel = null, smithTab = "up";
for (const b of document.querySelectorAll("#smith-tabs button")) {
  b.addEventListener("click", () => {
    smithTab = b.dataset.tab;
    renderSmith();
  });
}
// Forge tab: the piece just forged in the middle, then the forge button and the Bụi lấp lánh trade
function renderForge(p) {
  const lf = game.lastForged, it = lf?.item;
  document.getElementById("forge-stage").innerHTML = it
    ? `<div class="forge-new">Vừa rèn được</div>${iconHtml(it, "forge-icon")}<div class="forge-info">${itemInfo(it)}</div>
       <div class="forge-sp">${lf.sp ? `+${lf.sp} Bụi lấp lánh` : it.rarity === "unique" ? "Đổi từ Bụi lấp lánh" : "Đồ trắng: không có Bụi lấp lánh"}</div>`
    : `<div class="forge-empty">Chưa rèn món nào.<br>Bấm "Rèn" để rèn một món ngẫu nhiên.</div>`;
  const sp = p.sparkle || 0;
  document.getElementById("forge-bar-fill").style.width = `${Math.min(100, (sp / SPARKLE.trade) * 100)}%`;
  document.getElementById("forge-bar-text").textContent = `${Math.min(sp, SPARKLE.trade)} / ${SPARKLE.trade} Bụi lấp lánh`;
}

function renderSmith() {
  const p = game.player;
  if (!p) return;
  for (const b of document.querySelectorAll("#smith-tabs button")) b.classList.toggle("on", b.dataset.tab === smithTab);
  document.getElementById("smith-tab-up").style.display = smithTab === "up" ? "" : "none";
  document.getElementById("smith-tab-forge").style.display = smithTab === "forge" ? "" : "none";
  document.getElementById("smith-spark").textContent = p.sparkle || 0;
  renderForge(p);
  document.getElementById("smith-dust").textContent = p.dust || 0;
  document.getElementById("smith-gold").textContent = p.gold;
  setText("smith-forge", `Rèn Trang Bị Ngẫu Nhiên — ${forgeCost(p)} Vàng`);
  const items = [
    ...Object.values(p.equipped).filter(Boolean).map((it) => ({ it, worn: true })),
    ...p.inventory.map((it) => ({ it, worn: false })),
  ];
  if (!items.some((x) => x.it.uid === smithSel)) smithSel = items.length ? items[0].it.uid : null;
  const list = document.getElementById("smith-list");
  list.innerHTML = items.length ? "" : `<div class="smith-empty">Chưa có trang bị nào để nâng cấp.</div>`;
  for (const { it, worn } of items) {
    const row = document.createElement("div");
    row.className = "smith-row" + (it.uid === smithSel ? " sel" : "");
    row.dataset.uid = it.uid;
    row.innerHTML = `${iconHtml(it, "smith-icon")}<div class="smith-row-name" style="color:${it.color};">${itemLabel(it)}${worn ? ` <small>· đang mặc</small>` : ""}</div>`;
    row.addEventListener("click", () => {
      smithSel = it.uid;
      renderSmith();
    });
    list.appendChild(row);
  }

  const det = document.getElementById("smith-detail");
  const sel = items.find((x) => x.it.uid === smithSel);
  if (!sel) {
    det.innerHTML = "";
    return;
  }
  const it = sel.it;
  const lv = it.upLv || 0;
  const st = upgradeStat(it);
  let body;
  if (lv >= UP_MAX) {
    body = `<div class="smith-max">Đã đạt +${UP_MAX}, cấp tối đa.</div>`;
  } else {
    const cost = upgradeCost(lv);
    const gain = upgradeBonus(it, lv + 1);
    const gainTxt = st ? `${UP_LABEL[st] || st} +${gain}` : `+${gain} STR/DEX/INT/VIT (ngẫu nhiên)`;
    const enough = (p.dust || 0) >= cost;
    body = `
      <div class="smith-metrics">
        <div><span>Lên +${lv + 1}</span><b>${gainTxt}</b></div>
        <div><span>Thành công</span><b>${Math.round(upgradeRate(lv) * 100)}%</b></div>
        <div><span>Tốn</span><b style="color:${enough ? "inherit" : "#ff8a8a"};">${cost} bột</b></div>
        <div><span>Thất bại</span><b class="small">mất bột, giữ +${lv}</b></div>
      </div>
      <button class="btn-gold" id="smith-up" ${enough ? "" : "disabled"}>Nâng cấp lên +${lv + 1}</button>`;
  }
  const cells = (f) => Array.from({ length: UP_MAX }, (_, i) => `<td class="${i === lv ? "cur" : ""}">${f(i)}</td>`).join("");
  det.innerHTML = `
    <div class="smith-head">${iconHtml(it)}<div>
      ${itemInfo(it)}
    </div></div>
    ${body}
    <table class="smith-table">
      <tr><td>Cấp</td>${cells((i) => `+${i + 1}`)}</tr>
      <tr><td>Bột</td>${cells((i) => upgradeCost(i))}</tr>
      <tr><td>Tỉ lệ</td>${cells((i) => Math.round(upgradeRate(i) * 100) + "%")}</tr>
    </table>`;
  document.getElementById("smith-up")?.addEventListener("click", () => {
    game.upgradeItem(it.uid);
    renderSmith();
  });
}

// ---------- Camp NPCs talk first: a portrait and one line, then the forge or the shop ----------
const npcModal = document.getElementById("npc-modal");
const NPC_NAME = { smith: "Thợ Rèn", merchant: "Thương Nhân", elra: "Elra, Người Giữ Lửa", mira: "Mira", garrick: "Garrick",
  garrick_corpse: "Garrick", journal: "Nhật ký Garrick" };
const NPC_LINES = {
  smithHello: ["Lò đang đỏ lửa. Cần rèn gì thì đưa đây.", "Đồ tốt phải được chăm. Mang bột tới, ta làm cho sắc hơn.", "Hầm ngục dạo này dữ lắm, giữ cái mạng mà về nhé."],
  smithOffer: "Này, lữ khách! Hôm trước chạy trốn lũ quái, ta làm rơi cây búa vàng ở đâu đó trong hầm. Không có nó ta rèn chẳng ra hồn. Ngươi tìm giúp ta được không?",
  smithWaiting: "Vẫn chưa thấy cây búa của ta à? Cứ hạ quái, thế nào nó cũng rơi ra.",
  smithReturn: "Cây búa vàng của ta! Ngươi tìm được thật à? Đúng là người thật thà. Từ giờ rèn đồ ta lấy rẻ cho ngươi.",
  smithAngry: ["Lại là ngươi, kẻ đem búa của ta đi bán. Rèn thì trả đủ tiền.", "Hừ! Cây búa đó theo ta hai mươi năm, vậy mà ngươi đem bán.", "Đừng nhìn ta. Muốn rèn thì nhanh lên."],
  merchantHello: ["Hàng tốt, giá phải chăng! Ngươi cần gì?", "Bình máu, bình mana có đủ. Đồ cũ ta mua hết.", "Xuống hầm nhớ mang đủ bình, đừng để chết uổng."],
  merchantOffer: "Ồ, cây búa vàng ròng kia đẹp quá! Bán cho ta đi, ta trả 50.000 vàng.",
  merchantSold: "Hà hà, buôn bán thế mới gọi là buôn bán! Vàng của ngươi đây. À, ta vừa có món hàng hiếm: Price of Greed, 100.000 vàng, ngươi xem thử.",
  merchantRefused: "Hả?! 50.000 vàng mà ngươi cũng không bán? Thôi được, đổi ý thì quay lại tìm ta.",
};
const anyOf = (a) => a[(Math.random() * a.length) | 0];
const vnNum = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
// buttons: [label, action] pairs; the last one is the main (gold) button
function npcSay(id, face, text, buttons, reward = "") {
  document.getElementById("npc-portrait").src = `assets/npc/${id}_${face}.png`;
  document.getElementById("npc-name").textContent = NPC_NAME[id];
  document.getElementById("npc-text").textContent = text.startsWith("(") ? text : `"${text}"`;
  const rw = document.getElementById("npc-reward");
  rw.textContent = reward;
  rw.style.display = reward ? "" : "none";
  const box = document.getElementById("npc-btns");
  box.innerHTML = "";
  buttons.forEach(([label, act], i) => {
    const b = document.createElement("button");
    b.className = i === buttons.length - 1 ? "btn-gold" : "btn-small";
    b.textContent = label;
    b.addEventListener("click", () => {
      npcModal.style.display = "none";
      act?.();
    });
    box.appendChild(b);
  });
  npcModal.style.display = "block";
}
function openShop(id) {
  if (id === "smith") {
    smithTab = "up";
    smithModal.style.display = "block";
    renderSmith();
  } else {
    merchantModal.style.display = "block";
    renderMerchant();
  }
}
// ---------- Story: Lời Kể Bên Tàn Lửa (text in js/story.js) ----------
// A cutscene freezes the game, plays the story music, then puts back what was playing
function playStory(slides, onEnd) {
  const prev = game.state;
  game.state = "cutscene";
  game.keys.clear();
  game.mouse.down = false;
  game.pad.attack = false;
  for (const m of document.querySelectorAll(".modal")) m.style.display = "none";
  music.play("story");
  playCutscene(slides, () => {
    if (game.state === "cutscene") game.state = prev === "cutscene" ? "playing" : prev;
    game.lastTime = performance.now();
    if (game.state === "menu") { music.wanted = null; music.fadeOut(); }
    else music.play(game.floor && game.floor.floorNum > 0 ? "dungeon" : "camp");
    onEnd?.();
  }, { voiceVolume: () => (sfx.muted ? 0 : sfx.vol.master * sfx.vol.sfx) });
}
// The last chapter: Elra's confession, the choice, then that ending (once per hero)
function playEnding(after) {
  playStory(ENDING, () => {
    if (game.player.story.ending) return after?.();
    npcSay("elra", "stern", CHOICE.text, [[CHOICE.tear, () => finishEnding("B", after)], [CHOICE.keep, () => finishEnding("A", after)]]);
  });
}
function finishEnding(choice, after) {
  game.storyEnd(choice);
  playStory(choice === "A" ? END_A : END_B, () => {
    if (after) return after();
    if (game.floor && game.floor.floorNum === 0) game.loadFloor(0); // who stays at the fire changes
  });
}
// Elra tells chapter n line by line; the last line pays that part of the contract
function tellChapter(n, i = 0) {
  const ch = CHAPTERS[n], last = i === ch.lines.length - 1;
  npcSay("elra", ch.face[i] || "neutral", ch.lines[i], last
    ? [["Nhận tiền", () => {
        game.storyHeard(n);
        if (n === 1) npcSay("garrick", "grim", GARRICK.leave, [["Đóng"]]);
      }]]
    : [["Để sau"], ["Nghe tiếp", () => tellChapter(n, i + 1)]],
    last ? `Tiền công đợt ${n}: +${vnNum(ch.gold)} vàng · nhận tiếp: Mảnh Ấn ${n + 1}/4 (hạ ${QUEST_BOSS[n]})`
      : i === 0 ? `Trả nhiệm vụ: Mảnh Ấn ${n}/4` : "");
}
// Returns true when id is one of the story characters (handled here)
function talkStory(id) {
  const st = game.player.story;
  if (!st) return false;
  const pick = (a) => a[(Math.random() * a.length) | 0];
  // Phase 5 and after: Elra (contract kept) or Mira (contract torn) gives Ma Khẩu and takes the news back
  const gate = (who, face) => {
    if (st.phase === 5 && st.beastDone) return npcSay(who, face, EPILOGUE.hell, [["Nhận", () => game.storyGate()]],
      "Trả nhiệm vụ: hạ Ma Khẩu · +5.000 vàng · danh hiệu Người Mở Cổng · mở cổng Đường tới Địa Ngục");
    if (st.phase === 5) return npcSay(who, face, EPILOGUE.gate, [["Đóng"]], "Nhiệm vụ: hạ Ma Khẩu — Hang Ma Khẩu mở 1 lần ở cổng lửa trại");
    return npcSay(who, face, st.ending === "A" ? EPILOGUE.idleA : EPILOGUE.idleB, [["Đóng"]]);
  };
  if (id === "elra") {
    const due = game.storyDue();
    if (due >= 1 && due <= 3) tellChapter(due);
    else if (due === 4) npcSay("elra", "stern", "Mảnh ấn cuối... Ngươi đã hạ Mephisto. Ngồi xuống. Đến lúc nghe chương cuối.",
      [["Để sau"], ["Trao Mảnh Ấn", () => playEnding(() => game.endGame())]], "Trả nhiệm vụ: Mảnh Ấn 4/4");
    else if (st.ending) gate("elra", "broken");
    else npcSay("elra", "neutral", pick(ELRA_IDLE), [["Đóng"]],
      st.phase >= 1 && st.phase <= 4 ? `Nhiệm vụ: Mảnh Ấn ${st.phase}/4 — hạ ${QUEST_BOSS[st.phase - 1]}` : "");
    return true;
  }
  if (id === "mira") {
    if (st.ending === "B") gate("mira", "neutral");
    else npcSay("mira", "sad", `(Mira không nói. Cô đang vẽ ${MIRA_DRAWS[Math.min(3, st.heard)]} trên tro.)`, [["Đóng"]]);
    return true;
  }
  if (id === "garrick") {
    npcSay("garrick", "neutral", pick(GARRICK.hello), [["Đóng"]]);
    return true;
  }
  if (id === "garrick_corpse") {
    if (st.badge) npcSay("garrick", "grim", `(${CORPSE_DONE})`, [["Đóng"]]);
    else npcSay("garrick", "grim", "(Garrick nằm dựa vào tường. Tay ông còn nắm một trang nhật ký và chiếc huy hiệu cũ.)",
      [["Để yên"], ["Lấy nhật ký và huy hiệu", () => game.storyLootCorpse()]]);
    return true;
  }
  return false;
}
// Bộ sưu tập → Cutscene: the opening is always there; each ending once some hero on this device has seen it
function renderCutsceneList() {
  const root = document.getElementById("coll-cuts"), seen = game.meta.cutscenes || {};
  root.textContent = "";
  const rows = [["Mở đầu — Lời thuê", "5 tranh · Elra thuê lính đánh thuê", true, INTRO],
    ["Kết thúc — Giữ hợp đồng", "Chọn giao bốn mảnh ấn", !!seen.endA, [...ENDING, ...END_A]],
    ["Kết thúc — Xé hợp đồng", "Chọn không giao ấn", !!seen.endB, [...ENDING, ...END_B]]];
  for (const [name, sub, open, slides] of rows) {
    const row = document.createElement("div");
    row.className = "title-row" + (open ? "" : " title-locked");
    row.innerHTML = `<div><b></b><small></small></div>`;
    row.querySelector("b").textContent = name;
    row.querySelector("small").textContent = open ? sub : "Chưa xem";
    const b = document.createElement("button");
    b.className = "btn-small";
    b.textContent = open ? "Xem" : "Chưa mở";
    b.disabled = !open;
    b.addEventListener("click", () => playStory(slides, () => { collTab = "cutscene"; renderCollection(); collModal.style.display = "block"; }));
    row.appendChild(b);
    root.appendChild(row);
  }
}

// What the smith or the merchant says depends on the Búa vàng quest
function talkTo(id) {
  if (talkStory(id)) return;
  const q = game.player.quest;
  const shop = () => openShop(id);
  const st = game.player.story;
  if (id === "smith" && st && st.heard >= 3 && !st.smithTold) {
    st.smithTold = true;
    game.saveGame();
    const key = q === "returned" ? "returned" : q === "sold" ? "sold" : "other";
    return npcSay("smith", key === "sold" ? "angry" : "neutral", SMITH_IGNIS[key], [["Đóng"], ["Rèn đồ", shop]]);
  }
  if (id === "smith") {
    if (q === "none") return npcSay("smith", "neutral", NPC_LINES.smithOffer, [["Để sau", shop], ["Nhận nhiệm vụ", () => { game.acceptQuest(); shop(); }]]);
    if (q === "active") return shop(); // nothing new to say: straight to Nâng cấp / Rèn
    if (q === "have") {
      return npcSay("smith", "happy", NPC_LINES.smithReturn, [["Để sau", shop], ["Trả búa", () => { game.returnHammer(); shop(); }]],
        `Trả búa: +${vnNum(HAMMER.returnGold)} vàng · mở The Reward for Honesty (+5% HP/MP và giảm giá rèn khi trang bị)`);
    }
    return shop();
  }
  if (q === "have") {
    return npcSay("merchant", "neutral", NPC_LINES.merchantOffer, [
      ["Không bán", () => npcSay("merchant", "surprised", NPC_LINES.merchantRefused, [["Đóng"], ["Mua bán", shop]])],
      [`Bán ${vnNum(HAMMER.sellGold)} vàng`, () => {
        game.sellHammer();
        npcSay("merchant", "happy", NPC_LINES.merchantSold, [["Mua bán", shop]], `+${vnNum(HAMMER.sellGold)} vàng · cửa hàng mở bán Price of Greed (1 lần)`);
      }],
    ]);
  }
  return npcSay("merchant", "neutral", anyOf(NPC_LINES.merchantHello), [["Đóng"], ["Mua bán", shop]]);
}

// ---------- Unique collection (Cài đặt → Thành tựu) ----------
const collModal = document.getElementById("collection-modal");
function renderTitles(id){
 const root=document.getElementById(id),p=game.player;
 root.textContent="";
 if(!p||game.state!=="playing"){root.textContent="Chọn nhân vật để xem danh hiệu riêng của Hero.";return;}
 const current=activeTitle(p);
 const summary=document.createElement("div");summary.className="title-current";summary.textContent=current?"Đang trang bị: "+current.name:"Chưa trang bị danh hiệu";root.appendChild(summary);
 for(const [key,t] of Object.entries(TITLES)){
  const owned=ownsTitle(p,key),equipped=owned&&p.activeTitle===key;
  const row=document.createElement("div");row.className="title-row"+(equipped?" title-equipped":owned?"":" title-locked");
  const info=document.createElement("div"),name=document.createElement("b");name.textContent=t.name;info.appendChild(name);
  const desc=document.createElement("small");const buffs=[["hpPct","HP"],["mpPct","MP"],["atkPct","ATK"],["defPct","DEF"],["spdPct","SPD"],["critPct","Crit"]].filter(([k])=>t[k]).map(([k,label])=>"+"+t[k]+"% "+label);
  if(t.forgeDiscount)buffs.push("Giảm giá rèn");desc.textContent=owned?buffs.join(" · "):t.unlock;info.appendChild(desc);row.appendChild(info);
  const btn=document.createElement("button");btn.className="btn-small";btn.dataset.titleChoice=key;btn.textContent=equipped?"Tháo":owned?"Trang bị":"Chưa mở";btn.disabled=!owned;
  btn.addEventListener("click",()=>{if(game.equipTitle(equipped?null:key)&&id==="coll-titles")renderTitles(id);});row.appendChild(btn);root.appendChild(row);
 }
}
let collTab = "unique";
// ---------- Nhật ký: the mercenary's journal, one long parchment page per Act, written as the quests are handed in ----------
const JR_QUILL = `<svg class="jr-quill" viewBox="0 0 120 140" aria-hidden="true">
<path d="M112 4 C86 10 58 34 40 70 C30 90 24 108 20 126 L26 127 C32 106 40 88 52 70 C70 42 92 22 116 10 Z" fill="#f1e8d4" stroke="#6b5a40" stroke-width="1.2"/>
<path d="M112 6 C90 18 66 44 48 80" fill="none" stroke="#8a7656" stroke-width="1"/>
<g stroke="#a39070" stroke-width=".8" fill="none"><path d="M100 14 l-10 2"/><path d="M92 20 l-12 3"/><path d="M84 28 l-12 4"/><path d="M76 36 l-12 5"/><path d="M68 46 l-11 5"/><path d="M60 56 l-10 6"/>
<path d="M104 12 l2 10"/><path d="M96 18 l3 11"/><path d="M88 26 l3 12"/><path d="M80 34 l3 12"/></g>
<path d="M20 126 L14 138" stroke="#2b1d10" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="12" cy="136" rx="5" ry="3" fill="#2b1d10" opacity=".75"/></svg>`;
function renderJournal() {
  const j = game.journalState(), J = JOURNAL.act1, orn = `<div class="jr-orn">~ ❦ ~</div>`;
  let body = "";
  for (let i = 0; i < Math.min(j.done, 4); i++) body += (i ? orn : "") + `<p${i ? "" : ` class="first"`}>${J.parts[i]}</p>`;
  if (j.done >= 4) {
    body += orn;
    if (j.A) body += `<div class="jr-if">Nếu ta giữ hợp đồng</div><p>${J.A}</p>`;
    if (j.B) body += `<div class="jr-if">Nếu ta xé hợp đồng</div><p>${J.B}</p>`;
    if (!(j.A && j.B)) body += `<div class="jr-rest jr-other">(Lựa chọn còn lại chưa được viết)</div>`;
  }
  if (j.done >= 5) body += `${orn}<p>${J.gate}</p>${orn}<p>${J.last}</p><div class="jr-sign">— kẻ được thuê</div>`;
  else body += `<div class="jr-rest">${j.done ? "Những trang sau chưa được viết..." : "Nhật ký còn trống. Trả nhiệm vụ cho Elra bên lửa trại để viết trang đầu."}<i></i><i></i><i></i></div>`;
  document.getElementById("coll-tab-journal").innerHTML = `
    <div class="jr-acts"><button class="jr-act on">${J.title}</button><button class="jr-act locked" disabled>Hồi II · Sắp có</button></div>
    <div class="jr-page" tabindex="-1"><div class="jr-h">Nhật Ký Lính Đánh Thuê</div><div class="jr-sub">${J.title}</div><div class="jr-txt">${body}</div>${JR_QUILL}</div>`;
}
function renderCollection() {
  for (const b of document.querySelectorAll("#coll-tabs button")) b.classList.toggle("on", b.dataset.tab === collTab);
  for (const t of ["unique", "cutscene", "title", "journal"]) document.getElementById("coll-tab-" + t).style.display = t === collTab ? "" : "none";
  renderJournal();
  renderTitles("coll-titles");
  renderCutsceneList();
  const st = game.collectionStatus();
  const list = document.getElementById("coll-list");
  list.innerHTML = "";
  let n = 0;
  for (const u of [...UNIQUES, ...STORY_UNIQUES]) { // the 16 Uniques, then the 2 quest Uniques (.NV: no Đổi)
    const item = game.meta.collection[u.id], quest = STORY_UNIQUES.includes(u);
    if (item) n++;
    const s = st[u.id];
    const where = s && s.state === "worn" ? `Đang mặc · ${s.who}` : s && s.state === "bag" ? `Trong túi · ${s.who}` : "Chưa có";
    const row = document.createElement("div");
    row.className = "item-card coll-row" + (item ? "" : " dim");
    row.innerHTML = `<img class="item-icon" src="assets/icons/${u.icon}.png" alt="" style="border-color:${item ? "#ff3b3b" : "#3c3048"};">
      <div class="item-info">${item ? itemInfo(item)
        : `<div class="item-name">${u.name}</div><div class="item-tag">${SLOT_LABEL[u.slot]} · ${where}</div><div class="item-uq">${u.text}</div>`}</div>
      ${game.player ? `<div class="item-btns">${item ? `<button class="btn-small" data-take="${u.id}">Lấy ra</button>` : ""}${quest ? "" : `<button class="btn-small coll-trade" data-trade="${u.id}">Đổi · ${SPARKLE.trade} Bụi</button>`}</div>` : ""}`;
    list.appendChild(row);
  }
  document.getElementById("coll-count").innerHTML = `Đã có ${n}/${UNIQUES.length + STORY_UNIQUES.length}${game.player ? ` · <span class="spark-txt">Bụi lấp lánh: ${game.player.sparkle || 0}/${SPARKLE.trade}</span>` : ""}`;
  list.querySelectorAll("[data-trade]").forEach((b) =>
    b.addEventListener("click", async () => {
      const id = b.dataset.trade;
      if ((game.meta.collection[id] || st[id]) && !(await askConfirm("Trang bị này đã có, bạn có chắc đổi thêm?"))) return;
      if (game.tradeSparkle(id)) renderCollection();
    })
  );
  list.querySelectorAll("[data-take]").forEach((b) =>
    b.addEventListener("click", () => {
      game.collectionTake(b.dataset.take);
      renderCollection();
    })
  );
}

// ---------- Merchant: buy potions, sell gear ----------
function renderMerchant() {
  const p = game.player;
  if (!p) return;
  document.getElementById("merchant-gold").textContent = p.gold;
  setText("shop-hp",`Bình Máu (+${POTION_RECOVERY*100}% HP) — ${POTION_PRICE} Vàng`);
  setText("shop-mp",`Bình Mana (+${POTION_RECOVERY*100}% MP) — ${POTION_PRICE} Vàng`);
  const greed = document.getElementById("shop-greed");
  greed.style.display = p.quest === "sold" && !p.greed ? "" : "none";
  greed.disabled = p.gold < HAMMER.greedPrice;
  const list = document.getElementById("merchant-list");
  list.innerHTML = p.inventory.length ? "" : `<div class="smith-empty">Túi đồ trống.</div>`;
  for (const it of p.inventory) {
    const card = document.createElement("div");
    card.className = "item-card";
    card.innerHTML = `${iconHtml(it)}
      <div class="item-info">${itemInfo(it)}</div>
      <div class="item-btns"><button class="btn-small" data-sell="${it.uid}">Bán +${it.price}G</button></div>`;
    card.querySelector("[data-sell]").addEventListener("click", async () => {
      if ((it.rarity === "legendary" || it.rarity === "unique" || it.upLv) && !(await askConfirm(`Bán ${itemLabel(it)}?`))) return;
      game.sellItem(it.uid);
      renderMerchant();
    });
    list.appendChild(card);
  }
}

// ---------- Boss dialog: a couple of lines, then the fight ----------
const dlg = { lines: [], i: 0, portraitRequest: 0 };
// Static dialogue portraits only; keep the original combat sprites as a fallback.
const BOSS_PORTRAITS = Object.fromEntries(
  ["boss_vaelgor", "boss_malakor", "boss_ignis", "boss_meshifto", "boss_beast"].map((key) => {
    const image = new Image();
    image.src = `assets/npc/${key}.png`;
    return [key, image];
  })
);
function showBossDialog({ name, lines, sprite }) {
  dlg.lines = lines;
  dlg.i = 0;
  for (const m of [charModal, skillModal, smithModal, merchantModal]) m.style.display = "none";
  document.getElementById("dlg-name").textContent = name;
  const spr = MONSTER_SPRITES[sprite];
  const cv = document.getElementById("dlg-portrait");
  if (spr) {
    const s0 = Array.isArray(spr) ? spr[0] : spr;
    const W = s0.w + 6, H = s0.h + 4;
    cv.width = W;
    cv.height = H;
    const fr = createFrame(W, H, 0, 0);
    const img = new ImageData(W, H);
    clearFrame(fr);
    drawCompiledSprite(fr, spr, W >> 1, H - 2);
    composite(fr, img.data, hex("#120d18"), 1.2);
    cv.getContext("2d").putImageData(img, 0, 0);
  }
  const request = ++dlg.portraitRequest;
  const portrait = BOSS_PORTRAITS[sprite];
  if (portrait) {
    const paint = () => {
      if (request !== dlg.portraitRequest || !portrait.naturalWidth) return;
      cv.width = portrait.naturalWidth;
      cv.height = portrait.naturalHeight;
      cv.getContext("2d").drawImage(portrait, 0, 0);
    };
    if (portrait.complete) paint();
    else portrait.addEventListener("load", paint, { once: true });
  }
  updateBossDialog();
  dialogModal.style.display = "block";
}
function updateBossDialog() {
  const last = dlg.i >= dlg.lines.length - 1;
  document.getElementById("dlg-text").textContent = `"${dlg.lines[dlg.i]}"`;
  document.getElementById("dlg-step").textContent = `${dlg.i + 1}/${dlg.lines.length}`;
  document.getElementById("dlg-next").textContent = last ? "Chiến đấu" : "Tiếp";
}
function nextBossDialog() {
  if (dlg.i < dlg.lines.length - 1) {
    dlg.i++;
    updateBossDialog();
  } else endBossDialog();
}
function endBossDialog() {
  ++dlg.portraitRequest;
  dialogModal.style.display = "none";
  game.startBossFight();
}

function pipsHtml(lv) {
  return [1, 2, 3].map((i) => `<i class="pip${i <= lv ? " on" : ""}"></i>`).join("");
}

function renderSkillModal() {
  const p = game.player;
  if (!p) return;
  document.getElementById("skill-points").textContent = p.skillPoints;
  const list = document.getElementById("skill-list");
  list.innerHTML = "";
  for (const [slot, kb] of Object.entries(SLOT_KEYS)) {
    const hotkey = keyName(kb, PAD_SLOT[slot]);
    const sk = p.cls.skills[slot];
    const lv = p.skillLv[slot] || 0;
    const now = lv ? `<div class="sk-now">Hiện tại (Cấp ${lv}): ${sk.levels[lv - 1]}</div>` : `<div class="sk-now off">Chưa học — chưa dùng được</div>`;
    const next = lv < 3 ? `<div class="sk-next">Cấp ${lv + 1}: ${sk.levels[lv]}</div>` : `<div class="sk-next max">Đã đạt cấp tối đa</div>`;
    const canAdd = p.skillPoints > 0 && lv < 3;
    const row = document.createElement("div");
    row.className = lv ? "sk-row" : "sk-row unlearned";
    row.innerHTML = `
      <span class="sk-key">${hotkey}</span>
      <div class="sk-body">
        <div class="sk-name">${sk.name} <span class="pips">${pipsHtml(lv)}</span>${sk.mp > 0 ? `<span class="sk-mp">${sk.mp} mana</span>` : ""}</div>
        <div class="sk-desc">${sk.desc}</div>
        ${now}${next}
      </div>
      <button class="btn-gold sk-add" data-learn="${slot}" ${canAdd ? "" : "disabled"} title="${lv ? "Nâng cấp" : "Học"}">+</button>
    `;
    list.appendChild(row);
  }
  // Tôi Luyện: passive, opens when the five skills above are at level 3
  const tLv = p.skillLv.temper || 0, tOpen = game.temperOpen();
  const tRow = document.createElement("div");
  tRow.className = tOpen ? "sk-row" : "sk-row unlearned";
  const tInfo = !tOpen ? `<div class="sk-now off">Mở khi 5 kỹ năng đều đạt cấp 3</div>`
    : (tLv ? `<div class="sk-now">Hiện tại: +${tLv * TEMPER_PER} mỗi chỉ số</div>` : "") +
      (tLv < TEMPER_MAX ? `<div class="sk-next">Cấp ${tLv + 1}: +${(tLv + 1) * TEMPER_PER} mỗi chỉ số</div>` : `<div class="sk-next max">Đã đạt cấp tối đa</div>`);
  tRow.innerHTML = `
      <span class="sk-key sk-passive">Bị động</span>
      <div class="sk-body">
        <div class="sk-name">Tôi Luyện <span class="sk-lv">Cấp ${tLv}/${TEMPER_MAX}</span></div>
        <div class="sk-desc">Mỗi điểm +${TEMPER_PER} STR, DEX, INT, VIT.</div>
        ${tInfo}
      </div>
      <button class="btn-gold sk-add" data-learn="temper" ${tOpen && p.skillPoints > 0 && tLv < TEMPER_MAX ? "" : "disabled"} title="Nâng cấp">+</button>
    `;
  list.appendChild(tRow);
  list.querySelectorAll("[data-learn]").forEach((b) =>
    b.addEventListener("click", () => {
      game.learnSkill(b.dataset.learn);
      renderSkillModal();
    })
  );
}

function toggleSkillModal() {
  if (!game.player) return;
  const open = skillModal.style.display === "block";
  skillModal.style.display = open ? "none" : "block";
  if (!open) renderSkillModal();
}

function startGame(classId, continueSave) {
  menuAlive = false;
  if (menuRaf) { cancelAnimationFrame(menuRaf); menuRaf = 0; }
  menuScreen.style.display = "none";
  hud.style.display = "block";
  game.startClass(classId, { continueSave });
  const L = padL();
  showToast(IS_TOUCH && !padMode ? "Cần gạt trái: di chuyển · Giữ nút Đánh · Q/E/R/Lướt quanh nút Đánh · F: nhặt/nói chuyện · Chạm quả cầu: uống bình" : padMode
    ? `Cần trái đi · ${L.RT} đánh · ${L.X}/${L.Y}/${L.B} kỹ năng · ${L.LT} lướt · ${L.A} nhặt/nói chuyện · ${L.START} túi đồ · ${L.BACK} kỹ năng`
    : "WASD di chuyển · Chuột trái đánh · Q/E/R/Shift kỹ năng · F nhặt/mở · K bảng kỹ năng", "#ffd452");
  if (!continueSave) {
    const firstSkill = () => {
      showToast("Bạn có 1 điểm kỹ năng: hãy học kỹ năng đầu tiên!", "#9fe08a");
      skillModal.style.display = "block";
      renderSkillModal();
    };
    const st = game.player.story;
    if (st && !st.intro) {
      st.intro = true;
      game.saveGame();
      playStory(INTRO, () => { game.storyStart(); firstSkill(); }); // the opening hires you: phase 1 starts
    } else { game.storyStart(); firstSkill(); }
  }
}

// Build Class Selection Cards with compiled pixel sprite preview
const classGrid = document.getElementById("class-grid");
function buildClassCards() {
classGrid.textContent = "";
for (const cls of Object.values(CLASSES)) {
  const card = document.createElement("div");
  card.className = "class-card";
  card.dataset.classId = cls.id;
  card.innerHTML = `
    <div>
      <img class="class-art-image" alt="" width="420" height="174" src="assets/menu/${cls.id}.jpg">
      <div class="class-head">
        <canvas class="class-preview" width="34" height="38"></canvas>
        <div>
          <h3 class="class-name" style="color:${cls.accent};">${cls.name}</h3>
          <div class="class-role">${cls.title}</div>
        </div>
      </div>
      <p class="class-desc">${cls.desc}</p>
      <ul class="class-skills">
        <li>${skillArt(cls.id, "q")}<span><b>[Q]</b> ${cls.skills.q.name}: ${cls.skills.q.desc}</span></li>
        <li>${skillArt(cls.id, "e")}<span><b>[E]</b> ${cls.skills.e.name}: ${cls.skills.e.desc}</span></li>
        <li>${skillArt(cls.id, "r")}<span><b>[R]</b> ${cls.skills.r.name}: ${cls.skills.r.desc}</span></li>
        <li>${skillArt(cls.id, "dash")}<span><b>[Shift]</b> ${cls.skills.dash.name}</span></li>
      </ul>
    </div>
    <div class="class-btns"></div>
  `;
  const save = Game.saveInfo(cls.id);
  const btns = card.querySelector(".class-btns");
  if (save) {
    btns.innerHTML = `<button class="btn-gold" data-play="continue">Chơi tiếp (Lv ${save.level})</button>
      <button class="btn-small" data-play="new">Chơi mới</button>`;
  } else {
    btns.innerHTML = `<button class="btn-gold" data-play="new">Chơi mới — ${cls.name}</button>`;
  }

  // Render animated crisp pixel hero onto card preview
  const art = card.querySelector(".class-art-image");
  const artReady = () => { if (art.naturalWidth) card.classList.add("has-art"); };
  art.addEventListener("load", artReady);
  if (art.complete) artReady();
  const prevCanvas = card.querySelector("canvas");
  const pCtx = prevCanvas.getContext("2d");
  const pFrame = createFrame(34, 38, 0, 0);
  const pImg = new ImageData(34, 38);
  let prevIdx = 0;
  const drawPrev = () => {
    clearFrame(pFrame);
    drawCompiledSprite(pFrame, HERO_SPRITES[cls.id], 17, 34, { animIdx: prevIdx });
    const rig = HERO_RIG[cls.id];
    drawHeldWeapon(pFrame, HERO_SPRITES[cls.id][prevIdx], rig.hand, 17, 34, rig.weapon, 0, { yOff: prevIdx });
    composite(pFrame, pImg.data, hex("#0c0912"), 1.2);
    pCtx.putImageData(pImg, 0, 0);
  };
  drawPrev();
  const previewTimer = setInterval(() => {
    if (!menuAlive || !card.isConnected || card.classList.contains("has-art")) { clearInterval(previewTimer); return; }
    prevIdx ^= 1;
    drawPrev();
  }, 420);

  card.addEventListener("click", async (ev) => {
    const choice = ev.target.closest("[data-play]")?.dataset.play || (save ? "continue" : "new");
    if (choice === "new" && save &&
      !(await askConfirm(`Chơi mới sẽ xóa bản lưu ${cls.name} Lv ${save.level}. Tiếp tục?`))) return;
    startGame(cls.id, choice === "continue");
  });

  classGrid.appendChild(card);
}
}
buildClassCards();

// Input Listeners
function updateMousePos(ev) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
  const drawW = canvas.width * scale;
  const drawH = canvas.height * scale;
  const offX = (rect.width - drawW) / 2;
  const offY = (rect.height - drawH) / 2;
  game.mouse.x = Math.max(0, Math.min(canvas.width, (ev.clientX - rect.left - offX) / scale));
  game.mouse.y = Math.max(0, Math.min(canvas.height, (ev.clientY - rect.top - offY) / scale));
}

canvas.addEventListener("mousemove", (ev) => {
  updateMousePos(ev);
  if (!IS_TV) setPadMode(false);
});
canvas.addEventListener("mousedown", (ev) => {
  updateMousePos(ev);
  if (ev.button === 0) {
    if (game.tryClickInteract()) return;
    game.mouse.down = true;
    game.useSkill("basic");
  } else if (ev.button === 2) {
    game.useSkill("dash");
  }
});
window.addEventListener("mouseup", (ev) => {
  if (ev.button === 0) game.mouse.down = false;
});
canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());

window.addEventListener("keydown", (ev) => {
  const nav = navKey(ev);
  // On Android TV a gamepad's D-pad / A can also arrive as arrow / Enter keys: the gamepad loop already used them
  if (nav && performance.now() - lastPadAt < 250) {
    ev.preventDefault();
    return;
  }
  if (cutsceneActive()) {
    ev.preventDefault();
    if (ev.repeat) return;
    if (ev.code === "Escape" || ev.code === "Backspace") cutsceneInput("skip");
    else if (nav === "enter" || ev.code === "Space" || ev.code === "KeyF" || ev.code === "KeyJ") cutsceneInput("next");
    return;
  }
  game.keys.add(ev.code);
  if (!nav && ev.code !== "Escape") setPadMode(false);
  const box = game.state === "dialog" ? null : activeBox();
  if (box && nav) {
    // Arrow keys / OK on a TV remote move the highlight in the open menu instead of the hero
    ev.preventDefault();
    game.keys.delete(ev.code);
    document.body.classList.add("nav-focus");
    if (nav === "enter") activateFocus(box);
    else moveFocus(box, nav);
    return;
  }
  if (box && ev.code === "Escape" && box !== menuScreen) {
    closeBox(box);
    return;
  }
  if (game.state === "dialog") {
    if (ev.repeat) return;
    if (nav === "enter" || ev.code === "Space" || ev.code === "KeyF") nextBossDialog();
    else if (ev.code === "Escape") endBossDialog();
    return;
  }
  if (game.state !== "playing") return;

  if (ev.code === "KeyQ") game.useSkill("q");
  else if (ev.code === "KeyE") game.useSkill("e");
  else if (ev.code === "KeyR") game.useSkill("r");
  else if (ev.code === "ShiftLeft" || ev.code === "ShiftRight") game.useSkill("dash");
  else if (ev.code === "Digit1") game.usePotion("hp");
  else if (ev.code === "Digit2") game.usePotion("mp");
  else if (ev.code === "KeyF") game.interact();
  else if (ev.code === "KeyB") game.devTest ? openDeveloper() : game.returnToCamp();
  else if (ev.code === "KeyI" || ev.code === "KeyC") toggleCharModal();
  else if (ev.code === "KeyK") toggleSkillModal();
  else if (ev.code === "KeyO") game.devTest ? openDeveloper() : toggleSettings();
  else if (ev.code === "Escape") {
    if (!ev.repeat) requestExitToMenu();
  }
});

window.addEventListener("keyup", (ev) => game.keys.delete(ev.code));

function toggleCharModal() {
  const open = charModal.style.display === "block";
  charModal.style.display = open ? "none" : "block";
  if (!open) renderCharModal();
}

document.getElementById("btn-char").addEventListener("click", toggleCharModal);
document.getElementById("btn-close-char").addEventListener("click", () => (charModal.style.display = "none"));
document.getElementById("btn-close-smith").addEventListener("click", () => (smithModal.style.display = "none"));
document.getElementById("btn-close-merchant").addEventListener("click", () => (merchantModal.style.display = "none"));
document.getElementById("dlg-next").addEventListener("click", nextBossDialog);
document.getElementById("dlg-skip").addEventListener("click", endBossDialog);
document.getElementById("btn-hp-auto").addEventListener("click", () => game.cycleAutoPotion("hp"));
document.getElementById("btn-mp-auto").addEventListener("click", () => game.cycleAutoPotion("mp"));
document.getElementById("btn-skill").addEventListener("click", toggleSkillModal);
document.getElementById("btn-close-skill").addEventListener("click", () => (skillModal.style.display = "none"));
document.getElementById("btn-close-diff").addEventListener("click", () => (diffModal.style.display = "none"));
// Camp portal: pick the difficulty (once Địa Ngục is unlocked), then one of the dungeons opened so far at that difficulty
const DUNGEONS = [[1, "Vaelgor"], [2, "Malakor"], [3, "Ignis"], [4, "Mephisto"]];
let dgDifficulty = "normal";
function renderDungeonChooser() {
  const hell = game.hellUnlocked;
  if (!hell) dgDifficulty = "normal";
  document.getElementById("dg-diff-row").style.display = hell ? "" : "none";
  document.getElementById("dg-diff-hint").style.display = hell ? "" : "none";
  for (const b of document.querySelectorAll("#dg-diff-row button")) b.classList.toggle("on", b.dataset.v === dgDifficulty);
  const list = document.getElementById("dg-list");
  list.innerHTML = "";
  const done = dgDifficulty === "hell" ? game.hellCleared : game.cleared; // Địa Ngục opens dungeon by dungeon again
  for (const [n, boss] of DUNGEONS) {
    const open = n <= done + 1, beaten = n <= done;
    const b = document.createElement("button");
    b.className = "diff-card dg-card" + (open && !beaten ? " dg-next" : "") + (n === Math.min(done + 1, 4) ? " dg-first" : ""); // the pad starts on the furthest open one
    b.dataset.floor = n;
    b.disabled = !open;
    b.innerHTML = open
      ? `<b>${n} · ${FLOOR_THEMES[n].name}</b><span>Boss: ${boss}</span><em class="${beaten ? "ok" : "next"}">${beaten ? "Đã hạ boss" : "Đang tới đây"}</em>`
      : `<b>🔒 ${n} · ${FLOOR_THEMES[n].name}</b><span>Hạ ${DUNGEONS[n - 2][1]} để mở</span>`;
    b.addEventListener("click", () => {
      diffModal.style.display = "none";
      game.enterDungeon(dgDifficulty, n);
    });
    list.appendChild(b);
  }
  if (dgDifficulty === "normal" && game.lairOpen()) { // phase 5: the lair opens here once, until Ma Khẩu falls
    const b = document.createElement("button");
    b.className = "diff-card dg-card dg-next";
    b.innerHTML = `<b>5 · Hang Ma Khẩu</b><span>Boss: Ma Khẩu</span><em class="next">Nhiệm vụ · mở 1 lần</em>`;
    b.addEventListener("click", () => {
      diffModal.style.display = "none";
      game.enterLair();
    });
    list.appendChild(b);
  }
}
for (const b of document.querySelectorAll("#dg-diff-row button")) {
  b.addEventListener("click", () => {
    dgDifficulty = b.dataset.v;
    renderDungeonChooser();
  });
}
document.getElementById("btn-victory-camp").addEventListener("click", () => {
  victoryModal.style.display = "none";
  game.finishVictory();
});
document.getElementById("btn-camp").addEventListener("click", () => game.returnToCamp());
document.getElementById("btn-hp-pot").addEventListener("click", () => game.usePotion("hp"));
document.getElementById("btn-mp-pot").addEventListener("click", () => game.usePotion("mp"));
document.getElementById("btn-mute").addEventListener("click", (e) => {
  const muted = sfx.toggleMute();
  e.target.textContent = muted ? "🔇 Tắt" : "🔊 Âm";
});

document.getElementById("shop-hp").addEventListener("click", () => game.buyShop("hp_pot"));
document.getElementById("shop-mp").addEventListener("click", () => game.buyShop("mp_pot"));
document.getElementById("smith-forge").addEventListener("click", () => game.buyShop("gacha_gear"));
document.getElementById("shop-sell-common").addEventListener("click", () => game.buyShop("sell_common"));
document.getElementById("shop-greed").addEventListener("click", () => {
  game.buyShop("greed");
  renderMerchant();
});
document.getElementById("inv-salvage-white").addEventListener("click", async () => {
  const list = game.player.inventory.filter((it) => it.rarity === "common" && !it.upLv);
  if (!list.length) return showToast("Không có đồ trắng nào để phân giải.");
  const dust = list.reduce((a, it) => a + salvageDust(it), 0);
  if (await askConfirm(`Phân giải ${list.length} món đồ trắng, nhận ${dust} bột?`)) game.salvageWhite();
});
document.getElementById("btn-revive").addEventListener("click", () => {
  deathModal.style.display = "none";
  game.reviveAtCamp();
});

// ---------- Settings panel: volumes, text size, gamepad button names ----------
const settingsModal = document.getElementById("settings-modal");
function applyBigUi() {
  const on = uiPrefs.big === "on" || (uiPrefs.big === "auto" && IS_TV);
  document.body.classList.toggle("big-ui", on);
  return on;
}
// Graphics mode: TV starts on Low, a PC on High
function applyGfx() {
  if(game.devTest)return game.gfxLow;
  const low = uiPrefs.gfx === "low" || (uiPrefs.gfx === "auto" && (IS_TV || IS_TOUCH));
  game.setGfx(low);
  document.body.classList.toggle("gfx-low", low); // e.g. the skill button glows without pulsing
  return low;
}
// Speed readout in a corner: frames drawn in the last second and the game's own time per frame
const fpsMeter = document.getElementById("fps-meter");
let fpsTimer = 0;
function applyFps() {
  const on = uiPrefs.fps === "on";
  fpsMeter.style.display = on ? "block" : "none";
  if (on && !fpsTimer) {
    game.perf.frames = 0;
    game.perf.work = 0;
    fpsTimer = setInterval(() => {
      const { frames, work } = game.perf;
      fpsMeter.textContent = frames ? `${frames} khung/giây · ${Math.round(work / frames)} ms` : "— khung/giây";
      game.perf.frames = 0;
      game.perf.work = 0;
    }, 1000);
  } else if (!on && fpsTimer) {
    clearInterval(fpsTimer);
    fpsTimer = 0;
  }
  return on;
}
function saveUiPrefs() {
  try { localStorage.setItem("soa_ui", JSON.stringify(uiPrefs)); } catch { /* storage unavailable */ }
}
function renderSettings() {
  const showDeveloper = game.state === "menu" || !!game.devTest;
  document.getElementById("set-dev-row").style.display = showDeveloper ? "block" : "none";
  settingsModal.dataset.padFirst = showDeveloper ? "#btn-dev-open" : "#vol-master";
  document.getElementById("set-exit-row").style.display = game.state === "playing" ? "block" : "none";
  for (const k of ["master", "music", "sfx"]) {
    const v = Math.round(sfx.vol[k] * 100);
    document.getElementById(`vol-${k}`).value = v;
    document.getElementById(`vol-${k}-v`).textContent = `${v}%`;
  }
  const big = applyBigUi() ? "on" : "off";
  for (const b of document.querySelectorAll("#set-big button")) b.classList.toggle("on", b.dataset.v === big);
  for (const b of document.querySelectorAll("#set-labels button")) b.classList.toggle("on", b.dataset.v === uiPrefs.labels);
  const gfx = applyGfx() ? "low" : "high";
  for (const b of document.querySelectorAll("#set-gfx button")) b.classList.toggle("on", b.dataset.v === gfx);
  const fps = applyFps() ? "on" : "off";
  for (const b of document.querySelectorAll("#set-fps button")) b.classList.toggle("on", b.dataset.v === fps);
}
function toggleSettings() {
  const open = settingsModal.style.display === "block";
  settingsModal.style.display = open ? "none" : "block";
  if (!open) renderSettings();
}
for (const k of ["master", "music", "sfx"]) {
  document.getElementById(`vol-${k}`).addEventListener("input", (ev) => {
    sfx.setVolume(k, Number(ev.target.value) / 100);
    if (k === "music") music.refresh();
    document.getElementById(`vol-${k}-v`).textContent = `${ev.target.value}%`;
    if (k === "sfx") sfx.click();
  });
}
for (const b of document.querySelectorAll("#set-big button")) {
  b.addEventListener("click", () => {
    uiPrefs.big = b.dataset.v;
    saveUiPrefs();
    renderSettings();
  });
}
for (const b of document.querySelectorAll("#set-gfx button")) {
  b.addEventListener("click", () => {
    uiPrefs.gfx = b.dataset.v;
    saveUiPrefs();
    renderSettings();
  });
}
for (const b of document.querySelectorAll("#set-fps button")) {
  b.addEventListener("click", () => {
    uiPrefs.fps = b.dataset.v;
    saveUiPrefs();
    renderSettings();
  });
}
for (const b of document.querySelectorAll("#set-labels button")) {
  b.addEventListener("click", () => {
    uiPrefs.labels = b.dataset.v;
    saveUiPrefs();
    renderSettings();
    relabel();
  });
}
document.getElementById("btn-settings").addEventListener("click", toggleSettings);
document.getElementById("btn-menu-settings").addEventListener("click", toggleSettings);
document.getElementById("btn-char-settings").addEventListener("click", () => {
  charModal.style.display = "none";
  toggleSettings();
});
document.getElementById("btn-close-settings").addEventListener("click", () => (settingsModal.style.display = "none"));
document.getElementById("btn-open-collection").addEventListener("click", () => {
  settingsModal.style.display = "none";
  collTab = "unique";
  renderCollection();
  collModal.style.display = "block";
});
for (const b of document.querySelectorAll("#coll-tabs button")) b.addEventListener("click", () => { collTab = b.dataset.tab; renderCollection(); });
document.getElementById("btn-close-collection").addEventListener("click", () => (collModal.style.display = "none"));
applyBigUi();
applyGfx();
applyFps();

// ---------- Yes / no box (replaces the browser's confirm, so a gamepad can answer it) ----------
const confirmModal = document.getElementById("confirm-modal");
let confirmResolve = null;
function askConfirm(text) {
  document.getElementById("confirm-text").textContent = text;
  confirmModal.style.display = "block";
  return new Promise((res) => (confirmResolve = res));
}
function answerConfirm(yes) {
  confirmModal.style.display = "none";
  const r = confirmResolve;
  confirmResolve = null;
  r?.(yes);
}
document.getElementById("confirm-yes").addEventListener("click", () => answerConfirm(true));
document.getElementById("confirm-no").addEventListener("click", () => answerConfirm(false));

// Return to class select without leaving the TV app or reloading the web page.
let exitInProgress = false;
async function requestExitToMenu() {
  if (exitInProgress || game.state !== "playing" || !game.player || confirmResolve || updating) return;
  exitInProgress = true;
  game.keys.clear();
  game.mouse.down = false;
  game.pad.attack = false;
  game.pad.move = { x: 0, y: 0 };
  game.state = "exit-confirm"; // freeze gameplay while deciding
  const inDungeon = game.floor?.floorNum > 0;
  try {
    const yes = await askConfirm(game.devTest ? "Kết thúc Developer Test? Dữ liệu thử nghiệm sẽ bị bỏ." : inDungeon
      ? "Lưu nhân vật và về màn hình chọn nhân vật? Lần chơi tiếp sẽ bắt đầu ở lửa trại; tiến trình trận đánh và đồ chưa nhặt không được lưu."
      : "Lưu tiến trình và về màn hình chọn nhân vật?");
    if (!yes) { game.state = "playing"; return; }
    if (!game.saveGame()) {
      game.state = "playing";
      settingsModal.style.display = "none";
      showToast("Không thể lưu tiến trình. Chưa thoát game.", "#ff7777");
      return;
    }
    try { sessionStorage.removeItem("soa_resume"); } catch { /* storage unavailable */ }
    game.state = "menu";
    game.endDeveloperTest();
    document.getElementById("dev-meter").style.display="none";
    applyGfx();
    game.player = null;
    game.talkTarget = null;
    game.hitStop = 0;
    game.shakeT = 0;
    game.shakeAmp = 0;
    game.campfireHealAcc = 0;
    game.minimapAt = 0;
    game.keys.clear();
    game.mouse.down = false;
    game.pad.attack = false;
    game.pad.move = { x: 0, y: 0 };
    game.pad.aim = null;
    game.pad.lastMoveAng = null;
    campHold = 0;
    game.paladinDetail.reset();
    for (const detail of Object.values(game.npcDetails || {})) detail.hide();
    if (game.paladinDetail.overlay) game.paladinDetail.overlay.style.display = "none";
    music.wanted = null;
    music.fadeOut();
    for (const el of document.querySelectorAll(".modal")) el.style.display = "none";
    hud.style.display = "none";
    document.getElementById("toast-stack").textContent = "";
    menuAlive = true;
    menuScreen.style.display = "flex";
    buildClassCards(); // refresh levels and Continue/New buttons from the just-written saves
    setFocus(null);
    focusBox = null;
    if (!menuScreen.classList.contains("menu-art-ready")) {
      lastMenuT = performance.now();
      if (!menuRaf) menuRaf = requestAnimationFrame(tickMenu);
    }
  } finally {
    if (game.state === "exit-confirm") game.state = "playing";
    exitInProgress = false;
  }
}
document.getElementById("btn-exit-to-menu").addEventListener("click", requestExitToMenu);


// Developer Test: sandboxed in-memory character, no production save writes.
const devModal=document.getElementById("dev-modal"), devMeter=document.getElementById("dev-meter");
let devClass="paladin",devLow=true;
const devSkillNames={1:[[0,"Ma trận hắc ám"],["heavy","Chém mạnh · thử frame"],["thrust","Đâm lướt · thử frame"],["combo","Chém liên tục · thử frame"]],2:[["bolt","Đạn linh hồn"],[0,"Gai băng + triệu hồi"]],3:[["bolt","Cầu lửa"],["hook","Móc xích"],["pillar","Cột dung nham"],["eruption","Phun dung nham"]],4:[["bolt","Đạn linh hồn"],[0,"Sét 5 tia"],[1,"Vòng độc"],[2,"Sét + triệu hồi (cuồng nộ)"]],5:[["claw","Cào xé"],["bite","Cắn xé"],["pounce","Nhảy vồ"],["breath","Phun lửa đen"]]};
function renderDeveloper(){
  const d=game.devTest;
  document.querySelectorAll("#dev-classes button").forEach(b=>b.classList.toggle("on",b.dataset.v===devClass));
  document.querySelectorAll("#dev-gfx button").forEach(b=>b.classList.toggle("on",b.dataset.v===(devLow?"low":"high")));
  document.querySelectorAll("#dev-bosses button").forEach(b=>b.classList.toggle("on",Number(b.dataset.floor)===d?.floorNum));
  document.getElementById("dev-live").style.display=d?"block":"none";
  if(!d)return;
  document.querySelectorAll("#dev-art button").forEach(b=>{b.disabled=b.dataset.v==="hd"&&d.floorNum>5;b.classList.toggle("on",b.dataset.v===(d.hd?"hd":"classic"));});
  document.getElementById("dev-art-note").textContent=d.floorNum===1?"TV Safe: 26 frame vẽ sẵn. Ba đòn mới chỉ thử animation, chưa đổi sát thương.":d.floorNum===2?"TV Safe: 17 frame; đạn linh hồn, gai băng và triệu hồi.":d.floorNum===3?"TV Safe: 22 frame; Hook kéo + choáng 1,5s.":d.floorNum===4?"TV Safe: Mephisto 2×, 18 frame; giữ nguyên kỹ năng.":"TV Safe: 22 frame; cào, cắn, vồ và phun lửa.";
  const skills=document.getElementById("dev-skills");skills.textContent="";
  for(const [step,label] of [...devSkillNames[d.floorNum],["rage","Cuồng nộ <50% HP"]]){const b=document.createElement("button");b.textContent=label;b.dataset.step=step;b.addEventListener("click",()=>{if(game.developerSkill(step)){devModal.style.display="none";}else showToast("Boss chưa sẵn sàng. Thử lại sau.");});skills.appendChild(b);}
}
function openDeveloper(){if(game.state!=="menu"&&!game.devTest)return;settingsModal.style.display="none";charModal.style.display="none";devModal.style.display="block";if(game.devTest){devClass=game.devTest.classId;devLow=game.gfxLow;}renderDeveloper();}
function launchDeveloper(floor){
  const hd=!!game.devTest?.hd&&(floor>=1&&floor<=5);
  menuAlive=false;if(menuRaf){cancelAnimationFrame(menuRaf);menuRaf=0;}
  menuScreen.style.display="none";hud.style.display="block";devModal.style.display="none";
  game.keys.clear();game.mouse.down=false;game.pad.attack=false;game.pad.move={x:0,y:0};
  game.startDeveloperTest(floor,devClass,devLow,hd);document.body.classList.toggle("gfx-low",devLow);
  devMeter.style.display="block";showToast("DEVELOPER TEST · Không ghi save · START mở bảng test", "#ffd94a");
}
document.getElementById("btn-dev-open").addEventListener("click",openDeveloper);
document.getElementById("dev-close").addEventListener("click",()=>devModal.style.display="none");
for(const b of document.querySelectorAll("#dev-bosses button"))b.addEventListener("click",()=>launchDeveloper(Number(b.dataset.floor)));
for(const b of document.querySelectorAll("#dev-classes button"))b.addEventListener("click",()=>{devClass=b.dataset.v;renderDeveloper();});
for(const b of document.querySelectorAll("#dev-gfx button"))b.addEventListener("click",()=>{devLow=b.dataset.v==="low";if(game.devTest){game.setGfx(devLow);document.body.classList.toggle("gfx-low",devLow);game.resetDeveloperMetrics();}renderDeveloper();});
for(const b of document.querySelectorAll("#dev-art button"))b.addEventListener("click",()=>{game.setDeveloperHD(b.dataset.v==="hd");renderDeveloper();});
document.getElementById("dev-reset").addEventListener("click",()=>{game.resetDeveloperMetrics();devModal.style.display="none";});
document.getElementById("dev-exit").addEventListener("click",()=>{devModal.style.display="none";requestExitToMenu();});
setInterval(()=>{
  const d=game.devTest;if(!d)return;
  const a=d.samples, n=a.length, total=a.reduce((s,x)=>s+x.dt,0), mean=(key)=>n?a.reduce((s,x)=>s+x[key],0)/n:0;
  const sort=a.map(x=>x.dt).sort((a,b)=>a-b),p95=sort[Math.max(0,Math.ceil(n*.95)-1)]||0;
  const label=d.hd?((d.floorNum===5?readyBeast():d.floorNum===4?readyMephisto():d.floorNum===3?readyIgnis():d.floorNum===2?readyMalakor():vaelgorTVReady())?"TV Safe thử":"TV Safe đang tải"):"Classic";
  devMeter.textContent=`TEST · ${game.gfxLow?"LOW":"HIGH"} · ${label}\n${n? (n*1000/total).toFixed(1):"—"} FPS · ${n?mean("work").toFixed(1):"—"} ms xử lý\nP95 frame: ${n?p95.toFixed(1):"—"} ms\nHD Boss: ${n?mean("hd").toFixed(2):"—"} ms\nMẫu: ${(total/1000).toFixed(1)}s · ${n} frame\nQuái: ${game.enemies.length} · Đạn: ${game.projectiles.length}\nVFX: ${game.fx.dynamic.length} · Cảnh báo: ${game.fx.telegraphs.length}\nSTART / O: Test`;
},1000);

// ---------- Menu navigation with the gamepad or the arrow keys ----------
// Arrow keys and OK / Enter, read from key, code or keyCode: a TV remote's OK button is not always called "Enter"
const NAV_BY_NAME = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "enter", NumpadEnter: "enter", Select: "enter" };
const NAV_BY_CODE = { 37: "left", 38: "up", 39: "right", 40: "down", 13: "enter", 23: "enter" };
const navKey = (ev) => NAV_BY_NAME[ev.key] || NAV_BY_NAME[ev.code] || NAV_BY_CODE[ev.keyCode] || null;
const MODAL_ORDER = ["confirm-modal", "death-modal", "victory-modal", "npc-modal", "diff-modal", "collection-modal", "dev-modal", "settings-modal",
  "smith-modal", "merchant-modal", "skill-modal", "char-modal"];
function activeBox() {
  for (const id of MODAL_ORDER) {
    const el = document.getElementById(id);
    if (el && el.style.display === "block") return el;
  }
  return menuScreen.style.display !== "none" ? menuScreen : null;
}
function closeBox(box) {
  if (box === confirmModal) answerConfirm(false);
  else if (box.id === "death-modal" || box.id === "victory-modal" || box === menuScreen) return;
  else box.style.display = "none";
}
let focusEl = null, focusKey = null, focusBox = null;
const focusables = (box) => [...box.querySelectorAll("button, input[type=range], .smith-row, .slot-box")]
  .filter((el) => !el.disabled && el.offsetParent !== null);
// Something that still names the same button after its menu is redrawn
const keyOf = (el) => (el.id ? "#" + el.id
  : el.tagName + "?" + (Object.keys(el.dataset).length ? Object.entries(el.dataset).map(([k, v]) => `${k}=${v}`).join("&") : el.textContent.trim()));
function setFocus(el) {
  if (focusEl) focusEl.classList.remove("pad-focus");
  focusEl = el;
  focusKey = el ? keyOf(el) : null;
  if (el) {
    el.classList.add("pad-focus");
    (el.closest(".sk-row, .item-card") || el).scrollIntoView({ block: "nearest", inline: "nearest" }); // a row's button brings the whole row into view
  }
}
// Keep a highlight inside the open menu, finding the same button again after the menu redraws itself
function ensureFocus(box) {
  if (box !== focusBox) {
    focusBox = box;
    setFocus(null);
  }
  const list = focusables(box);
  if (focusEl && focusEl.isConnected && list.includes(focusEl)) return list;
  let el = focusKey ? list.find((x) => keyOf(x) === focusKey) : null;
  if (!el && box.dataset.padFirst) el = box.querySelector(box.dataset.padFirst);
  setFocus(el && list.includes(el) ? el : list[0] || null);
  return list;
}
function moveFocus(box, dir) {
  if (box === collModal && collTab === "journal" && (dir === "up" || dir === "down")) {
    const pg = document.querySelector("#coll-tab-journal .jr-page");
    if (pg) pg.scrollBy({ top: dir === "down" ? 70 : -70, behavior: "smooth" });
    return;
  }
  const list = ensureFocus(box);
  if (!focusEl) return;
  if(box===settingsModal&&(dir==="up"||dir==="down")){const dev=document.getElementById("btn-dev-open");if(list.includes(dev)){const links={"vol-master:up":"btn-dev-open","btn-dev-open:down":"vol-master","btn-dev-open:up":"btn-close-settings","btn-close-settings:down":"btn-dev-open"};const next=document.getElementById(links[focusEl.id+":"+dir]||"");if(next&&list.includes(next)){setFocus(next);sfx.click();return;}}}
  if (focusEl.type === "range" && (dir === "left" || dir === "right")) {
    focusEl.value = Number(focusEl.value) + (dir === "right" ? 1 : -1) * (Number(focusEl.step) || 5);
    focusEl.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  const r0 = focusEl.getBoundingClientRect();
  const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  let best = null, bestScore = Infinity;
  // Left / right: a button in the same row comes first (else the slider above "Thấp" could win over "Thấp" itself)
  if (dir === "left" || dir === "right") {
    for (const el of list) {
      if (el === focusEl) continue;
      const r = el.getBoundingClientRect();
      if (Math.min(r.bottom, r0.bottom) - Math.max(r.top, r0.top) <= 4) continue;
      const gap = dir === "right" ? r.left + r.width / 2 - cx : cx - (r.left + r.width / 2);
      if (gap > 2 && gap < bestScore) {
        bestScore = gap;
        best = el;
      }
    }
  }
  if (!best) for (const el of list) {
    if (el === focusEl) continue;
    const r = el.getBoundingClientRect();
    const dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
    const main = dir === "right" ? dx : dir === "left" ? -dx : dir === "down" ? dy : -dy;
    const side = dir === "right" || dir === "left" ? dy : dx;
    if (main <= 2) continue;
    const score = main + Math.abs(side) * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  if (best) {
    setFocus(best);
    sfx.click();
  }
}
function activateFocus(box) {
  ensureFocus(box);
  if (focusEl && focusEl.type !== "range") focusEl.click();
}

// On-screen key names for buttons that carry data-kb / data-pad
function relabel() {
  for (const el of document.querySelectorAll("[data-pad]")) {
    el.textContent = padMode ? el.dataset.pad.replace(/\{(\w+)\}/g, (_, k) => padL()[k] || k) : el.dataset.kb;
  }
}
function setPadMode(on, fam = padFam) {
  if (on === padMode && fam === padFam) return;
  padMode = on;
  padFam = fam;
  document.body.classList.toggle("pad-mode", on);
  if (on) document.body.classList.add("nav-focus");
  else document.body.classList.remove("nav-focus");
  relabel();
  if (game.player) game.pushHud(true);
}

// ---------- Gamepad loop ----------
const pad = new PadInput();
let padLast = performance.now();
let lastPadAt = -1e9; // last time a gamepad button or the D-pad was down
let campHold = 0;
function padLoop(now) {
  const dt = Math.min(0.1, (now - padLast) / 1000);
  padLast = now;
  const st = pad.poll(dt);
  if (st && st.held.size) lastPadAt = now;
  if (st && st.active && (!padMode || st.family !== padFam)) setPadMode(true, st.family);
  game.pad.active = (!!st && padMode) || (IS_TOUCH && !padMode); // touch: same auto-aim as a gamepad
  if (st && padMode) routePad(st, dt);
  requestAnimationFrame(padLoop);
}
function routePad(st, dt) {
  const P = st.pressed;
  const gp = game.pad;
  if (cutsceneActive()) {
    gp.move = { x: 0, y: 0 };
    gp.attack = false;
    if (P.has("A")) cutsceneInput("next");
    else if (P.has("B") || P.has("START")) cutsceneInput("skip");
    return;
  }
  if (game.state === "dialog") {
    gp.move = { x: 0, y: 0 };
    gp.attack = false;
    if (P.has("A")) nextBossDialog();
    else if (P.has("B")) endBossDialog();
    return;
  }
  const box = activeBox();
  if (box) {
    gp.move = { x: 0, y: 0 };
    gp.attack = false;
    if (st.nav) moveFocus(box, st.nav);
    else ensureFocus(box);
    if (P.has("A")) activateFocus(box);
    else if (P.has("B")) closeBox(box);
    else if (P.has("START") && box === charModal) toggleCharModal();
    else if (P.has("BACK") && box === skillModal) toggleSkillModal();
    return;
  }
  if (game.state !== "playing") return;
  gp.move = st.move;
  if (Math.hypot(st.move.x, st.move.y) > 0.3) gp.lastMoveAng = Math.atan2(st.move.y, st.move.x);
  gp.aim = st.aim;
  gp.attack = st.held.has("RT");
  if (P.has("X")) game.useSkill("q");
  if (P.has("Y")) game.useSkill("e");
  if (P.has("B")) game.useSkill("r");
  if (P.has("LT")) game.useSkill("dash");
  if (P.has("A")) game.interact();
  if (P.has("LB")) game.usePotion("hp");
  if (P.has("RB")) game.usePotion("mp");
  if (P.has("START")) game.devTest ? openDeveloper() : toggleCharModal();
  if (P.has("BACK")) toggleSkillModal();
  // Hold D-pad down for a moment to go back to camp
  if (st.held.has("DOWN")) {
    campHold += dt;
    if (campHold > 0.6) {
      campHold = -999;
      if(game.devTest)openDeveloper();else game.returnToCamp();
    }
  } else campHold = 0;
}
requestAnimationFrame(padLoop);

// ---------- Phone / tablet: touch controls ----------
// Left half: a stick that appears where the thumb lands. Bottom right: Đánh (hold), Q / E / R / Lướt around it, F.
// Attacks and skills aim at the nearest enemy, like a gamepad. Tapping an orb drinks a potion.
const TC_LABEL = { basic: "Đánh", q: "Q", e: "E", r: "R", dash: "Lướt" };
const tcBtns = [...document.querySelectorAll("#touch-ui [data-sk]")];
let tcSig = "";
function syncTouch(player) {
  const sig = player.cls.id + ":" + Object.entries(player.skillLv || {}).join(",");
  if (sig !== tcSig) {
    tcSig = sig;
    for (const b of tcBtns) {
      const k = b.dataset.sk, sk = player.cls.skills[k];
      b.classList.toggle("locked", !(player.skillLv[k] || 0));
      b.innerHTML = `${skillArt(player.cls.id, k)}<span class="tc-cd"></span><em>${TC_LABEL[k]}</em>`;
      b.title = sk ? sk.name : "";
    }
  }
  for (const b of tcBtns) {
    const cd = player.cooldowns[b.dataset.sk] || 0, el = b.querySelector(".tc-cd");
    const txt = cd > 0.05 ? cd.toFixed(1) : "";
    if (el && el.textContent !== txt) { el.textContent = txt; el.style.display = txt ? "flex" : "none"; }
  }
  setText("tc-pts", player.skillPoints > 0 ? String(player.skillPoints) : "");
  setText("tc-hp-pots", String(player.hpPotions));
  setText("tc-mp-pots", String(player.mpPotions));
  setText("set-auto-hp", `Máu: ${player.autoHp ? player.autoHp + "%" : "Tắt"}`);
  setText("set-auto-mp", `Mana: ${player.autoMp ? player.autoMp + "%" : "Tắt"}`);
  hudEl("tc-f").classList.toggle("hot", hudEl("prompt-banner").style.display === "block");
  const m = document.getElementById("tc-mute").firstChild, icon = sfx.muted ? "🔇" : "🔊";
  if (m.nodeValue !== icon) m.nodeValue = icon;
}
if (IS_TOUCH) {
  game.moveBoost = 1.1; // hidden +10% walk speed on a phone (not shown in the stats)
  document.querySelector("#hud .floor-badge").after(document.getElementById("quest-track")); // quests sit beside the floor name
  document.documentElement.style.colorScheme = "dark"; // any gap the browser leaves around the page is dark, not white
  const zone = document.getElementById("tc-zone"), joy = document.getElementById("tc-joy"), knob = document.getElementById("tc-knob");
  const JR = 46; // how far the knob travels, px
  let joyId = null, ox = 0, oy = 0;
  const setMove = (x, y) => {
    game.pad.move = { x, y };
    if (Math.hypot(x, y) > 0.3) game.pad.lastMoveAng = Math.atan2(y, x);
  };
  const findTouch = (list) => { for (const t of list) if (t.identifier === joyId) return t; return null; };
  const moveKnob = (t) => {
    const dx = t.clientX - ox, dy = t.clientY - oy, len = Math.hypot(dx, dy);
    // full speed at 60% of the knob's travel, so a short push of the thumb already runs
    const k = Math.min(1, len / (JR * 0.6));
    if (len < 6) setMove(0, 0);
    else setMove((dx / len) * k, (dy / len) * k);
    const c = len > JR ? JR / len : 1;
    knob.style.transform = `translate(${dx * c}px, ${dy * c}px)`;
  };
  const joyEnd = (ev) => {
    if (joyId === null || !findTouch(ev.changedTouches)) return;
    ev.preventDefault();
    joyId = null;
    setMove(0, 0);
    knob.style.transform = "";
    joy.style.left = joy.style.top = "";
    joy.classList.remove("on");
  };
  zone.addEventListener("touchstart", (ev) => {
    ev.preventDefault();
    if (joyId !== null) return;
    const t = ev.changedTouches[0], r = zone.getBoundingClientRect();
    joyId = t.identifier;
    ox = Math.max(r.left + 58, Math.min(r.right - 58, t.clientX));
    oy = Math.max(r.top + 58, Math.min(r.bottom - 58, t.clientY));
    joy.style.left = `${ox - r.left}px`;
    joy.style.top = `${oy - r.top}px`;
    joy.classList.add("on");
    moveKnob(t);
  }, { passive: false });
  zone.addEventListener("touchmove", (ev) => {
    const t = findTouch(ev.changedTouches);
    if (!t) return;
    ev.preventDefault();
    moveKnob(t);
  }, { passive: false });
  zone.addEventListener("touchend", joyEnd, { passive: false });
  zone.addEventListener("touchcancel", joyEnd, { passive: false });

  for (const b of tcBtns) {
    const k = b.dataset.sk;
    b.addEventListener("touchstart", (ev) => {
      ev.preventDefault();
      b.classList.add("down");
      if (game.state !== "playing" || game.paused) return;
      if (k === "basic") game.pad.attack = true;
      game.useSkill(k);
    }, { passive: false });
    const up = (ev) => {
      ev.preventDefault();
      b.classList.remove("down");
      if (k === "basic") game.pad.attack = false;
    };
    b.addEventListener("touchend", up, { passive: false });
    b.addEventListener("touchcancel", up, { passive: false });
  }
  document.getElementById("tc-f").addEventListener("touchstart", (ev) => {
    ev.preventDefault();
    if (game.state === "playing" && !game.paused) game.interact();
  }, { passive: false });
  for (const [k, sel] of [["hp", ".orb-hp"], ["mp", ".orb-mp"]]) {
    document.querySelector(sel).addEventListener("touchstart", (ev) => {
      ev.preventDefault();
      if (game.state === "playing" && !game.paused) game.usePotion(k);
    }, { passive: false });
  }
  // Settings open or the "Về trại" question up: the game stands still
  let campAsking = false;
  const syncPause = () => { game.paused = campAsking || settingsModal.style.display === "block"; };
  new MutationObserver(syncPause).observe(settingsModal, { attributes: true, attributeFilter: ["style"] });
  async function askCamp() {
    if (game.state !== "playing" || game.paused || !game.floor || game.floor.floorNum === 0) return game.returnToCamp();
    game.pad.attack = false;
    game.pad.move = { x: 0, y: 0 };
    campAsking = true;
    syncPause();
    const yes = await askConfirm("Có muốn dịch chuyển tức thời về lửa trại?");
    campAsking = false;
    syncPause();
    if (yes) game.returnToCamp();
  }
  for (const b of document.querySelectorAll("#tc-top [data-click]")) {
    b.addEventListener("click", () => (b.dataset.click === "btn-camp" ? askCamp() : document.getElementById(b.dataset.click).click()));
  }
  document.getElementById("set-auto-hp").addEventListener("click", () => document.getElementById("btn-hp-auto").click());
  document.getElementById("set-auto-mp").addEventListener("click", () => document.getElementById("btn-mp-auto").click());
  document.getElementById("cs-skip").addEventListener("click", (ev) => {
    ev.stopPropagation();
    cutsceneInput("skip");
  });
  // Button names without keyboard keys ("Đóng [I / Esc]" → "Đóng")
  for (const el of document.querySelectorAll("[data-kb]")) {
    el.dataset.kb = el.dataset.kb.replace(/\s*\[[^\]]*\]\s*/g, " ").trim();
    if (!padMode) el.textContent = el.dataset.kb;
  }
  const hint = document.querySelector("#cutscene .cs-hint");
  hint.dataset.kb = hint.textContent = "Chạm màn hình: Tiếp";
  // Full screen and sideways when a hero is picked (Android; an iPhone needs "Thêm vào MH chính" for full screen)
  document.addEventListener("click", (ev) => {
    if (!ev.target.closest?.("[data-play]")) return;
    if (matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches) return;
    const el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: "hide" }).then(() => screen.orientation?.lock?.("landscape")).catch(() => {});
  }, true);
  // The phone's Back gesture closes a panel or asks to save and leave, instead of leaving the page
  history.pushState({ soa: 1 }, "");
  window.addEventListener("popstate", () => {
    if (window.__tvBack()) history.pushState({ soa: 1 }, "");
  });
}

// ---------- TV app: the remote's Back button ----------
// Close a modal first; in gameplay ask to return to class selection. Only the class menu lets the app ask to exit.
window.__tvBack = () => {
  if (cutsceneActive()) {
    cutsceneInput("skip");
    return true;
  }
  if (game.state === "dialog") {
    endBossDialog();
    return true;
  }
  const box = activeBox();
  if (box && box !== menuScreen) {
    closeBox(box);
    return true;
  }
  if (game.state === "playing" || game.state === "exit-confirm") {
    requestExitToMenu();
    return true;
  }
  return false;
};

// ---------- New version on GitHub: the game updates itself ----------
// version.txt changes with every update. The game reads it every minute and when the TV app comes back to the front;
// when it has changed, the game saves and reloads in camp or on the class menu (never in a dungeon or with a menu open),
// then carries on with the same hero.
let runningVersion = null, updatePending = false, updating = false;
async function checkForUpdate() {
  if (updatePending) return;
  try {
    const r = await fetch(`version.txt?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return;
    const v = (await r.text()).trim();
    if (runningVersion === null) runningVersion = v;
    else if (v && v !== runningVersion) updatePending = true;
  } catch { /* offline: try again later */ }
}
function safeToUpdate() {
  const box = activeBox();
  if (game.devTest) return false;
  if (box === menuScreen) return true;
  return !box && game.state === "playing" && game.floor && game.floor.floorNum === 0;
}
checkForUpdate();
setInterval(checkForUpdate, 60000);
document.addEventListener("visibilitychange", () => {
  if(game.devTest)game.devTest.lastFrame=0;
  if (document.visibilityState === "visible") checkForUpdate();
});
setInterval(() => {
  if (!updatePending || updating || !safeToUpdate()) return;
  updating = true;
  showToast("Có bản mới, đang cập nhật…", "#f4d27a");
  setTimeout(() => {
    if (game.player && game.state === "playing") {
      game.saveGame();
      try { sessionStorage.setItem("soa_resume", game.player.classId); } catch { /* storage unavailable */ }
    }
    location.reload();
  }, 1500);
}, 1000);
// Back from an update: same hero, straight into camp
try {
  const resume = sessionStorage.getItem("soa_resume");
  if (resume) {
    sessionStorage.removeItem("soa_resume");
    if (CLASSES[resume] && Game.saveInfo(resume)) startGame(resume, true);
  }
} catch { /* storage unavailable */ }
