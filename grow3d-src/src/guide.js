// 指路：任务要做什么，就把孩子带到哪里
// · 目标不在画面里 → 屏幕边上有个会轻轻跳的图标指着它，点一下图标，恐龙自己走过去
// · 目标在画面里 → 它头顶上有个金色小箭头一上一下
// · 任务是按按钮（跳、飞、跳舞、数一数）→ 那个按钮自己亮一圈
import * as THREE from 'three';
import {H, biomeAt} from './world.js';

const $ = id => document.getElementById(id);

export function createGuide(C) {
  // C: {scene, camera, PL, G, SV, FOOD, quest(), questPic(), npcLen, world(), LIFE, HOME, PLAY, FUN, TOYS, walkTo, addFood, chestFood, findLand}
  const {scene, camera, PL, G, SV, FOOD} = C, U = {};
  const dist = o => Math.hypot(o.x - PL.x, o.z - PL.z);
  const nearest = (list, max = 1e9) => { let b = null, bd = max; for (const o of list) { const d = dist(o); if (d < bd) { bd = d; b = o; } } return b; };
  const canEat = it => !it.eaten && !it.fall && FOOD[it.type].tier <= SV.stage + 1;
  const at = (o, up, y) => o && {x: o.x, z: o.z, y: (y ?? H(o.x, o.z)), up};
  const BTN = {fly: 'flyBtn', dance: 'danceBtn', jump: 'jumpBtn', math: 'mathBtn', call: 'callBtn'};

  // 任务 → 地方。没有地方可去的（比如跳舞）返回 null
  U.find = q => {
    if (!q) return null; const L = C.LIFE, F = C.FUN;
    switch (q.kind) {
      case 'eat': return at(nearest(G.items.filter(it => canEat(it) && it.type === q.type), 140), 1.3);
      case 'eatany': return at(nearest(G.items.filter(canEat), 140), 1.3);
      case 'gold': return at(nearest(G.items.filter(it => canEat(it) && it.gold), 200), 1.5);
      case 'visit': return q.target && at(q.target, 3);
      case 'collect': return at(nearest(C.HOME.items, 170), 1.8);
      case 'home': return at(SV.home, 5.4);
      case 'greet': { const n = nearest(G.npcs.filter(n => n.D.holder.visible && !(G.t - (n.greetT ?? -99) < 25)), 130); return n && at(n, C.npcLen(n.id) * 0.62 + 0.8); }
      case 'nest': return L.nest && at(L.nest, 2.2);
      case 'lost': return L.lost && (L.lost.st === 'wait' ? at(L.lost, 2.6) : at(L.lost.mom, C.npcLen(L.lost.mom.id) * 0.62 + 0.8));
      case 'goal': return C.PLAY.ball.on ? at(C.PLAY.ball, 2.6) : null;
      case 'shake': { const s = nearest(C.world().solidsNear(PL.x, PL.z).filter(s => s.tree), 120); return at(s, 3.2 + PL.len * 0.7); }
      case 'bounce': { const m = nearest(F.MU.list, 140); return m && at(m, m.S * 1.17 + 0.7); }
      case 'star': case 'chest': { const s = F.nextStar(); return s && at(s, 1.4, s.y); }
      case 'race': { const r = F.raceTarget(); return r ? at(r, 3) : F.R.st === 'wait' ? at(F.R, F.R.len * 0.6 + 1) : null; }
      case 'piano': case 'bubble': { const t = C.TOYS.target(q.kind); return t && at(t, 1.1, t.y); }
      case 'rings': { const r = C.PLAY.nextRing(); return r ? at(r, 0, r.y) : null; }
    }
    return null;
  };
  const GROUND = ['jump', 'dance', 'piano', 'bounce', 'shake', 'race', 'goal', 'star', 'chest', 'greet', 'nest', 'lost', 'home']; // 飞着的时候接到地上的任务：先亮“变回”按钮
  U.button = q => { if (!q) return null; if (G.fly && GROUND.includes(q.kind)) return 'flyBtn'; return (q.kind === 'rings' ? (G.fly ? null : 'flyBtn') : BTN[q.kind]) || null; };
  // 这个任务现在做得到、也不太远吗？（简单模式只出这样的任务）
  U.doable = q => { if (BTN[q.kind] || q.kind === 'rings') return true; if (q.kind === 'lost') { const B = C.LIFE.lost; return !!B && dist(B) + Math.hypot(B.x - B.mom.x, B.z - B.mom.z) < 110; } const t = U.find(q); return !!t && dist(t) < 130; };

  /* 金色小箭头 */
  const cone = new THREE.ConeGeometry(0.34, 0.62, 22).rotateX(Math.PI).translate(0, 0.31, 0), ptr = new THREE.Group();
  const inM = new THREE.MeshBasicMaterial({color: '#ffc21a', fog: false, toneMapped: false}), outM = new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.BackSide, fog: false, toneMapped: false});
  const inn = new THREE.Mesh(cone, inM), out = new THREE.Mesh(cone, outM); out.scale.set(1.24, 1.24, 1.24); out.position.y = -0.09; ptr.add(inn, out); ptr.visible = false; scene.add(ptr);

  /* 屏幕边上的图标 */
  const el = $('foodArrow'), bub = el.lastChild, v = new THREE.Vector3(); let goal = null, rects = [], rT = 0, tg = null, tT = 0, icon = '';
  bub.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (G.paused || !goal) return; bub.classList.remove('go'); void bub.offsetWidth; bub.classList.add('go'); C.walkTo(goal.x, goal.z); });
  // 按钮和面板的位置：图标不能压在它们上面
  const scan = () => { rects = [...document.querySelectorAll('#hud .panel,#hud .ib,#mapBox,#joy,body>button')].filter(b => b.offsetParent !== null || getComputedStyle(b).position === 'fixed').map(b => b.getBoundingClientRect()).filter(r => r.width > 0); };
  addEventListener('resize', () => { rT = 0; });
  let hintEl = null;
  function hint(id) { const b = id && $(id); if (b === hintEl) return; if (hintEl) hintEl.classList.remove('hint'); hintEl = b || null; if (hintEl) hintEl.classList.add('hint'); }

  U.update = dt => {
    const q = C.quest(), show = !G.paused && !G.dance;
    if (!q) tg = null;
    if ((rT -= dt) < 0) { rT = 1; scan(); }
    if ((tT -= dt) < 0) { tT = 0.35; tg = q && q.have < q.need ? U.find(q) : null; if (tg && dist(tg) > 900) tg = null; icon = q ? C.questPic() : ''; hint(show && q && q.have < q.need ? U.button(q) : null);
      // 简单模式：要找的食物附近正好没有，就在前面放一个，不让孩子空找
      if (SV.simple && q && !tg && !G.fly && (q.kind === 'eat' || q.kind === 'gold' || q.kind === 'eatany')) { const a = PL.dir, p = C.findLand(PL.x + Math.sin(a) * 18, PL.z + Math.cos(a) * 18, null, 0, 8); C.addFood(q.kind === 'eat' ? q.type : C.chestFood(), p.x, p.z, {gold: q.kind === 'gold'}); } }
    else if (tg && q) { const f = ['greet', 'lost', 'goal', 'bubble', 'star', 'race'].includes(q.kind) && U.find(q); if (f) tg = f; } // 会动的目标跟紧一点

    // 先后：光环 > 正在赛跑 > 任务 > 星星/赛跑 > 最近的食物
    const ring = C.PLAY.nextRing(), fa = !ring && C.FUN.arrow(); let best = null, quest = false;
    if (ring) best = {x: ring.x, y: ring.y - 0.5, z: ring.z, icon: '⭕'};
    else if (fa && C.FUN.racing()) best = fa;
    else if (tg) { best = {x: tg.x, y: tg.y, z: tg.z, icon}; quest = true; }
    else if (fa && dist(fa) < 90) best = fa;
    else { const it = nearest(G.items.filter(canEat), 70); if (it) best = {x: it.x, y: it.y, z: it.z, icon: it.icon || FOOD[it.type].icon}; }
    goal = best;
    let on = false;
    if (best && show) {
      v.set(best.x, best.y + 0.5, best.z).project(camera); const behind = v.z > 1; let sx = v.x, sy = v.y; if (behind) { sx = -sx; sy = -sy; }
      on = !behind && Math.abs(sx) < 0.9 && Math.abs(sy) < 0.85;
      // 目标正好在按钮后面：当成看不见，把图标挪到旁边，免得孩子点错按钮
      if (on) { const cx = (sx * 0.5 + 0.5) * innerWidth, cy = (-sy * 0.5 + 0.5) * innerHeight; if (rects.some(r => cx > r.left - 16 && cx < r.right + 16 && cy > r.top - 16 && cy < r.bottom + 16)) on = false; }
      if (!on) {
        const ang = Math.atan2(sy, sx), m = Math.max(Math.abs(Math.cos(ang)) / 0.88, Math.abs(Math.sin(ang)) / 0.8), hw = el.offsetWidth / 2 + 6; let px = 0, py = 0;
        for (let s = 1; s > 0.3; s -= 0.05) { px = (Math.cos(ang) / m * s * 0.5 + 0.5) * innerWidth; py = (-Math.sin(ang) / m * s * 0.5 + 0.5) * innerHeight; if (!rects.some(r => px + hw > r.left && px - hw < r.right && py + hw > r.top && py - hw < r.bottom)) break; }
        el.style.left = px + 'px'; el.style.top = py + 'px'; el.firstChild.style.transform = `rotate(${-ang}rad)`; if (bub.textContent !== best.icon) bub.textContent = best.icon; el.classList.toggle('quest', quest);
      }
    }
    el.style.display = best && show && !on ? 'flex' : 'none';
    const d = tg ? dist(tg) : 0; ptr.visible = !!(tg && show && quest && tg.up && d < 95 && !(q.kind === 'visit'));
    if (ptr.visible) { const k = Math.max(0.8, Math.min(3.2, d * 0.055 + PL.len * 0.12)); ptr.scale.setScalar(k); ptr.position.set(tg.x, tg.y + tg.up + 0.25 * k + Math.abs(Math.sin(G.t * 2.6)) * 0.4 * k, tg.z); ptr.rotation.y = G.t * 1.2; }
  };
  // 手指点在目标（或它头顶的箭头）附近：返回目标，恐龙就往那儿走
  U.hit = (px, py) => {
    if (!goal || dist(goal) < 5) return null;
    const scr = y => { v.set(goal.x, y, goal.z).project(camera); return v.z > 1 ? null : [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; };
    const a = scr(goal.y), b = ptr.visible ? scr(ptr.position.y + ptr.scale.y * 0.5) : a; if (!a || !b) return null;
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t) < 46 ? goal : null;
  };
  U.goal = () => goal; U.reset = () => { tT = 0; };
  return U;
}
