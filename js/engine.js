"use strict";
/* ============ Core Simulation Engine, Pillars, Perfect Dodge, Chain Reactions & Draw Loop ============ */
const cv = $("game"), ctx = cv.getContext("2d");
const gcv = document.createElement("canvas"), gx = gcv.getContext("2d");

let W = 1680, H = 760;
let best = parseInt(load("ionhunter.night.best", "0"), 10) || 0;
let difficulty = load("ionhunter.night.diff", "normal"); if (!DIFFS[difficulty]) difficulty = "normal";
let sfxOn = load("ionhunter.night.sfx", "1") === "1";
let musicOn = load("ionhunter.night.music", "1") === "1";
let fxLevel = parseInt(load("ionhunter.night.fx", "2"), 10); if (fxLevel < 0 || fxLevel > 2) fxLevel = 2;
let hintsOn = load("ionhunter.night.hints", "1") === "1";
let autoAim = false, autoFire = false;
let discovered = {}; try { discovered = JSON.parse(load("ionhunter.night.found", "{}")) || {}; } catch (e) { discovered = {}; }
let totalKillsByType = {}; try { totalKillsByType = JSON.parse(load("ionhunter.night.kills", "{}")) || {}; } catch (e) { totalKillsByType = {}; }
let achieved = {}; try { achieved = JSON.parse(load("ionhunter.night.ach", "{}")) || {}; } catch (e) { achieved = {}; }
const isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;

let state = "menu";
let player = null, monsters = [], bullets = [], ebullets = [], particles = [], texts = [], pickups = [];
let logs = [], learned = new Set(), decals = [], dyingMonsters = [], fgDust = [], pillars = [];
let shockwaves = [], ambient = [], cards = [], skillFx = [], afterimages = [];
let banner = null, chapterCard = null, introT = 0, bossRef = null;
let wave = 0, waveInCh = 0, chapter = 0, endless = false, waveQueue = [], waveTotal = 0, spawnCd = 0, betweenWaves = false, waveClearTimer = 0;
let score = 0, kills = 0, shake = 0, camPunch = 0, flashAlpha = 0, flashColor = "#ffffff", muzzle = 0, tNow = 0;
let reagent = "alkali", unlocked = new Set(["alkali", "chloride"]), upOptions = [], pickedUpgrades = [];
let hitstop = 0, slowmo = 0, perfectT = 0, nextCrit = false, shotCounter = 0;
let combo = 0, comboT = 0, maxCombo = 0, guideT = 0, lowHpPulse = 0, footstepHalf = 0;
let skillCd = { q: 0, e: 0, r: 0, f: 0 }, shieldT = 0, flameT = 0, chainT = 0, skillCdMul = 1, dashCdMul = 1;
let energy = 0, ultCost = 100, energyGain = 1, overdriveT = 0, overdriveQueue = [], overdriveTick = 0, ultState = null;
let resonanceLog = [], frenzyT = 0, switchBoostT = 0, dashT = 0, dashCd = 0, dashVx = 0, dashVy = 0, hurtRegenT = 0, pierce = 0;
let stats = { shots: 0, hits: 0, skills: 0, ults: 0, dashes: 0, perfects: 0, reactions: 0, damage: 0, time: 0, killsByType: {} };
let camX = 840, camY = 380, pointerOnStage = false;

const keys = {};
const mouse = { x: W / 2, y: H / 2, down: false };
const stick = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
const aimStick = { active: false, firing: false, id: null, dx: 0, dy: 1, ox: 0, oy: 0 };
let firePointerId = null, lastMouseClient = null, fireBuffer = 0;

function curChapter() { return CHAPTERS[Math.min(chapter, CHAPTERS.length - 1)]; }
function isBossWave() { return waveInCh === 5 || (endless && wave % 5 === 0); }
function chapterTint() { return endless ? "#6ee0a8" : curChapter().tint; }
function wavePool() { return endless ? ION_KEYS : curChapter().pool; }
function effectiveWeak(m) { return (m && m.boss && m.type === "Al3" && m.amphoteric) ? ["chloride"] : IONS[m.type].weak; }
function effectiveLabel(m) { return (m && m.boss && m.type === "Al3" && m.amphoteric) ? "AlO₂⁻" : IONS[m.type].label; }
function uiPx(n) { return Math.round(n * (H < 500 ? 1.12 : 1)); }
function camZoom() {
  if (state === "menu") return 1;
  const base = H < 500 ? 1.38 : 1.24;
  if (ultState) {
    const e = ultState.elapsed;
    if (e < 1.15) return base + 0.18 * (1 - Math.pow(1 - clamp(e / 0.55, 0, 1), 3));
    if (e < 1.45) {
      const t = (e - 1.15) / 0.3;
      return base + 0.18 - 0.24 * Math.sin(t * Math.PI * 0.5);
    }
    const t = clamp((e - 1.45) / (ultState.dur - 1.45), 0, 1);
    return base - 0.06 * (1 - t);
  }
  return base;
}
function followCamOn() { return state !== "menu"; }
function clearWaveTimer() { if (waveClearTimer) { clearTimeout(waveClearTimer); waveClearTimer = 0; } }

function canvasToWorld(sx, sy) {
  if (!followCamOn()) return { x: sx, y: sy };
  const z = camZoom();
  return { x: camX + (sx - W / 2) / z, y: camY + (sy - H / 2) / z };
}
function worldToCanvas(wx, wy) {
  if (!followCamOn()) return { x: wx, y: wy };
  const z = camZoom();
  return { x: W / 2 + (wx - camX) * z, y: H / 2 + (wy - camY) * z };
}
function visibleWorldRect() {
  if (!followCamOn()) return { left: 0, top: 0, right: W, bot: H };
  const z = camZoom();
  return { left: camX - (W / 2) / z, top: camY - (H / 2) / z, right: camX + (W / 2) / z, bot: camY + (H / 2) / z };
}
function clampFollowCamera() {
  const z = camZoom(), hw = (W / 2) / z, hh = (H / 2) / z;
  camX = hw * 2 >= W ? W / 2 : clamp(camX, hw, W - hw);
  camY = hh * 2 >= H ? H / 2 : clamp(camY, hh, H - hh);
}
function snapFollowCamera() { camX = player ? player.x : W / 2; camY = player ? player.y : H / 2; clampFollowCamera(); }
function updateFollowCamera(dt) {
  if (!followCamOn() || !player) { camX = W / 2; camY = H / 2; return; }
  const tx = player.x + Math.cos(player.aim || 0) * 44 + clamp((player.vx || 0) / player.speed, -1, 1) * 32;
  const ty = player.y + Math.sin(player.aim || 0) * 30 + clamp((player.vy || 0) / player.speed, -1, 1) * 20;
  const k = 1 - Math.exp(-6.5 * dt);
  camX += (tx - camX) * k; camY += (ty - camY) * k; clampFollowCamera();
}
function applyFollowCamera() {
  if (!followCamOn()) return;
  const z = camZoom();
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-camX, -camY);
}

function buildPillars() {
  const fy = H * 0.58;
  pillars = [
    { x: W * 0.30, y: fy - H * 0.14, r: 28, pulse: 0, seed: 0.4 },
    { x: W * 0.70, y: fy - H * 0.14, r: 28, pulse: 0, seed: 1.9 },
    { x: W * 0.30, y: fy + H * 0.18, r: 28, pulse: 0, seed: 3.1 },
    { x: W * 0.70, y: fy + H * 0.18, r: 28, pulse: 0, seed: 4.7 }
  ];
}
function resolveCirclePillars(ent, pad) {
  for (const pl of pillars) {
    const dx = ent.x - pl.x, dy = ent.y - pl.y, d = Math.hypot(dx, dy);
    const minD = pl.r + (pad || ent.r);
    if (d < minD) {
      const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
      ent.x = pl.x + nx * minD; ent.y = pl.y + ny * minD;
    }
  }
}

function makeCape(x, y) {
  const arr = [];
  for (let i = 0; i < 7; i++) arr.push({ x, y: y + i * 7.2 });
  return arr;
}
function updateCape(p, dt) {
  if (!p.cape || p.cape.length < 7) p.cape = makeCape(p.x, p.y - 26);
  const backA = (p.aim || 0) + Math.PI;
  const anchorX = p.x + Math.cos(backA) * 6;
  const anchorY = p.y - 24 + Math.sin(backA) * 3;
  p.cape[0].x = anchorX; p.cape[0].y = anchorY;
  const segLen = 7.2;
  const liftUp = ultState ? -110 : 0;
  for (let i = 1; i < p.cape.length; i++) {
    const prev = p.cape[i - 1], cur = p.cape[i];
    const swirl = ultState ? Math.cos(tNow * 9 + i) * 68 : 0;
    cur.x += (-p.vx * 0.14 + Math.sin(tNow * 4.6 + i) * 18 + swirl) * dt;
    cur.y += (82 - p.vy * 0.09 + liftUp * (i / p.cape.length)) * dt;
    const dx = cur.x - prev.x, dy = cur.y - prev.y, d = Math.hypot(dx, dy) || 1;
    if (d > segLen) {
      cur.x = prev.x + (dx / d) * segLen;
      cur.y = prev.y + (dy / d) * segLen;
    }
  }
}
function makeScarf(x, y) {
  const arr = [];
  for (let i = 0; i < 6; i++) arr.push({ x: x - i * 5, y: y + i * 2.5 });
  return arr;
}
function updateScarf(p, dt) {
  if (!p.scarf || p.scarf.length < 6) p.scarf = makeScarf(p.x, p.y - 26);
  const backA = (p.aim || 0) + Math.PI;
  p.scarf[0].x = p.x + Math.cos(backA) * 4;
  p.scarf[0].y = p.y - 26 - (p.ultLift || 0) + Math.sin(backA) * 2;
  const segLen = 6.2;
  for (let i = 1; i < p.scarf.length; i++) {
    const prev = p.scarf[i - 1], cur = p.scarf[i];
    const flutter = Math.sin(tNow * (ultState ? 13 : 6.8) - i * 0.9) * (ultState ? 95 : 32);
    const updraft = ultState ? -95 : 22;
    cur.x += (-p.vx * 0.24 + Math.cos(backA) * 48 + flutter) * dt;
    cur.y += (-p.vy * 0.14 + updraft + Math.cos(tNow * 8 + i) * 18) * dt;
    const dx = cur.x - prev.x, dy = cur.y - prev.y, d = Math.hypot(dx, dy) || 1;
    if (d > segLen) {
      cur.x = prev.x + (dx / d) * segLen;
      cur.y = prev.y + (dy / d) * segLen;
    }
  }
}

function addText(x, y, t, color, size, life, crit) {
  const sz = size || 16;
  for (let i = 0; i < 8; i++) {
    if (!texts.some(o => Math.abs(o.x - x) < 46 && Math.abs(o.y - y) < sz + 8)) break;
    y -= sz + 6;
  }
  texts.push({ x, y, vy: crit ? -48 : -32, t, color: color || "#fff", size: sz, life: life || 1.0, max: life || 1.0, crit: !!crit });
}
function burst(x, y, color, n, power) {
  if (fxLevel === 0) n = Math.ceil(n * 0.35); else if (fxLevel === 1) n = Math.ceil(n * 0.65);
  const p = power || 1;
  for (let i = 0; i < n; i++) {
    if (particles.length >= (fxLevel === 0 ? 110 : fxLevel === 1 ? 240 : 380)) break;
    const a = rand(0, TAU), s = rand(60, 260) * p, ty = Math.random();
    const kind = ty < 0.25 ? "flake" : ty < 0.68 ? "spark" : "shard";
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60 * p, r: kind === "flake" ? rand(3, 6) : rand(1.6, 3.8), life: rand(0.4, 1.0), max: 1.0, color, kind, rot: rand(0, TAU), vr: rand(-8, 8) });
  }
}
function shock(x, y, color, maxR, life) { shockwaves.push({ x, y, r: 6, maxR, life, max: life, color }); }
function flash(color, a) { flashColor = color; flashAlpha = Math.max(flashAlpha, a); }
function addCard(eq, color) {
  const same = cards.find(c => c.eq === eq);
  if (same) { same.life = same.max; same.color = color; return; }
  if (cards.length >= 2) cards.shift();
  cards.push({ eq, color, life: 2.2, max: 2.2 });
}
function addEnergy(v) { energy = clamp(energy + v * energyGain, 0, ultCost); if (typeof syncSkillBar === "function") syncSkillBar(); }
function addLog(t, dim) { logs.unshift({ t, dim: !!dim }); if (logs.length > 6) logs.pop(); if (typeof renderLogs === "function") renderLogs(); }

