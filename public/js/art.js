// Realistic surfaces and natural shapes, generated in code: textures with matching
// normal maps, eroded mountains, pleated momos and a cloudy sky.
import * as THREE from 'three';
import { LIGHT, SHARPNESS, forDevice } from './device.js';
import { ageWall, coverWithPhoto, hasPhoto, photoMap, photoMaterial, skyPhoto } from './photos.js';

const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const smooth = (t) => t * t * (3 - 2 * t);

export function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * fx;
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * fx;
  return a + (b - a) * fy;
}

function ridged(x, y) {
  let sum = 0;
  let amp = 0.5;
  let carry = 1;
  for (let i = 0; i < 5; i++) {
    const n = 1 - Math.abs(noise(x, y) * 2 - 1);
    sum += n * n * amp * carry;
    carry = Math.min(1, n * 1.6);
    x = x * 2.03 + 11.3;
    y = y * 2.03 + 7.7;
    amp *= 0.42;
  }
  return sum;
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  // House fronts are painted at a third of the size on phones, which loads far sooner
  const by = LIGHT && Math.max(w, h) > 1000 ? 1 / 3 : 1;
  c.width = Math.round(w * by);
  c.height = Math.round(h * by);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (by < 1) ctx.scale(by, by);
  return [c, ctx];
}

export function texture(c, color = true) {
  const t = new THREE.CanvasTexture(forDevice(c));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = SHARPNESS;
  return t;
}

// Turn a greyscale height canvas into a normal map
export function normalMap(src, strength = 2) {
  if (LIGHT) return null;
  const { width: w, height: h } = src;
  const px = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, ctx] = canvas(w, h);
  const out = ctx.createImageData(w, h);
  const at = (x, y) => px[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = (dx / len) * 127 + 128;
      out.data[i + 1] = (dy / len) * 127 + 128;
      out.data[i + 2] = (1 / len) * 127 + 128;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return texture(c, false);
}

// Speckle plus soft blotches so no surface is a flat colour
export function weather(ctx, w, h, grain, stain) {
  const img = ctx.getImageData(0, 0, w, h);
  const block = LIGHT ? 4 : 1; // stains are soft, so phones work them out in small blocks
  const row = new Float32Array(w);
  for (let y = 0; y < h; y++) {
    if (y % block === 0) for (let x = 0; x < w; x++) row[x] = x % block ? row[x - 1] : (noise(x / 45, y / 60) - 0.5) * stain;
    for (let x = 0; x < w; x++) {
      const f = 1 + (Math.random() - 0.5) * grain + row[x];
      const i = (y * w + x) * 4;
      img.data[i] *= f;
      img.data[i + 1] *= f;
      img.data[i + 2] *= f;
    }
  }
  ctx.putImageData(img, 0, 0);
}

export const shade = (hex, f) => {
  const c = new THREE.Color(hex).multiplyScalar(f);
  return `#${c.getHexString()}`;
};
export const grey = (v) => `rgb(${v},${v},${v})`;

// Fired clay is greyer than paint: pull brick colours towards dust
const dusty = (colour) => `#${new THREE.Color(colour).lerp(new THREE.Color('#8c7f73'), 0.38).getHexString()}`;

export function bricks(ctx, hctx, w, h, colour, bw, bh) {
  if (hasPhoto('brick') && hasPhoto('stone')) {
    const [name, tile] = bw > 50 ? ['stone', 300] : ['brick', 170];
    coverWithPhoto(ctx, name, dusty(colour), tile, w, h);
    coverWithPhoto(hctx, name, '#8c8c8c', tile, w, h, 0.8);
    return;
  }
  ctx.fillStyle = shade(colour, 0.5);
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = grey(60);
  hctx.fillRect(0, 0, w, h);
  for (let y = 0, r = 0; y < h; y += bh, r++) {
    for (let x = -bw; x < w; x += bw) {
      const ox = x + (r % 2) * (bw / 2);
      const v = hash(ox + 9, y + 3);
      ctx.fillStyle = shade(colour, 0.72 + v * 0.5);
      ctx.fillRect(ox + 1.5, y + 1.5, bw - 3, bh - 3);
      hctx.fillStyle = grey(150 + Math.floor(v * 40));
      hctx.fillRect(ox + 1.5, y + 1.5, bw - 3, bh - 3);
    }
  }
}

