'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const view = (f) => import(pathToFileURL(path.join(__dirname, '../../web/games/settlers/js/view', f)).href);

test('the Blender models are whole, stand on the ground and stay light enough for the tablet', async () => {
  const models = {};
  for (const f of ['forest', 'mountains', 'hills']) Object.assign(models, (await view(`models/${f}.js`)).default);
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
    assert.ok(index.count / 3 <= 2000, `${name} has ${index.count / 3} triangles`);
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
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
