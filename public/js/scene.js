import * as THREE from 'three';
import {
  BRAND,
  createArchTexture,
  createBillboardTexture,
  createDeliveryTexture,
  createDhakaTexture,
  createHeroCarpetTexture,
  createLetterTexture,
  createNameTexture,
  createPrestigeBannerTexture,
  createRunnerTexture,
} from './textures.js';
import { hasPhoto, photoMaterial } from './photos.js';
import { LIGHT, runSteps } from './device.js';
import { Lens } from './lens.js';
import { garment, taper, lump, personHead } from './people.js';
import { paintCarpet, plainDesign } from './design.js';
import {
  brickMaterial,
  carpetMaterial,
  cobbleMaterial,
  momoGeometry,
  mountainRange,
  skyMaterial,
  woodMaterial,
} from './art.js';

import { makeBuildings } from './buildings.js';
import { makeObstacles } from './obstacles.js';
import { makeRoadside, makeWalkers } from './roadside.js';
import { WORD } from './progress.js';
import { bake, breeze, gateTexture, grassMaterial, makeCouple, makeNature, makeShikhara, makeStupa, makeWires, posterTexture, windy } from './nepal.js';

export const LANE_W = 2.6;
export const HOVER_Y = 0.9;
export const TRUCK_LEN = 7;
const VIEW = LIGHT ? 112 : 135;
const RUNNER_TILE = 17;
const MAX_MOMOS = 160;

// Bend the world gently downwards so the street rolls over the horizon.
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace(
  'gl_Position = projectionMatrix * mvPosition;',
  // Skipped for the sun's orthographic shadow camera
  'if (projectionMatrix[2][3] != 0.0) mvPosition.y -= 0.0009 * mvPosition.z * mvPosition.z;\n gl_Position = projectionMatrix * mvPosition;'
);

// Phones light every surface with the simple matte formula instead of the costly physical one
if (LIGHT) Object.assign(THREE.ShaderLib.physical, { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader });

// dusk: 0 for the daytime sky photo, 1 for the sunset one; grade: its colour and brightness
// neon: how strongly the shop lights show on the wet road
const theme = (neon, top, mid, horizon, sun, stars, dusk, ...grade) => ({
  neon,
  dusk,
  grade: new THREE.Vector3(...grade),
  top: new THREE.Color(top),
  mid: new THREE.Color(mid),
  horizon: new THREE.Color(horizon),
  sun: new THREE.Color(sun),
  stars,
});

// The route: one place every ZONE_LENGTH metres, then round again.
// open: how much of the street gives way to trees and views
export const ZONE_LENGTH = 350;
export const ZONES = [
  {
    name: 'Kathmandu', nepali: 'काठमाडौं', fact: 'Temples, stupas and seven UNESCO monument zones', open: 0,
    ...theme(0.55, '#3d5590', '#e39a6a', '#f6b877', '#ffb765', 0, 0.85, 1.95, 1.4, 1.02),
  },
  {
    name: 'Patan', nepali: 'पाटन', fact: 'The city of fine arts', open: 0,
    ...theme(1, '#1d1f4e', '#8d3f7c', '#cf5f7f', '#ff9a86', 0.5, 1, 1.0, 0.58, 1.0),
  },
  {
    name: 'Lumbini', nepali: 'लुम्बिनी', fact: 'Birthplace of Lord Buddha', open: 0.7,
    ...theme(0.25, '#4a7fb0', '#e8c39a', '#ffd79a', '#ffd08a', 0, 0.35, 1.9, 1.5, 1.12),
  },
  {
    name: 'Pokhara', nepali: 'पोखरा', fact: 'Phewa Lake, below the Annapurnas', open: 0.7, lake: true,
    ...theme(1, '#0f1638', '#3b3a78', '#7d5a9c', '#b9a6f0', 1, 1, 0.34, 0.34, 0.72),
  },
  {
    name: 'Sagarmatha', nepali: 'सगरमाथा', fact: 'Everest, the top of the world', open: 0.9, pines: true,
    ...theme(0.15, '#3562a8', '#e0a9b4', '#ffcdb4', '#ffdcc0', 0, 0.3, 1.75, 1.5, 1.55),
  },
];

const choose = (list) => list[Math.floor(Math.random() * list.length)];
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
};