function resetGame() {
  clearWaveTimer();
  const d = DIFFS[difficulty];
  player = {
    x: W / 2, y: H * 0.58, r: 16, hp: d.hp, maxHp: d.hp, hpGhost: d.hp,
    speed: 285, fireRate: 3.4, cd: 0, bulletSpeed: 540, invuln: 0, spread: 1, aim: 0,
    vx: 0, vy: 0, walk: 0, stride: 0, recoil: 0, hurtT: 0, cast: null, castT: 0, castMax: 0.4,
    splashMul: 1, quickTitrate: false, catalyst: false, echoShield: false, buffer: false,
    coprecipLv: 0, supersat: false, ultLift: 0,
    cape: makeCape(W / 2, H * 0.58 - 24), scarf: makeScarf(W / 2, H * 0.58 - 26)
  };
  monsters = []; bullets = []; ebullets = []; particles = []; texts = []; pickups = [];
  logs = []; decals = []; dyingMonsters = []; shockwaves = []; cards = []; skillFx = []; afterimages = [];
  pickedUpgrades = []; learned = new Set(); bossRef = null;
  banner = null; chapterCard = null; introT = 0; flashAlpha = 0; muzzle = 0;
  tNow = 0; hitstop = 0; slowmo = 0; perfectT = 0; nextCrit = false; shotCounter = 0;
  combo = 0; comboT = 0; maxCombo = 0; guideT = 4.2; lowHpPulse = 0; footstepHalf = 0;
  skillCd = { q: 0, e: 0, r: 0, f: 0 }; shieldT = 0; flameT = 0; chainT = 0; skillCdMul = 1; dashCdMul = 1;
  energy = 0; ultCost = 100; energyGain = 1; overdriveT = 0; overdriveQueue = []; overdriveTick = 0; ultState = null;
  resonanceLog = []; frenzyT = 0; switchBoostT = 0; dashT = 0; dashCd = 0; hurtRegenT = 0; pierce = 0;
  stats = { shots: 0, hits: 0, skills: 0, ults: 0, dashes: 0, perfects: 0, reactions: 0, damage: 0, time: 0, killsByType: {} };
  wave = 0; waveInCh = 0; chapter = 0; endless = false; waveQueue = []; waveTotal = 0; spawnCd = 0; betweenWaves = false;
  score = 0; kills = 0; shake = 0; camPunch = 0; reagent = "alkali"; unlocked = new Set(["alkali", "chloride"]);
  buildPillars();
  ambient = []; for (let i = 0; i < (fxLevel === 0 ? 28 : 68); i++) ambient.push({ x: rand(0, W), y: rand(0, H), r: rand(1, 2.8), v: rand(8, 22), a: rand(0.14, 0.42), ph: rand(0, TAU) });
  snapFollowCamera();
  $("ui-score").textContent = "0"; $("ui-chapter").textContent = "1 / 3";
  buildReagentBar(); buildSkillBar(); renderLogs(); syncSkillBar();
  nextWave();
}

function makeMonster(type, elite) {
  const base = IONS[type], d = DIFFS[difficulty];
  const side = Math.floor(Math.random() * 4);
  let x, y;
  if (side === 0) { x = rand(W * 0.16, W * 0.84); y = -34; }
  else if (side === 1) { x = W + 34; y = rand(H * 0.2, H * 0.8); }
  else if (side === 2) { x = rand(W * 0.16, W * 0.84); y = H + 34; }
  else { x = -34; y = rand(H * 0.2, H * 0.8); }
  const scale = (1 + Math.max(0, wave - 3) * 0.05) * d.spd;
  const avail = BEHAVIOR_KEYS.filter(k => wave >= BEHAVIORS[k].from);
  const behavior = avail[Math.floor(Math.random() * avail.length)];
  let affix = null;
  if (!elite && wave >= 4 && Math.random() < Math.min(0.42, 0.09 + wave * 0.025)) affix = AFFIX_KEYS[Math.floor(Math.random() * AFFIX_KEYS.length)];
  const m = {
    x, y, type, r: base.r, speed: base.speed * scale, hp: Math.ceil(base.hp * (1 + Math.max(0, wave - 3) * 0.06)), maxHp: 0, hpGhost: 0,
    elite: !!elite, flash: 0, rage: 0, shootCd: 1.3 + Math.random() * 1.4, seed: rand(0, TAU), boss: false, spawn: 0.48,
    kx: 0, ky: 0, stun: 0, burn: 0, burnT: 0, slowT: 0, behavior, affix, shield: 0, dashPhase: 0, dashT: 0.8,
    aimLock: 0, lockAng: 0, orbitDir: Math.random() < 0.5 ? 1 : -1, dead: false, hitT: 0, hitAng: 0, vx: 0, vy: 0, ox: x, oy: y, amphoteric: false, bossStep: 0
  };
  m.maxHp = m.hp; m.hpGhost = m.hp;
  if (elite) { m.r *= 1.34; m.hp *= 2; m.maxHp = m.hp; m.hpGhost = m.hp; m.speed *= 0.92; m.behavior = "chaser"; m.affix = null; }
  if (behavior === "shielder") m.shield = 2;
  if (affix === "armored") { m.hp += 2; m.maxHp = m.hp; }
  if (affix === "swift") m.speed *= 1.35;
  return m;
}

function nextWave() {
  wave++; waveInCh++;
  if (endless && waveInCh > 5) waveInCh = 1;
  $("ui-wave").textContent = wave;
  $("ui-chapter").textContent = endless ? "无尽" : (Math.min(chapter + 1, 3) + " / 3");
  if (UNLOCKS[wave] && !unlocked.has(UNLOCKS[wave])) {
    const k = UNLOCKS[wave]; unlocked.add(k);
    addText(player ? player.x : W / 2, (player ? player.y : H / 2) - 90, "新试剂解锁：" + REAGENTS[k].full, REAGENTS[k].color, 24, 2.4, true);
    addLog("解锁试剂 " + REAGENTS[k].full + " —— " + REAGENTS[k].desc, true);
    flash(REAGENTS[k].color, 0.2); AudioEngine.SFX.upgrade();
  }
  buildReagentBar();
  const boss = isBossWave();
  banner = { t: boss ? "母晶 · " + (endless ? "无尽核心" : curChapter().name.split(" · ")[1]) : "第 " + wave + " 批", life: 2.3, max: 2.3, boss };
  boss ? AudioEngine.SFX.boss() : AudioEngine.SFX.wave();
  if (boss) {
    const forms = wavePool(), bt = endless ? forms[Math.floor(Math.random() * forms.length)] : curChapter().boss;
    const m = makeMonster(bt, true);
    m.x = W / 2; m.y = H * 0.28;
    m.hp = m.maxHp = Math.ceil((34 + wave * 4.5) * (DIFFS[difficulty].mul > 1 ? 1.15 : 1));
    m.r = 48; m.speed = 48; m.boss = true; m.forms = forms; m.shootCd = 1.8; m.behavior = "chaser"; m.affix = null;
    monsters.push(m); bossRef = m; waveTotal = 1;
    shock(m.x, m.y, "#e86f60", 200, 0.9); burst(m.x, m.y, "#e86f60", 40, 1.4); flash("#e86f60", 0.25); shake = 12;
  } else {
    const count = Math.max(4, Math.round(Math.min(5 + wave, 16) * DIFFS[difficulty].count));
    waveQueue = []; waveTotal = count;
    for (let i = 0; i < count; i++) {
      const pool = wavePool(), t = pool[Math.floor(Math.random() * pool.length)];
      waveQueue.push({ type: t, elite: wave >= 6 && Math.random() < 0.2 });
    }
    spawnCd = 0.45;
  }
  betweenWaves = false;
  checkAch("wave10", wave >= 10);
}

function pickReagent(k) {
  if (!unlocked || !unlocked.has(k) || !REAGENTS[k]) return;
  const changed = reagent !== k;
  reagent = k; buildReagentBar(); AudioEngine.init(sfxOn, musicOn);
  AudioEngine.SFX.switchReagent(REAGENT_ORDER.indexOf(k));
  if (changed && player && state === "playing") {
    shock(player.x, player.y, REAGENTS[k].color, 76, 0.34);
    skillFx.push({ type: "reagentSwitch", x: player.x, y: player.y, life: 0.4, max: 0.4, color: REAGENTS[k].color });
    if (player.quickTitrate) switchBoostT = 1.8;
  }
}
function cycleReagent(dir) {
  const list = REAGENT_ORDER.filter(k => unlocked.has(k));
  if (list.length < 2) return;
  pickReagent(list[(list.indexOf(reagent) + (dir || 1) + list.length) % list.length]);
}

function triggerOverload(m) {
  if (!m || m.dead) return;
  stats.reactions++;
  checkAch("overload", true);
  AudioEngine.SFX.overload(m.x, W);
  shock(m.x, m.y, "#fb7185", 135, 0.52);
  shock(m.x, m.y, "#b89be0", 98, 0.42);
  burst(m.x, m.y, "#fbbf24", 26, 1.3);
  burst(m.x, m.y, "#b89be0", 20, 1.2);
  addText(m.x, m.y - m.r - 24, "热电超载!", "#fbbf24", 20, 1.2, true);
  addLog("连锁反应：焰色灼烧 + 电解链 触发【热电超载】！", true);
  addEnergy(10); shake = Math.max(shake, 10); hitstop = Math.max(hitstop, 0.055); camPunch = Math.max(camPunch, 0.55);
  m.burn = 0;
  monsters.slice().forEach(o => { if (!o.dead && dist(o, m) < 130) damageMonster(o, 4, "#fbbf24", true, { noOverload: true }); });
}

function castSkill(k) {
  if (state !== "playing" || !player || !SKILLS[k] || skillCd[k] > 0) return;
  const s = SKILLS[k]; skillCd[k] = s.cd * skillCdMul; stats.skills++;
  if (player.echoShield && player.hp < player.maxHp) { player.hp++; if (typeof syncVitalsBar === "function") syncVitalsBar(); addText(player.x, player.y - 46, "回响 +1", "#6ee0a8", 14, 0.9); }
  player.cast = k; player.castMax = k === "f" ? 0.6 : 0.5; player.castT = player.castMax;
  AudioEngine.init(sfxOn, musicOn); AudioEngine.SFX.skill(k);
  addCard(s.chem, s.color); addLog("术式·" + s.name, true);
  flash(s.color, 0.1); shake = Math.max(shake, 7); camPunch = Math.max(camPunch, 0.52); syncSkillBar();
  resonanceLog.push({ k, t: tNow }); resonanceLog = resonanceLog.filter(o => tNow - o.t < 2.5);
  const uniq = {}; resonanceLog.forEach(o => uniq[o.k] = 1);
  if (Object.keys(uniq).length >= 3) {
    resonanceLog = []; frenzyT = 4.2; addEnergy(25); AudioEngine.SFX.resonance(); checkAch("resonance", true);
    addText(player.x, player.y - 68, "晶格共振!", "#f0d8a2", 26, 1.5, true);
    shock(player.x, player.y, "#f0d8a2", 280, 0.78); flash("#f0d8a2", 0.22); burst(player.x, player.y, "#f0d8a2", 42, 1.25);
  }
  if (k === "q") {
    const R = 330;
    const drops = [];
    for (let i = 0; i < 72; i++) {
      const a = rand(0, TAU), dr = Math.sqrt(Math.random()) * R * 0.94;
      const dx = player.x + Math.cos(a) * dr, splashY = player.y + Math.sin(a) * dr * 0.62;
      drops.push({ x: dx, y: splashY - rand(90, 320), splashY, vy: rand(340, 560), life: rand(0.45, 1.15), r: rand(3.8, 6.8), spin: rand(0, 6) });
    }
    skillFx.push({ type: "rain", x: player.x, y: player.y, r: R, life: 1.55, max: 1.55, color: s.color, drops, ripples: [] });
    shock(player.x, player.y, s.color, R, 0.85); burst(player.x, player.y, s.color, 26, 1.1);
    monsters.slice().forEach(m => {
      if (dist(m, player) <= R) {
        if (!skillHits("q", m.type)) { addText(m.x, m.y - m.r - 20, skillBlockText("q", m.type), "#97a5ba", 12, 0.8); return; }
        const a = Math.atan2(m.y - player.y, m.x - player.x); m.kx += Math.cos(a) * 280; m.ky += Math.sin(a) * 280;
        damageMonster(m, 5, s.color, true);
        skillFx.push({ type: "splash", x: m.x, y: m.y, life: 0.72, max: 0.72, color: s.color });
      }
    });
    hitstop = Math.max(hitstop, 0.05);
  } else if (k === "e") {
    flameT = 1.4;
    const tongues = []; for (let i = 0; i < 24; i++) { const a = i * TAU / 24; tongues.push({ x: player.x + Math.cos(a) * 70, y: player.y + Math.sin(a) * 48, vx: Math.cos(a) * 55, vy: Math.sin(a) * 28 - 44, life: 1.1, max: 1.1, h: rand(46, 78) }); }
    skillFx.push({ type: "flame", x: player.x, y: player.y, r: 420, life: 1.95, max: 1.95, color: s.color, rot: rand(0, TAU), tongues });
    monsters.slice().forEach(m => {
      if (!skillHits("e", m.type)) { addText(m.x, m.y - m.r - 20, skillBlockText("e", m.type), "#97a5ba", 12, 0.72); return; }
      const fc = IONS[m.type].flameColor || "#fbbf24";
      if (m.stun > 0.05) triggerOverload(m);
      else { damageMonster(m, 5, fc, true, { noShock: true }); m.burn = 2.6; skillFx.push({ type: "ignite", x: m.x, y: m.y, life: 1.05, max: 1.05, color: fc }); }
    });
  } else if (k === "r") {
    const targets = monsters.filter(m => skillHits("r", m.type)).sort((a, b) => dist(a, player) - dist(b, player)).slice(0, 8);
    const nodes = [{ x: player.x, y: player.y }];
    if (!targets.length) addText(player.x, player.y - 54, "无导电离子", "#97a5ba", 13, 0.9);
    targets.forEach(m => {
      nodes.push({ x: m.x, y: m.y });
      if (m.burn > 0.05) triggerOverload(m);
      else { damageMonster(m, 5, "#b89be0", true); m.stun = 1.45; }
    });
    if (nodes.length === 1) for (let i = 0; i < 5; i++) { const a = i * TAU / 5; nodes.push({ x: player.x + Math.cos(a) * 115, y: player.y + Math.sin(a) * 78 }); }
    skillFx.push({ type: "chain", origin: { x: player.x, y: player.y }, nodes, life: 1.35, max: 1.35, color: s.color, seed: rand(0, 100) });
  } else {
    shieldT = 3.8;
    const parries = [];
    ebullets.forEach(b => {
      const a = Math.atan2(b.y - player.y, b.x - player.x);
      b.vx = Math.cos(a) * 320; b.vy = Math.sin(a) * 320; b.color = "#6ee0a8"; b.friendly = true;
      parries.push({ x: b.x, y: b.y });
      shock(b.x, b.y, "#6ee0a8", 32, 0.25);
    });
    skillFx.push({ type: "shield", x: player.x, y: player.y, life: 1.15, max: 1.15, color: s.color, parries });
    shock(player.x, player.y, s.color, 185, 0.78);
  }
  addEnergy(8);
}

