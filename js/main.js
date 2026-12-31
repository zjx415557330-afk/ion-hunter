"use strict";
/* ============ UI Controls, Interactive 3D Specimen Atlas, Draft & Touch Bindings ============ */
window.__selectedIon = "Cu2";

function needsForceLandscape() { return window.innerHeight > window.innerWidth + 8 && (isTouch || window.innerWidth <= 900); }
function viewSize() { return document.body.classList.contains("force-landscape") ? { w: window.innerHeight, h: window.innerWidth } : { w: window.innerWidth, h: window.innerHeight }; }
function viewPoint(cx, cy) { return document.body.classList.contains("force-landscape") ? { x: cy, y: window.innerWidth - cx } : { x: cx, y: cy }; }
function useTouchHud() { const v = viewSize(); return (isTouch || document.body.classList.contains("touch-seen") || needsForceLandscape()) && v.w > v.h; }

function syncRotateGate() {
  const force = needsForceLandscape();
  document.body.classList.toggle("force-landscape", force);
  $("rotate-gate").classList.add("hidden");
  if (force) {
    document.documentElement.style.setProperty("--force-w", window.innerHeight + "px");
    document.documentElement.style.setProperty("--force-h", window.innerWidth + "px");
  }
}
function syncTouchChrome() { document.body.classList.toggle("touch-play", useTouchHud()); }

function fitCanvas() {
  syncRotateGate();
  const st = $("stage"), aspect = clamp(st.clientWidth / Math.max(1, st.clientHeight), 1.3, 2.2);
  W = 1680; H = Math.round(W / aspect);
  const sc = Math.min(st.clientWidth / W, st.clientHeight / H);
  cv.style.width = Math.round(W * sc) + "px"; cv.style.height = Math.round(H * sc) + "px";
  cv.width = W; cv.height = H;
  gcv.width = Math.max(1, Math.ceil(W / 2)); gcv.height = Math.max(1, Math.ceil(H / 2));
  if (pillars.length) buildPillars();
  snapFollowCamera(); syncTouchChrome(); layoutTouchArc();
}

function canvasPos(e) {
  let sx, sy;
  if (!document.body.classList.contains("force-landscape")) {
    const r = cv.getBoundingClientRect();
    sx = (e.clientX - r.left) * (W / Math.max(1, r.width));
    sy = (e.clientY - r.top) * (H / Math.max(1, r.height));
  } else {
    const p = viewPoint(e.clientX, e.clientY), st = $("stage");
    const cw = parseFloat(cv.style.width) || st.clientWidth, ch = parseFloat(cv.style.height) || st.clientHeight;
    sx = (p.x - (st.clientWidth - cw) / 2) * (W / Math.max(1, cw));
    sy = (p.y - (st.clientHeight - ch) / 2) * (H / Math.max(1, ch));
  }
  return canvasToWorld(sx, sy);
}

function layoutTouchArc() {
  if (!useTouchHud()) return;
  const st = $("stage"), cx = st.clientWidth - 92, cy = st.clientHeight - 90, rad = 128;
  ["touch-dash", "tsk-q", "tsk-e", "tsk-r", "tsk-f", "tsk-ult"].forEach((id, i) => {
    const el = $(id); if (!el) return;
    const a = (204 - (204 - 74) * (i / 5)) * Math.PI / 180;
    el.style.left = clamp(cx + Math.cos(a) * rad - 27, 6, st.clientWidth - 60) + "px";
    el.style.top = clamp(cy - Math.sin(a) * rad - 27, 40, st.clientHeight - 60) + "px";
  });
}

function bindTap(el, fn) {
  if (!el || el.dataset.tapped) return; el.dataset.tapped = "1";
  el.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); AudioEngine.init(sfxOn, musicOn); fn(); });
}

