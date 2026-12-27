// The camera: turns the raw picture into a photographic one on the graphics chip (GLSL).
// Contact shading, glow, distance softness, speed blur and film colour.
import * as THREE from 'three';

const LENS_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const SHADE_FRAGMENT = `
  varying vec2 vUv;
  uniform sampler2D tDepth;
  uniform vec2 uTexel, uPlanes, uView;
  float depthAt(vec2 uv) {
    float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
    return 2.0 * uPlanes.x * uPlanes.y / (uPlanes.y + uPlanes.x - z * (uPlanes.y - uPlanes.x));
  }
  // Snapped to whole pixels: reading between them bends flat ground into stripes
  vec3 placeAt(vec2 at) { vec2 uv = (floor(at / uTexel + 0.25) + 0.5) * uTexel; float d = depthAt(uv); return vec3((uv * 2.0 - 1.0) * uView * d, -d); }
  void main() {
    vec3 p = placeAt(vUv);
    if (-p.z > 90.0) { gl_FragColor = vec4(1.0); return; }
    // Surface direction from the nearer neighbour on each side, which keeps edges clean
    vec3 r = placeAt(vUv + vec2(uTexel.x, 0.0)) - p, l = p - placeAt(vUv - vec2(uTexel.x, 0.0));
    vec3 u = placeAt(vUv + vec2(0.0, uTexel.y)) - p, d = p - placeAt(vUv - vec2(0.0, uTexel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318;
    float dark = 0.0;
    for (int i = 0; i < 14; i++) {
      float k = (float(i) + 0.5) / 14.0;
      float a = spin + float(i) * 2.399963;
      float reach = mix(0.12, 1.15, k * k);
      vec2 off = vec2(cos(a), sin(a)) * reach / (uView * -p.z) * 0.5;
      off = clamp(off, -0.12, 0.12);
      vec2 at = vUv + off;
      if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) continue; // nothing is known beyond the picture
      vec3 v = placeAt(at) - p;
      float len2 = dot(v, v);
      dark += max(0.0, dot(v, n) - 0.02 - 0.0025 * -p.z) / (len2 + 0.05) * smoothstep(2.6, 0.2, len2);
    }
    float light = pow(clamp(1.0 - dark * 0.16, 0.0, 1.0), 1.5);
    gl_FragColor = vec4(mix(light, 1.0, smoothstep(55.0, 90.0, -p.z)), 0.0, 0.0, 1.0);
  }`;

// Averages the spin pattern away without crossing depth edges
const SMOOTH_FRAGMENT = `
  varying vec2 vUv;
  uniform sampler2D tShade, tDepth;
  uniform vec2 uTexel, uPlanes;
  float depthAt(vec2 uv) {
    float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
    return 2.0 * uPlanes.x * uPlanes.y / (uPlanes.y + uPlanes.x - z * (uPlanes.y - uPlanes.x));
  }
  void main() {
    float d = depthAt(vUv), sum = 0.0, total = 0.0;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
      vec2 at = vUv + vec2(float(x), float(y)) * uTexel;
      float w = exp(-abs(depthAt(at) - d) * 6.0 / (0.3 + d * 0.06));
      sum += texture2D(tShade, at).r * w; total += w;
    }
    gl_FragColor = vec4(sum / total);
  }`;

const BLUR_FRAGMENT = `
  varying vec2 vUv;
  uniform sampler2D tSource;
  uniform vec2 uTexel;
  uniform float uCap;
  vec3 tap(vec2 o) { return min(texture2D(tSource, vUv + o * uTexel).rgb, vec3(uCap)); }
  void main() {
    vec3 c = tap(vec2(0.0)) * 4.0;
    c += tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0));
    c += (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0)));
    gl_FragColor = vec4(c / 12.0, 1.0);
  }`;

