import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3, Matrix4, PerspectiveCamera } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { navigationClient, installSpaceMouse } from '../src/spacemouse.js';

function setup() {
  const camera = new PerspectiveCamera(60, 2, 1, 200);
  camera.position.z = 10;
  const controls = new OrbitControls(camera);
  const doc = { hasFocus: () => true, defaultView: new EventTarget() };
  const domElement = Object.assign(new EventTarget(), {
    ownerDocument: doc, focus() { doc.activeElement = this; }
  });
  const viewer = { camera, controls, navigation: { mode: 'orbit' },
    normalizedSize: new Vector3(10, 4, 6), renderer: { domElement } };
  return { viewer, doc, client: navigationClient(viewer, () => true) };
}

test('SpaceMouse: three translations and three rotations survive OrbitControls', () => {
  for (const axis of ['X', 'Y', 'Z']) {
    for (const rotate of [true, false]) {
      const { viewer, client } = setup();
      const p = new Vector3(0, 0, 10);
      const m = new Matrix4();
      if (rotate) m['makeRotation' + axis](.32);
      else p[axis.toLowerCase()] += 2;
      m.setPosition(p);
      client.setViewMatrix(m.toArray());
      viewer.controls.update();
      client.getViewMatrix().forEach((v, i) => assert.ok(Math.abs(v - m.elements[i]) < 1e-6));
    }
  }
});

test('SpaceMouse: perspective, normalized model and streaming bounds', () => {
  const { viewer, client } = setup();
  assert.deepEqual(client.getModelExtents(), [-5,-2,-3,5,2,3]);
  viewer.sceneBounds = new Box3(new Vector3(1,2,3), new Vector3(4,5,6));
  assert.deepEqual(client.getModelExtents(), [1,2,3,4,5,6]);
  client.setFov(Math.PI / 2);
  assert.deepEqual(client.getViewFrustum().map(Math.round), [-2,2,-1,1,1,200]);
});

test('SpaceMouse: reject invalid poses, walk and flight', () => {
  const { viewer, client } = setup();
  const original = client.getViewMatrix();
  for (const data of [null, [], Array(16).fill(NaN), new Matrix4().makeScale(1,2,1).toArray(),
    new Matrix4().makeScale(-1,1,1).toArray()]) client.setViewMatrix(data);
  for (const mode of ['walk','fly']) {
    viewer.navigation.mode = mode;
    client.setViewMatrix(new Matrix4().toArray());
  }
  assert.deepEqual(client.getViewMatrix(), original);
});

test('SpaceMouse: focus, motion timing, disconnect and stale events', async () => {
  const { viewer, doc } = setup();
  const button = { setAttribute() {} }, status = {}, updates = [];
  let callbacks, removed = false;
  class Mock {
    constructor(c) { callbacks = c; }
    connect() { callbacks.onConnect(); return 1; }
    create3dmouse(canvas, name) {
      assert.equal(name, 'VIPTA BrowsEye');
      assert.equal(canvas, viewer.renderer.domElement);
      callbacks.on3dmouseCreated();
    }
    update3dcontroller(u) { updates.push(u); return Promise.resolve(); }
    delete3dmouse() { removed = true; }
  }
  installSpaceMouse(viewer, button, status, async () => ({ _3Dconnexion: Mock }));
  await button.onclick();
  callbacks.onStartMotion();
  viewer.spaceMouseFrame(42);
  assert.deepEqual(updates.at(-1), { frame: { time: 42 } });
  doc.activeElement = null;
  viewer.spaceMouseFrame(50);
  assert.deepEqual(updates.at(-1), { focus: false });
  callbacks.setViewMatrix(new Matrix4().toArray());
  assert.equal(viewer.camera.position.z, 10);
  viewer.renderer.domElement.focus();
  await button.onclick();
  assert.ok(removed);
  callbacks.setViewMatrix(new Matrix4().toArray());
  assert.equal(viewer.camera.position.z, 10);
});

test('SpaceMouse: missing SDK and unavailable service allow retry', async () => {
  const { viewer } = setup();
  const button = { setAttribute() {} }, status = {};
  let tries = 0;
  installSpaceMouse(viewer, button, status, async () => {
    if (!tries++) throw new Error('absent');
    return { _3Dconnexion: class { connect() { return 0; } delete3dmouse() {} } };
  });
  await button.onclick();
  assert.match(status.textContent, /3DconnexionJS fehlt/);
  await button.onclick();
  assert.match(status.textContent, /3DxWare nicht erreichbar/);
  assert.equal(button.textContent, 'SpaceMouse verbinden');
});
