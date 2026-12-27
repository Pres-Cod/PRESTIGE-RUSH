// Everything standing or walking in the road.
// type says how to beat it: 'truck' (go round), 'low' (jump) or 'high' (duck).
import * as THREE from 'three';
import { stepEach } from './device.js';
import { carpetMaterial, shade, weather, woodMaterial } from './art.js';
import { makeAnimals } from './animals.js';
import { bake, mat, mesh, paint, windy } from './nepal.js';
import { BRAND, createDhakaTexture, createDuckSignTexture, createRugRollTexture, createSpiralCapTexture, createTruckTexture } from './textures.js';

// Dust and mud, heaviest towards the wheels
function grime(ctx, w, h) {
  const g = ctx.createLinearGradient(0, h * 0.45, 0, h);
  g.addColorStop(0, 'rgba(120,98,70,0)');
  g.addColorStop(1, 'rgba(104,84,60,0.6)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  weather(ctx, w, h, 0.08, 0.25);
}

// Box with softened edges that catch the light; keeps the usual six faces and picture layout
function softBox(w, h, d) {
  const least = Math.min(w, h, d);
  if (least < 0.2) return new THREE.BoxGeometry(w, h, d);
  const r = Math.min(0.09, least * 0.18);
  const geo = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
  const { position: p, normal: n, uv } = geo.attributes;
  const half = [w / 2, h / 2, d / 2];
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)];
    const inner = at.map((c, k) => Math.sign(c) * (half[k] - r));
    const face = [n.getX(i), n.getY(i), n.getZ(i)];
    v.set(...at.map((c, k) => (Math.abs(face[k]) > 0.5 ? face[k] : Math.abs(c) > half[k] - 1e-4 ? Math.sign(c) : 0))).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, inner[0] + v.x * r, inner[1] + v.y * r, inner[2] + v.z * r);
    // Side faces run along z, the others along x; the top and bottom go back along z
    const across = Math.abs(face[0]) > 0.5 ? d : w;
    const up = Math.abs(face[1]) > 0.5 ? d : h;
    const slide = (t, size) => (t < 0.1 || t > 0.9 ? t : t < 0.5 ? r / size : 1 - r / size);
    uv.setXY(i, slide(uv.getX(i), across), slide(uv.getY(i), up));
  }
  return geo;
}
const block = (w, h, d, material, x, y, z) => mesh(softBox(w, h, d), material, x, y, z);
// Lacquered vehicle paint
const lacquer = (color, roughness, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.7, clearcoatRoughness: 0.22, ...extra });

// How many of each to keep ready. len and top are what the carpet can hit.
const STOCK = {
  truck: [
    ['goods', 6, 7, 3.3], ['bus', 5, 7, 3.4], ['tempo', 3, 3.4, 2.6], ['taxi', 3, 4, 1.9], ['cow', 5, 2.6, 2],
    ['tractor', 3, 6.6, 2.3], ['rickshaw', 3, 3, 2.4], ['cart', 4, 2.6, 2.4],
  ],
  low: [
    ['rug', 4, 0.9], ['baskets', 4, 0.9], ['pots', 4, 0.9], ['dog', 6, 0.9], ['monkey', 6, 0.9], ['langur', 4, 0.9],
    ['bricks', 4, 0.9], ['sacks', 4, 0.9], ['roadwork', 4, 0.9],
  ],
  high: [['gate', 7, 0.9], ['shawls', 8, 0.9], ['bamboo', 7, 0.9], ['banner', 8, 0.9]],
};
export const ANIMALS = ['cow', 'dog', 'monkey', 'langur'];
export const VEHICLES = ['goods', 'bus', 'tempo', 'taxi', 'tractor', 'rickshaw'];

