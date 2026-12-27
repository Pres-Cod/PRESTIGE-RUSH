import * as THREE from 'three';
import { SHARPNESS, forDevice } from './device.js';
import { coverWithPhoto, hasPhoto } from './photos.js';

// Exact brand palette extracted from uploaded Prestige Flooring logo
export const BRAND = {
  navy: '#1e2c4c',
  navyHex: 0x1e2c4c,
  crimson: '#d13b40',
  crimsonHex: 0xd13b40,
  ivory: '#f8f5ef',
  gold: '#e8b84b',
  goldHex: 0xe8b84b,
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function addFabricGrain(ctx, w, h, alpha = 0.08, step = 4) {
  ctx.save();
  for (let y = 0; y < h; y += step) {
    ctx.fillStyle = y % (step * 2) === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 0.9})`;
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += step) {
    ctx.fillStyle = x % (step * 2) === 0 ? `rgba(255,255,255,${alpha * 0.7})` : `rgba(0,0,0,${alpha * 0.7})`;
    ctx.fillRect(x, 0, 1, h);
  }
  ctx.restore();
}

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Proud Prestige Showroom Flag banner texture for the background ridge pennants
export function createPrestigeBannerTexture(prestigeImg = null) {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Crisp ivory background framed in signature Navy + Crimson + Gold
  ctx.fillStyle = BRAND.ivory;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = BRAND.navy;
  ctx.fillRect(0, 0, w, 26);
  ctx.fillRect(0, h - 26, w, 26);
  ctx.fillStyle = BRAND.crimson;
  ctx.fillRect(0, 26, w, 9);
  ctx.fillRect(0, h - 35, w, 9);
  ctx.fillStyle = BRAND.gold;
  ctx.fillRect(0, 35, w, 4);
  ctx.fillRect(0, h - 39, w, 4);

  if (prestigeImg) {
    const lw = 380;
    const lh = lw * (prestigeImg.height / prestigeImg.width);
    ctx.drawImage(prestigeImg, (w - lw) / 2, (h - lh) / 2 - 4, lw, lh);
  } else {
    ctx.fillStyle = BRAND.navy;
    ctx.font = 'bold 68px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Prestige', w / 2, h / 2 - 10);
    ctx.fillStyle = BRAND.crimson;
    ctx.font = '700 22px sans-serif';
    ctx.fillText('F L O O R I N G', w / 2, h / 2 + 44);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Flying Prestige Carpet texture (updated live per selected skin & once logo image loads)
export function createHeroCarpetTexture(skin, prestigeImg = null) {
  const w = 512;
  const h = 320;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Outer trim
  ctx.fillStyle = skin.trim;
  ctx.fillRect(0, 0, w, h);

  // Primary border
  ctx.fillStyle = skin.primary;
  ctx.fillRect(10, 10, w - 20, h - 20);

  // Accent inner frame
  ctx.strokeStyle = skin.accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  // Ivory woven center band
  ctx.fillStyle = BRAND.ivory;
  ctx.fillRect(46, 46, w - 92, h - 92);

  // Triangle border teeth (top & bottom) from Prestige logo
  ctx.fillStyle = skin.primary;
  for (let x = 52; x < w - 60; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 76);
    ctx.lineTo(x + 10, 56);
    ctx.lineTo(x + 20, 76);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, h - 76);
    ctx.lineTo(x + 10, h - 56);
    ctx.lineTo(x + 20, h - 76);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle corner diamonds
  ctx.fillStyle = skin.accent;
  const corners = [
    [68, 100],
    [w - 68, 100],
    [68, h - 100],
    [w - 68, h - 100],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx, cy + 12);
    ctx.lineTo(cx - 12, cy);
    ctx.closePath();
    ctx.fill();
  }

  // Prestige logo right in the center!
  if (prestigeImg) {
    const targetW = 300;
    const targetH = targetW * (prestigeImg.height / prestigeImg.width);
    ctx.drawImage(prestigeImg, (w - targetW) / 2, (h - targetH) / 2 + 2, targetW, targetH);
  } else {
    ctx.fillStyle = BRAND.navy;
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Prestige', w / 2, h / 2 - 8);
    ctx.fillStyle = BRAND.crimson;
    ctx.font = '600 18px sans-serif';
    ctx.fillText('F L O O R I N G', w / 2, h / 2 + 34);
  }

  // Gold filigree corner accents
  ctx.strokeStyle = skin.trim;
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, w - 92, h - 92);

  addFabricGrain(ctx, w, h, 0.055, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Authentic Nepali Dhaka Topi fabric pattern
export function createDhakaTexture() {
  const s = 256;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#8e1b2e';
  ctx.fillRect(0, 0, s, s);

  const stripes = [
    { y: 0, h: 24, col: '#1e2c4c' },
    { y: 24, h: 12, col: '#e8b84b' },
    { y: 36, h: 24, col: '#f8f5ef' },
    { y: 128, h: 20, col: '#1e2c4c' },
    { y: 148, h: 10, col: '#e8b84b' },
  ];
  for (const st of stripes) {
    ctx.fillStyle = st.col;
    ctx.fillRect(0, st.y, s, st.h);
  }

  // Woven geometric diamonds
  for (let x = 0; x < s; x += 32) {
    ctx.fillStyle = '#d13b40';
    ctx.beginPath();
    ctx.moveTo(x + 16, 68);
    ctx.lineTo(x + 30, 96);
    ctx.lineTo(x + 16, 124);
    ctx.lineTo(x + 2, 96);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8f5ef';
    ctx.beginPath();
    ctx.moveTo(x + 16, 80);
    ctx.lineTo(x + 23, 96);
    ctx.lineTo(x + 16, 112);
    ctx.lineTo(x + 9, 96);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e2c4c';
    ctx.fillRect(x + 13, 93, 6, 6);

    ctx.fillStyle = '#f8f5ef';
    ctx.beginPath();
    ctx.moveTo(x + 16, 170);
    ctx.lineTo(x + 29, 200);
    ctx.lineTo(x + 16, 230);
    ctx.lineTo(x + 3, 200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d13b40';
    ctx.beginPath();
    ctx.moveTo(x + 16, 184);
    ctx.lineTo(x + 22, 200);
    ctx.lineTo(x + 16, 216);
    ctx.lineTo(x + 10, 200);
    ctx.closePath();
    ctx.fill();
  }

  addFabricGrain(ctx, s, s, 0.08, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Realistic rolled carpet spiral cross-section end-cap
export function createSpiralCapTexture() {
  const s = 256;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const cy = s / 2;

  ctx.fillStyle = '#7c1d32';
  ctx.fillRect(0, 0, s, s);

  const maxR = s * 0.49;
  for (let r = maxR; r > 32; r -= 10) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = Math.floor(r / 10) % 2 === 0 ? '#a9282d' : '#f2e4c9';
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(35, 25, 30, 0.55)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 16; a += 0.15) {
    const rad = 30 + (a / (Math.PI * 16)) * (maxR - 32);
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 29, 0, Math.PI * 2);
  ctx.fillStyle = '#b99b7b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#3e2d24';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Proud floating PRESTIGE FLOORING blimp banner — celebrates Nepal's #1 carpet brand!
export function createBillboardTexture(prestigeImg = null) {
  const w = 512;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');

  // Crisp ivory center framed in Prestige Navy, Crimson & Gold
  ctx.fillStyle = BRAND.ivory;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = BRAND.navy;
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, w - 18, h - 18);

  ctx.strokeStyle = BRAND.gold;
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  if (prestigeImg) {
    const lw = 355;
    const lh = lw * (prestigeImg.height / prestigeImg.width);
    ctx.drawImage(prestigeImg, (w - lw) / 2, (h - lh) / 2 - 14, lw, lh);
  } else {
    ctx.fillStyle = BRAND.navy;
    ctx.font = 'bold 68px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Prestige', w / 2, h / 2 - 22);
    ctx.fillStyle = BRAND.crimson;
    ctx.font = '700 22px sans-serif';
    ctx.fillText('F L O O R I N G', w / 2, h / 2 + 22);
  }

  // Proud bottom ribbon tagline
  ctx.fillStyle = BRAND.navy;
  ctx.fillRect(46, h - 72, w - 92, 36);
  ctx.fillStyle = BRAND.gold;
  ctx.font = '900 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WALL-TO-WALL EXCELLENCE', w / 2, h - 54);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// The logo centred on a point, or its name in type until the image has loaded
function drawLogo(ctx, img, x, y, w) {
  if (img) {
    const h = w * (img.height / img.width);
    ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
    return;
  }
  ctx.fillStyle = BRAND.navy;
  ctx.font = `bold ${Math.round(w / 5)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Prestige', x, y);
}

function finish(c, repeat = false) {
  const tex = new THREE.CanvasTexture(forDevice(c, repeat ? 1024 : 512));
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = SHARPNESS;
  return tex;
}

// Three-lane carpet runner. The top of the canvas points away from the player.
export function createRunnerTexture() {
  const w = 1024;
  const h = 2048;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  // One calm colour that nothing else on the road uses, so obstacles, momos and carpets stand out
  ctx.fillStyle = '#4a6285';
  ctx.fillRect(0, 0, w, h);

  // Woven borders with the triangle motif from the logo
  for (const side of [0, 1]) {
    ctx.save();
    if (side) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.fillStyle = BRAND.crimson;
    ctx.fillRect(0, 0, 34, h);
    ctx.fillStyle = BRAND.gold;
    ctx.fillRect(34, 0, 8, h);
    ctx.fillStyle = BRAND.ivory;
    ctx.fillRect(42, 0, 40, h);
    ctx.fillStyle = BRAND.navy;
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(48, y + 8);
      ctx.lineTo(76, y + 32);
      ctx.lineTo(48, y + 56);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Quiet tone-on-tone weave: enough to feel the speed, too faint to look like an object
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 6;
  for (const mid of [223, 512, 801]) {
    for (let y = 256; y < h; y += 512) {
      ctx.beginPath();
      ctx.moveTo(mid, y - 118);
      ctx.lineTo(mid + 90, y);
      ctx.lineTo(mid, y + 118);
      ctx.lineTo(mid - 90, y);
      ctx.closePath();
      ctx.stroke();
    }
  }
  // Clear lane lines
  ctx.fillStyle = BRAND.ivory;
  for (const x of [363, 651]) ctx.fillRect(x, 0, 10, h);
  if (hasPhoto('cracked')) {
    // Footfall and dust
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.45;
    coverWithPhoto(ctx, 'plaster', '#7a7873', 512, w, h, 3);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  addFabricGrain(ctx, w, h, 0.05, 4);
  return finish(c, true);
}

// Painted back panel of a decorated Nepali goods truck
export function createTruckTexture(base, text) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.lineWidth = 10;
  ctx.strokeStyle = BRAND.gold;
  ctx.strokeRect(10, 10, 236, 236);
  const petals = ['#f8f5ef', '#ffd34d', '#ff8a3d'];
  for (const x of [66, 190]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = petals[i % 3];
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 24, 84 + Math.sin(a) * 24, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = BRAND.crimson;
    ctx.beginPath();
    ctx.arc(x, 84, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = BRAND.ivory;
  ctx.fillRect(24, 140, 208, 48);
  ctx.fillStyle = BRAND.navy;
  ctx.font = '900 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 165, 196);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#111' : '#ffd34d';
    ctx.fillRect(16 + i * 19, 204, 19, 24);
  }
  return finish(c);
}

// Back panel of a Prestige delivery truck
export function createDeliveryTexture(prestigeImg = null) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = BRAND.ivory;
  ctx.fillRect(0, 0, 512, 512);
  ctx.lineWidth = 28;
  ctx.strokeStyle = BRAND.navy;
  ctx.strokeRect(14, 14, 484, 484);
  drawLogo(ctx, prestigeImg, 256, 190, 420);
  ctx.fillStyle = BRAND.crimson;
  ctx.fillRect(28, 330, 456, 74);
  ctx.fillStyle = BRAND.ivory;
  ctx.font = '900 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CARPET DELIVERY', 256, 369, 420);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? BRAND.navy : BRAND.gold;
    ctx.fillRect(28 + i * 38, 428, 38, 56);
  }
  return finish(c);
}

