"use strict";
/* ============ Shared Math / Color / Storage Helpers ============ */
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const lerp = (a, b, t) => a + (b - a) * t;
const $ = id => document.getElementById(id);

function hexRgb(h) {
  if (!h) return [255, 255, 255];
  const s = String(h).trim();
  const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (m) return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])];
  const hex = s.replace("#", "");
  if (hex.length >= 6) return [parseInt(hex.slice(0, 2), 16) || 0, parseInt(hex.slice(2, 4), 16) || 0, parseInt(hex.slice(4, 6), 16) || 0];
  return [255, 255, 255];
}
function rgba(h, a) { const c = hexRgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
function lighten(h, t) { const c = hexRgb(h); return `rgb(${c.map(v => Math.round(v + (255 - v) * t)).join(",")})`; }
function mixHex(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`; }
function roundRect(c, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr);
  c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr);
  c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
}
function load(key, def) { try { const v = localStorage.getItem(key); return v === null ? def : v; } catch (e) { return def; } }
function save(key, v) { try { localStorage.setItem(key, String(v)); } catch (e) {} }

/* ============ Game Data: Reagents, Ions, Halls, Skills, Upgrades ============ */
const REAGENTS = {
  alkali: {
    name: "碱液", formula: "OH⁻", full: "碱液 (OH⁻)", color: "#6fd4e8", key: "1",
    desc: "絮凝溅射 · 克 Cu/Fe/Mg/Al",
    profile: "溅射沉淀", speedMul: 1.0, rateMul: 1.06, splashR: 46, bonusPierce: 0, bonusDmg: 0
  },
  chloride: {
    name: "盐酸", formula: "Cl⁻", full: "盐酸 (Cl⁻)", color: "#e4eef2", key: "2",
    desc: "高速穿透 · 克 Ag⁺ / AlO₂⁻",
    profile: "高速穿透", speedMul: 1.48, rateMul: 1.0, splashR: 0, bonusPierce: 1, bonusDmg: 0
  },
  sulfate: {
    name: "碳硫剂", formula: "SO₄²⁻", full: "碳硫剂 (SO₄²⁻/CO₃²⁻)", color: "#ebb866", key: "3",
    desc: "重型震荡 · 克 Ca²⁺ / Ba²⁺",
    profile: "震荡重击", speedMul: 0.92, rateMul: 0.88, splashR: 72, bonusPierce: 0, bonusDmg: 1
  }
};
const REAGENT_ORDER = ["alkali", "chloride", "sulfate"];
const UNLOCKS = { 6: "sulfate" };

const IONS = {
  Cu2: {
    label: "Cu²⁺", color: "#5ecce0", precipColor: "#48b6cf", flameColor: "#34d399", weak: ["alkali"],
    eq: "Cu²⁺ + 2OH⁻ = Cu(OH)₂↓（天蓝色絮状沉淀）",
    note: "胆矾与蓝铜矿的核心离子，遇碱迅速生成天蓝絮凝，灼烧呈翠绿焰色。",
    hp: 3, speed: 54, r: 18, score: 100, cname: "蓝色 · 六方晶系", crystal: "胆矾 / 蓝铜矿", spin: 0.72, habit: "hex"
  },
  Fe3: {
    label: "Fe³⁺", color: "#e5b056", precipColor: "#b85c38", flameColor: "#f59e0b", weak: ["alkali"],
    eq: "Fe³⁺ + 3OH⁻ = Fe(OH)₃↓（红褐色胶状沉淀）",
    note: "黄铁矿氧化后的三价铁形态，遇 OH⁻ 沉为红褐胶体，强氧化性。",
    hp: 4, speed: 58, r: 18, score: 120, cname: "金黄 · 立方晶系", crystal: "黄铁矿", spin: -0.58, habit: "cube"
  },
  Fe2: {
    label: "Fe²⁺", color: "#68cf9c", precipColor: "#7aa88a", flameColor: "#86efac", weak: ["alkali"],
    eq: "Fe²⁺ + 2OH⁻ = Fe(OH)₂↓（白→灰绿→红褐）",
    note: "绿矾中的二价铁，生成的白色沉淀暴露在空气中会迅速氧化变色。",
    hp: 3, speed: 66, r: 16, score: 120, cname: "浅绿 · 单斜晶系", crystal: "绿矾", spin: 0.92, habit: "mono"
  },
  Mg2: {
    label: "Mg²⁺", color: "#c2dfd6", precipColor: "#e4ece9", flameColor: "#f8fafc", weak: ["alkali"],
    eq: "Mg²⁺ + 2OH⁻ = Mg(OH)₂↓（白色难溶沉淀）",
    note: "方镁石中银白色轻金属离子，不可被电解水溶液直接析出，需以碱封存。",
    hp: 3, speed: 58, r: 16, score: 100, cname: "银白 · 立方晶系", crystal: "方镁石", spin: -0.82, habit: "octa"
  },
  Ca2: {
    label: "Ca²⁺", color: "#e28d79", precipColor: "#f3e2dc", flameColor: "#fb7185", weak: ["sulfate"],
    eq: "Ca²⁺ + CO₃²⁻ = CaCO₃↓（白色方解石沉淀）",
    note: "因 Ca(OH)₂ 微溶难以完全沉淀，必须改用碳硫剂生成难溶碳酸钙；焰色砖红。",
    hp: 4, speed: 52, r: 19, score: 150, cname: "粉白 · 三方晶系", crystal: "方解石", spin: 0.62, habit: "rhom"
  },
  Ba2: {
    label: "Ba²⁺", color: "#ebd06a", precipColor: "#f2ebd4", flameColor: "#a3e635", weak: ["sulfate"],
    eq: "Ba²⁺ + SO₄²⁻ = BaSO₄↓（不溶于酸的白色沉淀）",
    note: "Ba(OH)₂ 强碱可溶，只有硫酸根能将其锁死在重晶石晶格中；焰色黄绿。",
    hp: 5, speed: 50, r: 20, score: 170, cname: "淡黄 · 正交晶系", crystal: "重晶石", spin: -0.46, habit: "ortho"
  },
  Ag: {
    label: "Ag⁺", color: "#e2eaec", precipColor: "#eef4f0", flameColor: "#e2e8f0", weak: ["chloride"],
    eq: "Ag⁺ + Cl⁻ = AgCl↓（白色凝乳状沉淀）",
    note: "自然银晶枝极易与氯离子结合生成极难溶的氯化银，高速穿透盐酸最为克制。",
    hp: 4, speed: 74, r: 16, score: 160, cname: "银灰 · 面心立方", crystal: "自然银", spin: 1.15, habit: "tetra"
  },
  Al3: {
    label: "Al³⁺", color: "#ac90e0", precipColor: "#e8e4f5", flameColor: "#d8b4fe", weak: ["alkali"],
    eq: "Al³⁺ + 3OH⁻ = Al(OH)₃↓；AlO₂⁻ + H⁺ + H₂O = Al(OH)₃↓",
    note: "刚玉母晶具两性本质！过量碱中转化为 AlO₂⁻ 相，届时必须切换盐酸重新析出。",
    hp: 7, speed: 48, r: 21, score: 210, cname: "淡紫 · 六方晶系", crystal: "刚玉", spin: -0.72, habit: "bipy"
  }
};
const ION_KEYS = Object.keys(IONS);

const CHAPTERS = [
  { name: "第一厅 · 胆矾廊", en: "HALL 01 / AZURITE GALLERY", tint: "#6fd4e8", pool: ["Cu2", "Mg2", "Fe2", "Fe3", "Ag"], mech: "沉淀入门 · 碱液溅射与盐酸穿透", boss: "Cu2" },
  { name: "第二厅 · 焰色谱室", en: "HALL 02 / FLAME ARCHIVE", tint: "#e88a68", pool: ["Cu2", "Fe3", "Ca2", "Ba2", "Ag"], mech: "碳硫解锁 · 钙钡重晶与焰色灼烧", boss: "Fe3" },
  { name: "第三厅 · 电解穹顶", en: "HALL 03 / ELECTROLYSIS DOME", tint: "#b89be0", pool: ION_KEYS, mech: "全晶混合 · 两性刚玉 Al³⁺/AlO₂⁻", boss: "Al3" }
];
const FLAME_COLORS = ["#34d399", "#fb7185", "#a3e635", "#fbbf24", "#c084fc", "#f472b6"];

const SKILLS = {
  q: { key: "Q", name: "沉淀雨", short: "沉淀", color: "#6fd4e8", cd: 8.5, chem: "大规模投放沉淀剂：对 Cu²⁺/Fe³⁺/Fe²⁺/Mg²⁺/Ca²⁺/Ba²⁺ 造成强力击退沉淀", rule: "沉淀 · Cu/Fe/Mg/Ca/Ba（Ag、Al 例外）" },
  e: { key: "E", name: "焰色谱", short: "焰色", color: "#e88a68", cd: 12, chem: "特征焰色光谱：Cu 绿 / Ca 砖红 / Ba 黄绿，持续灼烧并可与电解链触发【热电超载】", rule: "焰色 · Cu/Ca/Ba（附着灼烧）" },
  r: { key: "R", name: "电解链", short: "电解", color: "#b89be0", cd: 10.5, chem: "高压电子链击穿 Cu²⁺/Fe³⁺/Fe²⁺/Ag⁺，麻痹目标；命中灼烧目标爆破【热电超载】", rule: "电解 · Cu/Fe/Ag（麻痹+联动）" },
  f: { key: "空格", name: "晶格护罩", short: "护罩", color: "#6ee0a8", cd: 15, chem: "展开六方晶格反射穹顶，挡下并反弹一切敌弹，持续 3.8 秒", rule: "护罩 · 挡弹与反弹" }
};
const SKILL_ORDER = ["q", "e", "r", "f"];
const SKILL_AFFINITY = {
  q: { ions: ["Cu2", "Fe3", "Fe2", "Mg2", "Ca2", "Ba2"] },
  e: { ions: ["Cu2", "Ca2", "Ba2"] },
  r: { ions: ["Cu2", "Fe3", "Fe2", "Ag"] }
};
const SKILL_BLOCK = { q: { Al3: "两性溶于过量碱", Ag: "无稳定氢氧化物" }, e: {}, r: {} };
function skillHits(k, type) { const a = SKILL_AFFINITY[k]; return !!a && a.ions.indexOf(type) >= 0; }
function skillBlockText(k, type) { return (SKILL_BLOCK[k] && SKILL_BLOCK[k][type]) || ({ q: "不沉淀", e: "无焰色", r: "不导电" }[k] || "不反应"); }

const BEHAVIORS = {
  chaser: { name: "追击", from: 1 }, orbiter: { name: "环绕", from: 2 },
  sniper: { name: "狙击", from: 3 }, dasher: { name: "突进", from: 5 },
  splitter: { name: "分裂", from: 7 }, shielder: { name: "护盾", from: 9 }
};
const BEHAVIOR_KEYS = Object.keys(BEHAVIORS);
const AFFIXES = {
  swift: { name: "迅捷", color: "#6fd4e8" },
  armored: { name: "重甲", color: "#cbd5e1" },
  volatile: { name: "爆裂", color: "#e86f60" },
  regen: { name: "再生", color: "#6ee0a8" }
};
const AFFIX_KEYS = Object.keys(AFFIXES);

const DIFFS = {
  easy: { name: "见习", desc: "7格护盾 · 缓行 · 宽松节奏", hp: 7, spd: 0.85, count: 0.82, mul: 0.85 },
  normal: { name: "馆员", desc: "5格护盾 · 标准发行平衡", hp: 5, spd: 1, count: 1, mul: 1 },
  hard: { name: "夜班", desc: "3格护盾 · 高密弹幕 · ×1.35", hp: 3, spd: 1.15, count: 1.24, mul: 1.35 }
};

const ACHIEVEMENTS = [
  { id: "first", ic: "封", n: "首次封存", d: "完成首次击破离子晶" },
  { id: "perfect", ic: "瞬", n: "完美闪避", d: "擦弹触发子弹时间" },
  { id: "overload", ic: "超", n: "热电超载", d: "焰色与电解连锁引爆" },
  { id: "combo10", ic: "连", n: "十连封存", d: "达成 10 连击" },
  { id: "combo25", ic: "谱", n: "二十五连", d: "达成 25 连击" },
  { id: "boss", ic: "核", n: "母晶归柜", d: "击败厅室母晶" },
  { id: "wave10", ic: "批", n: "十批评测", d: "抵达第 10 批" },
  { id: "all", ic: "全", n: "图谱齐全", d: "点亮全部 8 种标本" },
  { id: "resonance", ic: "振", n: "晶格共振", d: "触发一次术式连携" },
  { id: "ultimate", ic: "崩", n: "晶格崩解", d: "释放终极技" },
  { id: "clear", ic: "厅", n: "三厅封存", d: "通关三间观测厅" }
];

const UP_ICONS = {
  fire: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2c2 4 6 6.5 6 11a6 6 0 1 1-12 0c0-2.5 1.5-4.5 3-6-.2 2.2 1 3.5 2 3.5 1.5-2.5 1-5.5 1-8.5z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>',
  split: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20V8m0 0l-6-4m6 4l6-4M6 4v4M18 4v4"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 3.5v6c0 4.5-3.5 7.5-8 9-4.5-1.5-8-4.5-8-9v-6L12 3z"/></svg>',
  boot: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 17h16l-2-4-4-2V5H9v7l-5 5z"/></svg>',
  flask: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 3h6m-5 0v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l2.8 6.4L22 9.2l-5.2 4.6L18.4 21 12 17.3 5.6 21l1.6-7.2L2 9.2l7.2-.8L12 2z"/></svg>',
  ring: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg>'
};

const UPGRADES = [
  { id: "valve", t: "连射阀", syn: "连射流", icon: "fire", d: "发射速率 +24%", chem: "加快试剂滴定频率", r: "常规", apply: p => { p.fireRate *= 1.24; } },
  { id: "boots", t: "滑轨靴", syn: "机动流", icon: "boot", d: "移速 +12%，闪避冷却 -15%", chem: "观测厅滑轨低阻步法", r: "常规", apply: (p, g) => { p.speed *= 1.12; g.dashCdMul *= 0.85; } },
  { id: "nozzle", t: "分光喷嘴", syn: "连射流", icon: "split", d: "弹道数量 +1（上限 3 道）", chem: "多通道并行喷射待测液", r: "常规", need: p => p.spread < 3, apply: p => { p.spread = Math.min(3, p.spread + 1); } },
  { id: "shield", t: "备用护盾", syn: "生存", icon: "shield", d: "护盾上限 +1 并全部补满", chem: "加固个人防护玻璃罩", r: "常规", apply: p => { p.maxHp++; p.hp = p.maxHp; } },
  { id: "pump", t: "高压泵", syn: "连射流", icon: "flask", d: "弹速 +20%，溅射范围 +18%", chem: "提高雾化喷射压强", r: "常规", apply: p => { p.bulletSpeed *= 1.2; p.splashMul *= 1.18; } },
  { id: "quick", t: "快速滴定", syn: "反应流", icon: "ring", d: "切换试剂后 1.8 秒内射速 +38%", chem: "交替滴定激发反应峰值", r: "常规", apply: p => { p.quickTitrate = true; } },
  { id: "cool", t: "冷却回路", syn: "术式流", icon: "ring", d: "全部术式冷却永久 -20%", chem: "铜冷盘加速能量回流", r: "精密", apply: (p, g) => { g.skillCdMul *= 0.8; } },
  { id: "pierce", t: "络合穿透针", syn: "连射流", icon: "bolt", d: "全部弹道穿透 +1", chem: "形成可溶性络合物穿透晶壳", r: "精密", apply: (p, g) => { g.pierce++; } },
  { id: "heat", t: "余热回收", syn: "术式流", icon: "fire", d: "命中与击杀能量获取 +50%", chem: "收集放热反应余热", r: "精密", apply: (p, g) => { g.energyGain *= 1.5; } },
  { id: "catalyst", t: "催化滴管", syn: "反应流", icon: "flask", d: "正确命中额外充能并减速目标 30%", chem: "催化剂抑制离子晶迁移", r: "精密", apply: p => { p.catalyst = true; } },
  { id: "buffer", t: "缓冲镜", syn: "生存", icon: "shield", d: "受伤后 3 秒自动恢复 1 格护盾", chem: "缓冲体系抵御酸碱冲击", r: "精密", apply: p => { p.buffer = true; } },
  { id: "coprecip", t: "共沉淀共振", syn: "反应流", icon: "star", d: "击破时的共沉淀爆破半径翻倍，伤害 +2", chem: "连锁晶核引发全厅沉淀崩落", r: "馆藏", apply: p => { p.coprecipLv = (p.coprecipLv || 0) + 1; } },
  { id: "multi", t: "多通道滴定", syn: "连射流", icon: "split", d: "弹道 ≥2 时射速再 +36%", chem: "自动滴定仪阵列同步运转", r: "馆藏", need: p => p.spread >= 2, apply: p => { p.fireRate *= 1.36; } },
  { id: "lowact", t: "低活化能", syn: "术式流", icon: "bolt", d: "终极技所需能量 -25（最低 40）", chem: "降低晶格崩解能垒", r: "馆藏", apply: (p, g) => { g.ultCost = Math.max(40, g.ultCost - 25); g.energy = Math.min(g.energy, g.ultCost); } },
  { id: "echo", t: "晶格回响", syn: "术式流", icon: "shield", d: "术式冷却 -15%，施法时回复 1 格护盾", chem: "共振回波修补防护罩", r: "馆藏", apply: (p, g) => { g.skillCdMul *= 0.85; p.echoShield = true; } },
  { id: "supersat", t: "过饱和结晶", syn: "反应流", icon: "star", d: "每第 4 发必为 2.5× 过饱和暴击弹", chem: "临界成核释放成倍晶体冲击", r: "馆藏", apply: p => { p.supersat = true; } }
];