function bindStick(zone, knob, kind) {
  const R = 68;
  const reset = () => { knob.classList.remove("live"); const i = knob.querySelector("i"); if (i) i.style.transform = "translate(0,0)"; };
  const move = e => {
    const pt = viewPoint(e.clientX, e.clientY);
    const s = kind === "move" ? stick : aimStick;
    if (!s.active || e.pointerId !== s.id) return;
    let dx = pt.x - s.ox, dy = pt.y - s.oy, l = Math.hypot(dx, dy);
    const mag = l < 8 ? 0 : Math.min(1, (l - 8) / (R - 8));
    const nx = l ? dx / l : 0, ny = l ? dy / l : 0;
    if (kind === "move") { stick.dx = nx * mag; stick.dy = ny * mag; }
    else { aimStick.dx = nx; aimStick.dy = ny; aimStick.firing = mag > 0; if (player && mag > 0) { mouse.x = player.x + nx * 180; mouse.y = player.y + ny * 180; } }
    const i = knob.querySelector("i"); if (i) i.style.transform = `translate(${nx * Math.min(1, l / R) * 34}px,${ny * Math.min(1, l / R) * 34}px)`;
  };
  zone.addEventListener("pointerdown", e => {
    if (state !== "playing") return; e.preventDefault(); AudioEngine.init(sfxOn, musicOn);
    document.body.classList.add("touch-seen"); syncTouchChrome(); layoutTouchArc();
    const pt = viewPoint(e.clientX, e.clientY), s = kind === "move" ? stick : aimStick;
    s.active = true; s.id = e.pointerId; s.ox = pt.x; s.oy = pt.y;
    knob.classList.add("live"); try { zone.setPointerCapture(e.pointerId); } catch (err) {} move(e);
  }, { passive: false });
  zone.addEventListener("pointermove", move, { passive: false });
  const end = e => {
    const s = kind === "move" ? stick : aimStick;
    if (e.pointerId === s.id) { s.active = false; s.id = null; if (kind === "move") { s.dx = 0; s.dy = 0; } else s.firing = false; reset(); }
  };
  zone.addEventListener("pointerup", end); zone.addEventListener("pointercancel", end);
}

/* Input Wiring */
cv.addEventListener("pointerdown", e => {
  if (e.pointerType === "touch") return;
  e.preventDefault(); AudioEngine.init(sfxOn, musicOn);
  lastMouseClient = { clientX: e.clientX, clientY: e.clientY };
  const p = canvasPos(lastMouseClient); mouse.x = p.x; mouse.y = p.y;
  if (e.button === 2) { cycleReagent(1); return; }
  if (e.button !== 0) return;
  mouse.down = true; firePointerId = e.pointerId; fireBuffer = 0.1;
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
});
cv.addEventListener("pointermove", e => {
  if (e.pointerType === "touch") return;
  pointerOnStage = true; lastMouseClient = { clientX: e.clientX, clientY: e.clientY };
  const p = canvasPos(lastMouseClient); mouse.x = p.x; mouse.y = p.y;
});
cv.addEventListener("pointerleave", () => { pointerOnStage = false; });
cv.addEventListener("wheel", e => { if (state === "playing") { e.preventDefault(); cycleReagent(e.deltaY > 0 ? 1 : -1); } }, { passive: false });
cv.addEventListener("contextmenu", e => e.preventDefault());
window.addEventListener("pointerup", e => { if (e.pointerId === firePointerId) { mouse.down = false; firePointerId = null; } });
window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys[k] = true;
  if (e.repeat) return;
  if (state === "upgrade" && k >= "1" && k <= "3") { const b = $("up-list").children[parseInt(k, 10) - 1]; if (b) b.click(); return; }
  if (k === "1" || k === "2" || k === "3") { const r = REAGENT_ORDER[parseInt(k, 10) - 1]; if (unlocked.has(r)) pickReagent(r); }
  if (k === "q" || k === "e" || k === "r" || k === "f" || k === " ") castSkill(k === " " ? "f" : k);
  if (k === "shift") dash();
  if (k === "v") castOverdrive();
  if (k === "p" || k === "escape") {
    if (!$("ov-manual").classList.contains("hidden")) $("ov-manual").classList.add("hidden");
    else togglePause();
  }
});
window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; mouse.down = false; stick.active = false; stick.dx = stick.dy = 0; aimStick.active = false; aimStick.firing = false; });
window.addEventListener("resize", fitCanvas);

