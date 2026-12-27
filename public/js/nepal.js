// Scenery that makes the route feel like Nepal: stupas, trees, people, wires and signs.
import * as THREE from 'three';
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
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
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
export function bake(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const byMaterial = new Map();
  const done = [];
  group.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    if (!byMaterial.has(o.material)) byMaterial.set(o.material, []);
    byMaterial.get(o.material).push(geo);
    done.push(o);
  });
  for (const o of done) o.removeFromParent();
  for (const [material, geos] of byMaterial) {
    const merged = new THREE.BufferGeometry();
    for (const name of material.vertexColors ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv']) {
      const size = name === 'uv' ? 2 : 3;
      const all = new Float32Array(geos.reduce((sum, g) => sum + g.attributes[name].array.length, 0));
      let at = 0;
      for (const g of geos) {
        all.set(g.attributes[name].array, at);
        at += g.attributes[name].array.length;
      }
      merged.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    group.add(new THREE.Mesh(merged, material));
  }
  return group;
}

// Lumpy foliage: darker underneath, lighter on top, with optional blossom
function canopy(low, high, blossom) {
  const geo = new THREE.IcosahedronGeometry(1, 5);
  const p = geo.attributes.position;
  const colours = new Float32Array(p.count * 3);
  const a = new THREE.Color(low);
  const b = new THREE.Color(high);
  const flower = new THREE.Color(blossom || high);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const lump = noise(x * 2.4 + 9, y * 2.4 + z * 2.1 + 9);
    const leaf = noise(x * 11 + 40, y * 11 + z * 9 + 40);
    const r = 0.72 + lump * 0.42 + leaf * 0.16;
    p.setXYZ(i, x * r, y * r * 0.82, z * r);
    c.copy(a).lerp(b, Math.min(1, Math.max(0, y * 0.45 + 0.35 + (leaf - 0.5) * 0.9)));
    if (blossom && leaf > 0.69) c.lerp(flower, 0.8);
    c.toArray(colours, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  return geo;
}

function pineGeometry() {
  const geo = new THREE.ConeGeometry(1, 2, 14, 5);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + noise(p.getX(i) * 6 + 20, p.getZ(i) * 6 + p.getY(i) * 5 + 20) * 0.45;
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function makeNature() {
  const bark = mat(0x4b382b, 0.95);
  const leaves = windy(mat(0xffffff, 0.95, { vertexColors: true }), 'tree', 0.12);
  const broad = canopy(0x1c3317, 0x5f7f35);
  const rhododendron = canopy(0x1b3018, 0x4c6b30, 0xc22a3c); // lali gurans, the national flower
  const needles = windy(mat(0x2c4a35, 0.95), 'tree', 0.07);
  const pine = pineGeometry();
  const trunk = new THREE.CylinderGeometry(0.14, 0.26, 1, 8);

  const tree = (kind, x, z, s) => {
    const g = new THREE.Group();
    const stem = mesh(trunk, bark, 0, 1.2, 0);
    stem.scale.y = 2.6;
    g.add(stem);
    if (kind === 'pine') {
      for (const [y, w, h] of [[2.6, 1.6, 1.3], [4, 1.25, 1.2], [5.3, 0.85, 1.1]]) {
        const layer = mesh(pine, needles, 0, y, 0);
        layer.scale.set(w, h, w);
        g.add(layer);
      }
    } else {
      const geo = kind === 'flower' ? rhododendron : broad;
      for (const [bx, by, bz, r] of [[0, 3.8, 0, 1.75], [0.95, 3.1, 0.5, 1.2], [-0.9, 3.2, -0.4, 1.25]]) {
        const blob = mesh(geo, leaves, bx, by, bz);
        blob.scale.setScalar(r);
        blob.rotation.y = bx * 3 + z;
        g.add(blob);
      }
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    g.rotation.y = x * 5 + z;
    return g;
  };

  // A stretch of open ground in place of one building
  return (seed, pines) => {
    const g = new THREE.Group();
    const r = (k) => noise(seed * 7.3 + k * 3.7 + 5, k * 1.9 + 3);
    if (pines) {
      for (let k = 0; k < 3; k++) g.add(tree('pine', (r(k) - 0.5) * 7, (k - 1) * 3.2, 0.75 + r(k + 5) * 0.6));
    } else {
      g.add(tree(seed % 2 ? 'flower' : 'broad', (r(1) - 0.5) * 4, -2.3, 0.85 + r(2) * 0.4));
      g.add(tree(seed % 3 ? 'broad' : 'flower', (r(3) - 0.5) * 6, 2.4, 0.7 + r(4) * 0.4));
    }
    return bake(g);
  };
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
  const eye = mat(0x15110f, 0.3);

  const person = (woman) => {
    const g = new THREE.Group();
    const top = woman ? dhaka : shirt;
    if (woman) {
      g.add(mesh(new THREE.CylinderGeometry(0.2, 0.29, 0.88, 18), dhaka, 0, 0.5, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.2, 18), patuka, 0, 0.98, 0));
    } else {
      for (const x of [-0.1, 0.1]) g.add(mesh(new THREE.CapsuleGeometry(0.085, 0.72, 4, 10), shirt, x, 0.5, 0));
    }
    for (const x of [-0.1, 0.1]) {
      const s = mesh(new THREE.SphereGeometry(0.09, 10, 8), shoe, x, 0.05, 0.05);
      s.scale.set(0.8, 0.6, 1.5);
      g.add(s);
    }
    const torso = mesh(new THREE.CapsuleGeometry(0.19, 0.32, 6, 16), woman ? dhaka : vest, 0, 1.2, 0);
    torso.scale.z = 0.72;
    g.add(torso, mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.14, 10), skin, 0, 1.52, 0));
    const head = mesh(new THREE.SphereGeometry(0.145, 20, 16), skin, 0, 1.7, 0);
    head.scale.set(0.9, 1.15, 0.98);
    g.add(head);
    for (const x of [-0.05, 0.05]) g.add(mesh(new THREE.SphereGeometry(0.016, 8, 6), eye, x, 1.72, 0.132));
    if (woman) {
      const h = mesh(new THREE.SphereGeometry(0.165, 18, 14), hair, 0, 1.74, -0.035);
      const fall = mesh(new THREE.CapsuleGeometry(0.1, 0.24, 4, 10), hair, 0, 1.52, -0.12);
      g.add(h, fall, mesh(new THREE.SphereGeometry(0.012, 6, 6), patuka, 0, 1.76, 0.14));
    } else {
      const topi = mesh(new THREE.CylinderGeometry(0.115, 0.15, 0.17, 18), dhaka, 0, 1.87, 0);
      topi.rotation.z = -0.1;
      g.add(topi, mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, 1.4), hair, 0, 1.71, -0.02));
    }
    // Upper arms out, forearms in to joined palms
    for (const s of [-1, 1]) {
      const upper = mesh(new THREE.CapsuleGeometry(0.052, 0.24, 4, 8), top, s * 0.235, 1.2, 0.04);
      upper.rotation.z = s * 0.22;
      const fore = mesh(new THREE.CapsuleGeometry(0.045, 0.22, 4, 8), top, s * 0.14, 1.13, 0.17);
      fore.rotation.set(0.9, 0, s * 0.95);
      const palm = mesh(new THREE.CapsuleGeometry(0.026, 0.11, 4, 8), skin, s * 0.02, 1.28, 0.25);
      palm.rotation.x = 0.15;
      g.add(upper, fore, palm);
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
