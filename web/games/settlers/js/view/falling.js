// Settlers — rain and snow. Every drop and flake is moved by the graphics chip alone, from
// where it starts and the time, so a downpour costs the tablet two draw calls.
import * as THREE from '../vendor/three.module.min.js';
import { SEA_Y } from './world.js';

const HIGH = 6.5;                 // the sky: how far above the sea it starts
const DROPS = 2600, RINGS = 420, FLAKES = 1500;

// the weather fills a box round the middle of the view. A drop keeps its place on the board
// while the view slides about: it only wraps round at the sides
const WRAP = `
  uniform float uTime, uAmount, uBox; uniform vec2 uMid;
  vec2 around(vec2 p) { return mod(p - uMid + uBox * 0.5, uBox) - uBox * 0.5 + uMid; }
  float edge(vec2 p) { vec2 d = abs(p - uMid) / (uBox * 0.5); return 1.0 - smoothstep(0.8, 1.0, max(d.x, d.y)); }`;

export function createFalling(world) {
  const shared = { uTime: { value: 0 }, uBox: { value: 20 }, uMid: { value: new THREE.Vector2() }, uTint: { value: world.dim }, uPixel: { value: 0.001 } };
  const scatter = (n, size) => { const a = new Float32Array(n * size); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
  const make = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({
    uniforms: Object.assign({ uAmount: { value: 0 } }, shared), transparent: true, depthWrite: false, vertexShader: WRAP + vertexShader, fragmentShader: `uniform vec3 uTint; ${fragmentShader}`,
  });
  const quads = (n) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('luck', new THREE.InstancedBufferAttribute(scatter(n, 4), 4));
    g.instanceCount = n;
    return g;
  };
  const add = (o, order) => { o.frustumCulled = false; o.renderOrder = order; o.visible = false; world.scene.add(o); return o; };

  // rain: thin streaks, slanting a little in the wind
  const rain = add(new THREE.Mesh(quads(DROPS), make(`
    attribute vec4 luck; uniform float uPixel; varying float vShow, vAlong, vAcross;
    void main() {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vShow = 0.0; vAlong = position.y; vAcross = position.x;
      if (luck.w > uAmount) return;
      float speed = 8.5 + luck.w * 2.5, fell = mod(uTime * speed + luck.y * ${HIGH.toFixed(1)}, ${HIGH.toFixed(1)});
      vec3 way = vec3(0.17, -1.0, 0.09);
      vec3 p = vec3(luck.x * uBox, ${HIGH.toFixed(1)} + ${SEA_Y.toFixed(2)}, luck.z * uBox) + way * fell;
      p.xz = around(p.xz);
      vec3 a = (viewMatrix * vec4(p, 1.0)).xyz, b = (viewMatrix * vec4(p - way * 0.42, 1.0)).xyz;
      vec3 out_ = normalize(cross(b - a, a) + vec3(1e-5, 0.0, 0.0));
      vec3 v = mix(a, b, position.y) + out_ * position.x * max(0.007, -a.z * uPixel * 1.1);
      gl_Position = projectionMatrix * vec4(v, 1.0);
      vShow = edge(p.xz) * smoothstep(1.2, 3.0, -a.z); // none right in front of the glass
    }`, `
    varying float vShow, vAlong, vAcross;
    void main() { gl_FragColor = vec4(uTint * vec3(0.84, 0.92, 1.0), vShow * 0.75 * (1.0 - vAlong) * (1.0 - vAcross * vAcross * 0.6)); }`)), 7);
  rain.material.side = THREE.DoubleSide;
  // and a ring on the sea wherever a drop goes in
  const rings = add(new THREE.Mesh(quads(RINGS), make(`
    attribute vec4 luck; varying vec2 vAt; varying float vAge, vShow;
    void main() {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAt = vec2(position.x, position.y * 2.0 - 1.0); vAge = 0.0; vShow = 0.0;
      if (luck.w > uAmount) return;
      float n = uTime / 0.8 + luck.y * 50.0, turn = floor(n);
      vAge = fract(n);
      vec2 at = around(fract(luck.xz + vec2(turn * 0.618, turn * 0.414)) * uBox);
      vShow = edge(at);
      gl_Position = projectionMatrix * viewMatrix * vec4(at.x + vAt.x * 0.18 * vAge, ${(SEA_Y + 0.1).toFixed(2)}, at.y + vAt.y * 0.18 * vAge, 1.0);
    }`, `
    varying vec2 vAt; varying float vAge, vShow;
    void main() {
      float r = length(vAt), line = smoothstep(0.55, 0.85, r) * smoothstep(1.0, 0.9, r);
      gl_FragColor = vec4(uTint * vec3(0.86, 0.95, 1.0), line * (1.0 - vAge) * 0.7 * vShow);
    }`)), 2);
  rings.material.side = THREE.DoubleSide;

  // snow: soft flakes that wander on their way down
  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute('position', new THREE.BufferAttribute(scatter(FLAKES, 3), 3));
  flakes.setAttribute('luck', new THREE.BufferAttribute(scatter(FLAKES, 4), 4));
  const snow = add(new THREE.Points(flakes, make(`
    attribute vec4 luck; uniform float uPixel; varying float vShow;
    void main() {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vShow = 0.0;
      if (luck.w > uAmount) return;
      float fell = mod(uTime * (0.42 + luck.x * 0.3) + position.y * ${HIGH.toFixed(1)}, ${HIGH.toFixed(1)});
      vec3 p = vec3(position.x * uBox, ${HIGH.toFixed(1)} + ${SEA_Y.toFixed(2)} - fell, position.z * uBox);
      p.xz += vec2(0.22, 0.1) * fell + 0.16 * vec2(sin(uTime * (0.7 + luck.y) + luck.z * 40.0), cos(uTime * (0.6 + luck.z) + luck.y * 40.0));
      p.xz = around(p.xz);
      vec4 mv = viewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((0.035 + luck.y * 0.035) / (-mv.z * uPixel), 1.5, 26.0);
      vShow = edge(p.xz) * smoothstep(1.2, 3.0, -mv.z) * min(1.0, fell * 2.0);
    }`, `
    varying float vShow;
    void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uTint, vShow * 0.85 * smoothstep(1.0, 0.25, d)); }`)), 7);

  const look = new THREE.Vector3();
  world.onFrame((t) => {
    if (!rain.visible && !snow.visible) return;
    shared.uTime.value = t;
    // the middle of the view, on the board
    const cam = world.camera, d = cam.getWorldDirection(look), k = d.y < -0.05 ? cam.position.y / -d.y : 0;
    shared.uMid.value.set(cam.position.x + d.x * k, cam.position.z + d.z * k);
    shared.uPixel.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / world.renderer.domElement.height;
  });
  // how hard it rains and snows, 0 to 1. High graphics gets all of it, Low half
  function set(wet, white, fine) {
    const most = fine ? 1 : 0.5;
    rain.material.uniforms.uAmount.value = rings.material.uniforms.uAmount.value = wet * most;
    snow.material.uniforms.uAmount.value = white * most;
    rain.visible = rings.visible = wet > 0.005;
    snow.visible = white > 0.005;
    shared.uBox.value = 20 * Math.max(1, world.scale);
  }
  return { set };
}
