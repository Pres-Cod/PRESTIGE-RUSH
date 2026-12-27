// Scenery that makes the route feel like Nepal: stupas, trees, people, wires and signs.
import { hasPhoto, photoMap } from './photos.js';
import { garment, taper, lump, personHead } from './people.js';
import * as THREE from 'three';
import { LIGHT, SHARPNESS, forDevice } from './device.js';
import { noise } from './art.js';
import { createDhakaTexture } from './textures.js';

export const mat = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const mesh = (geo, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
};

export function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const map = new THREE.CanvasTexture(forDevice(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = SHARPNESS;
  return map;
}

// One breeze for the whole street. Cloth hangs from its top edge ('hang') or a pole ('fly'); trees sway from the ground.
export const breeze = { value: 0 };
export function windy(material, kind, amount) {
  const free = { hang: '(1.0 - uv.y)', fly: 'uv.x', tree: 'max(0.0, position.y - 1.0) * 0.25' }[kind];
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBreeze = breeze;
    shader.vertexShader = `uniform float uBreeze;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float gust = 0.65 + 0.35 * sin(uBreeze * 0.7 + position.z * 0.15);
      float loose = ${free} * ${amount.toFixed(3)} * gust;
      ${kind === 'tree'
        ? 'transformed.xz += vec2(sin(uBreeze * 1.3 + position.z), cos(uBreeze * 1.1 + position.x)) * loose + sin(uBreeze * 4.0 + position.yz * 3.0) * loose * 0.2;'
        : 'transformed += normal * loose * (sin(uBreeze * 3.4 + position.x * 3.0 + position.y * 4.0 + position.z * 3.0) + 0.4 * sin(uBreeze * 7.1 + position.y * 9.0 + position.x * 5.0));'}`
    );
  };
  material.customProgramCacheKey = () => `breeze-${kind}-${amount}`;
  return material;
}

// Merge a group's meshes into one per material, so a detailed model costs only a few draw calls
// Phones go further: plain colours are painted onto the shape itself, so all of them share one material.
const painted = new Map();
function paintedMaterial(m) {
  if (!LIGHT || m.userData.live || m.map || m.transparent || m.vertexColors || m.emissive?.getHex()) return null;
  const cloth = m.customProgramCacheKey().startsWith('breeze') ? m.customProgramCacheKey() : '';
  const key = `${cloth}${m.isMeshBasicMaterial ? 'flat' : ''}${m.side}`;
  if (!painted.has(key)) {
    const Kind = m.isMeshBasicMaterial ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    const shared = new Kind({ vertexColors: true, side: m.side });
    if (cloth) {
      shared.onBeforeCompile = m.onBeforeCompile;
      shared.customProgramCacheKey = m.customProgramCacheKey;
    }
    painted.set(key, shared);
  }
  return painted.get(key);
}

