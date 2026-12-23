'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const view = (f) => import(pathToFileURL(path.join(__dirname, '../../web/games/settlers/js/view', f)).href);

test('the Blender models are whole, stand on the ground and stay light enough for the tablet', async () => {
  const models = {};
  for (const f of ['forest', 'mountains', 'hills', 'fields', 'pasture', 'desert']) Object.assign(models, (await view(`models/${f}.js`)).default);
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
    if (name === 'sails' || name === 'sheepHead' || name === 'tumbleweed') { assert.ok(Math.abs(min.y + max.y) < 0.02 && max.y < 0.25, name); continue; } // turn about a hub, a neck or their middle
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

test('the desert has dunes, but lies level where the robber, raiders and merchant stand', async () => {
  const { dune } = await view('dunes.js');
  let top = 0;
  for (let x = -0.7; x < 0.7; x += 0.02) for (let z = -0.7; z < 0.7; z += 0.02) top = Math.max(top, dune(x, z));
  assert.ok(top > 0.06 && top < 0.13, `dunes ${top}`);
  const raider = (a) => [Math.cos(Math.PI + a) * 0.49, Math.sin(Math.PI + a) * 0.49];
  for (const [x, z] of [[0.45, 0], raider(0.36), raider(-0.36), [0.06, 0.52]]) assert.ok(dune(x, z) < 0.002, `${x},${z}`);
});
