// Body parts shared by everyone in the game: heads with faces, draped clothes and tapered limbs.
import * as THREE from 'three';

export const taper = (from, to, r0, r1, material) => {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 14), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return m;
};

export const lump = (material, x, y, z, sx, sy = sx, sz = sx) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};

// Clothes turned from a body outline ([radius, height] from the hem up), with folds that deepen towards the hem
export function garment(outline, material, folds, depth = 0.68) {
  const geo = new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  const p = geo.attributes.position;
  const low = outline[0][1];
  const tall = outline[outline.length - 1][1] - low;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const fold = 1 + folds * (Math.sin(a * 7 + y * 9) * 0.6 + Math.sin(a * 12 - y * 14) * 0.4) * (1.15 - (y - low) / tall);
    p.setXYZ(i, x * fold, y, z * fold * depth);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

let headShape;
let eyeWhite;
let lip;
// Head and neck facing +z, centred between the ears. style: 'short', 'bun' or 'long'
export function personHead(skin, hair, style = 'short') {
  if (!headShape) {
    headShape = new THREE.SphereGeometry(1, 32, 26);
    const p = headShape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i);
      const y = p.getY(i);
      let z = p.getZ(i);
      const low = Math.max(0, -y);
      x *= 1 - low * low * 0.3; // jaw narrows to the chin
      if (z > 0) z *= 1 - Math.max(0, y) * 0.1 + low * 0.05;
      else z *= 1 - low * 0.35; // nape
      // Eye sockets and cheekbones
      const socket = Math.exp(-((Math.abs(x) - 0.36) ** 2) / 0.03 - (y - 0.06) ** 2 / 0.02);
      if (z > 0) z -= socket * 0.09;
      p.setXYZ(i, x * 0.104, y * 0.138, z * 0.122);
    }
    headShape.computeVertexNormals();
    eyeWhite = new THREE.MeshStandardMaterial({ color: 0xd9d2c6, roughness: 0.3 });
    lip = new THREE.MeshStandardMaterial({ color: 0x8a4a3c, roughness: 0.55 });
  }
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(headShape, skin),
    taper([0, -0.22, -0.02], [0, -0.08, -0.015], 0.062, 0.052, skin),
    taper([0, 0.02, 0.108], [0, -0.03, 0.13], 0.009, 0.016, skin),
    lump(skin, 0, -0.033, 0.122, 0.021, 0.012, 0.014),
    lump(lip, 0, -0.07, 0.106, 0.026, 0.0085, 0.01)
  );
  for (const s of [-1, 1]) {
    g.add(
      lump(skin, s * 0.104, -0.01, -0.005, 0.012, 0.03, 0.02),
      lump(eyeWhite, s * 0.038, 0.01, 0.099, 0.0165, 0.0085, 0.01),
      lump(hair, s * 0.038, 0.01, 0.1055, 0.0075, 0.0078, 0.005),
      taper([s * 0.02, 0.034, 0.111], [s * 0.058, 0.034, 0.099], 0.005, 0.003, hair)
    );
  }
  // Hair sits on the back and crown, leaving the forehead clear
  const cap = lump(hair, 0, 0.034, -0.022, 0.111, 0.119, 0.118);
  g.add(cap);
  if (style !== 'short') g.add(lump(hair, 0, -0.01, -0.05, 0.1, 0.11, 0.09));
  if (style === 'bun') g.add(lump(hair, 0, -0.01, -0.15, 0.058, 0.055, 0.05));
  if (style === 'long') g.add(taper([0, -0.01, -0.105], [0, -0.42, -0.12], 0.06, 0.022, hair));
  return g;
}

// Hand with fingers together and a thumb, hanging down from the wrist
export function personHand(skin, side) {
  const g = new THREE.Group();
  g.add(lump(skin, 0, -0.045, 0, 0.032, 0.05, 0.018), lump(skin, 0, -0.095, 0.006, 0.026, 0.045, 0.014), lump(skin, -side * 0.03, -0.045, 0.014, 0.01, 0.032, 0.011));
  return g;
}
