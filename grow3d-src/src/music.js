// 背景音乐：用 Web Audio 现场演奏的几首小曲子（不需要音频文件）
// 白天两首轮流放，晚上换成摇篮曲，飞的时候换成轻快的曲子，冬天换成铃铛曲。

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const PC = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
// 'F#5' → 78
const nn = s => { let i = 1, k = PC[s[0]]; if (s[1] === '#') { k++; i++; } else if (s[1] === 'b') { k--; i++; } return 12 * (+s.slice(i) + 1) + k; };
// 'Am' → {pc: 9, tri: [0,3,7]}
const chordOf = s => { let i = 1, k = PC[s[0]]; if (s[1] === '#') { k++; i++; } else if (s[1] === 'b') { k--; i++; } return {pc: (k + 12) % 12, tri: s.slice(i) === 'm' ? [0, 3, 7] : [0, 4, 7]}; };

// 每小节：[和弦（可以两个，各占半小节）, 8 个八分音符：音名 / - 延长 / . 休止]
const T = {
  meadow: {bpm: 88, lead: ['marimba', 'flute'], acc: 'bounce', pad: 0.010, bass: 0.050, bars: [
    ['C', 'E5 - G5 - A5 G5 E5 -'], ['Am', 'C5 - E5 - D5 - . .'], ['F', 'C5 - A4 - C5 D5 E5 -'], ['G', 'D5 - - - . . G4 -'],
    ['C', 'E5 - G5 - A5 - C6 -'], ['Am', 'A5 G5 E5 - G5 - . .'], ['Dm G', 'F5 - E5 D5 E5 - D5 -'], ['C', 'C5 - - - . . . .'],
    ['F', 'A4 C5 F5 - E5 - C5 -'], ['G', 'D5 - B4 - G4 - D5 -'], ['Em', 'E5 - G5 - B5 - G5 -'], ['Am', 'A5 - - - E5 - C5 -'],
    ['F', 'F5 - E5 - D5 - C5 -'], ['G', 'D5 - E5 - G5 - - -'], ['C', 'E5 - D5 C5 D5 - E5 -'], ['C', 'C5 - - - . . . .']]},
  stroll: {bpm: 80, lead: ['pluck', 'flute'], acc: 'walk', pad: 0.009, bass: 0.055, bars: [
    ['G', 'B4 - D5 - G5 - E5 -'], ['D', 'F#5 - - - A5 - D5 -'], ['Em', 'G5 - E5 - B4 - E5 -'], ['C', 'E5 - - - D5 - . .'],
    ['G', 'B4 - D5 - G5 - B5 -'], ['D', 'A5 - F#5 - D5 - A5 -'], ['C D', 'G5 - E5 - F#5 - A5 -'], ['G', 'G5 - - - . . . .'],
    ['C', 'E5 - G5 - C6 - B5 -'], ['G', 'B5 - - - G5 - D5 -'], ['Am', 'A5 - C6 - B5 - A5 -'], ['D', 'F#5 - - - D5 - - -'],
    ['C', 'E5 - G5 - E5 - C5 -'], ['G', 'D5 - G5 - B5 - - -'], ['Am D', 'C6 - B5 - A5 - F#5 -'], ['G', 'G5 - - - . . . .']]},
  night: {bpm: 64, lead: ['bell', 'flute'], acc: 'lull', pad: 0.008, bass: 0.035, bars: [
    ['Am', 'E5 - - - A5 - - -'], ['F', 'C6 - - - A5 - G5 -'], ['C', 'E5 - - - G5 - - -'], ['G', 'D5 - - - . . . .'],
    ['Am', 'A5 - - - C6 - - -'], ['F', 'D6 - C6 - A5 - - -'], ['G', 'B5 - - - D6 - - -'], ['Am', 'A5 - - - . . . .'],
    ['F', 'A5 - - - C6 - - -'], ['C', 'G5 - E5 - - - . .'], ['G', 'D5 - G5 - B5 - - -'], ['Am', 'A5 - - - E5 - - -'],
    ['F', 'F5 - A5 - C6 - - -'], ['C', 'E6 - D6 - C6 - - -'], ['G', 'B5 - - - G5 - D5 -'], ['Am', 'A5 - - - - - . .']]},
  sky: {bpm: 96, lead: ['flute', 'marimba'], acc: 'float', pad: 0.011, bass: 0.040, bars: [
    ['F', 'C5 - F5 - A5 - - -'], ['C', 'G5 - - - E5 - C5 -'], ['Dm', 'D5 - F5 - A5 - D6 -'], ['Bb', 'C6 - Bb5 - A5 - F5 -'],
    ['F', 'A5 - - - C6 - - -'], ['C', 'G5 - E5 - G5 - - -'], ['Bb C', 'F5 - G5 - A5 - G5 -'], ['F', 'F5 - - - . . . .'],
    ['Bb', 'D6 - - - Bb5 - F5 -'], ['F', 'A5 - - - C6 - A5 -'], ['Gm', 'G5 - Bb5 - D6 - - -'], ['C', 'C6 - - - G5 - - -'],
    ['Bb', 'F5 - Bb5 - D6 - F6 -'], ['F', 'E6 - C6 - A5 - - -'], ['Gm C', 'Bb5 - A5 - G5 - E5 -'], ['F', 'F5 - - - - - . .']]},
  snow: {bpm: 76, lead: ['bell', 'flute'], acc: 'snow', pad: 0.010, bass: 0.040, bars: [
    ['D', 'F#5 - A5 - D6 - A5 -'], ['Bm', 'B5 - - - F#5 - D5 -'], ['G', 'G5 - B5 - D6 - B5 -'], ['A', 'A5 - - - E5 - . .'],
    ['D', 'F#5 - A5 - D6 - E6 -'], ['Bm', 'D6 - B5 - F#5 - - -'], ['Em A', 'G5 - E5 - A5 - C#6 -'], ['D', 'D6 - - - . . . .'],
    ['G', 'B5 - - - D6 - B5 -'], ['D', 'A5 - F#5 - D5 - - -'], ['Em', 'E5 - G5 - B5 - G5 -'], ['A', 'A5 - - - C#6 - E6 -'],
    ['G', 'D6 - B5 - G5 - B5 -'], ['D', 'A5 - - - F#5 - - -'], ['Em A', 'G5 - B5 - A5 - E5 -'], ['D', 'D5 - - - . . . .']]},
};
// 同一组里的曲子轮流放（每首放两遍再换）
const GROUPS = {day: ['meadow', 'stroll'], snow: ['snow', 'stroll'], night: ['night'], sky: ['sky']};
for (const k in T) { const tr = T[k]; tr.id = k; tr.sd = 60 / tr.bpm / 2; tr.bars = tr.bars.map(([c, m]) => ({ch: c.split(' ').map(chordOf), mel: m.split(/\s+/)})); }