export function bake(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const byMaterial = new Map();
  const done = [];
  group.traverse((o) => {
    if (!o.isMesh || (Array.isArray(o.material) && !LIGHT)) return;
    const whole = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    whole.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    const sides = Array.isArray(o.material) ? whole.groups.map((g) => [o.material[g.materialIndex], g.start, g.start + g.count]) : [[o.material, 0, whole.attributes.position.count]];
    for (const [material, from, to] of sides) {
      const shared = paintedMaterial(material);
      const kept = shared || material;
      if (!byMaterial.has(kept)) byMaterial.set(kept, []);
      byMaterial.get(kept).push({ geo: whole, from, to, colour: shared && material.color });
    }
    done.push(o);
  });
  for (const o of done) o.removeFromParent();
  for (const [material, pieces] of byMaterial) {
    const merged = new THREE.BufferGeometry();
    const total = pieces.reduce((sum, p) => sum + p.to - p.from, 0);
    for (const name of material.vertexColors ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv']) {
      const size = name === 'uv' ? 2 : 3;
      const all = new Float32Array(total * size);
      let at = 0;
      for (const { geo, from, to, colour } of pieces) {
        if (name === 'color' && colour) for (let i = 0; i < to - from; i++) colour.toArray(all, at + i * 3);
        else all.set(geo.attributes[name].array.subarray(from * size, to * size), at);
        at += (to - from) * size;
      }
      merged.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    group.add(new THREE.Mesh(merged, material));
  }
  return group;
}

// Trees are built from leaf-covered cards: small twigs drawn once and scattered over the crown
function twigTexture(pine) {
  const map = paint(256, 256, (ctx) => {
    ctx.translate(128, 0);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6b5a48';
    ctx.lineWidth = pine ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(0, 14);
    ctx.stroke();
    if (pine) {
      // Side shoots carrying dense needles, shorter towards the tip
      for (let y = 246; y > 10; y -= 11) {
        const reach = 24 + 88 * Math.min(1, y / 190);
        for (const s of [-1, 1]) {
          const ex = s * reach * (0.8 + Math.random() * 0.25);
          const ey = y - reach * 0.55;
          for (let k = 0; k <= 1; k += 0.045) {
            const v = 120 + Math.random() * 135;
            ctx.strokeStyle = `rgb(${v * 0.86},${v},${v * 0.84})`;
            ctx.lineWidth = 2.6;
            for (const lean of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(ex * k, y + (ey - y) * k);
              ctx.lineTo(ex * k + s * 9 + lean * 5, y + (ey - y) * k - 8 + lean * 7);
              ctx.stroke();
            }
          }
        }
      }
    } else {
      for (let i = 0; i < 95; i++) {
        const v = 120 + Math.random() * 135;
        ctx.save();
        const r = Math.sqrt(Math.random()) * 104;
        const a = Math.random() * Math.PI * 2;
        ctx.translate(Math.cos(a) * r, 128 + Math.sin(a) * r);
        ctx.rotate(Math.random() * Math.PI * 2);
        ctx.fillStyle = `rgb(${v * 0.92},${v},${v * 0.8})`;
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.quadraticCurveTo(12, -2, 0, 17);
        ctx.quadraticCurveTo(-12, -2, 0, -17);
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,70,40,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }
  });
  return map;
}

function grassTuftTexture() {
  return paint(128, 128, (ctx) => {
    for (let i = 0; i < 46; i++) {
      const x = 20 + Math.random() * 88;
      const v = 120 + Math.random() * 135;
      ctx.strokeStyle = `rgb(${v * 0.95},${v},${v * 0.72})`;
      ctx.lineWidth = 2 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(x, 128);
      ctx.quadraticCurveTo(x, 70, x + (Math.random() - 0.5) * 60, 8 + Math.random() * 60);
      ctx.stroke();
    }
  });
}

// cards: [centre, right edge, up edge, outward normal, colour]
function cardGeometry(cards) {
  const position = [];
  const normal = [];
  const uv = [];
  const color = [];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [c, r, u, n, col] of cards) {
    // Both faces share the outward normal, so the crown is lit as one soft volume
    for (const order of [[0, 1, 2, 0, 2, 3], [0, 2, 1, 0, 3, 2]]) {
      for (const i of order) {
        const [a, b] = corners[i];
        position.push(c.x + r.x * a + u.x * b, c.y + r.y * a + u.y * b, c.z + r.z * a + u.z * b);
        normal.push(n.x, n.y, n.z);
        uv.push(a * 0.5 + 0.5, b * 0.5 + 0.5);
        color.push(col.r, col.g, col.b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return geo;
}

const anyWay = () => new THREE.Vector3().randomDirection();

function crownGeometry(dark, light, blossom) {
  const a = new THREE.Color(dark);
  const b = new THREE.Color(light);
  const cards = [];
  for (let i = 0; i < (LIGHT ? 48 : 85); i++) {
    const out = anyWay();
    const depth = 0.5 + Math.random() * 0.5;
    const c = out.clone().multiplyScalar(depth);
    c.y *= 0.8;
    const right = anyWay().cross(out).normalize();
    const up = right.clone().cross(anyWay()).normalize();
    const size = (LIGHT ? 0.39 : 0.3) + Math.random() * 0.16;
    // Inner and lower leaves sit in shade
    const lit = Math.max(0, Math.min(1, (depth - 0.5) * 1.1 + out.y * 0.35 + 0.15 + (Math.random() - 0.5) * 0.3));
    const col = a.clone().lerp(b, lit);
    if (blossom && depth > 0.72 && Math.random() < 0.42) col.set(blossom);
    cards.push([c, right.multiplyScalar(size), up.multiplyScalar(size), out.clone().add(new THREE.Vector3(0, 0.45, 0)).normalize(), col]);
  }
  return cardGeometry(cards);
}

function pineGeometry() {
  const cards = [];
  const tiers = 13;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1);
    const reach = 1.95 * (1 - k) ** 0.85 + 0.28;
    const count = Math.round(9 - k * 4);
    for (let i = 0; i < count; i++) {
      const turn = ((i + (t % 2) * 0.5 + Math.random() * 0.4) / count) * Math.PI * 2;
      const long = reach * (0.8 + Math.random() * 0.3);
      const droop = -0.38 + k * 0.7 + (Math.random() - 0.5) * 0.2;
      const along = new THREE.Vector3(Math.cos(turn) * Math.cos(droop), Math.sin(droop), Math.sin(turn) * Math.cos(droop));
      const side = new THREE.Vector3(-Math.sin(turn), (Math.random() - 0.5) * 0.7, Math.cos(turn)).normalize();
      const col = new THREE.Color(0x2a4530).lerp(new THREE.Color(0x769a66), 0.2 + k * 0.4 + Math.random() * 0.35);
      cards.push([along.clone().multiplyScalar(long / 2).add(new THREE.Vector3(0, 1.3 + k * 5, 0)), side.multiplyScalar(long * 0.42), along.clone().multiplyScalar(long / 2), new THREE.Vector3(along.x, 0.75, along.z).normalize(), col]);
    }
  }
  return cardGeometry(cards);
}

export function makeNature() {
  const bark = hasPhoto('bark') ? mat(0xffffff, 0.95, { map: photoMap('bark', '#6b5443', 1, 2) }) : mat(0x4b382b, 0.95);
  const foliage = (pine, sway) => windy(mat(0xffffff, 0.8, { vertexColors: true, map: twigTexture(pine), alphaTest: 0.4, alphaToCoverage: true }), 'tree', sway);
  const leaves = foliage(false, 0.12);
  const needles = foliage(true, 0.07);
  const broad = [0, 1].map(() => crownGeometry(0x33521f, 0xa3c25c));
  const rhododendron = [0, 1].map(() => crownGeometry(0x2f4f24, 0x86a850, 0xe03a50)); // lali gurans, the national flower
  const pine = [0, 1, 2].map(pineGeometry);
  const trunk = new THREE.CylinderGeometry(0.1, 0.24, 1, 10);
  const blades = mat(0xffffff, 0.9, { vertexColors: true, map: grassTuftTexture(), alphaTest: 0.35, alphaToCoverage: true });
  const tufts = [0, 1, 2].map(() => cardGeometry([0, 1, 2].map((k) => {
    const a = (k / 3) * Math.PI + Math.random() * 0.4;
    return [new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32), new THREE.Vector3(0, 0.21, 0), new THREE.Vector3(0, 1, 0), new THREE.Color(0x8fa455).multiplyScalar(0.75 + Math.random() * 0.4)];
  })));

  const tree = (kind, x, z, s) => {
    const g = new THREE.Group();
    const stem = mesh(trunk, bark, 0, kind === 'pine' ? 2.9 : 1.5, 0);
    stem.scale.y = kind === 'pine' ? 5.8 : 3;
    g.add(stem);
    const pickOf = (list) => list[Math.abs(Math.round(x * 7 + z * 3)) % list.length];
    if (kind === 'pine') g.add(mesh(pickOf(pine), needles));
    else {
      for (const [bx, by, bz, r] of [[0, 4, 0, 1.85], [1.05, 3.2, 0.5, 1.35], [-1, 3.3, -0.4, 1.4], [0.1, 3.1, -1, 1.2]]) {
        const limb = mesh(trunk, bark, bx * 0.5, 2.3, bz * 0.5);
        limb.scale.set(0.45, 1.7, 0.45);
        limb.rotation.set(bz * 0.5, 0, -bx * 0.55);
        const blob = mesh(pickOf(kind === 'flower' ? rhododendron : broad), leaves, bx, by, bz);
        blob.scale.setScalar(r);
        blob.rotation.y = bx * 3 + z;
        g.add(limb, blob);
      }
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    g.rotation.y = x * 5 + z;
    return g;
  };

  // A stretch of open ground in place of one building
  const plant = (seed, pines) => {
    const g = new THREE.Group();
    const r = (k) => noise(seed * 7.3 + k * 3.7 + 5, k * 1.9 + 3);
    if (pines) {
      for (let k = 0; k < 3; k++) g.add(tree('pine', (r(k) - 0.5) * 7, (k - 1) * 3.2, 0.75 + r(k + 5) * 0.6));
    } else {
      g.add(tree(seed % 2 ? 'flower' : 'broad', (r(1) - 0.5) * 4, -2.3, 0.85 + r(2) * 0.4));
      g.add(tree(seed % 3 ? 'broad' : 'flower', (r(3) - 0.5) * 6, 2.4, 0.7 + r(4) * 0.4));
    }
    // Tufts of grass, thicker near the trunks
    for (let k = 0; k < 26; k++) {
      const tuft = mesh(tufts[k % 3], blades, (Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9.4);
      tuft.scale.setScalar(0.6 + Math.random() * 0.8);
      tuft.rotation.y = Math.random() * 6;
      g.add(tuft);
    }
    return bake(g);
  };
  if (!LIGHT) return plant;
  // A few groves shared all along the street, each turned and sized differently
  const grown = {};
  return (seed, pines) => (grown[`${pines}${seed % 4}`] ??= plant(seed % 4, pines)).clone();
}

// Whitewashed dome, painted eyes and a gilded thirteen-step spire
export function makeStupa() {
  const white = mat(0xeee8da, 0.8);
  const gold = mat(0xc8952f, 0.35, { metalness: 0.7 });
  const face = mat(0xffffff, 0.6, {
    map: paint(256, 192, (ctx) => {
      ctx.fillStyle = '#d9a63c';
      ctx.fillRect(0, 0, 256, 192);
      ctx.strokeStyle = '#7d1f22';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, 244, 180);
      for (const s of [-1, 1]) {
        const x = 128 + s * 54;
        ctx.fillStyle = '#f7f3e8';
        ctx.beginPath();
        ctx.moveTo(x - 38, 92);
        ctx.quadraticCurveTo(x, 58, x + 38, 92);
        ctx.quadraticCurveTo(x, 110, x - 38, 92);
        ctx.fill();
        ctx.fillStyle = '#1f3f7a';
        ctx.beginPath();
        ctx.arc(x, 87, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1b1b22';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(x - 40, 91);
        ctx.quadraticCurveTo(x, 54, x + 40, 91);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 38, 62);
        ctx.quadraticCurveTo(x, 34, x + 38, 58);
        ctx.stroke();
      }
      // The nose is the Nepali numeral one, for unity
      ctx.beginPath();
      ctx.arc(128, 112, 9, Math.PI * 0.9, Math.PI * 2.5);
      ctx.quadraticCurveTo(116, 134, 134, 148);
      ctx.stroke();
    }),
  });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(7.2, 0.8, 7.2), white, 0, 0.4, 0), mesh(new THREE.BoxGeometry(6, 0.8, 6), white, 0, 1.2, 0));
  const dome = mesh(new THREE.SphereGeometry(2.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 1.6, 0);
  dome.scale.y = 0.9;
  g.add(dome, mesh(new THREE.BoxGeometry(1.7, 1.25, 1.7), face, 0, 4.6, 0), mesh(new THREE.BoxGeometry(2, 0.18, 2), gold, 0, 5.3, 0));
  for (let k = 0; k < 9; k++) {
    const r = 0.85 - k * 0.08;
    g.add(mesh(new THREE.CylinderGeometry(r - 0.05, r, 0.24, 20), gold, 0, 5.55 + k * 0.27, 0));
  }
  g.add(mesh(new THREE.ConeGeometry(0.24, 1, 12), gold, 0, 8.4, 0));

  // Prayer flags from the spire down to the base
  const colours = [0x2a69b8, 0xf8f5ef, 0xd13b40, 0x2e8b57, 0xf2c138].map(
    (c) => windy(new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), 'hang', 0.12)
  );
  const flag = new THREE.PlaneGeometry(0.34, 0.3);
  for (const [dx, dz] of [[3.4, 3.4], [-3.4, 3.4]]) {
    for (let k = 1; k < 14; k++) {
      const q = k / 14;
      g.add(mesh(flag, colours[k % 5], dx * q, 8.2 - 7 * q - Math.sin(q * Math.PI) * 0.9, dz * q));
    }
  }
  return bake(g);
}

// Carved stone temple in the tapering shikhara style, like Patan's Krishna Mandir
export function makeShikhara() {
  const stone = mat(0x9a9184, 0.95);
  const dim = mat(0x6d665c, 0.95);
  const gold = mat(0xc8952f, 0.35, { metalness: 0.7 });
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(6.4, 0.5, 6.4), dim, 0, 0.25, 0), mesh(new THREE.BoxGeometry(5.4, 0.5, 5.4), stone, 0, 0.75, 0));
  // Two pillared arcades, then the ribbed spire
  for (const [y, w] of [[1, 4.4], [3.5, 3.5]]) {
    g.add(mesh(new THREE.BoxGeometry(w * 0.6, 2.2, w * 0.6), dim, 0, y + 1.1, 0), mesh(new THREE.BoxGeometry(w + 0.5, 0.3, w + 0.5), stone, 0, y + 2.35, 0));
    for (let k = 0; k < 16; k++) {
      const side = Math.floor(k / 4);
      const along = ((k % 4) / 4 - 0.5) * w;
      const [x, z] = [[along, -w / 2], [w / 2, along], [-along, w / 2], [-w / 2, -along]][side];
      g.add(mesh(new THREE.CylinderGeometry(0.12, 0.15, 2.2, 8), stone, x, y + 1.1, z));
      if (k % 4 === 0) g.add(mesh(new THREE.ConeGeometry(0.36, 1.1, 8), stone, x * 0.96, y + 3, z * 0.96));
    }
  }
  for (let k = 0; k < 10; k++) {
    const w = 2.3 * Math.cos((k / 10) * 1.32);
    g.add(mesh(new THREE.BoxGeometry(w, 0.46, w), stone, 0, 6.2 + k * 0.46, 0), mesh(new THREE.BoxGeometry(w * 0.45, 0.46, w * 1.14), stone, 0, 6.2 + k * 0.46, 0), mesh(new THREE.BoxGeometry(w * 1.14, 0.46, w * 0.45), stone, 0, 6.2 + k * 0.46, 0));
  }
  g.add(mesh(new THREE.SphereGeometry(0.42, 16, 10), gold, 0, 10.95, 0), mesh(new THREE.ConeGeometry(0.16, 0.9, 10), gold, 0, 11.7, 0));
  return bake(g);
}

