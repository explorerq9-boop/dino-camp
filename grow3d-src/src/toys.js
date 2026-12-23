// 一碰就有反应的小玩具，没有输赢，想玩多久玩多久：
// ⑦ 彩虹石头琴：踩上去，石头会亮、会唱 do re mi；八块都踩亮了，会出现一道彩虹
// ⑧ 泡泡泉：咕嘟咕嘟冒泡泡，走过去碰一碰，或者用手指点一点，泡泡就“啵”地破掉
// 小窝旁边固定有一套（孩子每次都知道去哪里找），走远了，路上也会遇到
import * as THREE from 'three';
import {H, biomeAt} from './world.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const RAIN = ['#ff5a5f', '#ff9a3c', '#ffd93b', '#6fd36a', '#38c7b4', '#4aa8ff', '#8a7bff', '#ff7ac0'];
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12].map(s => 261.6 * Math.pow(2, s / 12));
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function createToys(C) {
  // C: {scene, PL, G, SV, MOB, blocked, burstAt, floatText, tip, tone, sweep, gainXP, questEvent, addFood, save, chestFood, canTip, followers(), glowTex, onGround()}
  const {scene, PL, G, SV, MOB} = C;
  const T = {}, landLen = () => G.fly ? (PL.saveLen || PL.len) : PL.len, sizeNow = () => Math.max(1, Math.min(3, 0.62 + landLen() * 0.2));

  /* ---------- 7. 彩虹石头琴 ---------- */
  const stoneGeo = new THREE.LatheGeometry([[0, 0.3], [0.62, 0.3], [0.82, 0.27], [0.94, 0.18], [1, 0.05], [1, -0.35]].map(p => new THREE.Vector2(p[0], p[1])).reverse(), 28);
  const ringGeo = new THREE.RingGeometry(0.5, 0.62, 30).rotateX(-Math.PI / 2).translate(0, 0.305, 0);
  const ringMat = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false});
  function makeStones(cx, cz, ang, home) { // 沿着一条浅浅的弧线摆八块
    const S = sizeNow(), step = S * 2.35, R = home ? home.R : 26, p = [];
    for (let i = 0; i < 8; i++) { const a = home ? ang + (i - 3.5) * step / R : (i - 3.5) * step / R; p.push(home ? [cx + Math.sin(a) * R, cz + Math.cos(a) * R] : [cx + Math.sin(ang) * Math.sin(a) * R + Math.cos(ang) * (1 - Math.cos(a)) * R, cz + Math.cos(ang) * Math.sin(a) * R - Math.sin(ang) * (1 - Math.cos(a)) * R]); }
    if (p.some(([x, z]) => H(x, z) < 0.02 || biomeAt(x, z) === 'river' || C.blocked(x, z, S * 0.9))) return null;
    const grp = new THREE.Group(), st = p.map(([x, z], i) => { const m = new THREE.Mesh(stoneGeo, new THREE.MeshStandardMaterial({color: RAIN[i], roughness: 0.42, emissive: RAIN[i], emissiveIntensity: 0.05}));
      const y = H(x, z); m.position.set(x, y, z); m.scale.setScalar(S); m.receiveShadow = true; m.add(new THREE.Mesh(ringGeo, ringMat)); grp.add(m); return {m, x, z, y, i, glow: 0, dn: 0, lit: false, on: false}; });
    const spots = p.map(([x, z]) => ({x, z, r: S * 1.7})); C.world().addSpots(spots);
    scene.add(grp); return {spots, grp, st, S, x: (p[3][0] + p[4][0]) / 2, z: (p[3][1] + p[4][1]) / 2, party: 0, home: !!home, bow: null, last: -1, len: landLen()};
  }
  function ring(P, s, by) { // 踩到第 s 块
    s.glow = 1; const f = SCALE[s.i]; C.tone([f], by ? 0.028 : 0.07); if (!by) C.tone([f * 4], 0.012);
    C.floatText('♪', s.x + rnd(-0.3, 0.3), s.y + 0.6 + P.S, s.z); C.burstAt(s.x, s.y + 0.4 * P.S, s.z, RAIN[s.i], by ? 3 : 7, 0.7 + P.S * 0.15);
    if (by || P.party > 0) return;
    P.last = s.i; if (!s.lit) { s.lit = true; if (P.st.every(q => q.lit)) party(P); }
    if (!SV.stoneTip) { SV.stoneTip = 1; C.tip('🌈 会唱歌的石头！<br><span class="small">一块一块踩过去，八块都踩亮，会有惊喜。</span>', 4000); }
  }
  // 彩虹：离镜头太近的地方会淡掉，不会糊住整个屏幕
  const bowMat = c => { const m = new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false});
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vD;').replace('#include <project_vertex>', '#include <project_vertex>\nvD = length(mvPosition.xyz);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= smoothstep(3.5, 11.0, vD);'); };
    m.customProgramCacheKey = () => 'bow'; return m; };
  const bowGeo = RAIN.slice(0, 7).map((c, i) => new THREE.TorusGeometry(1 - i * 0.045, 0.024, 6, 40, Math.PI));
  function party(P) {
    P.party = 9; P.pi = 0; P.pt = 0.5; SV.stones = (SV.stones || 0) + 1;
    C.tip('🌈 彩虹出来啦！', 3000); C.questEvent('piano'); if (!(G.t - (T.pxp ?? -99) < 45)) { T.pxp = G.t; C.gainXP(3 + SV.stage * 2); }
    const a = P.st[0], b = P.st[7], w = Math.hypot(a.x - b.x, a.z - b.z) / 2 * 1.02, g = new THREE.Group();
    P.bowM = bowGeo.map((geo, i) => { const m = new THREE.Mesh(geo, bowMat(RAIN[i])); g.add(m); return m; });
    g.position.set((a.x + b.x) / 2, Math.min(a.y, b.y) - 0.2, (a.z + b.z) / 2); g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); g.scale.set(w, w * 0.72, w); scene.add(g); P.bow = g;
  }
  function endParty(P) { P.party = 0; if (P.bow) { scene.remove(P.bow); for (const m of P.bowM) m.material.dispose(); P.bow = null; } for (const s of P.st) s.lit = false; }
  function dropStones(P) { endParty(P); C.world().dropSpots(P.spots); scene.remove(P.grp); for (const s of P.st) s.m.material.dispose(); }
  function updStones(P, dt) {
    const d = Math.hypot(P.x - PL.x, P.z - PL.z); P.grp.visible = d < 120; if (!P.grp.visible) return;
    const R = P.S * 1.02 + landLen() * 0.06, feet = C.onGround();
    let near = null, nd = 1e9; if (feet && d < 40) for (const s of P.st) { const q = Math.hypot(s.x - PL.x, s.z - PL.z); if (q < R && q < nd) { nd = q; near = s; } }
    const kids = d < 40 ? C.followers() : [];
    // 下一块该踩谁：旁边那块还没亮的，会轻轻一闪一闪
    let hint = null; if (P.party <= 0 && d < 30) { if (P.last >= 0) hint = P.st[P.last + 1] && !P.st[P.last + 1].lit ? P.st[P.last + 1] : P.st[P.last - 1] && !P.st[P.last - 1].lit ? P.st[P.last - 1] : null; hint = hint || P.st.find(s => !s.lit); }
    for (const s of P.st) {
      const me = s === near, kid = kids.some(k => Math.hypot(k.x - s.x, k.z - s.z) < P.S * 0.8);
      if (me && !s.on) ring(P, s, false); else if (kid && !s.kid && !me) ring(P, s, true); s.on = me; s.kid = kid;
      s.glow = Math.max(0, s.glow - dt * 0.9); s.dn += ((me || kid ? 1 : 0) - s.dn) * Math.min(1, dt * 12);
      s.m.position.y = s.y - s.dn * 0.13 * P.S + (s.hop > 0 ? Math.sin(s.hop * Math.PI) * 0.5 * P.S : 0); if (s.hop > 0) s.hop = Math.max(0, s.hop - dt * 2.2);
      s.m.material.emissiveIntensity = 0.05 + (s.lit ? 0.2 : 0) + s.glow * 0.55 + (s === hint ? 0.16 + 0.16 * Math.sin(G.t * 3) : 0);
    }
    if (P.party > 0) { P.party -= dt;
      if ((P.pt -= dt) < 0 && P.pi < 16) { P.pt = 0.2; const s = P.st[P.pi < 8 ? P.pi : 15 - P.pi]; s.hop = 1; s.glow = 1; C.tone([SCALE[s.i]], 0.045); C.burstAt(s.x, s.y + 0.8, s.z, RAIN[s.i], 4, 0.9); P.pi++; }
      const o = Math.min(1, (9 - P.party) / 1.2, P.party / 1.5) * 0.8; if (P.bow) for (const m of P.bowM) m.material.opacity = Math.max(0, o); if (P.party <= 0) endParty(P); }
  }

  /* ---------- 8. 泡泡泉 ---------- */
  const bubTex = canvasTex(128, 128, x => { let g = x.createRadialGradient(64, 64, 30, 64, 64, 62); g.addColorStop(0, 'rgba(235,250,255,.16)'); g.addColorStop(0.66, 'rgba(150,215,255,.34)'); g.addColorStop(0.8, 'rgba(255,150,225,.7)'); g.addColorStop(0.9, 'rgba(120,205,255,.95)'); g.addColorStop(0.96, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 63, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(42, 40, 13, 8, -0.7, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(86, 90, 5, 0, TAU); x.fill(); });
  const pebG = new THREE.DodecahedronGeometry(0.36), pebM = new THREE.MeshStandardMaterial({color: '#cfd6e6', roughness: 0.8, flatShading: true});
  const poolM = new THREE.MeshStandardMaterial({color: '#8fe3f5', roughness: 0.2, emissive: '#5fd0ee', emissiveIntensity: 0.25}), foamM = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.35, emissive: '#bfeaff', emissiveIntensity: 0.25});
  const poolG = new THREE.CircleGeometry(1.15, 28).rotateX(-Math.PI / 2), foamG = new THREE.SphereGeometry(1, 12, 8);
  const BUB = []; let popN = 0;
  function makeSpring(x, z, home) {
    if (H(x, z) < 0.05 || biomeAt(x, z) === 'river' || C.blocked(x, z, 2.4)) return null;
    const S = sizeNow(), g = new THREE.Group(), y = H(x, z); g.position.set(x, y, z); g.scale.setScalar(S);
    const pool = new THREE.Mesh(poolG, poolM); pool.position.y = 0.16; g.add(pool);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, m = new THREE.Mesh(pebG, pebM); m.position.set(Math.cos(a) * 1.3, 0.1, Math.sin(a) * 1.3); m.rotation.set(i, i * 2, i * 3); m.scale.set(1, 0.8 + (i % 3) * 0.15, 1); m.castShadow = true; g.add(m); }
    const foam = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.2 + (i % 4) * 0.2, m = new THREE.Mesh(foamG, foamM); m.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r); g.add(m); foam.push(m); }
    const spots = [{x, z, r: S * 2.2}]; C.world().addSpots(spots);
    scene.add(g); return {spots, g, foam, x, z, y, S, cd: 0, home: !!home, len: landLen()};
  }
  function dropSpring(P) { scene.remove(P.g); C.world().dropSpots(P.spots); }
  function emit(P) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: bubTex, transparent: true, depthWrite: false, toneMapped: false, rotation: rnd(-0.4, 0.4)})), big = Math.random() < 0.18, r = P.S * (big ? 0.62 : rnd(0.28, 0.46));
    const a = Math.random() * TAU, reach = rnd(2.5, 7) * P.S; s.position.set(P.x, P.y + 0.3, P.z); scene.add(s);
    BUB.push({s, r, x: P.x, z: P.z, y: P.y + 0.3 * P.S, gx: P.x + Math.sin(a) * reach, gz: P.z + Math.cos(a) * reach, top: landLen() * rnd(0.25, 0.6) + r, t: 0, life: rnd(14, 22), ph: Math.random() * 6, src: P});
  }
  function pop(b, touch) {
    const i = BUB.indexOf(b); if (i < 0) return; BUB.splice(i, 1); scene.remove(b.s); b.s.material.dispose();
    C.burstAt(b.x, b.y, b.z, '#ffffff', touch ? 9 : 4, 0.5 + b.r); C.burstAt(b.x, b.y, b.z, RAIN[Math.floor(Math.random() * 8)], touch ? 6 : 2, 0.5 + b.r);
    if (!touch) return;
    const f = SCALE[[0, 1, 2, 4, 5, 7][popN % 6]] * 2; C.sweep(f, f * 1.7, 0.07, 0.05); C.floatText('啵！', b.x, b.y + b.r, b.z); popN++; SV.bubbles = (SV.bubbles || 0) + 1; C.questEvent('bubble');
    if (popN % 10 === 0) { C.addFood(C.chestFood(), b.x, b.z, {gold: true, fallFrom: Math.max(b.y, H(b.x, b.z) + 1.2)}); C.tip('✨ 泡泡里掉出好吃的！', 2600); }
  }
  function updBubbles(dt, springs) {
    for (const P of springs) { const d = Math.hypot(P.x - PL.x, P.z - PL.z); P.g.visible = d < 130; if (!P.g.visible) continue;
      P.foam.forEach((m, i) => { const k = 0.5 + 0.5 * Math.sin(G.t * (2 + i * 0.35) + i * 1.7); m.scale.setScalar(0.12 + 0.17 * k); });
      if (d < 45 && (P.cd -= dt) < 0) { P.cd = rnd(0.45, 0.9); if (BUB.filter(b => b.src === P).length < (MOB ? 9 : 13)) { emit(P); if (d < 14) C.tone([rnd(300, 420)], 0.01); } }
      if (d < 9 + PL.len && !SV.bubTip && C.canTip()) { SV.bubTip = 1; C.tip('🫧 泡泡泉！碰一碰泡泡。<br><span class="small">走过去碰，或者直接用手指点，泡泡就会“啵”地破掉。</span>', 4000); } }
    const by = (G.fly ? PL.fy : H(PL.x, PL.z) + (PL.jy || 0)) + PL.len * 0.32;
    for (const b of [...BUB]) { b.t += dt; const k = Math.min(1, b.t / 5), e = 1 - (1 - k) * (1 - k);
      b.x = b.src.x + (b.gx - b.src.x) * e + Math.sin(b.t * 0.9 + b.ph) * 0.35; b.z = b.src.z + (b.gz - b.src.z) * e + Math.cos(b.t * 0.7 + b.ph) * 0.35;
      const gy = Math.max(H(b.x, b.z), -0.3); b.y += (gy + b.top + Math.sin(b.t * 1.4 + b.ph) * 0.18 - b.y) * Math.min(1, dt * 0.8);
      { const dx = PL.x - b.x, dz = PL.z - b.z, d = Math.hypot(dx, dz), near = 3 + PL.len * 1.6; if (d < near && b.t > 2) { const k = dt * 0.9 * (1 - d / near); b.gx += dx * k; b.gz += dz * k; b.top += (PL.len * 0.34 - b.top) * k; } } // 恐龙走近了，泡泡会慢慢飘过来
      const gr = Math.min(1, b.t * 1.6), sq = 1 + Math.sin(b.t * 5 + b.ph) * 0.04; b.s.position.set(b.x, b.y, b.z); b.s.scale.set(b.r * 2 * gr * sq, b.r * 2 * gr / sq, 1);
      if (Math.hypot(b.x - PL.x, (b.y - by) * 0.8, b.z - PL.z) < b.r + PL.len * 0.42 && b.t > 0.5) pop(b, true);
      else if (b.t > b.life || Math.hypot(b.x - PL.x, b.z - PL.z) > 70) pop(b, false); }
  }
  // 手指点泡泡
  T.tap = ray => { let best = null, bd = 1e9; const v = new THREE.Vector3();
    for (const b of BUB) { v.copy(b.s.position); const al = v.clone().sub(ray.origin).dot(ray.direction); if (al < 0 || al > 60) continue; if (ray.distanceToPoint(v) < b.r * 1.15 + al * 0.018 && al < bd) { bd = al; best = b; } }
    if (best) pop(best, true); return !!best; };

  /* ---------- 摆在哪里 ---------- */
  let hS = null, hB = null, wS = null, wB = null, key = '', cd = 2, wcd = 12;
  function buildHome() { // 小窝旁边固定的一套
    if (hS) dropStones(hS); if (hB) dropSpring(hB); hS = hB = null; const x = SV.home.x, z = SV.home.z;
    for (const R of [12.5, 15, 18, 22]) { for (let i = 0; i < 24 && !hS; i++) hS = makeStones(x, z, Math.PI * (i % 2 ? -1 : 1) * Math.ceil(i / 2) / 12 + 2.4, {R}); if (hS) break; }
    for (const R of [11.5, 14, 17, 21]) { for (let i = 0; i < 24 && !hB; i++) { const a = -0.7 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.26, bx = x + Math.sin(a) * R, bz = z + Math.cos(a) * R; if (hS && hS.st.some(s => Math.hypot(s.x - bx, s.z - bz) < hS.S * 2 + 3)) continue; hB = makeSpring(bx, bz, true); } if (hB) break; }
    if (T.onPlace) T.onPlace();
  }
  const far = (P, m) => !P || Math.hypot(P.x - PL.x, P.z - PL.z) > m;
  function place() {
    const k = SV.home ? `${SV.home.x.toFixed(1)},${SV.home.z.toFixed(1)}` : ''; const dh = Math.hypot(SV.home.x - PL.x, SV.home.z - PL.z);
    // 恐龙长大了，玩具也跟着变大（不在旁边的时候才换）
    const grown = P => P && Math.abs(landLen() - P.len) > 0.35 * P.len && far(P, 45);
    if (dh < 150 && (k !== key || grown(hS) || grown(hB))) { key = k; buildHome(); }
    if (wS && (far(wS, 150) || grown(wS))) { dropStones(wS); wS = null; } if (wB && (far(wB, 150) || grown(wB))) { dropSpring(wB); wB = null; }
    if ((wcd -= 1) < 0 && !G.fly && dh > 110) { wcd = 6; const a = PL.dir + rnd(-1, 1), d = rnd(32, 60), x = PL.x + Math.sin(a) * d, z = PL.z + Math.cos(a) * d;
      if (!wS && far(wB, 25)) { wS = makeStones(x, z, Math.random() * TAU, null); if (wS && T.onPlace) T.onPlace(); } else if (!wB && !(wS && Math.hypot(wS.x - x, wS.z - z) < 25)) { wB = makeSpring(x, z, false); if (wB && T.onPlace) T.onPlace(); } }
  }
  const stones = () => [hS, wS].filter(Boolean), springs = () => [hB, wB].filter(Boolean);
  if (C.onPlace) T.onPlace = C.onPlace;
  place();
  T.update = dt => { if ((cd -= dt) < 0) { cd = 1; place(); } for (const P of stones()) updStones(P, dt); updBubbles(dt, springs()); };
  T.ready = kind => (kind === 'piano' ? stones() : springs()).some(P => !far(P, 170));
  T.target = kind => { let b = null, bd = 1e9;
    if (kind === 'piano') for (const P of stones()) { const s = P.st.find(q => !q.lit) || P.st[0], d = Math.hypot(P.x - PL.x, P.z - PL.z); if (d < bd) { bd = d; b = {x: s.x, y: s.y + 0.3, z: s.z}; } }
    if (kind === 'bubble') { for (const q of BUB) { const d = Math.hypot(q.x - PL.x, q.z - PL.z); if (d < bd && d < 25) { bd = d; b = {x: q.x, y: q.y, z: q.z}; } } if (!b) for (const P of springs()) { const d = Math.hypot(P.x - PL.x, P.z - PL.z); if (d < bd) { bd = d; b = {x: P.x, y: P.y + 0.5, z: P.z}; } } }
    return b; };
  T.skip = (x, z) => stones().some(P => P.st.some(s => Math.abs(s.x - x) < P.S * 1.1 && Math.abs(s.z - z) < P.S * 1.1)) || springs().some(P => Math.hypot(P.x - x, P.z - z) < P.S * 1.7);
  T.drawMap = put => { for (const P of stones()) put(P.x, P.z, '🌈', 13); for (const P of springs()) put(P.x, P.z, C.bubIcon || '🫧', 12); };
  T.BUB = BUB; T.pop = pop; T.stones = stones; T.springs = springs;
  return T;
}
