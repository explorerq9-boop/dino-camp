// 新玩法：① 变成翼龙穿过天上的金色光环 ② 推着大球把它顶进球门 ③ 撞一撞大树，果子掉下来
// 都不会输：错过的光环会淡掉、直接下一个；球滚进深水会慢慢漂回岸边
import * as THREE from 'three';
import {H, WATER_Y} from './world.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const wrapA = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _Q2 = new THREE.Quaternion(), _E = new THREE.Euler(), _V = new THREE.Vector3(), _S = new THREE.Vector3(), _ax = new THREE.Vector3();

export function createPlay(C) {
  // C: {scene, PL, G, SV, world(), blocked, burstAt, floatText, tip, tone, gainXP, questEvent, addFood, ripple, save, npcLen}
  const {scene, PL, G, SV} = C;
  const P = {solids: []};
  const W = () => C.world();
  // 翼龙飞行的“地面”：飞过红岩台地会自己抬高（和 main.js 里的飞行一致）
  const flyFloor = (x, z) => { let f = Math.max(H(x, z), WATER_Y); for (const s of W().solidsNear(x, z)) if (s.big && Math.hypot(s.x - x, s.z - z) < s.r + 3) f = Math.max(f, H(s.x, s.z) + 14); return f; };
  P.flyFloor = flyFloor;

  /* ---------- 1. 天上的金色光环（变成翼龙时出现） ---------- */
  const RN = 8;
  const ringGeo = new THREE.TorusGeometry(1, 0.13, 10, 44);
  const RG = {rings: [], next: 0, built: false, cd: 1.2, hit: 0, endT: 0};
  function clearRings() { for (const r of RG.rings) { scene.remove(r.m); r.m.material.dispose(); } RG.rings = []; RG.next = 0; RG.built = false; RG.endT = 0; }
  function buildRings() {
    clearRings();
    let x = PL.x, z = PL.z, dir = PL.dir, alt = SV.simple ? 16 : Math.max(8, Math.min(24, PL.alt || 17));
    const rr = 3.4 + SV.stage * 0.5;
    for (let i = 0; i < RN; i++) {
      if (i) dir += rnd(-0.5, 0.5);
      const step = i ? 24 : 32; x += Math.sin(dir) * step; z += Math.cos(dir) * step;
      if (i && !SV.simple) alt = Math.max(7, Math.min(26, alt + rnd(-6, 6)));
      const y = flyFloor(x, z) + alt;
      const m = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({color: '#ffd23f', emissive: '#ffa600', emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.15, transparent: true, opacity: 0.5}));
      m.position.set(x, y, z); m.rotation.y = dir; m.scale.setScalar(rr); scene.add(m);
      RG.rings.push({m, x, y, z, r: rr, dir, done: 0, miss: false});
    }
    RG.next = 0; RG.hit = 0; RG.built = true;
  }
  function passRing(r) {
    r.done = 1e-4; RG.next++; RG.hit++;
    C.burstAt(r.x, r.y, r.z, '#ffe066', 18, 1.4); C.burstAt(r.x, r.y, r.z, '#ffffff', 8, 1.1);
    C.floatText(`⭕ ${RG.hit}`, r.x, r.y + 1.5, r.z);
    C.tone([587 + RG.hit * 70, 784 + RG.hit * 70], 0.04, 0.06);
    C.questEvent('rings'); C.gainXP(1);
    if (RG.next >= RG.rings.length) finishCourse();
  }
  function finishCourse() {
    const all = RG.hit >= RN, xp = all ? 6 + SV.stage * 3 : 2 + SV.stage;
    SV.ringsDone = (SV.ringsDone || 0) + 1; if (all) SV.ringsAll = (SV.ringsAll || 0) + 1; C.save();
    C.tip(all ? `🎉 ${RN} 个光环全部穿过！成长 +${xp}<br><span class="small">真正的翼龙也很会滑翔，翅膀张开就能在天上飞很久。</span>` : `⭕ 穿过了 ${RG.hit}/${RN} 个光环！成长 +${xp}<br><span class="small">下一串马上就来，试试全部穿过！</span>`, 4000);
    C.burstAt(PL.x, PL.fy + 1, PL.z, '#ffe27a', 26, 1.6); C.tone([523, 659, 784, 1046], 0.05, 0.1);
    RG.endT = 1e-4; setTimeout(() => C.gainXP(xp), 400);
  }
  function updRings(dt) {
    if (!G.fly) { if (RG.rings.length) clearRings(); RG.cd = 1.2; return; }
    if (RG.endT) { RG.endT += dt; if (RG.endT > 1) { clearRings(); RG.cd = 2.5; } }
    if (!RG.built) { if ((RG.cd -= dt) > 0) return; buildRings();
      if (!SV.ringTip) { SV.ringTip = 1; C.tip('⭕ 天上出现了金色光环！飞过去，从圈里穿过。<br><span class="small">只要对准方向，靠近光环时会自己调好高度。</span>', 5500); } }
    for (let i = 0; i < RG.rings.length; i++) { const r = RG.rings[i], m = r.m;
      if (r.done) { r.done += dt; const k = Math.min(1, r.done / 0.7); m.scale.setScalar(r.r * (r.miss ? 1 - k * 0.5 : 1 + k * 0.7)); m.material.opacity = (r.miss ? 0.35 : 0.95) * (1 - k); m.visible = k < 1; continue; }
      const nx = i === RG.next, n2 = i === RG.next + 1;
      m.material.opacity = nx ? 0.95 : n2 ? 0.6 : 0.32; m.material.emissiveIntensity = nx ? 0.75 + 0.2 * Math.sin(G.t * 3) : 0.3;
      m.scale.setScalar(r.r * (nx ? 1 + 0.05 * Math.sin(G.t * 3) : 0.92)); }
    const r = RG.rings[RG.next]; if (!r || RG.endT) return;
    const py = PL.fy + PL.len * 0.15, dx = r.x - PL.x, dz = r.z - PL.z, d = Math.hypot(dx, r.y - py, dz);
    if (d < r.r * 1.2) { passRing(r); return; }
    // 飞过头了（错过了）：这个光环淡掉，接着找下一个，不用掉头
    const ahead = -(dx * Math.sin(r.dir) + dz * Math.cos(r.dir));
    if (ahead > r.r * 1.5 && Math.hypot(dx, dz) < 40) { r.done = 1e-4; r.miss = true; RG.next++; if (RG.next >= RG.rings.length) finishCourse(); return; }
    if (Math.hypot(dx, dz) > 150) buildRings(); // 飞得太远了：在前面重新摆一串
  }
  // 给飞行的“帮手”：下一个光环在哪、要飞多高
  P.nextRing = () => { const r = G.fly && RG.built && !RG.endT && RG.rings[RG.next]; return r && !r.done ? r : null; };
  P.ringAlt = () => { const r = P.nextRing(); if (!r || Math.hypot(r.x - PL.x, r.z - PL.z) > 80) return null; return Math.max(1.2, Math.min(45, r.y - flyFloor(PL.x, PL.z) - PL.len * 0.15)); };

  /* ---------- 2. 大球和球门 ---------- */
  const ballGeo = (() => { const g = new THREE.SphereGeometry(1, 36, 18).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3);
    const cols = ['#ff4d4d', '#ffd23f', '#3d8bff', '#4fc95a', '#ff8c2a', '#b46cff'].map(c => new THREE.Color(c)), white = new THREE.Color('#ffffff');
    for (let i = 0; i < p.count; i += 3) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += p.getX(i + k); cy += p.getY(i + k); cz += p.getZ(i + k); }
      const c = Math.abs(cy / 3) > 0.88 ? white : cols[Math.floor((Math.atan2(cz, cx) + Math.PI) / TAU * 6) % 6];
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; })();
  const ball = {m: new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.38})), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, on: false, far: 0, wet: false, kickT: 0, ripT: 0};
  ball.m.castShadow = true; ball.m.visible = false; scene.add(ball.m);
  const landLen = () => G.fly ? (PL.saveLen || PL.len) : PL.len;
  const ballR = () => Math.max(0.8, Math.min(2.6, 0.5 + landLen() * 0.17));
  function placeBall() {
    for (let i = 0; i < 80; i++) { const a = PL.dir + rnd(-0.9, 0.9), d = rnd(10, 18) + landLen() * 0.8, x = PL.x + Math.sin(a) * d, z = PL.z + Math.cos(a) * d;
      if (H(x, z) < 0.05 || C.blocked(x, z, 3)) continue;
      ball.r = ballR(); ball.x = x; ball.z = z; ball.y = H(x, z) + ball.r; ball.vx = ball.vz = ball.vy = 0; ball.on = true; ball.far = 0; ball.m.visible = true; ball.m.scale.setScalar(ball.r); return true; }
    return false;
  }

  const GM = {post: new THREE.MeshStandardMaterial({color: '#fffaf0', roughness: 0.5}), top: new THREE.MeshStandardMaterial({color: '#ff8a3c', roughness: 0.5}),
    flags: ['#ff4d4d', '#ffd23f', '#3d8bff', '#4fc95a', '#ff8cf0'].map(c => new THREE.MeshStandardMaterial({color: c, roughness: 0.7, side: THREE.DoubleSide}))};
  const goal = {g: null, x: 0, z: 0, nx: 0, nz: 1, w: 6, cy: 3, on: false, cool: 0, side: 0};
  function dropGoal() { if (!goal.g) return; scene.remove(goal.g); goal.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); goal.g = null; goal.on = false; P.solids.length = 0; }
  function buildGoal(x, z, nx, nz, w) {
    dropGoal();
    const ux = nz, uz = -nx, s = w / 6, hgt = 3 * s, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(nx, nz);
    const ends = [-1, 1].map(k => ({lx: k * w / 2, wx: x + ux * k * w / 2, wz: z + uz * k * w / 2})); ends.forEach(e => e.gy = H(e.wx, e.wz));
    const cy = Math.max(ends[0].gy, ends[1].gy) + hgt, pr = 0.16 * s;
    for (const e of ends) { const L = cy - e.gy + 1; const p = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr * 1.15, L, 10), GM.post); p.position.set(e.lx, e.gy - 1 + L / 2, 0); p.castShadow = true; g.add(p);
      const b = new THREE.Mesh(new THREE.SphereGeometry(pr * 1.8, 12, 8), GM.top); b.position.set(e.lx, cy + pr * 0.8, 0); g.add(b);
      P.solids.push({x: e.wx, z: e.wz, r: pr * 2 + 0.15, post: true}); }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(pr * 0.85, pr * 0.85, w, 10).rotateZ(Math.PI / 2), GM.post); bar.position.set(0, cy, 0); bar.castShadow = true; g.add(bar);
    // 横梁下面挂一串彩色小三角旗
    const fl = 9; for (let i = 0; i < fl; i++) { const sh = new THREE.Shape(); sh.moveTo(-0.28 * s, 0); sh.lineTo(0.28 * s, 0); sh.lineTo(0, -0.55 * s); sh.closePath();
      const f = new THREE.Mesh(new THREE.ShapeGeometry(sh), GM.flags[i % GM.flags.length]); f.position.set(-w / 2 + (i + 0.5) * w / fl, cy - pr - Math.sin((i + 0.5) / fl * Math.PI) * 0.25 * s, 0); g.add(f); }
    scene.add(g); Object.assign(goal, {g, x, z, nx, nz, w, cy, on: true, cool: 0, side: Math.sign((ball.x - x) * nx + (ball.z - z) * nz) || 1});
  }
  function placeGoal() {
    const w = Math.max(5.5, 4 + ball.r * 3.2);
    for (let i = 0; i < 100; i++) {
      const a = PL.dir + rnd(-1.1, 1.1), d = rnd(16, 26) + landLen() * 1.2, x = ball.x + Math.sin(a) * d, z = ball.z + Math.cos(a) * d;
      let nx = ball.x - x, nz = ball.z - z; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const ux = nz, uz = -nx, h1 = H(x + ux * w / 2, z + uz * w / 2), h2 = H(x - ux * w / 2, z - uz * w / 2);
      if (H(x, z) < 0.05 || h1 < 0.05 || h2 < 0.05 || Math.abs(h1 - h2) > 1.3) continue;
      if (C.blocked(x, z, w * 0.6 + 1) || C.blocked(x + ux * w / 2, z + uz * w / 2, 2) || C.blocked(x - ux * w / 2, z - uz * w / 2, 2)) continue;
      // 球和球门之间别隔着大石头、台地
      let clear = true; for (let k = 1; k < 6 && clear; k++) { const t = k / 6; if (C.blocked(x + (ball.x - x) * t, z + (ball.z - z) * t, 1.5)) clear = false; } if (!clear) continue;
      buildGoal(x, z, nx, nz, w); return true;
    }
    return false;
  }
  function score() {
    SV.goals = (SV.goals || 0) + 1; C.save();
    const xp = 4 + SV.stage * 2, y = goal.cy - 1;
    for (const c of ['#ff4d4d', '#ffd23f', '#3d8bff', '#4fc95a', '#ff8cf0', '#ffffff']) C.burstAt(goal.x, y, goal.z, c, 7, 1.7);
    C.floatText(`⚽ 进球啦！+${xp}`, goal.x, goal.cy + 1.2, goal.z); C.tone([523, 659, 784, 1046, 1318], 0.05, 0.09);
    C.tip(SV.goals === 1 ? '⚽ 进球啦！旁边的恐龙都在为你欢呼！<br><span class="small">球门会换个地方，再踢一个吧。</span>' : `⚽ 进球啦！这是你的第 ${SV.goals} 个球！`, 3500);
    for (const n of G.npcs) if (n.D.holder.visible && Math.hypot(n.x - goal.x, n.z - goal.z) < 55) { n.reply = 0.2 + Math.random() * 0.8; n.lookT = 3; n.dir = Math.atan2(goal.x - n.x, goal.z - n.z); n.st = 'idle'; n.timer = 3; }
    C.questEvent('goal'); goal.cool = 2.6; setTimeout(() => C.gainXP(xp), 500);
  }
  function hitCircle(cx, cz, cr, s, bounce = 1.6) {
    const dx = ball.x - cx, dz = ball.z - cz, d = Math.hypot(dx, dz), min = cr + ball.r * 0.9;
    if (d >= min || d < 1e-4) return false;
    const nx = dx / d, nz = dz / d; ball.x = cx + nx * min; ball.z = cz + nz * min;
    const vn = ball.vx * nx + ball.vz * nz; if (vn >= 0) return true;
    ball.vx -= bounce * vn * nx; ball.vz -= bounce * vn * nz;
    if (-vn > 3) C.tone([330 - Math.min(150, -vn * 8)], 0.03);
    if (-vn > 5 && s && s.tree) P.shake(s, ball.x, ball.z); // 球砸到大树，树也会摇，掉果子
    return true;
  }
  function stepBall(h) {
    const e = 0.6, gH = H(ball.x, ball.z), inWater = gH < WATER_Y - ball.r * 0.15;
    const gx = (H(ball.x + e, ball.z) - H(ball.x - e, ball.z)) / (2 * e), gz = (H(ball.x, ball.z + e) - H(ball.x, ball.z - e)) / (2 * e);
    const onGround = ball.y - ball.r <= gH + 0.08;
    if (inWater) { ball.vx += gx * 4 * h; ball.vz += gz * 4 * h; } // 水里：慢慢漂回岸边（往高的地方漂）
    else if (onGround) { ball.vx -= gx * 14 * h; ball.vz -= gz * 14 * h; } // 地上：顺着坡往下滚
    const fr = inWater ? 1.4 : onGround ? 0.75 : 0.12; ball.vx *= Math.exp(-fr * h); ball.vz *= Math.exp(-fr * h);
    // 简单模式：滚着的球会慢慢拐向球门
    if (SV.simple && goal.on && goal.cool <= 0) { const sp = Math.hypot(ball.vx, ball.vz), gx = goal.x - ball.x, gz = goal.z - ball.z, gl = Math.hypot(gx, gz) || 1; if (sp > 0.6 && gl < 40) { const k = Math.min(1, h * 2.2); ball.vx += (gx / gl * sp - ball.vx) * k; ball.vz += (gz / gl * sp - ball.vz) * k; } }
    ball.x += ball.vx * h; ball.z += ball.vz * h;
    if (inWater) { const ty = WATER_Y + ball.r * 0.45 + Math.sin(G.t * 1.6) * 0.04; ball.vy = 0; ball.y += (ty - ball.y) * Math.min(1, h * 5); }
    else { ball.vy -= 22 * h; ball.y += ball.vy * h; const fy = gH + ball.r; if (ball.y < fy) { ball.y = fy; ball.vy = ball.vy < -4 ? -ball.vy * 0.45 : 0; } }
    if (inWater && !ball.wet) { C.ripple(ball.x, ball.z, ball.r * 1.8); C.burstAt(ball.x, WATER_Y + 0.2, ball.z, '#d8f6ff', 6, 0.8); }
    ball.wet = inWater;
  }
  function updBall(dt) {
    const dP = Math.hypot(ball.x - PL.x, ball.z - PL.z);
    if (!ball.on) { if ((ball.cd = (ball.cd ?? 4) - dt) > 0) return; ball.cd = 3; if (placeBall()) placeGoal(); return; }
    // 走远了：过一会儿在前面再放一个
    ball.far = dP > 120 ? ball.far + dt : 0; if (ball.far > 10) { ball.on = false; ball.m.visible = false; dropGoal(); ball.cd = 12; return; }
    const wr = ballR(); if (Math.abs(wr - ball.r) > 0.01) { ball.r += (wr - ball.r) * Math.min(1, dt * 1.5); ball.m.scale.setScalar(ball.r); }
    if (!goal.on || Math.hypot(goal.x - ball.x, goal.z - ball.z) > 90) placeGoal();
    if (goal.cool > 0 && (goal.cool -= dt) <= 0) placeGoal();
    const n = Math.min(8, Math.ceil(dt / 0.02)), h = dt / n, ox = ball.x, oz = ball.z;
    for (let k = 0; k < n; k++) {
      stepBall(h);
      for (const s of W().solidsNear(ball.x, ball.z)) hitCircle(s.x, s.z, s.r * (s.big ? 1 : 0.8), s);
      for (const s of P.solids) hitCircle(s.x, s.z, s.r * 0.6, null, 1.7);
      // 被别的恐龙碰到也会滚开
      for (const m of G.npcs) { if (!m.D.holder.visible || Math.abs(m.x - ball.x) > 15 || Math.abs(m.z - ball.z) > 15) continue; const v = m.v || 0;
        if (hitCircle(m.x, m.z, C.npcLen(m.id) * 0.2, null, 1.3) && v > 0.3) { ball.vx += Math.sin(m.dir) * v * 0.8 * h * 10; ball.vz += Math.cos(m.dir) * v * 0.8 * h * 10; } }
      if (!G.fly) kick(h);
    }
    // 滚动
    const sp = Math.hypot(ball.x - ox, ball.z - oz); if (sp > 1e-4) { _ax.set(ball.z - oz, 0, -(ball.x - ox)).normalize(); _Q.setFromAxisAngle(_ax, sp / ball.r); ball.m.quaternion.premultiply(_Q); }
    ball.m.position.set(ball.x, ball.y, ball.z);
    if (ball.wet && sp > 0.02 && (ball.ripT -= dt) < 0) { ball.ripT = 0.4; C.ripple(ball.x, ball.z, ball.r * 1.2); }
    ball.kickT = Math.max(0, ball.kickT - dt);
    // 进球：球从球门两根柱子中间穿过去
    if (goal.on && goal.cool <= 0) { const rx = ball.x - goal.x, rz = ball.z - goal.z, side = rx * goal.nx + rz * goal.nz, along = Math.abs(rx * goal.nz - rz * goal.nx);
      const sg = Math.sign(side) || goal.side; if (sg !== goal.side) { if (along < goal.w / 2 - ball.r * 0.3 && ball.y - ball.r < goal.cy) score(); goal.side = sg; } }
    if (!SV.ballTip && dP < 14 + landLen() && !G.fly && C.canTip()) { SV.ballTip = 1; C.tip('⚽ 一个大球！走过去推它、跑起来撞它，把它顶进球门 🥅 里。<br><span class="small">冲刺撞球，球会飞得更远。</span>', 5500); }
  }
  // 恐龙的身体（从尾巴到头的一条线）碰到球，就把球推开；跑得越快踢得越远
  function kick(h) {
    const L = PL.len, fx = Math.sin(PL.dir), fz = Math.cos(PL.dir), ax = PL.x - fx * L * 0.3, az = PL.z - fz * L * 0.3, bx = PL.x + fx * L * 0.45, bz = PL.z + fz * L * 0.45;
    const sx = bx - ax, sz = bz - az; let t = ((ball.x - ax) * sx + (ball.z - az) * sz) / (sx * sx + sz * sz); t = Math.max(0, Math.min(1, t));
    const cx = ax + sx * t, cz = az + sz * t, dx = ball.x - cx, dz = ball.z - cz, d = Math.hypot(dx, dz), min = L * 0.13 + 0.2 + ball.r;
    if (d >= min || ball.y - ball.r > H(PL.x, PL.z) + (PL.jy || 0) + L * 0.5 || ball.y + ball.r < H(PL.x, PL.z) + (PL.jy || 0)) return;
    const nx = d > 1e-4 ? dx / d : fx, nz = d > 1e-4 ? dz / d : fz; ball.x = cx + nx * min; ball.z = cz + nz * min;
    const rel = (PL.vx - ball.vx) * nx + (PL.vz - ball.vz) * nz; if (rel <= 0) return;
    const k = PL.dashT > 0 ? 2.3 : 1.55; let j = rel * k;
    // 简单模式：不管从哪边碰到球，球都会往球门那边滚
    if (SV.simple && goal.on && goal.cool <= 0) { const gx = goal.x - ball.x, gz = goal.z - ball.z, gl = Math.hypot(gx, gz) || 1, w = (nx * gx + nz * gz) / gl > -0.35 ? 0.85 : 0.5; let ux = nx * (1 - w) + gx / gl * w, uz = nz * (1 - w) + gz / gl * w; const ul = Math.hypot(ux, uz) || 1; j = Math.max(6, j); ball.vx = ux / ul * j; ball.vz = uz / ul * j; }
    else { ball.vx += nx * j; ball.vz += nz * j; }
    if (j > 7) { ball.vy = Math.min(9, j * 0.35); if (!ball.kickT) { ball.kickT = 0.4; C.burstAt(ball.x, ball.y - ball.r * 0.5, ball.z, '#fff6d0', 6, 0.8); C.tone([392, 523], 0.04, 0.04); } }
  }
  P.ball = ball; P.goal = goal;

  /* ---------- 3. 撞一撞大树，果子掉下来 ---------- */
  const shaking = [];
  P.shake = (s, fromX, fromZ) => {
    const T = s.tree; if (!T || !T.ims[0].parent || shaking.includes(s) || G.t < (T.nextWig || 0)) return false;
    let ax = s.x - fromX, az = s.z - fromZ; const l = Math.hypot(ax, az) || 1; T.ax = ax / l; T.az = az / l; T.st = 0; T.nextWig = G.t + 1.3; shaking.push(s);
    const top = T.it.y + T.h * 0.7;
    C.burstAt(s.x, top, s.z, '#7ccf52', 10, 1.3);
    if (G.t - (T.shookT ?? -99) < 25) { C.tone([294], 0.025); return false; } // 刚摇过：果子还没长出来，只是晃一晃
    T.shookT = G.t;
    const n = 2 + Math.floor(Math.random() * 3), face = Math.atan2(fromX - s.x, fromZ - s.z);
    for (let k = 0; k < n; k++) { const a = face + rnd(-1.0, 1.0), d = s.r + 0.9 + Math.random() * 2.2, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; if (H(x, z) < -0.15) continue;
      C.addFood('fruit', x, z, {fallFrom: top - Math.random() * T.h * 0.25, delay: 0.15 + k * 0.18}); }
    C.tone([392, 494, 587], 0.04, 0.08); C.questEvent('shake');
    if (!SV.shakeDone) { SV.shakeDone = 1; C.tip('🌳 树摇起来，果子掉下来啦！快去吃 🍑<br><span class="small">吃植物的恐龙吃果子长得更快。同一棵树要过一会儿才会再长出果子。</span>', 5000); }
    return true;
  };
  function updShake(dt) {
    for (const s of [...shaking]) { const T = s.tree;
      if (!T.ims[0].parent) { shaking.splice(shaking.indexOf(s), 1); continue; }
      T.st += dt; const k = Math.min(1, T.st / 0.9), amp = 0.085 * Math.sin(T.st * 20) * (1 - k);
      _Q.setFromAxisAngle(_ax.set(T.az, 0, -T.ax), amp).multiply(_Q2.setFromEuler(_E.set(0, T.it.r, 0)));
      _M.compose(_V.set(T.it.x, T.it.y, T.it.z), _Q, _S.setScalar(T.it.s));
      for (const im of T.ims) { im.setMatrixAt(T.i, _M); im.instanceMatrix.needsUpdate = true; }
      if (k >= 1) shaking.splice(shaking.indexOf(s), 1); }
  }
  function updTreeBump() {
    if (G.fly) return;
    const fx = Math.sin(PL.dir), fz = Math.cos(PL.dir), hx = PL.x + fx * PL.len * 0.3, hz = PL.z + fz * PL.len * 0.3, moving = PL.spd > PL.walkSpd * 0.5;
    for (const s of W().solidsNear(PL.x, PL.z)) { if (!s.tree) continue; const d = Math.hypot(s.x - hx, s.z - hz);
      if (!SV.shakeTip && d < s.r + 6 && moving && G.t > 30 && C.canTip()) { SV.shakeTip = 1; C.tip('🌳 跑过去撞一撞大树，看看会掉下来什么！', 4000); }
      if (!moving || d > s.r + PL.len * 0.25 + 0.35) continue;
      if ((s.x - PL.x) * fx + (s.z - PL.z) * fz <= 0) continue; // 树要在前面
      P.shake(s, PL.x, PL.z); }
  }

  P.update = dt => { updRings(dt); updBall(dt); updShake(dt); updTreeBump(); };
  // 小地图：球、球门、下一个光环
  P.drawMap = (x, toX, toY, S) => {
    const edge = (wx, wz, icon, size) => { let px = toX(wx), py = toY(wz); const dx = px - S / 2, dy = py - S / 2, m = Math.max(Math.abs(dx), Math.abs(dy)) / (S / 2 - 9); if (m > 1) { px = S / 2 + dx / m; py = S / 2 + dy / m; } x.font = size + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon, px, py); };
    if (goal.on) edge(goal.x, goal.z, '🥅', 13);
    if (ball.on) edge(ball.x, ball.z, '⚽', 12);
    const r = P.nextRing(); if (r) edge(r.x, r.z, '⭕', 14);
  };
  return P;
}
