'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const view = (f) => import(pathToFileURL(path.join(__dirname, '../../web/games/settlers/js/view', f)).href);

test('the Blender models are whole, stand on the ground and stay light enough for the tablet', async () => {
  const models = {};
  for (const f of ['forest', 'mountains', 'hills', 'fields', 'pasture', 'desert', 'gold', 'lake', 'seagull', 'voyage']) Object.assign(models, (await view(`models/${f}.js`)).default);
  const { sprout, plant } = await view('models.js');
  const THREE = await view('../vendor/three.module.min.js');
  for (const name of Object.keys(models)) {
    const group = new THREE.Group();
    group.add(sprout(name), sprout(name));
    const [mesh] = plant(group);
    assert.equal(mesh.count, 2);
    const { position, normal, color } = mesh.geometry.attributes, index = mesh.geometry.index;
    assert.equal(normal.count, position.count, name);
    assert.equal(color.count, position.count, name);
    assert.ok(Math.max(...index.array) < position.count, name);
    assert.ok(index.count / 3 <= 2100, `${name} has ${index.count / 3} triangles`);
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    if (name === 'carp' || name === 'sails' || name === 'sheepHead' || name === 'tumbleweed' || name.startsWith('gull')) { assert.ok(Math.abs(min.y + max.y) < 0.02 && max.y < 0.25, name); continue; } // turn about a hub, a neck or their middle
    assert.ok(min.y > -0.05 && max.y > 0.01 && max.y < 0.65, name);
  }
});

test('planting swaps every stand-in for one mesh per model and leaves the rest alone', async () => {
  const { sprout, plant } = await view('models.js');
  const THREE = await view('../vendor/three.module.min.js');
  const group = new THREE.Group(), other = new THREE.Object3D();
  const tree = sprout('pineTall');
  tree.position.set(0.3, 0.1, -0.2);
  group.add(tree, other, sprout('fern'), sprout('pineTall'));
  const made = plant(group);
  assert.equal(made.length, 2);
  assert.deepEqual(group.children, [other, ...made]);
  const m = new THREE.Matrix4();
  made[0].getMatrixAt(0, m);
  assert.ok(new THREE.Vector3().setFromMatrixPosition(m).distanceTo(tree.position) < 1e-6);
});

test('hills settle into the ground: a gentle swell, level at the edges, the token and the river', async () => {
  const { sprout, settle } = await view('models.js');
  const THREE = await view('../vendor/three.module.min.js');
  const group = new THREE.Group(), hill = sprout('hillBig'), bush = sprout('dryBush');
  hill.position.set(0, 0.17, -0.55);
  bush.position.set(0.24, 0.17, -0.5);
  group.add(hill, bush);
  const river = (x) => Math.abs(x + 0.3);
  const [hills, ground] = settle(group, 0.17, new THREE.MeshBasicMaterial(), { slab: 0.86, token: 0.33, dry: river });
  assert.ok(!group.children.includes(hill) && group.children.includes(bush));
  assert.ok(bush.position.y > 0.175, 'what stands on the swell is lifted');
  const g = ground.geometry.attributes.position, side = 0.86 * Math.cos(Math.PI / 6);
  let most = 0;
  for (let i = 0; i < g.count; i++) {
    const x = g.getX(i), z = g.getZ(i), h = g.getY(i) - 0.172;
    most = Math.max(most, h);
    if (Math.hypot(x, z) < 0.33 || Math.abs(x) > side - 1e-3 || river(x) < 0.09) assert.ok(Math.abs(h) < 1e-4, `${x},${z}`);
  }
  assert.ok(most > 0.03 && most < 0.09);
  const p = hills.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    assert.ok(Math.abs(p.getX(i)) <= side && Math.hypot(p.getX(i), p.getZ(i)) >= 0.33);
  }
  assert.deepEqual(settle(new THREE.Group(), 0, null, {}), []);
});

const raider = (a) => [Math.cos(Math.PI + a) * 0.49, Math.sin(Math.PI + a) * 0.49];
const SPOTS = [[0.45, 0], raider(0.36), raider(-0.36), [0.06, 0.52]];

test('the desert has dunes, but lies level where the robber, raiders and merchant stand', async () => {
  const { dune } = await view('dunes.js');
  for (const v of [0, 1, 2, 3]) {
    const lie = dune(v);
    let top = 0;
    for (let x = -0.7; x < 0.7; x += 0.02) for (let z = -0.7; z < 0.7; z += 0.02) top = Math.max(top, lie(x, z));
    assert.ok(top > 0.06 && top < 0.13, `dunes ${top}`);
    for (const [x, z] of SPOTS) assert.ok(lie(x, z) < 0.002, `${v}: ${x},${z}`);
  }
});

test('the lake and the gold creek keep clear of where the robber and raiders stand', async () => {
  const { banks, diggings, offcreek, offshore } = await view('water.js');
  for (const v of [0, 1, 2, 3]) {
    for (const [x, z] of SPOTS) assert.ok(offcreek(x, z, v) > 0.04, `creek ${v}: ${x},${z}`);
    for (const [x, z] of SPOTS.slice(0, 3)) assert.ok(offshore(x, z, v) > 0.04, `lake ${v}: ${x},${z}`);
    let bank = 0, floor = 0;
    for (let x = -0.7; x < 0.7; x += 0.02) {
      for (let z = -0.7; z < 0.7; z += 0.02) {
        if (offshore(x, z, v) <= 0) assert.equal(banks(v)(x, z), 0);
        if (offcreek(x, z, v) <= 0) assert.equal(diggings(v)(x, z), 0);
        bank = Math.max(bank, banks(v)(x, z)); floor = Math.max(floor, diggings(v)(x, z));
      }
    }
    assert.ok(bank > 0.015 && bank < 0.06 && floor > 0.015 && floor < 0.06, `${bank} ${floor}`);
  }
});

test('the sea knows how far it is to the nearest coast', async () => {
  const { coastMap, offTile, ripples } = await view('ocean.js');
  assert.ok(offTile(0, 0) < 0 && offTile(0.9, 0) < 0 && offTile(0, 1.05) < 0, 'on land');
  assert.ok(Math.abs(offTile(0, 2.06) - 1) < 1e-6 && Math.abs(offTile(-1.06 * 0.8660254 - 0.5, 0) - 0.5) < 1e-6);
  const map = coastMap([[0, 0], [1.732, 0]], 80);
  const at = (x, z) => map.near[Math.floor((z / map.reach * 0.5 + 0.5) * 80) * 80 + Math.floor((x / map.reach * 0.5 + 0.5) * 80)];
  assert.ok(at(0.86, 0) < 0 && at(1.7, 0) < 0, 'no water between neighbors');
  assert.ok(Math.abs(at(-2.5, 0) - 1.58) < 0.15);
  assert.equal(map.near[0], 3);
  assert.equal(ripples(16).length, 16 * 16 * 4);
});

test('gulls stay over the board, clear of the peaks, and never jump', async () => {
  const { gullPath } = await view('sealife.js');
  for (let i = 0; i < 5; i++) {
    for (let t = 0; t < 600; t += 0.5) {
      const a = gullPath(i, t), b = gullPath(i, t + 0.5);
      assert.ok(a[1] > 1.6 && a[1] < 3.6 && Math.hypot(a[0], a[2]) < 8);
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.75);
    }
  }
});
