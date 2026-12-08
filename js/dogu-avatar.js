// Keep the existing image URL on the wire. Older clients show this same
// character as a flat thumbnail; newer clients recognize it and build a mesh.
export const DOGU_ID = 'dogu-3d';
export const DOGU_URL = 'https://raw.githubusercontent.com/kimura-jane/meta/main/chara/dogu-3d.svg';

export function createDogu(THREE) {
  const model = new THREE.Group();
  model.name = 'doguModel';
  const palette = {
    clay: 0xc17f57, dark: 0x81452d, cream: 0xf0c184, eyes: 0x30211c
  };
  const materials = Object.fromEntries(Object.entries(palette).map(([key, color]) =>
    [key, new THREE.MeshStandardMaterial({ color, roughness: 0.88, emissive: color, emissiveIntensity: 0.40 })]
  ));
  const sphere = new THREE.SphereGeometry(1, 12, 9);
  const ring = new THREE.TorusGeometry(1, 0.16, 6, 16);
  function piece(parent, material, pos, scale, shape = sphere) {
    const mesh = new THREE.Mesh(shape, materials[material]);
    mesh.position.set(...pos);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }
  function joint(x, y) {
    const group = new THREE.Group();
    group.position.set(x, y, 0);
    model.add(group);
    return group;
  }
  piece(model, 'clay', [0, 0.98, 0], [0.31, 0.43, 0.21]);
  piece(model, 'dark', [0, 0.8, 0], [0.33, 0.11, 0.23]);
  piece(model, 'clay', [0, 1.56, 0], [0.37, 0.30, 0.28]);
  piece(model, 'dark', [0, 1.81, 0], [0.28, 0.12, 0.22]);
  piece(model, 'cream', [0, 1.08, 0.206], [0.125, 0.11, 0.065], ring);
  piece(model, 'clay', [0, 1.50, 0.281], [0.055, 0.071, 0.062]);
  piece(model, 'dark', [0, 1.40, 0.240], [0.07, 0.022, 0.024]);
  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    piece(model, 'cream', [side * 0.177, 1.59, 0.234], [0.128, 0.083, 0.059], ring);
    piece(model, 'eyes', [side * 0.177, 1.59, 0.256], [0.098, 0.048, 0.039]);
    piece(model, 'dark', [side * 0.35, 1.55, 0], [0.08, 0.12, 0.12]);
    const arm = joint(side * 0.31, 1.24);
    arm.rotation.z = side * 0.20;
    piece(arm, 'clay', [0, -0.17, 0], [0.097, 0.23, 0.104]);
    piece(arm, 'dark', [0, -0.32, 0], [0.102, 0.065, 0.109]);
    arms.push(arm);
    const leg = joint(side * 0.16, 0.71);
    piece(leg, 'clay', [0, -0.31, 0], [0.122, 0.34, 0.136]);
    piece(leg, 'dark', [0, -0.60, 0.065], [0.137, 0.11, 0.20]);
    legs.push(leg);
  }
  model.userData.motion = { arms, legs, lastX: 0, lastZ: 0, heading: 0, swing: 0, phase: 0, initialized: false };
  model.userData.release = () => {
    sphere.dispose();
    ring.dispose();
    Object.values(materials).forEach(mat => mat.dispose());
  };
  return model;
}

export function updateAvatarMotion(avatar, delta) {
  const model = avatar?.userData.meshAvatar;
  if (!model?.visible) return;
  const m = model.userData.motion;
  const { x, z } = avatar.position;
  const dx = x - m.lastX;
  const dz = z - m.lastZ;
  const speed = Math.hypot(dx, dz);
  // Ignore initial sync and teleports; vertical jumps are not walking.
  const moving = m.initialized && speed > 0.002 && speed < 2;
  m.lastX = x;
  m.lastZ = z;
  m.initialized = true;
  if (moving) m.heading = Math.atan2(dx, dz);
  const diff = m.heading - model.rotation.y;
  model.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-16 * delta));
  // Remote movement can arrive in bursts between frames. Hold a stride briefly.
  m.swing = moving ? Math.min(0.55, m.swing + 4 * delta) : m.swing * Math.exp(-8 * delta);
  m.phase += delta * 9;
  const stride = Math.sin(m.phase) * m.swing * (m.strideScale ?? 1);
  m.arms.forEach((arm,i) => arm.rotation.x = (m.armBase?.[i] ?? 0) + stride * (i % 2 ? 1 : -1));
  m.legs.forEach((leg,i) => leg.rotation.x = stride * (m.strideSign?.[i] ?? (i % 2 ? -1 : 1)));
  model.userData.pose?.(stride);
}

export function setModelSpotlight(avatar, on) {
  const model = avatar?.userData.meshAvatar;
  if (!model) return;
  model.traverse(node => {
    if (node.isMesh) node.material.emissiveIntensity = model.userData.rigVersion===2 ? (on?.30:.12) : (on?.72:.40);
  });
}