/* UI Builders */
function buildReagentBar() {
  const bar = $("reagent-bar"), touch = $("touch-reagents");
  bar.textContent = ""; if (touch) touch.textContent = "";
  REAGENT_ORDER.forEach(k => {
    const r = REAGENTS[k], ok = unlocked.has(k);
    const b = document.createElement("button");
    b.className = "reagent" + (reagent === k && ok ? " active" : "") + (ok ? "" : " locked");
    b.style.setProperty("--rc", r.color);
    b.innerHTML = `<span class="key">${r.key}</span><div class="rn">${r.name}<em>${r.formula}</em></div><div class="rd">${ok ? r.desc : "第 6 批（第二厅）解锁"}</div>`;
    if (ok) b.onclick = () => pickReagent(k);
    bar.appendChild(b);
    if (touch) {
      const t = document.createElement("button");
      t.className = (reagent === k && ok ? "active" : "") + (ok ? "" : " locked");
      t.style.setProperty("--rc", r.color); t.textContent = r.name;
      if (ok) bindTap(t, () => pickReagent(k));
      touch.appendChild(t);
    }
  });
}

function buildSkillBar() {
  const bar = $("skill-bar"), touch = $("touch-skills");
  bar.textContent = ""; if (touch) touch.textContent = "";
  const makeBtn = (id, name, keyLabel, color, cls, fn) => {
    const b = document.createElement("button");
    b.className = "skbtn " + (cls || ""); b.id = id; b.style.setProperty("--sc", color);
    b.innerHTML = `<div class="cd-fill"></div><span class="sn">${name}</span><span class="kk">${keyLabel}</span><div class="cd hidden"></div>`;
    b.onclick = fn; return b;
  };
  SKILL_ORDER.forEach(k => {
    const s = SKILLS[k];
    const btn = makeBtn("sk-" + k, s.name, s.key, s.color, "", () => castSkill(k));
    btn.title = s.name + "｜" + s.rule + (k === "f" ? "（支持 空格 / F）" : "");
    bar.appendChild(btn);
    if (touch) {
      const t = document.createElement("button"); t.id = "tsk-" + k; t.style.setProperty("--sc", s.color);
      t.innerHTML = `<svg class="ring" viewBox="0 0 36 36"><circle class="track" cx="18" cy="18" r="15.5" pathLength="100"/><circle class="prog" cx="18" cy="18" r="15.5" pathLength="100"/></svg><span>${s.short}</span><span class="cd hidden" id="tcd-${k}"></span>`;
      bindTap(t, () => castSkill(k)); touch.appendChild(t);
    }
  });
  bar.appendChild(makeBtn("sk-ult", "晶格崩解", "V", "#ebb866", "ult", castOverdrive));
  bar.appendChild(makeBtn("sk-dash", "完美闪避", "Shift", "#6fd4e8", "", dash));
  if (touch) {
    const tu = document.createElement("button"); tu.id = "tsk-ult"; tu.style.setProperty("--sc", "#ebb866");
    tu.innerHTML = `<svg class="ring" viewBox="0 0 36 36"><circle class="track" cx="18" cy="18" r="15.5" pathLength="100"/><circle class="prog" cx="18" cy="18" r="15.5" pathLength="100"/></svg><span>崩解</span><span class="cd" id="tcd-ult">0%</span>`;
    bindTap(tu, castOverdrive); touch.appendChild(tu);
  }
  const ms = $("menu-skills"); ms.textContent = "";
  SKILL_ORDER.forEach(k => {
    const s = SKILLS[k], d = document.createElement("div"); d.className = "sk"; d.style.setProperty("--sc", s.color);
    d.innerHTML = `<span class="k">${s.key}</span><span class="n">${s.name}</span>`;
    ms.appendChild(d);
  });
  const cp = $("menu-chapters"); cp.textContent = "";
  CHAPTERS.forEach(c => { const d = document.createElement("div"); d.className = "chip"; d.innerHTML = `<b>${c.name.split(" · ")[1]}</b>${c.mech.split(" · ")[0]}`; cp.appendChild(d); });
  layoutTouchArc();
}