export function* makeObstacles(deliveryMat) {
  const gold = mat(BRAND.goldHex, 0.4, { metalness: 0.3 });
  const dark = mat(0x1a1a22, 0.8);
  const glass = mat(0x1c2831, 0.12, { metalness: 0.5 });
  const chrome = mat(0xb9bcc0, 0.3, { metalness: 0.8 });
  const red = new THREE.MeshBasicMaterial({ color: 0xff4438 });
  const wood = woodMaterial(0x7a4a30);
  const bamboo = mat(0xb49a58, 0.7);
  const wicker = mat(0xffffff, 0.95, {
    map: paint(128, 128, (ctx) => {
      for (let y = 0; y < 128; y += 8) {
        for (let x = 0; x < 128; x += 8) {
          ctx.fillStyle = (x + y) % 16 ? '#a9804a' : '#6f4d28';
          ctx.fillRect(x, y, 7, 7);
        }
      }
    }),
  });
  const orange = mat(0xf07f1c, 0.55);
  const greens = mat(0x4d7a33, 0.9);
  const clay = mat(0xa9522f, 0.85);
  const skin = mat(0xa86e48, 0.6);
  const shirt = mat(0xe9e4d8, 0.9);
  const roll = carpetMaterial(createRugRollTexture(), 16, 12);
  const cap = mat(0xffffff, 0.8, { map: createSpiralCapTexture() });
  const sign = new THREE.MeshBasicMaterial({ map: createDuckSignTexture() });
  const marigold = [mat(0xff8a1f, 0.9), mat(0xffc52e, 0.9)];
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 2.3, 16);
  const flower = new THREE.SphereGeometry(0.13, 8, 6);
  const animals = makeAnimals();

  const wheels = (zs, r = 1, width = 1) => zs.flatMap((z) => [[dark, r, width], [chrome, r * 0.5, width * 1.02]].map(([m, size, wide]) => {
    const w = mesh(wheel, m, 0, 0.42 * r, z);
    w.rotation.z = Math.PI / 2;
    w.scale.set(size, wide, size);
    return w;
  }));

  // Panelled truck sides with hand-painted flowers, borders and road dust
  const panels = (c) => lacquer(0xffffff, 0.5, {
    metalness: 0.2,
    map: paint(768, 360, (ctx) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 768, 360);
      ctx.fillStyle = '#e0ad45';
      ctx.fillRect(0, 0, 768, 16);
      ctx.fillRect(0, 262, 768, 10);
      for (let k = 0; k < 5; k++) {
        const x = 14 + k * 150;
        ctx.fillStyle = shade(c, 1.35);
        ctx.fillRect(x, 34, 138, 210);
        ctx.fillStyle = shade(c, 0.75);
        ctx.fillRect(x + 9, 43, 120, 192);
        for (let n = 0; n < 8; n++) {
          const a = (n / 8) * Math.PI * 2;
          ctx.fillStyle = n % 2 ? '#f3e7cd' : k % 2 ? '#e8743a' : '#e8c04a';
          ctx.beginPath();
          ctx.arc(x + 69 + Math.cos(a) * 32, 139 + Math.sin(a) * 32, 16, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#b02a30';
        ctx.beginPath();
        ctx.arc(x + 69, 139, 19, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let x = 0; x < 768; x += 32) {
        ctx.fillStyle = (x / 32) % 2 ? '#b02a30' : '#f3e7cd';
        ctx.beginPath();
        ctx.moveTo(x, 274);
        ctx.lineTo(x + 16, 304);
        ctx.lineTo(x + 32, 274);
        ctx.fill();
      }
      grime(ctx, 768, 360);
    }),
  });
  const trucks = [
    ['#2b5f4c', 'HORN PLEASE'], ['#2c4f78', 'नेपाल घुमौं'], ['#94402c', 'VISIT NEPAL'], ['#5c3a68', 'फेरि भेटौंला'], ['#8a6a1f', 'SLOW DRIVE'],
  ].map(([c, text]) => ({
    cab: mat(c, 0.38, { metalness: 0.35 }),
    side: panels(c),
    back: mat(0xffffff, 0.6, { map: createTruckTexture(c, text) }),
  }));
  const navy = lacquer(BRAND.navyHex, 0.38, { metalness: 0.35 });
  trucks.push({ cab: navy, side: navy, back: deliveryMat });
  const tarp = mat(0x4a5148, 0.95);

  // Local buses, painted by route
  const buses = [['#1f5fa8', '#f1efe8', 'काठमाडौं – पोखरा'], ['#2f7d4f', '#f3e9c9', 'पाटन – थमेल'], ['#b5352f', '#f1efe8', 'काठमाडौं – लुम्बिनी'], ['#d8d4c8', '#1f6f7d', 'भक्तपुर – रत्नपार्क'], ['#c9831f', '#4b1f24', 'जोमसोम – पोखरा']].map(([main, band, route]) => ({
    paint: lacquer(main, 0.45, { metalness: 0.15 }),
    side: lacquer(0xffffff, 0.45, {
      map: paint(1024, 384, (ctx) => {
        ctx.fillStyle = main;
        ctx.fillRect(0, 0, 1024, 384);
        ctx.fillStyle = band;
        ctx.fillRect(0, 190, 1024, 70);
        for (let k = 0; k < 7; k++) {
          ctx.fillStyle = '#15202a';
          ctx.beginPath();
          ctx.roundRect(24 + k * 142, 48, 122, 118, 12);
          ctx.fill();
          ctx.fillStyle = 'rgba(190,220,240,0.22)';
          ctx.fillRect(36 + k * 142, 58, 30, 98);
        }
        ctx.fillStyle = main;
        ctx.font = 'bold 52px "Kohinoor Devanagari", "Noto Sans Devanagari", Mangal, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(route, 512, 227, 900);
        grime(ctx, 1024, 384);
      }),
    }),
    back: lacquer(0xffffff, 0.45, {
      map: paint(384, 448, (ctx) => {
        ctx.fillStyle = main;
        ctx.fillRect(0, 0, 384, 448);
        ctx.fillStyle = '#15202a';
        ctx.beginPath();
        ctx.roundRect(46, 50, 292, 130, 22);
        ctx.fill();
        ctx.fillStyle = 'rgba(190,220,240,0.2)';
        ctx.fillRect(70, 60, 60, 110);
        ctx.fillStyle = band;
        ctx.fillRect(0, 204, 384, 82);
        ctx.fillStyle = main;
        ctx.font = 'bold 42px "Kohinoor Devanagari", "Noto Sans Devanagari", Mangal, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(route, 192, 246, 350);
        ctx.fillStyle = '#f2c138';
        ctx.fillRect(122, 338, 140, 50);
        ctx.fillStyle = '#1b1b1b';
        ctx.font = 'bold 30px "Kohinoor Devanagari", Mangal, sans-serif';
        ctx.fillText('बा २ ख ७०', 192, 364, 130);
        grime(ctx, 384, 448);
      }),
    }),
  }));

  const shawls = ['#8e2437', '#23566b', '#c07a2c', '#5a2f6b'].map((c, i) => mat(0xffffff, 0.9, {
    side: THREE.DoubleSide,
    map: paint(128, 192, (ctx) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 128, 192);
      ctx.strokeStyle = ['#e8c87a', '#e9dcc0', '#5b1d1f', '#e89aa0'][i];
      ctx.lineWidth = 3;
      for (const y of [14, 22, 160, 170]) ctx.strokeRect(-4, y, 136, 0.5);
      for (let x = 8; x < 128; x += 24) {
        ctx.beginPath();
        ctx.ellipse(x + 4, 140, 6, 12, 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }),
  }));
  shawls.push(mat(0xffffff, 0.9, { side: THREE.DoubleSide, map: createDhakaTexture() }));
  // The hanging ones move in the breeze; hats and hoods share the fabric but stay put
  const loose = shawls.map((m) => windy(m.clone(), 'hang', 0.11));
  const cloth = new THREE.PlaneGeometry(0.5, 1.2, 6, 10);
  const cp = cloth.attributes.position;
  for (let k = 0; k < cp.count; k++) cp.setZ(k, Math.sin(cp.getX(k) * 14) * 0.05 * (0.7 - cp.getY(k)));
  cloth.computeVertexNormals();

  const potGeo = new THREE.LatheGeometry(
    [[0, 0], [0.2, 0], [0.36, 0.2], [0.38, 0.36], [0.26, 0.55], [0.17, 0.6], [0.23, 0.7], [0.19, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 22);
  const basketGeo = new THREE.CylinderGeometry(0.42, 0.26, 0.66, 18, 1, true);

  const build = {
    goods: (g, i) => {
      const t = trucks[i % trucks.length];
      g.add(block(2.15, 2.3, 5.1, [t.side, t.side, t.cab, dark, t.back, t.cab], 0, 1.75, 0.95), block(2.05, 1.9, 1.5, t.cab, 0, 1.5, -2.6));
      g.add(block(2.08, 0.6, 0.9, glass, 0, 1.95, -2.75), block(1.8, 0.35, 1, t.cab, 0, 2.6, -2.5));
      g.add(block(2.22, 0.1, 5.2, tarp, 0, 2.94, 0.95), block(2.26, 0.12, 0.12, gold, 0, 2.92, 3.5), block(2.15, 0.22, 0.2, dark, 0, 0.5, 3.45));
      for (const x of [-0.82, 0.82]) g.add(block(0.3, 0.2, 0.06, red, x, 0.78, 3.52));
      g.add(...wheels([-2.4, 1.2, 2.5]));
    },
    bus: (g, i) => {
      const b = buses[i % buses.length];
      g.add(block(2.2, 2.35, 6.7, [b.side, b.side, b.paint, dark, b.back, b.paint], 0, 1.72, 0.1), block(2.05, 0.14, 6.5, b.paint, 0, 2.95, 0.1));
      g.add(block(2.24, 0.26, 0.22, chrome, 0, 0.55, 3.45), ...wheels([-2.2, 2.2]));
      for (const x of [-0.88, 0.88]) g.add(block(0.24, 0.36, 0.06, red, x, 1.02, 3.47));
      // Roof rack with luggage, and a ladder up to it
      for (const x of [-0.95, 0.95]) g.add(block(0.05, 0.05, 5.6, chrome, x, 3.26, 0.2));
      for (let k = 0; k < 6; k++) {
        g.add(block(1.95, 0.05, 0.05, chrome, 0, 3.12, -2.4 + k * 1.05));
        g.add(block(0.62 + (k % 3) * 0.2, 0.32 + (k % 2) * 0.12, 0.72, [tarp, clay, greens, wicker][(k + i) % 4], ((k % 3) - 1) * 0.42, 3.28, -2.2 + k * 0.95));
      }
      for (const x of [0.5, 0.78]) g.add(block(0.04, 2.3, 0.04, chrome, x, 1.95, 3.52));
      for (let k = 0; k < 6; k++) g.add(block(0.3, 0.04, 0.04, chrome, 0.64, 1 + k * 0.38, 3.52));
      // The driver leans out of the window, one arm raised
      const head = mesh(new THREE.SphereGeometry(0.17, 16, 12), skin, 1.24, 2.35, -2.3);
      const topi = mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.17, 16), shawls[4], 1.24, 2.54, -2.3);
      const arm = mesh(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), shirt, 1.42, 2.3, -2.1);
      arm.rotation.z = -0.5;
      g.add(head, topi, arm, mesh(new THREE.SphereGeometry(0.08, 10, 8), skin, 1.57, 2.6, -2.1), mesh(new THREE.SphereGeometry(0.22, 14, 10), shirt, 1.12, 2.08, -2.3));
    },
    tempo: (g, i) => {
      const body = i % 2 ? buses[1].paint : lacquer(0xe9e6dc, 0.45);
      g.add(block(1.65, 0.75, 2.7, body, 0, 0.95, 0.1), block(1.65, 0.14, 2.9, body, 0, 2.3, 0.05), block(1.5, 0.82, 2.5, glass, 0, 1.78, 0.05));
      for (const x of [-0.78, 0.78]) for (const z of [-1.15, 0.1, 1.38]) g.add(block(0.08, 0.95, 0.08, body, x, 1.8, z));
      g.add(block(1.3, 0.3, 0.06, gold, 0, 1.05, 1.48), block(1.7, 0.12, 0.24, dark, 0, 0.56, 1.5), ...wheels([1], 0.75, 0.72), ...wheels([-1.2], 0.75, 0.12));
      for (const x of [-0.66, 0.66]) g.add(block(0.18, 0.18, 0.06, red, x, 0.78, 1.48));
    },
    taxi: (g) => {
      const white = lacquer(0xeeeeea, 0.3, { metalness: 0.2 });
      const lower = mesh(new THREE.CapsuleGeometry(0.42, 2.9, 8, 18), white, 0, 0.72, 0);
      lower.rotation.x = Math.PI / 2;
      lower.scale.set(1.95, 1, 0.8);
      const cabin = mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.62, 4, 1), glass, 0, 1.32, 0.15);
      cabin.rotation.y = Math.PI / 4;
      cabin.geometry.rotateY(Math.PI / 4);
      cabin.rotation.y = 0;
      cabin.scale.set(0.86, 1, 1.25);
      g.add(lower, cabin, block(1.12, 0.06, 1.65, white, 0, 1.65, 0.15), block(0.62, 0.2, 0.24, gold, 0, 1.79, 0.1));
      g.add(block(1.5, 0.14, 0.14, dark, 0, 0.5, 1.82), block(0.5, 0.18, 0.05, gold, 0, 0.7, 1.87), ...wheels([-1.15, 1.15], 0.72, 0.68));
      for (const x of [-0.62, 0.62]) g.add(block(0.24, 0.17, 0.08, red, x, 0.86, 1.72));
    },
    // Tractor hauling a trailer of sand, driver up on the seat
    tractor: (g, i) => {
      const bodywork = mat([0xb0312b, 0x2a5f9e, 0x3d7a3f][i % 3], 0.4, { metalness: 0.3 });
      const sand = mat(0xc2a676, 1);
      const pile = mesh(new THREE.SphereGeometry(1, 20, 12), sand, 0, 1.35, 1.6);
      pile.scale.set(0.95, 0.75, 1.65);
      g.add(pile, block(2.05, 0.16, 3.6, bodywork, 0, 0.92, 1.6), ...wheels([1.5], 1.1, 0.92));
      for (const x of [-1, 1]) g.add(block(0.08, 0.6, 3.6, bodywork, x, 1.25, 1.6));
      for (const z of [-0.2, 3.4]) g.add(block(2.05, 0.6, 0.08, bodywork, 0, 1.25, z));
      g.add(block(1.5, 0.22, 0.05, sign, 0, 1.25, 3.46));
      g.add(block(0.75, 0.6, 1.5, bodywork, 0, 1.15, -2.6), block(0.6, 0.1, 0.5, dark, 0, 1.2, -1.5), block(0.08, 0.9, 0.08, dark, 0.25, 1.9, -2.7), ...wheels([-1.6], 1.45, 0.78), ...wheels([-3], 0.8, 0.6));
      for (const x of [-0.72, 0.72]) g.add(block(0.4, 0.08, 1.1, bodywork, x, 1.5, -1.6));
      g.add(mesh(new THREE.CapsuleGeometry(0.2, 0.4, 6, 14), shirt, 0, 1.65, -1.5), mesh(new THREE.SphereGeometry(0.16, 14, 12), skin, 0, 2.14, -1.5), mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.16, 16), shawls[4], 0, 2.3, -1.5));
    },
    // Thamel cycle rickshaw with its painted hood
    rickshaw: (g, i) => {
      const hood = mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.25, 18, 1, true, -0.4, Math.PI + 0.5), shawls[i % 4], 0, 1.5, 0.75);
      hood.rotation.set(0, 0, Math.PI / 2);
      hood.scale.set(1, 1, 1);
      const rim = new THREE.TorusGeometry(0.44, 0.04, 8, 26);
      for (const [x, z] of [[-0.72, 0.8], [0.72, 0.8], [0, -1.05]]) {
        const w = mesh(rim, dark, x, 0.48, z);
        w.rotation.y = Math.PI / 2;
        g.add(w, block(0.03, 0.84, 0.03, chrome, x, 0.48, z), block(0.03, 0.03, 0.84, chrome, x, 0.48, z));
      }
      g.add(hood, block(1.25, 0.3, 0.7, shawls[(i + 1) % 4], 0, 0.95, 0.65), block(1.2, 0.08, 1, wood, 0, 0.62, 0.6), block(0.06, 0.06, 1.9, chrome, 0, 0.75, -0.3), block(0.05, 0.7, 0.05, chrome, 0, 0.95, -0.95));
      g.add(block(0.62, 0.04, 0.04, chrome, 0, 1.3, -0.95), block(0.22, 0.08, 0.3, dark, 0, 1.05, -0.35), block(1.1, 0.2, 0.05, gold, 0, 0.72, 1.2));
      g.add(mesh(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), shirt, 0, 1.45, -0.4), mesh(new THREE.SphereGeometry(0.15, 14, 12), skin, 0, 1.92, -0.42), mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.15, 16), shawls[4], 0, 2.07, -0.42));
    },
    // Fruit seller's handcart
    cart: (g, i) => {
      const fruits = [orange, greens, mat(0xc8342b, 0.5), mat(0xe6c235, 0.55)];
      g.add(block(1.7, 0.1, 2.2, wood, 0, 0.92, 0), block(1.7, 0.2, 0.06, wood, 0, 1.03, 1.1), block(0.06, 0.2, 2.2, wood, 0.85, 1.03, 0), block(0.06, 0.2, 2.2, wood, -0.85, 1.03, 0));
      const rim = new THREE.TorusGeometry(0.36, 0.045, 8, 24);
      for (const x of [-0.92, 0.92]) for (const z of [-0.72, 0.72]) {
        const w = mesh(rim, dark, x, 0.4, z);
        w.rotation.y = Math.PI / 2;
        g.add(w, block(0.03, 0.7, 0.04, wood, x, 0.4, z), block(0.03, 0.04, 0.7, wood, x, 0.4, z), block(0.06, 0.5, 0.06, wood, x * 0.88, 0.65, z));
      }
      for (let k = 0; k < 4; k++) {
        for (let n = 0; n < 16; n++) {
          const a = n * 2.4;
          const r = Math.sqrt(n) * 0.095;
          g.add(mesh(new THREE.SphereGeometry(0.1, 9, 7), fruits[(k + i) % 4], (k % 2 ? 0.42 : -0.42) + Math.cos(a) * r, 1.06 + (0.38 - r) * 0.6, (k > 1 ? 0.52 : -0.5) + Math.sin(a) * r));
        }
      }
      g.add(block(0.05, 1.4, 0.05, bamboo, 0, 1.6, 0), mesh(new THREE.ConeGeometry(1.15, 0.4, 12, 1, true), shawls[i % 4], 0, 2.35, 0));
    },
    // Kiln bricks stacked for a building site
    bricks: (g) => {
      for (let y = 0; y < 5; y++) {
        for (let k = 0; k < 8 - (y > 3 ? 3 : 0); k++) {
          const b = block(0.27, 0.13, 0.62, clay, -0.98 + k * 0.285 + (y % 2) * 0.03, 0.07 + y * 0.145, (Math.random() - 0.5) * 0.1);
          b.rotation.y = (Math.random() - 0.5) * 0.12;
          g.add(b);
        }
      }
      for (const [x, z] of [[-0.7, 0.62], [0.35, 0.7], [0.9, 0.58]]) {
        const b = block(0.27, 0.13, 0.5, clay, x, 0.07, z);
        b.rotation.y = x * 2;
        g.add(b);
      }
    },
    sacks: (g) => {
      const jute = mat(0xb79f74, 1);
      for (const [x, y, z] of [[-0.8, 0.22, 0], [0, 0.22, 0.05], [0.8, 0.22, 0], [-0.4, 0.55, 0], [0.42, 0.55, 0.04]]) {
        const m = mesh(new THREE.SphereGeometry(0.44, 16, 12), jute, x, y, z);
        m.scale.set(1.02, 0.5, 0.75);
        m.rotation.y = x;
        g.add(m, block(0.05, 0.12, 0.12, wicker, x + 0.44, y + 0.02, z));
      }
    },
    // Road repair: striped barrier, cones and a heap of gravel
    roadwork: (g) => {
      const tape = mat(0xffffff, 0.7, {
        map: paint(256, 48, (ctx) => {
          ctx.fillStyle = '#f3efe6';
          ctx.fillRect(0, 0, 256, 48);
          ctx.fillStyle = '#c8342b';
          for (let x = -48; x < 256; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, 48);
            ctx.lineTo(x + 32, 48);
            ctx.lineTo(x + 64, 0);
            ctx.lineTo(x + 32, 0);
            ctx.fill();
          }
        }),
      });
      g.add(block(2, 0.28, 0.06, tape, 0, 0.74, 0), block(2, 0.2, 0.06, tape, 0, 0.36, 0));
      for (const x of [-0.85, 0.85]) g.add(block(0.08, 0.9, 0.08, wood, x, 0.45, 0), block(0.08, 0.08, 0.7, wood, x, 0.05, 0));
      for (const x of [-0.45, 0.5]) g.add(mesh(new THREE.ConeGeometry(0.16, 0.55, 14), orange, x, 0.32, 0.42), block(0.4, 0.05, 0.4, orange, x, 0.03, 0.42), mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.12, 14), shirt, x, 0.33, 0.42));
      const rubble = mat(0x86807a, 1);
      for (let k = 0; k < 22; k++) {
        const m = mesh(new THREE.DodecahedronGeometry(0.07 + Math.random() * 0.09), rubble, (Math.random() - 0.5) * 1.9, 0.08 + Math.random() * 0.14, -0.35 - Math.random() * 0.3);
        m.rotation.set(k, k * 2, 0);
        g.add(m);
      }
    },
    rug: (g) => {
      const r = mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.35, 20), [roll, cap, cap], 0, 0.46, 0);
      r.rotation.z = Math.PI / 2;
      g.add(r);
    },
    // Porters' doko baskets of oranges and greens
    baskets: (g) => {
      for (const [k, x] of [-0.82, 0, 0.82].entries()) {
        g.add(mesh(basketGeo, wicker, x, 0.33, (k % 2) * 0.2));
        for (let n = 0; n < 9; n++) {
          const a = n * 2.4;
          const r = n ? 0.11 + (n % 3) * 0.08 : 0;
          g.add(mesh(new THREE.SphereGeometry(k === 1 ? 0.14 : 0.115, 10, 8), k === 1 ? greens : orange, x + Math.cos(a) * r, 0.68 + (0.26 - r) * 0.5, (k % 2) * 0.2 + Math.sin(a) * r));
        }
      }
    },
    // Bhaktapur pottery drying in the road
    pots: (g) => {
      for (const [x, z, s] of [[-0.9, 0.1, 1.1], [-0.25, -0.2, 1.3], [0.45, 0.15, 1.15], [1, -0.1, 0.95], [-0.55, 0.42, 0.7], [0.12, 0.48, 0.65], [0.78, 0.5, 0.7]]) {
        const p = mesh(potGeo, clay, x, 0, z);
        p.scale.setScalar(s);
        g.add(p);
      }
    },
    gate: (g) => {
      for (const x of [-1.15, 1.15]) g.add(block(0.16, 3.5, 0.16, wood, x, 1.75, 0));
      g.add(block(2.6, 1.5, 0.22, wood, 0, 2.55, 0), block(2.2, 0.62, 0.06, sign, 0, 2.55, 0.15));
      for (let k = 0; k < 11; k++) {
        const x = -1.1 + k * 0.22;
        g.add(mesh(flower, marigold[k % 2], x, 1.72 + x * x * 0.12, 0.16));
      }
    },
    // Pashmina and dhaka hung out for sale
    shawls: (g, i) => {
      const pole = new THREE.CylinderGeometry(0.06, 0.075, 3.4, 10);
      for (const x of [-1.2, 1.2]) g.add(mesh(pole, bamboo, x, 1.7, 0));
      const bar = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 10), bamboo, 0, 3.05, 0);
      bar.rotation.z = Math.PI / 2;
      g.add(bar);
      for (let k = 0; k < 4; k++) g.add(mesh(cloth, loose[(k + i) % 5], -0.84 + k * 0.56, 2.43, 0));
      g.add(block(1.3, 0.36, 0.05, sign, 0, 3.3, 0.05));
    },
    // Festival banner slung low between two bamboo poles
    banner: (g, i) => {
      const [text, back] = [['शुभ यात्रा', '#9c2430'], ['नमस्ते', '#1f4f8a'], ['शुभ दीपावली', '#5a2f6b'], ['VISIT NEPAL', '#1d6b52']][i % 4];
      const face = mat(0xffffff, 0.9, {
        map: paint(512, 256, (ctx) => {
          ctx.fillStyle = back;
          ctx.fillRect(0, 0, 512, 256);
          ctx.strokeStyle = '#e8b84b';
          ctx.lineWidth = 10;
          ctx.strokeRect(14, 14, 484, 228);
          ctx.fillStyle = '#fff6e2';
          ctx.font = 'bold 84px "Kohinoor Devanagari", "Noto Sans Devanagari", Mangal, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, 256, 134, 440);
        }),
      });
      for (const x of [-1.2, 1.2]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.075, 3.9, 10), bamboo, x, 1.95, 0), mesh(new THREE.ConeGeometry(0.3, 0.9, 8), greens, x, 4.1, 0));
      g.add(block(2.35, 1.25, 0.05, face, 0, 2.55, 0));
      for (let k = 0; k < 13; k++) {
        const x = -1.14 + k * 0.19;
        g.add(mesh(flower, marigold[k % 2], x, 1.84 - Math.sin((k / 12) * Math.PI) * 0.08, 0.05), mesh(flower, marigold[(k + 1) % 2], x, 3.28 - Math.sin((k / 12) * Math.PI) * 0.12, 0.05));
      }
    },
    // Builders' bamboo scaffold, with a langur sitting on top
    bamboo: (g) => {
      const pole = (len, x, y, z, across) => {
        const p = mesh(new THREE.CylinderGeometry(0.055, 0.065, len, 9), bamboo, x, y, z);
        if (across) p.rotation.z = Math.PI / 2;
        return p;
      };
      for (const x of [-1.15, 1.15]) g.add(pole(3.5, x, 1.75, 0));
      for (const y of [1.85, 2.2, 2.55, 2.9, 3.2]) g.add(pole(2.7, 0, y, 0.05, true));
      g.add(block(1.7, 0.48, 0.05, sign, 0, 2.5, 0.14));
    },
  };

  const pools = {};
  for (const [type, kinds] of Object.entries(STOCK)) {
    pools[type] = [];
    for (const [kind, count, len, top] of kinds) {
      pools[type].push(...(yield* stepEach(Array.from({ length: count }), (_, i) => {
        const g = animals[kind] ? animals[kind](i) : new THREE.Group();
        if (build[kind]) build[kind](g, i);
        if (kind === 'bamboo') {
          bake(g);
          const rider = animals.langur();
          rider.position.set(i % 2 ? 0.5 : -0.5, 3.25, 0);
          rider.scale.setScalar(0.85);
          g.add(rider);
          g.userData.animate = (t) => rider.userData.animate(t, 0, 0);
        } else if (!animals[kind]) bake(g);
        if (VEHICLES.includes(kind) && kind !== 'rickshaw') g.userData.engine = kind === 'tractor' ? 1.8 : 1;
        Object.assign(g.userData, { kind, len, top });
        g.visible = false;
        return g;
      })));
    }
  }
  return pools;
}