function dash() {
  if (state !== "playing" || !player || dashCd > 0) return;
  let dx = stick.dx, dy = stick.dy;
  if (!dx && !dy) {
    if (keys["w"] || keys["arrowup"]) dy -= 1; if (keys["s"] || keys["arrowdown"]) dy += 1;
    if (keys["a"] || keys["arrowleft"]) dx -= 1; if (keys["d"] || keys["arrowright"]) dx += 1;
  }
  if (!dx && !dy) { dx = Math.cos(player.aim); dy = Math.sin(player.aim); }
  const l = Math.max(1, Math.hypot(dx, dy));
  dashVx = (dx / l) * player.speed * 3.7; dashVy = (dy / l) * player.speed * 3.7;
  dashT = 0.2; dashCd = 2.0 * dashCdMul; player.invuln = Math.max(player.invuln, 0.34);
  stats.dashes++; AudioEngine.init(sfxOn, musicOn);

  // Check Perfect Dodge (near miss against enemy bullet or lunging crystal!)
  const nearBullet = ebullets.some(b => !b.friendly && dist(b, player) < 58);
  const nearMon = monsters.some(m => !m.dead && dist(m, player) < m.r + 48);
  const isPerfect = nearBullet || nearMon;
  if (isPerfect) {
    perfectT = 1.6; nextCrit = true; slowmo = 0.26; player.cd = 0; stats.perfects++;
    addEnergy(16); AudioEngine.SFX.perfectDodge(); checkAch("perfect", true);
    addText(player.x, player.y - 58, "完美闪避!", "#fff4c0", 24, 1.25, true);
    shock(player.x, player.y, "#fff4c0", 145, 0.55); flash("#fff4c0", 0.16);
  } else AudioEngine.SFX.dash();

  burst(player.x, player.y, REAGENTS[reagent].color, 14, 1.0);
  skillFx.push({ type: "dash", x: player.x, y: player.y, vx: dashVx, vy: dashVy, life: isPerfect ? 0.75 : 0.48, max: isPerfect ? 0.75 : 0.48, color: isPerfect ? "#fff4c0" : REAGENTS[reagent].color, perfect: isPerfect });
  camPunch = Math.max(camPunch, 0.3); syncSkillBar();
}

function castOverdrive() {
  if (state !== "playing" || !player || energy < ultCost || ultState) return;
  energy = 0; stats.ults++; checkAch("ultimate", true);
  player.cast = "ult"; player.castMax = 2.35; player.castT = 2.35;
  player.invuln = Math.max(player.invuln, 2.7);
  AudioEngine.init(sfxOn, musicOn); AudioEngine.SFX.ultimate();

  const ox = player.x, oy = player.y;
  const targets = monsters.filter(m => !m.dead).map(m => ({ m, x: m.x, y: m.y, r: m.r, color: IONS[m.type].color, boss: !!m.boss }));
  // Guarantee dramatic orbital lattice symmetry even with few enemies on screen
  const padCount = Math.max(0, 6 - targets.length);
  for (let i = 0; i < padCount; i++) {
    const a = i * TAU / Math.max(1, padCount) + Math.PI / 6;
    targets.push({ m: null, x: ox + Math.cos(a) * 235, y: oy + Math.sin(a) * 145, r: 24, color: i % 2 ? "#6fd4e8" : "#f0d8a2", boss: false });
  }
  // Pre-seed 14 radial jagged screen-space crystal glass fracture cracks
  const sp = worldToCanvas(ox, oy - 48);
  const cracks = [];
  for (let i = 0; i < 14; i++) {
    const baseA = (i / 14) * TAU + rand(-0.14, 0.14);
    const pts = [{ x: sp.x, y: sp.y }];
    let cx = sp.x, cy = sp.y;
    for (let s = 1; s <= 7; s++) {
      const seg = rand(65, 165);
      const a = baseA + rand(-0.26, 0.26);
      cx += Math.cos(a) * seg; cy += Math.sin(a) * seg;
      pts.push({ x: cx, y: cy });
    }
    cracks.push(pts);
  }
  // Pre-seed 36 tumbling rainbow-refracting triangular crystal glass shards
  const shardColors = ["rgba(255,248,224,.78)", "rgba(111,212,232,.75)", "rgba(184,155,224,.74)", "rgba(240,216,162,.78)", "rgba(110,224,168,.72)"];
  const glassShards = [];
  for (let i = 0; i < 36; i++) {
    const a = rand(0, TAU), dist0 = rand(40, 260), spd = rand(320, 820);
    glassShards.push({
      x: sp.x + Math.cos(a) * dist0, y: sp.y + Math.sin(a) * dist0,
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - rand(40, 180),
      r: rand(9, 24), rot: rand(0, TAU), vr: rand(-9, 9),
      col: shardColors[i % shardColors.length]
    });
  }
  // Pre-seed 64 shimmering hexagonal precipitation snowflakes
  const snow = [];
  for (let i = 0; i < 64; i++) {
    snow.push({
      x: rand(ox - W * 0.55, ox + W * 0.55), y: rand(oy - H * 0.52, oy + H * 0.35),
      vx: rand(-22, 22), vy: rand(38, 108), r: rand(3.5, 9.5),
      rot: rand(0, TAU), vr: rand(-2.4, 2.4), a: rand(0.45, 0.95),
      col: i % 3 === 0 ? "#fff6dc" : i % 2 ? "#8fd0e0" : "#f0d8a2"
    });
  }
  ultState = { dur: 2.35, elapsed: 0, detonated: false, x: ox, y: oy, lockChimes: 0, beams: [], targets, cracks, glassShards, snow };
  overdriveT = 2.35; overdriveQueue = []; overdriveTick = 0;
  addCard("过量沉淀剂触发全域晶格崩解", "#f0d8a2");
  addLog("终极术式 · 晶格崩解！", true);
  flash("#f0d8a2", 0.22); shake = 12; camPunch = 0.65;
  syncSkillBar();
}

function updateUltimate(realDt) {
  if (!ultState || !player) return;
  ultState.elapsed += realDt;
  const e = ultState.elapsed;
  overdriveT = Math.max(0, ultState.dur - e);

  // Smooth hunter levitation arc
  if (e < 0.55) player.ultLift = 22 * (1 - Math.pow(1 - e / 0.55, 3));
  else if (e < 1.55) player.ultLift = 22 + Math.sin(tNow * 5) * 2.5;
  else player.ultLift = Math.max(0, 22 * (1 - clamp((e - 1.55) / 0.7, 0, 1)));

  // Phase 1-2: Vacuum enemy bullets inward & update lock-on tethers
  if (e < 1.15) {
    const singX = ultState.x, singY = ultState.y - 122;
    ebullets.forEach(b => {
      if (b.friendly) return;
      const dx = singX - b.x, dy = singY - b.y, d = Math.hypot(dx, dy) || 1;
      if (d < 36) { b.life = 0; burst(b.x, b.y, "#f0d8a2", 3, 0.5); }
      else { b.x += (dx / d) * 340 * realDt; b.y += (dy / d) * 340 * realDt; }
    });
    ultState.targets.forEach(tg => { if (tg.m && !tg.m.dead) { tg.x = tg.m.x; tg.y = tg.m.y; } });
    const chimeTimes = [0.58, 0.72, 0.86, 1.00];
    while (ultState.lockChimes < chimeTimes.length && e >= chimeTimes[ultState.lockChimes]) {
      AudioEngine.SFX.ultimateLock(ultState.lockChimes);
      ultState.lockChimes++;
    }
  }

  // Phase 3 Detonation at 1.15s
  if (e >= 1.15 && !ultState.detonated) {
    ultState.detonated = true;
    AudioEngine.SFX.ultimateDetonate();
    shake = 26; camPunch = 1.4; hitstop = 0.065;
    flash("#fffaf0", 0.35);
    ebullets.forEach(b => { if (!b.friendly) { burst(b.x, b.y, "#fff6dc", 4, 0.7); b.life = 0; } });
    overdriveQueue = monsters.slice().sort((a, b) => dist(a, player) - dist(b, player));
    overdriveTick = 0;
    shock(ultState.x, ultState.y, "#fff6dc", W * 0.72, 0.9);
    burst(ultState.x, ultState.y - 40, "#f0d8a2", 42, 1.5);
    // If no living enemies, fire sealing beams at orbital prism anchors for spectacle
    if (!overdriveQueue.length) {
      ultState.targets.forEach(tg => {
        ultState.beams.push({ x: tg.x, y: tg.y, color: tg.color, life: 0.78, max: 0.78, boss: false });
      });
    }
  }

  // Staggered monster executions + towering vertical sealing pillars
  if (ultState.detonated && overdriveQueue.length) {
    overdriveTick -= realDt;
    if (overdriveTick <= 0) {
      const m = overdriveQueue.shift();
      overdriveTick = 0.045;
      if (m && !m.dead) {
        ultState.beams.push({ x: m.x, y: m.y, color: IONS[m.type].color, life: 0.85, max: 0.85, boss: !!m.boss });
        damageMonster(m, 999, "#fffaf0", false, { noShock: true });
        shock(m.x, m.y, "#f0d8a2", m.boss ? 210 : 120, 0.55);
      }
    }
  }

  // Update beams, shattering glass shards & golden precipitation snow
  ultState.beams.forEach(bm => { bm.life -= realDt; });
  ultState.beams = ultState.beams.filter(bm => bm.life > 0);
  if (e >= 1.20) {
    ultState.glassShards.forEach(sh => {
      sh.x += sh.vx * realDt; sh.y += sh.vy * realDt;
      sh.vy += 680 * realDt; sh.rot += sh.vr * realDt;
    });
  }
  if (e >= 1.40) {
    ultState.snow.forEach(sn => {
      sn.x += sn.vx * realDt + Math.sin(tNow * 3 + sn.rot) * 14 * realDt;
      sn.y += sn.vy * realDt; sn.rot += sn.vr * realDt;
    });
  }

  if (e >= ultState.dur) {
    ultState = null; overdriveT = 0; overdriveQueue = [];
    player.ultLift = 0;
    frenzyT = Math.max(frenzyT, 2.0);
    addText(player.x, player.y - 64, "过饱和余辉 · 射速 ×2", "#f0d8a2", 18, 1.3, true);
  }
}

function shoot() {
  const a = player.aim, rData = REAGENTS[reagent], mp = Renderer.getHunterMuzzle(player, a);
  shotCounter++;
  const isCrit = nextCrit || (player.supersat && shotCounter % 4 === 0);
  nextCrit = false;
  muzzle = 0.2; player.recoil = 1;
  skillFx.push({ type: "muzzle", x: mp.x, y: mp.y, ang: a, life: 0.16, max: 0.16, color: isCrit ? "#fff4b8" : rData.color });
  if (fxLevel > 0) for (let i = 0; i < 8; i++) {
    const off = rand(-0.42, 0.42), sp = rand(95, 250);
    particles.push({ x: mp.x, y: mp.y, vx: Math.cos(a + off) * sp, vy: Math.sin(a + off) * sp, r: rand(1.8, 3.4), life: 0.34, max: 0.34, color: i % 2 ? rData.color : "#fffaf0", kind: "spark", rot: a + off, vr: 0 });
  }
  const n = player.spread;
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 0.12;
    bullets.push({
      x: mp.x, y: mp.y, px: mp.x, py: mp.y,
      vx: Math.cos(a + off) * player.bulletSpeed * rData.speedMul,
      vy: Math.sin(a + off) * player.bulletSpeed * rData.speedMul,
      r: reagent === "sulfate" ? 8 : 5.5,
      reagent, crit: isCrit, dmg: (1 + rData.bonusDmg) * (isCrit ? 2.2 : 1),
      splashR: rData.splashR * player.splashMul,
      pierce: pierce + rData.bonusPierce, life: 1.65, seed: rand(0, TAU), spin: rand(-3, 3)
    });
  }
  player.cd = 1 / (player.fireRate * rData.rateMul * (frenzyT > 0 ? 2 : 1) * (switchBoostT > 0 ? 1.38 : 1));
  stats.shots += n; AudioEngine.SFX.shoot(reagent, player.x, W, isCrit);
}

function damageMonster(m, dmg, color, fromSkill, opt) {
  if (!m || m.dead) return;
  opt = opt || {};
  if (m.shield > 0) {
    m.shield--; m.flash = 0.2;
    burst(m.x, m.y, "#b89be0", 12); shock(m.x, m.y, "#b89be0", 56, 0.34);
    addText(m.x, m.y - m.r - 14, "护盾 -1", "#c8b0ec", 13, 0.72);
    return;
  }
  const roundDmg = Math.max(1, Math.round(dmg));
  m.hp -= roundDmg; m.flash = 0.18; m.hitT = 0.34; m.hitAng = player ? Math.atan2(m.y - player.y, m.x - player.x) : 0;
  stats.damage += roundDmg;
  burst(m.x, m.y, color, opt.crit ? 18 : 11, opt.crit ? 1.25 : 1);
  if (!opt.noShock) shock(m.x, m.y, opt.crit ? "#fff4b8" : color, opt.crit ? 68 : 44, 0.3);
  addText(m.x + rand(-8, 8), m.y - m.r - 6, opt.crit ? `-${roundDmg}!` : `-${roundDmg}`, opt.crit ? "#fff4b8" : color, opt.crit ? 22 : (fromSkill ? 18 : 15), 0.75, opt.crit);
  shake = Math.max(shake, opt.crit ? 6 : (fromSkill ? 5 : 2.8));
  if (fromSkill) addEnergy(0.7);
  if (m.hp <= 0) killMonster(m);
  else if (m.boss) {
    const seg = Math.ceil(m.maxHp / 4);
    if (m.hp % seg === 0) {
      if (m.type === "Al3") {
        m.amphoteric = !m.amphoteric;
        const msg = m.amphoteric ? "两性转相：AlO₂⁻（改用盐酸）" : "两性回相：Al³⁺（改用碱液）";
        addText(m.x, m.y - m.r - 26, msg, m.amphoteric ? "#e4eef2" : "#c8b0ec", 18, 1.8, true);
        addLog("母晶触发两性转相：" + msg, true);
        shock(m.x, m.y, m.amphoteric ? "#e4eef2" : "#ac90e0", 160, 0.65); flash("#b89be0", 0.16);
      } else {
        const idx = Math.floor((m.maxHp - m.hp) / seg) % m.forms.length, nt = m.forms[idx];
        if (nt !== m.type) {
          m.type = nt; m.amphoteric = false;
          addText(m.x, m.y - m.r - 24, "晶面蜕变：" + IONS[nt].label, "#e86f60", 20, 1.6, true);
          shock(m.x, m.y, IONS[nt].color, 130, 0.6); flash(IONS[nt].color, 0.14);
        }
      }
    }
  }
}

