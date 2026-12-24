// Westbound — sparks, embers and fireworks. All of them are one cloud of glowing points that
// the graphics chip moves by itself: a spark is written down once, when it's born, so a sky
// full of fireworks costs the tablet a single draw call.
import * as THREE from '../vendor/three.module.min.js';

const MAX = 8000;

export function createSparks(world) {
  const geo = new THREE.BufferGeometry();
  const attr = (name, n) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const pos = attr('position', 3), vel = attr('vel', 3), tint = attr('tint', 3);
  const when = attr('time', 4);   // born, how long it lives, how far behind its own head it trails, twinkle
  const how = attr('how', 3);     // size, gravity, drag
  const uniforms = { uTime: { value: 0 }, uSize: { value: 600 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 vel, tint, how; attribute vec4 time;
      uniform float uTime, uSize; varying vec3 vTint; varying float vGlow;
      void main() {
        float age = uTime - time.x - time.z;
        float a = age / time.y;
        vGlow = 0.0; gl_PointSize = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        if (age < 0.0 || a >= 1.0 || time.y <= 0.0) return;
        float k = max(how.z, 0.001);
        vec3 p = position + vel * (1.0 - exp(-k * age)) / k - vec3(0.0, how.y * age * age * 0.5 / (1.0 + k * age * 0.5), 0.0);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tail = 1.0 - time.z * 2.4;                       // a trail thins toward its end
        gl_PointSize = max(1.5, how.x * (1.0 - a * 0.55) * max(0.35, tail) * uSize / -mv.z);
        vGlow = (1.0 - a * a) * max(0.15, tail);
        if (time.w > 0.0) vGlow *= 0.55 + 0.45 * sin(uTime * 31.0 + time.w * 40.0);
        vTint = mix(vec3(1.0, 0.97, 0.88), tint, smoothstep(0.0, 0.12, a + time.z * 0.5)); // white hot at first
      }`,
    fragmentShader: `
      varying vec3 vTint; varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(0.55, 0.0, d), halo = smoothstep(1.0, 0.0, d);
        gl_FragColor = vec4(mix(vTint, vec3(1.0), core * core * 0.18), min(1.0, core * 1.1 + halo * halo * 0.45) * vGlow);
      }`,
  });
  const cloud = new THREE.Points(geo, mat);
  cloud.frustumCulled = false;
  cloud.renderOrder = 6;
  cloud.visible = false;
  world.scene.add(cloud);

  let next = 0, until = 0;
  const c = new THREE.Color();
  // one spark. o: life, size, g(ravity), drag, wait, tail (how many points follow it), twinkle
  function one(p, v, color, o = {}) {
    const { life = 0.9, size = 0.07, g = 1.6, drag = 1.2, wait = 0, tail = 0, twinkle = 0 } = o;
    c.set(color); // (kept as it's written: the points skip the scene's own color handling)
    c.convertLinearToSRGB();
    for (let k = 0; k <= tail; k++) {
      const i = next;
      next = (next + 1) % MAX;
      pos.setXYZ(i, p.x, p.y, p.z); vel.setXYZ(i, v.x, v.y, v.z); tint.setXYZ(i, c.r, c.g, c.b);
      when.setXYZW(i, world.time + wait, life, k * 0.028, twinkle ? Math.random() + 0.01 : 0);
      how.setXYZ(i, size, g, drag);
    }
    for (const a of [pos, vel, tint, when, how]) a.needsUpdate = true;
    until = Math.max(until, world.time + wait + life + tail * 0.028);
  }

  const v = new THREE.Vector3();
  // a little fountain of glitter
  function glitter(at, color = '#ffd86b', n = 8, o = {}) {
    const { up = 0.9, wide = 0.45 } = o;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = wide * (0.4 + Math.random() * 0.6);
      one(at, v.set(Math.cos(a) * r, up * (0.6 + Math.random() * 0.7), Math.sin(a) * r), color, Object.assign({ life: 0.6 + Math.random() * 0.5, size: 0.045 + Math.random() * 0.03, twinkle: 1 }, o));
    }
  }
  // sparks knocked out of metal or stone
  function strike(at, n = 7, color = '#ffd9a0') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 0.9;
      one(at, v.set(Math.cos(a) * r, 0.5 + Math.random() * 1.1, Math.sin(a) * r), color, { life: 0.25 + Math.random() * 0.25, size: 0.035, g: 4, tail: 2 });
    }
  }
  // a firework going off. kind: peony (a round flower), ring, willow (long golden rain)
  function burst(at, colors, kind = 'peony') {
    const n = { peony: 84, ring: 48, willow: 60 }[kind];
    const lean = new THREE.Euler(Math.random() * 1.2 - 0.6, 0, Math.random() * 1.2 - 0.6);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996;
      if (kind === 'ring') v.set(Math.cos((i / n) * Math.PI * 2), 0, Math.sin((i / n) * Math.PI * 2)).applyEuler(lean).multiplyScalar(3.6);
      else {
        const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y);
        v.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar((kind === 'willow' ? 2.7 : 3.9) * (kind === 'peony' && i % 3 === 0 ? 0.55 : 1) * (0.93 + Math.random() * 0.14) * 1.2);
      }
      const color = kind === 'willow' ? '#ffc861' : kind === 'peony' && i % 3 === 0 ? colors[1] : colors[0];
      one(at, v, color, kind === 'willow' ? { life: 2.3 + Math.random() * 0.5, size: 0.2, g: 0.9, drag: 1.5, tail: 13 } : { life: 1.25 + Math.random() * 0.35, size: 0.27, g: 0.8, drag: 1.9, tail: 9 });
    }
    one(at, v.set(0, 0, 0), '#ffffff', { life: 0.16, size: 1.7, g: 0 }); // the flash
    if (kind !== 'willow') for (let i = 0; i < 22; i++) { // and a crackle after it
      const a = Math.random() * 7, y = Math.random() * 2 - 1;
      one(at, v.set(Math.cos(a) * 3, y * 3, Math.sin(a) * 3), '#fff2c4', { wait: 0.55, life: 0.7, size: 0.1, g: 0.8, drag: 2.4, twinkle: 1 });
    }
  }

  world.onFrame((t) => {
    cloud.visible = t < until;
    if (!cloud.visible) return;
    world.wake(0.2);
    uniforms.uTime.value = t;
    uniforms.uSize.value = world.renderer.domElement.height / (2 * Math.tan((world.camera.fov * Math.PI) / 360));
  });
  return { one, glitter, strike, burst };
}
