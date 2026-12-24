// Settlers — the sea in high graphics: pale over the shallows and deep blue further out, with
// rippled light and waves that roll in and break along whatever coast is on the board. It is
// one big sheet, drawn on the graphics chip from two small pictures made here: the ripples,
// and how far every spot is from land.
import * as THREE from '../vendor/three.module.min.js';
import { rand } from './kit.js';

// ---- the ripples ------------------------------------------------------------------------
// A square of water that repeats without a seam: which way it slopes (red, green), how high
// it stands (blue), and a mottling that breaks up the foam (alpha).
const RIPPLE = 256;
export function ripples(size = RIPPLE) {
  const rnd = rand(41), waves = [], spots = [];
  // whole numbers of waves across the square, mostly running one way, the short ones lower
  for (let i = 0; i < 26; i++) {
    const long = 2 + Math.floor((i / 26) ** 1.4 * 15), way = 0.6 + (rnd() - 0.5) * 2.5;
    waves.push({ x: Math.round(Math.cos(way) * long), z: Math.round(Math.sin(way) * long), shift: rnd() * 6.28, high: 1 / (long + 1) });
  }
  for (let i = 0; i < 18; i++) spots.push({ x: Math.round((rnd() - 0.5) * 24), z: Math.round((rnd() - 0.5) * 24), shift: rnd() * 6.28 });
  const high = new Float32Array(size * size), mottle = new Float32Array(size * size);
  let most = 0;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = (i / size) * Math.PI * 2, v = (j / size) * Math.PI * 2;
      let h = 0, m = 0;
      // (sharpened, so crests are narrow and troughs broad)
      for (const w of waves) h += w.high * (1 - 2 * Math.abs(Math.sin((u * w.x + v * w.z + w.shift) / 2)));
      for (const w of spots) m += Math.sin(u * w.x + v * w.z + w.shift);
      high[j * size + i] = h; mottle[j * size + i] = m;
      most = Math.max(most, Math.abs(h));
    }
  }
  const data = new Uint8Array(size * size * 4), at = (i, j) => high[((j + size) % size) * size + ((i + size) % size)] / most;
  const byte = (v) => Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255)));
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const o = (j * size + i) * 4;
      data[o] = byte((at(i + 1, j) - at(i - 1, j)) * size * 0.022);
      data[o + 1] = byte((at(i, j + 1) - at(i, j - 1)) * size * 0.022);
      data[o + 2] = byte(at(i, j));
      data[o + 3] = byte(mottle[j * size + i] / 9);
    }
  }
  return data;
}

// ---- the coast ----------------------------------------------------------------------------
const SHORE = 1.06;   // a tile's sandy foot at the waterline, middle to corner
const FAR = 3;        // further out than this it is all open sea
// how far a spot is from a tile's foot (x, z from its middle); less than 0 on land
export function offTile(x, z) {
  const px = Math.abs(z), pz = Math.abs(x), side = SHORE * 0.8660254; // corners toward +z and -z
  // the three pairs of sides, then the corner between them
  const out = Math.max(pz, pz * 0.5 + px * 0.8660254) - side;
  if (out <= 0) return out;
  // nearest point on the edge from (side, 0) round to the corner (0, SHORE)
  const seg = (ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((pz - ax) * dx + (px - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(pz - ax - dx * t, px - ay - dy * t);
  };
  return Math.min(seg(side, 0, side, SHORE / 2), seg(side, SHORE / 2, 0, SHORE));
}
// a map of it for a set of land tiles ([x, z] of each): the true distance to the nearest, and
// a rounder one that runs smoothly across bays, for the color of the shallows
export function coastMap(land, size = 160) {
  const reach = land.reduce((m, [x, z]) => Math.max(m, Math.abs(x), Math.abs(z)), 0) + FAR + 1;
  const near = new Float32Array(size * size).fill(FAR), round = new Float32Array(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size - 0.5) * 2 * reach, z = ((j + 0.5) / size - 0.5) * 2 * reach;
      let d = FAR, sum = 0;
      for (const [lx, lz] of land) {
        if (Math.abs(lx - x) > FAR + 1.1 || Math.abs(lz - z) > FAR + 1.1) continue;
        const o = offTile(x - lx, z - lz);
        d = Math.min(d, o);
        sum += Math.exp(-o * 3.2);
      }
      near[j * size + i] = d;
      round[j * size + i] = sum > 0 ? Math.min(FAR, -Math.log(sum) / 3.2) : FAR;
    }
  }
  return { size, reach, near, round };
}

