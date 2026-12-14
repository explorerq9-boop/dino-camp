// 画风：参考卡通风格游戏的做法
// ① 阳光照到的面亮得更均匀、明暗交界更干脆（柔和的“卡通光”），背光面由天空的蓝色补光 → 影子是淡蓝色，不是灰黑色
// ② 模型颜色整体提亮一点：最暗的颜色不会接近黑色，绿色更鲜一点
// ③ 角色加一圈淡淡的“轮廓光”，在草丛里也看得清
import * as THREE from 'three';

export function installToon(k = 0.72) {
  const swap = (name) => {
    const src = THREE.ShaderChunk[name], key = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
    if (!src || !src.includes(key) || src.includes('TOON_K')) return;
    THREE.ShaderChunk[name] = src.replace(key, key + `\n\t#define TOON_K ${k.toFixed(2)}\n\tdotNL = mix( dotNL, smoothstep( 0.0, 0.36, dotNL ) * 0.88 + dotNL * 0.12, TOON_K );`);
  };
  swap('lights_physical_pars_fragment'); swap('lights_lambert_pars_fragment');
}

const _hsl = {};
// 把一个颜色调成“卡通”一点（在屏幕颜色里算）：灰暗的木头变成暖暖的木头色，灰绿的叶子变成鲜亮的草绿色，最暗的颜色不发黑
export function stylize(c, o = {}) {
  c.getHSL(_hsl, THREE.SRGBColorSpace); let {h, s, l} = _hsl;
  l = 0.08 + l * 0.95;
  const hw = h > 0.9 ? h - 1 : h;
  if (hw > -0.06 && hw < 0.14 && s < 0.45 && l < 0.5) { // 木头
    h = (hw + (0.075 - hw) * 0.7 + 1) % 1; s = Math.max(s, 0.4); l = Math.max(l, 0.4);
  } else if (h > 0.17 && h < 0.45 && s > 0.08) { // 叶子和草
    h += (0.28 - h) * 0.35; s = Math.min(0.6, s * (o.sat || 1.35) + 0.06); l = Math.min(0.58, l * 1.18 + 0.03);
  }
  c.setHSL(h, s, Math.min(1, l), THREE.SRGBColorSpace); return c;
}

// 角色的轮廓光（菲涅尔）：边缘亮一圈
export const RIM_GLSL = `{ vec3 vd = normalize( vViewPosition ); float rim = pow( 1.0 - saturate( dot( normal, vd ) ), 2.6 );
  outgoingLight += vec3( 1.0, 0.96, 0.86 ) * rim * 0.32; }`;
export function addRim(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', RIM_GLSL + '\n#include <opaque_fragment>');
}