let lastDomHp = -1, lastDomMaxHp = -1;
function syncVitalsBar(force) {
  const wrap = $("dock-hp"), cells = $("dock-hp-cells"), txt = $("dock-hp-text");
  if (!wrap || !cells || !txt || !player) return;
  const hp = Math.max(0, player.hp), maxHp = Math.max(1, player.maxHp);
  if (!force && hp === lastDomHp && maxHp === lastDomMaxHp) return;
  const tookHit = lastDomHp > hp && lastDomHp !== -1;
  lastDomHp = hp; lastDomMaxHp = maxHp;
  if (cells.children.length !== maxHp) {
    cells.textContent = "";
    for (let i = 0; i < maxHp; i++) {
      const c = document.createElement("span");
      c.className = "hp-cell" + (i < hp ? " on" : "");
      cells.appendChild(c);
    }
  } else {
    for (let i = 0; i < maxHp; i++) cells.children[i].classList.toggle("on", i < hp);
  }
  txt.textContent = `${hp} / ${maxHp}`;
  wrap.classList.toggle("warn", hp <= 3 && hp > 2);
  wrap.classList.toggle("low", hp <= 2);
  if (tookHit) { wrap.classList.remove("hit"); void wrap.offsetWidth; wrap.classList.add("hit"); }
}

function syncSkillBar() {
  syncVitalsBar();
  const setCd = (id, rem, max) => {
    const b = $(id); if (!b) return;
    const fill = b.querySelector(".cd-fill"), cd = b.querySelector(".cd");
    if (rem > 0) {
      b.classList.remove("ready");
      if (fill) fill.style.height = clamp((rem / Math.max(0.1, max)) * 100, 0, 100) + "%";
      if (cd) { cd.classList.remove("hidden"); cd.textContent = rem.toFixed(1); }
    } else {
      b.classList.add("ready");
      if (fill) fill.style.height = "0%";
      if (cd) cd.classList.add("hidden");
    }
  };
  SKILL_ORDER.forEach(k => {
    setCd("sk-" + k, skillCd[k], SKILLS[k].cd * skillCdMul);
    const tb = $("tsk-" + k), tcd = $("tcd-" + k);
    if (tb && tcd) {
      const ring = tb.querySelector(".prog");
      if (skillCd[k] > 0) { tcd.classList.remove("hidden"); tcd.textContent = skillCd[k].toFixed(1); tb.classList.remove("ready"); if (ring) ring.style.strokeDashoffset = String(100 * (1 - skillCd[k] / (SKILLS[k].cd * skillCdMul))); }
      else { tcd.classList.add("hidden"); tb.classList.add("ready"); if (ring) ring.style.strokeDashoffset = "0"; }
    }
  });
  setCd("sk-dash", dashCd, 2.0 * dashCdMul);
  const pct = Math.min(100, Math.floor((energy / ultCost) * 100));
  const u = $("sk-ult"); if (u) {
    const cd = u.querySelector(".cd"), fill = u.querySelector(".cd-fill");
    if (fill) fill.style.height = (100 - pct) + "%";
    if (energy >= ultCost) { u.classList.add("ready"); if (cd) cd.classList.add("hidden"); }
    else { u.classList.remove("ready"); if (cd) { cd.classList.remove("hidden"); cd.textContent = pct + "%"; } }
  }
  const df = $("dock-energy-fill"), dt = $("dock-energy-text"), de = $("dock-energy");
  if (df) df.style.width = pct + "%"; if (dt) dt.textContent = pct + "%"; if (de) de.classList.toggle("full", energy >= ultCost);
  const te = $("touch-energy-fill"); if (te) te.style.width = pct + "%";
}

