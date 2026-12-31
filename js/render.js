"use strict";
/* ============ 3D Crystals, Articulated 60fps Hunter Rig, Arena & Additive VFX ============ */
const Renderer = (() => {
  function nrm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  const LIGHT = nrm([-0.46, -0.72, -0.52]);
  const HALF = nrm([LIGHT[0], LIGHT[1], LIGHT[2] - 1]);

  function rot3(p, ay, ax) {
    const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
    const x1 = p[0] * cy - p[2] * sy, z1 = p[0] * sy + p[2] * cy;
    const y1 = p[1] * cx - z1 * sx, z2 = p[1] * sx + z1 * cx;
    return [x1, y1, z2];
  }
  function sortFaceIdx(v, idx) {
    const pts = idx.map(i => v[i]);
    const c = [0, 1, 2].map(k => pts.reduce((s, p) => s + p[k], 0) / pts.length);
    const n = nrm(c);
    const t = Math.abs(n[1]) < 0.92 ? nrm([-n[2], 0, n[0]]) : nrm([0, -n[2], n[1]]);
    const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    return idx.slice().sort((i, j) => {
      const pi = v[i], pj = v[j];
      const ai = Math.atan2((pi[0] - c[0]) * b[0] + (pi[1] - c[1]) * b[1] + (pi[2] - c[2]) * b[2], (pi[0] - c[0]) * t[0] + (pi[1] - c[1]) * t[1] + (pi[2] - c[2]) * t[2]);
      const aj = Math.atan2((pj[0] - c[0]) * b[0] + (pj[1] - c[1]) * b[1] + (pj[2] - c[2]) * b[2], (pj[0] - c[0]) * t[0] + (pj[1] - c[1]) * t[1] + (pj[2] - c[2]) * t[2]);
      return ai - aj;
    });
  }
  function cubeGeom(s) {
    return {
      v: [[-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s], [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s]],
      f: [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [3, 2, 6, 7], [0, 3, 7, 4], [1, 5, 6, 2]]
    };
  }
  function octaGeom() {
    return {
      v: [[1.18, 0, 0], [-1.18, 0, 0], [0, 1.32, 0], [0, -1.24, 0], [0, 0, 1.18], [0, 0, -1.18]],
      f: [[2, 0, 4], [2, 4, 1], [2, 1, 5], [2, 5, 0], [3, 4, 0], [3, 1, 4], [3, 5, 1], [3, 0, 5]]
    };
  }
  function hexPrismGeom(h, r) {
    const v = [];
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; v.push([Math.cos(a) * r, -h, Math.sin(a) * r]); }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; v.push([Math.cos(a) * r * 1.04, 0, Math.sin(a) * r * 1.04]); }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; v.push([Math.cos(a) * r * 0.94, h, Math.sin(a) * r * 0.94]); }
    const f = [[0, 1, 2, 3, 4, 5], [17, 16, 15, 14, 13, 12]];
    for (let i = 0; i < 6; i++) {
      f.push([i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i]);
      f.push([6 + i, 6 + (i + 1) % 6, 12 + (i + 1) % 6, 12 + i]);
    }
    return { v, f };
  }
  function plateGeom(w, h, d, sh) {
    const s = sh || 0;
    return {
      v: [[-w + s, -h, -d], [w + s, -h, -d], [w - s, h, -d], [-w - s, h, -d], [-w + s, -h, d], [w + s, -h, d], [w - s, h, d], [-w - s, h, d]],
      f: [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [3, 2, 6, 7], [0, 3, 7, 4], [1, 5, 6, 2]]
    };
  }
  function rhomGeom() {
    return {
      v: [[-0.78, -0.62, -0.7], [0.78, -0.62, -0.7], [0.78, 0.62, -0.7], [-0.78, 0.62, -0.7], [-0.42, -0.62, 0.7], [1.14, -0.62, 0.7], [1.14, 0.62, 0.7], [-0.42, 0.62, 0.7]],
      f: [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [3, 2, 6, 7], [0, 3, 7, 4], [1, 5, 6, 2]]
    };
  }
  function bipyGeom() {
    const v = [[0, -1.66, 0], [0, 1.58, 0]];
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; v.push([Math.cos(a) * 0.76, -0.44, Math.sin(a) * 0.76]); }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; v.push([Math.cos(a) * 0.88, 0, Math.sin(a) * 0.88]); }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; v.push([Math.cos(a) * 0.76, 0.44, Math.sin(a) * 0.76]); }
    const f = [];
    for (let i = 0; i < 6; i++) {
      f.push([0, 2 + (i + 1) % 6, 2 + i]);
      f.push([1, 14 + i, 14 + (i + 1) % 6]);
      f.push([2 + i, 2 + (i + 1) % 6, 8 + (i + 1) % 6, 8 + i]);
      f.push([8 + i, 8 + (i + 1) % 6, 14 + (i + 1) % 6, 14 + i]);
    }
    return { v, f };
  }
  function scalenoGeom() {
    const v = [[0, -1.72, 0], [0, 1.68, 0]];
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6, r = i % 2 ? 0.54 : 0.98; v.push([Math.cos(a) * r, i % 2 ? 0.22 : -0.22, Math.sin(a) * r]); }
    const f = [];
    for (let i = 0; i < 6; i++) { f.push([0, 2 + (i + 1) % 6, 2 + i]); f.push([1, 2 + i, 2 + (i + 1) % 6]); }
    return { v, f };
  }
  function dodecaGeom() {
    const phi = (1 + Math.sqrt(5)) / 2, v = [];
    [-1, 1].forEach(x => [-1, 1].forEach(y => [-1, 1].forEach(z => v.push([x, y, z]))));
    [-1, 1].forEach(a => [-1, 1].forEach(b => {
      v.push([0, a / phi, b * phi]); v.push([a / phi, b * phi, 0]); v.push([a * phi, 0, b / phi]);
    }));
    const norms = [];
    [-1, 1].forEach(a => [-1, 1].forEach(b => {
      norms.push([0, a * phi, b]); norms.push([a, 0, b * phi]); norms.push([a * phi, b, 0]);
    }));
    const f = norms.map(n => {
      const nn = nrm(n); let mx = -1e9;
      v.forEach(p => { mx = Math.max(mx, p[0] * nn[0] + p[1] * nn[1] + p[2] * nn[2]); });
      const idx = [];
      v.forEach((p, i) => { if (p[0] * nn[0] + p[1] * nn[1] + p[2] * nn[2] > mx - 0.03) idx.push(i); });
      return sortFaceIdx(v, idx);
    });
    return { v: v.map(p => [p[0] * 0.72, p[1] * 0.72, p[2] * 0.72]), f };
  }

  const GEOMS = {
    cube: cubeGeom(0.46),
    dod: dodecaGeom(),
    octa: octaGeom(),
    hexL: hexPrismGeom(1.42, 0.4),
    hexM: hexPrismGeom(0.82, 0.3),
    hexS: hexPrismGeom(0.56, 0.24),
    plateA: plateGeom(1.16, 0.27, 0.5, 0.2),
    plateB: plateGeom(1.0, 0.25, 0.44, 0.14),
    plateC: plateGeom(0.92, 0.22, 0.4, 0.05),
    rhom: rhomGeom(),
    scal: scalenoGeom(),
    bipy: bipyGeom()
  };

  function drawMeshAt(c, geom, x, y, scale, ay, ax, col, material, flash) {
    const verts = geom.v.map(p => {
      const r = rot3(p, ay, ax);
      const persp = 1.68 / (1.68 + r[2] * 0.3);
      return { x: x + r[0] * scale * persp, y: y + r[1] * scale * persp * 0.9, z: r[2], p: r };
    });
    const metal = material === "metal", glass = material === "glass", plate = material === "plate";
    const cx0 = verts.reduce((s, p) => s + p.p[0], 0) / verts.length;
    const cy0 = verts.reduce((s, p) => s + p.p[1], 0) / verts.length;
    const cz0 = verts.reduce((s, p) => s + p.p[2], 0) / verts.length;
    const lit = geom.f.map(idx => {
      const pts = idx.map(i => verts[i]);
      const z = pts.reduce((s, p) => s + p.z, 0) / pts.length;
      const a = pts[0].p, b = pts[1].p, d = pts[2].p;
      let n = nrm([(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])]);
      const fx = pts.reduce((s, p) => s + p.p[0], 0) / pts.length;
      const fy = pts.reduce((s, p) => s + p.p[1], 0) / pts.length;
      const fz = pts.reduce((s, p) => s + p.p[2], 0) / pts.length;
      if (n[0] * (fx - cx0) + n[1] * (fy - cy0) + n[2] * (fz - cz0) < 0) n = [-n[0], -n[1], -n[2]];
      return { pts, z, n };
    }).sort((a, b) => b.z - a.z);

    const paint = (f, back) => {
      const nd = Math.max(0, f.n[0] * LIGHT[0] + f.n[1] * LIGHT[1] + f.n[2] * LIGHT[2]);
      const rim = Math.pow(1 - Math.max(0, -f.n[2]), 1.6);
      const spec = Math.pow(Math.max(0, f.n[0] * HALF[0] + f.n[1] * HALF[1] + f.n[2] * HALF[2]), metal ? 16 : 26);
      const shade = 0.08 + nd * (metal ? 0.92 : 0.96) + (flash || 0) * 0.45;
      const dark = mixHex(col, metal ? "#120c04" : plate ? "#081612" : "#050b14", metal ? 0.7 : 0.76);
      const mid = mixHex(col, metal ? "#8a6a28" : "#22344e", 0.06);
      const hi = lighten(col, glass ? 0.56 : 0.52);
      const fill = mixHex(mixHex(dark, mid, Math.min(1, shade * 1.2)), hi, Math.max(0, shade - 0.16));
      const cx = f.pts.reduce((s, p) => s + p.x, 0) / f.pts.length;
      const cy = f.pts.reduce((s, p) => s + p.y, 0) / f.pts.length;
      const grd = c.createLinearGradient(cx + LIGHT[0] * scale * 1.15, cy + LIGHT[1] * scale * 1.15, cx - LIGHT[0] * scale, cy - LIGHT[1] * scale);
      grd.addColorStop(0, lighten(fill, 0.28 + spec * 0.48));
      grd.addColorStop(0.5, fill);
      grd.addColorStop(1, mixHex(fill, "#04070e", 0.42));
      c.beginPath();
      f.pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
      c.closePath();
      c.save();
      if (back) c.globalAlpha *= 0.24;
      c.fillStyle = grd; c.fill();
      if (!back && spec > 0.06) {
        c.fillStyle = metal ? `rgba(255,244,210,${0.22 + spec * 0.72})` : `rgba(255,252,244,${0.12 + spec * 0.68})`;
        c.fill();
      }
      c.strokeStyle = back ? "rgba(6,10,18,.42)" : "rgba(4,7,14,.94)";
      c.lineWidth = Math.max(1.0, scale * (back ? 0.025 : 0.052));
      c.stroke();
      if (!back) {
        c.strokeStyle = rgba(metal ? "#ffe7b0" : "#fff9ee", 0.56 + nd * 0.34 + rim * 0.2);
        c.lineWidth = Math.max(0.7, scale * 0.026);
        c.stroke();
      }
      c.restore();
    };
    if (glass) lit.filter(f => f.n[2] > 0.02).forEach(f => paint(f, true));
    lit.filter(f => glass ? f.n[2] <= 0.08 : f.n[2] < 0.04).forEach(f => paint(f, false));
  }

  function drawIonSpecimen(c, type, x, y, scale, ay, ax, opt) {
    opt = opt || {};
    const ion = IONS[type], col = opt.color || ion.color, flash = opt.flash || 0;
    c.save();
    if (opt.alpha !== undefined) c.globalAlpha = opt.alpha;
    c.translate(x, y);
    if (!opt.noStand) {
      c.fillStyle = "rgba(0,0,0,.52)";
      c.beginPath(); c.ellipse(scale * 0.06, scale * 1.15, scale * 1.05, scale * 0.26, 0, 0, TAU); c.fill();
      c.strokeStyle = rgba("#c9a86a", 0.52); c.lineWidth = Math.max(0.8, scale * 0.028);
      c.beginPath(); c.ellipse(0, scale * 1.06, scale * 0.9, scale * 0.21, 0, 0, TAU); c.stroke();
    }
    const g = c.createRadialGradient(-scale * 0.14, -scale * 0.2, scale * 0.05, 0, 0, scale * 1.45);
    g.addColorStop(0, rgba(lighten(col, 0.3), 0.28 + flash * 0.3));
    g.addColorStop(0.55, rgba(col, 0.08));
    g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, scale * 1.45, 0, TAU); c.fill();

    if (type === "Cu2") {
      drawMeshAt(c, GEOMS.hexM, -scale * 0.58, scale * 0.32, scale * 0.68, ay * 0.28 - 0.55, ax, mixHex(col, "#246482", 0.18), "glass", flash);
      drawMeshAt(c, GEOMS.hexS, scale * 0.56, scale * 0.36, scale * 0.68, ay * 0.28 + 0.85, ax, lighten(col, 0.14), "glass", flash);
      drawMeshAt(c, GEOMS.hexL, 0, -scale * 0.06, scale * 1.0, ay * 0.28 + 0.2, ax, col, "glass", flash);
    } else if (type === "Fe3") {
      drawMeshAt(c, GEOMS.cube, -scale * 0.66, scale * 0.4, scale * 0.96, ay * 0.26 + 1.1, ax, mixHex(col, "#c4842c", 0.18), "metal", flash);
      drawMeshAt(c, GEOMS.dod, scale * 0.64, scale * 0.3, scale * 0.52, ay * 0.26 - 0.7, ax, "#f0cf7d", "metal", flash);
      drawMeshAt(c, GEOMS.dod, 0, -scale * 0.08, scale * 0.94, ay * 0.26 + 0.36, ax, col, "metal", flash);
    } else if (type === "Fe2") {
      drawMeshAt(c, GEOMS.plateA, -scale * 0.14, scale * 0.44, scale * 0.92, ay * 0.24 - 0.4, ax, mixHex(col, "#1e6a4a", 0.24), "plate", flash);
      drawMeshAt(c, GEOMS.plateB, scale * 0.14, scale * 0.08, scale * 0.92, ay * 0.24 - 0.1, ax, mixHex(col, "#2e8c62", 0.12), "glass", flash);
      drawMeshAt(c, GEOMS.plateB, -scale * 0.06, -scale * 0.26, scale * 0.88, ay * 0.24 + 0.22, ax, col, "glass", flash);
    } else if (type === "Mg2") {
      drawMeshAt(c, GEOMS.octa, -scale * 0.62, scale * 0.28, scale * 0.56, ay * 0.3 + 1.0, ax, lighten(col, 0.08), "glass", flash);
      drawMeshAt(c, GEOMS.octa, scale * 0.62, scale * 0.24, scale * 0.6, ay * 0.3 - 0.6, ax, lighten(col, 0.18), "glass", flash);
      drawMeshAt(c, GEOMS.octa, 0, -scale * 0.06, scale * 0.92, ay * 0.3 + 0.34, ax, col, "glass", flash);
    } else if (type === "Ca2") {
      drawMeshAt(c, GEOMS.rhom, -scale * 0.64, scale * 0.3, scale * 0.66, ay * 0.26 - 0.5, ax, mixHex(col, "#c45a48", 0.2), "glass", flash);
      drawMeshAt(c, GEOMS.scal, scale * 0.62, -scale * 0.12, scale * 0.64, ay * 0.26 + 0.85, ax, lighten(col, 0.1), "glass", flash);
      drawMeshAt(c, GEOMS.rhom, 0, -scale * 0.06, scale * 0.96, ay * 0.26 + 0.36, ax, col, "glass", flash);
    } else if (type === "Ba2") {
      drawMeshAt(c, GEOMS.plateC, -scale * 0.08, scale * 0.28, scale * 0.96, ay * 0.22 - 0.5, ax, mixHex(col, "#8a6a28", 0.16), "metal", flash);
      drawMeshAt(c, GEOMS.plateC, scale * 0.12, 0, scale * 0.92, ay * 0.22 + 0.24, ax, col, "metal", flash);
      drawMeshAt(c, GEOMS.hexS, scale * 0.56, -scale * 0.26, scale * 0.54, ay * 0.22 + 1.2, ax, lighten(col, 0.14), "metal", flash);
    } else if (type === "Ag") {
      c.lineCap = "round";
      for (let i = 0; i < 8; i++) {
        const a = ay * 0.4 + i * TAU / 8;
        const x2 = Math.cos(a) * scale * 1.38, y2 = Math.sin(a) * scale * 1.12;
        const mx = Math.cos(a + 0.34) * scale * 0.78, my = Math.sin(a + 0.34) * scale * 0.62;
        c.strokeStyle = "#46504d"; c.lineWidth = Math.max(3.6, scale * 0.14);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(mx, my, x2, y2); c.stroke();
        c.strokeStyle = "#e2eaec"; c.lineWidth = Math.max(1.8, scale * 0.07);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(mx, my, x2, y2); c.stroke();
        drawMeshAt(c, GEOMS.octa, x2, y2, scale * 0.18, ay * 0.3 + i, 0.7, "#f6fafb", "metal", flash);
      }
      drawMeshAt(c, GEOMS.octa, 0, 0, scale * 0.54, ay * 0.3 + 0.4, 0.7, "#e8f0f2", "metal", flash);
    } else {
      drawMeshAt(c, GEOMS.hexM, 0, scale * 0.1, scale * 0.85, ay * 0.28 + 0.18, ax, mixHex(col, "#6a4ea8", 0.14), "glass", flash);
      drawMeshAt(c, GEOMS.bipy, 0, -scale * 0.04, scale * 1.1, ay * 0.3 + 0.22, ax, col, "glass", flash);
      drawMeshAt(c, GEOMS.bipy, scale * 0.52, scale * 0.3, scale * 0.42, ay * 0.3 - 0.6, ax, lighten(col, 0.16), "glass", flash);
    }
    if (flash > 0.05) {
      c.globalAlpha = (opt.alpha === undefined ? 1 : opt.alpha) * 0.38 * flash;
      c.fillStyle = "#fffaf0";
      c.beginPath(); c.arc(0, 0, scale * 0.75, 0, TAU); c.fill();
    }
    c.restore();
  }

  /* ============ 2-Bone IK Helper & Heroic 60fps Alchemist Hunter Rig ============ */
  function solve2BoneIK(sx, sy, tx, ty, l1, l2, flip) {
    const dx = tx - sx, dy = ty - sy;
    const rawD = Math.hypot(dx, dy) || 0.0001;
    const d = clamp(rawD, Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.001);
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const base = Math.atan2(dy, dx);
    const bend = Math.acos(cosA) * (flip ? -1 : 1);
    return { x: sx + Math.cos(base + bend) * l1, y: sy + Math.sin(base + bend) * l1 };
  }

  const HUNTER_SCALE = 1.34;

  function getHunterMuzzle(p, aim) {
    const a = aim == null ? (p.aim || 0) : aim;
    const rec = (p.recoil || 0) * 10;
    const lift = p.ultLift || 0;
    const px = p.x, py = p.y + 18;
    const shX = Math.cos(a) * 5;
    const shY = -30 + Math.sin(a) * 3.5;
    const reach = 47 - rec;
    return {
      x: px + (shX + Math.cos(a) * reach) * HUNTER_SCALE,
      y: py + (shY - lift / HUNTER_SCALE + Math.sin(a) * reach) * HUNTER_SCALE
    };
  }

  function drawHunter(c, p, tNow, reagent, shields, opts) {
    opts = opts || {};
    const alpha = opts.alpha === undefined ? 1 : opts.alpha;
    const isGhost = !!opts.isGhost;
    const ultPhase = opts.ultPhase || 0;
    const ultActive = ultPhase > 0;
    const lift = isGhost ? 0 : (p.ultLift || 0);
    const aim = p.aim || 0;
    const yawX = Math.cos(aim), yawY = Math.sin(aim);
    const isBack = yawY < -0.32;
    const face = yawX >= 0 ? 1 : -1;
    const rc = REAGENTS[reagent] ? REAGENTS[reagent].color : "#6fd4e8";
    const walk = p.walk || 0;
    const stride = p.stride || 0;
    const recoil = p.recoil || 0;
    const hurt = p.hurtT > 0 ? clamp(p.hurtT / 0.36, 0, 1) : 0;
    const castK = p.castMax && p.castT > 0 ? Math.sin(clamp(1 - p.castT / p.castMax, 0, 1) * Math.PI) : 0;
    const breath = Math.sin(tNow * 2.5) * 1.1;
    const stepLift = ultActive ? 0 : Math.abs(Math.sin(stride)) * 4.8 * walk;
    const bob = -stepLift + breath * (1 - walk * 0.55) - castK * (ultActive ? 1.5 : 3.6);
    const leanX = ultActive ? clamp(yawX * 0.06, -0.06, 0.06) : clamp((p.vx || 0) / Math.max(1, p.speed || 280), -1, 1) * 0.13;
    const moveAng = Math.hypot(p.vx || 0, p.vy || 0) > 12 ? Math.atan2(p.vy, p.vx) : aim;
    const footPivotX = p.x, footPivotY = p.y + 18;

    c.save();
    c.globalAlpha = alpha;

    // 1. Dynamic Contact Shadow (shrinks & softens when levitating during Ultimate)
    const liftScale = clamp(1 - lift / 56, 0.55, 1);
    const shW = (30 - Math.abs(Math.sin(stride)) * 3.5 * walk) * liftScale;
    const sg = c.createRadialGradient(footPivotX, footPivotY + 4, 2, footPivotX, footPivotY + 4, shW + 10);
    sg.addColorStop(0, `rgba(0,0,0,${(0.68 * liftScale).toFixed(2)})`);
    sg.addColorStop(0.55, `rgba(0,0,0,${(0.28 * liftScale).toFixed(2)})`);
    sg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = sg;
    c.beginPath(); c.ellipse(footPivotX, footPivotY + 5, shW + 8, 10.5 * liftScale, 0, 0, TAU); c.fill();

    // 2. Ground Alchemical Status Magic Ring
    if ((castK > 0.04 || opts.frenzyT > 0 || opts.switchBoostT > 0 || opts.perfectT > 0 || ultActive) && !isGhost) {
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(footPivotX, footPivotY + 2);
      c.scale(1, 0.36);
      const col = ultActive ? "#f0d8a2" : opts.perfectT > 0 ? "#fff4c0" : opts.frenzyT > 0 ? "#f0d8a2" : castK > 0.04 ? rc : "#6fd4e8";
      const rr = 42 + castK * 14 + (ultActive ? 16 : 0) + (opts.frenzyT > 0 ? 8 : 0);
      c.rotate(tNow * (ultActive ? 2.4 : opts.frenzyT > 0 ? 3.1 : 1.5));
      c.strokeStyle = rgba(col, ultActive ? 0.92 : 0.72); c.lineWidth = ultActive ? 3.2 : 2.6;
      c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.stroke();
      c.strokeStyle = rgba("#fffaf0", 0.56); c.lineWidth = 1.4;
      c.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6; i ? c.lineTo(Math.cos(a) * rr * 0.86, Math.sin(a) * rr * 0.86) : c.moveTo(Math.cos(a) * rr * 0.86, Math.sin(a) * rr * 0.86); }
      c.closePath(); c.stroke();
      c.restore();
    }

    // 3. 7-Node Dual-Layer Velvet Cape (world-space physics behind character)
    if (p.cape && p.cape.length >= 2) {
      const lPts = [], rPts = [], innerL = [], innerR = [];
      for (let i = 0; i < p.cape.length; i++) {
        const nd = p.cape[i], t = i / (p.cape.length - 1);
        const flare = ultActive ? t * 14 : t * (walk * 5);
        const w = 14 + t * 21 + flare;
        const prev = i > 0 ? p.cape[i - 1] : { x: p.x, y: p.y - 26 };
        const dx = nd.x - prev.x, dy = nd.y - prev.y, l = Math.hypot(dx, dy) || 1;
        const nx = -dy / l, ny = dx / l;
        const wave = Math.sin(tNow * (ultActive ? 10 : 6.2) - i * 0.95) * (2 + walk * 5 + (ultActive ? 6 : 0)) * t;
        lPts.push({ x: nd.x + nx * w + wave * 0.55, y: nd.y + ny * w - lift * (1 - t * 0.72) });
        rPts.push({ x: nd.x - nx * w + wave * 0.55, y: nd.y - ny * w - lift * (1 - t * 0.72) });
        innerL.push({ x: nd.x + nx * (w * 0.74) + wave * 0.45, y: nd.y + ny * (w * 0.74) - lift * (1 - t * 0.72) });
        innerR.push({ x: nd.x - nx * (w * 0.74) + wave * 0.45, y: nd.y - ny * (w * 0.74) - lift * (1 - t * 0.72) });
      }
      c.save();
      // Deep crimson-plum inner silk lining peeking at flared edges
      const tail = p.cape[p.cape.length - 1];
      const lig = c.createLinearGradient(p.x, p.y - 26 - lift, tail.x, tail.y + 4);
      lig.addColorStop(0, "#6e253b"); lig.addColorStop(0.55, "#421525"); lig.addColorStop(1, "#220a14");
      c.fillStyle = lig;
      c.beginPath();
      c.moveTo(lPts[0].x, lPts[0].y + 2);
      for (let i = 1; i < lPts.length; i++) c.lineTo(lPts[i].x, lPts[i].y + 3);
      for (let i = rPts.length - 1; i >= 0; i--) c.lineTo(rPts[i].x, rPts[i].y + 3);
      c.closePath(); c.fill();

      // Outer sapphire velvet mantle
      const cg = c.createLinearGradient(p.x, p.y - 26 - lift, tail.x, tail.y);
      cg.addColorStop(0, "#355180"); cg.addColorStop(0.5, "#1b2d4a"); cg.addColorStop(1, "#0d1628");
      c.fillStyle = cg;
      c.beginPath();
      c.moveTo(lPts[0].x, lPts[0].y);
      for (let i = 1; i < lPts.length; i++) c.lineTo(lPts[i].x, lPts[i].y);
      c.lineTo(tail.x, tail.y + 6 - lift * 0.28);
      for (let i = rPts.length - 1; i >= 0; i--) c.lineTo(rPts[i].x, rPts[i].y);
      c.closePath(); c.fill();

      // Subtle pleated velvet highlight ribs
      c.strokeStyle = rgba("#8cb4e4", 0.24); c.lineWidth = 1.6;
      c.beginPath();
      for (let i = 0; i < p.cape.length; i++) {
        const yOff = lift * (1 - (i / (p.cape.length - 1)) * 0.72);
        i ? c.lineTo(p.cape[i].x, p.cape[i].y - yOff) : c.moveTo(p.cape[i].x, p.cape[i].y - yOff);
      }
      c.moveTo(innerL[0].x, innerL[0].y); for (let i = 1; i < innerL.length; i++) c.lineTo(innerL[i].x, innerL[i].y);
      c.moveTo(innerR[0].x, innerR[0].y); for (let i = 1; i < innerR.length; i++) c.lineTo(innerR[i].x, innerR[i].y);
      c.stroke();

      // Double-line antique-brass brocade trim & glowing crystal hem
      c.strokeStyle = rgba("#c9a86a", 0.72); c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(lPts[0].x, lPts[0].y); for (let i = 1; i < lPts.length; i++) c.lineTo(lPts[i].x, lPts[i].y);
      c.moveTo(rPts[0].x, rPts[0].y); for (let i = 1; i < rPts.length; i++) c.lineTo(rPts[i].x, rPts[i].y);
      c.stroke();
      c.strokeStyle = rgba("#e7cd92", 0.92); c.lineWidth = 2.1;
      c.beginPath();
      c.moveTo(lPts[lPts.length - 1].x, lPts[lPts.length - 1].y);
      c.lineTo(tail.x, tail.y + 6 - lift * 0.28);
      c.lineTo(rPts[rPts.length - 1].x, rPts[rPts.length - 1].y);
      c.stroke();
      c.strokeStyle = rgba(ultActive ? "#f0d8a2" : rc, 0.52); c.lineWidth = 1.3;
      c.stroke();
      c.restore();
    }

    // 4. Local Scaled Heroic Character Transform
    c.save();
    c.translate(footPivotX, footPivotY - lift);
    c.scale(HUNTER_SCALE, HUNTER_SCALE);
    c.translate(0, bob);
    c.transform(1, 0, leanX, 1, 0, 0);

    // Ultimate Ascension Saint-Halo behind shoulders
    if (ultActive && !isGhost) {
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(0, -34);
      const hp = 0.78 + 0.22 * Math.sin(tNow * 10);
      const hg = c.createRadialGradient(0, 0, 8, 0, 0, 56);
      hg.addColorStop(0, rgba("#fff8dc", 0.55 * hp)); hg.addColorStop(0.5, rgba("#ebb866", 0.22 * hp)); hg.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = hg; c.beginPath(); c.arc(0, 0, 56, 0, TAU); c.fill();
      c.rotate(tNow * 1.15);
      c.strokeStyle = rgba("#f4dfa8", 0.92); c.lineWidth = 2.0;
      c.beginPath(); c.arc(0, 0, 31, 0, TAU); c.stroke();
      c.strokeStyle = rgba("#8fd0e0", 0.7); c.lineWidth = 1.2;
      c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        c.strokeStyle = i % 2 ? rgba("#8fd0e0", 0.85) : rgba("#fff6dc", 0.95);
        c.lineWidth = i % 2 ? 1.1 : 1.7;
        c.beginPath(); c.moveTo(Math.cos(a) * 26, Math.sin(a) * 26); c.lineTo(Math.cos(a) * (i % 2 ? 38 : 48), Math.sin(a) * (i % 2 ? 38 : 48)); c.stroke();
      }
      c.restore();
    }

    // Helper: Ornate Alchemical Pressure Condenser Backpack
    const drawBackpack = () => {
      c.save();
      const bx = isBack ? 0 : -face * 10;
      const by = -22;
      // Riveted brass main frame
      const bg = c.createLinearGradient(bx - 9, by - 11, bx + 9, by + 11);
      bg.addColorStop(0, "#503b22"); bg.addColorStop(0.45, "#2b2016"); bg.addColorStop(1, "#14100b");
      c.fillStyle = bg; c.strokeStyle = "#c9a86a"; c.lineWidth = 1.3;
      roundRect(c, bx - 9.5, by - 11, 19, 21, 3); c.fill(); c.stroke();
      // Twin transparent pressure vials with animated sloshing fluid
      [-4.6, 4.6].forEach((vx, idx) => {
        c.fillStyle = "rgba(8,14,26,.92)";
        roundRect(c, bx + vx - 3.2, by - 9.5, 6.4, 15.5, 2.5); c.fill();
        const level = 0.62 + Math.sin(tNow * 4 + idx * 1.8) * 0.1 + (ultActive ? 0.18 : 0);
        const fh = 13.5 * clamp(level, 0.25, 0.92);
        const fg = c.createLinearGradient(0, by + 5 - fh, 0, by + 5);
        fg.addColorStop(0, lighten(rc, 0.45)); fg.addColorStop(1, mixHex(rc, "#091826", 0.35));
        c.fillStyle = fg;
        roundRect(c, bx + vx - 2.3, by + 5.2 - fh, 4.6, fh, 1.5); c.fill();
        // Rising micro-bubble
        const bY = by + 4 - ((tNow * 14 + idx * 5) % Math.max(4, fh - 1));
        c.fillStyle = "rgba(255,255,255,.85)";
        c.beginPath(); c.arc(bx + vx + Math.sin(tNow * 7 + idx) * 0.8, bY, 0.85, 0, TAU); c.fill();
        // Glass rim + domed brass valve caps
        c.strokeStyle = "rgba(244,235,217,.45)"; c.lineWidth = 0.7;
        roundRect(c, bx + vx - 3.1, by - 9.5, 6.2, 15.5, 2.5); c.stroke();
        c.fillStyle = "#e0c48a";
        roundRect(c, bx + vx - 3.5, by - 12, 7, 3, 1); c.fill();
        c.fillStyle = "#967236";
        roundRect(c, bx + vx - 3.5, by + 5, 7, 2.6, 1); c.fill();
      });
      // Center gauge valve & glowing core
      if (isBack) {
        c.fillStyle = "#c9a86a"; c.beginPath(); c.arc(bx, by - 1, 3.6, 0, TAU); c.fill();
        c.fillStyle = ultActive ? "#fff6d8" : rc; c.beginPath(); c.arc(bx, by - 1, 1.8, 0, TAU); c.fill();
        // Curved copper pressure tube toward rifle side
        c.strokeStyle = "#b87448"; c.lineWidth = 2.1; c.lineCap = "round";
        c.beginPath(); c.moveTo(bx + 7, by + 3); c.quadraticCurveTo(bx + 15, by + 6, bx + 13 * face, by - 4); c.stroke();
      }
      c.restore();
    };
    if (!isBack) drawBackpack();

    // 5. Articulated 2-Bone Legs & High Buckled Alchemist Boots
    const stepX = Math.cos(moveAng) * 8.5 * walk;
    const stepY = Math.sin(moveAng) * 4.2 * walk;
    const legs = [
      { side: -1, ph: stride + Math.PI, hipX: -5.4, back: Math.sin(stride + Math.PI) < 0 },
      { side: 1, ph: stride, hipX: 5.4, back: Math.sin(stride) < 0 }
    ].sort((a, b) => (b.back ? 1 : 0) - (a.back ? 1 : 0));

    legs.forEach(lg => {
      const s = Math.sin(lg.ph);
      const footX = ultActive ? lg.hipX * 1.15 + lg.side * 2.5 : lg.hipX + stepX * s;
      const footY = ultActive ? -2.5 + Math.sin(tNow * 5 + lg.side) * 2.4 + (lg.side > 0 ? -3.5 : 1) : -1 + stepY * s - Math.max(0, s) * 6.5 * walk;
      const knee = solve2BoneIK(lg.hipX, -15, footX, footY - 3, 9.2, 9.2, yawX < 0);
      // Dark tailored thigh breeches
      c.strokeStyle = lg.back ? "#141c2c" : "#1f2c42"; c.lineWidth = 6.8; c.lineCap = "round";
      c.beginPath(); c.moveTo(lg.hipX, -15); c.lineTo(knee.x, knee.y); c.stroke();
      // High leather boot shaft
      c.strokeStyle = lg.back ? "#261a11" : "#3a2719"; c.lineWidth = 6.0;
      c.beginPath(); c.moveTo(knee.x, knee.y); c.lineTo(footX, footY - 2.5); c.stroke();
      // Brass-rimmed knee-guard
      c.fillStyle = lg.back ? "#382616" : "#543922"; c.strokeStyle = "#c9a86a"; c.lineWidth = 0.95;
      c.beginPath(); c.ellipse(knee.x, knee.y, 3.6, 2.8, 0, 0, TAU); c.fill(); c.stroke();
      // Boot sole, heel, sculpted toe-cap & brass buckle strap
      c.fillStyle = "#100c09";
      c.beginPath(); c.ellipse(footX + face * 1.6, footY + 1.1, 6.2, 3.0, 0, 0, TAU); c.fill();
      c.fillStyle = lg.back ? "#362417" : "#4f3622";
      c.beginPath(); c.ellipse(footX + face * 1.4, footY - 0.5, 5.4, 2.8, 0, 0, TAU); c.fill();
      c.fillStyle = "rgba(244,225,190,.28)";
      c.beginPath(); c.ellipse(footX + face * 3.1, footY - 1.2, 2.0, 1.1, 0, 0, TAU); c.fill();
      c.fillStyle = "#c9a86a";
      c.fillRect(footX - 3.1, footY - 5.2, 6.2, 1.7);
      c.fillStyle = "#f4dfb0";
      c.fillRect(footX + face * 1.0 - 1, footY - 5.7, 2.2, 2.6);
    });

    // Helper: 2-Bone IK Arms & Masterwork Arcane-Brass Reagent Carbine
    const drawRifleAndArms = () => {
      const shBackX = -face * 8.5, shFrontX = face * 8.5, shY = -28;
      const pivX = Math.cos(aim) * 4.5, pivY = -25.5 + Math.sin(aim) * 3;
      const rx = pivX - Math.cos(aim) * recoil * 8.5, ry = pivY - Math.sin(aim) * recoil * 8.5;
      const toW = (lx, ly) => ({ x: rx + lx * Math.cos(aim) - ly * Math.sin(aim), y: ry + lx * Math.sin(aim) + ly * Math.cos(aim) });
      const stockGrip = toW(-5, 3.2), foreGrip = toW(16, 3.0);

      // Helper for IK arm
      const drawArm = (sx, sy, target, flip, front) => {
        const el = solve2BoneIK(sx, sy, target.x, target.y, 12.2, 11.8, flip);
        // Dark tailored coat sleeve
        c.strokeStyle = front ? "#1e2e49" : "#152136"; c.lineWidth = 6.0; c.lineCap = "round"; c.lineJoin = "round";
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(el.x, el.y); c.lineTo(target.x, target.y); c.stroke();
        // Subtle sleeve brass edge seam
        c.strokeStyle = rgba("#c9a86a", front ? 0.55 : 0.35); c.lineWidth = 0.9;
        c.stroke();
        // Engraved brass cuff near gauntlet
        const cA = Math.atan2(target.y - el.y, target.x - el.x);
        const cx = target.x - Math.cos(cA) * 3.8, cy = target.y - Math.sin(cA) * 3.8;
        c.save(); c.translate(cx, cy); c.rotate(cA);
        c.fillStyle = "#c9a86a"; c.fillRect(-1.8, -3.4, 3.6, 6.8);
        c.fillStyle = "#f2dca8"; c.fillRect(-0.5, -3.4, 1.0, 6.8);
        c.restore();
        // Leather alchemist gauntlet
        c.fillStyle = "#3a2518"; c.strokeStyle = "#c9a86a"; c.lineWidth = 0.85;
        c.beginPath(); c.arc(target.x, target.y, 3.5, 0, TAU); c.fill(); c.stroke();
      };

      // Back arm behind rifle
      drawArm(shBackX, shY, foreGrip, yawX < 0, false);

      // Masterwork Arcane-Brass Reagent Carbine
      c.save();
      c.translate(rx, ry);
      c.rotate(aim);

      // Carved walnut buttstock + brass buttplate
      const stkG = c.createLinearGradient(-19, -4, -1, 5);
      stkG.addColorStop(0, "#754c29"); stkG.addColorStop(0.55, "#4f3119"); stkG.addColorStop(1, "#2a180b");
      c.fillStyle = stkG; c.strokeStyle = "#1d1007"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-2, -3.2); c.lineTo(-19, -4.8); c.lineTo(-19.5, 4.6); c.lineTo(-2, 3.6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#d9b774"; c.fillRect(-20.5, -5.0, 2.2, 9.8);

      // Ornate brass receiver with glowing dial gauge
      const brG = c.createLinearGradient(0, -5.6, 0, 5.6);
      brG.addColorStop(0, "#f5e2b5"); brG.addColorStop(0.45, "#c9a86a"); brG.addColorStop(1, "#664a20");
      c.fillStyle = brG; c.strokeStyle = "#2b1e0b"; c.lineWidth = 0.9;
      roundRect(c, -3, -5.0, 21, 10, 2.2); c.fill(); c.stroke();
      c.fillStyle = "#0b1422"; c.beginPath(); c.arc(1.5, -0.5, 2.6, 0, TAU); c.fill();
      c.fillStyle = ultActive ? "#fff8dc" : rc; c.beginPath(); c.arc(1.5, -0.5, 1.4, 0, TAU); c.fill();

      // Mounted miniature brass optical scope atop receiver
      c.fillStyle = "#5c4322"; c.fillRect(4.5, -7.2, 2.2, 2.5); c.fillRect(13.5, -7.2, 2.2, 2.5);
      const scG = c.createLinearGradient(2, -9.2, 18, -6.2);
      scG.addColorStop(0, "#f5e2b5"); scG.addColorStop(0.5, "#b68c44"); scG.addColorStop(1, "#4e3616");
      c.fillStyle = scG; c.strokeStyle = "#16100a"; c.lineWidth = 0.8;
      roundRect(c, 1.5, -9.2, 17, 3.0, 1.2); c.fill(); c.stroke();
      c.fillStyle = "#8fd0e0"; c.fillRect(17.8, -9.0, 1.4, 2.6);

      // Translucent glass reagent chamber with animated fluid, bubbles & helical copper cooling coil
      c.fillStyle = "rgba(6,12,22,.94)";
      roundRect(c, 5.5, -3.6, 10.5, 7.2, 2.2); c.fill();
      const chG = c.createLinearGradient(6, -3, 15, 3);
      chG.addColorStop(0, "#ffffff"); chG.addColorStop(0.42, rc); chG.addColorStop(1, mixHex(rc, "#091826", 0.45));
      c.fillStyle = chG;
      roundRect(c, 6.2, -2.5 + Math.sin(tNow * 8) * 0.4, 9.1, 5.0, 1.6); c.fill();
      c.strokeStyle = "rgba(214,136,88,.85)"; c.lineWidth = 0.9;
      c.beginPath();
      for (let i = 0; i < 4; i++) { const hx = 6.8 + i * 2.4; c.moveTo(hx, -3.4); c.lineTo(hx + 1.2, 3.4); }
      c.stroke();
      c.fillStyle = "rgba(255,255,255,.92)";
      c.beginPath(); c.arc(8 + ((tNow * 18) % 6), Math.sin(tNow * 10) * 1.1, 0.85, 0, TAU); c.fill();

      // Fluted obsidian barrel + under-barrel brass stabilizer
      c.fillStyle = "#182233"; c.fillRect(18, -2.8, 22, 5.6);
      c.fillStyle = "#364866"; c.fillRect(18, -1.6, 22, 1.4);
      c.fillStyle = "#967236"; c.fillRect(16, 2.8, 17, 2.1);

      // Twin glowing brass induction coils
      [23, 31].forEach((cx, i) => {
        c.fillStyle = "#e0c48a"; c.fillRect(cx - 1.5, -4.6, 3.0, 9.2);
        c.fillStyle = ultActive ? "#fff6dc" : rc; c.globalAlpha = alpha * (0.75 + 0.25 * Math.sin(tNow * 12 + i));
        c.fillRect(cx - 0.6, -5.2, 1.2, 10.4);
        c.globalAlpha = alpha;
      });

      // 3-pronged crystal emitter + floating rotating miniature astrolabe containment ring
      const emitX = 43.5;
      c.strokeStyle = "#d9b774"; c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(39, -3.5); c.lineTo(45, -5.8);
      c.moveTo(39, 3.5); c.lineTo(45, 5.8);
      c.moveTo(39, 0); c.lineTo(46, 0);
      c.stroke();
      c.save();
      c.globalCompositeOperation = "lighter";
      const tg = c.createRadialGradient(emitX, 0, 1, emitX, 0, 13 + recoil * 6);
      tg.addColorStop(0, "#ffffff"); tg.addColorStop(0.42, rgba(ultActive ? "#fff2c6" : rc, 0.9)); tg.addColorStop(1, rgba(rc, 0));
      c.fillStyle = tg; c.beginPath(); c.arc(emitX, 0, 13 + recoil * 6, 0, TAU); c.fill();
      c.translate(emitX, 0);
      const ringR = 6.2 + recoil * 3.5 + (ultActive ? 3.5 : 0);
      c.rotate(tNow * (ultActive ? 14 : 4 + recoil * 12));
      c.strokeStyle = rgba("#f5e2b5", 0.9); c.lineWidth = 1.1;
      c.beginPath(); c.ellipse(0, 0, ringR, ringR * 0.42, 0.4, 0, TAU); c.stroke();
      c.strokeStyle = rgba(rc, 0.85);
      c.beginPath(); c.ellipse(0, 0, ringR * 0.9, ringR * 0.36, -0.7, 0, TAU); c.stroke();
      c.restore();
      c.fillStyle = lighten(ultActive ? "#fff4d0" : rc, 0.55);
      c.beginPath(); c.moveTo(49, 0); c.lineTo(41, -3.6); c.lineTo(39.5, 0); c.lineTo(41, 3.6); c.closePath(); c.fill();
      c.restore();

      // Front arm over stock/receiver
      drawArm(shFrontX, shY, stockGrip, yawX >= 0, true);
    };

    if (isBack) drawRifleAndArms();

    // 6. Tailored Split Trench Coat, Waistcoat, Bandolier & Pauldrons
    const flare = (walk * 3.6) + (ultActive ? 6.5 : 0);
    // Split coattails (inner crimson lining + outer navy panels)
    [-1, 1].forEach(side => {
      c.fillStyle = "#4d192b";
      c.beginPath();
      c.moveTo(side * 2, -13); c.lineTo(side * 12.5, -13);
      c.lineTo(side * (16 + flare), -2.5); c.lineTo(side * (3.5 + flare * 0.5), -0.5);
      c.closePath(); c.fill();
      const ctG = c.createLinearGradient(0, -16, 0, 0);
      ctG.addColorStop(0, "#233658"); ctG.addColorStop(1, "#0f192b");
      c.fillStyle = ctG; c.strokeStyle = "#080c16"; c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(side * 1.4, -14); c.lineTo(side * 13, -14);
      c.lineTo(side * (17.2 + flare), -4.2); c.quadraticCurveTo(side * (9 + flare * 0.6), -1.4, side * (2.6 + flare * 0.4), -3.2);
      c.closePath(); c.fill(); c.stroke();
      // Embroidered gold astrolabe scrollwork trim on coattails
      c.strokeStyle = "rgba(231,205,146,.82)"; c.lineWidth = 1.05;
      c.beginPath();
      c.moveTo(side * (3.6 + flare * 0.35), -4.4);
      c.quadraticCurveTo(side * (9.2 + flare * 0.55), -2.4, side * (15.4 + flare * 0.85), -5.0);
      c.stroke();
      c.fillStyle = "#f2dca8";
      c.beginPath(); c.arc(side * (11.2 + flare * 0.5), -6.5, 0.9, 0, TAU); c.fill();
    });

    // Fitted double-breasted upper torso
    const tG = c.createLinearGradient(-13, -34, 13, -12);
    tG.addColorStop(0, "#355078"); tG.addColorStop(0.5, "#1b2b46"); tG.addColorStop(1, "#0e1728");
    c.fillStyle = tG; c.strokeStyle = "rgba(201,168,106,.64)"; c.lineWidth = 1.15;
    c.beginPath();
    c.moveTo(-12.5, -31); c.quadraticCurveTo(0, -36, 12.5, -31);
    c.lineTo(10.5, -12.5); c.quadraticCurveTo(0, -9.8, -10.5, -12.5);
    c.closePath(); c.fill(); c.stroke();

    if (!isBack) {
      // Double-breasted waistcoat front & crisp ivory cravat + ruby-brass brooch
      c.fillStyle = "#101a2e";
      c.beginPath(); c.moveTo(-4.8, -32.5); c.lineTo(4.8, -32.5); c.lineTo(3.8, -13); c.lineTo(-3.8, -13); c.closePath(); c.fill();
      c.fillStyle = "#f4ebd9";
      c.beginPath(); c.moveTo(-4.2, -33.5); c.lineTo(4.2, -33.5); c.lineTo(2.0, -23.5); c.lineTo(-2.0, -23.5); c.closePath(); c.fill();
      c.fillStyle = "#c9a86a"; c.beginPath(); c.arc(0, -30.5, 2.5, 0, TAU); c.fill();
      c.fillStyle = "#d94f64"; c.beginPath(); c.arc(0, -30.5, 1.3, 0, TAU); c.fill();
      // Gold waistcoat buttons
      c.fillStyle = "#e7cd92";
      [-23, -18.5].forEach(by => { c.beginPath(); c.arc(-4.2, by, 1.1, 0, TAU); c.arc(4.2, by, 1.1, 0, TAU); c.fill(); });

      // Diagonal Leather Bandolier with 3 Miniature Glowing Reagent Phials
      c.strokeStyle = "#5a3920"; c.lineWidth = 4.2;
      c.beginPath(); c.moveTo(-10.5, -31); c.lineTo(9.5, -14.5); c.stroke();
      c.strokeStyle = "#c9a86a"; c.lineWidth = 0.8; c.stroke();
      const phials = [
        { k: "alkali", t: 0.28, col: REAGENTS.alkali.color },
        { k: "chloride", t: 0.52, col: REAGENTS.chloride.color },
        { k: "sulfate", t: 0.76, col: REAGENTS.sulfate.color }
      ];
      phials.forEach(ph => {
        const px = lerp(-10.5, 9.5, ph.t), py = lerp(-31, -14.5, ph.t), active = reagent === ph.k;
        c.save(); c.translate(px, py); c.rotate(0.68);
        if (active && !isGhost) {
          c.globalCompositeOperation = "lighter";
          const pg = c.createRadialGradient(0, 0, 0.5, 0, 0, 7);
          pg.addColorStop(0, rgba(ph.col, 0.95)); pg.addColorStop(1, rgba(ph.col, 0));
          c.fillStyle = pg; c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.fill();
          c.globalCompositeOperation = "source-over";
        }
        c.fillStyle = "#c9a86a"; c.fillRect(-1.5, -3.9, 3, 1.5);
        c.fillStyle = active ? lighten(ph.col, 0.35) : ph.col; c.strokeStyle = "#161214"; c.lineWidth = 0.6;
        roundRect(c, -1.5, -2.5, 3, 5.2, 1); c.fill(); c.stroke();
        c.restore();
      });
    } else {
      drawBackpack();
    }

    // Ornate Brass Astrolabe Waist Belt, Pocket-Compass Fob, Leather Satchel & Off-Hip Reagent Lantern
    c.fillStyle = "#4d321c"; c.strokeStyle = "#080c16"; c.lineWidth = 0.8; c.fillRect(-11.5, -14.2, 23, 3.6); c.strokeRect(-11.5, -14.2, 23, 3.6);
    c.fillStyle = "#e7cd92"; roundRect(c, -3.4, -15.0, 6.8, 5.2, 1); c.fill();
    c.fillStyle = "#162238"; c.beginPath(); c.arc(0, -12.4, 1.5, 0, TAU); c.fill();
    // Miniature leather satchel & brass pocket-compass fob opposite the lantern
    const satX = face * 12.2, satY = -8.5 + Math.cos(stride) * 1.8 * walk;
    c.fillStyle = "#4f311b"; c.strokeStyle = "#080c16"; c.lineWidth = 0.9;
    roundRect(c, satX - 3.6, satY - 3.6, 7.2, 7.6, 1.6); c.fill(); c.stroke();
    c.strokeStyle = "#c9a86a"; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(satX - 3.2, satY - 1.2); c.lineTo(satX + 3.2, satY - 1.2); c.stroke();
    c.fillStyle = "#f2dca8"; c.beginPath(); c.arc(satX, satY - 1.2, 1.0, 0, TAU); c.fill();
    // Hanging brass compass fob
    c.strokeStyle = "#c9a86a"; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(face * 5.2, -11); c.lineTo(face * 6.0, -7.2); c.stroke();
    c.fillStyle = "#e7cd92"; c.beginPath(); c.arc(face * 6.0, -6.2, 1.9, 0, TAU); c.fill();
    c.fillStyle = "#8fd0e0"; c.beginPath(); c.arc(face * 6.0, -6.2, 0.95, 0, TAU); c.fill();

    const lampX = -face * 13.5, lampY = -9 + Math.sin(stride) * 2.2 * walk;
    c.save(); c.globalCompositeOperation = "lighter";
    const lg = c.createRadialGradient(lampX, lampY, 1, lampX, lampY, 14);
    lg.addColorStop(0, rgba(rc, 0.78)); lg.addColorStop(1, rgba(rc, 0));
    c.fillStyle = lg; c.beginPath(); c.arc(lampX, lampY, 14, 0, TAU); c.fill();
    c.restore();
    c.fillStyle = lighten(rc, 0.28); c.strokeStyle = "#c9a86a"; c.lineWidth = 1.1;
    roundRect(c, lampX - 3.4, lampY - 4.8, 6.8, 9.6, 1.8); c.fill(); c.stroke();

    // Scalloped Layered Shoulder Mantle (Capelet) with Gold Tassels & Brass Chain Clasp
    const capG = c.createLinearGradient(0, -35, 0, -22);
    capG.addColorStop(0, "#2f4a75"); capG.addColorStop(1, "#14223a");
    c.fillStyle = capG; c.strokeStyle = "#080c16"; c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(-13.8, -30.5); c.quadraticCurveTo(0, -36.5, 13.8, -30.5);
    c.lineTo(15.2, -23.5);
    c.quadraticCurveTo(9, -20.5, 5, -24.0);
    c.quadraticCurveTo(0, -20.8, -5, -24.0);
    c.quadraticCurveTo(-9, -20.5, -15.2, -23.5);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "rgba(231,205,146,.82)"; c.lineWidth = 1.0;
    c.beginPath();
    c.moveTo(-14.6, -24.2); c.quadraticCurveTo(-9, -21.6, -5, -24.6);
    c.quadraticCurveTo(0, -21.8, 5, -24.6);
    c.quadraticCurveTo(9, -21.6, 14.6, -24.2);
    c.stroke();
    if (!isBack) {
      // Twin gold tassels & delicate brass chain clasp across chest
      c.strokeStyle = "#f2dca8"; c.lineWidth = 1.0;
      c.beginPath(); c.moveTo(-6.2, -29.8); c.quadraticCurveTo(0, -25.8, 6.2, -29.8); c.stroke();
      [-10.5, 10.5].forEach(tx => {
        c.fillStyle = "#f2dca8"; c.fillRect(tx - 1.1, -22.2, 2.2, 4.2);
      });
    }

    // Layered Double-Tiered Riveted Brass Shoulder Pauldrons
    [-1, 1].forEach(side => {
      c.save(); c.translate(side * 12.2, -29.2); c.rotate(side * 0.22);
      c.fillStyle = "#223452"; c.strokeStyle = "#c9a86a"; c.lineWidth = 1.1;
      c.beginPath(); c.ellipse(0, 0, 6.4, 4.4, 0, Math.PI * 0.85, TAU * 1.08); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#344e75";
      c.beginPath(); c.ellipse(0, -1.6, 5.0, 2.8, 0, Math.PI, TAU); c.closePath(); c.fill();
      c.strokeStyle = "#f2dca8"; c.lineWidth = 1.0; c.stroke();
      c.fillStyle = "#f2dca8"; c.beginPath(); c.arc(side * 2.4, -0.5, 0.9, 0, TAU); c.fill();
      c.restore();
    });

    // 7. High-Collar & 6-Node Wind-Reactive Alchemist Scarf
    if (p.scarf && p.scarf.length >= 2) {
      c.save();
      c.lineCap = "round"; c.lineJoin = "round";
      const pts = p.scarf.map((nd, i) => {
        const t = i / (p.scarf.length - 1);
        const lx = (nd.x - footPivotX) / HUNTER_SCALE;
        const ly = (nd.y - (footPivotY - lift) - bob) / HUNTER_SCALE - (ultActive ? t * 4 : 0);
        return { x: lx, y: ly };
      });
      // Shadow tail
      c.strokeStyle = "#30121e"; c.lineWidth = 5.4;
      c.beginPath(); pts.forEach((pt, i) => i ? c.lineTo(pt.x, pt.y + 1.8) : c.moveTo(pt.x, pt.y + 1.8)); c.stroke();
      // Main crimson-gold alchemist scarf ribbon
      c.strokeStyle = "#8a2d46"; c.lineWidth = 4.6;
      c.beginPath(); pts.forEach((pt, i) => i ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y)); c.stroke();
      // Glowing reagent thread accent
      c.strokeStyle = rgba(ultActive ? "#fff2c6" : rc, 0.85); c.lineWidth = 1.25;
      c.beginPath(); pts.forEach((pt, i) => i ? c.lineTo(pt.x, pt.y - 0.8) : c.moveTo(pt.x, pt.y - 0.8)); c.stroke();
      c.restore();
    }
    // Draped collar wrap
    c.fillStyle = "#8a2d46"; c.strokeStyle = "#e0c48a"; c.lineWidth = 0.9;
    roundRect(c, -9.2, -36.5, 18.4, 5.2, 2.4); c.fill(); c.stroke();

    // 8. Sculpted Portrait Head, Expressive Eyes, Layered Hair & Astral Tricorne Hat
    const headX = yawX * 1.8, headY = -44.5 + yawY * 1.2;
    const blink = Math.sin(tNow * 0.82) > 0.985;
    // Swaying back hair lock / ponytail
    const hairSway = clamp(-(p.vx || 0) * 0.03, -6, 6) + Math.sin(tNow * 4.5) * 1.6;
    c.fillStyle = "#1c1622";
    c.beginPath();
    c.moveTo(headX - 6, headY + 2);
    c.quadraticCurveTo(headX - 4 + hairSway * 0.6, headY + 11, headX + hairSway, headY + 15);
    c.quadraticCurveTo(headX + 5 + hairSway * 0.5, headY + 10, headX + 6, headY + 2);
    c.closePath(); c.fill();

    if (!isBack) {
      // Tapered sculpted jawline & chin
      const fG = c.createRadialGradient(headX - 2, headY - 2, 1, headX, headY, 11.5);
      fG.addColorStop(0, "#fae4cb"); fG.addColorStop(0.68, "#dba680"); fG.addColorStop(1, "#a66d4a");
      c.fillStyle = fG;
      c.beginPath();
      c.moveTo(headX - 8.6, headY - 4);
      c.quadraticCurveTo(headX - 8.8, headY + 5.2, headX, headY + 8.6);
      c.quadraticCurveTo(headX + 8.8, headY + 5.2, headX + 8.6, headY - 4);
      c.quadraticCurveTo(headX, headY - 10, headX - 8.6, headY - 4);
      c.closePath(); c.fill();
      // Expressive determined eyebrows & luminous eyes
      const ex = headX + yawX * 2.2;
      c.strokeStyle = "#22171e"; c.lineWidth = 1.25; c.lineCap = "round";
      c.beginPath();
      c.moveTo(ex - 5.4, headY - 2.6); c.lineTo(ex - 1.6, headY - 2.0);
      c.moveTo(ex + 5.4, headY - 2.6); c.lineTo(ex + 1.6, headY - 2.0);
      c.stroke();
      [-3.4, 3.4].forEach(ox => {
        if (blink) {
          c.strokeStyle = "#1c1218"; c.lineWidth = 1.3;
          c.beginPath(); c.moveTo(ex + ox - 1.7, headY + 0.6); c.lineTo(ex + ox + 1.7, headY + 0.6); c.stroke();
        } else {
          c.fillStyle = "#f9f6f0";
          c.beginPath(); c.ellipse(ex + ox, headY + 0.6, 2.0, 2.3, 0, 0, TAU); c.fill();
          c.fillStyle = ultActive ? "#f0d8a2" : rc;
          c.beginPath(); c.arc(ex + ox + yawX * 0.4, headY + 0.7, 1.5, 0, TAU); c.fill();
          c.fillStyle = "#120c14";
          c.beginPath(); c.arc(ex + ox + yawX * 0.5, headY + 0.7, 0.9, 0, TAU); c.fill();
          c.fillStyle = "#ffffff";
          c.beginPath(); c.arc(ex + ox - 0.5, headY - 0.2, 0.65, 0, TAU); c.fill();
          c.beginPath(); c.arc(ex + ox + 0.7, headY + 1.2, 0.35, 0, TAU); c.fill();
          c.strokeStyle = "#1a1016"; c.lineWidth = 1.0;
          c.beginPath(); c.arc(ex + ox, headY + 0.5, 2.1, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
        }
      });
      // Subtle nose/lip warmth & luminous holographic alchemist monocle over right eye
      c.strokeStyle = "rgba(176,108,82,.58)"; c.lineWidth = 0.85;
      c.beginPath(); c.moveTo(ex, headY + 2.2); c.lineTo(ex + yawX * 0.6, headY + 3.8); c.stroke();
      c.beginPath(); c.moveTo(ex - 1.4, headY + 5.6); c.quadraticCurveTo(ex, headY + 6.3, ex + 1.4, headY + 5.6); c.stroke();
      if (!isGhost) {
        c.save(); c.globalCompositeOperation = "lighter";
        c.strokeStyle = rgba(ultActive ? "#fff2c6" : "#8fd0e0", 0.9); c.lineWidth = 0.9;
        c.beginPath(); c.arc(ex + 3.4, headY + 0.6, 3.1, 0, TAU); c.stroke();
        c.beginPath();
        c.moveTo(ex + 6.5, headY + 0.6); c.lineTo(ex + 7.6, headY + 0.6);
        c.moveTo(ex + 3.4, headY - 2.5); c.lineTo(ex + 3.4, headY - 3.4);
        c.stroke();
        c.restore();
      }
    }

    // Layered dark espresso-indigo hair framing face & back + crown specular sheen
    c.fillStyle = "#221a2a";
    c.beginPath();
    if (isBack) { c.arc(headX, headY - 1, 9.6, 0, TAU); }
    else {
      c.arc(headX, headY - 2.4, 9.6, Math.PI * 0.88, Math.PI * 2.12);
      c.lineTo(headX + 8.6, headY + 2.8); c.lineTo(headX + 6.8, headY - 2.2);
      c.lineTo(headX + 2.4, headY - 4.0); c.lineTo(headX, headY - 1.6);
      c.lineTo(headX - 3.2, headY - 4.2); c.lineTo(headX - 6.8, headY - 2.0);
      c.lineTo(headX - 8.6, headY + 2.8); c.closePath();
    }
    c.fill();
    c.strokeStyle = "rgba(130,153,201,.36)"; c.lineWidth = 1.4;
    c.beginPath(); c.arc(headX, headY - 2.2, 8.2, Math.PI * 1.15, Math.PI * 1.85); c.stroke();

    // Signature Astral Tricorne Hat with tilt, rivets, double-bevel goggles & multi-barb crystal plume
    c.save();
    c.translate(headX, headY - 7.8);
    c.rotate(leanX * 0.6 + yawX * 0.05);
    // Multi-barb iridescent crystal feather plume with glowing rachis
    const plSway = Math.sin(tNow * 5.2) * 2.5 + clamp(-(p.vx || 0) * 0.015, -4, 4);
    c.save();
    const plG = c.createLinearGradient(6, -3, 21 + plSway * 1.4, -22);
    plG.addColorStop(0, mixHex(rc, "#1a2844", 0.35)); plG.addColorStop(0.55, ultActive ? "#fff4cc" : rc); plG.addColorStop(1, "#ffffff");
    c.fillStyle = plG;
    c.beginPath();
    c.moveTo(8, -2); c.quadraticCurveTo(18 + plSway, -10, 21 + plSway * 1.4, -22);
    c.quadraticCurveTo(10 + plSway * 0.5, -16, 6, -4); c.closePath(); c.fill();
    c.strokeStyle = "rgba(255,250,240,.88)"; c.lineWidth = 0.85;
    c.beginPath(); c.moveTo(7, -3); c.quadraticCurveTo(14 + plSway * 0.8, -12, 20 + plSway * 1.35, -21); c.stroke();
    c.restore();
    // Wide sculpted tricorne brim with dark contour & brass rivets
    c.fillStyle = "#142038"; c.strokeStyle = "#080c16"; c.lineWidth = 2.0;
    c.beginPath();
    c.moveTo(-19.5, 1.2); c.quadraticCurveTo(0, -5.5, 19.5, 1.2);
    c.quadraticCurveTo(12, 6.2, 0, 3.8); c.quadraticCurveTo(-12, 6.2, -19.5, 1.2);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "#d9b774"; c.lineWidth = 1.25; c.stroke();
    // Crown + braided gold hatband + ornate astrolabe pin
    const crG = c.createLinearGradient(-10, -14, 10, 0);
    crG.addColorStop(0, "#2a4168"); crG.addColorStop(1, "#0f192d");
    c.fillStyle = crG;
    c.beginPath(); c.moveTo(-10.5, 0.5); c.quadraticCurveTo(-1, -16, 10.5, 0.5); c.closePath(); c.fill();
    c.strokeStyle = "#c9a86a"; c.lineWidth = 1.0; c.stroke();
    c.fillStyle = "#c9a86a"; c.fillRect(-9.8, -2.0, 19.6, 2.4);
    c.fillStyle = "#f5e2b5";
    [-12, -7.5, 7.5, 12].forEach(rx => { c.beginPath(); c.arc(rx, 2.2, 0.75, 0, TAU); c.fill(); });
    if (!isBack) {
      // Ornate astrolabe pin
      c.fillStyle = "#f5e2b5"; c.beginPath(); c.arc(0, -1.0, 2.2, 0, TAU); c.fill();
      // Double-bevel brass magnifying goggles with side gears
      [-4.6, 4.6].forEach((gx, gi) => {
        c.fillStyle = "#9e7834"; c.beginPath(); c.arc(gx + (gi ? 4.0 : -4.0), -4.4, 1.5, 0, TAU); c.fill();
        c.fillStyle = "#e0c48a"; c.beginPath(); c.arc(gx, -4.4, 4.1, 0, TAU); c.fill();
        c.fillStyle = "#0e1626"; c.beginPath(); c.arc(gx, -4.4, 3.0, 0, TAU); c.fill();
        c.fillStyle = ultActive ? "#fff4c8" : rc; c.beginPath(); c.arc(gx, -4.4, 2.4, 0, TAU); c.fill();
        c.strokeStyle = "rgba(255,255,255,.92)"; c.lineWidth = 1.15;
        c.beginPath(); c.moveTo(gx - 1.5, -5.8); c.lineTo(gx + 0.5, -3.0); c.stroke();
      });
    }
    c.restore();

    if (!isBack) drawRifleAndArms();

    // Hit flash tint
    if (hurt > 0.12 && !isGhost) {
      c.fillStyle = rgba("#e86f60", hurt * 0.45);
      c.beginPath(); c.ellipse(0, -24, 19, 34, 0, 0, TAU); c.fill();
    }
    c.restore();

    // 8b. Diegetic Segmented Foot HP Arc (visible when damaged or hurt)
    if (!isGhost && (p.hp < p.maxHp || p.hurtT > 0)) {
      const arcR = 38, maxH = Math.max(1, p.maxHp);
      const col = p.hp <= 2 ? "#ff5c5c" : p.hp <= 3 ? "#ebb866" : "#6ee0a8";
      const aStart = Math.PI * 0.2, aSpan = Math.PI * 0.6;
      const segA = aSpan / maxH;
      c.save();
      c.translate(footPivotX, footPivotY + 4);
      c.scale(1, 0.46);
      c.lineCap = "butt";
      for (let i = 0; i < maxH; i++) {
        const s0 = aStart + i * segA + 0.04, s1 = aStart + (i + 1) * segA - 0.04;
        c.strokeStyle = i < p.hp ? col : "rgba(201,168,106,.24)";
        c.lineWidth = i < p.hp ? 7.5 : 4.5;
        c.beginPath(); c.arc(0, 0, arcR, s0, s1); c.stroke();
      }
      c.restore();
    }

    // 9. Upgraded 2.5D Faceted Geodesic Honeycomb Lattice Shield Dome
    if (shields > 0 && !isGhost) {
      const pulse = 0.78 + 0.22 * Math.sin(tNow * 7.5);
      c.save(); c.globalCompositeOperation = "lighter"; c.translate(p.x, p.y - 12 - lift);
      const domeR = 58;
      // Soft glowing spherical energy dome
      const sd = c.createRadialGradient(-10, -14, 12, 0, 0, domeR + 18);
      sd.addColorStop(0, rgba("#eafff4", 0.08 * pulse));
      sd.addColorStop(0.68, rgba("#6ee0a8", 0.22 * pulse));
      sd.addColorStop(0.92, rgba("#f0d8a2", 0.34 * pulse));
      sd.addColorStop(1, "rgba(110,224,168,0)");
      c.fillStyle = sd; c.beginPath(); c.arc(0, 0, domeR + 18, 0, TAU); c.fill();
      // Spinning emerald floor rune ring
      c.save(); c.translate(0, 34); c.scale(1, 0.34); c.rotate(-tNow * 1.4);
      c.strokeStyle = rgba("#6ee0a8", 0.72 * pulse); c.lineWidth = 2.4;
      c.beginPath(); c.arc(0, 0, 56, 0, TAU); c.stroke();
      c.restore();
      // Geodesic hexagonal honeycomb facets
      c.rotate(tNow * 0.55);
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        const hx = Math.cos(a) * 26, hy = Math.sin(a) * 26;
        c.fillStyle = rgba("#6ee0a8", (0.06 + 0.05 * Math.sin(tNow * 5 + i)) * pulse);
        c.strokeStyle = rgba("#a8f5cd", 0.65 * pulse); c.lineWidth = 1.4;
        c.beginPath();
        for (let j = 0; j < 6; j++) { const ha = j * TAU / 6; j ? c.lineTo(hx + Math.cos(ha) * 14, hy + Math.sin(ha) * 14) : c.moveTo(hx + Math.cos(ha) * 14, hy + Math.sin(ha) * 14); }
        c.closePath(); c.fill(); c.stroke();
      }
      // Outer crisp brass-emerald geodesic rim
      c.strokeStyle = rgba("#f0d8a2", 0.86 * pulse); c.lineWidth = 2.0;
      c.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6; i ? c.lineTo(Math.cos(a) * domeR, Math.sin(a) * domeR) : c.moveTo(Math.cos(a) * domeR, Math.sin(a) * domeR); }
      c.closePath(); c.stroke();
      // 3 orbiting emerald-gold corner prism diamonds
      for (let i = 0; i < 3; i++) {
        const a = tNow * 2.2 + i * TAU / 3;
        const dx = Math.cos(a) * (domeR + 5), dy = Math.sin(a) * (domeR + 5);
        c.fillStyle = "#fff6dc"; c.strokeStyle = "#6ee0a8"; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(dx, dy - 6); c.lineTo(dx + 4.5, dy); c.lineTo(dx, dy + 6); c.lineTo(dx - 4.5, dy); c.closePath(); c.fill(); c.stroke();
      }
      c.restore();
    }
    c.restore();
  }

  /* ============ Observatory Arena, Cabinets & 3D Deflector Pylons ============ */
  function drawCabinet(c, x, y, w, h, tint, side, discovered, tNow) {
    c.save();
    c.fillStyle = "rgba(18,28,46,.96)";
    roundRect(c, x, y, w, h, 4); c.fill();
    c.strokeStyle = rgba("#c9a86a", 0.72); c.lineWidth = 1.6; c.stroke();
    c.fillStyle = "#c9a86a";
    c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x + w + 3, y); c.lineTo(x + w - 2, y - 9); c.lineTo(x + w / 2, y - 16); c.lineTo(x + 2, y - 9); c.closePath(); c.fill();
    const shelfIons = side === "right" ? ION_KEYS.slice(4, 8) : ION_KEYS.slice(0, 4);
    const gap = 6, sh = (h - 20 - gap * 3) / 4;
    for (let i = 0; i < 4; i++) {
      const sy = y + 12 + i * (sh + gap);
      const glass = c.createLinearGradient(x + 6, sy, x + w - 6, sy + sh);
      glass.addColorStop(0, rgba(tint, 0.22)); glass.addColorStop(1, "rgba(8,14,24,.5)");
      c.fillStyle = glass; c.fillRect(x + 6, sy, w - 12, sh);
      c.strokeStyle = rgba("#f0d8a2", 0.36); c.lineWidth = 1; c.strokeRect(x + 6, sy, w - 12, sh);
      const ik = shelfIons[i];
      if (ik && discovered[ik]) {
        const col = IONS[ik].color, cx = x + w / 2, cy = sy + sh * 0.56;
        const pulse = 0.8 + 0.2 * Math.sin(tNow * 3 + i);
        const g = c.createRadialGradient(cx, cy, 1, cx, cy, sh * 0.52);
        g.addColorStop(0, rgba(col, 0.9 * pulse)); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g; c.beginPath(); c.arc(cx, cy, sh * 0.52, 0, TAU); c.fill();
        c.fillStyle = lighten(col, 0.35);
        c.beginPath(); c.moveTo(cx, cy - 10); c.lineTo(cx + 7.5, cy); c.lineTo(cx, cy + 10); c.lineTo(cx - 7.5, cy); c.closePath(); c.fill();
      }
      c.fillStyle = "rgba(255,248,232,.1)"; c.fillRect(x + 8, sy + 2, 3, Math.max(4, sh - 6));
    }
    c.restore();
  }

  function drawObservatory(c, st) {
    const { W, H, tNow, chapter, endless, tint, player, reagent, discovered, ambient, fxLevel, bossRef } = st;
    const fy = H * 0.58, frx = W * 0.495, fry = H * 0.385;
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#0f1a30"); sky.addColorStop(0.42, "#132138"); sky.addColorStop(1, "#0a111f");
    c.fillStyle = sky; c.fillRect(0, 0, W, H);

    // Starry nebula sky + god rays
    const neb = c.createRadialGradient(W * 0.5, H * 0.04, 20, W * 0.5, H * 0.06, W * 0.45);
    neb.addColorStop(0, rgba(tint, 0.18)); neb.addColorStop(0.6, rgba("#6fd4e8", 0.05)); neb.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = neb; c.fillRect(0, 0, W, H * 0.48);
    for (let i = 0; i < 30; i++) {
      const sx = (i * 197.3) % W, sy = ((i * 73.1) % (H * 0.25)) + 6;
      const tw = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(tNow * (1.4 + (i % 5) * 0.38) + i * 2.1));
      c.fillStyle = `rgba(244,235,217,${tw.toFixed(2)})`;
      c.beginPath(); c.arc(sx, sy, i % 4 === 0 ? 1.8 : 1.0, 0, TAU); c.fill();
    }
    if (fxLevel > 0) {
      const rg = c.createLinearGradient(W / 2, 0, W / 2, fy + fry * 0.35);
      rg.addColorStop(0, rgba(tint, 0.14 + 0.03 * Math.sin(tNow * 1.1))); rg.addColorStop(1, rgba(tint, 0));
      c.fillStyle = rg;
      c.beginPath(); c.moveTo(W * 0.4, 0); c.lineTo(W * 0.6, 0); c.lineTo(W * 0.78, fy + fry * 0.35); c.lineTo(W * 0.22, fy + fry * 0.35); c.closePath(); c.fill();
    }

    // Dome brass ribs
    c.save(); c.translate(W / 2, -H * 0.22);
    for (let i = 0; i < 15; i++) {
      const a = -Math.PI * 0.95 + i * Math.PI * 0.136;
      c.strokeStyle = rgba("#e0c48a", 0.16 + (i % 2) * 0.08); c.lineWidth = 1.7;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * W * 0.46, H * 0.26, Math.cos(a) * W * 0.7, H * 0.86); c.stroke();
    }
    c.restore();

    drawCabinet(c, 18, H * 0.18, 54, H * 0.42, tint, "left", discovered, tNow);
    drawCabinet(c, W - 72, H * 0.18, 54, H * 0.42, tint, "right", discovered, tNow);

    // Swaying brass observatory lanterns
    [[W * 0.14, H * 0.12], [W * 0.86, H * 0.12]].forEach(([lx, ly], i) => {
      const sway = Math.sin(tNow * 1.6 + i * 1.4) * 4.2 + (player ? clamp((player.vx || 0) * 0.015, -5, 5) : 0);
      c.strokeStyle = rgba("#c9a86a", 0.62); c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(lx, 0); c.quadraticCurveTo(lx + sway * 0.4, ly * 0.55, lx + sway, ly); c.stroke();
      const gl = c.createRadialGradient(lx + sway, ly + 10, 2, lx + sway, ly + 10, 88);
      gl.addColorStop(0, rgba(i ? "#6fd4e8" : "#f0d8a2", 0.34)); gl.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = gl; c.beginPath(); c.arc(lx + sway, ly + 10, 88, 0, TAU); c.fill();
      c.fillStyle = "#e0c48a"; c.beginPath(); c.moveTo(lx + sway - 11, ly); c.lineTo(lx + sway + 11, ly); c.lineTo(lx + sway + 7, ly + 16); c.lineTo(lx + sway - 7, ly + 16); c.closePath(); c.fill();
    });

    // Circular marble floor with stone curb
    const floor = c.createRadialGradient(W / 2 - frx * 0.14, fy - fry * 0.2, 16, W / 2, fy, Math.max(W, H) * 0.6);
    floor.addColorStop(0, "rgba(74,94,124,.96)"); floor.addColorStop(0.36, "rgba(42,58,84,.9)"); floor.addColorStop(0.75, "rgba(20,30,48,.94)"); floor.addColorStop(1, "rgba(8,13,24,.6)");
    c.fillStyle = floor; c.beginPath(); c.ellipse(W / 2, fy, frx, fry, 0, 0, TAU); c.fill();

    // Dynamic light pools
    if (player && st.state !== "menu") {
      const pool = c.createRadialGradient(player.x, player.y + 18, 6, player.x, player.y + 18, 175);
      pool.addColorStop(0, rgba(REAGENTS[reagent].color, 0.2)); pool.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = pool; c.beginPath(); c.ellipse(player.x, player.y + 18, 175, 86, 0, 0, TAU); c.fill();
    }
    if (bossRef && !bossRef.dead) {
      const bCol = bossRef.type === "Al3" && bossRef.amphoteric ? "#e4eef2" : IONS[bossRef.type].color;
      const bp = c.createRadialGradient(bossRef.x, bossRef.y + 30, 10, bossRef.x, bossRef.y + 30, 220);
      bp.addColorStop(0, rgba(bCol, 0.26)); bp.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = bp; c.beginPath(); c.ellipse(bossRef.x, bossRef.y + 30, 220, 96, 0, 0, TAU); c.fill();
    }

    // Perspective checker marble tiles + Hall-specific ambience
    c.save();
    c.beginPath(); c.ellipse(W / 2, fy, frx * 0.965, fry * 0.965, 0, 0, TAU); c.clip();
    const shiftX = player && st.state !== "menu" ? (player.x - W / 2) * 0.04 : 0;
    const shiftY = player && st.state !== "menu" ? (player.y - H * 0.55) * 0.025 : 0;
    const farY = fy - fry * 0.92 + shiftY, nearY = fy + fry * 0.94 + shiftY;
    const rowY = t => farY + (nearY - farY) * (t * t * 0.72 + t * 0.28);
    const rowX = (i, t) => lerp(W / 2 + i * frx * 0.038 + shiftX, W / 2 + i * frx * 0.112 + shiftX * 1.35, t);
    for (let j = 0; j < 11; j++) {
      const t0 = j / 11, t1 = (j + 1) / 11, y0 = rowY(t0), y1 = rowY(t1);
      for (let i = -10; i < 10; i++) {
        c.fillStyle = ((i + j) & 1) ? "rgba(88,110,140,.24)" : "rgba(12,20,34,.32)";
        c.beginPath(); c.moveTo(rowX(i, t0), y0); c.lineTo(rowX(i + 1, t0), y0); c.lineTo(rowX(i + 1, t1), y1); c.lineTo(rowX(i, t1), y1); c.closePath(); c.fill();
      }
    }
    if (st.state === "playing" && fxLevel > 0) {
      if (!endless && chapter === 0) {
        const cg = c.createRadialGradient(W / 2 + Math.sin(tNow * 0.4) * 110, fy - fry * 0.2, 20, W / 2, fy, frx * 0.85);
        cg.addColorStop(0, "rgba(111,212,232,.1)"); cg.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = cg; c.fillRect(0, fy - fry, W, fry * 2);
      } else if (!endless && chapter === 1) {
        const spX = W / 2 + Math.sin(tNow * 0.32) * frx * 0.48;
        const sg = c.createLinearGradient(spX - 200, fy - fry, spX + 200, fy + fry);
        sg.addColorStop(0, "rgba(0,0,0,0)"); sg.addColorStop(0.32, "rgba(251,113,133,.07)");
        sg.addColorStop(0.54, "rgba(52,211,153,.07)"); sg.addColorStop(0.76, "rgba(163,230,53,.06)"); sg.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = sg; c.fillRect(0, fy - fry, W, fry * 2);
      }
    }
    c.restore();

    // Brass rim & engraved degree ticks
    c.strokeStyle = "rgba(6,10,18,.7)"; c.lineWidth = 12;
    c.beginPath(); c.ellipse(W / 2, fy, frx * 0.985, fry * 0.985, 0, 0, TAU); c.stroke();
    c.strokeStyle = rgba("#c9a86a", 0.84); c.lineWidth = 2.6;
    c.beginPath(); c.ellipse(W / 2, fy, frx * 0.97, fry * 0.97, 0, 0, TAU); c.stroke();
    c.strokeStyle = rgba("#f0d8a2", 0.56); c.lineWidth = 1.2;
    for (let i = 0; i < 36; i++) {
      const a = i * TAU / 36, inner = i % 3 === 0 ? 0.928 : 0.948;
      c.beginPath();
      c.moveTo(W / 2 + Math.cos(a) * frx * inner, fy + Math.sin(a) * fry * inner);
      c.lineTo(W / 2 + Math.cos(a) * frx * 0.968, fy + Math.sin(a) * fry * 0.968);
      c.stroke();
    }
    for (let i = 1; i <= 4; i++) {
      const rx = frx * 0.22 * i, ry = fry * 0.22 * i;
      c.strokeStyle = rgba("#c9a86a", i === 4 ? 0.55 : 0.28); c.lineWidth = i === 4 ? 1.8 : 1.1;
      c.beginPath(); c.ellipse(W / 2, fy, rx, ry, 0, 0, TAU); c.stroke();
    }

    // Counter-rotating brass astrolabe arcs & cardinal compass
    c.save();
    c.strokeStyle = rgba(tint, 0.44); c.lineWidth = 1.8;
    for (let k = 0; k < 3; k++) {
      const a0 = tNow * 0.14 + k * TAU / 3;
      c.beginPath(); c.ellipse(W / 2, fy, frx * 0.34, fry * 0.34, 0, a0, a0 + 0.96); c.stroke();
      const a1 = -tNow * 0.1 + k * TAU / 3;
      c.beginPath(); c.ellipse(W / 2, fy, frx * 0.64, fry * 0.64, 0, a1, a1 + 0.7); c.stroke();
    }
    c.strokeStyle = rgba("#f0d8a2", 0.72); c.lineWidth = 2;
    c.beginPath(); c.ellipse(W / 2, fy, 52, 22, 0, 0, TAU); c.stroke();
    c.fillStyle = rgba("#e0c48a", 0.38);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * 48, fy + Math.sin(a) * 20);
      c.lineTo(W / 2 + Math.cos(a + 0.28) * 14, fy + Math.sin(a + 0.28) * 6);
      c.lineTo(W / 2 + Math.cos(a - 0.28) * 14, fy + Math.sin(a - 0.28) * 6);
      c.closePath(); c.fill();
    }
    c.restore();

    // Hall 3 perimeter violet static arcs
    if (!endless && chapter === 2 && fxLevel > 0 && Math.sin(tNow * 14) > 0.6) {
      const sa = tNow * 1.9;
      const p1 = { x: W / 2 + Math.cos(sa) * frx * 0.96, y: fy + Math.sin(sa) * fry * 0.96 };
      const p2 = { x: W / 2 + Math.cos(sa + 0.45) * frx * 0.96, y: fy + Math.sin(sa + 0.45) * fry * 0.96 };
      const pts = jagged(p1, p2, tNow * 14, 14);
      c.save(); c.globalCompositeOperation = "lighter";
      c.strokeStyle = rgba("#b89be0", 0.78); c.lineWidth = 2.4;
      c.beginPath(); pts.forEach((pt, idx) => idx ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y)); c.stroke();
      c.restore();
    }

    // Floating background motes
    ambient.forEach(p => {
      c.globalAlpha = Math.min(0.85, p.a + 0.24);
      c.fillStyle = rgba(st.state === "playing" ? REAGENTS[reagent].color : "#f4ebd9", 0.8);
      c.beginPath(); c.arc(p.x + Math.sin(p.ph) * 6, p.y, p.r, 0, TAU); c.fill();
    });
    c.globalAlpha = 1;
  }

  function drawPillar(c, pl, tint, tNow) {
    const { x, y, r, pulse } = pl;
    const h = 38;
    const pCol = pulse > 0 ? lighten(tint, 0.4) : tint;
    c.save();
    // Cast shadow
    const sg = c.createRadialGradient(x + 6, y + 8, 4, x + 6, y + 8, r * 1.55);
    sg.addColorStop(0, "rgba(0,0,0,.62)"); sg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = sg; c.beginPath(); c.ellipse(x + 6, y + 10, r * 1.5, r * 0.72, 0, 0, TAU); c.fill();

    // Base plinth ring
    c.fillStyle = "#182338"; c.strokeStyle = rgba("#c9a86a", 0.8); c.lineWidth = 2;
    c.beginPath(); c.ellipse(x, y + 4, r * 1.12, r * 0.62, 0, 0, TAU); c.fill(); c.stroke();

    // Extruded obsidian-brass column
    const bg = c.createLinearGradient(x - r, y - h, x + r, y);
    bg.addColorStop(0, "#3a4c6c"); bg.addColorStop(0.38, "#1b273e"); bg.addColorStop(1, "#0b111d");
    c.fillStyle = bg;
    c.beginPath();
    c.moveTo(x - r * 0.82, y - h);
    c.lineTo(x + r * 0.82, y - h);
    c.lineTo(x + r * 0.94, y + 2);
    c.ellipse(x, y + 2, r * 0.94, r * 0.48, 0, 0, Math.PI);
    c.closePath(); c.fill();
    c.strokeStyle = "rgba(201,168,106,.55)"; c.lineWidth = 1.4; c.stroke();

    // Glowing deflector crystal band
    const bandY = y - h * 0.52;
    c.save();
    c.globalCompositeOperation = "lighter";
    const glow = c.createRadialGradient(x, bandY, 2, x, bandY, r * (1.2 + pulse * 0.8));
    glow.addColorStop(0, rgba(pCol, 0.5 + pulse * 0.45)); glow.addColorStop(1, rgba(pCol, 0));
    c.fillStyle = glow; c.beginPath(); c.arc(x, bandY, r * (1.2 + pulse * 0.8), 0, TAU); c.fill();
    c.restore();
    c.fillStyle = pCol;
    c.fillRect(x - r * 0.84, bandY - 3, r * 1.68, 6);

    // Ornate brass capital cap + floating mini prism
    c.fillStyle = "#c9a86a"; c.strokeStyle = "#f5e2b5"; c.lineWidth = 1.2;
    c.beginPath(); c.ellipse(x, y - h, r * 0.88, r * 0.44, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = "#162238";
    c.beginPath(); c.ellipse(x, y - h, r * 0.62, r * 0.3, 0, 0, TAU); c.fill();
    const bob = Math.sin(tNow * 2.8 + pl.seed) * 4;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = lighten(pCol, 0.45);
    c.beginPath(); c.moveTo(x, y - h - 18 + bob); c.lineTo(x + 7, y - h - 8 + bob); c.lineTo(x, y - h + 2 + bob); c.lineTo(x - 7, y - h - 8 + bob); c.closePath(); c.fill();
    c.restore();
    c.restore();
  }

  function jagged(a, b, seed, amp, tNow) {
    const pts = [{ x: a.x, y: a.y }], n = 8, tVal = tNow || 0;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1;
      const wob = Math.sin(seed * 12.7 + i * 2.3 + tVal * 28) * amp * (i === n - 1 ? 0.2 : 1);
      pts.push({ x: a.x + (b.x - a.x) * t + nx / nl * wob, y: a.y + (b.y - a.y) * t + ny / nl * wob });
    }
    pts.push({ x: b.x, y: b.y });
    return pts;
  }

  function drawFlameSheet(c, x, y, h, w, k, lean, tint, tNow) {
    c.save(); c.translate(x, y); c.rotate(lean || 0);
    const cMid = tint || "#f0a060", cBase = mixHex(cMid, "#36120c", 0.68), cLow = mixHex(cMid, "#a02414", 0.35);
    const curl = Math.sin(tNow * 6 + x * 0.02) * w * 0.55;
    const g = c.createLinearGradient(0, h * 0.16, curl, -h);
    g.addColorStop(0, rgba(cBase, 0)); g.addColorStop(0.24, rgba(cLow, 0.8 * k));
    g.addColorStop(0.58, rgba(cMid, 0.96 * k)); g.addColorStop(0.84, rgba(lighten(cMid, 0.45), 0.95 * k));
    g.addColorStop(1, `rgba(255,250,234,${0.95 * k})`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(curl * 0.75, -h);
    c.quadraticCurveTo(w * 0.9, -h * 0.38, w * 0.46, h * 0.06);
    c.quadraticCurveTo(0, h * 0.2, -w * 0.46, h * 0.02);
    c.quadraticCurveTo(-w * 0.46, -h * 0.44, curl * 0.3, -h * 0.82);
    c.closePath(); c.fill();
    c.restore();
  }

  function renderAtlasPreview(canvasEl, ionKey, tNow, found) {
    if (!canvasEl) return;
    const c = canvasEl.getContext("2d");
    const w = canvasEl.width, h = canvasEl.height;
    c.clearRect(0, 0, w, h);
    const ion = IONS[ionKey]; if (!ion) return;
    // Soft backdrop glow & turntable ring
    const bg = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.52);
    bg.addColorStop(0, rgba(ion.color, 0.26)); bg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = rgba("#c9a86a", 0.55); c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(w / 2, h * 0.74, 78, 22, 0, 0, TAU); c.stroke();
    c.strokeStyle = rgba(ion.color, 0.42); c.setLineDash([6, 6]);
    c.beginPath(); c.ellipse(w / 2, h * 0.74, 62, 17, 0, tNow * 0.5, tNow * 0.5 + TAU); c.stroke();
    c.setLineDash([]);
    drawIonSpecimen(c, ionKey, w / 2, h * 0.46 + Math.sin(tNow * 2.2) * 5, 48, tNow * ion.spin * 1.15, 0.56 + Math.sin(tNow * 0.9) * 0.14, { alpha: found ? 1 : 0.45, noStand: true });
    if (!found) {
      c.fillStyle = "rgba(244,235,217,.75)";
      c.font = "700 12px 'Noto Sans SC',sans-serif"; c.textAlign = "center";
      c.fillText("未封存 · 轮廓预览", w / 2, 24);
    }
  }

  /* ============ 4-Phase Cinematic Ultimate: 晶格崩解 (Lattice Collapse) ============ */
  const ULT_FORMULAS = ["OH⁻", "Cl⁻", "SO₄²⁻", "Cu(OH)₂↓", "Fe(OH)₃↓", "AgCl↓", "BaSO₄↓", "Al(OH)₃↓"];

  function drawOctaCage(c, x, y, r, ay, ax, col, alpha) {
    const g = GEOMS.octa;
    const pts = g.v.map(p => {
      const rp = rot3(p, ay, ax);
      const persp = 1.8 / (1.8 + rp[2] * 0.25);
      return { x: x + rp[0] * r * persp, y: y + rp[1] * r * persp };
    });
    c.save();
    c.globalAlpha *= alpha;
    c.strokeStyle = col;
    c.lineWidth = 2.0;
    const edges = [[2,0],[2,1],[2,4],[2,5],[3,0],[3,1],[3,4],[3,5],[0,4],[4,1],[1,5],[5,0]];
    c.beginPath();
    edges.forEach(([a, b]) => { c.moveTo(pts[a].x, pts[a].y); c.lineTo(pts[b].x, pts[b].y); });
    c.stroke();
    c.restore();
  }

  function drawUltimateFloor(c, ult, tNow, W, H) {
    if (!ult) return;
    const e = ult.elapsed, dur = ult.dur;
    const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
    const dimK = e < 0.45 ? easeOut(e / 0.45) : e > 1.7 ? clamp((dur - e) / (dur - 1.7), 0, 1) : 1;
    const circleScale = e < 0.55 ? easeOut(e / 0.55) : e > 1.8 ? 1 + (e - 1.8) * 0.22 : 1;
    const circleAlpha = e < 0.15 ? e / 0.15 : e > 1.65 ? clamp((dur - e) / (dur - 1.65), 0, 1) : 1;

    c.save();
    // 1. Celestial domain dimming & nebula bloom
    c.fillStyle = `rgba(3,5,14,${(0.72 * dimK).toFixed(3)})`;
    c.fillRect(0, 0, W, H);
    const neb = c.createRadialGradient(ult.x, ult.y, 18, ult.x, ult.y, 560);
    neb.addColorStop(0, rgba("#f0d8a2", 0.32 * dimK));
    neb.addColorStop(0.42, rgba("#6fd4e8", 0.16 * dimK));
    neb.addColorStop(0.75, rgba("#5a3b8c", 0.08 * dimK));
    neb.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = neb;
    c.fillRect(0, 0, W, H);

    // 2. Giant Multi-Ring Gilded Crystallography & Alchemy Magic Circle
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = circleAlpha;
    c.translate(ult.x, ult.y + 10);
    c.scale(1, 0.62);
    const R = 400 * circleScale;

    // Outer graduated brass astrolabe ring (72 ticks + double beveled rim)
    c.save();
    c.rotate(tNow * 0.18);
    c.strokeStyle = rgba("#f2dca8", 0.85); c.lineWidth = 3.0;
    c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
    c.strokeStyle = rgba("#6fd4e8", 0.68); c.lineWidth = 1.6;
    c.beginPath(); c.arc(0, 0, R * 0.94, 0, TAU); c.stroke();
    c.beginPath(); c.arc(0, 0, R * 0.78, 0, TAU); c.stroke();
    c.strokeStyle = rgba("#f0d8a2", 0.75); c.lineWidth = 1.6;
    c.beginPath();
    for (let i = 0; i < 72; i++) {
      const a = i * TAU / 72, inner = i % 6 === 0 ? 0.91 : i % 2 === 0 ? 0.945 : 0.968;
      c.moveTo(Math.cos(a) * R * inner, Math.sin(a) * R * inner);
      c.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    }
    c.stroke();
    // 12 cardinal star needles
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, len = i % 3 === 0 ? R * 1.12 : R * 1.05;
      c.strokeStyle = i % 3 === 0 ? rgba("#fff6dc", 0.9) : rgba("#c9a86a", 0.62);
      c.lineWidth = i % 3 === 0 ? 2.4 : 1.2;
      c.beginPath(); c.moveTo(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78); c.lineTo(Math.cos(a) * len, Math.sin(a) * len); c.stroke();
    }
    c.restore();

    // Counter-rotating inscribed hexagram + dodecagram + Bravais hexagonal crystal grid
    c.save();
    c.rotate(-tNow * 0.34);
    for (let s = 0; s < 2; s++) {
      c.strokeStyle = s ? rgba("#6fd4e8", 0.85) : rgba("#f2dca8", 0.9);
      c.lineWidth = 2.4;
      c.beginPath();
      for (let i = 0; i <= 3; i++) { const a = s * Math.PI / 3 + i * TAU / 3; i ? c.lineTo(Math.cos(a) * R * 0.76, Math.sin(a) * R * 0.76) : c.moveTo(Math.cos(a) * R * 0.76, Math.sin(a) * R * 0.76); }
      c.stroke();
    }
    // Dodecagram star
    c.strokeStyle = rgba("#e7cd92", 0.45); c.lineWidth = 1.3;
    c.beginPath();
    for (let i = 0; i <= 12; i++) { const a = i * 5 * TAU / 12; i ? c.lineTo(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72) : c.moveTo(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72); }
    c.stroke();
    // Bravais inner hexagonal lattice
    c.strokeStyle = rgba("#8fd0e0", 0.55); c.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, cx = Math.cos(a) * R * 0.32, cy = Math.sin(a) * R * 0.32;
      c.beginPath();
      for (let j = 0; j < 6; j++) { const ha = j * TAU / 6; j ? c.lineTo(cx + Math.cos(ha) * R * 0.16, cy + Math.sin(ha) * R * 0.16) : c.moveTo(cx + Math.cos(ha) * R * 0.16, cy + Math.sin(ha) * R * 0.16); }
      c.closePath(); c.stroke();
    }
    c.restore();

    // 8 Orbiting Chemical Formula Glyphs around the perimeter ring
    c.save();
    c.scale(1, 1 / 0.62);
    c.font = "700 18px 'Cormorant Garamond','Noto Serif SC',serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    ULT_FORMULAS.forEach((fm, i) => {
      const a = tNow * 0.36 + i * TAU / ULT_FORMULAS.length;
      const gx = Math.cos(a) * R * 0.86, gy = Math.sin(a) * R * 0.86 * 0.62;
      const glow = 0.72 + 0.28 * Math.sin(tNow * 6 + i);
      c.fillStyle = i % 2 ? rgba("#8fd0e0", glow) : rgba("#fff2cc", glow);
      c.shadowColor = i % 2 ? "#6fd4e8" : "#ebb866";
      c.shadowBlur = 10;
      c.fillText(fm, gx, gy);
    });
    c.shadowBlur = 0;
    c.restore();

    // 3. Phase 3 Chromatic Dispersion Ground Shockwave Rings (1.15 - 1.75s)
    if (e >= 1.15 && e <= 1.85) {
      const rings = [
        { delay: 0.0, col: "#fff6dc", w: 12, max: 980 },
        { delay: 0.08, col: "#6fd4e8", w: 9, max: 920 },
        { delay: 0.17, col: "#b89be0", w: 7, max: 860 }
      ];
      rings.forEach(rg => {
        const t = clamp((e - 1.15 - rg.delay) / 0.5, 0, 1);
        if (t <= 0 || t >= 1) return;
        const rr = 30 + rg.max * easeOut(t);
        const k = 1 - t;
        c.strokeStyle = rgba(rg.col, 0.85 * k); c.lineWidth = rg.w * k + 1.5;
        c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.stroke();
      });
    }
    c.restore();
    c.restore();
  }

  function drawUltimateOver(c, ult, tNow, W, H) {
    if (!ult) return;
    const e = ult.elapsed, dur = ult.dur;
    const singX = ult.x, singY = ult.y - 122;
    const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

    c.save();
    c.globalCompositeOperation = "lighter";

    // Phase 1-2: Singularity, Gyroscope Rings, Zenith Beams & 48 Implosion Streams (0 - 1.15s)
    if (e < 1.2) {
      const kIn = clamp(e / 0.35, 0, 1);
      const shrink = e > 1.0 ? clamp(1 - (e - 1.0) / 0.18, 0.35, 1) : 1;
      const coreR = (20 + 16 * kIn + Math.sin(tNow * 24) * 3) * shrink;

      // Twin descending skylight convergence beams from dome zenith
      const beamAlpha = 0.24 * kIn * (e > 1.05 ? 1.8 : 1);
      const zg = c.createLinearGradient(singX, singY - 460, singX, singY + 40);
      zg.addColorStop(0, "rgba(111,212,232,0)");
      zg.addColorStop(0.55, rgba("#f0d8a2", beamAlpha));
      zg.addColorStop(1, rgba("#ffffff", beamAlpha * 1.4));
      c.fillStyle = zg;
      c.beginPath();
      c.moveTo(singX - 78 * shrink, singY - 460); c.lineTo(singX + 78 * shrink, singY - 460);
      c.lineTo(singX + 14, singY + 10); c.lineTo(singX - 14, singY + 10);
      c.closePath(); c.fill();

      // 48 logarithmic inward spiraling energy ribbons
      for (let i = 0; i < 48; i++) {
        const ph = (tNow * (1.7 + (i % 5) * 0.2) + i / 48) % 1;
        const r = (1 - ph) * 380 * (0.65 + (i % 4) * 0.16);
        const ang = i * TAU / 12 + ph * 3.8 + tNow * 1.1;
        const x1 = singX + Math.cos(ang) * r, y1 = singY + Math.sin(ang) * r * 0.62;
        const r2 = Math.max(8, r - 48), ang2 = ang + 0.42;
        const x2 = singX + Math.cos(ang2) * r2, y2 = singY + Math.sin(ang2) * r2 * 0.62;
        c.strokeStyle = i % 3 === 0 ? rgba("#fff8dc", ph * 0.85 * kIn) : i % 2 ? rgba("#6fd4e8", ph * 0.78 * kIn) : rgba("#ebb866", ph * 0.82 * kIn);
        c.lineWidth = 1.3 + ph * 2.0;
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      }

      // Crisp white-gold singularity core sphere hovering cleanly above the hunter
      const sg = c.createRadialGradient(singX, singY, 2, singX, singY, coreR * 2.5);
      sg.addColorStop(0, "rgba(255,255,255,0.98)");
      sg.addColorStop(0.28, rgba("#f0d8a2", 0.82));
      sg.addColorStop(0.62, rgba("#6fd4e8", 0.34));
      sg.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = sg; c.beginPath(); c.arc(singX, singY, coreR * 2.5, 0, TAU); c.fill();

      // Twin counter-rotating 3D-projected gyroscope rings
      c.save(); c.translate(singX, singY);
      c.rotate(tNow * 3.2); c.strokeStyle = rgba("#fff4d0", 0.92); c.lineWidth = 2.6;
      c.beginPath(); c.ellipse(0, 0, coreR * 1.9, coreR * 0.52, 0.35, 0, TAU); c.stroke();
      c.rotate(-tNow * 6.8); c.strokeStyle = rgba("#6fd4e8", 0.9); c.lineWidth = 2.2;
      c.beginPath(); c.ellipse(0, 0, coreR * 1.65, coreR * 0.48, -0.5, 0, TAU); c.stroke();
      c.restore();
    }

    // Phase 2: Orbital Lattice Lock-On Tethers & 3D Octahedral Cages (0.50 - 1.15s)
    if (e >= 0.50 && e < 1.16) {
      const p2 = clamp((e - 0.50) / 0.65, 0, 1);
      const list = ult.targets || [];
      list.forEach((tg, i) => {
        const tx = tg.x, ty = tg.y;
        const pts = jagged({ x: singX, y: singY }, { x: tx, y: ty }, i * 17.3 + Math.floor(tNow * 24), 16, tNow);
        // Wide cyan-gold glow
        c.strokeStyle = rgba(i % 2 ? "#6fd4e8" : "#ebb866", 0.55 * (0.45 + p2 * 0.55));
        c.lineWidth = 10 + p2 * 6;
        c.beginPath(); pts.forEach((pt, j) => j ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y)); c.stroke();
        // Pure white core filament
        c.strokeStyle = "#ffffff"; c.lineWidth = 2.6;
        c.stroke();
        // Constricting 3D rotating octahedral crystal cage
        const cageR = (tg.r || 26) * (2.6 - p2 * 1.42);
        const spin = tNow * (3.2 + p2 * 9.0) + i;
        drawOctaCage(c, tx, ty, cageR, spin, 0.58 + Math.sin(tNow * 4 + i) * 0.25, i % 2 ? "#8fd0e0" : "#fff2c6", 0.45 + p2 * 0.55);
        // Lock-on ring glint
        c.fillStyle = "rgba(255,252,240,.85)";
        c.beginPath(); c.arc(tx, ty, 3.5 + p2 * 4, 0, TAU); c.fill();
      });
    }

    // Phase 3: Supersaturation Nova, Anamorphic Flare & Vertical Celestial Sealing Pillars (1.15 - 1.95s)
    if (e >= 1.15) {
      const p3 = clamp((e - 1.15) / 0.6, 0, 1);
      const k3 = 1 - p3;
      if (k3 > 0) {
        // Core blinding nova explosion
        const nr = 120 + easeOut(p3) * 620;
        const ng = c.createRadialGradient(singX, singY, 8, singX, singY, nr);
        ng.addColorStop(0, `rgba(255,255,255,${k3.toFixed(3)})`);
        ng.addColorStop(0.28, rgba("#f0d8a2", 0.85 * k3));
        ng.addColorStop(0.6, rgba("#6fd4e8", 0.35 * k3));
        ng.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = ng; c.beginPath(); c.arc(singX, singY, nr, 0, TAU); c.fill();

        // Full-arena horizontal anamorphic lens flare
        const fw = W * (0.88 + p3 * 0.35);
        const fh = 68 * k3 + 8;
        const fg = c.createLinearGradient(singX - fw * 0.6, singY, singX + fw * 0.6, singY);
        fg.addColorStop(0, "rgba(184,155,224,0)");
        fg.addColorStop(0.25, rgba("#6fd4e8", 0.72 * k3));
        fg.addColorStop(0.5, rgba("#ffffff", 0.98 * k3));
        fg.addColorStop(0.75, rgba("#f0d8a2", 0.78 * k3));
        fg.addColorStop(1, "rgba(201,110,75,0)");
        c.fillStyle = fg;
        c.fillRect(singX - fw * 0.6, singY - fh * 0.5, fw * 1.2, fh);
        c.fillStyle = rgba("#ffffff", 0.95 * k3);
        c.fillRect(singX - fw * 0.55, singY - 3, fw * 1.1, 6);
      }

      // Towering vertical Celestial Sealing Pillars on every executed target / anchor
      (ult.beams || []).forEach(bm => {
        const bk = clamp(bm.life / bm.max, 0, 1);
        const bp = 1 - bk;
        const bw = (bm.boss ? 92 : 48) * (0.55 + bk * 0.75);
        const bg = c.createLinearGradient(bm.x, bm.y - 520, bm.x, bm.y + 34);
        bg.addColorStop(0, rgba(bm.color, 0));
        bg.addColorStop(0.35, rgba(bm.color, 0.78 * bk));
        bg.addColorStop(0.85, rgba("#fffaf0", 0.96 * bk));
        bg.addColorStop(1, rgba("#ffffff", 0));
        c.fillStyle = bg;
        c.fillRect(bm.x - bw * 0.5, bm.y - 520, bw, 554);
        c.fillStyle = rgba("#ffffff", 0.92 * bk);
        c.fillRect(bm.x - bw * 0.16, bm.y - 520, bw * 0.32, 540);
        // Base concentric ring burst
        c.strokeStyle = rgba(bm.color, 0.9 * bk); c.lineWidth = 3.2 * bk + 1;
        c.beginPath(); c.ellipse(bm.x, bm.y + 8, (bm.boss ? 120 : 68) * (0.3 + bp * 0.9), (bm.boss ? 46 : 26) * (0.3 + bp * 0.9), 0, 0, TAU); c.stroke();
      });
    }

    // Phase 4: 64 Golden Precipitation Snowflakes / Motes drifting downward (1.45 - 2.35s)
    if (e >= 1.40) {
      const sk = e < 1.65 ? (e - 1.40) / 0.25 : clamp((dur - e) / 0.65, 0, 1);
      (ult.snow || []).forEach(sn => {
        c.save();
        c.globalAlpha = sk * sn.a;
        c.translate(sn.x, sn.y);
        c.rotate(sn.rot);
        c.fillStyle = sn.col;
        c.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; i ? c.lineTo(Math.cos(a) * sn.r, Math.sin(a) * sn.r) : c.moveTo(Math.cos(a) * sn.r, Math.sin(a) * sn.r); }
        c.closePath(); c.fill();
        c.restore();
      });
    }

    c.restore();
  }

  function drawUltimateScreen(c, ult, W, H, tNow) {
    if (!ult) return;
    const e = ult.elapsed;
    const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

    // Phase 1-2: Sleek Angled Cinematic Cut-In Ribbon (0.08 - 1.12s)
    if (e >= 0.06 && e <= 1.14) {
      const inT = clamp((e - 0.06) / 0.2, 0, 1);
      const outT = e > 0.92 ? clamp((1.14 - e) / 0.22, 0, 1) : 1;
      const k = easeOut(inT) * outT;
      const by = H * 0.165;
      const bh = 64 * k;
      c.save();
      c.translate(W / 2, by);
      c.rotate(-0.022);
      // Obsidian slash ribbon with double gold borders
      c.fillStyle = `rgba(6,10,20,${(0.86 * k).toFixed(3)})`;
      c.fillRect(-W * 0.6, -bh / 2, W * 1.2, bh);
      c.strokeStyle = rgba("#f2dca8", 0.95 * k); c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(-W * 0.6, -bh / 2); c.lineTo(W * 0.6, -bh / 2);
      c.moveTo(-W * 0.6, bh / 2); c.lineTo(W * 0.6, bh / 2);
      c.stroke();
      // Animated cyan/gold speedlines
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 8; i++) {
        const sy = -bh * 0.42 + (i / 7) * bh * 0.84;
        const sx = ((tNow * 1800 + i * 260) % (W * 1.3)) - W * 0.65;
        c.strokeStyle = i % 2 ? rgba("#6fd4e8", 0.42 * k) : rgba("#f0d8a2", 0.38 * k);
        c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 160, sy); c.stroke();
      }
      c.globalCompositeOperation = "source-over";
      // Calligraphic title & subtitle
      const slide = (1 - easeOut(inT)) * 90;
      c.globalAlpha = k;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = "#fff6dc";
      c.font = "700 30px 'Noto Serif SC',serif";
      c.shadowColor = "rgba(235,184,102,.85)"; c.shadowBlur = 16;
      c.fillText("终极术式 · 晶格崩解", slide, -6);
      c.shadowBlur = 0;
      c.fillStyle = "#8fd0e0";
      c.font = "600 11px 'Cormorant Garamond',serif";
      c.fillText("LATTICE COLLAPSE  ·  SUPERSATURATION FINALE", -slide * 0.6, 17);
      c.restore();
    }

    // Phase 3: Razor-sharp High-Contrast Impact Frame (1.15 - 1.24s)
    if (e >= 1.15 && e <= 1.24) {
      const ik = 1 - (e - 1.15) / 0.09;
      c.save();
      c.fillStyle = `rgba(255,250,235,${(0.62 * ik).toFixed(3)})`;
      c.fillRect(0, 0, W, H);
      c.restore();
    }

    // Subtle chromatic edge framing during detonation (1.15 - 1.68s)
    if (e >= 1.15 && e <= 1.68) {
      const ek = clamp(1 - (e - 1.15) / 0.53, 0, 1);
      c.save();
      c.strokeStyle = rgba("#6fd4e8", 0.55 * ek); c.lineWidth = 10 * ek;
      c.strokeRect(4, 4, W - 8, H - 8);
      c.strokeStyle = rgba("#f0d8a2", 0.48 * ek); c.lineWidth = 5 * ek;
      c.strokeRect(10, 10, W - 20, H - 20);
      c.restore();
    }

    // Screen-Space Shattering Crystal Glass Fractures (1.15 - 1.98s)
    if (e >= 1.15 && e <= 1.98) {
      const grow = clamp((e - 1.15) / 0.14, 0, 1);
      const fade = e < 1.38 ? 1 : clamp((1.98 - e) / 0.6, 0, 1);
      c.save();
      c.globalCompositeOperation = "lighter";
      (ult.cracks || []).forEach((pts, ci) => {
        const count = Math.max(2, Math.floor(pts.length * grow));
        c.strokeStyle = ci % 2 ? rgba("#8fd0e0", 0.72 * fade) : rgba("#fff2c6", 0.85 * fade);
        c.lineWidth = ci % 3 === 0 ? 2.8 : 1.6;
        c.beginPath();
        for (let i = 0; i < count; i++) i ? c.lineTo(pts[i].x, pts[i].y) : c.moveTo(pts[i].x, pts[i].y);
        c.stroke();
      });
      // 36 tumbling rainbow-refracting triangular crystal glass shards (1.20 - 1.98s)
      if (e >= 1.20) {
        const sk = clamp((1.98 - e) / 0.78, 0, 1);
        (ult.glassShards || []).forEach(sh => {
          c.save();
          c.globalAlpha = sk * 0.9;
          c.translate(sh.x, sh.y);
          c.rotate(sh.rot);
          c.fillStyle = sh.col;
          c.strokeStyle = "#ffffff"; c.lineWidth = 1.1;
          c.beginPath();
          c.moveTo(0, -sh.r * 1.45);
          c.lineTo(sh.r * 0.9, sh.r * 0.75);
          c.lineTo(-sh.r * 0.75, sh.r * 0.9);
          c.closePath(); c.fill(); c.stroke();
          c.restore();
        });
      }
      c.restore();
    }
  }

  /* ============ Cinema-Grade Active Skill Renderers (Q / E / R / F / Shift) ============ */
  function drawSkillRain(c, f, tNow) {
    const k = Math.max(0, f.life / f.max), p = 1 - k;
    c.save();
    c.globalCompositeOperation = "lighter";
    // Volumetric overhead storm canopy glow
    const canG = c.createRadialGradient(f.x, f.y - 120, 20, f.x, f.y - 80, f.r * 1.1);
    canG.addColorStop(0, rgba("#e6faff", 0.24 * k));
    canG.addColorStop(0.5, rgba(f.color, 0.16 * k));
    canG.addColorStop(1, rgba(f.color, 0));
    c.fillStyle = canG; c.beginPath(); c.ellipse(f.x, f.y - 90, f.r * 1.05, f.r * 0.45, 0, 0, TAU); c.fill();

    // Triple-ring perspective precipitation transmutation circle
    c.save(); c.translate(f.x, f.y); c.scale(1, 0.62);
    const cur = c.createRadialGradient(0, 0, 20, 0, 0, f.r);
    cur.addColorStop(0, rgba("#fffaf0", 0.16 * k)); cur.addColorStop(0.58, rgba(f.color, 0.26 * k)); cur.addColorStop(1, rgba(f.color, 0));
    c.fillStyle = cur; c.beginPath(); c.arc(0, 0, f.r, 0, TAU); c.fill();
    c.rotate(tNow * 0.48);
    c.strokeStyle = rgba("#e4f9ff", 0.92 * k); c.lineWidth = 3.0;
    c.beginPath(); c.arc(0, 0, f.r * (0.98 - k * 0.04), 0, TAU); c.stroke();
    c.strokeStyle = rgba(f.color, 0.72 * k); c.lineWidth = 1.6;
    c.beginPath(); c.arc(0, 0, f.r * 0.88, 0, TAU); c.stroke();
    c.beginPath(); c.arc(0, 0, f.r * 0.64, 0, TAU); c.stroke();
    // 36 precision graduation ticks
    c.beginPath();
    for (let i = 0; i < 36; i++) {
      const a = i * TAU / 36, r0 = i % 3 === 0 ? f.r * 0.84 : f.r * 0.90;
      c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * f.r * 0.96, Math.sin(a) * f.r * 0.96);
    }
    c.stroke();
    // Rotating hexagonal crystal lattice
    for (let s = 0; s < 2; s++) {
      c.strokeStyle = s ? rgba("#f0faff", 0.62 * k) : rgba(f.color, 0.72 * k); c.lineWidth = 1.8;
      c.beginPath();
      for (let i = 0; i <= 3; i++) { const a = s * Math.PI / 3 + i * TAU / 3; i ? c.lineTo(Math.cos(a) * f.r * 0.64, Math.sin(a) * f.r * 0.64) : c.moveTo(Math.cos(a) * f.r * 0.64, Math.sin(a) * f.r * 0.64); }
      c.stroke();
    }
    c.restore();

    // Orbiting OH⁻ / CO₃²⁻ / ↓ runes around perimeter
    const runes = ["OH⁻", "↓", "CO₃²⁻", "↓", "OH⁻", "↓"];
    c.font = "700 14px 'Cormorant Garamond','Noto Serif SC',serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    runes.forEach((rn, i) => {
      const a = tNow * 0.65 + i * TAU / runes.length;
      c.fillStyle = rgba(i % 2 ? "#fffaf0" : "#b8f2ff", 0.85 * k);
      c.fillText(rn, f.x + Math.cos(a) * f.r * 0.93, f.y + Math.sin(a) * f.r * 0.93 * 0.62);
    });

    // Shimmering floor splash ripples
    (f.ripples || []).forEach(rp => {
      const rk = clamp(rp.life / rp.max, 0, 1);
      c.strokeStyle = rgba("#e6fbff", 0.75 * rk); c.lineWidth = 1.8 * rk;
      c.beginPath(); c.ellipse(rp.x, rp.y, (1 - rk) * 34 + 6, (1 - rk) * 18 + 3, 0, 0, TAU); c.stroke();
    });

    // 72 faceted diamond-prism rain needles with icy refraction streaks
    (f.drops || []).forEach(d => {
      c.strokeStyle = rgba("#d8f6ff", 0.72 * k); c.lineWidth = 2.0;
      c.beginPath(); c.moveTo(d.x - 4, d.y - d.r * 6.5); c.lineTo(d.x, d.y + d.r); c.stroke();
      c.fillStyle = lighten(f.color, 0.58);
      c.beginPath(); c.moveTo(d.x, d.y - d.r * 2.2); c.lineTo(d.x + d.r * 0.9, d.y); c.lineTo(d.x, d.y + d.r * 1.6); c.lineTo(d.x - d.r * 0.9, d.y); c.closePath(); c.fill();
    });
    c.restore();
  }

  function drawSkillSplash(c, f, tNow) {
    const k = Math.max(0, f.life / f.max), p = 1 - k;
    c.save(); c.globalCompositeOperation = "lighter";
    // Concentric frost shock ring
    c.strokeStyle = rgba("#e8fbff", 0.85 * k); c.lineWidth = 2.4 * k + 0.6;
    c.beginPath(); c.ellipse(f.x, f.y + 8, 16 + p * 54, 8 + p * 24, 0, 0, TAU); c.stroke();
    // Rising faceted cyan-white precipitate crystal spire
    const h = 44 * Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5) * k + 8;
    const w = 16 * (1 - p * 0.35);
    c.fillStyle = rgba(lighten(f.color, 0.5), 0.78 * k);
    c.strokeStyle = "#ffffff"; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(f.x, f.y - h); c.lineTo(f.x + w, f.y + 2); c.lineTo(f.x, f.y + 10); c.lineTo(f.x - w, f.y + 2); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(f.x + w * 0.75, f.y - h * 0.65); c.lineTo(f.x + w * 1.4, f.y + 6); c.lineTo(f.x + w * 0.4, f.y + 8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(f.x - w * 0.75, f.y - h * 0.6); c.lineTo(f.x - w * 1.35, f.y + 6); c.lineTo(f.x - w * 0.4, f.y + 8); c.closePath(); c.fill();
    c.restore();
  }

  function drawSkillFlame(c, f, tNow) {
    const k = Math.max(0, f.life / f.max), p = 1 - k;
    const front = 72 + p * (f.r - 82);
    const specCols = ["#34d399", "#fb7185", "#a3e635", "#fbbf24", "#c084fc"];
    c.save(); c.globalCompositeOperation = "lighter"; c.translate(f.x, f.y);
    // Rotating 5-band spectroscopic prism floor circle with wavelength ticks
    c.save(); c.scale(1, 0.64); c.rotate(tNow * 0.42);
    specCols.forEach((sc, ri) => {
      const rr = Math.max(18, front - ri * 22);
      c.strokeStyle = rgba(sc, (0.62 - ri * 0.08) * k); c.lineWidth = 7.5 - ri * 1.1;
      c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.stroke();
    });
    // Wavelength ticks
    c.strokeStyle = rgba("#fff6dc", 0.68 * k); c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = i * TAU / 40, r0 = front - (i % 5 === 0 ? 14 : 6);
      c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * front, Math.sin(a) * front);
    }
    c.stroke();
    c.restore();
    // Wavelength numeric labels
    c.font = "700 12px 'Cormorant Garamond',serif"; c.textAlign = "center"; c.textBaseline = "middle";
    [["400nm", "#c084fc", 0], ["520nm", "#34d399", 2.1], ["650nm", "#fb7185", 4.2]].forEach(([lb, col, off]) => {
      const a = tNow * 0.55 + off;
      c.fillStyle = rgba(col, 0.9 * k);
      c.fillText(lb, Math.cos(a) * (front + 18), Math.sin(a) * (front + 18) * 0.64);
    });
    // Horizontal prismatic flare sweep at cast origin
    if (p < 0.45) {
      const fk = 1 - p / 0.45;
      const fg = c.createLinearGradient(-320, 0, 320, 0);
      fg.addColorStop(0, "rgba(192,132,252,0)"); fg.addColorStop(0.32, rgba("#34d399", 0.55 * fk));
      fg.addColorStop(0.5, rgba("#fffaf0", 0.92 * fk)); fg.addColorStop(0.68, rgba("#fb7185", 0.58 * fk)); fg.addColorStop(1, "rgba(251,191,36,0)");
      c.fillStyle = fg; c.fillRect(-320, -10 * fk, 640, 20 * fk);
    }
    // 24 layered volumetric flame tongues spiraling in twin staggered rings
    for (let ring = 0; ring < 2; ring++) {
      const n = 12, rr = front * (ring ? 0.68 : 1.0);
      for (let i = 0; i < n; i++) {
        const a = f.rot + i * TAU / n + tNow * (ring ? -0.9 : 0.72) + ring * 0.25;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.64;
        drawFlameSheet(c, x, y + 8, (ring ? 54 : 78) + (i % 3) * 14, ring ? 18 : 25, k * (ring ? 0.85 : 1), Math.sin(tNow * 8 + i + ring) * 0.42, specCols[(i + ring * 2) % specCols.length], tNow);
      }
    }
    c.restore();
  }

  function drawSkillIgnite(c, f, tNow) {
    const k = Math.max(0, f.life / f.max), p = 1 - k;
    c.save(); c.globalCompositeOperation = "lighter";
    // Circular scorch glyph at base
    c.strokeStyle = rgba(f.color, 0.9 * k); c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(f.x, f.y + 8, 28 + p * 18, 12 + p * 8, 0, 0, TAU); c.stroke();
    // Towering spectroscopic flame pillar with white-hot core
    const pw = 42 * (0.6 + k * 0.6);
    const pg = c.createLinearGradient(f.x, f.y - 165, f.x, f.y + 18);
    pg.addColorStop(0, rgba(f.color, 0)); pg.addColorStop(0.5, rgba(f.color, 0.68 * k)); pg.addColorStop(1, rgba("#fffaf0", 0.92 * k));
    c.fillStyle = pg; c.fillRect(f.x - pw / 2, f.y - 165, pw, 183);
    c.fillStyle = rgba("#ffffff", 0.85 * k); c.fillRect(f.x - pw * 0.16, f.y - 150, pw * 0.32, 162);
    // Swirling spiral ribbon climbing up pillar
    c.strokeStyle = rgba("#fff6dc", 0.82 * k); c.lineWidth = 2.2;
    c.beginPath();
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, sx = f.x + Math.sin(t * 9 + tNow * 14) * pw * 0.52, sy = f.y + 8 - t * 155;
      i ? c.lineTo(sx, sy) : c.moveTo(sx, sy);
    }
    c.stroke();
    c.restore();
  }

  function drawSkillChain(c, f, tNow) {
    const k = Math.max(0, f.life / f.max), p = 1 - k;
    c.save(); c.globalCompositeOperation = "lighter";
    // Anode / cathode electrochemical floor circuit beneath hunter
    if (f.origin) {
      const ox = f.origin.x, oy = f.origin.y;
      c.save(); c.translate(ox, oy + 12); c.scale(1, 0.58); c.rotate(tNow * 1.4);
      c.strokeStyle = rgba("#b89be0", 0.85 * k); c.lineWidth = 2.6;
      c.beginPath(); c.arc(0, 0, 74 + p * 26, 0, TAU); c.stroke();
      c.strokeStyle = rgba("#f0d8a2", 0.72 * k); c.lineWidth = 1.6;
      c.setLineDash([8, 6]); c.beginPath(); c.arc(0, 0, 52 + p * 16, 0, TAU); c.stroke(); c.setLineDash([]);
      c.restore();
      c.font = "700 13px 'Cormorant Garamond',serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = rgba("#fff6dc", 0.9 * k);
      c.fillText("+", ox - 56, oy + 10); c.fillText("−", ox + 56, oy + 10);
    }
    if (f.nodes) {
      for (let i = 1; i < f.nodes.length; i++) {
        const a = f.nodes[i - 1], b = f.nodes[i];
        const pts = jagged(a, b, f.seed + i + Math.floor(tNow * 24), 22, tNow);
        // Primary triple-layer lightning bolt
        c.strokeStyle = rgba(f.color, 0.58 * k); c.lineWidth = 24;
        c.beginPath(); pts.forEach((pt, j) => j ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y)); c.stroke();
        c.strokeStyle = lighten(f.color, 0.42); c.lineWidth = 8; c.stroke();
        c.strokeStyle = "#ffffff"; c.lineWidth = 2.8; c.stroke();

        // 2 forked secondary plasma branches per link
        [2, 5].forEach(bi => {
          const bp = pts[Math.min(bi, pts.length - 1)];
          const fang = Math.atan2(b.y - a.y, b.x - a.x) + (bi === 2 ? 0.65 : -0.68);
          const fEnd = { x: bp.x + Math.cos(fang) * 44, y: bp.y + Math.sin(fang) * 44 };
          const bpts = jagged(bp, fEnd, f.seed + bi * 13 + Math.floor(tNow * 26), 12, tNow);
          c.strokeStyle = rgba("#e4d4ff", 0.78 * k); c.lineWidth = 2.2;
          c.beginPath(); bpts.forEach((pt, j) => j ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y)); c.stroke();
        });

        // Racing electron spheres (e⁻) streaming along the link
        const eT = (tNow * 3.8 + i * 0.27) % 1;
        const ei = Math.min(pts.length - 1, Math.floor(eT * (pts.length - 1)));
        const ep = pts[ei];
        c.fillStyle = "#fff6dc"; c.beginPath(); c.arc(ep.x, ep.y, 4.8, 0, TAU); c.fill();
        c.strokeStyle = "#6fd4e8"; c.lineWidth = 1.6; c.stroke();

        // Per-target vertical dome thunderstrike bolt & dual-axis 3D Faraday cages
        const thG = c.createLinearGradient(b.x, b.y - 260, b.x, b.y + 20);
        thG.addColorStop(0, "rgba(184,155,224,0)"); thG.addColorStop(0.75, rgba("#e4d4ff", 0.55 * k)); thG.addColorStop(1, rgba("#ffffff", 0.85 * k));
        c.fillStyle = thG; c.fillRect(b.x - 10 * k, b.y - 260, 20 * k, 280);
        c.save(); c.translate(b.x, b.y); c.rotate(tNow * 9 + i);
        c.strokeStyle = f.color; c.lineWidth = 2.2;
        c.beginPath(); c.ellipse(0, 0, 28 + p * 14, 11 + p * 5, 0.45, 0, TAU); c.stroke();
        c.beginPath(); c.ellipse(0, 0, 28 + p * 14, 11 + p * 5, -0.45, 0, TAU); c.stroke();
        c.restore();
      }
    }
    c.restore();
  }

  function drawSkillShield(c, f, player, tNow) {
    const k = Math.max(0, f.life / f.max), p = 1 - k;
    const sx = player ? player.x : f.x, sy = player ? player.y : f.y;
    c.save(); c.globalCompositeOperation = "lighter"; c.translate(sx, sy);
    // Expanding emerald-gold geodesic hex-grid sanctuary wave (R = 195)
    const waveR = 44 + p * 151;
    const wg = c.createRadialGradient(0, 0, waveR * 0.65, 0, 0, waveR);
    wg.addColorStop(0, "rgba(110,224,168,0)"); wg.addColorStop(0.85, rgba("#6ee0a8", 0.34 * k)); wg.addColorStop(1, rgba("#f0d8a2", 0.65 * k));
    c.fillStyle = wg; c.beginPath(); c.arc(0, 0, waveR, 0, TAU); c.fill();
    // Radial emerald prism rays
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + p * 0.8 + tNow * 0.6;
      c.strokeStyle = rgba("#a8f5cd", 0.72 * k); c.lineWidth = 2.2 * k;
      c.beginPath(); c.moveTo(Math.cos(a) * 32, Math.sin(a) * 32); c.lineTo(Math.cos(a) * waveR, Math.sin(a) * waveR); c.stroke();
    }
    c.rotate(p * 1.1 + tNow * 0.45);
    for (let ring = 0; ring < 3; ring++) {
      const rad = 42 + ring * 26 + p * 82;
      c.strokeStyle = ring === 1 ? rgba("#fff6dc", 0.9 * k) : rgba("#6ee0a8", 0.85 * k); c.lineWidth = 3 * k + 0.8;
      c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + ring * 0.2; i ? c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); }
      c.closePath(); c.stroke();
    }
    c.restore();
    // Parry starbursts on reflected enemy bullets
    (f.parries || []).forEach(pt => {
      c.save(); c.globalCompositeOperation = "lighter"; c.translate(pt.x, pt.y);
      c.strokeStyle = rgba("#fff6dc", 0.9 * k); c.lineWidth = 2.0;
      c.beginPath(); c.moveTo(-16 * k, 0); c.lineTo(16 * k, 0); c.moveTo(0, -16 * k); c.lineTo(0, 16 * k); c.stroke();
      c.restore();
    });
  }

  function drawSkillDash(c, f, tNow) {
    const k = Math.max(0, f.life / f.max), p = 1 - k;
    const ang = Math.atan2(f.vy, f.vx);
    c.save(); c.globalCompositeOperation = "lighter";
    // Phase-warp ribbon with 3 geometric diamond chevrons
    c.save(); c.translate(f.x, f.y); c.rotate(ang);
    const g = c.createLinearGradient(-175, 0, 22, 0);
    g.addColorStop(0, rgba(f.color, 0)); g.addColorStop(0.55, rgba(f.color, 0.58 * k)); g.addColorStop(1, rgba("#fffaf0", k));
    c.fillStyle = g; c.beginPath(); c.moveTo(-175, -20); c.lineTo(18, 0); c.lineTo(-175, 20); c.closePath(); c.fill();
    for (let i = 0; i < 3; i++) {
      const cx = -30 - i * 38 - p * 22;
      c.strokeStyle = rgba(f.perfect ? "#fff4c0" : "#e8fbff", (0.9 - i * 0.22) * k); c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(cx + 12, 0); c.lineTo(cx - 8, -14); c.lineTo(cx - 2, 0); c.lineTo(cx - 8, 14); c.closePath(); c.stroke();
    }
    c.restore();

    // Perfect Dodge: Golden Clockwork Time-Rift Astrolabe Ring!
    if (f.perfect) {
      c.save(); c.translate(f.x, f.y);
      const R = 52 + p * 84;
      c.rotate(tNow * 2.1);
      c.strokeStyle = rgba("#fff4c0", 0.95 * k); c.lineWidth = 3.2 * k + 1;
      c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
      c.strokeStyle = rgba("#e0c48a", 0.78 * k); c.lineWidth = 2.0;
      c.setLineDash([12, 8]); c.beginPath(); c.arc(0, 0, R * 0.78, 0, TAU); c.stroke(); c.setLineDash([]);
      // 12 clockwork dial ticks
      c.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12, r0 = i % 3 === 0 ? R * 0.68 : R * 0.84;
        c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      }
      c.stroke();
      // Horizontal golden flash flare
      c.rotate(-tNow * 2.1);
      const fg = c.createLinearGradient(-R * 1.8, 0, R * 1.8, 0);
      fg.addColorStop(0, "rgba(255,244,192,0)"); fg.addColorStop(0.5, rgba("#fffaf0", 0.95 * k)); fg.addColorStop(1, "rgba(255,244,192,0)");
      c.fillStyle = fg; c.fillRect(-R * 1.8, -6 * k, R * 3.6, 12 * k);
      c.restore();
    }
    c.restore();
  }

  return {
    drawIonSpecimen, drawHunter, getHunterMuzzle, drawObservatory, drawPillar,
    jagged, drawFlameSheet, renderAtlasPreview,
    drawUltimateFloor, drawUltimateOver, drawUltimateScreen,
    drawSkillRain, drawSkillSplash, drawSkillFlame, drawSkillIgnite,
    drawSkillChain, drawSkillShield, drawSkillDash
  };
})();
