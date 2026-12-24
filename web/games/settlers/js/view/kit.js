// Settlers — small helpers the island's scenery shares, new looks (island.js) and old (classic.js).
import * as THREE from '../vendor/three.module.min.js';

// the same scenery every time for the same hex
export function rand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const mats = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, flatShading: true }, opts)));
  return mats.get(key);
}
// Snow lying on the land: whatever faces the sky turns white, in patches at first. The ground
// and the scenery are made with snowy(); skies.js says how much has settled, 0 to 1.
export const snowed = { value: 0 };
// much: how white it gets
export function snowy(m, much = 0.6) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh) => {
    before.call(m, sh);
    sh.uniforms.uSnow = snowed;
    sh.vertexShader = 'varying vec3 vSnowAt;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 snowAt = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        snowAt = instanceMatrix * snowAt;
      #endif
      vSnowAt = (modelMatrix * snowAt).xyz;`);
    sh.fragmentShader = 'uniform float uSnow;\nvarying vec3 vSnowAt;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uSnow > 0.0) {
        float flat_ = smoothstep(0.35, 0.95, inverseTransformDirection(normal, viewMatrix).y);
        float patch_ = 0.5 + 0.2 * sin(vSnowAt.x * 11.0 + sin(vSnowAt.z * 7.0) * 2.1) + 0.2 * sin(vSnowAt.z * 13.0 + sin(vSnowAt.x * 9.0) * 2.3) + 0.1 * sin((vSnowAt.x - vSnowAt.z) * 37.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.97), flat_ * ${much.toFixed(2)} * smoothstep(patch_, patch_ + 0.6, uSnow));
      }`);
  };
  m.customProgramCacheKey = () => `${key}snowy${much}`;
  return m;
}
export function mesh(geo, m, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}

// how far a point is from the tile's middle, measured to its nearest side
export const inTile = (x, z) => Math.max(...[0, 60, 120, 180, 240, 300].map((d) => x * Math.cos((d * Math.PI) / 180) + z * Math.sin((d * Math.PI) / 180)));

// a point inside the hex, away from the middle (the token) and the corners
export function spot(rnd, minR = 0.4, maxR = 0.68) {
  maxR = Math.min(maxR, 0.68); minR = Math.min(minR, maxR);
  const a = rnd() * Math.PI * 2, r = minR + rnd() * (maxR - minR);
  return [Math.cos(a) * r, Math.sin(a) * r];
}