// A couple in Nepali dress, greeting travellers with a namaste
export function makeCouple() {
  const skin = mat(0xb07a52, 0.6);
  const hair = mat(0x17110f, 0.6);
  const shirt = mat(0xe9e4d8, 0.9);
  const vest = mat(0x1c2444, 0.85);
  const patuka = mat(0xb02a2a, 0.9);
  const shoe = mat(0x2a211c, 0.7);
  const map = createDhakaTexture();
  const dhaka = mat(0xffffff, 0.85, { map });

  const person = (woman) => {
    const g = new THREE.Group();
    const top = woman ? dhaka : shirt;
    if (woman) {
      g.add(
        garment([[0.27, 0.07], [0.262, 0.1], [0.24, 0.45], [0.205, 0.78], [0.165, 0.98]], dhaka, 0.07, 0.85),
        garment([[0.175, 0.9], [0.18, 0.92], [0.172, 1.06], [0.165, 1.08]], patuka, 0.03, 0.78),
        garment([[0.16, 1.02], [0.165, 1.1], [0.185, 1.27], [0.178, 1.36], [0.115, 1.44], [0.06, 1.48]], dhaka, 0.02)
      );
    } else {
      for (const s of [-1, 1]) g.add(taper([s * 0.075, 0.92, 0], [s * 0.095, 0.5, 0.01], 0.1, 0.082, shirt), taper([s * 0.095, 0.52, 0.01], [s * 0.1, 0.09, 0], 0.082, 0.052, shirt));
      g.add(
        garment([[0.205, 0.76], [0.2, 0.8], [0.172, 0.97], [0.16, 1.05]], shirt, 0.06, 0.74),
        garment([[0.182, 0.94], [0.185, 0.97], [0.185, 1.1], [0.212, 1.29], [0.202, 1.38], [0.13, 1.46], [0.075, 1.49]], vest, 0.025)
      );
    }
    for (const s of [-1, 1]) g.add(lump(shoe, s * 0.1, 0.045, 0.05, 0.05, 0.045, 0.125), taper([s * 0.03, 1.455, -0.01], [s * (woman ? 0.165 : 0.185), 1.375, 0], 0.045, 0.058, woman ? dhaka : vest), lump(top, s * (woman ? 0.175 : 0.2), 1.365, 0, 0.06));
    const head = personHead(skin, hair, woman ? 'long' : 'short');
    head.position.y = 1.65;
    g.add(head);
    if (woman) g.add(lump(patuka, 0, 1.692, 0.119, 0.008));
    else {
      const topi = mesh(new THREE.CylinderGeometry(0.095, 0.128, 0.14, 24), dhaka, 0, 1.765, -0.01);
      topi.rotation.z = -0.08;
      g.add(topi);
    }
    // Upper arms down, forearms up to joined palms
    for (const s of [-1, 1]) {
      const shoulder = woman ? 0.18 : 0.2;
      g.add(
        taper([s * shoulder, 1.365, 0], [s * 0.255, 1.12, 0.03], 0.058, 0.048, top),
        lump(top, s * 0.255, 1.12, 0.03, 0.049),
        taper([s * 0.255, 1.12, 0.03], [s * 0.045, 1.2, 0.2], 0.048, 0.036, top),
        taper([s * 0.05, 1.2, 0.197], [s * 0.018, 1.23, 0.222], 0.027, 0.024, skin),
        lump(skin, s * 0.015, 1.285, 0.235, 0.012, 0.055, 0.032),
        lump(skin, s * 0.012, 1.345, 0.238, 0.01, 0.045, 0.024)
      );
    }
    return g;
  };
  const man = person(false);
  const woman = person(true);
  man.position.x = -0.36;
  woman.position.x = 0.36;
  woman.scale.setScalar(0.94);
  man.updateMatrixWorld(true);
  woman.updateMatrixWorld(true);
  const g = new THREE.Group();
  g.add(bake(man), bake(woman));
  return g;
}