function hitMonster(m, b) {
  const weak = effectiveWeak(m);
  if (weak.includes(b.reagent)) {
    stats.hits++;
    if (player.catalyst) { m.slowT = 1.6; addEnergy(1.2); }
    const ang = Math.atan2(b.vy, b.vx); m.kx += Math.cos(ang) * 84; m.ky += Math.sin(ang) * 84;
    AudioEngine.SFX.hit(b.x, W, b.crit);
    skillFx.push({ type: "impact", x: b.x, y: b.y, life: 0.28, max: 0.28, color: b.crit ? "#fff4b8" : REAGENTS[b.reagent].color, ang });
    damageMonster(m, b.dmg, REAGENTS[b.reagent].color, false, { crit: b.crit });
    if (b.splashR > 0) {
      shock(b.x, b.y, REAGENTS[b.reagent].color, b.splashR, 0.28);
      monsters.forEach(o => { if (o !== m && !o.dead && dist(o, b) <= b.splashR && effectiveWeak(o).includes(b.reagent)) damageMonster(o, 1, REAGENTS[b.reagent].color, false, { noShock: true }); });
    }
    hitstop = Math.max(hitstop, b.crit ? 0.045 : 0.024); addEnergy(1.5);
  } else {
    addText(m.x, m.y - m.r - 10, "不反应 · 用" + REAGENTS[weak[0]].name, "#f0d8a2", 13, 0.85);
    m.rage = 0.7; shock(b.x, b.y, "#97a5ba", 20, 0.2); AudioEngine.SFX.wrong(b.x, W); combo = 0; comboT = 0;
  }
}

function killMonster(m) {
  if (m.dead) return;
  m.dead = true; kills++; const ion = IONS[m.type], c = m.boss && m.type === "Al3" && m.amphoteric ? "#e4eef2" : ion.color;
  stats.killsByType[m.type] = (stats.killsByType[m.type] || 0) + 1;
  totalKillsByType[m.type] = (totalKillsByType[m.type] || 0) + 1;
  save("ionhunter.night.kills", JSON.stringify(totalKillsByType));
  combo++; comboT = 2.6; if (combo > maxCombo) maxCombo = combo;
  if (combo === 10) checkAch("combo10", true); if (combo === 25) checkAch("combo25", true);
  const gain = Math.round((m.boss ? 1800 : ion.score * (m.elite ? 3 : 1)) * (1 + Math.min(combo, 30) * 0.04) * DIFFS[difficulty].mul * (endless ? 1.25 : 1));
  score += gain; $("ui-score").textContent = score;
  burst(m.x, m.y, c, m.boss ? 90 : 32, m.boss ? 1.45 : 1.1);
  shock(m.x, m.y, c, m.boss ? 280 : 112, m.boss ? 0.85 : 0.48);
  const flecks = []; for (let i = 0; i < (m.boss ? 12 : 6); i++) flecks.push({ a: rand(0, TAU), d: rand(0.2, 0.88), r: rand(2, 5) });
  decals.push({ x: m.x, y: m.y + m.r * 0.5, r: m.boss ? 68 : Math.max(24, m.r * 1.4), color: ion.precipColor || c, life: 4.8, max: 4.8, flecks });
  if (decals.length > 26) decals.shift();
  const shards = [], sc = (m.r) * (m.boss ? 1.56 : 1.32), sn = m.boss ? 12 : 7;
  for (let i = 0; i < sn; i++) { const a = i * TAU / sn + rand(-0.2, 0.2), sp = rand(95, m.boss ? 290 : 200); shards.push({ x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.75 - rand(40, 120), rot: rand(0, TAU), vr: rand(-11, 11), r: rand(5, m.boss ? 14 : 9) }); }
  dyingMonsters.push({ x: m.x, y: m.y, color: c, scale: sc, boss: !!m.boss, life: m.boss ? 0.9 : 0.46, max: m.boss ? 0.9 : 0.46, shards });

  addText(m.x, m.y, "+" + gain, "#6ee0a8", m.boss ? 32 : 18, 1.15, m.boss);
  flash(c, m.boss ? 0.34 : 0.1); AudioEngine.SFX.kill(combo, m.x, W, m.boss);
  camPunch = Math.max(camPunch, m.boss ? 0.95 : 0.32); addEnergy(m.boss ? 20 : 6.5);
  hitstop = Math.max(hitstop, m.boss ? 0.095 : 0.032);

  // Chain Reaction: 共沉淀爆破!
  const copR = (92) * (player.coprecipLv ? 1 + player.coprecipLv * 0.8 : 1);
  const copDmg = 1 + (player.coprecipLv || 0) * 2;
  let chained = false;
  monsters.forEach(o => {
    if (!o.dead && o !== m && dist(o, m) < copR && effectiveWeak(o).includes(effectiveWeak(m)[0])) {
      damageMonster(o, copDmg, c, true, { noShock: true }); chained = true;
    }
  });
  if (chained) { AudioEngine.SFX.coprecip(m.x, W); addText(m.x, m.y - 36, "共沉淀", c, 14, 0.85); stats.reactions++; }

  if (m.affix === "volatile") {
    for (let i = 0; i < 10; i++) { const a = rand(0, TAU); ebullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * 175, vy: Math.sin(a) * 175, r: 6.5, life: 3.2, color: "#e86f60" }); }
  }
  if (m.behavior === "splitter" && !m.boss && m.r > 12) {
    for (let i = 0; i < 2; i++) {
      const s = makeMonster(m.type, false); s.x = m.x + rand(-16, 16); s.y = m.y + rand(-16, 16); s.r = m.r * 0.68; s.hp = s.maxHp = 1;
      s.behavior = "chaser"; s.affix = null; s.shield = 0; s.spawn = 0.22; s.speed *= 1.15; monsters.push(s);
    }
  }
  if (m.boss) { slowmo = 0.58; ebullets = []; checkAch("boss", true); addLog("母晶归柜！", true); }
  else { addLog(ion.eq); learned.add(ion.eq); addCard(ion.eq, c); if (Math.random() < 0.12 && player.hp < player.maxHp) pickups.push({ x: m.x, y: m.y, r: 12, life: 12 }); }
  if (!discovered[m.type]) {
    discovered[m.type] = true; save("ionhunter.night.found", JSON.stringify(discovered));
    addText(m.x, m.y - m.r - 32, "图谱点亮 · " + ion.label, "#f0d8a2", 16, 1.8, true);
    updateFound(); checkAch("all", ION_KEYS.every(k => discovered[k]));
  }
  checkAch("first", true);
}

function hurtPlayer() {
  if (!player || player.invuln > 0 || shieldT > 0 || dashT > 0) return;
  player.hp--; player.invuln = 1.25; player.hurtT = 0.36; shake = 14; combo = 0; comboT = 0; hurtRegenT = 3;
  if (typeof syncVitalsBar === "function") syncVitalsBar();
  burst(player.x, player.y, "#e86f60", 28); shock(player.x, player.y, "#e86f60", 130, 0.5); flash("#e86f60", 0.26);
  AudioEngine.SFX.hurt(); addText(player.x, player.y - 54, "护盾 -1", "#e86f60", 17, 0.9, true); camPunch = Math.max(camPunch, 0.45);
  if (player.hp <= 2) { lowHpPulse = 1.2; AudioEngine.SFX.low(); }
  if (player.hp <= 0) gameOver();
}
function rankLetter() { return score >= 20000 ? ["S+", "馆长"] : score >= 12000 ? ["S", "主任"] : score >= 7000 ? ["A", "研究员"] : score >= 3500 ? ["B", "分析员"] : score >= 1500 ? ["C", "助理"] : ["D", "见习"]; }
function liveRank() { const v = combo * 180 + score * 0.6; return v >= 9000 ? "馆长" : v >= 5500 ? "主任" : v >= 3000 ? "研究员" : v >= 1600 ? "分析员" : v >= 700 ? "助理" : v >= 250 ? "见习" : "旁听"; }

function victory() {
  state = "victory"; AudioEngine.SFX.victory(); flash("#f0d8a2", 0.38); checkAch("clear", true);
  if (score > best) { best = score; save("ionhunter.night.best", String(best)); } $("ui-best").textContent = best;
  const [ltr, ttl] = rankLetter(); $("victory-rank").textContent = ltr; $("victory-title").textContent = ttl;
  $("victory-sub").textContent = `三厅封存完毕 · 用时 ${Math.round(stats.time)}s · 完美闪避 ${stats.perfects} 次`;
  buildStatBox("victory-stats"); $("ov-victory").classList.remove("hidden"); $("stage").classList.remove("playing-cursor");
}
function gameOver() {
  state = "over"; AudioEngine.SFX.over();
  if (score > best) { best = score; save("ionhunter.night.best", String(best)); } $("ui-best").textContent = best;
  const [ltr, ttl] = rankLetter(); $("over-rank").textContent = ltr; $("over-rank-name").textContent = ttl;
  const stCount = ltr === "S+" || ltr === "S" ? 5 : ltr === "A" ? 4 : ltr === "B" ? 3 : ltr === "C" ? 2 : 1;
  $("over-stars").textContent = "★★★★★".slice(0, stCount) + "☆☆☆☆☆".slice(0, 5 - stCount);
  $("over-sub").textContent = score >= best && score > 0 ? "新馆藏纪录！反应与闪避节奏愈发炉火纯青" : "依托防弹晶柱规避弹幕，留意完美闪避与连锁反应";
  buildStatBox("over-stats");
  const arr = Array.from(learned), box = $("over-learned"); box.textContent = "";
  const head = document.createElement("b"); head.textContent = "本局写下的反应式："; box.appendChild(head);
  if (!arr.length) { const d = document.createElement("div"); d.textContent = "暂无有效封存。下局用 1 碱液击蓝晶 Cu²⁺，2 盐酸击银晶 Ag⁺。"; box.appendChild(d); }
  else arr.forEach(t => { const d = document.createElement("div"); d.textContent = t; box.appendChild(d); });
  $("ov-over").classList.remove("hidden"); $("stage").classList.remove("playing-cursor");
}
function onWaveClear() {
  if (!endless && chapter === CHAPTERS.length - 1 && waveInCh === 5) { victory(); return; }
  if (!endless && waveInCh === 5) {
    chapter++; waveInCh = 0; state = "intro"; introT = 2.6;
    const c = curChapter(); chapterCard = { name: c.name, en: c.en, tint: c.tint, mech: c.mech, life: 2.6, max: 2.6 };
    ebullets = []; bullets = []; AudioEngine.SFX.chapter(); flash(c.tint, 0.22); return;
  }
  showUpgrade();
}

function enemyVolley(m, a) {
  const c = m.boss && m.type === "Al3" && m.amphoteric ? "#e4eef2" : IONS[m.type].color;
  const add = (ang, sp, r, life) => ebullets.push({ x: m.x, y: m.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r, life, color: c });
  switch (m.type) {
    case "Cu2": for (let i = -1; i <= 1; i++) add(a + i * 0.22, 165, 6.5, 4.2); break;
    case "Fe3": add(a, 118, 11, 4.4); add(a - 0.3, 102, 8, 4.0); add(a + 0.3, 102, 8, 4.0); break;
    case "Fe2": for (let i = -1; i <= 1; i++) add(a + i * 0.16, 195, 5.5, 3.8); break;
    case "Mg2": add(a, 290, 5.5, 3.5); break;
    case "Ca2": for (let i = -1; i <= 1; i++) add(a + i * 0.28, 215, 6.5, 3.8); break;
    case "Ba2": add(a, 98, 13, 5.5); break;
    case "Ag": add(a - 0.45, 180, 7.5, 4.0); add(a + 0.45, 180, 7.5, 4.0); break;
    case "Al3": add(a - 0.08, 250, 5.5, 3.6); add(a + 0.08, 250, 5.5, 3.6); break;
    default: add(a, 185, 6.5, 4.0);
  }
  shock(m.x, m.y, c, 36, 0.28);
}

