// Run separately: this test substitutes the local driver transport in Node.
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { installSpaceMouse } from '../src/spacemouse.js';

globalThis.window = globalThis;
globalThis.document = { hasFocus: () => true, defaultView: new EventTarget() };
globalThis.location = { href: 'http://127.0.0.1:49377/' };
const sdk = await import('../public/vendor/3dconnexion/3dconnexion.module.min.js');
let receive, endpoint, discovery;
const sent = [], replies = [];
const session = {
  prefix() {}, close() {},
  subscribe(topic, listener) { receive = listener; },
  _send(reply) { replies.push(reply); },
  async call(method, resource, payload) {
    if (method === '3dx_rpc:create') return { connexion: 1, instance: 2 };
    if (method === '3dx_rpc:update') sent.push(payload);
  }
};
globalThis.XMLHttpRequest = class {
  open(method, url) { discovery = url; }
  setRequestHeader() {}
  send() {
    this.readyState = 4;
    this.status = 200;
    this.responseText = '{"port":8765}';
    this.onreadystatechange();
  }
};
globalThis.ab.connect = (url, connected) => { endpoint = url; connected(session); };
const canvas = Object.assign(new EventTarget(), {
  ownerDocument: document, focus() { document.activeElement = this; }
});
const viewer = { camera: new PerspectiveCamera(), navigation: { mode: 'orbit' },
  renderer: { domElement: canvas }, controls: { target: new Vector3(), minDistance: .05, maxDistance: 150 } };
const button = { setAttribute() {} };
installSpaceMouse(viewer, button, {}, async () => sdk);
await button.onclick();
await new Promise(resolve => setImmediate(resolve));
assert.equal(discovery, 'https://127.51.68.120:8181/3dconnexion/nlproxy');
assert.equal(endpoint, 'wss://127.51.68.120:8765');
function rpc(action, key, value) {
  receive('test', [globalThis.ab._MESSAGE_TYPEID_CALL, '1', 'self:' + action, null, key, value]);
  assert.equal(replies.at(-1)[0], globalThis.ab._MESSAGE_TYPEID_CALL_RESULT);
  return replies.at(-1)[2];
}
rpc('update', 'motion', true);
viewer.spaceMouseFrame(75);
assert.ok(sent.some(data => data.frame?.time === 75));
const matrix = new Matrix4().makeTranslation(3, 2, 8).toArray();
rpc('update', 'view.affine', matrix);
assert.deepEqual(rpc('read', 'view.affine'), matrix);
rpc('update', 'motion', false);
await button.onclick();
console.log('PASS: real 3DconnexionJS, simulated discovery, session, motion, frame and camera RPC');