const FILM_FRAGMENT = `
  varying vec2 vUv;
  uniform sampler2D tScene, tShade, tDepth, tSoft, tGlow, tHalo;
  uniform vec2 uPlanes;
  uniform float uTime, uRush, uShade, uAspect;
  float depthAt(vec2 uv) {
    float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
    return 2.0 * uPlanes.x * uPlanes.y / (uPlanes.y + uPlanes.x - z * (uPlanes.y - uPlanes.x));
  }
  void main() {
    // Speed blur streams outwards from the end of the road; the middle stays sharp to play by
    vec2 from = vUv - vec2(0.5, 0.56);
    float edge = smoothstep(0.24, 0.75, length(from * vec2(min(uAspect, 1.4), 1.0)));
    vec3 c = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      vec2 at = vUv - from * edge * uRush * (float(i) / 6.0);
      c += texture2D(tScene, at).rgb * mix(1.0, texture2D(tShade, at).r, uShade);
    }
    c /= 6.0;
    // Far things soften as through a real lens; the sky and hills stay crisp
    float d = depthAt(vUv);
    c = mix(c, texture2D(tSoft, vUv).rgb, smoothstep(55.0, 120.0, d) * (1.0 - smoothstep(125.0, 150.0, d)) * 0.7);
    // Light spilling from bright surfaces
    vec3 glow = texture2D(tGlow, vUv).rgb * 0.55 + texture2D(tHalo, vUv).rgb * 0.45;
    c = mix(c, glow, 0.07) + max(glow - 0.75, 0.0) * 0.22;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    // Film grade: cool shadows, warm highlights, gentle contrast
    vec3 g = clamp(gl_FragColor.rgb, 0.0, 1.0);
    float lum = dot(g, vec3(0.2126, 0.7152, 0.0722));
    g *= mix(vec3(0.93, 0.985, 1.08), vec3(1.045, 1.0, 0.94), smoothstep(0.02, 0.55, lum));
    g = mix(vec3(lum), g, 0.9);
    g = mix(g, g * g * (3.0 - 2.0 * g), 0.22);
    g *= 1.0 - 0.3 * smoothstep(0.35, 1.0, length((vUv - 0.5) * vec2(1.05, 1.15)));
    gl_FragColor = vec4(g, 1.0);
    #include <colorspace_fragment>
    float grain = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
    gl_FragColor.rgb += (grain - 0.5) * 0.022;
  }`;

export class Lens {
  constructor(renderer, wanted = true) {
    this.renderer = renderer;
    // Older phones cannot draw to high-range targets: they keep the plain picture
    this.on = wanted && renderer.capabilities.isWebGL2 && Boolean(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));
    this.shading = true;
    if (!this.on) return;
    const target = (extra = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...extra });
    this.picture = target({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.shadeRaw = target({ type: THREE.UnsignedByteType });
    this.shade = target({ type: THREE.UnsignedByteType });
    this.blurs = [0, 1, 2, 3, 4].map(() => target());
    const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
      vertexShader: LENS_VERTEX, fragmentShader, depthTest: false, depthWrite: false,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
    });
    const depth = this.picture.depthTexture;
    this.planes = new THREE.Vector2();
    this.shadePass = pass(SHADE_FRAGMENT, { tDepth: depth, uTexel: new THREE.Vector2(), uPlanes: this.planes, uView: new THREE.Vector2() });
    this.smoothPass = pass(SMOOTH_FRAGMENT, { tShade: this.shadeRaw.texture, tDepth: depth, uTexel: new THREE.Vector2(), uPlanes: this.planes });
    this.blurPass = pass(BLUR_FRAGMENT, { tSource: null, uTexel: new THREE.Vector2(), uCap: 8 });
    this.filmPass = pass(FILM_FRAGMENT, {
      tScene: this.picture.texture, tShade: this.shade.texture, tDepth: depth, tSoft: this.blurs[0].texture, tGlow: this.blurs[2].texture, tHalo: this.blurs[4].texture,
      uPlanes: this.planes, uTime: 0, uRush: 0, uShade: 1, uAspect: 1,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.filmPass);
    this.quad.frustumCulled = false;
    this.stage = new THREE.Scene();
    this.stage.add(this.quad);
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  resize() {
    if (!this.on) return;
    const { x: w, y: h } = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.picture.setSize(w, h);
    const half = [Math.ceil(w / 2), Math.ceil(h / 2)];
    this.shadeRaw.setSize(...half);
    this.shade.setSize(...half);
    this.blurs.forEach((b, i) => b.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    this.filmPass.uniforms.uAspect.value = w / h;
  }

  _run(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.stage, this.eye);
  }

  // rush: how strongly the edges streak, 0 when standing still
  render(scene, camera, time, rush) {
    const { renderer } = this;
    if (!this.on) {
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(this.picture);
    renderer.render(scene, camera);
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    this.planes.set(camera.near, camera.far);
    if (this.shading) {
      const tall = Math.tan((camera.fov * Math.PI) / 360);
      this.shadePass.uniforms.uView.value.set(tall * camera.aspect, tall);
      this.shadePass.uniforms.uTexel.value.set(1 / this.picture.width, 1 / this.picture.height);
      this._run(this.shadePass, this.shadeRaw);
      this.smoothPass.uniforms.uTexel.value.set(1 / this.shade.width, 1 / this.shade.height);
      this._run(this.smoothPass, this.shade);
    }
    let from = this.picture;
    for (const to of this.blurs) {
      this.blurPass.uniforms.tSource.value = from.texture;
      this.blurPass.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
      this._run(this.blurPass, to);
      from = to;
    }
    const u = this.filmPass.uniforms;
    u.uTime.value = time;
    u.uRush.value = rush;
    u.uShade.value = this.shading ? 1 : 0;
    this._run(this.filmPass, null);
    renderer.shadowMap.autoUpdate = shadows;
  }
}
