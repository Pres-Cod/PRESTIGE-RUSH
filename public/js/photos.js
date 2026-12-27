// Photographed surfaces and skies from Poly Haven (polyhaven.com, CC0: free for any use).
// Every user of these has a drawn fallback, so a missing picture never stops the game.
import * as THREE from 'three';
import { LIGHT, SHARPNESS, forDevice } from './device.js';

const PHOTO_FILES = {
  cobble: './assets/photos/cobble-d.jpg', cobbleN: './assets/photos/cobble-n.jpg',
  brick: './assets/photos/brick-d.jpg', brickN: './assets/photos/brick-n.jpg',
  tiles: './assets/photos/tiles-d.jpg', tilesN: './assets/photos/tiles-n.jpg',
  wood: './assets/photos/wood-d.jpg', woodN: './assets/photos/wood-n.jpg',
  rock: './assets/photos/rock-d.jpg', rockN: './assets/photos/rock-n.jpg',
  stone: './assets/photos/stone-d.jpg', plaster: './assets/photos/plaster-d.jpg', cracked: './assets/photos/cracked-d.jpg',
  grass: './assets/photos/grass-d.jpg', bark: './assets/photos/bark-d.jpg',
  barrelScan: './assets/photos/scan-barrel.jpg',
  planterScan: './assets/photos/scan-planter.jpg',
  benchScan: './assets/photos/scan-bench.jpg',
  cementScan: './assets/photos/scan-cement.jpg',
  tyreScan: './assets/photos/scan-tyre.jpg',
  chairScan: './assets/photos/scan-chair.jpg',
  brasspotScan: './assets/photos/scan-brasspot.jpg',
  crateScan: './assets/photos/scan-crate.jpg',
  stoolScan: './assets/photos/scan-stool.jpg',
  daySky: './assets/photos/day-sky.jpg', duskSky: './assets/photos/dusk-sky.jpg',
};
const photos = {};
// Phones never download the bump pictures (names ending in N), so there the photo itself decides
export const hasPhoto = (name) => Boolean(photos[LIGHT ? name.replace(/N$/, '') : name]);

export function loadPhotos() {
  const needed = Object.entries(PHOTO_FILES).filter(([name]) => !LIGHT || !name.endsWith('N'));
  return Promise.all(needed.map(([name, src]) => new Promise((done) => {
    const img = new Image();
    img.onload = () => { photos[name] = img; done(); };
    img.onerror = () => done();
    img.crossOrigin = 'anonymous';
    img.src = LIGHT ? src.replace('assets/photos/', 'assets/photos/small/') : src;
  })));
}

// The photo recoloured so that its average is the given colour, keeping its natural variation
const tinted = new Map();
export function tintPhoto(name, colour, contrast = 1) {
  const key = `${name}${colour}${contrast}`;
  if (tinted.has(key)) return tinted.get(key);
  const img = photos[name];
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  if (colour) {
    const data = ctx.getImageData(0, 0, c.width, c.height);
    const px = data.data;
    const mean = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) mean[k] += px[i + k];
    const to = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
    const by = mean.map((m) => (px.length / 4) / m);
    for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) px[i + k] = to[k] * (1 + (px[i + k] * by[k] - 1) * contrast);
    ctx.putImageData(data, 0, 0);
  }
  tinted.set(key, c);
  return c;
}

// Cover an area with a repeating photo; tile is its size in drawing units
export function coverWithPhoto(ctx, name, colour, tile, w, h, contrast = 1) {
  const src = tintPhoto(name, colour, contrast);
  const pattern = ctx.createPattern(src, 'repeat');
  pattern.setTransform(new DOMMatrix().scale(tile / src.width));
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
}

export function photoMap(name, colour = '', rx = 1, ry = 1, isColour = true, contrast = 1) {
  if (LIGHT && !isColour) return null; // bumps cost more than they show on a small screen
  const map = isColour ? new THREE.CanvasTexture(forDevice(tintPhoto(name, colour, contrast), 384)) : new THREE.Texture(photos[name]);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (isColour) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = SHARPNESS;
  map.repeat.set(rx, ry);
  map.needsUpdate = true;
  return map;
}

// Colour photo plus its matching bumps
export function photoMaterial(name, colour, rx, ry, roughness, bump = 1) {
  return new THREE.MeshStandardMaterial({
    map: photoMap(name, colour, rx, ry),
    normalMap: photoMap(`${name}N`, '', rx, ry, false),
    normalScale: new THREE.Vector2(bump, bump),
    roughness,
  });
}

export function skyPhoto(name) {
  const map = new THREE.Texture(forDevice(photos[name], 1024));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  return map;
}

// Age a painted wall: cracks and stains, splashed dirt at the pavement and shade under the eaves
export function ageWall(ctx, w, h) {
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = 0.55;
  coverWithPhoto(ctx, 'cracked', '#808080', 330, w, h);
  ctx.globalAlpha = 0.5;
  coverWithPhoto(ctx, 'plaster', '#808080', 210, w, h, 2.5);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 1;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [at, colour] of [[0, '#6f675f'], [0.09, '#ffffff'], [0.8, '#ffffff'], [0.93, '#cbbfae'], [1, '#7c6f60']]) g.addColorStop(at, colour);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
