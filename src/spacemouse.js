import { Matrix4, Vector3, MathUtils } from 'three';

// 3DconnexionJS uses camera-to-world transforms, column-major, like Three.js.
// Only the central camera moves. StereoOutput derives both eyes from it.
export function navigationClient(viewer, active) {
  const { camera, controls } = viewer;
  const pointer = new Vector3(0, 0, -1);
  const writable = () => active() && viewer.navigation.mode === 'orbit';
  return {
    getViewMatrix() {
      camera.updateMatrixWorld();
      return camera.matrixWorld.toArray();
    },
    getPerspective: () => true,
    getViewRotatable: writable,
    getFov: () => MathUtils.degToRad(camera.getEffectiveFOV()),
    getViewFrustum() {
      const h = camera.near * Math.tan(this.getFov() / 2);
      const w = h * camera.aspect;
      return [-w, w, -h, h, camera.near, camera.far];
    },
    getModelExtents() {
      const box = viewer.sceneBounds;
      if (box) return [...box.min.toArray(), ...box.max.toArray()];
      const half = (viewer.normalizedSize || new Vector3(10, 10, 10)).clone().multiplyScalar(.5);
      return [...half.clone().negate().toArray(), ...half.toArray()];
    },
    getViewTarget: () => controls.target.toArray(),
    getSelectionEmpty: () => true,
    getPointerPosition: () => pointer.clone().unproject(camera).toArray(),
    trackPointer(event) {
      const r = event.currentTarget.getBoundingClientRect();
      if (r.width && r.height) pointer.set(2 * (event.clientX - r.left) / r.width - 1,
        1 - 2 * (event.clientY - r.top) / r.height, -1);
    },
    setViewMatrix(data) {
      if (!writable() || data?.length !== 16 || !Array.from(data).every(Number.isFinite)) return;
      const m = new Matrix4().fromArray(data);
      const x = new Vector3(), y = new Vector3(), z = new Vector3();
      m.extractBasis(x, y, z);
      if ([data[3], data[7], data[11], data[15] - 1, x.lengthSq() - 1,
        y.lengthSq() - 1, z.lengthSq() - 1, x.dot(y), x.dot(z), y.dot(z),
        m.determinant() - 1].some(v => !Number.isFinite(v) || Math.abs(v) > .001)) return;

      // Preserve the pivot depth on pans and adjust it on dolly movements.
      const next = new Vector3().setFromMatrixPosition(m);
      const depth = next.clone().sub(controls.target).dot(z);
      const distance = MathUtils.clamp(depth, controls.minDistance, controls.maxDistance);
      if (!Number.isFinite(distance)) return;
      controls.autoRotate = false;
      camera.position.copy(next);
      camera.quaternion.setFromRotationMatrix(m).normalize();
      camera.up.copy(y).normalize();
      controls.target.copy(next).addScaledVector(z, -distance);
      camera.updateMatrixWorld();
    },
    setFov(radians) {
      const degrees = MathUtils.radToDeg(radians);
      if (writable() && degrees >= 1 && degrees <= 175) {
        camera.fov = degrees;
        camera.updateProjectionMatrix();
      }
    },
    setTransaction() {}, // BrowsEye already renders continuously.
  };
}

const sdkPath = '/vendor/3dconnexion/3dconnexion.module.min.js';
const loadSDK = () => import(/* @vite-ignore */ sdkPath);

export function installSpaceMouse(viewer, button, status, load = loadSDK) {
  const canvas = viewer.renderer.domElement;
  const doc = canvas.ownerDocument;
  let current = null;
  const hint = text => { status.textContent = text; };
  function stop(message) {
    const old = current;
    current = null;
    clearTimeout(old?.timer);
    button.textContent = 'SpaceMouse verbinden';
    button.setAttribute('aria-pressed', 'false');
    hint(message);
    if (old?.driver) {
      try { old.driver.delete3dmouse(); } catch { old.driver.close(); }
    }
  }

  async function toggle() {
    if (current) return stop('Getrennt.');
    const session = current = { ready: false, moving: false, pending: false };
    const live = () => session === current;
    const focused = () => live() && session.ready && doc.hasFocus() && doc.activeElement === canvas;
    const client = navigationClient(viewer, focused);
    session.client = client;
    const fail = () => {
      if (live()) stop('3DxWare nicht erreichbar. Treiber und lokalen Dienst prüfen, dann erneut verbinden.');
    };
    button.textContent = 'Verbindung abbrechen';
    hint('Verbindung zum lokalen 3DxWare-Dienst …');
    session.timer = setTimeout(fail, 10000);
    let sdk;
    try { sdk = await load(); }
    catch {
      if (live()) stop('3DconnexionJS fehlt oder konnte nicht geladen werden. Siehe SPACEMOUSE.md.');
      return;
    }
    if (!live()) return;
    try {
      const driver = session.driver = new sdk._3Dconnexion(client);
      client.onConnect = () => {
        if (!live()) return driver.close();
        driver.create3dmouse(canvas, 'VIPTA BrowsEye');
      };
      client.onDisconnect = fail;
      client.on3dmouseCreated = () => {
        if (!live()) return driver.delete3dmouse();
        clearTimeout(session.timer);
        session.ready = true;
        button.textContent = 'SpaceMouse trennen';
        button.setAttribute('aria-pressed', 'true');
        canvas.focus({ preventScroll: true });
        driver.update3dcontroller({ frame: { timingSource: 1 } }).catch(fail);
      };
      client.onStartMotion = () => { session.moving = true; };
      client.onStopMotion = () => { session.moving = false; };
      session.frame = time => {
        const orbit = viewer.navigation.mode === 'orbit';
        const enabled = focused() && orbit;
        if (enabled !== session.enabled) {
          session.enabled = enabled;
          driver.update3dcontroller({ focus: enabled }).catch(fail);
        }
        const label = !orbit ? 'Pausiert · „Objekt erkunden“ wählen.' :
          !enabled ? '3DxWare verbunden · in die 3D-Ansicht klicken.' :
          session.moving ? 'SpaceMouse · Bewegung' : '3DxWare verbunden · Objekt erkunden';
        if (status.textContent !== label) hint(label);
        if (!enabled || !session.moving || session.pending) return;
        session.pending = true;
        driver.update3dcontroller({ frame: { time } }).then(() => { session.pending = false; }, fail);
      };
      if (!driver.connect()) fail();
    } catch { fail(); }
  }

  button.onclick = toggle;
  canvas.addEventListener('pointermove', e => current?.client.trackPointer(e));
  canvas.addEventListener('pointerdown', () => {
    if (current?.ready) canvas.focus({ preventScroll: true });
  });
  doc.defaultView.addEventListener('pagehide', () => stop('Getrennt.'));
  viewer.spaceMouseFrame = time => {
    if (current?.ready) current.frame(time);
  };
}