// ---- the sheet ----------------------------------------------------------------------------
export function createOcean(world) {
  const tex = new THREE.DataTexture(ripples(), RIPPLE, RIPPLE, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const u = {
    uTime: { value: 0 }, uRipple: { value: tex }, uCoast: { value: null }, uReach: { value: 1 },
    uDrift: { value: [0, 1, 2, 3].map(() => new THREE.Vector2()) },
    uRoll: { value: 0 }, uRough: { value: 0 }, uSky: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color('#0b4f78') }, uMid: { value: new THREE.Color('#1580a0') },
    uShallow: { value: new THREE.Color('#45bdb8') }, uSand: { value: new THREE.Color('#a9dcc0') },
  };
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.34, metalness: 0 });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uTime;\nuniform float uRough;\nvarying vec2 vSea;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSea = position.xz;
      float x = position.x, z = position.z;
      transformed.y += (0.045 * sin(x * 0.9 + uTime * 0.8) + 0.035 * cos(z * 1.1 + uTime * 0.6) + 0.02 * sin((x + z) * 2.1 + uTime * 1.7)) * (0.8 + 0.2 * uRough);`);
    sh.fragmentShader = `
      uniform sampler2D uRipple, uCoast;
      uniform vec2 uDrift[4];
      uniform float uReach, uRoll, uRough;
      uniform vec3 uDeep, uMid, uShallow, uSand, uSky;
      varying vec2 vSea;
      vec4 seaA, seaB, seaC, seaD;
      float seaFoam, swell;
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      // the same ripples over and over, at four sizes, each drifting its own way
      seaA = texture2D(uRipple, vSea * 0.115 + uDrift[0]) * 2.0 - 1.0;
      seaB = texture2D(uRipple, vec2(vSea.x * 0.8 - vSea.y * 0.6, vSea.x * 0.6 + vSea.y * 0.8) * 0.31 + uDrift[1]) * 2.0 - 1.0;
      seaC = texture2D(uRipple, vec2(vSea.x * 0.6 + vSea.y * 0.8, vSea.y * 0.6 - vSea.x * 0.8) * 0.047 + uDrift[2]) * 2.0 - 1.0;
      seaD = texture2D(uRipple, vec2(vSea.x * 0.28 - vSea.y * 0.96, vSea.x * 0.96 + vSea.y * 0.28) * 0.9 + uDrift[3]) * 2.0 - 1.0;
      vec2 coast = texture2D(uCoast, vSea / uReach * 0.5 + 0.5).rg;
      float off = coast.r, depth = coast.g + seaC.a * 0.16 + seaA.a * 0.05;
      // the color of the water by how deep it is, in broad uneven patches further out
      vec3 water = mix(uMid, uDeep, smoothstep(0.75, 2.7, depth + seaC.b * 0.9));
      water = mix(uShallow, water, smoothstep(0.1, 1.15, depth));
      water = mix(uSand, water, smoothstep(-0.12, 0.3, depth));
      // light comes through the crests and leaves the troughs
      swell = seaA.b * 0.6 + seaB.b * 0.4;
      water *= 1.0 + swell * 0.42;
      water = mix(water, uShallow, smoothstep(0.3, 0.75, swell) * 0.22);
      // waves rolling in: lines that follow the coast, thinning out to nothing at sea
      float ragged = seaB.a * 0.5 + seaA.a * 0.5;
      float wave = fract(off * 2.3 + ragged * 0.16 + uRoll);
      float reachIn = 1.0 - smoothstep(0.08, 0.95 + uRough * 0.35, off);
      float line = smoothstep(0.62, 0.93, wave) * (1.0 - smoothstep(0.95, 1.0, wave));
      seaFoam = line * reachIn * smoothstep(-0.35, 0.45, ragged + reachIn * 0.5 - 0.15) * 0.85;
      // and the wash along the sand, breathing in and out
      float wash = 0.085 + 0.045 * sin(uRoll * 6.2832 + seaC.a * 5.0) + ragged * 0.05;
      seaFoam = max(seaFoam, (1.0 - smoothstep(wash - 0.035, wash + 0.03, off)) * 0.92);
      seaFoam = max(seaFoam, (1.0 - smoothstep(wash, wash + 0.16, off)) * smoothstep(0.0, 0.5, ragged) * 0.5);
      // white horses, more of them in the rain
      seaFoam = max(seaFoam, smoothstep(0.66 - uRough * 0.2, 0.95, swell + seaC.b * 0.22) * smoothstep(-0.1, 0.5, seaB.a) * (0.3 + uRough * 0.4));
      // up close the foam is lace, with water showing through where it thins
      seaFoam = clamp(seaFoam * (0.72 + 0.5 * smoothstep(-0.35, 0.5, seaD.b + seaD.a * 0.5)) - (1.0 - seaFoam) * smoothstep(0.1, -0.5, seaD.b) * 0.3, 0.0, 1.0);
      diffuseColor.rgb = mix(water, vec3(0.93, 0.97, 0.98), seaFoam);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor + uRough * 0.15, 0.9, seaFoam);')
      .replace('#include <normal_fragment_maps>', `
      vec2 slope = (seaA.rg * 0.62 + seaB.rg * 0.5 + seaC.rg * 0.3 + seaD.rg * 0.28) * (0.42 + uRough * 0.22) * (1.0 - seaFoam * 0.6);
      normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x, 1.0, -slope.y)), 0.0)).xyz);`)
      // the sun sparkles on the crests; it doesn't lie across the water in one white sheet
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      vec3 shine = reflectedLight.directSpecular;
      reflectedLight.directSpecular = shine * (0.1 + 0.5 * smoothstep(0.35, 0.8, swell + seaD.b * 0.4)) / (1.0 + dot(shine, vec3(0.33)) * 0.35);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // the sky in the water, seen at a slant
      float slant = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      totalEmissiveRadiance += uSky * (0.012 + 0.5 * pow(slant, 4.0)) * (1.0 - seaFoam);`);
  };

  let coast = null;
  function setCoast(land) {
    const m = coastMap(land), data = new Uint16Array(m.size * m.size * 2);
    for (let i = 0; i < m.size * m.size; i++) {
      data[i * 2] = THREE.DataUtils.toHalfFloat(m.near[i]);
      data[i * 2 + 1] = THREE.DataUtils.toHalfFloat(m.round[i]);
    }
    const old = coast;
    coast = new THREE.DataTexture(data, m.size, m.size, THREE.RGFormat, THREE.HalfFloatType);
    coast.magFilter = coast.minFilter = THREE.LinearFilter;
    coast.needsUpdate = true;
    u.uCoast.value = coast;
    u.uReach.value = m.reach;
    if (old) old.dispose();
  }

  // the ripples drift slower than the swell; rough: 0 on a fair day to 1 in the rain
  let roll = 0, last = 0;
  const way = [[0.0085, 0.005], [-0.012, 0.016], [0.0022, -0.0035], [0.03, -0.022]], at = way.map(() => [0, 0]);
  function frame(t, rough) {
    const dt = Math.max(0, Math.min(0.1, t - last));
    last = t;
    u.uTime.value = t;
    u.uRough.value = rough;
    roll = (roll + dt * (0.115 + rough * 0.05)) % 1;
    u.uRoll.value = roll;
    way.forEach(([x, z], i) => {
      at[i] = [(at[i][0] + x * dt * (1 + rough * 0.7)) % 1, (at[i][1] + z * dt * (1 + rough * 0.7)) % 1];
      u.uDrift.value[i].set(...at[i]);
    });
    u.uSky.value.copy(world.sky.color).multiplyScalar(world.sky.intensity * 0.55);
  }
  return { material, setCoast, frame };
}
