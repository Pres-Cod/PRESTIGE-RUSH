// Street animals of Nepal, built from simple rounded shapes. They all face +z, towards the player.
import * as THREE from 'three';
import { noise } from './art.js';
import { bake, mat, mesh, paint } from './nepal.js';

// Short directional strokes over a base colour, with optional patches
function fur(base, dark, patches) {
  const map = paint(256, 256, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    if (patches) {
      for (let y = 0; y < 256; y += 2) {
        for (let x = 0; x < 256; x += 2) {
          if (noise(x / 42 + 3, y / 42 + 8) > 0.6) {
            ctx.fillStyle = patches;
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
    }
    for (let i = 0; i < 2600; i++) {
      ctx.strokeStyle = i % 2 ? dark : 'rgba(255,255,255,0.35)';
      ctx.globalAlpha = 0.28;
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.random() * 3 - 1.5, y + 5 + Math.random() * 6);
      ctx.stroke();
    }
  });
  return mat(0xffffff, 0.95, { map });
}

const ball = new THREE.SphereGeometry(1, 20, 14);
const blob = (material, x, y, z, sx, sy, sz, rx = 0) => {
  const m = mesh(ball, material, x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.x = rx;
  return m;
};
// A tapering limb between two points
const limb = (material, a, b, r1, r2) => {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, from.distanceTo(to), 10), material);
  m.position.copy(from).add(to).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return m;
};
const tube = (material, points, r) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 22, r, 7), material);
const group = (x, y, z, ...parts) => {
  const g = new THREE.Group();
  g.add(...parts);
  bake(g);
  g.position.set(x, y, z);
  return g;
};

// A leg with a working knee: upper and lower parts swing separately
const jointed = (x, y, z, upper, kneeY, lower) => {
  const shin = group(0, kneeY, 0, ...lower);
  const leg = group(x, y, z, ...upper);
  leg.add(shin);
  leg.userData.shin = shin;
  return leg;
};

// Where each leg (front left, front right, back left, back right) is in the stride
const GAITS = {
  walk: { legs: [0.25, 0.75, 0, 0.5], swing: 0.42, bend: 0.65, bob: 0.025, pitch: 0.012 },
  trot: { legs: [0, 0.5, 0.5, 0], swing: 0.62, bend: 1.1, bob: 0.045, pitch: 0.02 },
  bound: { legs: [0, 0.09, 0.5, 0.58], swing: 0.75, bend: 1.15, bob: 0.1, pitch: 0.16 },
};

// phase counts strides actually covered, so feet keep up with the ground
function assemble(body, head, tail, legs, gaitName, mood) {
  const gait = GAITS[gaitName];
  const g = new THREE.Group();
  const trunk = new THREE.Group();
  trunk.add(body, head, tail);
  g.add(trunk, ...legs);
  const seed = Math.random() * 50;
  const rest = head.position.y;
  g.userData.animate = (time, pace, phase) => {
    const t = time + seed;
    const idle = 1 - pace;
    legs.forEach((leg, i) => {
      const a = (phase + gait.legs[i]) * Math.PI * 2;
      leg.rotation.x = Math.sin(a) * gait.swing * pace;
      leg.userData.shin.rotation.x = Math.max(0, -Math.cos(a)) * gait.bend * pace;
    });
    // Weight shifts through the stride; breathing and small shuffles when standing
    trunk.position.y = Math.abs(Math.sin(phase * Math.PI * 2)) * gait.bob * pace;
    trunk.rotation.x = Math.sin(phase * Math.PI * 2 + 0.6) * gait.pitch * pace;
    trunk.rotation.z = Math.sin(phase * Math.PI * 2) * 0.03 * pace + Math.sin(t * 0.55) * 0.012 * idle;
    const breath = 1 + Math.sin(t * 2.2) * 0.014;
    body.scale.set(breath, breath, 1);
    // Glances: hold a direction, then turn quickly to another
    const beat = t * mood.look;
    const look = (k) => Math.sin(Math.floor(k) * 12.9898) * 0.75;
    const turn = Math.min(1, (beat % 1) * 5);
    const ease = turn * turn * (3 - 2 * turn);
    head.rotation.y = (look(beat - 1) + (look(beat) - look(beat - 1)) * ease) * idle;
    head.rotation.x = Math.sin(phase * Math.PI * 4) * mood.nod * pace + (mood.sniff ? Math.max(0, Math.sin(t * 0.8)) * mood.sniff * idle : Math.sin(t * 1.4) * 0.04);
    head.position.y = rest + Math.sin(phase * Math.PI * 4) * mood.nod * 0.2 * pace;
    // Lazy swish or a happy wag
    tail.rotation.z = Math.sin(t * mood.wag) * mood.sweep * (0.55 + 0.45 * Math.sin(t * 0.6));
    tail.rotation.x = Math.sin(t * mood.wag * 0.5) * mood.sweep * 0.3;
  };
  return g;
}