// Newari-style townhouse: aged brick, carved timber windows and a dark shopfront
export function houseMaterial(colour, seed = 0) {
  const w = 512;
  const h = 768;
  const [c, ctx] = canvas(w * 2, h * 2);
  const [hc, hctx] = canvas(w * 2, h * 2);
  ctx.scale(2, 2);
  hctx.scale(2, 2);
  bricks(ctx, hctx, w, h, colour, 32, 13);
  const wood = '#3d2417';

  const rect = (x, y, rw, rh, col, height) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, rw, rh);
    hctx.fillStyle = grey(height);
    hctx.fillRect(x, y, rw, rh);
  };
  const windowAt = (x, y, lit) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 12, y - 8, 118, 158);
    rect(x - 18, y - 16, 126, 14, shade(wood, 1.5), 250);
    rect(x - 10, y - 4, 110, 146, wood, 225);
    rect(x - 20, y + 140, 130, 12, shade(wood, 1.7), 255);
    const glass = ctx.createLinearGradient(0, y, 0, y + 124);
    glass.addColorStop(0, lit ? '#f2b45c' : '#39485a');
    glass.addColorStop(1, lit ? '#8a4d1c' : '#0e1218');
    ctx.fillStyle = glass;
    ctx.fillRect(x + 4, y + 8, 82, 124);
    hctx.fillStyle = grey(30);
    hctx.fillRect(x + 4, y + 8, 82, 124);
    // Diagonal lattice
    for (const [k, col] of [[ctx, shade(wood, 1.3)], [hctx, grey(170)]]) {
      k.save();
      k.beginPath();
      k.rect(x + 4, y + 62, 82, 70);
      k.clip();
      k.strokeStyle = col;
      k.lineWidth = 4;
      for (let d = -80; d < 170; d += 16) {
        k.beginPath();
        k.moveTo(x + d, y + 62);
        k.lineTo(x + d + 70, y + 132);
        k.moveTo(x + d + 70, y + 62);
        k.lineTo(x + d, y + 132);
        k.stroke();
      }
      k.restore();
    }
    rect(x + 42, y + 8, 6, 124, wood, 215);
  };
  for (const [row, y] of [40, 290].entries()) {
    for (let i = 0; i < 3; i++) windowAt(48 + i * 164, y, hash(seed + i, row + 5) > 0.68);
    rect(0, y + 178, w, 16, shade(wood, 1.4), 245);
  }

  // Shopfront with shutters, awning and goods
  rect(24, 560, 464, 208, '#17110f', 20);
  for (let i = 0; i < 5; i++) rect(24 + i * 113, 556, 14, 212, wood, 230);
  const goods = ['#8c2f2b', '#b9852f', '#2f5560', '#6c4a71', '#a55a2a'];
  for (let i = 0; i < 26; i++) {
    const x = 44 + hash(i, seed) * 410;
    const gh = 26 + hash(i, 2) * 46;
    rect(x, 768 - gh, 26, gh, shade(goods[i % 5], 0.7), 130);
  }
  const awning = ['#7a2523', '#2d4a3f', '#6b4a22'][seed % 3];
  for (let i = 0; i < 16; i++) rect(i * 32, 522, 32, 44, i % 2 ? '#cfc4ae' : awning, 210);

  // Rain streaks below ledges and grime near the pavement
  for (let i = 0; i < 60; i++) {
    const x = hash(i, seed + 3) * w;
    const y = hash(i, seed + 8) * 520;
    const g = ctx.createLinearGradient(0, y, 0, y + 130);
    g.addColorStop(0, 'rgba(20,14,12,0.2)');
    g.addColorStop(1, 'rgba(20,14,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 3 + hash(i, 1) * 9, 130);
  }
  if (hasPhoto('cracked')) ageWall(ctx, w, h);
  else weather(ctx, w * 2, h * 2, 0.16, 0.45);
  return new THREE.MeshStandardMaterial({ map: texture(c), normalMap: normalMap(hc, 3), roughness: 0.88 });
}

export function brickMaterial(colour) {
  if (hasPhoto('brickN')) return photoMaterial('brick', dusty(colour), 2.4, 3, 0.92);
  const [c, ctx] = canvas(256, 256);
  const [hc, hctx] = canvas(256, 256);
  bricks(ctx, hctx, 256, 260, colour, 32, 13);
  weather(ctx, 256, 256, 0.16, 0.4);
  const m = new THREE.MeshStandardMaterial({ map: texture(c), normalMap: normalMap(hc, 3), roughness: 0.92 });
  m.map.repeat.set(2, 3);
  m.normalMap?.repeat.set(2, 3);
  return m;
}

