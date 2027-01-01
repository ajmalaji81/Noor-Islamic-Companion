/**
 * The 3D Qibla line drawn over the camera picture.
 * World axes: +X east, +Y up, -Z north. The camera sits at the origin, EYE metres above the ground.
 * The math needs no browser, so it is tested in Node.
 */
const EYE = 1.5;
const FAR_END = 14; // metres from the user to the Kaaba marker
const GOLD = 0xf0bf55;
const GREEN = 0x2fd38a;
const RAD = Math.PI / 180;

/** Where the back camera looks, from the deviceorientation angles (degrees) */
export function orientationQuaternion(THREE, { alpha, beta, gamma }, screenAngle = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(beta * RAD, alpha * RAD, -gamma * RAD, 'YXZ'));
  q.multiply(new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)); // out of the back, not the top
  return q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -screenAngle * RAD));
}

/** Compass heading of the camera, or null when it points too far at the floor or sky */
export function lookHeading(THREE, quaternion) {
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion);
  if (Math.hypot(f.x, f.z) < 0.3) return null;
  return (Math.atan2(f.x, -f.z) / RAD + 360) % 360;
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

  const paint = (color, opacity = 1) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, side: THREE.DoubleSide, depthWrite: opacity === 1
  });
  const glow = paint(GOLD, 0.35);
  const solid = paint(GOLD);

  const strip = (width, material, lift) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, FAR_END - 0.8), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, -EYE + lift, -(FAR_END + 0.8) / 2);
    path.add(mesh);
  };
  strip(0.5, glow, 0);
  strip(0.09, solid, 0.01);

  // arrow heads that travel towards the Kaaba
  const arrow = new THREE.BufferGeometry().setFromPoints([
    [0, -0.4], [0.34, 0.05], [0.34, 0.3], [0, -0.1], [-0.34, 0.3], [-0.34, 0.05]
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  arrow.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  const arrows = Array.from({ length: 7 }, () => {
    const mesh = new THREE.Mesh(arrow, solid);
    mesh.position.y = -EYE + 0.03;
    path.add(mesh);
    return mesh;
  });

  const kaaba = new THREE.Group();
  const block = (w, h, d, color, y) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint(color));
    mesh.position.y = y;
    kaaba.add(mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: GOLD }));
    edges.position.y = y;
    kaaba.add(edges);
  };
  block(1.5, 1.6, 1.5, 0x14181a, 0.8);
  block(1.56, 0.16, 1.56, GOLD, 1.25);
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
      solid.color.setHex(aligned ? GREEN : GOLD);
      glow.color.setHex(aligned ? GREEN : GOLD);
      arrows.forEach((mesh, i) => {
        mesh.position.z = -(1.5 + ((i * 1.6 + timeMs * 0.0016) % (7 * 1.6)));
      });
      camera.quaternion.copy(quaternion);
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((node) => {
        node.geometry?.dispose();
        node.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}
