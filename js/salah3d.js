/**
 * 3D figure that performs the prayer. Joint positions come from the side-view POSES,
 * with a left/right spread added. The figure faces +X; its right side is +Z.
 * createFigure() needs no browser, so it is tested in Node.
 */
import { POSES, FLOOR, posePath, blendPose } from './salah.js';

// How far each elbow and hand sits from the centre line, and how far the head is turned
const SPREAD = {
  stand: { elbow: 0.31, hand: 0.3 },
  takbir: { elbow: 0.44, hand: 0.27 },
  folded: { elbow: 0.31, hand: 0.02 },
  ruku: { elbow: 0.25, hand: 0.13 },
  kneel: { elbow: 0.27, hand: 0.14 },
  sujud: { elbow: 0.42, hand: 0.3 },
  sit: { elbow: 0.27, hand: 0.13 }
};
const TURN = 75;

export function pose3d(name) {
  const salam = name === 'salam-right' ? 1 : name === 'salam-left' ? -1 : 0;
  const base = salam ? 'sit' : POSES[name] ? name : 'stand';
  return { ...POSES[base], elbowZ: SPREAD[base].elbow, handZ: SPREAD[base].hand, turn: salam * TURN };
}

export const toWorld = ([x, y]) => [(x - 150) / 100, (FLOOR - y) / 100];

const LOOKS = {
  girl: { robe: 0x1c856f, cover: 0xd9728f, trim: 0xe0b660 },
  boy: { robe: 0xd8c49a, cover: 0xffffff, trim: 0x0f5c4d }
};