// Worn stone setts
export function cobbleMaterial() {
  if (hasPhoto('cobbleN')) return photoMaterial('cobble', '#8f877d', 1, 1, 0.82, 1.3);
  const s = 512;
  const [c, ctx] = canvas(s, s);
  const [hc, hctx] = canvas(s, s);
  ctx.fillStyle = '#5d544c';
  ctx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#000';
  hctx.fillRect(0, 0, s, s);
  for (let r = 0; r < 8; r++) {
    for (let i = -1; i < 8; i++) {
      const v = hash((i + 8) % 8, r);
      const x = i * 64 + (r % 2) * 32 + 4;
      const y = r * 64 + 4;
      ctx.fillStyle = `hsl(${26 + v * 8}, ${8 + v * 5}%, ${45 + v * 7}%)`;
      ctx.beginPath();
      ctx.roundRect(x, y, 57, 57, 11);
      ctx.fill();
      const g = hctx.createRadialGradient(x + 28, y + 28, 8, x + 28, y + 28, 40);
      g.addColorStop(0, grey(200 + Math.floor(v * 50)));
      g.addColorStop(1, grey(95));
      hctx.fillStyle = g;
      hctx.beginPath();
      hctx.roundRect(x, y, 57, 57, 11);
      hctx.fill();
    }
  }
  weather(ctx, s, s, 0.22, 0.2);
  return new THREE.MeshStandardMaterial({ map: texture(c), normalMap: normalMap(hc, 5), roughness: 0.78 });
}

// Woven pile, shared by every carpet surface
export function pileNormal(rx, ry) {
  if (LIGHT) return null;
  const [c, ctx] = canvas(128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const g = ctx.createRadialGradient(x + 4, y + 4, 0, x + 4, y + 4, 5.5);
      g.addColorStop(0, grey(170 + Math.floor(hash(x, y) * 85)));
      g.addColorStop(1, grey(40));
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 8, 8);
    }
  }
  const t = normalMap(c, 2.2);
  t.repeat.set(rx, ry);
  return t;
}

export function carpetMaterial(map, rx = 10, ry = 8) {
  if (LIGHT) return new THREE.MeshLambertMaterial({ map });
  return new THREE.MeshPhysicalMaterial({
    map,
    normalMap: pileNormal(rx, ry),
    roughness: 0.95,
    sheen: 0.12,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xc9b79a),
  });
}

export function woodMaterial(colour) {
  if (hasPhoto('woodN')) return photoMaterial('wood', `#${new THREE.Color(colour).getHexString()}`, 1, 1, 0.75);
  const [c, ctx] = canvas(256, 256);
  const [hc, hctx] = canvas(256, 256);
  const img = ctx.createImageData(256, 256);
  const him = hctx.createImageData(256, 256);
  const base = new THREE.Color(colour).convertLinearToSRGB();
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const g = noise(x / 70, y / 5) * 0.6 + noise(x / 26, y / 1.6) * 0.4;
      const i = (y * 256 + x) * 4;
      const f = 0.55 + g * 0.8;
      img.data.set([base.r * 255 * f, base.g * 255 * f, base.b * 255 * f, 255], i);
      him.data.set([g * 255, g * 255, g * 255, 255], i);
    }
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(him, 0, 0);
  return new THREE.MeshStandardMaterial({ map: texture(c), normalMap: normalMap(hc, 1.6), roughness: 0.72 });
}

// Eroded Himalayan ridge with snow settling on the higher, flatter faces
export function mountainRange(width, depth, height, seed, snowLine) {
  const geo = new THREE.PlaneGeometry(width, depth, LIGHT ? 110 : 220, LIGHT ? 24 : 46);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const v = z / depth + 0.5;
    const envelope = Math.pow(Math.sin(Math.min(1, Math.max(0, v)) * Math.PI), 0.8);
    const big = 0.55 + noise(x / 46 + seed, seed) * 0.75;
    p.setY(i, ridged(x / 62 + seed, z / 62 + seed) * height * envelope * big);
  }
  geo.computeVertexNormals();
  const n = geo.attributes.normal;
  const colours = new Float32Array(p.count * 3);
  const rock = new THREE.Color(0x4d5058);
  const scrub = new THREE.Color(0x8b98a0);
  const snow = new THREE.Color(0xf4f8ff);
  const col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / height;
    const jitter = (noise(p.getX(i) / 5, p.getZ(i) / 5) - 0.5) * 0.16;
    col.copy(scrub).lerp(rock, Math.min(1, Math.max(0, (y + jitter) * 5)));
    const cover = (y + jitter - snowLine) * 6 + (n.getY(i) - 0.62) * 4;
    col.lerp(snow, Math.min(1, Math.max(0, cover)));
    col.toArray(colours, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const face = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false, envMapIntensity: 0.4 });
  if (hasPhoto('rockN')) {
    face.map = photoMap('rock', '#e6e6e6', width / 34, depth / 26, true, 0.75);
    face.normalMap = photoMap('rockN', '', width / 34, depth / 26, false);
    face.normalScale.set(1.4, 1.4);
  }
  return new THREE.Mesh(geo, face);
}

