"use strict";
/* ============ Studio-Grade WebAudio Engine with Vaulted Delay Bus ============ */
const AudioEngine = (() => {
  let ctx = null, master = null, comp = null, reverbSend = null;
  let musicT = 0, musicStep = 0;
  const CHORDS = [[196, 246.94, 293.66], [174.61, 220, 261.63], [220, 277.18, 329.63], [164.81, 207.65, 246.94]];
  const BOSS_CHORDS = [[146.83, 174.61, 220], [130.81, 164.81, 196], [155.56, 196, 233.08], [146.83, 174.61, 220]];

  function init(sfxOn, musicOn) {
    if (!sfxOn && !musicOn) return;
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.56;

        // Dynamics compressor prevents clipping during multi-kills & ultimate
        if (ctx.createDynamicsCompressor) {
          comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -14;
          comp.knee.value = 14;
          comp.ratio.value = 6;
          comp.attack.value = 0.004;
          comp.release.value = 0.14;
          master.connect(comp);
          comp.connect(ctx.destination);
        } else {
          master.connect(ctx.destination);
        }

        // Subtle vaulted observatory hall stereo delay reverb bus
        const delayL = ctx.createDelay(0.6);
        const delayR = ctx.createDelay(0.6);
        const fbL = ctx.createGain();
        const fbR = ctx.createGain();
        const damp = ctx.createBiquadFilter();
        damp.type = "lowpass";
        damp.frequency.value = 2400;
        reverbSend = ctx.createGain();
        reverbSend.gain.value = 0.24;

        delayL.delayTime.value = 0.19;
        delayR.delayTime.value = 0.27;
        fbL.gain.value = 0.34;
        fbR.gain.value = 0.30;

        reverbSend.connect(damp);
        damp.connect(delayL);
        damp.connect(delayR);
        delayL.connect(fbL); fbL.connect(delayR);
        delayR.connect(fbR); fbR.connect(delayL);
        delayL.connect(master);
        delayR.connect(master);
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === "suspended") {
      try { ctx.resume(); } catch (e) {}
    }
  }

  function toneRaw(freq, dur, type, vol, slideTo, delay, pan, wet) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.1), t0 + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = g;
    if (pan !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      node = p;
    }
    o.connect(g);
    node.connect(master);
    if (wet && reverbSend) node.connect(reverbSend);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }

  function noiseRaw(dur, vol, hp, type, pan) {
    if (!ctx) return;
    const t0 = ctx.currentTime, len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type || "highpass"; f.frequency.value = hp || 900;
    const g = ctx.createGain(); g.gain.value = vol || 0.07;
    let node = g;
    if (pan !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      node = p;
    }
    s.connect(f); f.connect(g); node.connect(master); s.start(t0);
  }

  function panOf(x, W) { return x !== undefined && W ? clamp((x / W - 0.5) * 0.85, -0.8, 0.8) : 0; }

  const SFX = {
    shoot(reagent, x, W, crit) {
      if (!sfxOn) return;
      const p = panOf(x, W);
      if (reagent === "chloride") {
        toneRaw(crit ? 1240 : 980, 0.075, "sawtooth", 0.032, 340, 0, p, false);
        toneRaw(1680, 0.05, "sine", 0.035, 820, 0.005, p, true);
      } else if (reagent === "sulfate") {
        toneRaw(crit ? 420 : 320, 0.14, "triangle", 0.068, 120, 0, p, true);
        toneRaw(640, 0.12, "sine", 0.04, 960, 0.01, p, true);
      } else {
        toneRaw(crit ? 780 : 580, 0.07, "triangle", 0.048, 290, 0, p, false);
        noiseRaw(0.035, 0.025, 2200, "highpass", p);
      }
      if (crit) toneRaw(1480, 0.12, "sine", 0.05, 1980, 0, p, true);
    },
    hit(x, W, crit) {
      if (!sfxOn) return;
      const p = panOf(x, W);
      noiseRaw(0.05, crit ? 0.075 : 0.045, 2000, "highpass", p);
      toneRaw(crit ? 1180 : 880, 0.065, "sine", crit ? 0.058 : 0.04, crit ? 1680 : 1260, 0, p, crit);
    },
    pillarBlock(x, W) {
      if (!sfxOn) return;
      const p = panOf(x, W);
      toneRaw(260, 0.09, "triangle", 0.045, 140, 0, p, true);
      noiseRaw(0.04, 0.03, 1400, "bandpass", p);
    },
    wrong(x, W) {
      if (!sfxOn) return;
      toneRaw(150, 0.16, "sawtooth", 0.048, 86, 0, panOf(x, W));
    },
    kill(combo, x, W, boss) {
      if (!sfxOn) return;
      const p = panOf(x, W);
      const lift = Math.min(combo, 24) * 18;
      toneRaw(boss ? 92 : 180, boss ? 0.65 : 0.16, "sine", boss ? 0.14 : 0.085, 48, 0, p, false);
      toneRaw(360 + lift, 0.14, "triangle", 0.065, 140, 0, p, true);
      toneRaw(740 + lift * 1.4, 0.18, "sine", 0.045, 1180 + lift, 0.025, p, true);
      noiseRaw(0.11, 0.05, 1200, "highpass", p);
      if (boss) [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => toneRaw(f, 0.65, "sine", 0.075, null, i * 0.08, 0, true));
    },
    overload(x, W) {
      if (!sfxOn) return;
      const p = panOf(x, W);
      toneRaw(110, 0.45, "sawtooth", 0.09, 55, 0, p, true);
      noiseRaw(0.32, 0.08, 1600, "bandpass", p);
      [587.33, 880, 1174.66].forEach((f, i) => toneRaw(f, 0.34, "triangle", 0.055, null, i * 0.035, p, true));
    },
    coprecip(x, W) {
      if (!sfxOn) return;
      toneRaw(920, 0.12, "sine", 0.045, 1380, 0, panOf(x, W), true);
    },
    switchReagent(idx) {
      if (!sfxOn) return;
      const f = [587.33, 739.99, 880][idx] || 659.25;
      toneRaw(f, 0.08, "sine", 0.055, f * 1.25, 0, 0, true);
      toneRaw(f * 1.5, 0.06, "triangle", 0.025, f * 1.8, 0.02, 0, true);
    },
    dash() {
      if (!sfxOn) return;
      noiseRaw(0.16, 0.06, 950, "highpass");
      toneRaw(420, 0.18, "sine", 0.045, 920, 0, 0, true);
    },
    perfectDodge() {
      if (!sfxOn) return;
      toneRaw(320, 0.28, "sine", 0.07, 1320, 0, 0, true);
      [1046.5, 1318.5, 1567.98].forEach((f, i) => toneRaw(f, 0.42, "triangle", 0.055, null, i * 0.04, 0, true));
    },
    hurt() {
      if (!sfxOn) return;
      toneRaw(165, 0.3, "sawtooth", 0.13, 46);
      noiseRaw(0.18, 0.1, 280, "lowpass");
    },
    wave() { if (sfxOn) [392, 523.25, 659.25].forEach((f, i) => toneRaw(f, 0.32, "triangle", 0.06, null, i * 0.085, 0, true)); },
    boss() { if (sfxOn) { toneRaw(65, 1.2, "sawtooth", 0.11, 38, 0, 0, true); toneRaw(130, 0.85, "square", 0.035, 65, 0.06, 0, true); } },
    chapter() { if (sfxOn) [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) => toneRaw(f, 0.65, "triangle", 0.068, null, i * 0.1, 0, true)); },
    upgrade() { if (sfxOn) [523.25, 659.25, 880, 1046.5].forEach((f, i) => toneRaw(f, 0.34, "sine", 0.06, null, i * 0.065, 0, true)); },
    pick() { if (sfxOn) toneRaw(1046.5, 0.22, "sine", 0.07, 1568, 0, 0, true); },
    ach() { if (sfxOn) [783.99, 987.77, 1318.5].forEach((f, i) => toneRaw(f, 0.38, "triangle", 0.07, null, i * 0.08, 0, true)); },
    clear() { if (sfxOn) [392, 493.88, 587.33, 783.99].forEach((f, i) => toneRaw(f, 0.38, "triangle", 0.058, null, i * 0.07, 0, true)); },
    over() { if (sfxOn) [440, 349.23, 261.63, 196].forEach((f, i) => toneRaw(f, 0.56, "triangle", 0.07, f * 0.82, i * 0.16, 0, true)); },
    victory() { if (sfxOn) [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => toneRaw(f, 0.9, "triangle", 0.08, null, i * 0.12, 0, true)); },
    resonance() { if (sfxOn) [659.25, 783.99, 987.77, 1318.5, 1567.98].forEach((f, i) => toneRaw(f, 0.45, "sine", 0.068, null, i * 0.05, 0, true)); },
    ultimate() {
      if (!sfxOn) return;
      // Phase 1 convergence: rising vacuum sub-bass swell + crystal harp arpeggio
      toneRaw(48, 1.15, "sawtooth", 0.11, 180, 0, 0, true);
      toneRaw(72, 1.1, "sine", 0.08, 240, 0.05, 0, true);
      if (ctx) {
        const t0 = ctx.currentTime, dur = 1.15, len = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * (0.2 + 0.8 * t * t); }
        const s = ctx.createBufferSource(); s.buffer = buf;
        const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2.4;
        f.frequency.setValueAtTime(220, t0); f.frequency.exponentialRampToValueAtTime(2800, t0 + dur);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.015, t0); g.gain.exponentialRampToValueAtTime(0.09, t0 + dur);
        s.connect(f); f.connect(g); g.connect(master); if (reverbSend) g.connect(reverbSend); s.start(t0);
      }
      [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
        toneRaw(f, 0.72, "triangle", 0.052, f * 1.015, i * 0.13, (i % 2 ? 0.35 : -0.35), true);
      });
    },
    ultimateLock(idx) {
      if (!sfxOn) return;
      const notes = [880, 1046.5, 1318.5, 1567.98];
      const f = notes[idx % notes.length];
      toneRaw(f, 0.24, "sine", 0.06, f * 1.04, 0, (idx % 2 ? 0.45 : -0.45), true);
      toneRaw(f * 2, 0.18, "triangle", 0.025, null, 0.015, (idx % 2 ? -0.35 : 0.35), true);
    },
    ultimateDetonate() {
      if (!sfxOn) return;
      // Phase 3 detonation: heavy sub-bass drop + crisp glass shatter + celestial major-9th chord
      toneRaw(115, 0.95, "sine", 0.19, 34, 0, 0, true);
      toneRaw(96, 0.7, "sawtooth", 0.09, 38, 0, 0, true);
      noiseRaw(0.75, 0.11, 2200, "highpass", -0.2);
      noiseRaw(0.6, 0.09, 680, "bandpass", 0.2);
      const chord = [261.63, 392, 587.33, 659.25, 987.77, 1046.5];
      chord.forEach((f, i) => {
        toneRaw(f, 1.45, i < 2 ? "triangle" : "sine", i < 2 ? 0.065 : 0.05, null, i * 0.018, (i / (chord.length - 1) - 0.5) * 0.9, true);
      });
      [1567.98, 1975.53, 2093].forEach((f, i) => {
        toneRaw(f, 0.9, "sine", 0.032, null, 0.18 + i * 0.09, (i - 1) * 0.5, true);
      });
    },
    skill(k) {
      if (!sfxOn) return;
      if (k === "q") {
        toneRaw(92, 0.45, "triangle", 0.08, 175, 0, 0, true);
        noiseRaw(0.32, 0.055, 480, "bandpass");
        [620, 720, 840, 980].forEach((f, i) => toneRaw(f, 0.18, "sine", 0.04, f * 1.25, i * 0.07, 0, true));
      } else if (k === "e") {
        noiseRaw(0.62, 0.075, 420, "lowpass");
        toneRaw(170, 0.56, "sawtooth", 0.05, 680, 0, 0, true);
        toneRaw(460, 0.34, "triangle", 0.045, 220, 0.08, 0, true);
      } else if (k === "r") {
        noiseRaw(0.24, 0.075, 2600, "highpass");
        [980, 1180, 1420, 1680].forEach((f, i) => toneRaw(f, 0.14, "square", 0.032, 260, i * 0.045, 0, true));
      } else {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => toneRaw(f, 0.46, "sine", 0.06, null, i * 0.045, 0, true));
        noiseRaw(0.18, 0.035, 2200, "highpass");
      }
    },
    low() { if (sfxOn) toneRaw(180, 0.25, "sine", 0.048, 130); },
    tick() { if (sfxOn) toneRaw(720, 0.05, "sine", 0.04, 920); }
  };

  function musicTick(dt, musicOn, state, isBoss) {
    if (!musicOn || !ctx || (state !== "playing" && state !== "intro" && state !== "menu")) return;
    musicT -= dt;
    if (musicT > 0) return;
    musicT = state === "menu" ? 0.34 : isBoss ? 0.22 : 0.26;
    const chords = isBoss ? BOSS_CHORDS : CHORDS;
    const chord = chords[Math.floor(musicStep / 8) % chords.length];
    const step = musicStep % 8;
    const active = state === "playing" ? 1 : 0.55;
    if (step % 2 === 0 && state === "playing") toneRaw(isBoss ? 72 : 82, 0.22, "sine", 0.048 * active, 38);
    if (step === 4 && state === "playing") noiseRaw(0.08, 0.018, 1800, "highpass");
    toneRaw(chord[0] / 2, 0.28, "triangle", 0.024 * active);
    if (musicStep % 2 === 0) toneRaw(chord[(musicStep / 2) % 3 | 0] * 2, 0.26, "sine", 0.018 * active, null, 0, Math.sin(musicStep) * 0.35, true);
    if (musicStep % 8 === 0) chord.forEach(f => toneRaw(f, 2.1, "sine", 0.016 * active, null, 0, 0, true));
    if (isBoss && musicStep % 4 === 0) toneRaw(52, 0.4, "sawtooth", 0.026, 40);
    musicStep++;
  }

  return { init, SFX, musicTick, toneRaw };
})();