function renderLogs() {
  const ul = $("log-list"); ul.textContent = "";
  if (!logs.length) { ul.innerHTML = '<li class="dim">记录簿空白，等待第一次有效沉淀…</li>'; return; }
  logs.forEach(l => { const li = document.createElement("li"); if (l.dim) li.className = "dim"; li.textContent = l.t; ul.appendChild(li); });
}
function buildDiffList() {
  const box = $("diff-list"); box.textContent = "";
  Object.keys(DIFFS).forEach(k => {
    const d = DIFFS[k], b = document.createElement("button"); b.className = "diff" + (difficulty === k ? " sel" : "");
    b.innerHTML = `<b>${d.name}</b><span>${d.desc}</span>`;
    b.onclick = () => { difficulty = k; save("ionhunter.night.diff", k); buildDiffList(); AudioEngine.init(sfxOn, musicOn); AudioEngine.SFX.tick(); };
    box.appendChild(b);
  });
}
function updateFound() {
  const n = ION_KEYS.filter(k => discovered[k]).length;
  $("menu-found").textContent = `${n} / ${ION_KEYS.length}`;
  $("menu-found-txt").textContent = n === ION_KEYS.length ? "· 图谱已齐全" : "· 封存新离子即可点亮";
  $("foundbar").style.setProperty("--found", (n / ION_KEYS.length).toFixed(2));
  if (!$("ov-manual").classList.contains("hidden")) buildManual();
}
function selectAtlasIon(k) {
  window.__selectedIon = k;
  const ion = IONS[k], found = !!discovered[k];
  $("atlas-label").textContent = found ? ion.label : ion.label + " ？";
  $("atlas-mineral").textContent = ion.crystal;
  $("atlas-system").textContent = ion.cname;
  $("atlas-eq").textContent = found ? ion.eq : "尚未封存：在观测厅击破该离子晶后解锁平衡反应式。";
  $("atlas-note").textContent = ion.note;
  $("atlas-kills").textContent = String(totalKillsByType[k] || 0);
  const tags = $("atlas-tags"); tags.textContent = "";
  ion.weak.forEach(w => { const r = REAGENTS[w], sp = document.createElement("span"); sp.className = "pill"; sp.style.borderColor = r.color; sp.style.color = r.color; sp.textContent = `${r.key} ${r.name} ${r.formula}`; tags.appendChild(sp); });
  [["q", "Q 沉淀"], ["e", "E 焰色"], ["r", "R 电解"]].forEach(([sk, lab]) => {
    const hit = skillHits(sk, k), sp = document.createElement("span"); sp.className = "pill" + (hit ? "" : " off");
    if (hit) { sp.style.borderColor = SKILLS[sk].color; sp.style.color = SKILLS[sk].color; }
    sp.textContent = lab; tags.appendChild(sp);
  });
  Array.from($("manual-body").children).forEach(tr => tr.classList.toggle("sel", tr.dataset.ion === k));
  Renderer.renderAtlasPreview($("atlas-preview"), k, tNow, found);
}
function buildManual() {
  const tb = $("manual-body"); tb.textContent = "";
  ION_KEYS.forEach(k => {
    const i = IONS[k], found = !!discovered[k], tr = document.createElement("tr"); tr.dataset.ion = k;
    const wk = i.weak.map(w => `<span class="pill" style="border-color:${REAGENTS[w].color};color:${REAGENTS[w].color}">${REAGENTS[w].name}</span>`).join("");
    const sk = [["q", "Q"], ["e", "E"], ["r", "R"]].map(([s, l]) => `<span class="pill${skillHits(s, k) ? "" : " off"}" style="${skillHits(s, k) ? `border-color:${SKILLS[s].color};color:${SKILLS[s].color}` : ""}">${l}</span>`).join(" ");
    tr.innerHTML = `<td><span class="dot" style="background:${i.color};color:${i.color}"></span>${found ? i.label : i.label + "？"}</td><td>${i.cname.split(" · ")[1]}</td><td>${wk}</td><td>${sk}</td><td style="text-align:center">${totalKillsByType[k] || 0}</td>`;
    tr.onclick = () => { selectAtlasIon(k); AudioEngine.SFX.tick(); };
    tb.appendChild(tr);
  });
  selectAtlasIon(window.__selectedIon || "Cu2");
}
function renderBuildStrip(id) {
  const box = $(id); if (!box) return; box.textContent = "";
  if (!pickedUpgrades.length) { box.innerHTML = '<span class="build-chip">基础配装</span>'; return; }
  pickedUpgrades.forEach(t => { const s = document.createElement("span"); s.className = "build-chip"; s.textContent = t; box.appendChild(s); });
}
function showUpgrade() {
  state = "upgrade"; AudioEngine.SFX.upgrade(); $("stage").classList.remove("playing-cursor");
  $("up-title").textContent = endless ? `第 ${wave} 批已封存` : `第 ${wave} 批 · ${curChapter().name.split(" · ")[1]}`;
  $("up-sub").textContent = isBossWave() ? "下一批是厅室母晶！选一件强化蓝图" : `择一件观测蓝图，迎接第 ${wave + 1} 批`;
  renderBuildStrip("up-build-strip");
  const avail = UPGRADES.filter(u => !u.need || u.need(player));
  const pool = []; avail.forEach(u => { const w = u.r === "馆藏" ? 1 : u.r === "精密" ? 2 : 4; for (let i = 0; i < w; i++) pool.push(u); });
  upOptions = [];
  while (upOptions.length < 3 && pool.length) { const u = pool[Math.floor(Math.random() * pool.length)]; if (!upOptions.includes(u)) upOptions.push(u); }
  const list = $("up-list"); list.textContent = "";
  const ctxBridge = { get skillCdMul() { return skillCdMul; }, set skillCdMul(v) { skillCdMul = v; }, get dashCdMul() { return dashCdMul; }, set dashCdMul(v) { dashCdMul = v; }, get pierce() { return pierce; }, set pierce(v) { pierce = v; }, get energyGain() { return energyGain; }, set energyGain(v) { energyGain = v; }, get ultCost() { return ultCost; }, set ultCost(v) { ultCost = v; }, get energy() { return energy; }, set energy(v) { energy = v; } };
  upOptions.forEach((u, i) => {
    const b = document.createElement("button"); b.className = "up-card" + (u.r === "精密" ? " rare" : u.r === "馆藏" ? " epic" : "");
    b.innerHTML = `<div class="rar">${u.r}</div><div class="up-icon">${UP_ICONS[u.icon] || UP_ICONS.star}</div><div class="syn">${u.syn}</div><div class="t">${u.t}</div><div class="d">${u.d}</div><div class="chem">${u.chem}</div><div class="pick">按 ${i + 1} 或点选</div>`;
    b.onclick = () => { u.apply(player, ctxBridge); pickedUpgrades.push(u.t); $("ov-upgrade").classList.add("hidden"); state = "playing"; $("stage").classList.toggle("playing-cursor", !useTouchHud()); nextWave(); };
    list.appendChild(b);
  });
  $("ov-upgrade").classList.remove("hidden");
}