function updateControls(dt) {
  if (!player) return;
  tNow += dt; stats.time += dt;
  // Aim
  let want = player.aim || 0;
  if (aimStick.firing) want = Math.atan2(aimStick.dy, aimStick.dx);
  else if (autoAim) {
    let bestM = null, bd = 1e9; monsters.forEach(m => { if (!m.dead) { const d = dist(m, player); if (d < bd) { bd = d; bestM = m; } } });
    if (bestM) want = Math.atan2(bestM.y - player.y, bestM.x - player.x);
  } else {
    const dx = mouse.x - player.x, dy = mouse.y - player.y;
    if (dx * dx + dy * dy > 100) want = Math.atan2(dy, dx);
  }
  let da = want - player.aim; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
  player.aim += da * (1 - Math.exp(-24 * dt));

  let dx = 0, dy = 0;
  if (keys["w"] || keys["arrowup"]) dy -= 1; if (keys["s"] || keys["arrowdown"]) dy += 1;
  if (keys["a"] || keys["arrowleft"]) dx -= 1; if (keys["d"] || keys["arrowright"]) dx += 1;
  dx += stick.dx; dy += stick.dy;
  let wx = 0, wy = 0;
  if (dx || dy) { const l = Math.hypot(dx, dy), mag = Math.min(1, l); wx = (dx / l) * mag * player.speed; wy = (dy / l) * mag * player.speed; }
  if (dashT > 0) {
    dashT -= dt; player.vx = dashVx; player.vy = dashVy;
    afterimages.push({ x: player.x, y: player.y, life: 0.26, max: 0.26, p: { ...player, cape: null, scarf: null } });
  } else {
    const rate = (wx || wy) ? 3400 : 4000;
    const step = rate * dt;
    player.vx += clamp(wx - player.vx, -step, step);
    player.vy += clamp(wy - player.vy, -step, step);
  }
  player.x += player.vx * dt; player.y += player.vy * dt;
  resolveCirclePillars(player, player.r + 4);
  // Elliptical marble hall boundary clamp so hunter stays inside brass rim
  {
    const cx = W / 2, cy = H * 0.58, rx = W * 0.465, ry = H * 0.355;
    const nx = (player.x - cx) / rx, ny = (player.y - cy) / ry;
    const nd = Math.hypot(nx, ny);
    if (nd > 1) { player.x = cx + (nx / nd) * rx; player.y = cy + (ny / nd) * ry; }
  }

  const spd = Math.hypot(player.vx, player.vy);
  player.walk += (Math.min(1, spd / player.speed) - player.walk) * (1 - Math.exp(-10 * dt));
  player.stride += dt * (player.walk > 0.08 ? 8.2 + player.walk * 5.2 : 1.5);
  const half = Math.floor(player.stride / Math.PI);
  if (player.walk > 0.24 && dashT <= 0 && !ultState && half !== footstepHalf) {
    footstepHalf = half;
    if (fxLevel > 0) for (let i = 0; i < 3; i++) particles.push({ x: player.x + rand(-10, 10), y: player.y + 22, vx: rand(-38, 38), vy: rand(-24, -6), r: rand(1.8, 3.2), life: 0.34, max: 0.34, color: i ? REAGENTS[reagent].color : "#f4ebd9", kind: "mote", rot: 0, vr: 0 });
    shock(player.x, player.y + 22, "#c9a86a", 18, 0.2);
  }
  updateCape(player, dt);
  updateScarf(player, dt);
  if (player.castT > 0) { player.castT = Math.max(0, player.castT - dt); if (player.castT <= 0) player.cast = null; }
  player.hurtT = Math.max(0, player.hurtT - dt);
  player.recoil = Math.max(0, player.recoil - dt * 6.5);
  player.cd -= dt; player.invuln -= dt; muzzle = Math.max(0, muzzle - dt); fireBuffer = Math.max(0, fireBuffer - dt);
  updateFollowCamera(dt);
  if (lastMouseClient && !aimStick.active) { const p = canvasPos(lastMouseClient); mouse.x = p.x; mouse.y = p.y; }
  if ((mouse.down || autoFire || aimStick.firing || fireBuffer > 0) && player.cd <= 0) { shoot(); fireBuffer = 0; }
}

function update(dt) {
  let cdCh = false;
  SKILL_ORDER.forEach(k => { if (skillCd[k] > 0) { skillCd[k] = Math.max(0, skillCd[k] - dt); cdCh = true; } });
  if (dashCd > 0) { dashCd = Math.max(0, dashCd - dt); cdCh = true; }
  if (cdCh) syncSkillBar();
  shieldT = Math.max(0, shieldT - dt); flameT = Math.max(0, flameT - dt); chainT = Math.max(0, chainT - dt);
  frenzyT = Math.max(0, frenzyT - dt); switchBoostT = Math.max(0, switchBoostT - dt); perfectT = Math.max(0, perfectT - dt);
  pillars.forEach(pl => { pl.pulse = Math.max(0, pl.pulse - dt * 2.5); });
  if (hurtRegenT > 0) { hurtRegenT -= dt; if (hurtRegenT <= 0 && player.buffer) { player.hp = Math.min(player.maxHp, player.hp + 1); if (typeof syncVitalsBar === "function") syncVitalsBar(); addText(player.x, player.y - 36, "缓冲 +1", "#6ee0a8", 15, 0.9); AudioEngine.SFX.pick(); } }
  // Smooth damage-ghost decay for player HP
  if (player.hpGhost === undefined) player.hpGhost = player.hp;
  if (player.hpGhost > player.hp) player.hpGhost = Math.max(player.hp, player.hpGhost - dt * 2.6);
  else if (player.hpGhost < player.hp) player.hpGhost = player.hp;
  if (waveQueue.length && overdriveT <= 0 && !ultState) {
    spawnCd -= dt;
    if (spawnCd <= 0) {
      const q = waveQueue.shift(), m = makeMonster(q.type, q.elite); monsters.push(m);
      shock(m.x, m.y, IONS[m.type].color, 44, 0.4);
      spawnCd = Math.max(0.32, 1.0 - wave * 0.035) / DIFFS[difficulty].count;
    }
  }
  monsters.forEach(m => {
    m.ox = m.x; m.oy = m.y; m.flash -= dt; m.rage -= dt; m.spawn = Math.max(0, m.spawn - dt); m.hitT = Math.max(0, m.hitT - dt);
    if (m.hpGhost === undefined) m.hpGhost = m.hp;
    if (m.hpGhost > m.hp) m.hpGhost = Math.max(m.hp, m.hpGhost - Math.max(1.8, m.maxHp * 0.45) * dt);
    if (m.stun > 0) m.stun -= dt; if (m.slowT > 0) m.slowT -= dt;
    if (m.burn > 0) {
      if (fxLevel > 0 && Math.random() < 0.45) particles.push({ x: m.x + rand(-8, 8), y: m.y + rand(-6, 6), vx: rand(-16, 16), vy: rand(-55, -18), r: rand(1.6, 3.2), life: 0.36, max: 0.36, color: IONS[m.type].flameColor, kind: "ember", rot: 0, vr: 0 });
      m.burn -= dt; m.burnT -= dt; if (m.burnT <= 0) { m.burnT = 0.35; damageMonster(m, 1, IONS[m.type].flameColor, true, { noShock: true }); }
    }
    if (m.dead || overdriveT > 0) return;
    if (m.affix === "regen" && m.hp < m.maxHp) { m.regenT = (m.regenT || 0) - dt; if (m.regenT <= 0) { m.regenT = 2.4; m.hp = Math.min(m.maxHp, m.hp + 1); } }
    const a = Math.atan2(player.y - m.y, player.x - m.x);
    const sp = m.speed * (m.rage > 0 ? 1.65 : 1) * (m.spawn > 0 ? 0.35 : 1) * (m.stun > 0 ? 0 : 1) * (m.slowT > 0 ? 0.7 : 1);
    if (m.boss) {
      const d = dist(m, player), dir = d > 210 ? 1 : -0.6;
      m.x += Math.cos(a) * sp * dir * dt + Math.cos(a + Math.PI / 2) * sp * 0.55 * dt;
      m.y += Math.sin(a) * sp * dir * dt + Math.sin(a + Math.PI / 2) * sp * 0.55 * dt;
      m.shootCd -= dt;
      if (m.shootCd <= 0) {
        m.bossStep++; const col = m.type === "Al3" && m.amphoteric ? "#e4eef2" : IONS[m.type].color;
        if (m.type === "Cu2") {
          if (m.bossStep % 2 === 0) for (let i = 0; i < 12; i++) { const ang = tNow * 0.6 + i * TAU / 12; ebullets.push({ x: m.x, y: m.y, vx: Math.cos(ang) * 150, vy: Math.sin(ang) * 150, r: 7, life: 5, color: col }); }
          else for (let i = -2; i <= 2; i++) { const ang = a + i * 0.18; ebullets.push({ x: m.x, y: m.y, vx: Math.cos(ang) * 200, vy: Math.sin(ang) * 200, r: 6.5, life: 4.5, color: col }); }
        } else if (m.type === "Fe3") {
          for (let i = -1; i <= 1; i++) { const ang = a + i * 0.32; ebullets.push({ x: m.x, y: m.y, vx: Math.cos(ang) * 120, vy: Math.sin(ang) * 120, r: 10.5, life: 5, color: "#e5b056" }); }
          for (let i = 0; i < 10; i++) { const ang = m.bossStep * 0.35 + i * TAU / 10; ebullets.push({ x: m.x, y: m.y, vx: Math.cos(ang) * 190, vy: Math.sin(ang) * 190, r: 5.5, life: 4.2, color: "#e86f60" }); }
        } else {
          for (let i = 0; i < 8; i++) {
            const ang1 = m.bossStep * 0.42 + i * TAU / 8, ang2 = -m.bossStep * 0.42 + i * TAU / 8;
            ebullets.push({ x: m.x, y: m.y, vx: Math.cos(ang1) * 160, vy: Math.sin(ang1) * 160, r: 6.5, life: 4.8, color: col });
            if (i % 2 === 0) ebullets.push({ x: m.x, y: m.y, vx: Math.cos(ang2) * 215, vy: Math.sin(ang2) * 215, r: 5.5, life: 4.0, color: "#ebb866" });
          }
          enemyVolley(m, a);
        }
        shock(m.x, m.y, col, 96, 0.45); m.shootCd = Math.max(1.25, 2.35 - wave * 0.03);
      }
    } else if (m.behavior === "orbiter") {
      const d = dist(m, player), dir = d > 165 ? 1 : -0.8;
      m.x += Math.cos(a) * sp * dir * dt + Math.cos(a + Math.PI / 2) * sp * 0.9 * dt * m.orbitDir;
      m.y += Math.sin(a) * sp * dir * dt + Math.sin(a + Math.PI / 2) * sp * 0.9 * dt * m.orbitDir;
      m.shootCd -= dt; if (m.shootCd <= 0) { enemyVolley(m, a); m.shootCd = 2.4 + rand(0, 1.0); }
    } else if (m.behavior === "sniper") {
      const d = dist(m, player), dir = d > 270 ? 1 : -0.7;
      if (m.aimLock <= 0) { m.x += Math.cos(a) * sp * dir * dt; m.y += Math.sin(a) * sp * dir * dt; m.shootCd -= dt; }
      if (m.shootCd <= 0 && m.aimLock <= 0) { m.aimLock = 0.72; m.lockAng = a; }
      if (m.aimLock > 0) { m.aimLock -= dt; m.lockAng = a; if (m.aimLock <= 0) { enemyVolley(m, m.lockAng); m.shootCd = 2.6; } }
    } else if (m.behavior === "dasher") {
      m.dashT -= dt;
      if (m.dashT <= 0) {
        if (m.dashPhase === 0) { m.dashPhase = 1; m.dashT = 0.65; }
        else { m.dashPhase = 0; m.dashT = 0.6; m.kx += Math.cos(a) * sp * 2.8; m.ky += Math.sin(a) * sp * 2.8; shock(m.x, m.y, "#e86f60", 48, 0.34); }
      }
      if (m.dashPhase === 0) { m.x += Math.cos(a) * sp * dt; m.y += Math.sin(a) * sp * dt; }
    } else { m.x += Math.cos(a) * sp * dt; m.y += Math.sin(a) * sp * dt; }
    m.x += m.kx * dt; m.y += m.ky * dt; m.kx *= 0.86; m.ky *= 0.86;
    resolveCirclePillars(m, m.r + 2);
    m.vx = (m.x - m.ox) / Math.max(dt, 1 / 120); m.vy = (m.y - m.oy) / Math.max(dt, 1 / 120);
    if (dist(m, player) < m.r + player.r - 3) hurtPlayer();
  });
  bullets.forEach(b => {
    b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (fxLevel > 0 && Math.random() < 0.6) particles.push({ x: b.x, y: b.y, vx: -b.vx * 0.05 + rand(-12, 12), vy: -b.vy * 0.05 + rand(-12, 12), r: rand(1.4, 2.6), life: 0.24, max: 0.24, color: b.crit ? "#fff4b8" : REAGENTS[b.reagent].color, kind: "spark", rot: Math.atan2(b.vy, b.vx), vr: 0 });
    if (b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) b.life = 0;
    if (b.life <= 0) return;
    for (const m of monsters) {
      if (m.dead) continue;
      if (dist(b, m) < m.r + b.r) { hitMonster(m, b); if (b.pierce > 0) b.pierce--; else b.life = 0; break; }
    }
  });
  bullets = bullets.filter(b => b.life > 0);
  ebullets.forEach(b => {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) b.life = 0;
    // Deflector Pillars block enemy projectiles!
    if (!b.friendly && b.life > 0) {
      for (const pl of pillars) {
        if (dist(b, pl) < pl.r + b.r) {
          b.life = 0; pl.pulse = 1;
          burst(b.x, b.y, chapterTint(), 6, 0.7);
          AudioEngine.SFX.pillarBlock(b.x, W); break;
        }
      }
    }
    if (b.life > 0 && b.friendly) {
      for (const m of monsters) { if (!m.dead && dist(b, m) < m.r + b.r) { b.life = 0; damageMonster(m, 2, "#6ee0a8", false); break; } }
    } else if (b.life > 0 && dist(b, player) < b.r + player.r - 3) { b.life = 0; hurtPlayer(); }
  });
  ebullets = ebullets.filter(b => b.life > 0);
  pickups.forEach(p => { p.life -= dt; if (dist(p, player) < p.r + player.r + 8) { p.life = 0; player.hp = Math.min(player.maxHp, player.hp + 1); if (typeof syncVitalsBar === "function") syncVitalsBar(); addText(player.x, player.y - 36, "护盾 +1", "#6ee0a8", 16, 1); shock(player.x, player.y, "#6ee0a8", 58, 0.4); AudioEngine.SFX.pick(); } });
  pickups = pickups.filter(p => p.life > 0);
  monsters = monsters.filter(m => !m.dead);
  if (bossRef && bossRef.dead) bossRef = null;
  particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === "ember" || p.kind === "mote" ? -32 : p.kind === "spark" ? 40 : 320) * dt; p.vx *= 0.97; p.rot += p.vr * dt; p.life -= dt; });
  particles = particles.filter(p => p.life > 0);
  shockwaves.forEach(s => { s.life -= dt; const t = 1 - s.life / s.max; s.r = s.maxR * (1 - Math.pow(1 - t, 2.2)); });
  shockwaves = shockwaves.filter(s => s.life > 0);
  decals.forEach(d => d.life -= dt); decals = decals.filter(d => d.life > 0);
  dyingMonsters.forEach(dm => { dm.life -= dt; dm.shards.forEach(sh => { sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.vy += 380 * dt; sh.vx *= 0.96; sh.rot += sh.vr * dt; }); });
  dyingMonsters = dyingMonsters.filter(dm => dm.life > 0);
  texts.forEach(t => { t.y += (t.vy || -30) * dt; t.vy *= 0.94; t.life -= dt; }); texts = texts.filter(t => t.life > 0);
  cards.forEach(c => c.life -= dt); cards = cards.filter(c => c.life > 0);
  skillFx.forEach(f => {
    f.life -= dt;
    if (f.type === "rain") {
      f.ripples = f.ripples || [];
      f.drops.forEach(d => {
        d.y += d.vy * dt; d.life -= dt; d.spin += dt * 8;
        if (d.splashY !== undefined && d.y >= d.splashY) {
          d.life = 0;
          if (f.ripples.length < 28) f.ripples.push({ x: d.x, y: d.splashY, life: 0.34, max: 0.34 });
        }
      });
      f.drops = f.drops.filter(d => d.life > 0);
      f.ripples.forEach(rp => { rp.life -= dt; });
      f.ripples = f.ripples.filter(rp => rp.life > 0);
    }
    if (f.type === "flame") (f.tongues || []).forEach(t => { t.x += t.vx * dt; t.y += t.vy * dt; t.life -= dt; });
  });
  skillFx = skillFx.filter(f => f.life > 0);
  afterimages.forEach(a => a.life -= dt); afterimages = afterimages.filter(a => a.life > 0);
  ambient.forEach(p => { p.y -= p.v * dt; p.ph += dt; if (p.y < -6) { p.y = H + 6; p.x = rand(0, W); } });
  fgDust.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20; });
  if (banner) { banner.life -= dt; if (banner.life <= 0) banner = null; }
  flashAlpha = Math.max(0, flashAlpha - dt * 0.95); shake = Math.max(0, shake - 32 * dt); camPunch = Math.max(0, camPunch - dt * 2.4);
  comboT -= dt; if (comboT <= 0) combo = 0; if (guideT > 0) guideT -= dt;
  if (player.hp <= 2) lowHpPulse = Math.max(lowHpPulse, 0.25 + 0.16 * Math.sin(tNow * 7));
  if (!betweenWaves && !waveQueue.length && !monsters.length && overdriveT <= 0 && !ultState) {
    betweenWaves = true; flash("#f0d8a2", 0.2); AudioEngine.SFX.clear();
    addText(player.x, player.y - 72, "本批封存!", "#f0d8a2", 26, 1.15, true);
    clearWaveTimer();
    waveClearTimer = setTimeout(() => { waveClearTimer = 0; if (state === "playing") onWaveClear(); }, 620);
  }
}

