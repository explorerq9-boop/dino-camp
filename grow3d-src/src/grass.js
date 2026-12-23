// 近处的小草：一丛一丛铺在恐龙身边，风吹过去像波浪，恐龙走过会被踩弯、走开又弹起来
// 做法：固定数量的草丛围着玩家，走出一格就把后面的一排搬到前面来，所以走多远都不会变多
import * as THREE from 'three';
import {H, WIND, groundColor, GROUND_FN} from './world.js';
import {SEASON} from './season.js';

const TAU = Math.PI * 2;
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), u = x - xi, v = z - zi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(xi, zi) * (1 - a) + hash(xi + 1, zi) * a) * (1 - b) + (hash(xi, zi + 1) * (1 - a) + hash(xi + 1, zi + 1) * a) * b; };

// 一丛草：几片胖胖的叶子，往外弯一点（高度 0~1）
function tuftGeo(blades, seg) {
  const P = [], I = [];
  for (let b = 0; b < blades; b++) {
    const a = b / blades * TAU + (b % 2) * 0.5, h = 0.72 + ((b * 37) % 10) / 10 * 0.28, w = 0.15, lean = 0.3 + ((b * 53) % 10) / 10 * 0.35, r0 = 0.2 + (b % 3) * 0.14;
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx, base = P.length / 3;
    for (let s = 0; s < seg; s++) { const t = s / seg, ww = w * (1 - t * 0.35), o = r0 + lean * t * t; for (const k of [-1, 1]) P.push(dx * o + sx * ww * k, h * t, dz * o + sz * ww * k); }
    P.push(dx * (r0 + lean), h, dz * (r0 + lean));
    for (let s = 0; s < seg - 1; s++) { const q = base + s * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const q = base + (seg - 1) * 2; I.push(q, q + 1, q + 2);
  }
  const g = new THREE.BufferGeometry(), n = P.length / 3, N = new Float32Array(P.length); for (let i = 0; i < n; i++) N[i * 3 + 1] = 1; // 法线全部朝上：和地面一样亮，不会黑一片
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
}

export function createGrass({scene, PL, G, MOB, skip, bodies}) {
  const N = MOB ? 44 : 62, geo = tuftGeo(MOB ? 5 : 6, MOB ? 1 : 2), U = {uPl: {value: new THREE.Vector3()}, uPush: {value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 0.001))}};
  const mat = new THREE.MeshLambertMaterial({side: THREE.DoubleSide});
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, {uT: WIND, uSeason: SEASON});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float uT; uniform vec3 uSeason, uPl; uniform vec3 uPush[4]; varying vec2 vG;
${GROUND_FN}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
{ vec3 bp = instanceMatrix[3].xyz; vec3 c = paintGround(vColor.rgb, bp, uT);
  c = mix(c, c * vec3(1.25, 1.0, 0.55), uSeason.y * 0.6); c = mix(c, vec3(0.9, 0.95, 1.0), uSeason.z * 0.8); vColor.rgb = c; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 ip = instanceMatrix[3].xyz; vec2 wp = mod(ip.xz, 1000.0); float a = hh(wp) * 6.2832, ca = cos(a), sa = sin(a), y = position.y;
  transformed.xz = mat2(ca, sa, -sa, ca) * transformed.xz;
  float edge = 1.0 - smoothstep(uPl.z * 0.6, uPl.z, distance(ip.xz, uPl.xy));
  edge *= smoothstep(1.2, 2.6, distance(ip, cameraPosition));
  float gust = vn2(wp * 0.11 - vec2(uT * 0.6, uT * 0.35));
  vec2 off = vec2(0.85, 0.5) * ((gust - 0.35) * 0.75 + sin(uT * 2.2 + ip.x * 1.3 + ip.z * 0.9) * 0.09) * y * y;
  float fl = 0.0;
  for (int i = 0; i < 4; i++) { vec2 d = ip.xz - uPush[i].xy; float l = length(d), f = 1.0 - smoothstep(uPush[i].z * 0.5, uPush[i].z, l); off += d / max(l, 0.05) * f * y * 0.8; fl = max(fl, f); }
  transformed.y *= (1.0 - 0.72 * fl) * edge * (1.0 - 0.55 * uSeason.z); transformed.xz = transformed.xz * mix(0.4, 1.0, edge) + off;
  vG = vec2(y, gust); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(0.8, 0.87, 0.82), vec3(1.3, 1.24, 1.0), vG.x); diffuseColor.rgb += diffuseColor.rgb * smoothstep(0.55, 0.85, vG.y) * vG.x * 0.22;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const im = new THREE.InstancedMesh(geo, mat, N * N); im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * N * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(im);
  const M = im.instanceMatrix.array, Cc = im.instanceColor.array, c = new THREE.Color(), half = N >> 1, mod = (a, n) => ((a % n) + n) % n;
  let ci = null, cj = null, k = 0, sp = 1;
  function put(i, j) { // 第 (i,j) 格
    const o = mod(i, N) * N + mod(j, N), x = (i + 0.15 + hash(i, j) * 0.7) * sp, z = (j + 0.15 + hash(j + 71, i - 13) * 0.7) * sp, m = o * 16;
    let s = 0; const h = H(x, z);
    if (h > -0.12 && !(skip && skip(x, z))) { groundColor(x, z, h, c); const g = c.g - Math.max(c.r, c.b); // 只有绿色的地方长草
      const cl = smooth(x * 0.17 + 40, z * 0.17 - 9); s = Math.max(0, Math.min(1, (g - 0.05) / 0.1)) * Math.max(0, Math.min(1, (cl - 0.22) / 0.2)) * (0.62 + 0.5 * cl + 0.22 * hash(i * 3, j * 5)) * Math.min(1, (h + 0.12) / 0.2);
      Cc[o * 3] = c.r; Cc[o * 3 + 1] = c.g; Cc[o * 3 + 2] = c.b; }
    if (s < 0.25) s = 0;
    const sy = s * 0.33 * k, sx = s * 0.5 * k; M.fill(0, m, m + 16); M[m] = sx; M[m + 5] = sy; M[m + 10] = sx; M[m + 12] = x; M[m + 13] = h - 0.03; M[m + 14] = z; M[m + 15] = 1;
  }
  const W = {mesh: im, on: true};
  W.refresh = () => { ci = null; };
  W.update = () => {
    const high = G.fly && PL.fy - H(PL.x, PL.z) > 14; im.visible = W.on && !high; if (!im.visible) return;
    const len = G.fly ? (PL.saveLen || PL.len) : PL.len, want = Math.max(1, Math.min(2.6, Math.pow(len / 1.9, 0.55)));
    if (Math.abs(want - k) > 0.12 * k) { k = want; sp = (MOB ? 0.68 : 0.62) * k; ci = null; }
    const ni = Math.floor(PL.x / sp), nj = Math.floor(PL.z / sp);
    if (ci === null || Math.abs(ni - ci) >= N || Math.abs(nj - cj) >= N) { for (let a = -half; a < N - half; a++) for (let b = -half; b < N - half; b++) put(ni + a, nj + b); ci = ni; cj = nj; up(); }
    else if (ni !== ci || nj !== cj) {
      for (let a = -half; a < N - half; a++) for (let b = -half; b < N - half; b++) { const i = ni + a, j = nj + b; if (i < ci - half || i >= ci + N - half || j < cj - half || j >= cj + N - half) put(i, j); }
      ci = ni; cj = nj; up(); }
    U.uPl.value.set(PL.x, PL.z, (half - 1) * sp);
    const bs = bodies(); for (let i = 0; i < 4; i++) { const b = bs[i], v = U.uPush.value[i]; if (b) v.set(b.x, b.z, b.r); else v.set(1e6, 1e6, 0.001); }
  };
  function up() { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  return W;
}