export class GameWorld {
  constructor(canvas, skin) {
    this.canvas = canvas;
    this.logo = null;
    this.skin = skin;
    this.time = 0;
    this.shake = 0;
    this.bump = 0;
    this.zoneMix = 0;
    this.view = VIEW;
    this.every = 1; // draw on every screen refresh, or every second one

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LIGHT ? 1.5 : 1.75));
    this.lens = new Lens(this.renderer, !LIGHT);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = !LIGHT;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xffffff, LIGHT ? 48 : 55, VIEW);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.3, 420);

    this.scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x6b5443, LIGHT ? 1.5 : 0.55));
    this.sun = new THREE.DirectionalLight(0xffffff, 3.1);
    this.sun.position.set(14, 24, 2);
    this.sun.target.position.set(0, 0, -16);
    this.sun.castShadow = !LIGHT;
    const cam = this.sun.shadow.camera;
    cam.left = -34;
    cam.right = 30;
    cam.top = 24;
    cam.bottom = -24;
    cam.far = 80;
    this.sun.shadow.mapSize.setScalar(window.innerWidth < 700 ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);

  }

  // report(share): called now and then with how much is finished, from 0 to 1
  build(report) {
    return runSteps(this._steps(), LIGHT ? 252 : 270, report);
  }

  * _steps() {
    this._buildSky();
    yield;
    this._buildGround();
    yield;
    yield* this._buildStreet();
    this._buildHero();
    yield;
    yield* this._buildObstacles();
    this._buildMomos();
    this._buildPowers();
    this._buildLetters();
    this._buildParticles();
    yield;
    this.scene.traverse((o) => {
      if (o.isMesh && (Array.isArray(o.material) || o.material.isMeshStandardMaterial)) {
        o.castShadow = o.receiveShadow = true;
      }
    });
    for (const m of [this.runner, this.street, this.lake, ...this.verges]) m.castShadow = false;
    for (const m of this.ranges) m.castShadow = m.receiveShadow = false;
    this._refreshReflections();
    this.resize();
    yield* this._rehearse();
  }

  _buildSky() {
    this.skyMat = skyMaterial(ZONES[0]);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), this.skyMat);
    this.scene.add(this.sky);

    const stars = new Float32Array(360);
    for (let i = 0; i < 120; i++) {
      stars[i * 3] = (Math.random() - 0.5) * 260;
      stars[i * 3 + 1] = 35 + Math.random() * 80;
      stars[i * 3 + 2] = -170;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(stars, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, transparent: true, opacity: 0, fog: false });
    this.scene.add(new THREE.Points(starGeo, this.starMat));

    this.ranges = [mountainRange(440, 100, 104, 3.7, 0.3), mountainRange(400, 60, 46, 9.2, 0.55)];
    this.ranges[0].position.set(0, -6, -200);
    this.ranges[1].position.set(0, -4, -152);
    this.scene.add(...this.ranges);

    // Prestige blimp drifting over the rooftops
    this.blimp = new THREE.Group();
    this.blimpMat = new THREE.MeshBasicMaterial({ map: createBillboardTexture(), fog: false });
    const hull = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 14), std(BRAND.navyHex, 0.4, { fog: false }));
    hull.scale.set(1.8, 0.85, 0.85);
    hull.position.y = 5.6;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.2, 8, 28), std(BRAND.goldHex, 0.35, { fog: false }));
    ring.rotation.y = Math.PI / 2;
    ring.position.y = 5.6;
    this.blimp.add(hull, ring, new THREE.Mesh(new THREE.PlaneGeometry(9.5, 4.75), this.blimpMat));
    this.scene.add(this.blimp);
  }

  // Reflections and ambient light come from the actual sky
  _refreshReflections() {
    if (LIGHT) return; // the sky light alone is enough there
    this.pmrem ??= new THREE.PMREMGenerator(this.renderer);
    const probe = new THREE.Scene();
    probe.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), this.skyMat));
    const old = this.envTarget;
    this.envTarget = this.pmrem.fromScene(probe, 0.03);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.65;
    old?.dispose();
  }

  _buildGround() {
    this.runnerMat = carpetMaterial(createRunnerTexture(), 36, 640);
    this.runnerMat.map.repeat.set(1, 170 / RUNNER_TILE);
    // Enough segments for the horizon bend to look smooth
    const runner = (this.runner = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 170, 1, 60), this.runnerMat));
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0, 0.03, -65);

    this.streetMat = cobbleMaterial();
    this.streetMat.map.repeat.set(27, 57);
    this.streetMat.normalMap?.repeat.set(27, 57);
    const street = (this.street = new THREE.Mesh(new THREE.PlaneGeometry(80, 170, 1, 60), this.streetMat));
    street.rotation.x = -Math.PI / 2;
    street.position.z = -65;
    // Kept crisp into the distance: a shimmering road reads as stutter
    if (LIGHT) this.runnerMat.map.anisotropy = this.streetMat.map.anisotropy = 6;
    this.scene.add(runner, street);

    this._wetRoad(this.streetMat, 1);
    this._wetRoad(this.runnerMat, 0.55);

    // Soft shade where the buildings meet the pavement
    const shade = document.createElement('canvas');
    shade.width = 64;
    shade.height = 4;
    const ctx = shade.getContext('2d');
    const fade = ctx.createLinearGradient(0, 0, 64, 0);
    fade.addColorStop(0, 'rgba(16,14,20,0)');
    fade.addColorStop(1, 'rgba(16,14,20,1)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 4);
    this.wallShade = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shade), transparent: true, opacity: 0.55, depthWrite: false });
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 170, 1, 60), this.wallShade);
      strip.rotation.set(-Math.PI / 2, 0, side > 0 ? 0 : Math.PI);
      strip.position.set(side * 8.3, 0.045, -65);
      this.scene.add(strip);
    }

    // Verges fade in where the city opens out, and Phewa Lake on the left in Pokhara
    this.grassMat = grassMaterial();
    this.grassMat.map.repeat.set(28, 56);
    this.verges = [-1, 1].map((side) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(84, 170, 1, 60), this.grassMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(side * 49.2, 0.02, -65);
      return m;
    });
    this.lakeMat = new THREE[LIGHT ? 'MeshStandardMaterial' : 'MeshPhysicalMaterial']({ color: LIGHT ? 0x5b8193 : 0x2f5d73, roughness: LIGHT ? 0.3 : 0.08, metalness: 0.1, ...(LIGHT ? {} : { clearcoat: 1 }), transparent: true, opacity: 0 });
    this.lake = new THREE.Mesh(new THREE.PlaneGeometry(74, 170, 1, 60), this.lakeMat);
    this.lake.rotation.x = -Math.PI / 2;
    this.lake.position.set(-52, 0.05, -65);
    this.scene.add(...this.verges, this.lake);
  }

  // Rain has just passed: the ground mirrors the sky and the shop lights, most of all in the puddles
  _wetRoad(material, amount) {
    const sky = this.skyMat.uniforms;
    this.wet ??= { uFlown: { value: 0 }, uNeon: { value: ZONES[0].neon } };
    const wet = this.wet;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, wet, { uWetTop: sky.uTop, uWetMid: sky.uMid, uWetHorizon: sky.uHorizon, uWetSun: sky.uSun, uWetSunDir: sky.uSunDir });
      shader.vertexShader = `varying vec2 vGround;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGround = position.xy;');
      shader.fragmentShader = `
        varying vec2 vGround;
        uniform float uFlown, uNeon;
        uniform vec3 uWetTop, uWetMid, uWetHorizon, uWetSun, uWetSunDir;
        float wetHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
        float wetNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wetHash(i), wetHash(i + vec2(1, 0)), f.x), mix(wetHash(i + vec2(0, 1)), wetHash(i + vec2(1, 1)), f.x), f.y);
        }
        ${shader.fragmentShader}`.replace('#include <opaque_fragment>', `{
          vec2 at = vec2(vGround.x, vGround.y + uFlown);
          float n = wetNoise(at * vec2(0.55, 0.28)) * 0.7 + wetNoise(at * 1.7) * 0.3;
          float pool = smoothstep(0.52, 0.58, n);
          float wetness = mix(0.3, 1.0, pool) * ${amount.toFixed(2)};
          vec3 eye = normalize(vViewPosition);
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float graze = pow(1.0 - clamp(dot(eye, up), 0.0, 1.0), 2.5);
          vec3 r = reflect(-eye, up);
          vec3 away = (vec4(r, 0.0) * viewMatrix).xyz;
          vec3 mirror = mix(mix(uWetHorizon, uWetMid, smoothstep(0.0, 0.25, away.y)), uWetTop, smoothstep(0.2, 0.7, away.y));
          mirror += uWetSun * pow(max(0.0, dot(away, uWetSunDir)), 24.0) * 1.5;
          // Each shop throws its own colour onto the road in front of it
          float shop = floor(at.y / 10.0) + step(0.0, at.x) * 57.0;
          float pickOne = wetHash(vec2(shop, 7.0));
          vec3 lamp = pickOne < 0.25 ? vec3(1.0, 0.16, 0.42) : pickOne < 0.5 ? vec3(0.1, 0.75, 1.0) : pickOne < 0.75 ? vec3(1.0, 0.55, 0.12) : vec3(0.62, 0.25, 1.0);
          float along = abs(fract(at.y / 10.0) - 0.5) * 2.0;
          float ripple = 0.75 + 0.25 * sin(at.y * 9.0 + n * 14.0);
          float spill = pow(1.0 - along, 2.0) * ripple * smoothstep(1.2, 6.2, abs(at.x)) * smoothstep(11.0, 6.0, abs(at.x));
          outgoingLight *= 1.0 - 0.58 * wetness;
          // Stones stand proud of the water, so the paving stays visible through the reflection
          float stone = dot(diffuseColor.rgb, vec3(0.333));
          outgoingLight = mix(outgoingLight, mirror * (0.45 + stone), clamp((0.1 + graze) * wetness * 0.6, 0.0, 0.5));
          outgoingLight += lamp * spill * uNeon * (0.12 + 0.88 * pool) * wetness * (0.12 + 0.8 * graze);
        }
        #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `wet-${amount}`;
  }

  * _buildStreet() {
    this.scenery = [];
    const roofMat = hasPhoto('tilesN') ? photoMaterial('tiles', '#7d4433', 12, 2, 0.9) : brickMaterial('#6d4436');
    const woodMat = woodMaterial(0x5a3826);
    const goldMat = std(BRAND.goldHex, 0.35, { metalness: 0.4 });
    const oldBrick = brickMaterial('#8f4a35');

    this.bannerMat = new THREE.MeshBasicMaterial({ map: createPrestigeBannerTexture(), side: THREE.DoubleSide });
    this.flagMat = windy(this.bannerMat.clone(), 'fly', 0.16);
    this.flagMatLeft = windy(this.bannerMat.clone(), 'hang', 0.09);
    this.archMat = new THREE.MeshBasicMaterial({ map: createArchTexture() });
    const awningMat = std(BRAND.crimsonHex, 0.85);
    const navyMat = std(BRAND.navyHex, 0.6);
    const rollMats = [BRAND.crimsonHex, BRAND.goldHex, BRAND.navyHex, 0x0f6b6e].map((c) => std(c, 0.95));
    const standGeo = new THREE.CylinderGeometry(0.2, 0.2, 2.1, 12);
    // Turns a house into a Prestige showroom: sign, awning, hanging sign and carpet rolls
    const showroom = (g, side) => {
      const front = -side * 3;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.58), this.archMat);
      sign.position.set(front - side * 0.06, 4.1, 0);
      sign.rotation.y = (-side * Math.PI) / 2;
      const blade = box(2.7, 1.35, 0.16, [navyMat, navyMat, navyMat, navyMat, this.bannerMat, navyMat], front - side * 1.4, 5.75, 4);
      g.add(sign, blade, box(1.3, 0.12, 8.4, awningMat, front - side * 0.65, 3.1, 0));
      for (let k = 0; k < 7; k++) {
        const r = new THREE.Mesh(standGeo, rollMats[k % 4]);
        r.position.set(front - side * 0.45, 1.05, -3.3 + k * 1.1);
        g.add(r);
      }
    };

    // views: optional function choosing what stands here, given the place on the route
    const place = (obj, z, span, views) => {
      Object.assign(obj.userData, { z, span, views });
      if (LIGHT) obj.userData.far = VIEW;
      this.scene.add(obj);
      this.scenery.push(obj);
    };

    const grove = makeNature();
    const buildings = (this.buildings = yield* makeBuildings());
    const last = {}; // the building most recently put up on each side
    const stupa = makeStupa();
    yield;
    const shikhara = makeShikhara();
    yield;
    const count = 15;
    const step = 10;
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        yield;
        const g = new THREE.Group();
        const z = -i * step + (side > 0 ? 4 : 0);
        const trees = grove(i + (side > 0 ? 20 : 0), false);
        const pines = grove(i + (side > 0 ? 20 : 0), true);
        if (i % 7 === 3) {
          // Landmark: a tiered temple or a stupa, depending on the place
          const temple = new THREE.Group();
          for (let t = 0; t < 3; t++) {
            const s = 1 - t * 0.26;
            temple.add(box(5 * s, 2.2, 5 * s, oldBrick, 0, 1.5 + t * 3.1, 0));
            const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4 * s, 1.7, 4), roofMat);
            roof.rotation.y = Math.PI / 4;
            roof.position.y = 3.3 + t * 3.1;
            temple.add(roof);
          }
          const spire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2, 8), goldMat);
          spire.position.y = 11.3;
          temple.add(spire);
          bake(temple).scale.setScalar(0.92);
          const dome = stupa.clone();
          const stone = shikhara.clone();
          g.add(temple, dome, stone);
          g.position.x = side * 12.4;
          place(g, z, count * step, (zone) => {
            const roll = Math.random();
            const old = zone.open === 0;
            temple.visible = old && roll < (zone.name === 'Patan' ? 0.55 : 0.4);
            stone.visible = !temple.visible && old && roll < 0.8;
            dome.visible = !temple.visible && !stone.visible;
            temple.scale.set(1, 0.85 + Math.random() * 0.35, 1).multiplyScalar(0.92);
            dome.scale.setScalar(0.82 + Math.random() * 0.25);
          });
          continue;
        }
        // An empty plot: each time it comes round again it gets a new building, or trees
        const shop = i % 7 === 1;
        if (shop) {
          const front = new THREE.Group();
          showroom(front, side);
          g.add(LIGHT ? bake(front) : front);
        }
        g.add(trees, pines);
        g.position.x = side * 10.6;
        let current = null;
        place(g, z, count * step, (zone) => {
          if (current) buildings.give(current);
          current = null;
          if (shop || (Math.random() >= zone.open && !(zone.lake && side < 0))) {
            const roll = Math.random();
            let style = 'newari';
            if (!shop && zone.name === 'Kathmandu') style = roll < 0.4 ? 'newari' : roll < 0.84 ? 'modern' : 'palace';
            else if (!shop && zone.name === 'Patan') style = roll < 0.86 ? 'newari' : 'palace';
            else if (!shop) style = roll < 0.8 ? 'lodge' : 'newari';
            current = buildings.take(style, last[side]) || buildings.take('newari', last[side]);
          }
          if (current) {
            last[side] = current.userData;
            current.rotation.y = side > 0 ? 0 : Math.PI;
            current.position.x = shop ? 0 : side * Math.random() * 0.7;
            g.add(current);
          }
          trees.visible = !current && !zone.pines;
          pines.visible = !current && !!zone.pines;
          for (const grove of [trees, pines]) {
            grove.rotation.y = Math.random() * Math.PI * 2;
            grove.scale.setScalar(0.8 + Math.random() * 0.45);
          }
        });
      }
    }

    // Stalls, parked motorbikes, prayer wheels and more, reshuffled as they pass
    const goods = (this.goods = makeRoadside());
    yield;
    for (const [side, spots] of [[-1, [-2, -27, -40, -77, -102, -115, -139]], [1, [-4, -29, -41, -79, -104, -113, -141]]]) {
      for (const z of spots) {
        const g = new THREE.Group();
        let current = null;
        g.position.x = side * 6.25;
        place(g, z, 150, () => {
          if (current) goods.push(current);
          current?.removeFromParent();
          current = Math.random() < 0.85 ? goods.splice(Math.floor(Math.random() * goods.length), 1)[0] : null;
          if (!current) return;
          current.rotation.y = (side > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.3;
          g.add(current);
        });
        g.userData.far = LIGHT ? 70 : 95;
      }
    }

    // People walking up and down the pavements
    this.walkers = makeWalkers(10).map((g, i) => {
      const side = i % 2 ? 1 : -1;
      g.position.x = side * (4.95 + (i % 3) * 0.12);
      const pace = (i % 4 < 2 ? 1 : -1) * (1 + (i % 3) * 0.18);
      g.rotation.y = pace > 0 ? 0 : Math.PI;
      place(g, -i * 15 - 6, 150);
      Object.assign(g.userData, { pace, far: LIGHT ? 48 : 70 });
      return g;
    });

    yield;
    // Street wires in the two old cities
    for (let i = 0; i < 6; i++) {
      const wires = makeWires(1);
      const g = new THREE.Group();
      g.add(wires);
      place(g, -i * 25 - 1, 150, (zone) => (wires.visible = zone.open === 0));
    }

    // Couples greeting travellers from the roadside
    const couple = makeCouple();
    yield;
    for (let i = 0; i < 4; i++) {
      const g = couple.clone();
      const side = i % 2 ? 1 : -1;
      g.position.x = side * 5.5;
      g.rotation.y = -side * 0.45;
      const people = g.children;
      // Each bows in their own time, with a little sway between
      g.userData.animate = (t) => people.forEach((m, k) => {
        const bow = Math.max(0, Math.sin(t * 1.1 + i * 2 + k * 0.7) - 0.55) * 0.5;
        m.rotation.x = bow;
        m.rotation.z = Math.sin(t * 0.8 + k * 2 + i) * 0.015;
      });
      place(g, -i * 37 - 14, 150);
      g.userData.far = LIGHT ? 48 : 65; // too small to see beyond this, so don't draw them
    }

    // Visit Nepal and Gaurav Garchu notice boards
    this.posterMats = [0, 1].map(() => new THREE.MeshBasicMaterial({ map: posterTexture(null) }));
    // Halfway between banner poles, so nothing stands in front of the logos
    for (const [i, z] of [-20.5, -70.5, -95.5, -145.5].entries()) {
      const g = new THREE.Group();
      const side = i % 2 ? -1 : 1;
      const back = woodMat;
      g.add(box(2.9, 2.9, 0.14, [back, back, back, back, this.posterMats[i % 2], back], 0, 3, 0), box(3.3, 0.16, 0.7, roofMat, 0, 4.55, 0.1));
      for (const x of [-1.2, 1.2]) g.add(box(0.14, 4.5, 0.14, woodMat, x, 2.25, -0.12));
      g.position.x = side * 6.3;
      g.rotation.y = -side * 0.22;
      if (LIGHT) bake(g);
      place(g, z, 150);
    }

    // Gateway into the next place, set by distance rather than looping
    this.gate = new THREE.Group();
    // All painted beforehand, so nothing has to be drawn in the middle of a run
    this.gateMaps = ZONES.map((z) => gateTexture(z.nepali, z.name));
    this.gateMat = new THREE.MeshBasicMaterial({ map: this.gateMaps[1] });
    for (const x of [-5.6, 5.6]) {
      this.gate.add(box(1.1, 6.4, 1.1, oldBrick, x, 3.2, 0), box(1.4, 0.3, 1.4, woodMat, x, 6.5, 0));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1, 4), roofMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(x, 8.95, 0);
      this.gate.add(cap);
    }
    this.gate.add(box(12.6, 0.35, 1.2, woodMat, 0, 6.3, 0), box(10, 2.26, 0.4, [woodMat, woodMat, woodMat, woodMat, this.gateMat, woodMat], 0, 7.6, 0));
    this.gate.add(box(12.8, 0.3, 1.8, roofMat, 0, 8.85, 0));
    if (LIGHT) bake(this.gate);
    this.scene.add(this.gate);

    // Prestige banners on poles
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      const side = i % 2 ? 1 : -1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.4, 8), goldMat);
      pole.position.y = 2.7;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2, 14, 5), side > 0 ? this.flagMat : this.flagMatLeft);
      flag.position.set(side * 1.25, 4.6, 0);
      g.add(pole, flag);
      g.position.x = side * 5.1;
      place(g, -Math.floor(i / 2) * 25 - 8, 150);
    }

    // Prestige arch over the whole street
    const arch = new THREE.Group();
    for (const x of [-5.9, 5.9]) {
      arch.add(box(0.7, 8.6, 0.7, navyMat, x, 4.3, 0), box(0.95, 0.3, 0.95, goldMat, x, 8.7, 0), box(1, 0.6, 1, awningMat, x, 0.3, 0));
    }
    const panel = [navyMat, navyMat, navyMat, navyMat, this.archMat, navyMat];
    arch.add(box(12.4, 2.33, 0.4, panel, 0, 7.4, 0.2));
    if (LIGHT) bake(arch);
    place(arch, -63, 150);

    // Prayer flags strung across the street
    const colours = [0x6f8fb5, 0xe9e4da, 0xb9777a, 0x7fa38c, 0xd3bd84];
    const flagMats = colours.map((c) => windy(new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), 'hang', 0.22));
    const flagGeo = new THREE.PlaneGeometry(0.46, 0.54, 3, 5);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const x = -8 + k;
        const y = 8.4 + (x * x) / 40;
        pts.push(new THREE.Vector3(x, y, 0));
        const f = new THREE.Mesh(flagGeo, flagMats[k % 5]);
        f.position.set(x, y - 0.29, 0);
        g.add(f);
      }
      if (LIGHT) bake(g);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x4a3b36 })));
      place(g, -i * 30 - 18, 150);
    }
  }

  _buildHero() {
    this.hero = new THREE.Group();
    this.heroBody = new THREE.Group();
    this.hero.add(this.heroBody);
    this.scene.add(this.hero);

    this.carpetGeo = new THREE.BoxGeometry(2.05, 0.1, 1.5, 8, 1, 14);
    this.carpetBase = this.carpetGeo.attributes.position.array.slice();
    this.carpetTop = carpetMaterial(createHeroCarpetTexture(this.skin), 14, 10);
    this.carpetSide = std(this.skin.accent, 0.7);
    const s = this.carpetSide;
    this.heroBody.add(new THREE.Mesh(this.carpetGeo, [s, s, this.carpetTop, s, s, s]));

    const gold = std(BRAND.goldHex, 0.4, { metalness: 0.3 });
    this.tassels = [];
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Group();
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.36, 6), gold);
      cord.rotation.x = Math.PI / 2;
      cord.position.z = 0.18;
      t.add(cord);
      t.position.set(-0.9 + i * 0.36, 0, 0.74);
      this.heroBody.add(t);
      this.tassels.push(t);
    }

    // Rider sits at the front so the woven logo stays visible from behind
    this.rider = new THREE.Group();
    const skinTone = std(0xa06a45, 0.55);
    this.kurta = std(this.skin.accent, 0.85);
    this.kurta.userData.live = true; // recoloured with each carpet
    const wool = std(0x2a2d35, 0.95);
    const cotton = std(0xd8cdb6, 0.95);
    const hair = std(0x14100e, 0.55);
    const topiMat = std(0xffffff, 0.8, { map: createDhakaTexture() });
    const figure = new THREE.Group();
    figure.add(
      garment([[0, 0.06], [0.26, 0.07], [0.25, 0.14], [0.19, 0.28], [0.18, 0.4], [0.2, 0.52], [0.19, 0.6], [0.13, 0.67], [0.075, 0.71], [0.07, 0.75]], this.kurta, 0.05),
      garment([[0.2, 0.25], [0.205, 0.27], [0.198, 0.4], [0.218, 0.52], [0.212, 0.6], [0.15, 0.675], [0.095, 0.7]], wool, 0.03)
    );
    const face = personHead(skinTone, hair);
    face.position.set(0, 0.905, 0);
    face.rotation.y = Math.PI;
    figure.add(face);
    for (const s of [-1, 1]) {
      figure.add(
        // Sitting cross-legged
        taper([s * 0.1, 0.12, 0], [s * 0.36, 0.11, -0.15], 0.105, 0.078, cotton),
        lump(cotton, s * 0.36, 0.11, -0.15, 0.08),
        taper([s * 0.36, 0.1, -0.15], [-s * 0.08, 0.07, -0.27], 0.075, 0.05, cotton),
        lump(skinTone, -s * 0.13, 0.065, -0.28, 0.075, 0.035, 0.045),
        taper([s * 0.03, 0.695, 0.01], [s * 0.17, 0.625, 0], 0.05, 0.064, wool),
        lump(this.kurta, s * 0.185, 0.615, 0, 0.066)
      );
    }
    // Dhaka topi: slightly taller at the front, with a creased crown
    const topi = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.132, 0.15, 32, 4), topiMat);
    const brim = topi.geometry.attributes.position;
    for (let i = 0; i < brim.count; i++) if (brim.getY(i) > 0) brim.setY(i, brim.getY(i) - brim.getZ(i) * 0.35 - Math.max(0, 0.05 - Math.abs(brim.getX(i))) * 0.4);
    topi.geometry.computeVertexNormals();
    topi.position.set(0, 1.035, 0);
    topi.rotation.z = -0.07;
    figure.add(topi);
    this.rider.add(...bake(figure).children.slice());
    // The topi stays loose, so it can fly off in a crash
    this.topi = this.rider.children.find((m) => m.material === topiMat);
    this.topi.geometry.translate(0, -1.035, 0);
    this.topi.position.y = 1.035;
    this.arms = [-1, 1].map((side) => {
      const arm = new THREE.Group();
      const upper = new THREE.Group();
      upper.add(
        taper([0, 0, 0], [0, -0.25, 0.01], 0.064, 0.052, this.kurta),
        lump(this.kurta, 0, -0.25, 0.01, 0.053),
        taper([0, -0.25, 0.01], [-side * 0.03, -0.46, -0.09], 0.052, 0.046, this.kurta),
        taper([-side * 0.03, -0.45, -0.086], [-side * 0.034, -0.5, -0.108], 0.032, 0.028, skinTone),
        lump(skinTone, -side * 0.036, -0.545, -0.125, 0.036, 0.052, 0.022),
        lump(skinTone, -side * 0.066, -0.53, -0.14, 0.012, 0.03, 0.012)
      );
      arm.add(...bake(upper).children.slice());
      arm.position.set(side * 0.19, 0.615, 0);
      arm.rotation.z = side * 0.9;
      this.rider.add(arm);
      return arm;
    });
    this.rider.position.set(0, 0.03, -0.42);
    this.heroBody.add(this.rider);

    this._buildRivals();

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24),
      new THREE.MeshBasicMaterial({ color: 0x05080f, transparent: true, opacity: 0.22, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);

    this.bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.24, depthWrite: false })
    );
    this.bubble.position.y = 0.4;
    this.hero.add(this.bubble);
    this.magnetRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.05, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xff5a5f, transparent: true, opacity: 0.8 })
    );
    this.magnetRing.rotation.x = Math.PI / 2;
    this.hero.add(this.magnetRing);
  }

  // Rivals reuse the hero's model, with their own carpet, kurta and name tag
  _buildRivals() {
    this.rivals = [0, 1].map(() => {
      const top = carpetMaterial(createHeroCarpetTexture(this.skin), 14, 10);
      const side = this.carpetSide.clone();
      const kurta = this.kurta.clone();
      const swap = new Map([[this.carpetTop, top], [this.carpetSide, side], [this.kurta, kurta]]);
      // See-through, so a rival never hides the road. Each has its own copy of every material.
      const own = (m) => {
        if (!swap.has(m)) swap.set(m, m.clone());
        const ghost = swap.get(m);
        ghost.transparent = true;
        ghost.opacity = 0.5;
        return ghost;
      };
      const body = this.heroBody.clone();
      body.traverse((o) => {
        if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
      });
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0.8, depthWrite: false }));
      tag.scale.set(1.7, 0.53, 1);
      tag.position.y = 1.75;
      const group = new THREE.Group();
      group.add(body, tag);
      group.visible = false;
      this.scene.add(group);
      return { group, body, tag, top, side, kurta, rider: body.children[body.children.length - 1] };
    });
  }

  setRivals(list) {
    this.rivalList = list;
    list.forEach(({ name, skin }, i) => {
      const r = this.rivals[i];
      r.top.map.dispose();
      // Rivals fly solid colours; only your carpet is ivory at the start
      r.top.map = this._weave(plainDesign(skin));
      r.side.color.set(skin.accent);
      r.kurta.color.set(skin.accent);
      r.tag.material.map?.dispose();
      r.tag.material.map = createNameTexture(name, skin.primary);
      r.tag.material.needsUpdate = true;
    });
  }

  * _buildObstacles() {
    this.deliveryMat = std(0xffffff, 0.6, { map: createDeliveryTexture() });
    this.recent = {};
    this.pools = yield* makeObstacles(this.deliveryMat);
    for (const pool of Object.values(this.pools)) this.scene.add(...pool);
  }

  takeObstacle(type) {
    // Skip the kinds seen most recently, so the same thing never comes twice in a row
    const pool = this.pools[type];
    const seen = (this.recent[type] ??= []);
    const fresh = pool.filter((m) => !seen.includes(m.userData.kind));
    const mesh = choose(fresh.length ? fresh : pool);
    if (!mesh) return null;
    pool.splice(pool.indexOf(mesh), 1);
    this.scene.add(mesh);
    const { kind, len } = mesh.userData;
    seen.push(kind);
    if (seen.length > 3) seen.shift();
    // Nothing on a real street is parked perfectly straight
    const loose = type === 'high' || kind === 'rug' ? 0.05 : len > 5 ? 0.035 : 0.16;
    mesh.rotation.y = (Math.random() - 0.5) * 2 * loose;
    Object.assign(mesh.userData, { lastX: undefined, gait: 0, facing: (Math.random() - 0.5) * 1.1 });
    return mesh;
  }

  releaseObstacle(type, mesh) {
    mesh.visible = false;
    mesh.removeFromParent();
    this.pools[type].push(mesh);
  }

  // Phones: a soft patch of shade under each obstacle and rival instead of true shadows
  _groundShade(s) {
    if (!this.patches) {
      const spot = document.createElement('canvas');
      spot.width = spot.height = 64;
      const ctx = spot.getContext('2d');
      const soft = ctx.createRadialGradient(32, 32, 8, 32, 32, 32);
      soft.addColorStop(0, 'rgba(8,8,14,0.62)');
      soft.addColorStop(0.6, 'rgba(8,8,14,0.4)');
      soft.addColorStop(1, 'rgba(8,8,14,0)');
      ctx.fillStyle = soft;
      ctx.fillRect(0, 0, 64, 64);
      const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      this.patches = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(spot), transparent: true, depthWrite: false }), 40);
      this.patches.frustumCulled = false;
      this.scene.add(this.patches);
    }
    const d = this.dummy;
    let n = 0;
    d.rotation.set(0, 0, 0);
    for (const o of s.obstacles) {
      if (n >= 40) break;
      const long = Math.max(1.5, o.mesh.userData.len || 1.5);
      d.position.set(o.mesh.position.x + 0.15, 0.05, o.mesh.position.z);
      d.scale.set(3, 1, long * 1.35);
      d.updateMatrix();
      this.patches.setMatrixAt(n++, d.matrix);
    }
    d.scale.setScalar(1);
    this.patches.count = n;
    this.patches.instanceMatrix.needsUpdate = true;
  }

  _buildMomos() {
    const dough = LIGHT ? new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a3218, emissiveIntensity: 0.25 }) : new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.38,
      clearcoat: 0.45, // damp from the steamer
      clearcoatRoughness: 0.35,
      sheen: 0.4,
      sheenColor: new THREE.Color(0xffe9c8),
      emissive: 0x4a3218,
      emissiveIntensity: 0.25,
    });
    const plate = std(0xd9a441, 0.25, { metalness: 0.85, emissive: 0x7a4c0c, emissiveIntensity: 0.45 });
    const ringGeo = new THREE.TorusGeometry(0.47, 0.035, 8, 28);
    this.momoMeshes = [[momoGeometry(), dough], [ringGeo, plate]].map(([geo, mat]) => {
      const m = new THREE.InstancedMesh(geo, mat, MAX_MOMOS);
      m.frustumCulled = false;
      m.count = 0;
      this.scene.add(m);
      return m;
    });
    this.dummy = new THREE.Object3D();
  }

  _buildPowers() {
    const halo = (color) => {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(0.8, 0.07, 8, 32),
        new THREE.MeshBasicMaterial({ color })
      );
      return m;
    };
    const make = (color, ...parts) => {
      const g = new THREE.Group();
      g.add(halo(color), ...parts);
      g.visible = false;
      this.scene.add(g);
      return g;
    };
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.25, 0.7, 16), std(0x9a5a2a, 0.12));
    const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 16), std(0xf6e6c2, 0.6));
    foam.position.y = 0.36;
    const magnet = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 10, 20, Math.PI), std(0xe03a3e, 0.4));
    const tips = [-0.34, 0.34].map((x) => box(0.24, 0.22, 0.24, std(0xf4f4f4, 0.3), x, -0.1, 0));
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), std(0x58c9f0, 0.2, { flatShading: true }));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), std(0xffc52e, 0.25, { flatShading: true }));
    this.powerMeshes = {
      turbo: make(0xff8a1f, tea, foam),
      magnet: make(0xff5a5f, magnet, ...tips),
      shield: make(0x7fe0ff, orb),
      double: make(0xffd34d, gem),
    };
  }

  // The collectable letters of PRESTIGE
  _buildLetters() {
    const edge = std(BRAND.goldHex, 0.3, { metalness: 0.5 });
    this.letterTiles = [...WORD].map((c) => {
      const face = new THREE.MeshBasicMaterial({ map: createLetterTexture(c) });
      const tile = box(1.25, 1.4, 0.24, [edge, edge, edge, edge, face, face]);
      tile.visible = false;
      this.scene.add(tile);
      return tile;
    });
  }

  _weaveHero() {
    this.carpetTop.map.dispose();
    this.carpetTop.map = createHeroCarpetTexture(this.skin, this.logo);
  }

  _weave(design) {
    const canvas = document.createElement('canvas');
    canvas.width = 700;
    canvas.height = 512;
    paintCarpet(canvas.getContext('2d'), 700, 512, design, this.logo);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }

  _buildParticles() {
    const geo = new THREE.OctahedronGeometry(0.12, 0);
    this.particles = Array.from({ length: 90 }, () => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true }));
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, v: new THREE.Vector3(), life: 0, max: 1 };
    });
    this.cursor = 0;

    this.streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    this.streaks = Array.from({ length: 26 }, (_, i) => {
      const m = box(0.045, 0.045, 5, this.streakMat);
      const a = (i / 26) * Math.PI * 2;
      m.position.set(Math.cos(a) * 5, 2.8 + Math.sin(a) * 3, -Math.random() * 50);
      if (m.position.y < 0.3) m.position.y = 0.3;
      this.scene.add(m);
      return m;
    });
  }

  burst(x, y, z, count, color, speed = 5) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.particles.length;
      p.mesh.position.set(x, y, z);
      p.mesh.material.color.setHex(color);
      p.mesh.visible = true;
      p.v.set(Math.random() - 0.5, Math.random() * 0.9 - 0.1, Math.random() - 0.5).normalize();
      p.v.multiplyScalar(speed * (0.5 + Math.random()));
      p.life = p.max = 0.35 + Math.random() * 0.35;
    }
  }

  setLogo(img) {
    if (!img) return;
    this.logo = img;
    const swap = (mat, tex) => {
      tex.repeat.copy(mat.map.repeat);
      tex.offset.copy(mat.map.offset);
      mat.map.dispose();
      mat.map = tex;
    };
    swap(this.bannerMat, createPrestigeBannerTexture(img));
    this.flagMat.map = this.flagMatLeft.map = this.bannerMat.map;
    swap(this.blimpMat, createBillboardTexture(img));
    swap(this.archMat, createArchTexture(img));
    swap(this.deliveryMat, createDeliveryTexture(img));
    this.setSkin(this.skin);
    if (this.rivalList) this.setRivals(this.rivalList);
  }

  setPosters(images) {
    images.forEach((img, i) => {
      if (!img) return;
      this.posterMats[i].map.dispose();
      this.posterMats[i].map = posterTexture(img);
    });
  }

  // Draw everything once, out of sight, while the game is still loading. Otherwise each new
  // building or animal would freeze the game for a moment the first time it came into view.
  * _rehearse() {
    const wings = new THREE.Group();
    wings.add(...[...this.buildings.all, ...this.goods].filter((o) => !o.parent));
    this.scene.add(wings);
    const hidden = [];
    const culled = [];
    this.scene.traverse((o) => {
      if (!o.visible) hidden.push(o);
      if (o.frustumCulled) culled.push(o);
      o.visible = true;
      o.frustumCulled = false;
    });
    // A few at a time; the lights stay on, because surfaces are prepared for the lights they are under
    const all = this.scene.children.flatMap((o) => (o === wings ? wings.children : o)).filter((o) => !o.isLight);
    for (const o of all) o.visible = false;
    for (let i = 0; i < all.length; i += 10) {
      const some = all.slice(i, i + 10);
      for (const o of some) o.visible = true;
      this.lens.render(this.scene, this.camera, 0, 0);
      for (const o of some) o.visible = false;
      yield;
    }
    for (const o of all) o.visible = true;
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    this.gateMaps.forEach((map) => this.renderer.initTexture(map));
    // Obstacles join the scene only while they are on the road
    for (const pool of Object.values(this.pools)) for (const o of pool) o.removeFromParent();
    for (const o of [...wings.children]) o.removeFromParent();
    wings.removeFromParent();
  }

  setSkin(skin) {
    this.skin = skin;
    this._weaveHero();
    this.carpetSide.color.set(skin.accent);
    this.kurta.color.set(skin.accent);
  }

  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (0.5 - v.y * 0.5) * window.innerHeight };
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.portrait = w / h < 0.8;
    this.baseFov = this.portrait ? 66 : 55;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.lens.resize();
  }

  // On slower devices, trade sharpness and then shadows for an even frame rate
  _keepSmooth(dt, s) {
    if (LIGHT || s.paused || dt <= 0) return;
    this.pacing = (this.pacing ?? 1 / 60) * 0.97 + dt * 0.03;
    this.settled = (this.settled || 0) + dt;
    if (this.settled < 2.5 || this.pacing < 1 / 42 || (this.saving || 0) >= 3) return;
    this.saving = (this.saving || 0) + 1;
    this.settled = 0;
    this.pacing = 1 / 60;
    // First the contact shading, then shadows and the lens, then sharpness again
    if (this.saving === 1) this.lens.shading = false;
    if (this.saving === 2) {
      this.lens.on = false;
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
    } else this.renderer.setPixelRatio(Math.min(this.renderer.getPixelRatio(), this.saving === 1 ? 1.25 : 0.85));
    this.resize();
  }

  // Phones start light, then settle at whatever this one can hold evenly. An even pace matters more
  // than a high one, so late frames are counted rather than averaged.
  watchPace(raw) {
    if (!LIGHT || raw > 0.25) return;
    (this.paces ??= []).push(raw);
    if (this.paces.length < 90) return;
    const sorted = this.paces.slice().sort((a, b) => a - b);
    this.paces = [];
    const beat = sorted[9];
    const late = sorted.filter((d) => d > beat * 1.5).length / sorted.length;
    if (late < 0.12 && beat < 0.02 * this.every) return;
    const sharp = this.renderer.getPixelRatio();
    if (this.every === 1 && beat < 0.0105) this.every = 2; // fast screens: a steady 60 instead of an uneven 120
    else if (sharp > 0.9) {
      this.renderer.setPixelRatio(Math.max(0.9, sharp - 0.3));
      this.resize();
    } else if (this.view > 85) this.view = this.scene.fog.far = 85;
    else if (this.every === 1 && late > 0.35) this.every = 2;
  }

  // s: read-only view of the run, supplied by game.js
  update(dt, s) {
    this.time += dt;
    const t = this.time;
    breeze.value = t;
    this._keepSmooth(dt, s);
    const moved = s.moved;
    this.runnerMat.map.offset.y = (this.runnerMat.map.offset.y + moved / RUNNER_TILE) % 1;
    if (this.runnerMat.normalMap) this.runnerMat.normalMap.offset.y = this.runnerMat.map.offset.y * 64;
    this.streetMat.map.offset.y = (this.streetMat.map.offset.y + (moved * 57) / 170) % 1;
    if (this.streetMat.normalMap) this.streetMat.normalMap.offset.y = this.streetMat.map.offset.y;

    // A new run starts back in the first place, so redress the whole street
    const redress = this.lastDist === undefined || s.dist < this.lastDist;
    this.lastDist = s.dist;
    const placeAt = (d) => ZONES[Math.floor(Math.max(0, d) / ZONE_LENGTH) % ZONES.length];
    for (const o of this.scenery) {
      const u = o.userData;
      u.z += moved + (u.pace || 0) * dt;
      const wrapped = u.z > 14;
      if (wrapped) u.z -= u.span;
      else if (u.z < 14 - u.span) u.z += u.span;
      o.position.z = u.z;
      if (u.far) o.visible = u.z > -Math.min(u.far, this.view);
      if (u.animate && o.visible) u.animate(t);
      if (u.views && (wrapped || redress)) u.views(placeAt(s.dist - u.z));
    }
    const border = Math.max(1, Math.ceil((s.dist - 12) / ZONE_LENGTH));
    if (border !== this.border) {
      this.border = border;
      const next = ZONES[border % ZONES.length];
      this.gateMat.map = this.gateMaps[ZONES.indexOf(next)];
    }
    this.gate.position.z = s.dist - border * ZONE_LENGTH;
    this.gate.visible = this.gate.position.z > -VIEW;

    // Look a little ahead so the ground changes as the new place comes into view
    const near = placeAt(s.dist + 45);
    const fade = Math.min(1, dt * 1.6);
    this.grassMat.opacity += ((near.open ? 1 : 0) - this.grassMat.opacity) * fade;
    this.lakeMat.opacity += ((near.lake ? 0.94 : 0) - this.lakeMat.opacity) * fade;
    this.wallShade.opacity = 0.55 - this.grassMat.opacity * 0.4;
    for (const m of this.verges) m.visible = this.grassMat.opacity > 0.01;
    this.lake.visible = this.lakeMat.opacity > 0.01;
    this.grassMat.map.offset.y = (this.grassMat.map.offset.y + (moved * 56) / 170) % 2;
    this.blimp.position.set(Math.sin(t * 0.07) * 24, 25 + Math.sin(t * 0.5), -88);

    // Blend towards the current zone's sky
    const Z = ZONES[s.zone % ZONES.length];
    const k = Math.min(1, dt * 0.9);
    const u = this.skyMat.uniforms;
    u.uTop.value.lerp(Z.top, k);
    u.uMid.value.lerp(Z.mid, k);
    u.uHorizon.value.lerp(Z.horizon, k);
    u.uSun.value.lerp(Z.sun, k);
    u.uDusk.value += (Z.dusk - u.uDusk.value) * k;
    u.uGrade.value.lerp(Z.grade, k);
    u.uTime.value = t;
    this.wet.uFlown.value = s.dist % 5000 + (s.menu ? (this.drift = (this.drift || 0) + moved) : 0);
    this.wet.uNeon.value += (Z.neon - this.wet.uNeon.value) * k;
    if (s.zone !== this.zone) {
      this.zone = s.zone;
      this.reflectIn = 4;
    }
    if (this.reflectIn > 0 && (this.reflectIn -= dt) <= 0) this._refreshReflections();
    this.scene.fog.color.copy(u.uHorizon.value);
    this.sun.color.lerp(Z.sun, k);
    // Haze: distant ranges pick up the colour of the sky
    this.ranges.forEach((m, i) => {
      m.material.color.set(0xffffff).lerp(u.uHorizon.value, 0.3).multiplyScalar(0.72);
      m.material.emissive.copy(u.uMid.value).multiplyScalar(i ? 0.1 : 0.2);
    });
    this.starMat.opacity += (Z.stars - this.starMat.opacity) * k;

    // Hero
    this.hero.position.set(s.x, s.y + Math.sin(t * 4) * 0.05, 0);
    this.heroBody.rotation.z = s.crashed ? this.heroBody.rotation.z + dt * 7 : -s.lean * 0.42;
    this.heroBody.rotation.y = -s.lean * 0.25;
    this.heroBody.rotation.x = s.crashed ? -0.5 : Math.max(-0.3, Math.min(0.35, s.vy * 0.025));
    this.hatTime = s.crashed ? (this.hatTime || 0) + dt : 0;
    const up = this.hatTime;
    // In the open air during a crash, on the rider's head otherwise
    if ((this.topi.parent === this.hero) !== up > 0) (up > 0 ? this.hero : this.rider).add(this.topi);
    this.topi.scale.setScalar(up > 0 ? 1.5 : 1);
    if (up > 0) this.topi.position.set(up * 0.9, 1.1 + up * 5.2 - up * up * 3.4, up * 0.8);
    else this.topi.position.set(0, 1.035, 0);
    this.topi.rotation.set(up * 9, 0, up * 5);
    const squash = s.ducking ? 0.5 : 1;
    this.rider.scale.y += (squash - this.rider.scale.y) * Math.min(1, dt * 22);
    // The rider's weight lags behind the carpet: swings out in turns, sinks on landing
    const follow = Math.min(1, dt * 60);
    this.sway ??= { x: 0, vx: 0, y: 0, vy: 0 };
    const w = this.sway;
    w.vx += ((s.lean * 0.3 - w.x) * 0.09 - w.vx * 0.2) * follow;
    w.x += w.vx * follow;
    w.vy += ((Math.max(-0.35, Math.min(0.35, -s.vy * 0.028)) - w.y) * 0.1 - w.vy * 0.22) * follow;
    w.y += w.vy * follow;
    this.rider.rotation.set(w.y * 0.8 + Math.sin(t * 2.1) * 0.02, -s.lean * 0.22, w.x + Math.sin(t * 1.7) * 0.02);
    this.rider.position.y = 0.03 + w.y * 0.12;
    this.arms.forEach((a, i) => {
      const side = i ? 1 : -1;
      const lift = s.vy > 1 || s.turbo ? 2.3 : 0.9 + Math.sin(t * 5 + i) * 0.12;
      a.rotation.z += (side * lift - a.rotation.z) * Math.min(1, dt * 12);
    });
    const pos = this.carpetGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = this.carpetBase[i * 3];
      const bz = this.carpetBase[i * 3 + 2];
      const tail = (bz + 0.75) / 1.5;
      pos.array[i * 3 + 1] =
        this.carpetBase[i * 3 + 1] + Math.sin(bz * 3.4 - t * 13) * 0.075 * tail + Math.abs(bx) * Math.sin(t * 9) * 0.035;
    }
    pos.needsUpdate = true;
    this.tassels.forEach((a, i) => (a.rotation.x = Math.sin(t * 15 + i) * 0.3 + s.vy * 0.03));

    this.shadow.position.set(s.x, 0.06, 0);
    this.shadow.scale.setScalar(Math.max(0.5, 1.15 - (s.y - HOVER_Y) * 0.2));
    this.bubble.visible = s.shield || s.safe;
    this.bubble.material.opacity = s.safe ? 0.14 + Math.sin(t * 22) * 0.1 : 0.24;
    this.magnetRing.visible = s.magnet;
    this.magnetRing.scale.setScalar(1 + Math.sin(t * 9) * 0.12);

    this.rivals.forEach((r, i) => {
      const b = s.rivals[i];
      const z = b ? s.dist - b.dist : 0;
      // Hidden once level with the camera, or beyond the haze
      r.group.visible = !!b && z < 5 && z > -VIEW;
      if (!r.group.visible) return;
      r.group.position.set(b.x, b.y + Math.sin(t * 4 + i * 2) * 0.05, z);
      r.body.rotation.set(b.out ? -0.5 : Math.max(-0.3, Math.min(0.35, b.vy * 0.025)), -b.lean * 0.25, b.out ? 2.6 : -b.lean * 0.42);
      r.rider.rotation.set(-b.vy * 0.018 + Math.sin(t * 2 + i) * 0.02, -b.lean * 0.2, b.lean * 0.24 + Math.sin(t * 1.6 + i * 3) * 0.025);
      r.rider.scale.y += ((b.ducking ? 0.5 : 1) - r.rider.scale.y) * Math.min(1, dt * 22);
    });

    for (const o of s.obstacles) {
      const u = o.mesh.userData;
      let x = o.lane * LANE_W;
      let going = 0;
      if (o.from) {
        // Animals wander in from the side and are settled in their lane with over a second to spare
        const settle = Math.max(26, s.speed * 1.15);
        const k = Math.max(0, Math.min(1, (o.s - s.dist - settle) / 34));
        x += o.from * k * k * (3 - 2 * k);
        going = k > 0.02 && k < 0.98 ? 1 : 0;
        const heading = going ? -Math.sign(o.from) * 1.2 : u.facing;
        o.mesh.rotation.y += (heading - o.mesh.rotation.y) * Math.min(1, dt * 5);
      }
      if (u.animate) {
        // Stride length sets the leg speed, so feet do not skate
        const step = u.lastX === undefined ? 0 : Math.abs(x - u.lastX);
        u.lastX = x;
        u.stride = (u.stride || 0) + Math.min(step / (o.kind === 'cow' ? 1.5 : 1.15), dt * 3.4);
        u.gait = (u.gait || 0) + (going - (u.gait || 0)) * Math.min(1, dt * 6);
        u.animate(t, u.gait, u.stride);
      }
      // Engines tick over while they wait
      const shake = u.engine ? Math.sin(t * 47 + o.s) * 0.006 * u.engine : 0;
      if (u.engine) o.mesh.rotation.z = Math.sin(t * 2.3 + o.s) * 0.004 + shake * 0.5;
      o.mesh.position.set(x, shake, s.dist - o.s);
      o.mesh.visible = true;
    }

    if (LIGHT) this._groundShade(s);
    let n = 0;
    const d = this.dummy;
    for (const m of s.momos) {
      if (n >= MAX_MOMOS) break;
      d.position.set(m.x, m.y + Math.sin(t * 4 + m.s) * 0.06, m.z);
      d.rotation.set(0.55, t * 1.6 + m.s * 0.15, 0); // tipped forward to show the pleats
      d.updateMatrix();
      for (const mesh of this.momoMeshes) mesh.setMatrixAt(n, d.matrix);
      n++;
    }
    for (const mesh of this.momoMeshes) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }

    this.letterTiles.forEach((tile, i) => {
      tile.visible = s.letter?.index === i;
      if (!tile.visible) return;
      tile.position.set(s.letter.lane * LANE_W, 1.5 + Math.sin(t * 3) * 0.12, s.dist - s.letter.s);
      tile.rotation.y = Math.sin(t * 2) * 0.45;
    });

    for (const g of Object.values(this.powerMeshes)) g.visible = false;
    if (s.power) {
      const g = this.powerMeshes[s.power.type];
      g.visible = true;
      g.position.set(s.power.lane * LANE_W, 1.35 + Math.sin(t * 3) * 0.12, s.dist - s.power.s);
      g.rotation.y = Math.sin(t * 2.4) * 0.7;
    }

    if (s.turbo && !s.paused) this.burst(s.x + (Math.random() - 0.5) * 1.6, s.y, 0.9, 1, 0xff9f1c, 2.5);
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.mesh.visible = p.life > 0;
      p.v.y -= 9 * dt;
      p.mesh.position.addScaledVector(p.v, dt);
      p.mesh.position.z += moved * 0.5;
      p.mesh.material.opacity = Math.max(0, p.life / p.max);
    }

    const rush = s.turbo ? 0.55 : Math.max(0, (s.speed - 24) / 40);
    this.streakMat.opacity += (rush - this.streakMat.opacity) * Math.min(1, dt * 5);
    for (const m of this.streaks) {
      m.position.z += moved * 1.6;
      if (m.position.z > 8) m.position.z -= 60;
    }

    // Camera follows loosely, widening with speed
    const c = this.camera;
    const fov = this.baseFov + (s.turbo ? 13 : Math.max(0, s.speed - 14) * 0.3);
    c.fov += (fov - c.fov) * Math.min(1, dt * 4);
    c.updateProjectionMatrix();
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const j = this.shake * this.shake;
    // Trails the carpet a little, so lane changes sweep instead of snapping
    this.camX = (this.camX ?? s.x) + (s.x - (this.camX ?? s.x)) * (1 - Math.exp(-dt * 10));
    c.position.set(
      this.camX * 0.68 + (Math.random() - 0.5) * j,
      (this.portrait ? 5.4 : 4.3) + (s.y - HOVER_Y) * 0.22 + (Math.random() - 0.5) * j,
      this.portrait ? 9 : 7
    );
    // On the menu, look lower so the rider sits above the mission list
    const drop = s.menu ? (this.portrait ? 7.5 : 5) : 0;
    this.aim = (this.aim ?? drop) + (drop - (this.aim ?? drop)) * Math.min(1, dt * 4);
    c.position.z += this.aim * 0.35;
    c.lookAt(this.camX * 0.8, (this.portrait ? 1.4 : 1.7) - this.aim, -9);
    // Bank gently into turns
    this.roll = (this.roll || 0) + (s.lean * 0.028 - (this.roll || 0)) * Math.min(1, dt * 5);
    c.rotateZ(-this.roll);
    this.sky.position.copy(c.position);
    const streak = s.paused ? 0 : s.turbo ? 0.11 : Math.max(0, s.speed - 10) * 0.0028;
    this.rush = (this.rush || 0) + (streak - (this.rush || 0)) * Math.min(1, dt * 4);
    this.lens.render(this.scene, c, t, this.rush);
  }
}