/* ============ Master Draw Pipeline ============ */
function drawMonster(m) {
  const ion = IONS[m.type], boss = !!m.boss, col = boss && m.type === "Al3" && m.amphoteric ? "#e4eef2" : ion.color;
  const sc = (m.r + (m.flash > 0 ? 3 : 0)) * (boss ? 1.56 : 1.32);
  const bob = Math.sin(tNow * 2.8 + m.seed) * 7;
  const hit = m.hitT > 0 ? m.hitT / 0.34 : 0;

  if (m.spawn > 0) {
    const sk = 1 - m.spawn / 0.48;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const bg = ctx.createLinearGradient(m.x, m.y - 180, m.x, m.y + m.r);
    bg.addColorStop(0, rgba(col, 0)); bg.addColorStop(1, rgba("#fffaf0", 0.55 * (1 - sk)));
    ctx.fillStyle = bg; ctx.fillRect(m.x - m.r * 0.7, m.y - 180, m.r * 1.4, 180 + m.r);
    ctx.restore();
  }
  // Sniper Lock-on Laser Telegraph
  if (m.behavior === "sniper" && m.aimLock > 0) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const urgent = m.aimLock < 0.24;
    ctx.strokeStyle = urgent ? "#fffaf0" : rgba("#e86f60", 0.72);
    ctx.lineWidth = urgent ? 2.6 : 1.5;
    if (!urgent) ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x + Math.cos(m.lockAng) * 520, m.y + Math.sin(m.lockAng) * 520); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  }
  // Dasher charge lane telegraph
  if (m.behavior === "dasher" && m.dashPhase === 1 && player) {
    ctx.save(); ctx.strokeStyle = rgba("#e86f60", 0.5 + 0.4 * Math.sin(tNow * 24)); ctx.lineWidth = 2.2; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(player.x, player.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r + 12 + m.dashT * 38, 0, TAU); ctx.stroke(); ctx.restore();
  }
  // Boss containment ring + orbiting satellites
  if (boss) {
    const spd = 0.36 + (1 - m.hp / m.maxHp) * 0.7;
    ctx.save(); ctx.translate(m.x, m.y + sc * 0.85); ctx.scale(1, 0.34); ctx.rotate(-tNow * spd * 0.6);
    ctx.strokeStyle = rgba("#c9a86a", 0.62); ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(0, 0, m.r * 2.05, 0, TAU); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(tNow * spd);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, sx = Math.cos(a) * m.r * 1.6, sy = Math.sin(a) * m.r * 1.15;
      ctx.strokeStyle = rgba(col, 0.35); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sx, sy); ctx.stroke();
      Renderer.drawIonSpecimen(ctx, m.type, sx, sy, 12, tNow * 1.4 + i, 0.5, { noStand: true, color: col });
    }
    ctx.restore();
  }
  // Specimen body with hit squash-and-stretch
  ctx.save();
  ctx.translate(m.x + Math.cos(m.hitAng) * hit * 10, m.y + bob);
  ctx.rotate(m.hitAng); ctx.scale(1 + hit * 0.18, 1 - hit * 0.14); ctx.rotate(-m.hitAng);
  Renderer.drawIonSpecimen(ctx, m.type, 0, 0, sc, tNow * ion.spin + m.seed, 0.6, { flash: m.flash > 0 ? 1 : 0, color: col });
  const hpR = m.hp / Math.max(1, m.maxHp);
  if (hpR < 0.7 || hit > 0.1) {
    ctx.strokeStyle = rgba("#fffaf0", hpR < 0.38 ? 0.9 : 0.55); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-sc * 0.3, -sc * 0.4); ctx.lineTo(0, 0); ctx.lineTo(sc * 0.2, sc * 0.25); ctx.stroke();
  }
  ctx.restore();

  if (m.shield > 0) { ctx.strokeStyle = rgba("#b89be0", 0.85); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(m.x, m.y + bob * 0.4, m.r + 14, 0, TAU); ctx.stroke(); }
  if (m.boss && m.type === "Al3" && m.amphoteric) {
    ctx.save(); ctx.strokeStyle = "#e4eef2"; ctx.lineWidth = 2.4; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r + 24, tNow * 1.3, tNow * 1.3 + TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  }
  // High-contrast framed HP bar with smooth white hpGhost trail & formula badge
  const hw = Math.max(52, sc * 1.65), hh = 8, by = m.y - sc * 1.12 + bob;
  const gR = clamp((m.hpGhost !== undefined ? m.hpGhost : m.hp) / Math.max(1, m.maxHp), 0, 1);
  ctx.fillStyle = "rgba(4,6,12,.92)"; roundRect(ctx, m.x - hw / 2 - 1, by - 1, hw + 2, hh + 2, 2); ctx.fill();
  ctx.strokeStyle = rgba("#c9a86a", 0.45); ctx.lineWidth = 1; ctx.stroke();
  if (gR > hpR) { ctx.fillStyle = "rgba(255,248,230,.85)"; roundRect(ctx, m.x - hw / 2, by, hw * gR, hh, 1.5); ctx.fill(); }
  ctx.fillStyle = hpR < 0.35 ? "#ff6b5b" : col; roundRect(ctx, m.x - hw / 2, by, hw * clamp(hpR, 0, 1), hh, 1.5); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.fillRect(m.x - hw / 2 + 1, by + 1, Math.max(0, hw * clamp(hpR, 0, 1) - 2), 2);
  if (m.elite && !boss) {
    ctx.font = "700 10px 'Cormorant Garamond',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#fffaf0"; ctx.fillText(`${Math.max(0, m.hp)}/${m.maxHp}`, m.x, by + hh / 2 + 0.5);
  }
  const weak = effectiveWeak(m), wr = REAGENTS[weak[0]];
  const tagY = by - 12;
  ctx.font = "700 13px 'Noto Serif SC',serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const lbl = (m.affix ? AFFIXES[m.affix].name + " " : "") + effectiveLabel(m);
  const tw = ctx.measureText(lbl).width + 12;
  ctx.fillStyle = "rgba(6,9,17,.88)"; roundRect(ctx, m.x - tw / 2, tagY - 9, tw, 18, 3); ctx.fill();
  ctx.strokeStyle = rgba(col, 0.72); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = "#f4ebd9"; ctx.fillText(lbl, m.x, tagY);
  if (hintsOn) {
    const nt = wr.key + " " + wr.name;
    const nw = ctx.measureText(nt).width + 8;
    ctx.font = "700 10px 'Noto Sans SC',sans-serif";
    ctx.fillStyle = "rgba(6,9,17,.82)"; roundRect(ctx, m.x - nw / 2, by + hh + 3, nw, 14, 2); ctx.fill();
    ctx.fillStyle = weak.includes(reagent) ? "#6ee0a8" : "#f0d8a2";
    ctx.fillText(nt, m.x, by + hh + 10);
  }
}

function drawBullets() {
  bullets.forEach(b => {
    const c = b.crit ? "#fff4b8" : REAGENTS[b.reagent].color, a = Math.atan2(b.vy, b.vx);
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a); ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, b.crit ? 30 : 24);
    glow.addColorStop(0, rgba(c, 0.8)); glow.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, b.crit ? 30 : 24, 0, TAU); ctx.fill();
    const trail = (b.reagent === "chloride" ? 76 : 56);
    const tg = ctx.createLinearGradient(-trail, 0, 14, 0);
    tg.addColorStop(0, rgba(c, 0)); tg.addColorStop(0.7, c); tg.addColorStop(1, "#ffffff");
    ctx.fillStyle = tg;
    if (b.reagent === "chloride") {
      ctx.beginPath(); ctx.moveTo(-trail, 0); ctx.lineTo(15, 0); ctx.lineTo(2, -3.6); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-trail, 0); ctx.lineTo(15, 0); ctx.lineTo(2, 3.6); ctx.closePath(); ctx.fill();
    } else if (b.reagent === "sulfate") {
      ctx.beginPath(); ctx.moveTo(-trail, 0); ctx.quadraticCurveTo(-12, -9, 13, 0); ctx.quadraticCurveTo(-12, 9, -trail, 0); ctx.fill();
      ctx.strokeStyle = rgba("#f0d8a2", 0.85); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(-14, 0, 3.5, 8, 0, 0, TAU); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-trail, 0); ctx.quadraticCurveTo(-10, -8, 12, 0); ctx.quadraticCurveTo(-10, 8, -trail, 0); ctx.fill();
    }
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(4, 0, b.crit ? 4.2 : 2.8, 0, TAU); ctx.fill();
    ctx.restore();
  });
  ebullets.forEach(b => {
    const a = Math.atan2(b.vy, b.vx), col = b.friendly ? "#6ee0a8" : b.color;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
    ctx.fillStyle = "rgba(4,6,12,.92)";
    ctx.beginPath(); ctx.moveTo(b.r * 1.55, 0); ctx.lineTo(-b.r, -b.r); ctx.lineTo(-b.r * 0.5, 0); ctx.lineTo(-b.r, b.r); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(b.r * 1.25, 0); ctx.lineTo(-b.r * 0.72, -b.r * 0.72); ctx.lineTo(-b.r * 0.35, 0); ctx.lineTo(-b.r * 0.72, b.r * 0.72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fffaf0"; ctx.beginPath(); ctx.arc(b.r * 0.25, 0, Math.max(1.5, b.r * 0.32), 0, TAU); ctx.fill();
    ctx.restore();
  });
}

function drawSkillFx() {
  skillFx.forEach(f => {
    const k = Math.max(0, f.life / f.max), p = 1 - k;
    if (f.type === "rain") { Renderer.drawSkillRain(ctx, f, tNow); return; }
    if (f.type === "splash") { Renderer.drawSkillSplash(ctx, f, tNow); return; }
    if (f.type === "flame") { Renderer.drawSkillFlame(ctx, f, tNow); return; }
    if (f.type === "ignite") { Renderer.drawSkillIgnite(ctx, f, tNow); return; }
    if (f.type === "chain") { Renderer.drawSkillChain(ctx, f, tNow); return; }
    if (f.type === "shield") { Renderer.drawSkillShield(ctx, f, player, tNow); return; }
    if (f.type === "dash") { Renderer.drawSkillDash(ctx, f, tNow); return; }
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    if (f.type === "reagentSwitch") {
      const rx = player ? player.x : f.x, ry = player ? player.y : f.y;
      ctx.globalAlpha = k * 0.9; ctx.strokeStyle = f.color; ctx.lineWidth = 3.2 * k + 1;
      ctx.beginPath(); ctx.arc(rx, ry, 32 + p * 74, 0, TAU); ctx.stroke();
    } else if (f.type === "muzzle") {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang);
      const mg = ctx.createRadialGradient(4, 0, 1, 4, 0, 34 * k + 8);
      mg.addColorStop(0, "#ffffff"); mg.addColorStop(0.38, rgba(f.color, 0.88)); mg.addColorStop(1, rgba(f.color, 0));
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(4, 0, 34 * k + 8, 0, TAU); ctx.fill();
      ctx.fillStyle = "#fffaf0";
      ctx.beginPath(); ctx.moveTo(34 * k + 10, 0); ctx.lineTo(2, -6.5 * k); ctx.lineTo(-5, 0); ctx.lineTo(2, 6.5 * k); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (f.type === "impact") {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang || 0);
      ctx.strokeStyle = lighten(f.color, 0.4); ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(22, 0); ctx.moveTo(0, -14 * k); ctx.lineTo(0, 14 * k); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  });
}