export function makeAnimals() {
  const eye = mat(0x120d0a, 0.15);
  const horn = mat(0x57493c, 0.5);
  const cowCoats = [fur('#e4ddcf', '#a89d8a'), fur('#8a5a36', '#4b2d18'), fur('#ece6da', '#9a9184', '#2b2320')];
  const muzzle = mat(0x6d564b, 0.6);
  const hoof = mat(0x2b2420, 0.6);
  const marigold = [mat(0xff8a1f, 0.9), mat(0xffc52e, 0.9)];
  const tika = mat(0xc4202a, 0.8);
  const dogCoats = [fur('#b98a55', '#6b4526'), fur('#2f2925', '#0e0b0a'), fur('#d8c7a8', '#8f7650', '#8a5a34')];
  const rhesus = fur('#8d6f4c', '#4f3a24');
  const pink = mat(0xc98a78, 0.6);
  const silver = fur('#b9b4a8', '#77726a');
  const black = mat(0x1a1817, 0.7);

  const cow = (i) => {
    const coat = cowCoats[i % 3];
    const body = group(0, 0, 0,
      blob(coat, 0, 1.12, 0.1, 0.44, 0.46, 0.95), blob(coat, 0, 1.16, 0.62, 0.4, 0.45, 0.45), blob(coat, 0, 1.18, -0.6, 0.42, 0.43, 0.42),
      blob(coat, 0, 1.58, 0.5, 0.17, 0.2, 0.27), // the zebu hump
      limb(coat, [0, 1.25, 0.8], [0, 1.52, 1.28], 0.27, 0.17), blob(coat, 0, 0.98, 0.95, 0.08, 0.28, 0.2),
      ...Array.from({ length: 16 }, (_, k) => {
        const a = (k / 16) * Math.PI * 2;
        return blob(marigold[k % 2], Math.sin(a) * 0.31, 1.33 + Math.cos(a) * 0.29, 1.03 - Math.cos(a) * 0.12, 0.07, 0.07, 0.07);
      }));
    const head = group(0, 1.58, 1.32,
      blob(coat, 0, 0, 0.05, 0.17, 0.2, 0.22), limb(coat, [0, 0, 0.08], [0, -0.2, 0.36], 0.17, 0.11), blob(muzzle, 0, -0.22, 0.38, 0.12, 0.1, 0.09),
      blob(tika, 0, 0.09, 0.245, 0.03, 0.045, 0.02),
      ...[-1, 1].flatMap((s) => [
        blob(eye, s * 0.145, 0.03, 0.17, 0.03, 0.035, 0.03),
        blob(coat, s * 0.27, 0.05, -0.02, 0.15, 0.06, 0.035),
        tube(horn, [[s * 0.1, 0.16, 0], [s * 0.24, 0.27, 0], [s * 0.24, 0.46, 0.04]], 0.03),
        blob(eye, s * 0.05, -0.2, 0.46, 0.018, 0.014, 0.012),
      ]));
    const tail = group(0, 1.4, -0.98, tube(coat, [[0, 0, 0], [0, -0.25, -0.1], [0, -0.75, -0.08]], 0.03), blob(hoof, 0, -0.82, -0.08, 0.06, 0.14, 0.06));
    const legs = [[-0.24, 0.62], [0.24, 0.62], [-0.24, -0.62], [0.24, -0.62]].map(([x, z]) =>
      jointed(x, 1, z, [limb(coat, [0, 0, 0], [0, -0.48, 0], 0.15, 0.08), blob(coat, 0, -0.48, 0, 0.085, 0.085, 0.085)], -0.48, [limb(coat, [0, 0, 0], [0, -0.42, 0], 0.08, 0.06), blob(hoof, 0, -0.45, 0.02, 0.085, 0.07, 0.1)]));
    return assemble(body, head, tail, legs, 'walk', { look: 0.28, nod: 0.09, wag: 1.9, sweep: 0.42 });
  };

  const dog = (i) => {
    const coat = dogCoats[i % 3];
    const body = group(0, 0, 0,
      blob(coat, 0, 0.6, 0.14, 0.17, 0.2, 0.3), blob(coat, 0, 0.62, -0.18, 0.14, 0.16, 0.3), limb(coat, [0, 0.68, 0.32], [0, 0.88, 0.5], 0.13, 0.09));
    const head = group(0, 0.92, 0.54,
      blob(coat, 0, 0, 0, 0.12, 0.12, 0.13), limb(coat, [0, -0.02, 0.06], [0, -0.05, 0.25], 0.075, 0.045), blob(black, 0, -0.035, 0.26, 0.03, 0.025, 0.025),
      blob(pink, 0, -0.1, 0.19, 0.03, 0.012, 0.06),
      ...[-1, 1].flatMap((s) => [blob(eye, s * 0.055, 0.035, 0.105, 0.018, 0.02, 0.014), blob(coat, s * 0.085, 0.13, -0.03, 0.035, 0.085, 0.025)]));
    // The curled tail of a Kathmandu street dog
    const tail = group(0, 0.7, -0.44, tube(coat, [[0, 0, 0], [0, 0.14, -0.12], [0, 0.32, -0.06], [0, 0.32, 0.1], [0, 0.2, 0.1]], 0.035));
    const legs = [[-0.1, 0.28], [0.1, 0.28], [-0.1, -0.34], [0.1, -0.34]].map(([x, z]) =>
      jointed(x, 0.56, z, [limb(coat, [0, 0, 0], [0, -0.28, -0.02], 0.07, 0.04), blob(coat, 0, -0.28, -0.02, 0.043, 0.043, 0.043)], -0.28, [limb(coat, [0, 0, -0.02], [0, -0.24, 0], 0.04, 0.03), blob(coat, 0, -0.25, 0.03, 0.045, 0.03, 0.065)]));
    return assemble(body, head, tail, legs, 'trot', { look: 0.55, nod: 0.05, wag: 13, sweep: 0.6, sniff: 0.45 });
  };

  const primate = (coat, face, size, tailPoints, ruff) => {
    const body = group(0, 0, 0,
      blob(coat, 0, 0.62, 0.12, 0.19, 0.22, 0.26), blob(coat, 0, 0.6, -0.2, 0.2, 0.21, 0.26), limb(coat, [0, 0.7, 0.25], [0, 0.86, 0.38], 0.13, 0.1));
    const head = group(0, 0.94, 0.42,
      blob(coat, 0, 0.02, -0.02, 0.15, 0.15, 0.14), blob(face, 0, -0.01, 0.075, 0.105, 0.115, 0.07), blob(face, 0, -0.06, 0.13, 0.06, 0.048, 0.05),
      ...(ruff ? [blob(coat, 0, 0.12, 0.05, 0.12, 0.06, 0.08), blob(coat, 0, -0.11, 0.05, 0.1, 0.06, 0.06)] : []),
      ...[-1, 1].flatMap((s) => [
        blob(ruff ? pink : mat(0x8a4a1c, 0.2), s * 0.04, 0.02, 0.135, 0.02, 0.02, 0.012), blob(eye, s * 0.04, 0.02, 0.147, 0.011, 0.012, 0.008),
        blob(face, s * 0.15, 0.02, 0, 0.025, 0.045, 0.04), blob(coat, s * 0.11, -0.04, 0.04, 0.05, 0.08, 0.05),
      ]));
    const tail = group(0, 0.68, -0.42, tube(coat, tailPoints, 0.028));
    const legs = [[-0.13, 0.24], [0.13, 0.24], [-0.14, -0.26], [0.14, -0.26]].map(([x, z]) =>
      jointed(x, 0.6, z, [limb(coat, [0, 0, 0], [0, -0.28, 0.03], 0.085, 0.05), blob(coat, 0, -0.28, 0.03, 0.053, 0.053, 0.053)], -0.28, [limb(coat, [0, 0, 0.03], [0, -0.27, 0], 0.05, 0.035), blob(face, 0, -0.29, 0.05, 0.045, 0.028, 0.09)]));
    const g = assemble(body, head, tail, legs, 'bound', { look: 0.8, nod: 0.06, wag: 2.4, sweep: 0.3 });
    const outer = new THREE.Group();
    g.scale.setScalar(size);
    outer.add(g);
    outer.userData.animate = g.userData.animate;
    return outer;
  };
  const monkey = () => primate(rhesus, pink, 0.88, [[0, 0, 0], [0, 0.1, -0.16], [0, 0.02, -0.34]], false);
  // Black face, silver coat and the long arched tail
  const langur = () => primate(silver, black, 1, [[0, 0, 0], [0, 0.32, -0.2], [0, 0.72, -0.1], [0, 0.82, 0.22], [0, 0.6, 0.42]], true);
  return { cow, dog, monkey, langur };
}