export function createFigure(THREE, who) {
  const look = LOOKS[who] || LOOKS.girl;
  const material = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
  const robe = material(look.robe);
  const cover = material(look.cover);
  const trim = material(look.trim, 0.5);
  const skin = material(0xe3ab82, 0.7);
  const dark = material(0x2f221c, 0.6);
  const lip = material(0x9c4f42);
  const group = new THREE.Group();

  const mesh = (geometry, mat, parent = group) => {
    const m = new THREE.Mesh(geometry, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const ball = (r, mat, parent) => mesh(new THREE.SphereGeometry(r, 24, 18), mat, parent);
  const up = new THREE.Vector3(0, 1, 0);

  // A rounded, tapered limb that can be stretched between two points
  const limb = (rStart, rEnd, mat) => {
    const tube = mesh(new THREE.CylinderGeometry(rEnd, rStart, 1, 24, 1, true), mat);
    const a = ball(rStart, mat);
    const b = ball(rEnd, mat);
    return (from, to) => {
      const dir = to.clone().sub(from);
      tube.position.copy(from).addScaledVector(dir, 0.5);
      tube.scale.y = Math.max(dir.length(), 0.001);
      tube.quaternion.setFromUnitVectors(up, dir.normalize());
      a.position.copy(from);
      b.position.copy(to);
    };
  };

  // Open cloth piece (no rounded ends)
  const cloth = (rStart, rEnd, mat) => {
    const tube = mesh(new THREE.CylinderGeometry(rEnd, rStart, 1, 32, 1, true), mat);
    return (from, to) => {
      const dir = to.clone().sub(from);
      tube.position.copy(from).addScaledVector(dir, 0.5);
      tube.scale.y = Math.max(dir.length(), 0.001);
      tube.quaternion.setFromUnitVectors(up, dir.normalize());
    };
  };

  // Long garment over both legs
  const gownUpper = limb(0.215, 0.195, robe);
  const gownLower = limb(0.195, 0.2, robe);

  const sides = [1, -1].map((side) => ({
    side,
    thigh: limb(0.15, 0.12, robe),
    shin: limb(0.12, 0.095, robe),
    cuff: limb(0.1, 0.1, trim),
    foot: limb(0.072, 0.055, skin),
    upperArm: limb(0.1, 0.078, robe),
    foreArm: limb(0.08, 0.062, robe),
    hand: ball(0.066, skin),
    thumb: limb(0.024, 0.02, skin)
  }));
  const hips = limb(0.2, 0.2, robe);
  const torso = limb(0.215, 0.19, robe);
  const chest = limb(0.19, 0.155, robe);
  const shoulders = limb(0.105, 0.105, robe);
  const neck = limb(0.075, 0.07, skin);
  const finger = limb(0.022, 0.018, skin);
  const fingerParts = group.children.slice(-3);
  const drape = who === 'girl' ? cloth(0.3, 0.13, cover) : null;

  // Head, facing +X
  const head = new THREE.Group();
  head.rotation.order = 'YZX';
  group.add(head);
  const at = (m, x, y, z) => (m.position.set(x, y, z), m);
  at(ball(0.215, skin, head), 0, 0, 0).scale.set(0.96, 1.04, 0.95);
  for (const z of [0.078, -0.078]) {
    at(ball(0.03, dark, head), 0.194, 0.012, z).scale.set(0.6, 1.15, 1);
    at(mesh(new THREE.BoxGeometry(0.02, 0.014, 0.075), dark, head), 0.2, 0.074, z);
    at(ball(0.038, material(0xe98f80), head), 0.175, -0.058, z * 1.45).scale.set(0.3, 0.7, 1);
  }
  at(ball(0.033, skin, head), 0.212, -0.035, 0);
  const smile = at(mesh(new THREE.TorusGeometry(0.045, 0.009, 8, 20, Math.PI * 0.8), lip, head), 0.192, -0.078, 0);
  smile.rotation.set(0, Math.PI / 2, 0);
  smile.rotateZ(Math.PI * 1.1);

  // Sphere pieces leave an opening around +X (phi = PI) for the face
  const shell = (r, mat, gap, thetaEnd) =>
    mesh(new THREE.SphereGeometry(r, 36, 24, Math.PI + gap, Math.PI * 2 - gap * 2, 0, thetaEnd), mat, head);
  const cap = (r, mat, theta) => mesh(new THREE.SphereGeometry(r, 36, 16, 0, Math.PI * 2, 0, theta), mat, head);
  if (who === 'girl') {
    shell(0.245, cover, 0.92, Math.PI * 0.86).position.x = -0.008;
    cap(0.247, cover, Math.PI * 0.27).rotation.z = 0.12;
  } else {
    for (const z of [0.2, -0.2]) at(ball(0.048, skin, head), -0.01, -0.005, z).scale.set(0.8, 1.2, 0.5);
    shell(0.228, dark, 1.15, Math.PI * 0.62);
    cap(0.231, dark, Math.PI * 0.3).rotation.z = 0.15;
    cap(0.236, cover, Math.PI * 0.26).rotation.z = 0.3;
  }

  function apply(pose, { pointFinger = false, breath = 0 } = {}) {
    const point = (joint, z) => {
      const [x, y] = toWorld(joint);
      return new THREE.Vector3(x, y, z);
    };
    const along = (a, b, t) => a.clone().lerp(b, t);
    const hip = point(pose.hip, 0);
    const shoulder = point(pose.shoulder, 0);
    shoulder.y += breath;

    for (const s of sides) {
      const legZ = 0.1 * s.side;
      const knee = point(pose.knee, legZ);
      const ankle = point(pose.ankle, legZ);
      const toe = point(pose.toe, legZ * 1.15);
      s.thigh(point(pose.hip, legZ * 0.9), knee);
      s.shin(knee, ankle);
      s.cuff(along(knee, ankle, 0.93), ankle);
      s.foot(ankle, toe);

      const armTop = point(pose.shoulder, 0.23 * s.side);
      armTop.y += breath - 0.05;
      const elbow = point(pose.elbow, pose.elbowZ * s.side);
      // Folded hands: the right hand rests in front of, and just above, the left
      const folded = Math.max(0, 1 - Math.abs(pose.handZ - 0.02) / 0.1);
      const hand = point(pose.hand, pose.handZ * s.side);
      hand.x += s.side * 0.035 * folded;
      hand.y += s.side * 0.022 * folded;
      s.upperArm(armTop, elbow);
      s.foreArm(elbow, along(elbow, hand, 0.88));
      s.hand.position.copy(hand);
      const reach = hand.clone().sub(elbow).normalize();
      s.hand.scale.set(1.25, 0.85, 1);
      s.hand.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), reach);
      s.thumb(hand, hand.clone().add(new THREE.Vector3(0.03, 0.04, -0.06 * s.side)));
      if (s.side === 1) finger(hand, hand.clone().add(new THREE.Vector3(0.15, 0.06, 0)));
    }
    fingerParts.forEach((m) => (m.visible = pointFinger));

    const knees = point(pose.knee, 0);
    gownUpper(hip, knees);
    gownLower(knees, along(knees, point(pose.ankle, 0), 0.74));

    hips(along(hip, shoulder, -0.04), along(hip, shoulder, 0.08));
    torso(hip, along(hip, shoulder, 0.65));
    chest(along(hip, shoulder, 0.6), along(hip, shoulder, 0.95));
    shoulders(point(pose.shoulder, -0.17).setY(shoulder.y - 0.06), point(pose.shoulder, 0.17).setY(shoulder.y - 0.06));
    const headAt = point(pose.head, 0);
    headAt.y += breath;
    neck(shoulder, along(shoulder, headAt, 0.6));
    head.position.copy(headAt);
    head.rotation.set(0, (-pose.turn * Math.PI) / 180, (-pose.tilt * Math.PI) / 180);
    drape?.(along(hip, shoulder, 0.62), along(shoulder, headAt, 0.55));
  }

  apply(pose3d('stand'));
  return { group, apply };
}