function drawGlowPass() {
  if (fxLevel <= 0) return;
  gx.clearRect(0, 0, gcv.width, gcv.height);
  gx.globalCompositeOperation = "lighter";
  const dot = (x, y, r, col, a) => {
    const rx = x / 2, ry = y / 2, rr = Math.max(2, r / 2);
    const g = gx.createRadialGradient(rx, ry, 0, rx, ry, rr);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    gx.fillStyle = g; gx.beginPath(); gx.arc(rx, ry, rr, 0, TAU); gx.fill();
  };
  monsters.forEach(m => dot(m.x, m.y, m.r * (m.boss ? 4 : 3.2), m.boss && m.type === "Al3" && m.amphoteric ? "#e4eef2" : IONS[m.type].color, m.boss ? 0.44 : 0.28));
  if (player) dot(player.x, player.y - 6, 90, REAGENTS[reagent].color, 0.24);
  bullets.forEach(b => dot(b.x, b.y, 38, b.crit ? "#fff4b8" : REAGENTS[b.reagent].color, 0.36));
  dyingMonsters.forEach(dm => dot(dm.x, dm.y, dm.scale * 3, dm.color, 0.55 * (dm.life / dm.max)));
  // Active skill radiance bloom dots
  skillFx.forEach(f => {
    const k = Math.max(0, f.life / f.max);
    if (f.type === "rain") dot(f.x, f.y, f.r * 0.9, f.color, 0.24 * k);
    else if (f.type === "flame") dot(f.x, f.y, 260, "#fbbf24", 0.34 * k);
    else if (f.type === "shield") dot(player ? player.x : f.x, player ? player.y : f.y, 190, "#6ee0a8", 0.38 * k);
    else if (f.type === "dash" && f.perfect) dot(f.x, f.y, 200, "#fff4c0", 0.48 * k);
    else if (f.type === "chain" && f.nodes) f.nodes.slice(1).forEach(nd => dot(nd.x, nd.y, 92, "#b89be0", 0.36 * k));
  });
  if (ultState) {
    const e = ultState.elapsed;
    if (e < 1.2) dot(ultState.x, ultState.y - 122, 138, "#f0d8a2", 0.42);
    if (e >= 1.15 && e <= 1.75) dot(ultState.x, ultState.y - 122, 420, "#fffaf0", 0.78 * (1 - (e - 1.15) / 0.6));
    (ultState.beams || []).forEach(bm => dot(bm.x, bm.y - 90, bm.boss ? 210 : 140, bm.color, 0.65 * (bm.life / bm.max)));
  }
  gx.globalCompositeOperation = "source-over";
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = fxLevel >= 2 ? 0.36 : 0.2;
  ctx.drawImage(gcv, 0, 0, W, H); ctx.restore();
}

function drawHUD() {
  if (!player) return;
  const pad = document.body.classList.contains("touch-play") ? 20 : 24;
  const cardW = 324, cardH = 88, topY = uiPx(20);
  const maxHp = Math.max(1, player.maxHp), hp = Math.max(0, player.hp);
  const ghostHp = clamp(player.hpGhost !== undefined ? player.hpGhost : hp, hp, maxHp);
  const hpCol = hp <= 2 ? "#ff5c5c" : hp <= 3 ? "#ebb866" : "#6ee0a8";

  ctx.save();
  // Obsidian-brass framed status card with corner brackets
  ctx.fillStyle = "rgba(6,10,20,.88)";
  roundRect(ctx, pad, topY, cardW, cardH, 4); ctx.fill();
  ctx.strokeStyle = hp <= 2 ? `rgba(255,92,92,${(0.65 + 0.35 * Math.sin(tNow * 8)).toFixed(2)})` : "rgba(201,168,106,.52)";
  ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = "#f0d8a2"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, topY + 11); ctx.lineTo(pad, topY); ctx.lineTo(pad + 11, topY);
  ctx.moveTo(pad + cardW - 11, topY + cardH); ctx.lineTo(pad + cardW, topY + cardH); ctx.lineTo(pad + cardW, topY + cardH - 11);
  ctx.stroke();

  // Rank & bold HP readout
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#c9a86a"; ctx.font = `700 ${uiPx(14)}px 'Noto Serif SC',serif`;
  ctx.fillText(liveRank(), pad + 14, topY + 17);
  ctx.textAlign = "right";
  ctx.fillStyle = hpCol; ctx.font = `700 ${uiPx(20)}px 'Cormorant Garamond','Noto Serif SC',serif`;
  ctx.fillText(`护盾 ${hp} / ${maxHp}`, pad + cardW - 14, topY + 17);

  // Large beveled shield segments with smooth white hpGhost damage-drain trail
  const bx = pad + 14, by = topY + 32, bw = cardW - 28, bh = 18;
  const segW = bw / maxHp;
  ctx.fillStyle = "rgba(3,5,12,.94)"; roundRect(ctx, bx - 2, by - 2, bw + 4, bh + 4, 3); ctx.fill();
  for (let i = 0; i < maxHp; i++) {
    const sx = bx + i * segW + 2, sw = Math.max(4, segW - 4);
    ctx.fillStyle = "rgba(201,168,106,.12)"; roundRect(ctx, sx, by, sw, bh, 2); ctx.fill();
    if (i < ghostHp && i >= hp) {
      ctx.fillStyle = "rgba(255,248,230,.85)"; roundRect(ctx, sx, by, sw, bh, 2); ctx.fill();
    }
    if (i < hp) {
      const sg = ctx.createLinearGradient(0, by, 0, by + bh);
      sg.addColorStop(0, lighten(hpCol, 0.35)); sg.addColorStop(0.55, hpCol); sg.addColorStop(1, mixHex(hpCol, "#0b1a18", 0.52));
      ctx.fillStyle = sg; roundRect(ctx, sx, by, sw, bh, 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.38)"; ctx.fillRect(sx + 2, by + 2, Math.max(0, sw - 4), 3.2);
    }
  }

  // Wave progress bar
  const rem = monsters.length + waveQueue.length;
  if (waveTotal > 0) {
    const wy = topY + 62, ww = bw * 0.68, pct = clamp(1 - rem / waveTotal, 0, 1);
    ctx.fillStyle = "rgba(3,5,12,.8)"; roundRect(ctx, bx, wy, ww, 6, 2); ctx.fill();
    ctx.fillStyle = "#c9a86a"; roundRect(ctx, bx, wy, ww * pct, 6, 2); ctx.fill();
    ctx.textAlign = "right"; ctx.fillStyle = "#c8bda8"; ctx.font = `700 ${uiPx(12)}px 'Noto Sans SC',sans-serif`;
    ctx.fillText(`余 ${rem} / ${waveTotal}`, pad + cardW - 14, wy + 3);
  }

  // Combo & perfect crit badges beneath card
  ctx.textAlign = "left";
  let extraY = topY + cardH + 22;
  if (combo >= 2) {
    ctx.fillStyle = "#f0d8a2"; ctx.font = `700 ${uiPx(22)}px 'Noto Serif SC',serif`;
    ctx.fillText(`连击 ×${combo}`, pad + 6, extraY);
    ctx.fillStyle = "rgba(6,9,17,.76)"; ctx.fillRect(pad + 6, extraY + 12, 128, 4);
    ctx.fillStyle = "#f0d8a2"; ctx.fillRect(pad + 6, extraY + 12, 128 * clamp(comboT / 2.6, 0, 1), 4);
    extraY += 32;
  }
  if (perfectT > 0) { ctx.fillStyle = "#fff4c0"; ctx.font = `700 ${uiPx(13)}px 'Noto Sans SC',sans-serif`; ctx.fillText("过饱和暴击就绪", pad + 6, extraY); }
  if ((!bossRef || bossRef.dead) && !document.body.classList.contains("touch-play")) {
    ctx.fillStyle = "#c9a86a"; ctx.font = `${uiPx(12)}px 'Noto Sans SC',sans-serif`; ctx.textAlign = "center";
    ctx.fillText(endless ? `无尽评测 · 第 ${wave} 批` : `第 ${chapter + 1} 厅 · ${curChapter().name.split(" · ")[1]} · 第 ${waveInCh} 批`, W / 2, uiPx(26));
  }
  ctx.restore();
}

function drawBossBar() {
  if (!bossRef || bossRef.dead) return;
  const w = Math.min(580, W * 0.56), h = 24, x = (W - w) / 2, y = 20;
  const wk = effectiveWeak(bossRef)[0], wr = REAGENTS[wk];
  const col = bossRef.type === "Al3" && bossRef.amphoteric ? "#e4eef2" : IONS[bossRef.type].color;
  const hpR = clamp(bossRef.hp / Math.max(1, bossRef.maxHp), 0, 1);
  const gR = clamp((bossRef.hpGhost !== undefined ? bossRef.hpGhost : bossRef.hp) / Math.max(1, bossRef.maxHp), hpR, 1);
  ctx.save();
  ctx.fillStyle = "rgba(6,9,17,.92)"; roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 4); ctx.fill();
  ctx.strokeStyle = rgba("#e0c48a", 0.78); ctx.lineWidth = 1.6; ctx.stroke();
  if (gR > hpR) { ctx.fillStyle = "rgba(255,248,230,.85)"; roundRect(ctx, x, y, w * gR, h, 3); ctx.fill(); }
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, lighten(col, 0.35)); bg.addColorStop(0.55, col); bg.addColorStop(1, mixHex(col, "#0a101c", 0.5));
  ctx.fillStyle = bg; roundRect(ctx, x, y, w * hpR, h, 3); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.3)"; ctx.fillRect(x + 2, y + 2, Math.max(0, w * hpR - 4), 4);
  // Glowing golden phase-threshold diamonds at 25% / 50% / 75%
  for (let i = 1; i <= 3; i++) {
    const px = x + w * i / 4;
    ctx.fillStyle = "rgba(6,9,17,.85)"; ctx.fillRect(px - 1, y, 2, h);
    ctx.fillStyle = "#f2dca8";
    ctx.beginPath(); ctx.moveTo(px, y - 5); ctx.lineTo(px + 5, y); ctx.lineTo(px, y + 5); ctx.lineTo(px - 5, y); ctx.closePath(); ctx.fill();
  }
  ctx.font = `700 ${uiPx(17)}px 'Noto Serif SC',serif`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#f4ebd9"; ctx.fillText(`母晶 ${effectiveLabel(bossRef)}  ${Math.max(0, bossRef.hp)} / ${bossRef.maxHp}`, x + 4, y + h + 17);
  const pt = `克制：${wr.key} ${wr.name} ${wr.formula}`; ctx.font = `700 ${uiPx(12)}px 'Noto Sans SC',sans-serif`;
  const pw = ctx.measureText(pt).width + 16;
  ctx.fillStyle = "rgba(6,9,17,.92)"; roundRect(ctx, x + w - pw, y + h + 7, pw, 20, 3); ctx.fill();
  ctx.strokeStyle = rgba(wr.color, 0.88); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = wr.color; ctx.textAlign = "center"; ctx.fillText(pt, x + w - pw / 2, y + h + 17);
  ctx.restore();
}

function drawOffscreenIndicators() {
  if (state !== "playing") return;
  const view = visibleWorldRect();
  monsters.forEach(m => {
    if (m.dead || (m.x >= view.left && m.x <= view.right && m.y >= view.top && m.y <= view.bot)) return;
    const p = worldToCanvas(m.x, m.y), ang = Math.atan2(p.y - H / 2, p.x - W / 2);
    const ix = clamp(p.x, 38, W - 38), iy = clamp(p.y, 64, H - 38);
    const urgent = m.boss || m.behavior === "dasher" || m.behavior === "sniper";
    ctx.save(); ctx.translate(ix, iy); ctx.rotate(ang);
    ctx.globalAlpha = urgent ? (0.7 + 0.3 * Math.sin(tNow * 12)) : 0.82;
    ctx.fillStyle = urgent ? "#e86f60" : IONS[m.type].color; ctx.strokeStyle = "rgba(4,6,12,.92)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  });
}

function drawReticle() {
  if (useTouchHud() || state !== "playing" || !pointerOnStage) return;
  const p = worldToCanvas(mouse.x, mouse.y), rc = REAGENTS[reagent].color, sp = 8 + muzzle * 42;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.strokeStyle = "rgba(4,6,12,.78)"; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(0, 0, sp + 3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rc; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, sp + 3, 0, TAU); ctx.stroke();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (sp - 3), Math.sin(a) * (sp - 3)); ctx.lineTo(Math.cos(a) * (sp + 9), Math.sin(a) * (sp + 9)); ctx.stroke(); }
  ctx.fillStyle = "#fffaf0"; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, TAU); ctx.fill();
  const fm = REAGENTS[reagent].formula; ctx.font = "700 10px 'Noto Sans SC',sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  const tw = ctx.measureText(fm).width + 8;
  ctx.fillStyle = "rgba(6,9,17,.82)"; roundRect(ctx, sp + 11, -8, tw, 16, 3); ctx.fill();
  ctx.strokeStyle = rgba(rc, 0.72); ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = rc; ctx.fillText(fm, sp + 15, 0);
  ctx.restore();
}