// One collectable letter, coloured as it is in the logo
export function createLetterTexture(letter) {
  const c = makeCanvas(256, 288);
  const ctx = c.getContext('2d');
  ctx.fillStyle = BRAND.ivory;
  ctx.fillRect(0, 0, 256, 288);
  ctx.lineWidth = 18;
  ctx.strokeStyle = BRAND.gold;
  ctx.strokeRect(9, 9, 238, 270);
  ctx.fillStyle = letter === 'I' ? BRAND.crimson : BRAND.navy;
  ctx.font = 'bold 220px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 128, 152);
  return finish(c);
}

// Floating name tag for a rival
export function createNameTexture(name, colour) {
  const c = makeCanvas(256, 80);
  const ctx = c.getContext('2d');
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(4, 4, 248, 72, 20);
  ctx.fill();
  ctx.fillStyle = BRAND.ivory;
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 42, 230);
  return finish(c);
}

// Wide sign for the street arch and the showroom fronts
export function createArchTexture(prestigeImg = null) {
  const w = 2048;
  const h = 384;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = BRAND.navy;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = BRAND.crimson;
  ctx.fillRect(0, 0, w, 22);
  ctx.fillRect(0, h - 22, w, 22);
  ctx.fillStyle = BRAND.gold;
  for (let x = 0; x < w; x += 64) {
    for (const [y, tip] of [[22, 54], [h - 22, h - 54]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 32, tip);
      ctx.lineTo(x + 64, y);
      ctx.fill();
    }
  }
  for (const x of [130, 330, w - 330, w - 130]) {
    for (const [r, colour] of [[88, BRAND.gold], [72, BRAND.crimson], [38, BRAND.ivory]]) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(x, h / 2 - r);
      ctx.lineTo(x + r, h / 2);
      ctx.lineTo(x, h / 2 + r);
      ctx.lineTo(x - r, h / 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = BRAND.ivory;
  ctx.fillRect(490, 22, w - 980, h - 44);
  drawLogo(ctx, prestigeImg, w / 2, h / 2, 940);
  return finish(c);
}

// Patterned rolled-up rug
export function createRugRollTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = BRAND.crimson;
  ctx.fillRect(0, 0, 256, 256);
  for (const y of [0, 224]) {
    ctx.fillStyle = BRAND.gold;
    ctx.fillRect(0, y, 256, 32);
  }
  for (let x = 0; x < 256; x += 64) {
    ctx.fillStyle = BRAND.ivory;
    ctx.beginPath();
    ctx.moveTo(x + 32, 80);
    ctx.lineTo(x + 58, 128);
    ctx.lineTo(x + 32, 176);
    ctx.lineTo(x + 6, 128);
    ctx.fill();
  }
  addFabricGrain(ctx, 256, 256, 0.07, 4);
  return finish(c, true);
}

// Chevron sign used on duck-under gates
export function createDuckSignTexture() {
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = BRAND.navy;
  ctx.lineWidth = 20;
  for (const x of [96, 256, 416]) {
    ctx.beginPath();
    ctx.moveTo(x - 44, 40);
    ctx.lineTo(x, 88);
    ctx.lineTo(x + 44, 40);
    ctx.stroke();
  }
  return finish(c);
}

// The two Nepal campaign logos, in the order the boards use them
export function loadPosters() {
  return Promise.all([loadImg('./assets/visit-nepal.png'), loadImg('./assets/gaurav-nepali.png')]);
}

export function loadLogo() {
  return loadImg('./assets/prestige-logo.png');
}