// Kathmandu's tangled street wires, one 25 m stretch at a time
export function makeWires(side) {
  const g = new THREE.Group();
  const concrete = mat(0x8d8880, 0.95);
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.15, 7.4, 10), concrete, 0, 3.7, 0), mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), concrete, 0, 6.9, 0));
  const line = new THREE.LineBasicMaterial({ color: 0x1b1a1c });
  for (let k = 0; k < 6; k++) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const q = i / 14;
      pts.push(new THREE.Vector3((k % 3 - 1) * 0.45, 6.95 - (k > 2 ? 0.7 : 0) - Math.sin(q * Math.PI) * (0.5 + k * 0.13), -q * 25));
    }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), line));
  }
  g.position.x = side * 7.15;
  return g;
}

export function grassMaterial() {
  if (hasPhoto('grass')) return mat(0xffffff, 1, { map: photoMap('grass', '#6f7f43', 1, 1), transparent: true, opacity: 0 });
  const map = paint(512, 512, (ctx) => {
    const img = ctx.createImageData(512, 512);
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const patch = noise(x / 60, y / 60);
        const f = 0.7 + patch * 0.35 + (Math.random() - 0.5) * 0.35;
        const dry = noise(x / 28 + 50, y / 28 + 50);
        img.data.set([(74 + dry * 46) * f, (100 + dry * 14) * f, 48 * f, 255], (y * 512 + x) * 4);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  return mat(0xffffff, 1, { map, transparent: true, opacity: 0 });
}

// Notice board carrying one of the Nepal campaign logos
export function posterTexture(img) {
  return paint(640, 640, (ctx) => {
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, 640, 640);
    if (img) ctx.drawImage(img, 30, 30, 580, 580);
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#7a4a30';
    ctx.strokeRect(8, 8, 624, 624);
  });
}

// Gateway sign for the next place on the route, in Nepali and English
export function gateTexture(nepali, english) {
  return paint(1024, 232, (ctx) => {
    ctx.fillStyle = '#5b1d1f';
    ctx.fillRect(0, 0, 1024, 232);
    ctx.strokeStyle = '#e0b050';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 996, 204);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff6e2';
    ctx.font = 'bold 92px "Kohinoor Devanagari", "Noto Sans Devanagari", Mangal, serif';
    ctx.fillText(nepali, 512, 92, 900);
    ctx.fillStyle = '#f0c566';
    ctx.font = 'bold 50px Georgia, serif';
    ctx.fillText(english, 512, 176, 900);
  });
}