function draw() {
  ctx.save();
  if (camPunch > 0) { const s = 1 + camPunch * 0.018; ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2); }
  if (shake > 0) ctx.translate(Math.sin(tNow * 48) * shake * 0.72, Math.cos(tNow * 39) * shake * 0.55);

  if (state === "menu") {
    Renderer.drawObservatory(ctx, { W, H, tNow, chapter: 0, endless: false, tint: "#c9a86a", player: null, reagent: "alkali", discovered, ambient, fxLevel, bossRef: null, state });
    // Golden orbital path & spotlight
    const oy = H * 0.52, ox = W * 0.42, oyr = H * 0.36;
    ctx.save(); ctx.strokeStyle = "rgba(201,168,106,.24)"; ctx.lineWidth = 1.4; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.ellipse(W / 2, oy, ox, oyr, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    const spot = ctx.createLinearGradient(W / 2, 0, W / 2, H);
    spot.addColorStop(0, "rgba(240,216,162,.16)"); spot.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = spot; ctx.beginPath(); ctx.moveTo(W * 0.44, 0); ctx.lineTo(W * 0.56, 0); ctx.lineTo(W * 0.65, H); ctx.lineTo(W * 0.35, H); ctx.closePath(); ctx.fill();
    ctx.restore();
    ION_KEYS.forEach((k, i) => {
      const a = tNow * 0.16 + i * TAU / ION_KEYS.length;
      Renderer.drawIonSpecimen(ctx, k, W / 2 + Math.cos(a) * ox, oy + Math.sin(a) * oyr, 42 + Math.sin(tNow * 1.4 + i) * 2.5, tNow * IONS[k].spin + i, 0.62, {});
    });
    const mh = { x: W / 2, y: H * 0.80, aim: -Math.PI / 2 + Math.sin(tNow * 0.4) * 0.25, walk: 0, stride: tNow * 2, recoil: 0, hurtT: 0, castT: 0, castMax: 0.4, vx: 0, vy: 0, speed: 280, cape: makeCape(W / 2, H * 0.80 - 16) };
    Renderer.drawHunter(ctx, mh, tNow, "alkali", 0, {});
    ctx.restore(); return;
  }

  ctx.save();
  applyFollowCamera();
  Renderer.drawObservatory(ctx, { W, H, tNow, chapter, endless, tint: chapterTint(), player, reagent, discovered, ambient, fxLevel, bossRef, state });
  if (ultState) Renderer.drawUltimateFloor(ctx, ultState, tNow, W, H);

  // Precipitate decals
  decals.forEach(d => {
    const k = Math.max(0, d.life / d.max);
    ctx.save(); ctx.globalAlpha = k * 0.38; ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.34, 0, 0, TAU); ctx.fill();
    (d.flecks || []).forEach(fl => { ctx.beginPath(); ctx.arc(d.x + Math.cos(fl.a) * d.r * fl.d, d.y + Math.sin(fl.a) * d.r * 0.34 * fl.d, fl.r, 0, TAU); ctx.fill(); });
    ctx.restore();
  });

  // Additive shockwaves
  shockwaves.forEach(s => {
    const k = Math.max(0, s.life / s.max);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = k * 0.34; ctx.strokeStyle = s.color; ctx.lineWidth = 8 + 10 * (1 - k); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.stroke();
    ctx.globalAlpha = k * 0.9; ctx.strokeStyle = lighten(s.color, 0.28); ctx.lineWidth = 2 + 4 * (1 - k); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.stroke();
    ctx.restore();
  });

  // Depth-sorted entities: Pillars, Pickups, Monsters, Hunter
  const drawables = [];
  pillars.forEach(pl => drawables.push({ y: pl.y, fn: () => Renderer.drawPillar(ctx, pl, chapterTint(), tNow) }));
  monsters.forEach(m => drawables.push({ y: m.y, fn: () => drawMonster(m) }));
  if (player) {
    const ultPhase = ultState ? (ultState.elapsed < 0.55 ? 1 : ultState.elapsed < 1.15 ? 2 : ultState.elapsed < 1.65 ? 3 : 4) : 0;
    drawables.push({ y: player.y + 16, fn: () => Renderer.drawHunter(ctx, player, tNow, reagent, shieldT, { frenzyT, switchBoostT, perfectT, ultPhase }) });
  }
  drawables.sort((a, b) => a.y - b.y);

  // Dash ribbon & ghosts behind depth entities
  if (afterimages.length >= 2) {
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round"; ctx.beginPath();
    afterimages.forEach((a, i) => i ? ctx.lineTo(a.x, a.y) : ctx.moveTo(a.x, a.y));
    ctx.strokeStyle = rgba(REAGENTS[reagent].color, 0.36); ctx.lineWidth = 32; ctx.stroke();
    ctx.strokeStyle = "rgba(255,250,236,.72)"; ctx.lineWidth = 6; ctx.stroke(); ctx.restore();
  }
  afterimages.forEach(a => Renderer.drawHunter(ctx, a.p, tNow, reagent, 0, { alpha: (a.life / a.max) * 0.32, isGhost: true }));

  // Pickups
  pickups.forEach(p => {
    const bob = Math.sin(tNow * 4 + p.x) * 4;
    ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(tNow * 2);
    ctx.fillStyle = "#6ee0a8"; ctx.strokeStyle = "#f4ebd9"; ctx.lineWidth = 1.3;
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; i ? ctx.lineTo(Math.cos(a) * p.r, Math.sin(a) * p.r) : ctx.moveTo(Math.cos(a) * p.r, Math.sin(a) * p.r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#060911"; ctx.font = "700 12px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.rotate(-tNow * 2); ctx.fillText("+", 0, 0.5);
    ctx.restore();
  });

  drawables.forEach(d => d.fn());

  // Dying crystals sealing beams & shards
  dyingMonsters.forEach(dm => {
    const k = Math.max(0, dm.life / dm.max), p = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    if (p < 0.42) {
      const fk = 1 - p / 0.42;
      const bg = ctx.createLinearGradient(dm.x, dm.y - 260, dm.x, dm.y + 30);
      bg.addColorStop(0, rgba(dm.color, 0)); bg.addColorStop(1, rgba("#fffaf0", 0.85 * fk));
      ctx.fillStyle = bg; ctx.fillRect(dm.x - (dm.boss ? 34 : 16), dm.y - 260, dm.boss ? 68 : 32, 290);
      const fw = (dm.boss ? 220 : 110) * fk;
      const fg = ctx.createLinearGradient(dm.x - fw, dm.y, dm.x + fw, dm.y);
      fg.addColorStop(0, rgba(dm.color, 0)); fg.addColorStop(0.5, "rgba(255,252,240,.96)"); fg.addColorStop(1, rgba(dm.color, 0));
      ctx.fillStyle = fg; ctx.fillRect(dm.x - fw, dm.y - 4, fw * 2, 8);
    }
    dm.shards.forEach(sh => {
      ctx.save(); ctx.globalAlpha = k; ctx.translate(sh.x, sh.y); ctx.rotate(sh.rot);
      ctx.fillStyle = lighten(dm.color, 0.4); ctx.strokeStyle = "#fffaf0"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -sh.r * 1.5); ctx.lineTo(sh.r * 0.9, 0); ctx.lineTo(0, sh.r * 1.1); ctx.lineTo(-sh.r * 0.8, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
  });

  drawSkillFx();
  drawBullets();
  if (ultState) Renderer.drawUltimateOver(ctx, ultState, tNow, W, H);

  // Subtle aim laser
  if (state === "playing" && player && !useTouchHud()) {
    const mp = Renderer.getHunterMuzzle(player, player.aim), len = Math.min(260, Math.hypot(mouse.x - mp.x, mouse.y - mp.y));
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const lg = ctx.createLinearGradient(mp.x, mp.y, mp.x + Math.cos(player.aim) * len, mp.y + Math.sin(player.aim) * len);
    lg.addColorStop(0, rgba(REAGENTS[reagent].color, 0.55)); lg.addColorStop(1, rgba(REAGENTS[reagent].color, 0));
    ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(mp.x, mp.y); ctx.lineTo(mp.x + Math.cos(player.aim) * len, mp.y + Math.sin(player.aim) * len); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  }

  // Particles
  particles.forEach(p => {
    const k = Math.max(0, p.life / p.max), add = p.kind === "spark" || p.kind === "ember" || p.kind === "mote";
    ctx.save(); if (add) ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = k; ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    if (p.kind === "spark") { ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1.4, p.r * 0.85); ctx.beginPath(); ctx.moveTo(-p.r * 2.8, 0); ctx.lineTo(p.r * 1.6, 0); ctx.stroke(); }
    else if (p.kind === "shard") { ctx.fillStyle = lighten(p.color, 0.25); ctx.beginPath(); ctx.moveTo(0, -p.r * 1.6); ctx.lineTo(p.r, p.r); ctx.lineTo(-p.r, p.r); ctx.closePath(); ctx.fill(); }
    else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, TAU); ctx.fill(); }
    ctx.restore();
  });

  drawGlowPass();

  // Floating pop-in numbers
  texts.forEach(t => {
    const k = Math.max(0, t.life / t.max), pop = t.crit && (1 - k) < 0.14 ? 1 + (0.14 - (1 - k)) * 3.5 : 1;
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.45); ctx.translate(t.x, t.y); ctx.scale(pop, pop);
    ctx.font = `700 ${t.size}px 'Noto Serif SC',serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 3.2; ctx.strokeStyle = "rgba(4,6,12,.85)"; ctx.strokeText(t.t, 0, 0);
    ctx.fillStyle = t.color; ctx.fillText(t.t, 0, 0); ctx.restore();
  });
  ctx.restore();

  // Screen-space foreground parallax dust
  if (fxLevel > 0) fgDust.forEach(p => {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    g.addColorStop(0, rgba("#f4ebd9", p.a)); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
  });

  // Post-process vignette + low-HP crimson pulse + flash
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.76);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(4,6,12,.36)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (player && player.hp <= 2) {
    const lp = 0.22 + 0.15 * Math.sin(tNow * 6.5) + lowHpPulse * 0.08;
    const lg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.72);
    lg.addColorStop(0, "rgba(0,0,0,0)"); lg.addColorStop(1, `rgba(148,34,26,${lp.toFixed(3)})`); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
  }
  if (flashAlpha > 0) { ctx.fillStyle = rgba(flashColor, flashAlpha); ctx.fillRect(0, 0, W, H); }

  drawOffscreenIndicators();
  if (banner) {
    const k = banner.life / banner.max, bw = 240, bh = 30, y = 44;
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 2.2);
    ctx.fillStyle = "rgba(8,14,26,.85)"; roundRect(ctx, W / 2 - bw / 2, y, bw, bh, 4); ctx.fill();
    ctx.strokeStyle = banner.boss ? "#e86f60" : "#c9a86a"; ctx.stroke();
    ctx.fillStyle = banner.boss ? "#e86f60" : "#f0d8a2"; ctx.font = "700 15px 'Noto Serif SC',serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(banner.t, W / 2, y + bh / 2); ctx.restore();
  }
  if (!ultState || ultState.elapsed > 1.16) cards.forEach((c, i) => {
    const k = c.life / c.max, cw = 360, ch = 20, cy = 80 + i * 24;
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 1.5);
    ctx.fillStyle = "rgba(6,10,20,.8)"; roundRect(ctx, W / 2 - cw / 2, cy, cw, ch, 3); ctx.fill();
    ctx.strokeStyle = c.color; ctx.stroke();
    ctx.fillStyle = "#f4ebd9"; ctx.font = "11px 'Noto Sans SC',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(c.eq, W / 2, cy + ch / 2); ctx.restore();
  });
  if (guideT > 0 && state === "playing" && !cards.length) {
    ctx.save(); ctx.globalAlpha = Math.min(1, guideT);
    ctx.fillStyle = "rgba(6,10,20,.9)"; roundRect(ctx, W / 2 - 230, 82, 460, 26, 4); ctx.fill();
    ctx.strokeStyle = "rgba(201,168,106,.55)"; ctx.stroke();
    ctx.fillStyle = "#f0d8a2"; ctx.font = "12px 'Noto Sans SC',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("依托防弹晶柱规避弹幕 · 右键/滚轮切试剂 · 擦弹按 Shift 触发完美闪避", W / 2, 95); ctx.restore();
  }
  if (chapterCard) {
    ctx.save(); ctx.fillStyle = "rgba(4,6,12,.68)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = chapterCard.tint; ctx.font = "700 36px 'Noto Serif SC',serif"; ctx.textAlign = "center";
    ctx.fillText(chapterCard.name, W / 2, H * 0.45);
    ctx.fillStyle = "#c8bda8"; ctx.font = "14px 'Cormorant Garamond',serif"; ctx.fillText(chapterCard.en, W / 2, H * 0.45 + 30);
    ctx.font = "14px 'Noto Sans SC',sans-serif"; ctx.fillText(chapterCard.mech, W / 2, H * 0.45 + 56); ctx.restore();
  }
  if (ultState) Renderer.drawUltimateScreen(ctx, ultState, W, H, tNow);
  drawHUD(); drawBossBar(); drawReticle();
  ctx.restore();
}

let lastTime = performance.now();
function loop(now) {
  const real = Math.min(0.05, (now - lastTime) / 1000); lastTime = now;
  let dt = real;
  if (state === "playing") {
    if (slowmo > 0) { slowmo -= real; dt *= 0.34; }
    const frozen = hitstop > 0; if (frozen) hitstop -= real;
    updateUltimate(real);
    updateControls(real);
    if (!frozen && dt > 0) update(dt);
    AudioEngine.musicTick(real, musicOn, state, isBossWave());
  } else {
    tNow += real;
    AudioEngine.musicTick(real, musicOn, state, false);
    if (state === "intro") { introT -= real; if (introT <= 0) { state = "playing"; chapterCard = null; showUpgrade(); } }
    ambient.forEach(p => { p.y -= p.v * real; if (p.y < -6) { p.y = H + 6; p.x = rand(0, W); } });
    fgDust.forEach(p => { p.x += p.vx * real; p.y += p.vy * real; if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20; });
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - real * 0.9);
    if (!$("ov-manual").classList.contains("hidden")) {
      Renderer.renderAtlasPreview($("atlas-preview"), window.__selectedIon || "Cu2", tNow, !!discovered[window.__selectedIon || "Cu2"]);
    }
  }
  try { draw(); } catch (err) { console.error(err); }
  requestAnimationFrame(loop);
}