function buildStatBox(id) {
  const box = $(id); box.textContent = "";
  [["抵达批次", wave], ["观测值", score], ["封存数", kills], ["最高连击", maxCombo], ["完美闪避", stats.perfects],
    ["连锁反应", stats.reactions], ["术式释放", stats.skills], ["终极技", stats.ults], ["命中率", (stats.shots ? Math.round(stats.hits / stats.shots * 100) : 0) + "%"], ["时长", Math.round(stats.time) + "s"]]
    .forEach(it => { const d = document.createElement("div"); d.innerHTML = `<b>${it[1]}</b><span>${it[0]}</span>`; box.appendChild(d); });
}
function checkAch(id, cond) {
  if (!cond || achieved[id]) return; achieved[id] = true; save("ionhunter.night.ach", JSON.stringify(achieved));
  const a = ACHIEVEMENTS.find(x => x.id === id); if (!a) return;
  const el = document.createElement("div"); el.className = "ach";
  el.innerHTML = `<div class="ic">${a.ic}</div><div><div class="tt">观测成就</div><div class="nn">${a.n}</div><div class="dd">${a.d}</div></div>`;
  $("ach-stack").appendChild(el); AudioEngine.SFX.ach();
  setTimeout(() => { el.style.transition = "opacity .4s,transform .4s"; el.style.opacity = "0"; el.style.transform = "translateX(50px)"; setTimeout(() => el.remove(), 420); }, 3200);
}
function syncToggles() {
  $("tg-aim").textContent = "自动瞄准 " + (autoAim ? "开" : "关"); $("tg-aim").className = "tg" + (autoAim ? " on" : "");
  $("tg-fire").textContent = "自动连射 " + (autoFire ? "开" : "关"); $("tg-fire").className = "tg" + (autoFire ? " on" : "");
  $("tg-hint").textContent = "弱点提示 " + (hintsOn ? "开" : "关"); $("tg-hint").className = "tg" + (hintsOn ? " on" : "");
  $("ico-sfx").textContent = "音效 " + (sfxOn ? "开" : "关"); $("ico-sfx").className = "ico" + (sfxOn ? " on" : "");
  $("ico-music").textContent = "氛围 " + (musicOn ? "开" : "关"); $("ico-music").className = "ico" + (musicOn ? " on" : "");
  $("ico-fx").textContent = "光效 " + ["低", "中", "高"][fxLevel]; $("ico-fx").className = "ico" + (fxLevel > 0 ? " on" : "");
}
function setMenuChrome(on) { document.body.classList.toggle("menu-open", !!on); $("stage").classList.toggle("playing-cursor", !on && !useTouchHud()); fitCanvas(); syncTouchChrome(); }
function togglePause() {
  if (state === "playing") {
    state = "pause"; $("ov-pause").classList.remove("hidden"); $("stage").classList.remove("playing-cursor");
    renderBuildStrip("pause-build-strip");
    $("pause-sub").textContent = `护盾 ${player.hp} / ${player.maxHp} · 当前试剂 ${REAGENTS[reagent].full} · 完美闪避 ${stats.perfects}`;
  } else if (state === "pause") {
    state = "playing"; $("ov-pause").classList.add("hidden"); $("stage").classList.toggle("playing-cursor", !useTouchHud());
  }
}
function startPlaying() {
  clearWaveTimer(); AudioEngine.init(sfxOn, musicOn);
  ["log-panel", "settings-panel", "ov-menu", "ov-over", "ov-pause", "ov-upgrade", "ov-manual", "ov-victory"].forEach(id => $(id).classList.add("hidden"));
  setMenuChrome(false); resetGame(); state = "playing"; syncTouchChrome();
}
function returnMenu() {
  clearWaveTimer(); state = "menu";
  ["ov-pause", "ov-over", "ov-victory", "ov-upgrade", "ov-manual"].forEach(id => $(id).classList.add("hidden"));
  $("ov-menu").classList.remove("hidden"); setMenuChrome(true); updateFound();
  $("menu-best").textContent = best > 0 ? `馆藏旧录：${best} 分` : "";
}

