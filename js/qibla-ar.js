/**
 * The 3D Qibla line drawn over the camera picture.
 * World axes: +X east, +Y up, -Z north. The camera sits at the origin, EYE metres above the ground.
 * The math needs no browser, so it is tested in Node.
 */
const EYE = 1.5;
const FAR_END = 14; // metres from the user to the Kaaba marker
const GOLD = 0xf0bf55;
const BLUE = 0x1a73e8; // the line, clear against floors, walls and sky
const GREEN = 0x1e9e4a;
const RAD = Math.PI / 180;

/** Where the back camera looks, from the deviceorientation angles (degrees) */
export function orientationQuaternion(THREE, { alpha, beta, gamma }, screenAngle = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(beta * RAD, alpha * RAD, -gamma * RAD, 'YXZ'));
  q.multiply(new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)); // out of the back, not the top
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -screenAngle * RAD));
}

/**
 * Compass heading the user faces. The camera's direction and the top of the screen are added,
 * so it holds both upright and flat; null when the phone is tipped back towards the ceiling.
 */
export function lookHeading(THREE, quaternion) {
  const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion)
    .add(new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion));
  if (Math.hypot(ahead.x, ahead.z) < 0.3) return null;
  return (Math.atan2(ahead.x, -ahead.z) / RAD + 360) % 360;
}

/** A point on the ground, `distance` metres towards the compass bearing */
export function groundPoint(THREE, bearing, distance) {
  return new THREE.Vector3(Math.sin(bearing * RAD) * distance, -EYE, -Math.cos(bearing * RAD) * distance);
}

export function createQiblaScene(THREE, canvas, bearing) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(63, 3 / 4, 0.1, 100);

  // built pointing north, then turned to the Qibla
  const path = new THREE.Group();
  path.rotation.y = -bearing * RAD;
  scene.add(path);

  const paint = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  const line = paint(BLUE);
  const white = paint(0xffffff);

  // from under the user's feet to the Kaaba, so it shows even when the phone looks down
  const strip = (width, material, lift) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, FAR_END), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, -EYE + lift, -FAR_END / 2);
    path.add(mesh);
  };
  strip(0.72, white, 0);
  strip(0.56, line, 0.01);

  // white arrow heads that travel towards the Kaaba
  const arrow = new THREE.BufferGeometry().setFromPoints([
    [0, -0.3], [0.22, 0], [0.22, 0.2], [0, -0.1], [-0.22, 0.2], [-0.22, 0]
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  arrow.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  const arrows = Array.from({ length: 10 }, () => {
    const mesh = new THREE.Mesh(arrow, white);
    mesh.position.y = -EYE + 0.02;
    path.add(mesh);
    return mesh;
  });

  const kaaba = new THREE.Group();
  // each face has its own shade, so the corners read as a solid without any lamps
  const block = (w, h, d, [front, side, top], x, y, z) => {
    const faces = [side, side, top, side, front, front].map(paint);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), faces);
    mesh.position.set(x, y, z);
    kaaba.add(mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: GOLD }));
    edges.position.copy(mesh.position);
    kaaba.add(edges);
  };
  const gold = [GOLD, 0xb9882c, 0xffdc8a];
  block(2.2, 2.4, 2.2, [0x2a3035, 0x0e1113, 0x47525a], 0, 1.2, 0);
  block(2.28, 0.24, 2.28, gold, 0, 1.85, 0);
  block(0.5, 0.95, 0.08, gold, 0.4, 0.6, 1.12); // the door
  kaaba.position.set(0, -EYE, -FAR_END);
  path.add(kaaba);

  return {
    render(quaternion, aligned, timeMs) {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const size = renderer.getSize(new THREE.Vector2());
      if (size.x !== w || size.y !== h) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      line.color.setHex(aligned ? GREEN : BLUE);
      arrows.forEach((mesh, i) => {
        mesh.position.z = -(0.8 + ((i * 1.2 + timeMs * 0.0016) % (10 * 1.2)));
      });
      kaaba.rotation.y = timeMs * 0.0006; // turns slowly, showing its sides
      camera.quaternion.copy(quaternion);
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((node) => {
        node.geometry?.dispose();
        [node.material].flat().forEach((material) => material?.dispose());
      });
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