// Steamed momo: a plump, soft parcel whose pleats spiral into a small twisted knot
export function momoGeometry() {
  const around = LIGHT ? 36 : 54;
  const geo = new THREE.SphereGeometry(1, around, LIGHT ? 12 : 22);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colours = new Float32Array(p.count * 3);
  const dough = new THREE.Color(0xf6ead2);
  const fold = new THREE.Color(0xb98f5c);
  const filling = new THREE.Color(0xd9b58a);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const angle = uv.getX(i) * Math.PI * 2;
    const v = 1 - uv.getY(i); // 0 at the knot, 1 underneath
    const polar = v * Math.PI;
    const up = Math.max(0, 1 - v * 1.75);
    const crease = Math.pow(0.5 + 0.5 * Math.cos(angle * 18 + up * 5.5), 1.6);
    const depth = 0.15 * Math.min(1, up * 2.2) * Math.min(1, v * 7);
    let r = Math.pow(Math.sin(polar), 0.72) * (1 - crease * depth);
    let y = Math.cos(polar) * (v < 0.5 ? 0.62 : 0.4);
    if (v < 0.12) {
      // The pinched knot rises a little from a shallow dimple
      r = Math.min(r, 0.13 + v * 1.7);
      y = 0.6 + (0.12 - v) * 0.7;
    }
    p.setXYZ(i, -Math.cos(angle) * r * 0.42, y * 0.42, Math.sin(angle) * r * 0.42);
    c.copy(dough).lerp(filling, Math.max(0, 0.4 - Math.abs(v - 0.55)) * 0.75).lerp(fold, crease * depth * 4.2);
    c.toArray(colours, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  // Close the seam where the sphere's first and last columns meet
  const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i += around + 1) {
    const mean = new THREE.Vector3().fromBufferAttribute(n, i).add(new THREE.Vector3().fromBufferAttribute(n, i + around)).normalize();
    n.setXYZ(i, mean.x, mean.y, mean.z);
    n.setXYZ(i + around, mean.x, mean.y, mean.z);
  }
  return geo;
}

export function skyMaterial(zone) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: zone.top.clone() },
      uMid: { value: zone.mid.clone() },
      uHorizon: { value: zone.horizon.clone() },
      uSun: { value: zone.sun.clone() },
      uSunDir: { value: new THREE.Vector3(0.38, 0.3, -0.87).normalize() },
      uTime: { value: 0 },
      uDay: { value: hasPhoto('daySky') ? skyPhoto('daySky') : null },
      uDuskSky: { value: hasPhoto('duskSky') ? skyPhoto('duskSky') : null },
      uPhoto: { value: hasPhoto('daySky') && hasPhoto('duskSky') ? 1 : 0 },
      uDusk: { value: zone.dusk },
      uGrade: { value: zone.grade.clone() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uTop, uMid, uHorizon, uSun, uSunDir;
      uniform float uTime, uPhoto, uDusk;
      uniform sampler2D uDay, uDuskSky;
      uniform vec3 uGrade;
      varying vec3 vDir;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.02 + 3.1; a *= 0.5; }
        return s;
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.1, 0.16, d.y));
        col = mix(col, uTop, smoothstep(0.12, 0.6, d.y));
        float sun = max(0.0, dot(d, uSunDir));
        col += uSun * (pow(sun, 700.0) * 3.0 + pow(sun, 28.0) * 0.28 + pow(sun, 5.0) * 0.1);
        if (uPhoto > 0.5) {
          // Real sky, turned so its sun sits where the light comes from
          float turn = atan(d.x, -d.z) / 6.28318 + uTime * 0.0002;
          float up = clamp(asin(clamp(d.y, 0.0, 1.0)) / 1.5708, 0.004, 0.996);
          vec3 real = mix(texture2D(uDay, vec2(turn + 0.54, up)).rgb, texture2D(uDuskSky, vec2(turn + 0.522, up)).rgb, uDusk) * uGrade;
          col = mix(real, uHorizon, smoothstep(0.2, -0.02, d.y) * 0.6);
          col += uSun * pow(sun, 60.0) * 0.12;
        } else if (d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.16) * 1.15 + uTime * 0.006;
          float n = fbm(uv);
          float cover = smoothstep(0.5, 0.78, n) * smoothstep(0.02, 0.2, d.y);
          float light = clamp(0.62 + (n - fbm(uv + uSunDir.xz * 0.16)) * 2.6, 0.0, 1.0);
          col = mix(col, mix(uMid * 0.72, mix(uSun, uHorizon, 0.3) * 1.12, light), cover * 0.88);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