$("btn-start").onclick = startPlaying;
$("btn-retry").onclick = startPlaying;
$("btn-pause-restart").onclick = startPlaying;
$("btn-resume").onclick = togglePause;
$("btn-quit").onclick = returnMenu;
$("btn-over-menu").onclick = returnMenu;
$("btn-victory-menu").onclick = returnMenu;
$("btn-endless").onclick = () => { $("ov-victory").classList.add("hidden"); endless = true; chapter = CHAPTERS.length; waveInCh = 0; state = "playing"; $("stage").classList.toggle("playing-cursor", !useTouchHud()); nextWave(); };
$("btn-manual").onclick = () => { buildManual(); $("ov-manual").classList.remove("hidden"); };
$("btn-pause-manual").onclick = () => { buildManual(); $("ov-manual").classList.remove("hidden"); };
$("btn-manual-close").onclick = () => $("ov-manual").classList.add("hidden");
$("tg-aim").onclick = () => { autoAim = !autoAim; syncToggles(); };
$("tg-fire").onclick = () => { autoFire = !autoFire; syncToggles(); };
$("tg-hint").onclick = () => { hintsOn = !hintsOn; save("ionhunter.night.hints", hintsOn ? "1" : "0"); syncToggles(); };
$("ico-sfx").onclick = () => { sfxOn = !sfxOn; save("ionhunter.night.sfx", sfxOn ? "1" : "0"); syncToggles(); AudioEngine.init(sfxOn, musicOn); if (sfxOn) AudioEngine.SFX.tick(); };
$("ico-music").onclick = () => { musicOn = !musicOn; save("ionhunter.night.music", musicOn ? "1" : "0"); syncToggles(); AudioEngine.init(sfxOn, musicOn); };
$("ico-fx").onclick = () => { fxLevel = (fxLevel + 1) % 3; save("ionhunter.night.fx", String(fxLevel)); syncToggles(); };
$("tg-pause").onclick = () => { if (state === "playing" || state === "pause") togglePause(); };
bindTap($("touch-pause"), () => { if (state === "playing" || state === "pause") togglePause(); });
bindTap($("touch-dash"), dash);
$("log-toggle").onclick = () => { $("log-panel").classList.toggle("hidden"); $("settings-panel").classList.add("hidden"); };
$("settings-toggle").onclick = () => { $("settings-panel").classList.toggle("hidden"); $("log-panel").classList.add("hidden"); };
bindStick($("move-zone"), $("move-stick"), "move");
bindStick($("aim-zone"), $("aim-stick"), "aim");