function buildScene(THREE) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.9));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
  sun.position.set(2.5, 4, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1 });
  sun.shadow.bias = -0.002;
  scene.add(sun);

  // Prayer mat, pointing the way the figure faces
  const slab = (w, d, y, color, x = 0.05) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    m.position.set(x, y, 0);
    m.receiveShadow = true;
    scene.add(m);
  };
  slab(2.2, 1.15, -0.05, 0xc19036);
  slab(2.08, 1.03, -0.045, 0x7c2e3a);
  slab(0.04, 0.8, -0.043, 0xc19036, 0.78);
  return scene;
}

const VIEWS = { side: 0, angle: 38, front: 90 };

/**
 * One renderer is kept and moved between screens, so WebGL contexts are not used up.
 * Returns null when 3D is not available.
 */
let shared = null;
export async function getStage3d() {
  if (shared) return shared;
  let THREE;
  let renderer;
  try {
    THREE = await import('./vendor/three.module.min.js');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.style.touchAction = 'pan-y';

  const scene = buildScene(THREE);
  const camera = new THREE.PerspectiveCamera(30, 320 / 295, 0.1, 30);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let figure = null;
  let who = null;
  let name = 'stand';
  let pose = pose3d('stand');
  let queue = [];
  let from = pose;
  let start = null;
  let angle = VIEWS.angle;
  let wantAngle = angle;
  let pointFinger = false;
  let running = false;

  const frame = (now) => {
    if (!canvas.isConnected) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
    if (queue.length) {
      start ??= now;
      const t = Math.min(1, (now - start) / 950);
      pose = blendPose(from, queue[0], t * t * (3 - 2 * t));
      if (t === 1) {
        from = queue.shift();
        start = null;
      }
    }
    angle += (wantAngle - angle) * (still.matches ? 1 : 0.12);
    const rad = (angle * Math.PI) / 180;
    camera.position.set(Math.sin(rad) * 5.7, 2.15, Math.cos(rad) * 5.7);
    camera.lookAt(0.05, 1.1, 0);
    figure.apply(pose, { pointFinger, breath: still.matches || queue.length ? 0 : Math.sin(now / 650) * 0.006 });
    const { clientWidth: w, clientHeight: h } = canvas.parentElement;
    if (w && h && (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio()))) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
  };

  // Drag sideways to turn the figure around
  let dragX = null;
  canvas.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    wantAngle = Math.max(-100, Math.min(100, wantAngle - (e.clientX - dragX) * 0.6));
    dragX = e.clientX;
  });
  const release = () => (dragX = null);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  shared = {
    views: VIEWS,
    setView(view) {
      wantAngle = VIEWS[view] ?? VIEWS.angle;
    },
    show(container, companion, poseName, { finger = false, label = '' } = {}) {
      if (companion !== who) {
        if (figure) {
          scene.remove(figure.group);
          figure.group.traverse((o) => o.geometry?.dispose());
        }
        who = companion;
        figure = createFigure(THREE, who);
        scene.add(figure.group);
      }
      if (canvas.parentElement !== container) container.replaceChildren(canvas);
      canvas.setAttribute('aria-label', label);
      pointFinger = finger;
      if (poseName !== name) {
        const target = pose3d(poseName);
        if (still.matches) {
          pose = from = target;
          queue = [];
        } else {
          from = pose;
          queue = posePath(name.startsWith('salam') ? 'sit' : name, poseName.startsWith('salam') ? 'sit' : poseName)
            .slice(1)
            .map(pose3d);
          queue[queue.length - 1] = target;
          start = null;
        }
        name = poseName;
      }
      if (!running) {
        running = true;
        requestAnimationFrame(frame);
      }
    }
  };
  return shared;
}
