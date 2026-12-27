// Four styles of building: Newari brick, painted concrete, Rana-era stucco and stone lodges.
// Each is made many times with different details, then restyled whenever it is reused.
import * as THREE from 'three';
import { LIGHT, stepEach } from './device.js';
import { brickMaterial, bricks, canvas, grey, houseMaterial, normalMap, shade, texture, weather, woodMaterial } from './art.js';
import { bake, mat, mesh, windy } from './nepal.js';
import { ageWall, hasPhoto, photoMaterial } from './photos.js';

const W = 512;
const H = 768;
const DEVANAGARI = '"Kohinoor Devanagari", "Noto Sans Devanagari", Mangal, sans-serif';
const SHOPS = [['मम घर', '#b5352f'], ['चिया पसल', '#2f6b45'], ['Guest House', '#1f4f8a'], ['Trekking Gear', '#c2701c'], ['पुस्तक पसल', '#5a2f6b'], ['Thakali Kitchen', '#8e2437'],
  ['Pashmina House', '#23566b'], ['किराना पसल', '#7a5a1e'], ['Momo Corner', '#a8402a'], ['Himal Travels', '#255f8c'], ['सुनचाँदी पसल', '#6b2434'], ['Coffee & Lassi', '#4b3a2a'],
  ['Slow Wi-Fi Cafe', '#1f5a4a'], ['Yeti Barber', '#355c8c'], ['Almost Open', '#8a3f2a']];

// Draws colour and height together, then returns a finished wall material
function facade(draw, roughness = 0.88) {
  // Drawn at double size so signs and window frames stay sharp up close
  const [c, ctx] = canvas(W * 2, H * 2);
  const [hc, hctx] = canvas(W * 2, H * 2);
  ctx.scale(2, 2);
  hctx.scale(2, 2);
  const rect = (x, y, w, h, colour, height) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
    hctx.fillStyle = grey(height);
    hctx.fillRect(x, y, w, h);
  };
  draw(ctx, hctx, rect);
  if (hasPhoto('cracked')) ageWall(ctx, W, H);
  else weather(ctx, W * 2, H * 2, 0.08, 0.28);
  return new THREE.MeshStandardMaterial({ map: texture(c), normalMap: normalMap(hc, 2.4), roughness });
}