export const MUSIC_TRACKS = T;

export function createMusic(getCtx, VOL = 0.9) {
  let ctx = null, out = null, mix = null, noise = null;
  let on = false, grp = null, wantG = null, wantT = 0, cur = null, tg = null, step = 0, next = 0, idx = -1;
  const M = {notes: 0, get track() { return cur ? cur.id : null; }, get group() { return grp; }};

  function init(c) {
    ctx = c || getCtx(); if (!ctx) return false;
    out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    mix = ctx.createGain(); mix.connect(out);
    // 小小的混响，让声音柔和、有空间感
    const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const conv = ctx.createConvolver(); conv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.32;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    mix.connect(lp).connect(conv).connect(wet).connect(out);
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate); const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  }

  // ---------- 乐器 ----------
  const osc = (type, f, t, dest, stop) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); o.start(t); o.stop(stop); M.notes++; return o; };
  const gainEnv = (t, a, peak, d, dest) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(dest); return g; };
  const I = {
    marimba(m, t, dur, v) { const f = mtof(m); osc('sine', f, t, gainEnv(t, 0.004, v, 0.75, tg), t + 0.85); osc('sine', f * 4, t, gainEnv(t, 0.002, v * 0.22, 0.07, tg), t + 0.1); },
    bell(m, t, dur, v) { const f = mtof(m); osc('sine', f, t, gainEnv(t, 0.003, v, 1.6, tg), t + 1.7); osc('sine', f * 2, t, gainEnv(t, 0.002, v * 0.25, 0.45, tg), t + 0.5); osc('sine', f * 3, t, gainEnv(t, 0.002, v * 0.08, 0.2, tg), t + 0.25); },
    flute(m, t, dur, v) {
      const f = mtof(m), d = Math.max(0.2, dur), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, f * 3); lp.connect(g); g.connect(tg);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.06); g.gain.linearRampToValueAtTime(v * 0.72, t + 0.25); g.gain.setValueAtTime(v * 0.72, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.22);
      const o = osc('triangle', f, t, lp, t + d + 0.25);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.45); lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + d + 0.25);
    },
    pluck(m, t, dur, v) {
      const f = mtof(m), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
      lp.frequency.setValueAtTime(Math.min(7000, f * 8), t); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), t + 0.35);
      lp.connect(gainEnv(t, 0.003, v, 0.9, tg)); osc('sawtooth', f, t, lp, t + 1);
    },
    pad(ms, t, dur, v) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.3;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.7, dur * 0.4)); g.gain.setValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.9);
      lp.connect(g); g.connect(tg);
      for (const m of ms) for (const det of [-7, 7]) { const o = osc('triangle', mtof(m), t, lp, t + dur + 1); o.detune.value = det; }
    },
    bass(m, t, dur, v) { const f = mtof(m); const g = gainEnv(t, 0.015, v, dur + 0.25, tg); osc('sine', f, t, g, t + dur + 0.3); osc('triangle', f, t, gainEnv(t, 0.01, v * 0.25, 0.25, tg), t + 0.3); },
    tick(t, v) { const s = ctx.createBufferSource(); s.buffer = noise; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500; s.connect(hp).connect(gainEnv(t, 0.002, v, 0.05, tg)); s.start(t); s.stop(t + 0.08); M.notes++; },
  };

  // ---------- 一步（八分音符） ----------
  function playStep(tr, k, t) {
    const nb = tr.bars.length, pass = Math.floor(k / (8 * nb)), b = Math.floor(k / 8) % nb, s = k % 8, bar = tr.bars[b], sd = tr.sd;
    const half = bar.ch.length > 1, ci = half && s >= 4 ? 1 : 0, ch = bar.ch[ci], chordStart = s === 0 || (half && s === 4);
    const triad = (lo) => ch.tri.map(iv => { let m = lo + ((ch.pc + iv) % 12); if (m < lo) m += 12; return m; }).sort((a, c) => a - c);
    const root2 = 36 + ch.pc, hum = () => (Math.random() - 0.5) * 0.012;
    // 和弦铺底 + 低音
    if (chordStart) {
      const len = (half ? 4 : 8) * sd;
      I.pad(triad(53), t, len, tr.pad);
      if (tr.acc === 'lull') I.bass(root2 + 12, t, len * 0.9, tr.bass);
      else if (tr.acc === 'float' || tr.acc === 'snow') I.bass(root2 + (root2 < 41 ? 12 : 0), t, len * 0.5, tr.bass);
    }
    const lo3 = triad(60), arp = [lo3[0], lo3[1], lo3[2], lo3[0] + 12];
    if (tr.acc === 'bounce') {
      if (s === 0 || s === 4) I.bass(s === 0 || half ? root2 : root2 + 7, t, 2.5 * sd, tr.bass);
      if (s === 2 || s === 6) { for (const m of triad(62)) I.marimba(m, t + hum(), sd, 0.016); I.tick(t, 0.012); }
    } else if (tr.acc === 'walk') {
      if (s % 2 === 0) I.pluck([root2, root2 + 7, root2 + 12, root2 + 7][s / 2] + 12, t, sd * 1.5, tr.bass * 0.7);
      if (s === 3 || s === 7) triad(57).forEach((m, i) => I.pluck(m + 12, t + i * 0.014, sd, 0.012));
    } else if (tr.acc === 'lull') {
      I.bell(arp[[0, 2, 1, 2, 3, 2, 1, 2][s]], t + hum(), sd, 0.010);
    } else if (tr.acc === 'float') {
      I.marimba(arp[[0, 1, 2, 3, 2, 1, 2, 3][s]] + 12, t + hum(), sd, 0.013);
    } else if (tr.acc === 'snow') {
      if (s % 2 === 0) I.tick(t, s === 0 ? 0.010 : 0.006);
      if (s === 3 || s === 7) I.bell(arp[s === 3 ? 2 : 3] + 12, t, sd, 0.008);
    }
    // 主旋律：第二遍换一种乐器；每三遍有一遍前半段只放伴奏，听着不累
    const tok = bar.mel[s];
    if (tok && tok !== '-' && tok !== '.' && !(pass % 3 === 2 && b < nb / 2)) {
      let n = 1; while (s + n < 8 && bar.mel[s + n] === '-') n++;
      const inst = tr.lead[pass % 2], base = {marimba: 0.075, bell: 0.06, flute: 0.045, pluck: 0.05}[inst];
      I[inst](nn(tok), t + hum(), n * sd * 0.95, base * (0.88 + Math.random() * 0.24));
    }
  }

  function newGain(fadeIn) {
    const g = ctx.createGain(); g.connect(mix);
    const now = ctx.currentTime; g.gain.setValueAtTime(fadeIn ? 0.0001 : 1, now); if (fadeIn) g.gain.exponentialRampToValueAtTime(1, now + 2.5);
    return g;
  }
  function startGroup(g, fade) {
    if (tg) { const old = tg, now = ctx.currentTime; old.gain.cancelScheduledValues(now); old.gain.setValueAtTime(Math.max(0.0001, old.gain.value), now); old.gain.exponentialRampToValueAtTime(0.0001, now + 2.5); setTimeout(() => { try { old.disconnect(); } catch (e) {} }, 4500); }
    grp = g; idx = g === 'day' ? (idx + 1) % 2 : 0; // 白天两首轮流开头，其他从第一首开始
    cur = T[GROUPS[g][idx % GROUPS[g].length]]; tg = newGain(fade); step = 0; next = ctx.currentTime + 0.12;
  }
  // 往前排好 until 之前要放的音
  M.pump = until => {
    while (cur && next < until) {
      playStep(cur, step, next); step++; next += cur.sd;
      // 一首放完两遍，换同组的下一首（接着放，不淡出）
      if (step % (8 * cur.bars.length) === 0 && step >= 16 * cur.bars.length && GROUPS[grp].length > 1) {
        idx = (idx + 1) % GROUPS[grp].length; cur = T[GROUPS[grp][idx]]; step = 0;
      }
    }
  };
  // 每帧调用：want = 'day' | 'night' | 'sky' | 'snow'
  M.update = (dt, wantOn, want) => {
    if (!wantOn) { if (on && ctx) { const now = ctx.currentTime; out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.linearRampToValueAtTime(0, now + 0.6); } on = false; return; }
    if (!ctx && !init()) return;
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!on) { on = true; out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now); out.gain.linearRampToValueAtTime(VOL, now + 1.5); startGroup(want, false); }
    // 换场景：等 1.2 秒确认后再慢慢换曲子
    if (want !== grp) { if (want !== wantG) { wantG = want; wantT = 0; } if ((wantT += dt) > 1.2) startGroup(want, true); } else wantG = null;
    if (next < now - 0.2) next = now + 0.05; // 页面切到后台回来，跳过错过的
    M.pump(now + 0.4);
  };
  // 测试用：在离线 AudioContext 里预先排好一段
  M.offline = (c, g, secs, id) => { init(c); out.gain.value = VOL; grp = null; tg = null; idx = -1; startGroup(g, false); if (id) cur = T[id]; next = 0.05; M.pump(secs); };
  return M;
}
