// Things and people along the pavement: parked motorbikes, stalls, prayer wheels and walkers.
import * as THREE from 'three';
import { bake, mat, mesh, paint } from './nepal.js';
import { createDhakaTexture } from './textures.js';

const part = (w, h, d, material, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
const globe = (r, material, x, y, z) => mesh(new THREE.SphereGeometry(r, 12, 9), material, x, y, z);
const post = (r, h, material, x, y, z) => mesh(new THREE.CylinderGeometry(r, r, h, 10), material, x, y, z);

export function makeRoadside() {
  const rubber = mat(0x18181a, 0.85);
  const steel = mat(0xaeb2b6, 0.3, { metalness: 0.8 });
  const wood = mat(0x6b4529, 0.85);
  const sack = mat(0xb79f74, 1);
  const brass = mat(0xc08a2c, 0.35, { metalness: 0.75 });
  const plaster = mat(0xe9e2d2, 0.9);
  const maroon = mat(0x7c2326, 0.85);
  const fruit = [0xf07f1c, 0xc8342b, 0xe6c235, 0x6d9a35].map((c) => mat(c, 0.55));
  const spokes = new THREE.TorusGeometry(0.3, 0.065, 8, 22);

  const motorbike = (colour) => {
    const g = new THREE.Group();
    const body = mat(colour, 0.25, { metalness: 0.4 });
    for (const z of [-0.65, 0.65]) {
      const w = mesh(spokes, rubber, 0, 0.36, z);
      w.rotation.y = Math.PI / 2;
      const hub = post(0.2, 0.05, steel, 0, 0.36, z);
      hub.rotation.z = Math.PI / 2;
      g.add(w, hub);
    }
    const tank = globe(0.22, body, 0, 0.88, 0.18);
    tank.scale.set(0.75, 0.75, 1.35);
    const fork = post(0.035, 0.8, steel, 0, 0.72, 0.6);
    fork.rotation.x = -0.35;
    const bars = post(0.025, 0.7, rubber, 0, 1.12, 0.45);
    bars.rotation.z = Math.PI / 2;
    g.add(tank, fork, bars, part(0.24, 0.1, 0.72, rubber, 0, 0.86, -0.34), part(0.26, 0.32, 0.42, steel, 0, 0.5, 0.05), part(0.16, 0.2, 0.4, body, 0, 0.74, -0.62), globe(0.1, steel, 0, 0.98, 0.62), part(0.07, 0.08, 0.7, steel, 0.16, 0.36, -0.4));
    g.rotation.z = 0.12;
    const out = new THREE.Group();
    out.add(g);
    return out;
  };
  const bikes = () => {
    const g = new THREE.Group();
    [0xa3242a, 0x1d3f7a, 0x222428].forEach((c, k) => {
      const b = motorbike(c);
      b.position.z = (k - 1) * 0.95;
      b.rotation.y = 1.25;
      g.add(b);
    });
    return bake(g);
  };
  const stall = (colour) => {
    const g = new THREE.Group();
    const canopy = mat(colour, 0.9, { side: THREE.DoubleSide });
    g.add(part(1.1, 0.1, 2.2, wood, 0, 0.85, 0), part(1, 0.5, 2.1, wood, 0, 0.55, 0), post(0.035, 2.3, steel, 0, 1.6, 0), mesh(new THREE.ConeGeometry(1.45, 0.5, 10, 1, true), canopy, 0, 2.75, 0));
    for (let k = 0; k < 4; k++) {
      for (let n = 0; n < 14; n++) {
        const a = n * 2.4;
        const r = 0.045 * n ** 0.62 * 1.6;
        g.add(globe(0.085, fruit[k], Math.cos(a) * r, 0.97 + (0.24 - r) * 0.55, -0.8 + k * 0.53 + Math.sin(a) * r));
      }
    }
    return bake(g);
  };
  const wheelsWall = () => {
    const g = new THREE.Group();
    g.add(part(0.6, 0.6, 3, plaster, 0, 0.3, 0), part(0.9, 0.12, 3.3, maroon, 0, 2.05, 0));
    for (const z of [-1.45, 1.45]) g.add(part(0.4, 1.4, 0.18, plaster, 0, 1.3, z));
    for (let k = 0; k < 5; k++) {
      const z = -1.04 + k * 0.52;
      g.add(post(0.2, 0.75, brass, 0, 1.2, z), post(0.215, 0.07, maroon, 0, 0.98, z), post(0.215, 0.07, maroon, 0, 1.42, z), post(0.025, 1.4, wood, 0, 1.3, z));
    }
    return bake(g);
  };
  const teaStall = () => {
    const g = new THREE.Group();
    const cloth = mat(0x2f6b8a, 0.95);
    g.add(part(0.9, 0.9, 1.5, wood, 0, 0.45, 0.4), globe(0.2, steel, 0, 1.08, 0.7), post(0.13, 0.26, steel, 0, 1.03, 0.2), part(0.4, 0.07, 1.4, wood, -0.2, 0.45, -1), part(0.3, 0.45, 0.08, wood, -0.2, 0.22, -1.6), part(0.3, 0.45, 0.08, wood, -0.2, 0.22, -0.45));
    for (const [x, z] of [[-0.6, 1.3], [0.6, 1.3], [-0.6, -1.6], [0.6, -1.6]]) g.add(post(0.035, 2.3, wood, x, 1.15, z));
    const roof = part(1.6, 0.05, 3.3, cloth, 0, 2.32, -0.15);
    roof.rotation.z = 0.12;
    g.add(roof);
    for (let k = 0; k < 5; k++) g.add(post(0.035, 0.1, plaster, -0.25, 0.95, 0 + k * 0.1));
    return bake(g);
  };
  const sacks = () => {
    const g = new THREE.Group();
    [[0, 0.24, -0.6], [0, 0.24, 0], [0, 0.24, 0.6], [0.02, 0.62, -0.3], [0, 0.62, 0.3], [0, 1, 0]].forEach(([x, y, z], k) => {
      const s = globe(0.33, sack, x, y, z);
      s.scale.set(1.25, 0.68, 0.98);
      s.rotation.y = k * 0.7;
      g.add(s);
    });
    return bake(g);
  };

  const stock = [bikes(), bikes(), bikes(), stall(0xc03a34), stall(0x2e6f9c), stall(0xd9a02e), stall(0x3d7a4a), wheelsWall(), wheelsWall(), wheelsWall(), teaStall(), teaStall(), teaStall(), sacks(), sacks(), sacks(), motorbike(0xa3242a), motorbike(0x274f8f)].map((g) => g);
  return stock.map((g, i) => (i > 15 ? bake(g) : g));
}

// Someone out walking: legs and arms swing, clothes differ from person to person
export function makeWalkers(count) {
  const skins = [0xb07a52, 0x9a6540, 0xc08d66].map((c) => mat(c, 0.6));
  const hair = mat(0x17110f, 0.7);
  const shoe = mat(0x241d19, 0.7);
  const dhaka = mat(0xffffff, 0.85, { map: createDhakaTexture() });
  const colours = [0x9c2f35, 0x2d5f7c, 0xd0a03c, 0x557a45, 0xe5dfd0, 0x5b3a6d, 0xc56a34, 0x2c3140].map((c) => mat(c, 0.9));
  const pack = mat(0xd05a2a, 0.8);
  const stripes = mat(0xffffff, 0.9, {
    map: paint(64, 128, (ctx) => {
      ['#8e2437', '#d9a63a', '#2d5f7c', '#8e2437'].forEach((c, k) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, k * 32, 64, 32);
      });
    }),
  });
  return Array.from({ length: count }, (_, i) => {
    const skin = skins[i % 3];
    const top = colours[(i * 3) % 8];
    const woman = i % 2 === 1;
    const lower = woman ? colours[(i * 5 + 2) % 8] : colours[i % 4 ? 7 : 4];
    const core = new THREE.Group();
    const torso = mesh(new THREE.CapsuleGeometry(0.18, 0.36, 6, 14), top, 0, 1.2, 0);
    torso.scale.z = 0.7;
    const head = globe(0.14, skin, 0, 1.68, 0);
    head.scale.set(0.9, 1.16, 1);
    core.add(torso, post(0.06, 0.14, skin, 0, 1.5, 0), head);
    if (woman) {
      core.add(mesh(new THREE.CylinderGeometry(0.19, 0.27, 0.6, 16), lower, 0, 0.74, 0), globe(0.155, hair, 0, 1.72, -0.035), globe(0.075, hair, 0, 1.62, -0.17));
      if (i % 4 === 1) core.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.3, 16), stripes, 0, 0.98, 0)); // patuka
    } else {
      core.add(globe(0.148, hair, 0, 1.71, -0.025), mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.2, 14), lower, 0, 0.92, 0));
      if (i % 4 === 0) core.add(mesh(new THREE.CylinderGeometry(0.115, 0.15, 0.16, 16), dhaka, 0, 1.86, 0));
      else core.add(part(0.34, 0.52, 0.22, pack, 0, 1.25, -0.24)); // trekker's rucksack
    }
    const swing = (x, y, ...bits) => {
      const g = new THREE.Group();
      g.add(...bits);
      bake(g);
      g.position.set(x, y, 0);
      return g;
    };
    const legs = [-0.09, 0.09].map((x) => swing(x, 0.88, mesh(new THREE.CapsuleGeometry(0.078, 0.3, 4, 10), lower, 0, -0.2, 0)));
    const shins = legs.map((leg) => {
      const shin = swing(0, -0.42, mesh(new THREE.CapsuleGeometry(0.066, 0.3, 4, 10), lower, 0, -0.2, 0), part(0.11, 0.08, 0.24, shoe, 0, -0.42, 0.05));
      leg.add(shin);
      return shin;
    });
    const arms = [-0.245, 0.245].map((x) => swing(x, 1.4, mesh(new THREE.CapsuleGeometry(0.05, 0.2, 4, 8), top, 0, -0.14, 0)));
    const forearms = arms.map((arm) => {
      const fore = swing(0, -0.28, mesh(new THREE.CapsuleGeometry(0.043, 0.2, 4, 8), top, 0, -0.13, 0), globe(0.05, skin, 0, -0.29, 0));
      arm.add(fore);
      return fore;
    });
    const g = new THREE.Group();
    g.add(bake(core), ...legs, ...arms);
    // Small parts skip the shadow pass: the body and thighs carry the shadow
    [...shins, ...forearms].forEach((limbPart) => limbPart.traverse((m) => { m.castShadow = false; }));
    g.scale.setScalar(0.93 + (i % 4) * 0.04);
    // Heel-to-toe walk: knees bend as each leg swings through, shoulders turn against the hips
    const quick = 1 + (i % 3) * 0.18;
    g.userData.animate = (t) => {
      const a = t * 4.9 * quick + i * 1.7;
      legs.forEach((leg, k) => {
        const p = a + k * Math.PI;
        leg.rotation.x = Math.sin(p) * 0.46 - 0.04;
        shins[k].rotation.x = 0.08 + Math.max(0, -Math.cos(p)) * 0.85;
        arms[k].rotation.x = -Math.sin(p) * 0.4;
        arms[k].rotation.z = (k ? 1 : -1) * 0.07;
        forearms[k].rotation.x = -0.25 - Math.max(0, Math.sin(p)) * 0.35;
      });
      const core = g.children[0];
      core.rotation.set(0.035, Math.sin(a) * 0.09, Math.cos(a) * 0.025);
      g.position.y = Math.abs(Math.cos(a)) * 0.035 - 0.02;
    };
    return g;
  });
}
