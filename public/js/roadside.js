// Things and people along the pavement: parked motorbikes, stalls, prayer wheels and walkers.
import * as THREE from 'three';
import { LIGHT } from './device.js';
import { bake, mat, mesh, paint } from './nepal.js';
import { scanned } from './scans.js';
import { garment, taper, lump, personHand, personHead } from './people.js';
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

  // Corners of the street made from scanned objects
  const gather = (...things) => {
    const g = new THREE.Group();
    g.add(...things);
    return bake(g);
  };
  const lean = (m, tilt) => {
    m.rotation.set(0, Math.PI / 2, 0);
    m.rotateX(tilt);
    return m;
  };
  const yard = () => gather(scanned('barrel', 0.1, 0, -0.75, 0.4), scanned('barrel', 0.15, 0, 0, 2.1), scanned('barrel', -0.45, 0, -0.35, 4), lean(scanned('tyre', -0.1, 0, 0.75, 0, 1.15), 0.25), lean(scanned('tyre', 0.12, 0, 0.8, 0, 1.15), 0.2));
  const potter = () => gather(...[[-0.4, -1.2, 1.5], [0.1, -1.1, 1.9], [-0.35, -0.65, 1.2], [0.2, -0.45, 1.6], [-0.45, 0.95, 1.7], [0.05, 1.15, 1.4]].map(([x, z, s], k) => scanned('planter', x, 0, z, k, s)),
    scanned('crate', 0, 0, 0.3, 0, 0.95), ...[-0.05, 0.3, 0.62].map((z, k) => scanned('brasspot', 0, 0.44, z, k * 2, 0.95)));
  const seats = () => gather(scanned('bench', 0.1, 0, -0.5, -Math.PI / 2, 1.1), scanned('chair', 0, 0, 0.75, -1.2), scanned('stool', -0.45, 0, 0.25, 0.3, 0.8), scanned('brasspot', -0.45, 0.46, 0.25, 0, 0.6), scanned('planter', 0.1, 0, -1.45, 0, 1.7));
  const builders = () => gather(...[[0, 0, 0, 0], [0, 0, 0.52, 0.1], [0.02, 0.17, 0.05, 0.15], [0, 0.17, 0.5, -0.1], [0, 0.34, 0.28, 0.2]].map(([x, y, z, a]) => scanned('cement', x, y, z, Math.PI / 2 + a, 1)), scanned('crate', 0.1, 0, -0.95, 0.2), scanned('crate', 0.1, 0.45, -0.9, -0.1, 0.9), scanned('barrel', -0.05, 0, 1.25, 1));

  const stock = [yard(), yard(), potter(), potter(), potter(), seats(), seats(), seats(), builders(), builders(), bikes(), bikes(), bikes(), stall(0xc03a34), stall(0x2e6f9c), stall(0xd9a02e), stall(0x3d7a4a), wheelsWall(), wheelsWall(), wheelsWall(), teaStall(), teaStall(), teaStall(), sacks(), sacks(), sacks(), motorbike(0xa3242a), motorbike(0x274f8f)];
  return stock.map((g, i) => (i > 25 || LIGHT ? bake(g) : g));
}

// Someone out walking: legs and arms swing, clothes differ from person to person
const handAt = (skin, x) => {
  const h = personHand(skin, Math.sign(x));
  h.position.y = -0.215;
  return h;
};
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
    const head = personHead(skin, hair, woman ? (i % 4 === 1 ? 'bun' : 'long') : 'short');
    head.position.y = 1.645;
    core.add(head, garment([[0.17, 0.92], [0.178, 0.95], [0.165, 1.08], [woman ? 0.182 : 0.205, 1.28], [woman ? 0.172 : 0.195, 1.37], [0.12, 1.45], [0.065, 1.49]], top, 0.035));
    for (const s of [-1, 1]) core.add(taper([s * 0.03, 1.455, -0.01], [s * 0.185, 1.375, 0], 0.05, 0.062, top), lump(top, s * 0.19, 1.37, 0, 0.063, 0.062, 0.064));
    if (woman) {
      core.add(garment([[0.27, 0.44], [0.262, 0.47], [0.215, 0.78], [0.17, 1]], i % 4 === 1 ? lower : top, 0.07, 0.85));
      if (i % 4 === 1) core.add(garment([[0.18, 0.9], [0.185, 0.92], [0.175, 1.08], [0.168, 1.1]], stripes, 0.03, 0.78)); // patuka
    } else {
      core.add(garment([[0.13, 0.8], [0.17, 0.84], [0.172, 0.96]], lower, 0.02, 0.74));
      if (i % 4 === 0) core.add(mesh(new THREE.CylinderGeometry(0.095, 0.128, 0.14, 24), dhaka, 0, 1.76, -0.01));
      else {
        // Trekker's rucksack with a rolled mat on top
        core.add(lump(pack, 0, 1.2, -0.23, 0.17, 0.27, 0.13), lump(pack, 0, 1.08, -0.33, 0.11, 0.12, 0.06));
        const bed = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.4, 14), stripes, 0, 1.49, -0.22);
        bed.rotation.z = Math.PI / 2;
        core.add(bed);
      }
    }
    const swing = (x, y, ...bits) => {
      const g = new THREE.Group();
      g.add(...bits);
      bake(g);
      g.position.set(x, y, 0);
      return g;
    };
    const legs = [-0.09, 0.09].map((x) => swing(x, 0.88, taper([0, 0.02, 0], [0, -0.42, 0], 0.096, 0.07, lower), lump(lower, 0, -0.42, 0, 0.07)));
    const shins = legs.map((leg) => {
      const shin = swing(0, -0.42, taper([0, 0, 0], [0, -0.4, 0], 0.07, 0.048, lower), lump(shoe, 0, -0.42, 0.045, 0.047, 0.042, 0.125));
      leg.add(shin);
      return shin;
    });
    const arms = [-0.205, 0.205].map((x) => swing(x, 1.36, taper([0, 0, 0], [0, -0.28, 0], 0.058, 0.047, top), lump(top, 0, -0.28, 0, 0.047)));
    const forearms = arms.map((arm) => {
      const fore = swing(0, -0.28, taper([0, 0, 0], [0, -0.23, 0], 0.047, 0.036, top), handAt(skin, arm.position.x));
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
        arms[k].rotation.z = (k ? 1 : -1) * 0.13;
        forearms[k].rotation.x = -0.25 - Math.max(0, Math.sin(p)) * 0.35;
      });
      const core = g.children[0];
      core.rotation.set(0.035, Math.sin(a) * 0.09, Math.cos(a) * 0.025);
      g.position.y = Math.abs(Math.cos(a)) * 0.035 - 0.02;
    };
    return g;
  });
}
