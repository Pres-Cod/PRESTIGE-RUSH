// Building types beyond the brick townhouse: painted concrete, Rana-era stucco and stone lodges.
import * as THREE from 'three';
import { bricks, canvas, grey, normalMap, shade, texture, weather } from './art.js';
import { bake, mat, mesh } from './nepal.js';

const W = 512;
const H = 768;
const DEVANAGARI = '"Kohinoor Devanagari", "Noto Sans Devanagari", Mangal, sans-serif';
const SHOPS = [['मम घर', '#b5352f'], ['चिया पसल', '#2f6b45'], ['Guest House', '#1f4f8a'], ['Trekking Gear', '#c2701c'], ['पुस्तक पसल', '#5a2f6b'], ['Thakali Kitchen', '#8e2437']];

// Draws colour and height together, then returns a finished wall material
function facade(draw, roughness = 0.88) {
  const [c, ctx] = canvas(W, H);
  const [hc, hctx] = canvas(W, H);
  const rect = (x, y, w, h, colour, height) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
    hctx.fillStyle = grey(height);
    hctx.fillRect(x, y, w, h);
  };
  draw(ctx, hctx, rect);
  weather(ctx, W, H, 0.08, 0.28);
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

// Returns builders of (index, side); every building sits on a 6 x 8.8 m plot
export function makeBuildings() {
  const paints = ['#d9a08c', '#8fb3a8', '#dcc27a', '#a9b7cf'];
  const concrete = paints.map((c, i) => ({ front: concreteFront(c, i * 2 + 1), wall: mat(c, 0.92) }));
  const ledge = mat(0xcfc9bd, 0.9);
  const steel = mat(0x4b5057, 0.5, { metalness: 0.5 });
  const tank = mat(0x17181a, 0.5);
  const rana = { front: ranaFront(), wall: mat(0xe4dccb, 0.9) };
  const lodges = [0, 1, 2].map(lodgeFront);
  const stone = mat(0x86837c, 0.95);
  const tin = [mat(0x2f6ea3, 0.45, { metalness: 0.4 }), mat(0x3b7a5c, 0.45, { metalness: 0.4 }), mat(0xa5442f, 0.45, { metalness: 0.4 })];

  const shell = (h, front, wall, side) => {
    const mats = [wall, wall, wall, wall, wall, wall];
    mats[side > 0 ? 1 : 0] = front;
    return slab(6, h, 8.8, mats, 0, h / 2, 0);
  };

  const modern = (i, side) => {
    const g = new THREE.Group();
    const c = concrete[(i + (side > 0 ? 2 : 0)) % concrete.length];
    const h = 8.6 + (i % 3) * 1.3;
    const parts = new THREE.Group();
    for (const [x, z, w, d] of [[0, 4.35, 6.2, 0.18], [0, -4.35, 6.2, 0.18], [3, 0, 0.18, 8.8], [-3, 0, 0.18, 8.8]]) parts.add(slab(w, 0.8, d, c.wall, x, h + 0.35, z));
    // Balconies with railings on both upper floors
    for (const y of [h * 0.375, h * 0.7]) {
      const x = -side * 3.45;
      parts.add(slab(1, 0.16, 6.6, ledge, x, y, 0), slab(0.06, 0.06, 6.6, steel, x - side * 0.46, y + 0.95, 0));
      for (let k = 0; k <= 16; k++) parts.add(slab(0.035, 0.9, 0.035, steel, x - side * 0.46, y + 0.5, -3.25 + k * 0.406));
    }
    // Rooftop water tank, as on every Kathmandu roof
    parts.add(slab(1.5, 0.9, 1.5, ledge, side * 0.8, h + 0.5, -2), mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.5, 18), tank, side * 0.8, h + 1.7, -2));
    for (const [x, z] of [[-2.7, 4], [2.7, 4], [-2.7, -4], [2.7, -4]]) parts.add(slab(0.05, 1.5, 0.05, steel, x, h + 1.2, z));
    g.add(shell(h, c.front, c.wall, side), bake(parts));
    return g;
  };

  const palace = (i, side) => {
    const h = 9.4;
    const parts = new THREE.Group();
    parts.add(slab(6.7, 0.35, 9.4, rana.wall, 0, h + 0.1, 0), slab(6.4, 0.18, 0.14, rana.wall, 0, h + 1.05, 4.5), slab(0.16, 0.18, 9.1, rana.wall, -side * 3.1, h + 1.05, 0));
    for (let k = 0; k < 15; k++) parts.add(mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.75, 8), rana.wall, -side * 3.1, h + 0.62, -4.3 + k * 0.614));
    const gable = mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.3, 3), rana.wall, -side * 2.9, h + 1.3, 0);
    gable.rotation.set(0, 0, Math.PI / 2);
    gable.scale.set(0.8, 1, 1.4);
    parts.add(gable);
    const g = new THREE.Group();
    g.add(shell(h, rana.front, rana.wall, side), bake(parts));
    return g;
  };

  const lodge = (i, side) => {
    const h = 5.2;
    const k = (i + (side > 0 ? 1 : 0)) % 3;
    const parts = new THREE.Group();
    // Pitched tin roof, ridge along the street
    for (const s of [-1, 1]) {
      const pane = slab(4.1, 0.1, 9.8, tin[k], s * 1.75, h + 0.85, 0);
      pane.rotation.z = -s * 0.46;
      parts.add(pane);
    }
    for (const z of [-4.3, 4.3]) {
      const end = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, 1.55)]);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(end), stone);
      m.position.set(0, h, z);
      if (z < 0) m.rotation.y = Math.PI;
      parts.add(m);
    }
    parts.add(slab(0.7, 1.7, 0.7, stone, side * 1.4, h + 1.3, -2.6));
    const g = new THREE.Group();
    g.add(shell(h, lodges[k], stone, side), bake(parts));
    return g;
  };
  return { modern, palace, lodge };
}