/* Boot */
for (let i = 0; i < 68; i++) ambient.push({ x: rand(0, W), y: rand(0, H), r: rand(1, 2.8), v: rand(8, 22), a: rand(0.14, 0.4), ph: rand(0, TAU) });
for (let i = 0; i < 16; i++) fgDust.push({ x: rand(0, W), y: rand(0, H), r: rand(6, 16), vx: rand(-12, 12), vy: rand(-14, -4), a: rand(0.05, 0.12), ph: rand(0, TAU) });
syncToggles(); buildDiffList(); buildReagentBar(); buildSkillBar(); syncSkillBar(); updateFound(); setMenuChrome(true);
$("ui-best").textContent = best;
$("menu-best").textContent = best > 0 ? `馆藏旧录：${best} 分` : "";
requestAnimationFrame(loop);

window.__ION = {
  get state() { return state; }, get wave() { return wave; }, get score() { return score; },
  get reagent() { return reagent; }, get energy() { return energy; }, get monsters() { return monsters; },
  start: startPlaying, pause: togglePause, cast: castSkill, dash, ult: castOverdrive,
  setReagent: pickReagent, unlockAll() { REAGENT_ORDER.forEach(k => unlocked.add(k)); buildReagentBar(); },
  fillEnergy() { energy = ultCost; syncSkillBar(); },
  killAll() { monsters.slice().forEach(m => { m.shield = 0; killMonster(m); }); waveQueue = []; }
};