const glassFill = (ctx, x, y, w, h, lit) => {
  const g = ctx.createLinearGradient(x, y, x + w * 0.5, y + h);
  g.addColorStop(0, lit ? '#f4c878' : '#6f8aa0');
  g.addColorStop(1, lit ? '#a5672c' : '#1a2530');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
};
const signText = (ctx, text, x, y, size, width) => {
  ctx.fillStyle = '#fff6e2';
  ctx.font = `bold ${size}px ${DEVANAGARI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y, width);
};

function concreteFront(colour, seed) {
  return facade((ctx, hctx, rect) => {
    rect(0, 0, W, H, colour, 150);
    for (const y of [0, 250, 500]) rect(0, y + 226, W, 22, shade(colour, 1.35), 225);
    for (const [row, y] of [30, 280].entries()) {
      for (let i = 0; i < 3; i++) {
        const x = 34 + i * 160;
        const door = i === 1;
        rect(x - 8, y - 8, 138, door ? 200 : 148, '#efeae0', 215);
        glassFill(ctx, x, y, 122, door ? 188 : 132, (i + row + seed) % 4 === 0);
        rect(x + 58, y, 6, door ? 188 : 132, '#dcd8ce', 200);
        // Window grille
        if (!door) for (let k = 0; k < 5; k++) rect(x, y + 14 + k * 26, 122, 3, '#3a3f45', 235);
      }
    }
    // Two shops with roller shutters and hand-painted signs
    for (const [k, x] of [14, 264].entries()) {
      const [name, back] = SHOPS[(seed + k) % SHOPS.length];
      rect(x, 520, 234, 62, back, 245);
      signText(ctx, name, x + 117, 552, 36, 216);
      const open = (seed + k) % 2;
      rect(x + 6, 592, 222, 176, open ? '#1a1512' : '#8b9197', open ? 30 : 160);
      if (open) {
        for (let n = 0; n < 15; n++) rect(x + 14 + n * 14, 690 - ((n * 37) % 60), 11, 78 + ((n * 37) % 60), ['#a5442f', '#c79a3c', '#3f6f7a', '#d9cdb4'][n % 4], 110);
      } else for (let y = 598; y < 768; y += 12) rect(x + 6, y, 222, 5, '#6e757b', 215);
    }
  });
}

// Whitewashed palace style, with columns, arches and green shutters
function ranaFront() {
  return facade((ctx, hctx, rect) => {
    rect(0, 0, W, H, '#ece5d6', 140);
    for (const y of [0, 372, 744]) {
      rect(0, y, W, 16, '#fbf7ec', 245);
      rect(0, y + 16, W, 7, '#b9b09d', 90);
    }
    for (const y of [44, 418]) {
      for (let i = 0; i < 3; i++) {
        const x = 52 + i * 152;
        for (const [k, dy, colour, lum] of [[ctx, 0, '#fbf7ec', 0], [hctx, 0, grey(225), 0]]) {
          k.fillStyle = colour;
          k.beginPath();
          k.arc(x + 52, y + 62 + dy, 64 + lum, Math.PI, 0);
          k.fill();
        }
        rect(x - 12, y + 62, 128, 246, '#fbf7ec', 225);
        ctx.save();
        ctx.beginPath();
        ctx.arc(x + 52, y + 62, 48, Math.PI, 0);
        ctx.rect(x + 4, y + 62, 96, 236);
        ctx.clip();
        glassFill(ctx, x, y, 104, 300, i === 1);
        ctx.restore();
        for (const sx of [x + 4, x + 74]) {
          rect(sx, y + 74, 26, 224, '#3f6b57', 210);
          for (let q = 0; q < 15; q++) rect(sx + 3, y + 80 + q * 14.5, 20, 4, '#2b4c3e', 120);
        }
        rect(x + 49, y + 16, 5, 282, '#fbf7ec', 230);
      }
      // Fluted columns between the windows
      for (const x of [6, 158, 310, 462]) {
        rect(x, y - 14, 40, 322, '#f8f3e7', 250);
        for (const f of [9, 19, 29]) rect(x + f, y + 6, 3, 280, '#cfc6b4', 150);
        rect(x - 5, y - 18, 50, 14, '#fffaf0', 255);
        rect(x - 5, y + 296, 50, 14, '#fffaf0', 255);
      }
    }
  });
}

// Dry-stone mountain lodge with painted window frames
function lodgeFront(seed) {
  return facade((ctx, hctx, rect) => {
    bricks(ctx, hctx, W, H, '#8d8a83', 74, 34);
    const trim = ['#2f6ea3', '#2f7d5a', '#b5442f'][seed % 3];
    for (const y of [70, 470]) {
      for (let i = 0; i < 3; i++) {
        if (y > 400 && i === 1) continue;
        const x = 44 + i * 158;
        rect(x - 14, y - 14, 138, 188, '#f2ece0', 235);
        rect(x - 4, y - 4, 118, 168, trim, 245);
        glassFill(ctx, x + 8, y + 8, 94, 144, i !== 1);
        rect(x + 52, y + 8, 6, 144, trim, 240);
        rect(x + 8, y + 72, 94, 6, trim, 240);
      }
    }
    rect(196, 470, 122, 298, '#f2ece0', 235);
    rect(208, 484, 98, 284, trim, 215);
    rect(56, 330, 400, 84, '#5b3a22', 250);
    signText(ctx, ['Himalayan Lodge', 'चिया · मम · खाना', 'Lake View Lodge'][seed % 3], 256, 374, 44, 370);
  });
}

const slab = (w, h, d, material, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const any = (list) => list[Math.floor(Math.random() * list.length)];

// Rows of overlapping clay tiles
function tileMaterial(colour) {
  if (hasPhoto('tilesN')) return photoMaterial('tiles', colour, 4, 2, 0.9);
  const [c, ctx] = canvas(256, 256);
  const [hc, hctx] = canvas(256, 256);
  for (let y = 0; y < 256; y += 16) {
    for (let x = -8; x < 256; x += 16) {
      const ox = x + ((y / 16) % 2) * 8;
      ctx.fillStyle = shade(colour, rand(0.65, 1.2));
      ctx.fillRect(ox, y, 15, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(ox, y + 13, 15, 3);
      const g = hctx.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, grey(70));
      g.addColorStop(1, grey(240));
      hctx.fillStyle = g;
      hctx.fillRect(ox, y, 15, 16);
    }
  }
  weather(ctx, 256, 256, 0.15, 0.5);
  const m = new THREE.MeshStandardMaterial({ map: texture(c), normalMap: normalMap(hc, 2.5), roughness: 0.95 });
  for (const t of [m.map, m.normalMap]) t?.repeat.set(2, 1);
  return m;
}

// Neon sign that hangs out over the pavement: glowing tubes on a dark board
const NEON = ['#ff3d7f', '#27d3ff', '#ffa01f', '#a566ff', '#3dffa8'];
function bladeTexture([name], i) {
  const [c, ctx] = canvas(512, 256);
  const colour = NEON[i % NEON.length];
  const second = NEON[(i + 2) % NEON.length];
  ctx.fillStyle = '#0d0b16';
  ctx.fillRect(0, 0, 512, 256);
  // A soft halo, the coloured glass, then a thin bright core
  const tube = (colourOf, width, draw) => {
    for (const [glow, line, look] of [[26, width, colourOf], [0, width, colourOf], [0, width * 0.3, '#ffffff']]) {
      ctx.shadowColor = colourOf;
      ctx.shadowBlur = glow;
      ctx.lineWidth = line;
      ctx.strokeStyle = look;
      draw();
    }
    ctx.shadowBlur = 0;
  };
  tube(second, 11, () => {
    ctx.beginPath();
    ctx.roundRect(24, 24, 464, 208, 34);
    ctx.stroke();
  });
  ctx.font = `bold ${Math.min(92, 760 / name.length + 18)}px ${DEVANAGARI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = colour;
  ctx.shadowBlur = 24;
  ctx.fillStyle = colour;
  ctx.fillText(name, 256, 134, 410);
  ctx.shadowBlur = 0;
  ctx.fillStyle = `#${new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.55).getHexString()}`;
  ctx.fillText(name, 256, 134, 410);
  // Unlit by the sun and brighter than paper, so the camera makes it glow
  return new THREE.MeshBasicMaterial({ map: texture(c), color: new THREE.Color().setScalar(LIGHT ? 1.2 : 1.45) });
}

// How many of each style to build; enough that a whole street never runs out
const STREET_STOCK = { newari: 24, modern: 16, palace: 6, lodge: 14 };

// Everything faces -x on a 6 x 8.8 m plot. restyle() gives a used building a new look.
export function* makeBuildings() {
  const ledge = mat(0xcfc9bd, 0.9);
  const steel = mat(0x4b5057, 0.5, { metalness: 0.5 });
  const plastic = mat(0x17181a, 0.5);
  const panel = mat(0x1b2f57, 0.15, { metalness: 0.6 });
  const leaf = mat(0x48702f, 0.95);
  const bloom = mat(0xd8542f, 0.9);
  const pot = mat(0xa9522f, 0.9);
  const unit = mat(0xdedcd4, 0.6);
  const wood = woodMaterial(0x4b2d1d);
  const cloths = [0xb8433c, 0x3f7f9b, 0xe6e1d2, 0xd9a63a, 0x5f7f4b].map((c) => windy(mat(c, 0.95, { side: THREE.DoubleSide }), 'hang', 0.12));
  const tiles = ['#7d4433', '#6b4a3c', '#8a5138'].map(tileMaterial);
  const signs = yield* stepEach(SHOPS, bladeTexture);
  const flags = [0x2a69b8, 0xf8f5ef, 0xd13b40, 0x2e8b57, 0xf2c138].map((c) => windy(new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), 'hang', 0.1));

  const bricksFront = yield* stepEach(['#8f4a35', '#a8704a', '#7d4a40', '#96897a', '#b08a62'], (c, i) => [houseMaterial(c, i), brickMaterial(c)]);
  const paints = yield* stepEach(['#d9a08c', '#8fb3a8', '#dcc27a', '#a9b7cf', '#d8d2c4', '#c98f7a'], (c, i) => [concreteFront(c, i * 2 + 1), mat(c, 0.92)]);
  const stucco = [[ranaFront(), mat(0xe4dccb, 0.9)]];
  const stones = yield* stepEach([0, 1, 2], (i) => [lodgeFront(i), brickMaterial('#8d8a83')]);
  const tin = [0x2f6ea3, 0x3b7a5c, 0xa5442f, 0x7f8a90].map((c) => mat(c, 0.45, { metalness: 0.4 }));

  // ---- Details ----
  const flowerPot = (x, y, z) => {
    const s = rand(0.7, 1.2);
    const g = [mesh(new THREE.CylinderGeometry(0.15 * s, 0.1 * s, 0.24 * s, 10), pot, x, y + 0.12 * s, z)];
    for (let k = 0; k < 4; k++) g.push(mesh(new THREE.IcosahedronGeometry(rand(0.1, 0.17) * s, 1), k ? leaf : any([leaf, bloom]), x + rand(-0.1, 0.1), y + rand(0.3, 0.5) * s, z + rand(-0.1, 0.1)));
    return g;
  };
  const laundry = (x, y, z0, z1) => {
    const line = [slab(0.02, 0.02, z1 - z0, steel, x, y, (z0 + z1) / 2)];
    for (let z = z0 + 0.3; z < z1 - 0.3; z += rand(0.55, 0.9)) {
      const h = rand(0.5, 0.95);
      const m = mesh(new THREE.PlaneGeometry(rand(0.35, 0.55), h, 3, 5), any(cloths), x, y - h / 2, z);
      m.rotation.y = Math.PI / 2 + rand(-0.2, 0.2);
      line.push(m);
    }
    return line;
  };
  const blade = (y) => {
    const z = any([-3.2, 3.2]);
    return [slab(1.9, 0.95, 0.1, any(signs), -4.05, y, z), slab(2, 0.05, 0.05, steel, -4, y + 0.53, z)];
  };
  const rooftop = (h) => {
    const out = [];
    const z = rand(-2.6, 2.6);
    if (Math.random() < 0.75) {
      out.push(slab(1.5, 0.9, 1.5, ledge, 1, h + 0.5, z), mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.5, 18), plastic, 1, h + 1.7, z), mesh(new THREE.CylinderGeometry(0.28, 0.6, 0.25, 18), plastic, 1, h + 2.55, z));
    }
    if (Math.random() < 0.5) {
      const p = slab(1.5, 0.06, 2.2, panel, -1.2, h + 0.9, -z);
      p.rotation.z = 0.5;
      out.push(p, slab(0.06, 0.9, 1.8, steel, -0.7, h + 0.5, -z));
    }
    if (Math.random() < 0.6) out.push(...laundry(-2.2, h + 1.7, -3.4, 3));
    if (Math.random() < 0.5) {
      for (let k = 0; k < 12; k++) out.push(mesh(new THREE.PlaneGeometry(0.3, 0.32), flags[k % 5], -2.9 + k * 0.5, h + 2.2 - Math.sin((k / 11) * Math.PI) * 0.5, 4.2));
    }
    for (let k = 0; k < 4; k++) if (Math.random() < 0.6) out.push(...flowerPot(-2.7, h + 0.75, rand(-3.8, 3.8)));
    return out;
  };

  // Walls get their own copy of the materials so each building can be tinted separately
  const start = (list, index, h) => {
    const [front, wall] = list[index % list.length].map((m) => m.clone());
    for (const m of [front, wall]) m.userData.live = true;
    const g = new THREE.Group();
    g.add(slab(6, h, 8.8, [wall, front, wall, wall, wall, wall], 0, h / 2, 0));
    g.userData = { design: index % list.length, tints: [front, wall].map((m) => [m, m.color.clone()]) };
    return g;
  };
  // Pitched roof with its ridge along the street, closed at both ends
  const pitched = (g, h, roof, wall, slope, rise) => {
    const parts = new THREE.Group();
    const run = 3.75;
    for (const s of [-1, 1]) {
      const pane = slab(run / Math.cos(slope), 0.14, 9.9, roof, (s * run) / 2, h + rise - (Math.tan(slope) * run) / 2, 0);
      pane.rotation.z = -s * slope;
      parts.add(pane);
    }
    parts.add(slab(0.35, 0.18, 9.9, roof, 0, h + rise + 0.03, 0));
    const top = rise - 0.08;
    const gable = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(3, Math.max(0, top - 3 * Math.tan(slope))), new THREE.Vector2(0, top), new THREE.Vector2(-3, Math.max(0, top - 3 * Math.tan(slope)))]));
    for (const z of [-4.39, 4.39]) {
      const m = new THREE.Mesh(gable, wall);
      m.position.set(0, h, z);
      if (z < 0) m.rotation.y = Math.PI;
      parts.add(m);
    }
    return parts;
  };

  const build = {
    newari: (i) => {
      const h = 6.6 + (i % 5) * 0.75;
      const g = start(bricksFront, i, h);
      const parts = pitched(g, h, tiles[i % 3], g.userData.tints[1][0], 0.42, 1.75);
      // Carved struts under the eaves
      for (let k = 0; k < 8; k++) {
        const strut = slab(0.09, 1, 0.12, wood, -3.3, h - 0.35, -3.9 + k * 1.115);
        strut.rotation.z = 0.6;
        parts.add(strut);
      }
      if (i % 3 === 0) {
        // Projecting san jhya window
        const y = h * 0.66;
        parts.add(slab(0.75, 1.9, 2.7, wood, -3.35, y, 0), slab(1, 0.14, 3.1, wood, -3.4, y + 1, 0), slab(0.95, 0.12, 2.9, wood, -3.4, y - 1, 0));
        for (let k = 0; k < 9; k++) parts.add(slab(0.05, 1.5, 0.05, ledge, -3.75, y, -1.15 + k * 0.288));
      }
      parts.add(...blade(rand(3.4, 3.9)));
      if (i % 4 === 1) for (let k = 0; k < 3; k++) parts.add(...flowerPot(-3.35, 0, -3.4 + k * 0.5));
      if (i % 4 === 2) parts.add(...laundry(-3.35, h * 0.66, -3.8, -0.9));
      g.add(bake(parts));
      return g;
    },
    modern: (i) => {
      const h = 8.4 + (i % 4) * 1.2;
      const g = start(paints, i, h);
      const wall = g.userData.tints[1][0];
      const parts = new THREE.Group();
      for (const [x, z, w, d] of [[0, 4.35, 6.2, 0.18], [0, -4.35, 6.2, 0.18], [3, 0, 0.18, 8.8], [-3, 0, 0.18, 8.8]]) parts.add(slab(w, 0.8, d, wall, x, h + 0.35, z));
      for (const [row, y] of [h * 0.375, h * 0.7].entries()) {
        const long = (i + row) % 3 ? 6.6 : 3;
        parts.add(slab(1, 0.16, long, ledge, -3.45, y, 0), slab(0.06, 0.06, long, steel, -3.91, y + 0.95, 0));
        for (let z = -long / 2 + 0.05; z <= long / 2; z += 0.4) parts.add(slab(0.035, 0.9, 0.035, steel, -3.91, y + 0.5, z));
        for (let k = 0; k < 3; k++) if (Math.random() < 0.65) parts.add(...flowerPot(-3.7, y + 0.08, rand(-long / 2 + 0.3, long / 2 - 0.3)));
        if (Math.random() < 0.5) parts.add(...laundry(-3.7, y + 1.9, -long / 2, long / 2));
        if (Math.random() < 0.6) parts.add(slab(0.35, 0.6, 0.9, unit, -3.2, y - 0.6, any([-3.7, 3.7])));
      }
      // Drainpipe and unfinished columns waiting for another floor
      parts.add(slab(0.1, h, 0.1, unit, -3.06, h / 2, any([-4.2, 4.2])), ...blade(rand(2.9, 3.4)), ...rooftop(h));
      for (const [x, z] of [[-2.7, 4], [2.7, 4], [-2.7, -4], [2.7, -4]]) {
        if (i % 2) parts.add(slab(0.3, 0.9, 0.3, ledge, x, h + 1.1, z));
        for (const o of [-0.08, 0.08]) parts.add(slab(0.03, 1.8, 0.03, steel, x + o, h + 1.3, z + o));
      }
      g.add(bake(parts));
      return g;
    },
    palace: (i) => {
      const h = 8.8 + (i % 3) * 0.8;
      const g = start(stucco, i, h);
      const wall = g.userData.tints[1][0];
      const parts = new THREE.Group();
      parts.add(slab(6.7, 0.35, 9.4, wall, 0, h + 0.1, 0), slab(6.4, 0.18, 0.14, wall, 0, h + 1.05, 4.5), slab(0.16, 0.18, 9.1, wall, -3.1, h + 1.05, 0));
      for (let k = 0; k < 15; k++) parts.add(mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.75, 8), wall, -3.1, h + 0.62, -4.3 + k * 0.614));
      if (i % 2) {
        // Pediment over the centre
        const gable = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-2.4, 0), new THREE.Vector2(2.4, 0), new THREE.Vector2(0, 1.2)])), wall);
        gable.position.set(-3.2, h + 1.1, 0);
        gable.rotation.y = -Math.PI / 2;
        parts.add(gable);
      } else for (const z of [-4.3, 0, 4.3]) parts.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), wall, -3.1, h + 1.35, z));
      for (let k = 0; k < 4; k++) parts.add(...flowerPot(-3.4, 0, -3.6 + k * 2.4));
      g.add(bake(parts));
      return g;
    },
    lodge: (i) => {
      const h = 4.8 + (i % 3) * 0.5;
      const g = start(stones, i, h);
      const parts = pitched(g, h, tin[i % 4], g.userData.tints[1][0], 0.4, 1.6);
      parts.add(slab(0.7, 1.7, 0.7, g.userData.tints[1][0], 1.4, h + 1.1, any([-2.6, 2.6])));
      // Firewood, a bench and drying laundry out front
      if (i % 2) for (let k = 0; k < 24; k++) {
        const log = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 7), wood, -3.4, 0.1 + Math.floor(k / 8) * 0.17, -3.9 + (k % 8) * 0.19);
        log.rotation.z = Math.PI / 2;
        parts.add(log);
      } else parts.add(slab(0.5, 0.08, 2, wood, -3.5, 0.5, 2.9), slab(0.4, 0.5, 0.1, wood, -3.5, 0.25, 2.1), slab(0.4, 0.5, 0.1, wood, -3.5, 0.25, 3.7));
      if (i % 3 === 0) parts.add(...laundry(-3.5, 2.3, -3.8, -0.8));
      for (let k = 0; k < 3; k++) parts.add(...flowerPot(-3.35, 0, 1.2 - k * 0.45));
      for (let k = 0; k < 14; k++) parts.add(mesh(new THREE.PlaneGeometry(0.3, 0.3), flags[k % 5], -3.6, h - 0.1 - Math.sin((k / 13) * Math.PI) * 0.4, -4.4 + k * 0.67));
      g.add(bake(parts));
      return g;
    },
  };

  const stock = {};
  for (const [style, count] of Object.entries(STREET_STOCK)) {
    stock[style] = yield* stepEach(Array.from({ length: count }), (_, i) => {
      const b = build[style](i);
      if (LIGHT) bake(b);
      b.userData.style = style;
      return b;
    });
  }
  const all = Object.values(stock).flat();
  return {
    all,
    // A free building of this style, unlike its neighbour, with fresh proportions and colour
    take(style, neighbour) {
      const free = stock[style];
      if (!free.length) return null;
      const unlike = free.filter((b) => b.userData.style !== neighbour?.style || b.userData.design !== neighbour?.design);
      const b = any(unlike.length ? unlike : free);
      free.splice(free.indexOf(b), 1);
      b.scale.set(rand(0.92, 1.03), rand(0.88, 1.14), rand(0.9, 1.04));
      const warm = rand(-0.07, 0.07);
      const light = rand(0.78, 1.06);
      for (const [m, base] of b.userData.tints) m.color.setRGB(base.r * (light + warm), base.g * light, base.b * (light - warm));
      return b;
    },
    give(b) {
      b.removeFromParent();
      stock[b.userData.style].push(b);
    },
  };
}
