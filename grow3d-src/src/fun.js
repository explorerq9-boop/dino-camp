// 更多玩法：④ 蹦蹦蘑菇（碰到就把你弹得高高的） ⑤ 星星小路，尽头有宝箱 ⑥ 和恐龙朋友赛跑
// 都不会输：赛跑输了可以马上再比一次；星星没捡全，宝箱也会打开
import * as THREE from 'three';
import {H, WATER_Y, biomeAt} from './world.js';
import {makeDino, locomote, bite, DINO, SPECIES, GOB} from './dinos.js';
import {DECOR, DECOR_KEYS} from './home.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const emojiTex = e => canvasTex(64, 64, x => { x.font = '50px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 32, 36); });

export function createFun(C) {
  // C: {scene, PL, G, SV, MOB, blocked, burstAt, floatText, tip, tone, sweep, gainXP, questEvent, addFood, save, superJump, canTip, bigMsg, chestFood, curId, ball, glowTex}
  const {scene, PL, G, SV, MOB} = C;
  const F = {};
  const landLen = () => G.fly ? (PL.saveLen || PL.len) : PL.len;
  const bodyY = () => H(PL.x, PL.z) + (PL.jy || 0) + PL.len * 0.35; // 恐龙身体中间的高度

  /* ---------- 4. 蹦蹦蘑菇 ---------- */
  const stemGeo = new THREE.CylinderGeometry(0.3, 0.42, 0.75, 14).translate(0, 0.375, 0);
  const capGeo = new THREE.SphereGeometry(1, 30, 14, 0, TAU, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.62, 0);
  const underGeo = new THREE.CircleGeometry(1, 30).rotateX(Math.PI / 2).translate(0, 0.62, 0);
  const spotGeo = new THREE.SphereGeometry(1, 10, 6).scale(1, 0.3, 1);
  const stemMat = new THREE.MeshStandardMaterial({color: '#f6ecd6', roughness: 0.8}), underMat = new THREE.MeshStandardMaterial({color: '#f1d9bd', roughness: 0.9});
  const spotMat = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.6});
  const CAPS = ['#ff4f5e', '#ff7eb6', '#4fa6ff', '#ffa53d', '#a879ff', '#3fcf8e'].map(c => new THREE.MeshStandardMaterial({color: c, roughness: 0.45, emissive: c, emissiveIntensity: 0.08}));
  const TOP = 1.17; // 蘑菇顶的高度（乘以大小）
  const MU = {list: [], cd: 6, chain: 0, last: null, same: 0};
  function makeMush(x, z, S) {
    const g = new THREE.Group(), mat = pick(CAPS), y = H(x, z);
    const st = new THREE.Mesh(stemGeo, stemMat), cap = new THREE.Mesh(capGeo, mat), un = new THREE.Mesh(underGeo, underMat);
    st.castShadow = cap.castShadow = true; g.add(st, cap, un);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 9; i++) { const th = i ? rnd(0.35, 1.15) : 0, ph = i * 2.4 + rnd(-0.3, 0.3), sx = Math.sin(th) * Math.cos(ph), sz = Math.sin(th) * Math.sin(ph), cy = Math.cos(th);
      const s = new THREE.Mesh(spotGeo, spotMat), r = i ? rnd(0.11, 0.19) : 0.2; s.position.set(sx * 1.005, 0.62 + 0.55 * cy * 1.01, sz * 1.005);
      s.quaternion.setFromUnitVectors(up, new THREE.Vector3(sx, cy / 0.3025, sz).normalize()); s.scale.setScalar(r); g.add(s); }
    g.position.set(x, y - 0.05, z); g.scale.setScalar(S); g.rotation.y = Math.random() * TAU; scene.add(g);
    const m = {g, x, z, y, S, mat, t: Math.random() * 6, hitT: -9, sq: 9};
    MU.list.push(m); return m;
  }
  function dropMush(m) { scene.remove(m.g); MU.list.splice(MU.list.indexOf(m), 1); }
  const mushOK = (x, z, S) => H(x, z) > 0.1 && biomeAt(x, z) !== 'river' && !C.blocked(x, z, S + 1.5) && !MU.list.some(o => Math.hypot(o.x - x, o.z - z) < o.S + S + 2);
  const mushS = () => Math.max(1.15, 0.85 + landLen() * 0.36);
  function spawnMush() {
    const S = mushS(), near = MU.list.length && Math.random() < 0.45 ? pick(MU.list) : null;
    for (let i = 0; i < 40; i++) {
      let x, z; if (near) { const a = Math.random() * TAU, d = near.S + S + rnd(2.5, 6); x = near.x + Math.sin(a) * d; z = near.z + Math.cos(a) * d; }
      else { const a = PL.dir + rnd(-1.4, 1.4), d = rnd(22, 60) + landLen() * 2; x = PL.x + Math.sin(a) * d; z = PL.z + Math.cos(a) * d; }
      if (mushOK(x, z, S)) return makeMush(x, z, S);
    }
    return null;
  }
  function boing(m, kind) {
    m.hitT = G.t; m.sq = 0;
    const len = PL.len, chain = MU.chain + 1; MU.chain = chain;
    MU.same = MU.last === m ? MU.same + 1 : 1; MU.last = m;
    const A = 3.6 + len * 0.55 + Math.min(2, chain - 1) * 0.35, T = 0.95 + Math.sqrt(A) * 0.24;
    // 从蘑菇顶上弹起来；在同一个蘑菇上连着蹦好几下，会被轻轻推到旁边
    PL.jy = Math.max(PL.jy || 0, m.y + m.S * TOP - H(PL.x, PL.z));
    C.superJump(A, T, kind === 'walk' ? 0.55 : 0.35, chain >= 2); // 连着蹦，会在空中翻个跟头
    if (MU.same >= 4) { const a = Math.atan2(PL.x - m.x, PL.z - m.z) || PL.dir; PL.pushX = Math.sin(a) * (4 + m.S * 2); PL.pushZ = Math.cos(a) * (4 + m.S * 2); MU.same = 0; }
    C.sweep(200 + Math.min(4, chain) * 40, 620 + Math.min(4, chain) * 90, 0.28, 0.05);
    C.burstAt(m.x, m.y + m.S * TOP, m.z, '#' + m.mat.color.getHexString(), 10, 0.9 + m.S * 0.2); C.burstAt(m.x, m.y + m.S * TOP, m.z, '#ffffff', 6, 0.8);
    if (chain >= 2) C.floatText(`🍄 蹦×${chain}`, PL.x, H(PL.x, PL.z) + PL.jy + len * 1.1, PL.z);
    SV.bounces = (SV.bounces || 0) + 1; C.questEvent('bounce');
    if (!SV.mushDone) { SV.mushDone = 1; C.tip('🍄 蹦蹦蘑菇把你弹得高高的！<br><span class="small">落到别的蘑菇上可以接着蹦。在高处能看得好远。</span>', 4500); }
  }
  function updMush(dt) {
    if ((MU.cd -= dt) < 0) { MU.cd = 2.5; if (MU.list.length < (MOB ? 3 : 4)) spawnMush(); }
    for (const m of [...MU.list]) {
      const d = Math.hypot(m.x - PL.x, m.z - PL.z);
      if (d > 140 && !(TR.mush === m)) { dropMush(m); continue; }
      m.t += dt; m.sq += dt;
      const k = m.sq < 1 ? Math.exp(-m.sq * 5) * Math.cos(m.sq * 24) : 0, sy = 1 - 0.32 * k + 0.015 * Math.sin(m.t * 2), sx = 1 + 0.16 * k;
      m.g.scale.set(m.S * sx, m.S * sy, m.S * sx);
      if (!SV.mushTip && d < 18 + PL.len * 2 && !G.fly && C.canTip()) { SV.mushTip = 1; C.tip('🍄 一个大蘑菇！跑过去碰碰它试试。', 4000); }
      if (G.fly || G.t - m.hitT < 0.3) continue;
      if (d > m.S * 1.02 + PL.len * 0.12) continue;
      const feet = H(PL.x, PL.z) + (PL.jy || 0) - m.y;
      if (feet > m.S * TOP + 0.35 || (PL.air && PL.jvy > 0)) continue; // 在蘑菇上面，或者还在往上飞
      boing(m, PL.air ? 'land' : 'walk');
    }
    if (!PL.air && G.t - (MU.last ? MU.last.hitT : -9) > 0.2) { MU.chain = 0; MU.same = 0; }
    // 大球碰到蘑菇也会被弹起来
    const b = C.ball && C.ball();
    if (b && b.on) for (const m of MU.list) { if (Math.hypot(b.x - m.x, b.z - m.z) > m.S + b.r * 0.6 || b.y - b.r > m.y + m.S * TOP || b.vy > 1 || G.t - (m.ballT || -9) < 0.5) continue;
      m.ballT = G.t; m.sq = 0; b.vy = 9 + m.S * 1.6; b.y = Math.max(b.y, m.y + m.S * TOP + b.r); const a = Math.atan2(b.x - m.x, b.z - m.z); b.vx += Math.sin(a) * 3; b.vz += Math.cos(a) * 3; C.sweep(260, 700, 0.25, 0.04); }
  }

  /* ---------- 5. 星星小路和宝箱 ---------- */
  const starGeo = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.45 : 1; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath();
    return new THREE.ExtrudeGeometry(s, {depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 2}).center(); })();
  const starMat = new THREE.MeshStandardMaterial({color: '#ffd84a', emissive: '#ffae00', emissiveIntensity: 0.55, metalness: 0.3, roughness: 0.35});
  const NOTES = [523, 587, 659, 784, 880, 1046, 1175, 1318, 1568, 1760, 2093, 2349, 2637];
  const TR = {stars: [], chest: null, mush: null, cd: 18, got: 0, n: 0, built: false};
  function clearTrail() { for (const s of TR.stars) scene.remove(s.m); TR.stars = []; if (TR.chest) { scene.remove(TR.chest.g); TR.chest.glow.material.dispose(); } TR.chest = null; TR.mush = null; TR.built = false; }
  // 宝箱：木头箱子 + 金边，盖子可以打开
  const woodMat = new THREE.MeshStandardMaterial({color: '#a3622b', roughness: 0.75}), lidMat = new THREE.MeshStandardMaterial({color: '#a3622b', roughness: 0.75, side: THREE.DoubleSide}), goldMat = new THREE.MeshStandardMaterial({color: '#ffcf3a', emissive: '#a86b00', emissiveIntensity: 0.25, metalness: 0.5, roughness: 0.35});
  const boxGeo = new THREE.BoxGeometry(1.3, 0.75, 0.85).translate(0, 0.375, 0), lidGeo = new THREE.CylinderGeometry(0.425, 0.425, 1.3, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.425);
  const bandGeo = new THREE.BoxGeometry(0.12, 0.78, 0.88).translate(0, 0.375, 0), lockGeo = new THREE.BoxGeometry(0.22, 0.26, 0.08);
  function makeChest(x, z, s) {
    const g = new THREE.Group(), y = H(x, z); g.position.set(x, Math.max(y, WATER_Y) - 0.03, z);
    const body = new THREE.Mesh(boxGeo, woodMat); body.castShadow = true; g.add(body);
    for (const bx of [-0.45, 0.45]) { const b = new THREE.Mesh(bandGeo, goldMat); b.position.x = bx; g.add(b); }
    const lid = new THREE.Group(); lid.position.set(0, 0.75, -0.425); const lm = new THREE.Mesh(lidGeo, lidMat); lm.castShadow = true; lid.add(lm);
    for (const bx of [-0.45, 0.45]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.425), goldMat); b.position.x = bx; lid.add(b); }
    g.add(lid); const lock = new THREE.Mesh(lockGeo, goldMat); lock.position.set(0, 0.68, 0.44); g.add(lock);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: C.glowTex, transparent: true, depthWrite: false, opacity: 0.8, color: '#ffe9a0'})); glow.scale.set(3.4, 3.4, 1); glow.position.y = 0.8; g.add(glow);
    g.scale.setScalar(s); scene.add(g);
    return {g, lid, glow, x, z, y: g.position.y, s, open: 0, t: 0};
  }
  function buildTrail() {
    clearTrail();
    const len = landLen(), step = 2.8 + len * 0.5, n = SV.simple ? 8 : 10, yb = len * 0.35 + 0.2, jA = Math.min(3.2, len * 0.3 + 0.5);
    let dir = PL.dir + rnd(-0.7, 0.7), x = PL.x + Math.sin(dir) * (12 + len * 1.5), z = PL.z + Math.cos(dir) * (12 + len * 1.5), turn = rnd(-0.12, 0.12);
    const pts = [];
    for (let i = 0; i < n + 1; i++) {
      let ok = false;
      for (let k = 0; k < 9 && !ok; k++) { const dd = dir + (k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.3 : 0), nx = i ? x + Math.sin(dd) * step : x, nz = i ? z + Math.cos(dd) * step : z;
        if (H(nx, nz) < -0.25 || C.blocked(nx, nz, 0.8 + len * 0.25)) continue; ok = true; x = nx; z = nz; dir = dd; }
      if (!ok) break; pts.push({x, z, dir});
      dir += turn; if (Math.random() < 0.3) turn = rnd(-0.16, 0.16);
    }
    if (pts.length < 6) return false;
    const chestP = pts.length > n ? pts.pop() : null, cnt = pts.length;
    // 中间一段：一座蘑菇 + 上面一串星星（要蹦上去拿），或者一个小拱（要跳起来拿）
    const i0 = 2 + Math.floor(Math.random() * Math.max(1, cnt - 5));
    let mush = null;
    if (Math.random() < 0.55) { const S = mushS(), p = pts[i0]; if (H(p.x, p.z) > 0.1 && !C.blocked(p.x, p.z, S + 0.5) && !MU.list.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.S + S + 1)) mush = makeMush(p.x, p.z, S); }
    const starS = 0.42 + len * 0.11;
    for (let i = 0; i < cnt; i++) {
      const p = pts[i], gy = H(p.x, p.z);
      if (mush && i === i0) { // 蘑菇上方竖着一串
        const A = 3.6 + len * 0.55, top = mush.S * TOP;
        for (const f of [0.35, 0.65, 0.92]) TR.stars.push({x: p.x, z: p.z, y: mush.y + top + len * 0.35 + A * f, tol: Math.max(1, mush.S * 0.9), up: true});
        continue; }
      const hop = !mush && i >= i0 && i < i0 + 3 ? [0.75, 1.0, 0.75][i - i0] : 0;
      TR.stars.push({x: p.x, z: p.z, y: gy + yb + jA * hop, tol: 1.0 + len * 0.35, up: hop > 0});
    }
    for (const s of TR.stars) { const m = new THREE.Mesh(starGeo, starMat); m.position.set(s.x, s.y, s.z); m.scale.setScalar(starS); m.castShadow = true; scene.add(m); s.m = m; s.ph = Math.random() * 6; s.done = 0; }
    const last = pts[cnt - 1], cp = chestP || {x: last.x + Math.sin(last.dir) * step, z: last.z + Math.cos(last.dir) * step};
    if (H(cp.x, cp.z) < -0.2 || C.blocked(cp.x, cp.z, 1 + len * 0.3)) { cp.x = last.x; cp.z = last.z; }
    TR.chest = makeChest(cp.x, cp.z, 0.75 + len * 0.22); TR.chest.g.rotation.y = Math.atan2(PL.x - cp.x, PL.z - cp.z);
    TR.mush = mush; TR.n = TR.stars.length; TR.got = 0; TR.built = true; TR.idle = 0;
    return true;
  }
  function getStar(s) {
    s.done = 1e-4; TR.got++;
    C.burstAt(s.x, s.y, s.z, '#ffe066', 10, 0.9); C.burstAt(s.x, s.y, s.z, '#ffffff', 4, 0.7);
    C.tone([NOTES[Math.min(NOTES.length - 1, TR.got - 1)]], 0.04);
    if (TR.got === TR.n) { C.floatText(`⭐ ${TR.got}/${TR.n} 全部！`, s.x, s.y + 1, s.z); C.tone([1046, 1318, 1568], 0.04, 0.07); }
    else if (TR.got % 3 === 0 || s.up) C.floatText(`⭐ ${TR.got}/${TR.n}`, s.x, s.y + 1, s.z);
    SV.stars = (SV.stars || 0) + 1; C.questEvent('star');
  }
  function openChest() {
    const c = TR.chest; c.open = 1e-4; SV.chests = (SV.chests || 0) + 1; C.save();
    const all = TR.got >= TR.n, half = TR.got * 2 >= TR.n, top = c.y + c.s * 1.2;
    C.burstAt(c.x, top, c.z, '#ffe066', 26, 1.5); C.burstAt(c.x, top, c.z, '#ffffff', 10, 1.2);
    C.tone([523, 659, 784, 1046, 1318], 0.05, 0.08);
    // 掉出来：金色食物；星星捡得多还有一件装饰品
    const nf = 1 + (half ? 1 : 0) + (all ? 1 : 0), face = Math.atan2(PL.x - c.x, PL.z - c.z);
    for (let k = 0; k < nf; k++) { const a = face + (k - (nf - 1) / 2) * 0.7, d = c.s * 1.3 + 0.8, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d;
      C.addFood(C.chestFood(), H(x, z) > -0.15 ? x : c.x, H(x, z) > -0.15 ? z : c.z, {fallFrom: top + 1.2, delay: 0.35 + k * 0.2, gold: true}); }
    let dk = null; if (half) { dk = pick(DECOR_KEYS); SV.bag = SV.bag || {}; SV.bag[dk] = (SV.bag[dk] || 0) + 1; }
    const xp = 2 + SV.stage * 2 + (all ? 3 : 0);
    C.floatText(`🎁 宝箱打开啦！+${xp}`, c.x, top + 1.4, c.z);
    C.tip(`🎁 宝箱打开啦！${all ? '星星一颗不落，' : ''}掉出来 ${nf} 个 ✨金色食物${dk ? `，还有一个${DECOR[dk].icon}${DECOR[dk].name}（带回 🏠 小窝摆）` : ''}！${half ? '' : '<br><span class="small">沿路多捡星星，宝箱里的东西会更多。</span>'}`, 4500);
    C.questEvent('chest'); setTimeout(() => C.gainXP(xp), 600); C.save();
  }
  function updTrail(dt) {
    if (!TR.built) { if (G.fly || (TR.cd -= dt) > 0) return; TR.cd = 4; if (buildTrail() && !SV.starTip) { SV.starTip = 1; C.tip('⭐ 一串星星！沿着星星走，尽头有一个宝箱 🎁<br><span class="small">高高的星星要跳起来拿，蘑菇上面的要蹦上去拿。</span>', 5500); } return; }
    const by = bodyY(), len = PL.len, pby = TR.pby ?? by, tv = 0.4 + len * 0.18, lo = Math.min(by, pby) - tv, hi = Math.max(by, pby) + tv; TR.pby = by;
    let near = 1e9;
    for (const s of TR.stars) {
      if (s.done) { s.done += dt; const k = Math.min(1, s.done / 0.35); s.m.scale.setScalar((0.42 + landLen() * 0.11) * (1 + k * 0.8)); s.m.position.y = s.y + k * 0.6; s.m.visible = k < 1; continue; }
      s.m.rotation.y += dt * 2.2; s.m.position.y = s.y + Math.sin(G.t * 2.4 + s.ph) * 0.12;
      const d = Math.hypot(s.x - PL.x, s.z - PL.z); near = Math.min(near, d);
      if (!G.fly && d < s.tol && s.y > lo && s.y < hi) getStar(s); // 跳得很快也不会漏掉
    }
    const c = TR.chest;
    if (c) { near = Math.min(near, Math.hypot(c.x - PL.x, c.z - PL.z)); c.t += dt;
      if (!c.open) { c.glow.material.opacity = 0.55 + 0.25 * Math.sin(c.t * 2.5); c.g.position.y = c.y + Math.abs(Math.sin(c.t * 1.6)) * 0.05 * c.s;
        if (!G.fly && Math.hypot(c.x - PL.x, c.z - PL.z) < c.s * 0.9 + len * 0.45 + 0.6) openChest(); }
      else { c.open += dt; c.lid.rotation.x = -Math.min(1, c.open / 0.45) * 1.9; c.glow.material.opacity = Math.max(0, 0.9 - c.open * 0.2);
        if (c.open > 7) { const k = Math.min(1, (c.open - 7) / 0.8); c.g.scale.setScalar(c.s * (1 - k)); if (k >= 1) { clearTrail(); TR.cd = rnd(20, 35); return; } } } }
    if (near > 110) { TR.idle += dt; if (TR.idle > 6) { clearTrail(); TR.cd = 12; } } else TR.idle = 0;
  }
  F.nextStar = () => { if (!TR.built || G.fly) return null; const s = TR.stars.find(s => !s.done); if (s) return {x: s.x, y: s.y - 0.5, z: s.z, icon: '⭐'}; const c = TR.chest; return c && !c.open ? {x: c.x, y: c.y, z: c.z, icon: '🎁'} : null; };

  /* ---------- 6. 和恐龙朋友赛跑 ---------- */
  const flagTex = emojiTex('🏁'), flagMat = new THREE.SpriteMaterial({map: flagTex, transparent: true, depthWrite: false});
  const checkTex = canvasTex(256, 64, (x, w, h) => { const q = 16; for (let i = 0; i < w / q; i++) for (let j = 0; j < h / q; j++) { x.fillStyle = (i + j) % 2 ? '#1d1d1d' : '#ffffff'; x.fillRect(i * q, j * q, q, q); }
    x.fillStyle = '#fff7e0'; x.fillRect(64, 8, 128, 48); x.fillStyle = '#e8432f'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('终 点', 128, 34); });
  const RACERS = ['raptor', 'ovi', 'pachy', 'para', 'tri', 'steg', 'anky', 'trex'];
  const nameOf = id => (SPECIES[id] || GOB[id] || {name: '恐龙'}).name;
  const R = {st: 'none', cd: 45, D: null, races: 0};
  function dropRacer() { if (R.D) scene.remove(R.D.holder); if (R.flag) scene.remove(R.flag); dropGate(); R.D = null; R.flag = null; R.st = 'none'; }
  function dropGate() { if (!R.gate) return; scene.remove(R.gate); R.gate.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); R.gate = null; }
  function spawnRacer() {
    const ids = RACERS.filter(id => DINO[id] && id !== C.curId()); if (!ids.length) return false;
    const id = pick(ids), len = Math.max(1, PL.len * rnd(0.9, 1.05));
    for (let i = 0; i < 40; i++) { const a = PL.dir + rnd(-0.9, 0.9), d = rnd(18, 30) + PL.len * 1.5, x = PL.x + Math.sin(a) * d, z = PL.z + Math.cos(a) * d;
      if (H(x, z) < 0.1 || C.blocked(x, z, len * 0.5 + 1)) continue;
      const D = makeDino(id, len, rnd(-1, 1)); scene.add(D.holder);
      const flag = new THREE.Sprite(flagMat); flag.scale.setScalar(1 + len * 0.25); scene.add(flag);
      Object.assign(R, {st: 'wait', D, id, len, x, z, dir: Math.atan2(PL.x - x, PL.z - z), v: 0, flag, ignore: 0, races: 0, name: nameOf(id), told: false});
      return true; }
    return false;
  }
  // 找一条直直的跑道：前面没有大石头、大树、深水
  function laneOK(x0, z0, ux, uz, px, pz, dist, offs, rr) {
    for (let t = 0; t <= dist + 6; t += 2.5) for (const o of offs) { const x = x0 + ux * t + px * o, z = z0 + uz * t + pz * o;
      if (H(x, z) < -0.25 || C.blocked(x, z, rr)) return false; }
    return true;
  }
  function setupRace() {
    const len = Math.max(PL.len, R.len), dist = 48 + PL.len * 4, gap = PL.len * 0.35 + R.len * 0.35 + 1.4;
    const tries = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, Math.PI];
    for (const da of tries) {
      const a = PL.dir + da, ux = Math.sin(a), uz = Math.cos(a), px = uz, pz = -ux;
      const side = ((R.x - PL.x) * px + (R.z - PL.z) * pz) >= 0 ? 1 : -1;
      if (!laneOK(PL.x, PL.z, ux, uz, px, pz, dist, [0, gap * side * 0.5, gap * side], 0.3 + len * 0.12)) continue;
      Object.assign(R, {x0: PL.x, z0: PL.z, ux, uz, px, pz, side, gap, dist, a, pO: 0, t: 0});
      buildGate();
      return true;
    }
    return false;
  }
  function buildGate() {
    dropGate();
    const len = Math.max(PL.len, R.len), w = R.gap + len * 1.3 + 4, hgt = len * 0.9 + 2.6, mid = R.gap * R.side * 0.5;
    const cx = R.x0 + R.ux * R.dist + R.px * mid, cz = R.z0 + R.uz * R.dist + R.pz * mid, g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = R.a;
    const pm = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.5}), pr = 0.12 + len * 0.02;
    let top = -1e9; const ends = [-1, 1].map(k => { const lx = k * w / 2, wx = cx + R.px * lx, wz = cz + R.pz * lx, gy = H(wx, wz); top = Math.max(top, gy + hgt); return {lx, gy}; });
    for (const e of ends) { const L = top - e.gy + 0.6; const p = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr * 1.2, L, 10), pm); p.position.set(e.lx, e.gy - 0.3 + L / 2, 0); p.castShadow = true; g.add(p); }
    const bh = 0.9 + len * 0.12, ban = new THREE.Mesh(new THREE.PlaneGeometry(w, bh), new THREE.MeshStandardMaterial({map: checkTex, side: THREE.DoubleSide, roughness: 0.8}));
    ban.position.set(0, top - bh * 0.5 + 0.2, 0); ban.rotation.y = Math.PI; ban.castShadow = true; g.add(ban); // 字朝着跑过来的方向
    scene.add(g); R.gate = g; R.gx = cx; R.gz = cz;
  }
  const progress = (x, z) => (x - R.x0) * R.ux + (z - R.z0) * R.uz;
  // 跑到终点就算赢：朋友一直陪在旁边跑，最后会落后你一点点（不会输，不着急）
  function endRace() {
    R.st = 'done'; R.t = 0; R.races++;
    const gy = H(R.gx, R.gz) + Math.max(PL.len, R.len) * 0.9 + 2;
    SV.raceWins = (SV.raceWins || 0) + 1; C.save();
    for (const c of ['#ff4d4d', '#ffd23f', '#3d8bff', '#4fc95a', '#ff8cf0', '#ffffff']) C.burstAt(R.gx, gy, R.gz, c, 7, 1.7);
    const xp = 5 + SV.stage * 3; C.bigMsg('🏆 你赢啦！', 2200); C.tone([523, 659, 784, 1046, 1318, 1568], 0.05, 0.09);
    C.tip(`🏆 你比小${R.name}先到终点！成长 +${xp}<br><span class="small">${R.races < 3 ? '它还想再跑一次，走到它旁边就开始。' : '它跑累了，要去休息啦。'}</span>`, 4500);
    C.questEvent('race'); setTimeout(() => C.gainXP(xp), 700);
    if (R.D) bite(R.D);
  }
  function updRace(dt) {
    if (R.st === 'none') { if (G.fly || (R.cd -= dt) > 0) return; R.cd = 8; spawnRacer(); return; }
    const D = R.D, dP = Math.hypot(R.x - PL.x, R.z - PL.z);
    let v = 0;
    if (R.st === 'wait') {
      // 站着等你，转过来看着你
      R.dir += Math.atan2(Math.sin(Math.atan2(PL.x - R.x, PL.z - R.z) - R.dir), Math.cos(Math.atan2(PL.x - R.x, PL.z - R.z) - R.dir)) * Math.min(1, dt * 2);
      if (!R.told && dP < 40 + PL.len * 2 && C.canTip()) { R.told = true; C.tip(`🏁 小${R.name}想和你赛跑！走到它旁边就开始。`, 4000); }
      R.ignore = dP > 90 ? R.ignore + dt : 0;
      if (R.ignore > 8 || R.races >= 3) { R.st = 'leave'; R.t = 0; }
      const near = dP < PL.len * 0.6 + R.len * 0.6 + 2.5; if (R.away && !near) R.away = false;
      if (R.ignore > 8 || R.races >= 3) {} else if (!G.fly && near && !R.away) {
        if ((R.tryT = (R.tryT || 0) - dt) > 0) {} else if ((R.tryT = 0.5) && setupRace()) { R.st = 'count'; R.t = 0; R.lastK = 0; C.bigMsg('3', 900); C.tone([440], 0.04); }
        else if (!R.noLane) { R.noLane = true; C.tip('这里石头和树太多，跑不开。往空地走走，再来找它比吧！', 3500); }
      } else R.noLane = false;
    } else if (R.st === 'count') {
      R.t += dt;
      // 没在动的话，慢慢转过去对着终点（不锁住操作）
      if (Math.abs(PL.spd) < 0.3 && PL.tx === null) PL.dir += Math.atan2(Math.sin(R.a - PL.dir), Math.cos(R.a - PL.dir)) * Math.min(1, dt * 2.5);
      // 走到自己的跑道起点
      const sx = R.x0 + R.px * R.gap * R.side, sz = R.z0 + R.pz * R.gap * R.side, dx = sx - R.x, dz = sz - R.z, l = Math.hypot(dx, dz);
      if (l > 0.3) { R.dir = Math.atan2(dx, dz); v = Math.min(l * 3, R.len * 2); R.x += dx / l * v * dt; R.z += dz / l * v * dt; } else { R.dir = R.a; R.x = sx; R.z = sz; }
      const k = Math.floor(R.t);
      if (k !== R.lastK) { R.lastK = k; if (k === 1) { C.bigMsg('2', 900); C.tone([440], 0.04); } else if (k === 2) { C.bigMsg('1', 900); C.tone([440], 0.04); } else if (k === 3) { C.bigMsg('跑！🏁', 1100); C.tone([660, 880], 0.045, 0.08); R.st = 'run'; R.t = 0; R.v = 0; R.lastPP = progress(PL.x, PL.z); R.pv = 0; R.x = sx; R.z = sz; R.dir = R.a; } }
    } else if (R.st === 'run') {
      R.t += dt;
      const pP = progress(PL.x, PL.z), run = PL.runSpd;
      R.pv += ((pP - R.lastPP) / Math.max(dt, 1e-3) - R.pv) * Math.min(1, dt * 4); R.lastPP = pP;
      // 朋友陪你跑：前半段和你并排、偶尔领先一点点，后面慢慢落到你身后；你停下来，它也停下来等你
      const f = R.pO / R.dist, lead = f < 0.6 ? (SV.simple ? 0 : 1.5 + PL.len * 0.3) * Math.min(1, R.t / 2) : -(1.2 + PL.len * 0.35);
      const want = R.t < 0.3 ? 0 : Math.max(0, Math.min(run * 1.25, Math.max(0, R.pv) + (pP + lead - R.pO) * 1.2));
      R.v += (want - R.v) * Math.min(1, dt * 3); v = R.v; R.pO = Math.min(R.pO + v * dt, R.dist - 0.5);
      R.x = R.x0 + R.ux * R.pO + R.px * R.gap * R.side; R.z = R.z0 + R.uz * R.pO + R.pz * R.gap * R.side; R.dir = R.a;
      const lat = Math.abs((PL.x - R.x0) * R.px + (PL.z - R.z0) * R.pz);
      if (pP >= R.dist) endRace();
      else if (G.fly || lat > 35 + PL.len * 2 || pP < -20 || R.t > 150) { R.st = 'wait'; R.away = true; dropGate(); C.tip(`🏁 小${R.name}在等你，想跑的时候再走到它旁边。`, 3000); }
    } else if (R.st === 'done') {
      R.t += dt; if (R.t > 4) { dropGate(); R.st = 'wait'; R.told = true; R.away = true; }
      v = Math.max(0, (R.v || 0) * (1 - R.t * 1.5)); R.x += Math.sin(R.dir) * v * dt; R.z += Math.cos(R.dir) * v * dt;
    } else if (R.st === 'leave') {
      R.t += dt; v = DINO[R.id].gait.Walk * R.len * 1.2; R.dir += Math.sin(R.t * 0.7) * dt * 0.3; R.x += Math.sin(R.dir) * v * dt; R.z += Math.cos(R.dir) * v * dt;
      if (R.t > 7 || dP > 120) { dropRacer(); R.cd = rnd(60, 90); return; }
    }
    D.holder.position.set(R.x, Math.max(H(R.x, R.z), WATER_Y - 0.1), R.z); D.holder.rotation.y = R.dir; locomote(D, v, dt); D.mixer.update(dt);
    R.flag.visible = R.st === 'wait'; R.flag.position.set(R.x, H(R.x, R.z) + R.len * 0.9 + 0.8 + Math.sin(G.t * 2.5) * 0.15, R.z);
  }
  F.racing = () => R.st === 'count' || R.st === 'run';
  F.raceTarget = () => R.st === 'run' ? {x: R.gx, y: H(R.gx, R.gz) + 1, z: R.gz, icon: '🏁'} : (R.st === 'wait' && !G.fly && Math.hypot(R.x - PL.x, R.z - PL.z) < 70 ? {x: R.x, y: H(R.x, R.z) + R.len * 0.6, z: R.z, icon: '🏁'} : null);
  F.raceReady = () => R.st === 'wait';

  F.update = dt => { updMush(dt); updTrail(dt); updRace(dt); };
  // 屏幕边的箭头：赛跑 > 星星 > 其他
  F.arrow = () => F.raceTarget() || F.nextStar();
  F.drawMap = (x, toX, toY, S) => {
    const put = (wx, wz, icon, size, clamp) => { let px = toX(wx), py = toY(wz); const dx = px - S / 2, dy = py - S / 2, m = Math.max(Math.abs(dx), Math.abs(dy)) / (S / 2 - 9);
      if (m > 1) { if (!clamp) return; px = S / 2 + dx / m; py = S / 2 + dy / m; } x.font = size + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon, px, py); };
    for (const m of MU.list) put(m.x, m.z, '🍄', 11, false);
    const s = TR.built && TR.stars.find(s => !s.done); if (s) put(s.x, s.z, '⭐', 12, true);
    if (TR.chest && !TR.chest.open) put(TR.chest.x, TR.chest.z, '🎁', 13, true);
    if (R.st === 'wait') put(R.x, R.z, '🏁', 13, true); if (R.st === 'run' || R.st === 'count') put(R.gx, R.gz, '🏁', 14, true);
  };
  F.MU = MU; F.TR = TR; F.R = R; F.buildTrail = buildTrail; F.spawnMush = spawnMush; F.spawnRacer = spawnRacer; F.makeMush = makeMush;
  return F;
}
