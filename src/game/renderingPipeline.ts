import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { GraphicsSettings, TimeOfDay } from './types';

/**
 * Generates a true floating-point equirectangular HDR environment map
 * (sun disk radiance > 16, Rayleigh/Mie atmospheric gradient, warm horizon bounce)
 * and prefilters it via PMREMGenerator.fromEquirectangular() with zero external network fetches.
 */
export function buildProceduralHdriEnv(
  renderer: THREE.WebGLRenderer,
  tod: TimeOfDay
): THREE.Texture {
  const width = 128;
  const height = 64;
  const data = new Float32Array(width * height * 4);

  const sunDir =
    tod === 'noon'
      ? new THREE.Vector3(0.32, 0.82, -0.46).normalize()
      : tod === 'night'
      ? new THREE.Vector3(0.42, 0.26, -0.86).normalize()
      : new THREE.Vector3(0.68, 0.22, -0.7).normalize();

  const zenith =
    tod === 'noon'
      ? [0.16, 0.56, 1.45]
      : tod === 'night'
      ? [0.02, 0.04, 0.14]
      : [0.14, 0.34, 0.82];
  const horizon =
    tod === 'noon'
      ? [0.95, 1.15, 1.38]
      : tod === 'night'
      ? [0.22, 0.12, 0.36]
      : [1.65, 0.88, 0.56];
  const ground =
    tod === 'noon'
      ? [0.34, 0.3, 0.26]
      : tod === 'night'
      ? [0.05, 0.03, 0.08]
      : [0.32, 0.2, 0.15];
  const sunCol =
    tod === 'noon'
      ? [22.0, 21.0, 19.0]
      : tod === 'night'
      ? [4.5, 5.8, 9.5]
      : [20.5, 12.8, 7.2];

  const dir = new THREE.Vector3();
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = u * Math.PI * 2;
      dir.set(-Math.cos(theta) * sinPhi, cosPhi, Math.sin(theta) * sinPhi);

      let r = 0;
      let g = 0;
      let b = 0;
      if (dir.y >= 0) {
        const t = Math.pow(dir.y, 0.58);
        r = horizon[0] * (1 - t) + zenith[0] * t;
        g = horizon[1] * (1 - t) + zenith[1] * t;
        b = horizon[2] * (1 - t) + zenith[2] * t;
      } else {
        const t = Math.min(1, Math.abs(dir.y) * 2.2);
        r = horizon[0] * 0.45 * (1 - t) + ground[0] * t;
        g = horizon[1] * 0.45 * (1 - t) + ground[1] * t;
        b = horizon[2] * 0.45 * (1 - t) + ground[2] * t;
      }

      const sd = Math.max(0, dir.dot(sunDir));
      const halo = Math.pow(sd, 12) * 1.4;
      const disk = Math.pow(sd, 180) * 1.0;
      r += sunCol[0] * disk + horizon[0] * halo * 0.5;
      g += sunCol[1] * disk + horizon[1] * halo * 0.4;
      b += sunCol[2] * disk + horizon[2] * halo * 0.35;

      // Subtle neon rim glow on opposite side for Vice Night reflections
      if (tod === 'night') {
        const neonDot = Math.max(0, -dir.x * 0.7 - dir.z * 0.5) * (1 - Math.abs(dir.y));
        r += neonDot * 0.9;
        g += neonDot * 0.14;
        b += neonDot * 0.65;
      }

      const o = (y * width + x) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 1.0;
    }
  }

  const equirect = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.LinearSRGBColorSpace;
  equirect.minFilter = THREE.LinearFilter;
  equirect.magFilter = THREE.LinearFilter;
  equirect.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTex = pmrem.fromEquirectangular(equirect).texture;
  equirect.dispose();
  pmrem.dispose();
  return envTex;
}

/**
 * Full-screen raymarched 3D FBM cumulus cloud sky shader (Beer's law + dual-lobe Henyey-Greenstein phase).
 * Rendered into a half-resolution render target on real GPUs and composited onto the sky dome.
 */
function createCloudRaymarchMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#1f518f') },
      uMidColor: { value: new THREE.Color('#d9938e') },
      uHorizonColor: { value: new THREE.Color('#f9dbb9') },
      uSunDir: { value: new THREE.Vector3(0.68, 0.22, -0.7).normalize() },
      uSunColor: { value: new THREE.Color('#fff3d1') },
      uTime: { value: 0 },
      uSteps: { value: 14 },
      uCloudOpacity: { value: 0.92 },
      uCamRight: { value: new THREE.Vector3(1, 0, 0) },
      uCamUp: { value: new THREE.Vector3(0, 1, 0) },
      uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
      uTanHalfFov: { value: 0.55 },
      uAspect: { value: 1.77 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform int uSteps;
      uniform float uCloudOpacity;
      uniform vec3 uCamRight;
      uniform vec3 uCamUp;
      uniform vec3 uCamFwd;
      uniform float uTanHalfFov;
      uniform float uAspect;
      varying vec2 vUv;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float vnoise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise3(p);
          p = p * 2.04 + vec3(11.3, 4.7, 7.1);
          a *= 0.5;
        }
        return v;
      }
      float hgPhase(float cosTheta, float g) {
        float g2 = g * g;
        return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.001, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
      }
      float dualLobePhase(float cosTheta) {
        return mix(hgPhase(cosTheta, 0.72), hgPhase(cosTheta, -0.28), 0.35);
      }
      float cloudDensity(vec3 p, float heightFrac) {
        vec3 q = p * 0.00145 + vec3(uTime * 0.012, 0.0, uTime * 0.006);
        float n = fbm3(q);
        float profile = smoothstep(0.0, 0.22, heightFrac) * (1.0 - smoothstep(0.65, 1.0, heightFrac));
        float d = (n - 0.44) * 2.4 * profile;
        return max(0.0, d);
      }

      void main() {
        vec2 ndc = vUv * 2.0 - 1.0;
        vec3 dir = normalize(uCamFwd + uCamRight * (ndc.x * uAspect * uTanHalfFov) + uCamUp * (ndc.y * uTanHalfFov));
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.26, h));
        sky = mix(sky, uTopColor, smoothstep(0.22, 0.85, h));

        vec3 sunD = normalize(uSunDir);
        float cosTheta = dot(dir, sunD);
        float sunDot = max(cosTheta, 0.0);
        sky += uSunColor * pow(sunDot, 16.0) * 0.48;
        sky += uSunColor * pow(sunDot, 240.0) * 2.4;

        // 3D Volumetric Cumulus Raymarch between slab y=160..420
        if (dir.y > 0.035 && uCloudOpacity > 0.01) {
          float yMin = 160.0;
          float yMax = 420.0;
          float t0 = yMin / dir.y;
          float t1 = min(yMax / dir.y, 2600.0);
          float dt = (t1 - t0) / float(uSteps);
          float transmittance = 1.0;
          vec3 scattered = vec3(0.0);
          float phase = 0.6 + dualLobePhase(cosTheta) * 1.45;

          for (int i = 0; i < 22; i++) {
            if (i >= uSteps) break;
            float t = t0 + (float(i) + 0.5) * dt;
            vec3 pos = dir * t;
            float hf = clamp((pos.y - yMin) / (yMax - yMin), 0.0, 1.0);
            float dens = cloudDensity(pos, hf);
            if (dens > 0.008) {
              // Single directional sun sample for Beer's-law self-shadowing
              float sunDens = cloudDensity(pos + sunD * 85.0, clamp(hf + 0.22, 0.0, 1.0));
              float lightEnergy = exp(-sunDens * 2.35);
              vec3 amb = mix(uMidColor * 0.72, uTopColor * 1.15, hf);
              vec3 direct = uSunColor * lightEnergy * phase * 1.18;
              vec3 stepLight = amb * 0.62 + direct;
              float stepAlpha = 1.0 - exp(-dens * dt * 0.0155);
              scattered += transmittance * stepLight * stepAlpha;
              transmittance *= (1.0 - stepAlpha);
              if (transmittance < 0.04) break;
            }
          }
          float horizonFade = smoothstep(0.035, 0.2, dir.y) * uCloudOpacity;
          sky = mix(sky, scattered + sky * transmittance, horizonFade);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Half-resolution Froxel-style Volumetric Fog & Sun Shafts Shader with temporal reprojection blend.
 */
function createVolumetricFogShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tPrev: { value: null },
      uReproject: { value: 0.78 },
      uTime: { value: 0 },
      uSunScreen: { value: new THREE.Vector2(0.7, 0.75) },
      uSunVis: { value: 0.8 },
      uFogColor: { value: new THREE.Color('#f7c692') },
      uSunColor: { value: new THREE.Color('#fff0c8') },
      uIntensity: { value: 0.42 },
      uAspect: { value: 1.77 },
      uCamYaw: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tPrev;
      uniform float uReproject;
      uniform float uTime;
      uniform vec2 uSunScreen;
      uniform float uSunVis;
      uniform vec3 uFogColor;
      uniform vec3 uSunColor;
      uniform float uIntensity;
      uniform float uAspect;
      uniform float uCamYaw;
      uniform vec3 uCamPos;
      varying vec2 vUv;

      float h2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float n2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          s += a * n2(p);
          p *= 2.07;
          a *= 0.5;
        }
        return s;
      }

      void main() {
        // Height-based atmospheric mist near horizon & road
        float heightMist = exp(-max(0.0, vUv.y - 0.14) * 3.8);
        vec2 driftUv = vec2(vUv.x * 2.4 + uCamYaw * 0.4 + uTime * 0.025, vUv.y * 2.0);
        float fbmFog = fbm(driftUv + uCamPos.xz * 0.002);

        // Henyey-Greenstein radial sun shaft scattering
        vec2 delta = (vUv - uSunScreen);
        delta.x *= uAspect;
        float dist = length(delta);
        float cosTheta = clamp(1.0 - dist * 0.85, -1.0, 1.0);
        float g = 0.68;
        float hg = (1.0 - g * g) / (4.0 * 3.14159 * pow(max(0.04, 1.0 + g * g - 2.0 * g * cosTheta), 1.5));

        // 8-step radial raymarch along view-to-sun ray for crisp shafts
        float shaft = 0.0;
        vec2 dir = (uSunScreen - vUv) * 0.125;
        vec2 sp = vUv;
        for (int i = 0; i < 8; i++) {
          sp += dir;
          float s = fbm(sp * 3.5 + vec2(uTime * 0.02, -uTime * 0.01));
          shaft += smoothstep(0.32, 0.82, s) * (1.0 - float(i) / 8.0);
        }
        shaft *= (0.14 * max(0.0, uSunVis) * clamp(hg * 0.9, 0.0, 2.2));

        vec3 cur = uFogColor * heightMist * (0.28 + 0.45 * fbmFog) * uIntensity + uSunColor * shaft * uIntensity;
        float alpha = clamp((heightMist * (0.12 + 0.18 * fbmFog) + shaft * 0.4) * uIntensity, 0.0, 0.42);

        vec4 prev = texture2D(tPrev, vUv);
        vec4 outCol = mix(vec4(cur, alpha), prev, uReproject);
        gl_FragColor = outCol;
      }
    `,
  });
}

/** Final ACES Filmic Color Grading Pass (exposure, saturation/vibrance, warm-shadow / cool-highlight split-tone, vignette, film grain). */
const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    tFog: { value: null },
    uFogEnabled: { value: 1.0 },
    uGradingEnabled: { value: 1.0 },
    uExposure: { value: 1.08 },
    uSaturation: { value: 1.12 },
    uVibrance: { value: 0.18 },
    uTime: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tFog;
    uniform float uFogEnabled;
    uniform float uGradingEnabled;
    uniform float uExposure;
    uniform float uSaturation;
    uniform float uVibrance;
    uniform float uTime;
    varying vec2 vUv;

    vec3 acesFilm(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    float hashGrain(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 3.17) * 43758.5453);
    }

    void main() {
      vec3 hdr = texture2D(tDiffuse, vUv).rgb;

      // Composite half-res froxel volumetric fog & sun shafts
      if (uFogEnabled > 0.5) {
        vec4 fog = texture2D(tFog, vUv);
        hdr += fog.rgb;
      }

      // Exposure + ACES filmic tone map
      vec3 col = acesFilm(max(vec3(0.0), hdr * uExposure));

      if (uGradingEnabled > 0.5) {
        // Warm shadows / cool highlights split-tone
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 warmShadow = vec3(1.03, 0.99, 0.94);
        vec3 coolHigh = vec3(0.96, 0.99, 1.04);
        col *= mix(warmShadow, coolHigh, smoothstep(0.18, 0.85, luma));

        // Saturation + subtle vibrance boost
        float maxC = max(col.r, max(col.g, col.b));
        float minC = min(col.r, min(col.g, col.b));
        float sat = maxC - minC;
        float vibBoost = uSaturation + (1.0 - sat) * uVibrance;
        col = mix(vec3(luma), col, vibBoost);

        // Soft edge vignette
        vec2 vd = vUv - 0.5;
        float vig = 1.0 - dot(vd, vd) * 0.42;
        col *= clamp(vig, 0.72, 1.0);

        // Fine animated cinematic film grain
        float grain = (hashGrain(vUv * 1280.0) - 0.5) * 0.014;
        col += grain;
      }

      // Linear -> sRGB encoding
      col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class RenderingPipeline {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private width: number;
  private height: number;

  // Post-processing
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private renderTarget: THREE.WebGLRenderTarget | null = null;

  // Half-res raymarched clouds
  private cloudRT: THREE.WebGLRenderTarget | null = null;
  private cloudScene = new THREE.Scene();
  private cloudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private cloudMat: THREE.ShaderMaterial;
  private skyQuadMesh: THREE.Mesh;

  // Half-res volumetric fog ping-pong temporal reprojection
  private fogRTA: THREE.WebGLRenderTarget | null = null;
  private fogRTB: THREE.WebGLRenderTarget | null = null;
  private fogFlip = false;
  private fogScene = new THREE.Scene();
  private fogMat: THREE.ShaderMaterial;

  // Planar wet-ground reflection + wet-film puddle overlay
  private reflector: Reflector | null = null;
  private wetOverlay: THREE.Mesh;
  private wetOverlayMat: THREE.ShaderMaterial;

  // Environment IBL cache
  private currentEnv: THREE.Texture | null = null;

  public settings: GraphicsSettings = {
    planarReflections: true,
    volumetricFog: true,
    raymarchedClouds: true,
    bloom: true,
    colorGrading: true,
    rain: false,
    wetness: 0.58,
    exposure: 1.08,
  };

  private sunDir = new THREE.Vector3(0.68, 0.22, -0.7).normalize();
  private _fwd = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _up = new THREE.Vector3();
  private _sunWorld = new THREE.Vector3();
  private _sunProj = new THREE.Vector3();

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    isSoftwareGl: boolean,
    width: number,
    height: number
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;
    this.width = width;
    this.height = height;

    // 1. Half-resolution raymarched cloud sky quad (background composite)
    this.cloudMat = createCloudRaymarchMaterial();
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const cloudQuad = new THREE.Mesh(quadGeo, this.cloudMat);
    this.cloudScene.add(cloudQuad);

    this.skyQuadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({ depthWrite: false, depthTest: false })
    );
    this.skyQuadMesh.frustumCulled = false;

    // 2. Volumetric fog half-res raymarch + temporal reprojection
    this.fogMat = createVolumetricFogShader();
    const fogQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fogMat);
    this.fogScene.add(fogQuad);

    // 3. Planar wet-ground reflection strip on Ocean Drive
    if (!isSoftwareGl) {
      const refGeo = new THREE.PlaneGeometry(16, 230);
      this.reflector = new Reflector(refGeo, {
        clipBias: 0.004,
        textureWidth: Math.max(256, Math.floor(width * 0.5)),
        textureHeight: Math.max(256, Math.floor(height * 0.5)),
        color: 0x8ea0b2,
      });
      this.reflector.rotation.x = -Math.PI / 2;
      this.reflector.position.set(0, 0.036, 0);
      const refMat = this.reflector.material as THREE.ShaderMaterial;
      if (refMat) {
        refMat.transparent = true;
        refMat.opacity = 0.24;
      }
      this.scene.add(this.reflector);
    }

    // Roughness-modulated wet-film puddle overlay shader (distance fade + grazing Fresnel sheen)
    this.wetOverlayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: {
        uWetness: { value: this.settings.wetness },
        uSkyTint: { value: new THREE.Color('#f7c692') },
        uTime: { value: 0 },
        uRain: { value: 0 },
        uCamPos: { value: new THREE.Vector3() },
      },
      vertexShader: `
        varying vec3 vWorld;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uWetness;
        uniform vec3 uSkyTint;
        uniform float uTime;
        uniform float uRain;
        uniform vec3 uCamPos;
        varying vec3 vWorld;
        varying vec2 vUv;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1,0)), f.x), mix(hash2(i + vec2(0,1)), hash2(i + vec2(1,1)), f.x), f.y);
        }
        void main() {
          float dist = length(vWorld.xz - uCamPos.xz);
          float distFade = 1.0 - smoothstep(28.0, 140.0, dist);
          float puddleN = vnoise(vWorld.xz * 0.14) * 0.65 + vnoise(vWorld.xz * 0.42) * 0.35;
          float puddle = smoothstep(0.56 - uWetness * 0.28, 0.72 - uWetness * 0.18, puddleN);
          vec3 viewDir = normalize(uCamPos - vWorld);
          float fresnel = pow(1.0 - max(0.0, viewDir.y), 3.2);
          float ripple = uRain > 0.5 ? sin(length(fract(vWorld.xz * 0.8) - 0.5) * 42.0 - uTime * 16.0) * 0.05 * puddle : 0.0;
          float alpha = clamp((puddle * 0.22 + fresnel * 0.12) * uWetness * distFade, 0.0, 0.3);
          if (alpha < 0.01) discard;
          vec3 col = mix(vec3(0.08, 0.1, 0.14), uSkyTint * 1.05, clamp(fresnel * 1.05 + 0.12 + ripple, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.wetOverlay = new THREE.Mesh(new THREE.PlaneGeometry(16, 230), this.wetOverlayMat);
    this.wetOverlay.rotation.x = -Math.PI / 2;
    this.wetOverlay.position.set(0, 0.039, 0);
    this.scene.add(this.wetOverlay);

    // 4. Real-GPU post-processing composer (HalfFloat HDR + UnrealBloom + ColorGrading)
    if (!isSoftwareGl) {
      const halfW = Math.max(160, Math.floor(width * 0.5));
      const halfH = Math.max(90, Math.floor(height * 0.5));

      this.cloudRT = new THREE.WebGLRenderTarget(halfW, halfH, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
      this.fogRTA = new THREE.WebGLRenderTarget(halfW, halfH, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
      this.fogRTB = new THREE.WebGLRenderTarget(halfW, halfH, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });

      this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
        samples: 0,
      });

      this.composer = new EffectComposer(renderer, this.renderTarget);
      this.composer.addPass(new RenderPass(scene, camera));

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(halfW, halfH),
        0.42, // subtle cinematic glow
        0.55, // radius
        1.15  // threshold (only emissive lights, neon, muzzle flash, tracers bleed!)
      );
      this.composer.addPass(this.bloomPass);

      this.gradePass = new ShaderPass(ColorGradingShader);
      this.composer.addPass(this.gradePass);
    }

    this.applySettings(this.settings);
    this.updateEnvironment('golden');
  }

  public updateEnvironment(tod: TimeOfDay): void {
    const nextEnv = buildProceduralHdriEnv(this.renderer, tod);
    if (this.currentEnv) this.currentEnv.dispose();
    this.currentEnv = nextEnv;
    this.scene.environment = nextEnv;

    if (tod === 'golden') {
      this.cloudMat.uniforms.uTopColor.value.set('#1f518f');
      this.cloudMat.uniforms.uMidColor.value.set('#d9938e');
      this.cloudMat.uniforms.uHorizonColor.value.set('#f9dbb9');
      this.cloudMat.uniforms.uSunColor.value.set('#fff3d1');
      this.sunDir.set(0.68, 0.22, -0.7).normalize();
      this.fogMat.uniforms.uFogColor.value.set('#f5be92');
      this.fogMat.uniforms.uSunColor.value.set('#ffebc0');
      this.fogMat.uniforms.uIntensity.value = 0.44;
      this.wetOverlayMat.uniforms.uSkyTint.value.set('#f9c89d');
      this.cloudMat.uniforms.uSteps.value = 14;
    } else if (tod === 'noon') {
      this.cloudMat.uniforms.uTopColor.value.set('#1f6fd4');
      this.cloudMat.uniforms.uMidColor.value.set('#6cb3f2');
      this.cloudMat.uniforms.uHorizonColor.value.set('#c7e6fa');
      this.cloudMat.uniforms.uSunColor.value.set('#ffffff');
      this.sunDir.set(0.32, 0.82, -0.46).normalize();
      this.fogMat.uniforms.uFogColor.value.set('#bedef6');
      this.fogMat.uniforms.uSunColor.value.set('#fffaf0');
      this.fogMat.uniforms.uIntensity.value = 0.26;
      this.wetOverlayMat.uniforms.uSkyTint.value.set('#cfe8ff');
      this.cloudMat.uniforms.uSteps.value = 16;
    } else {
      this.cloudMat.uniforms.uTopColor.value.set('#050918');
      this.cloudMat.uniforms.uMidColor.value.set('#121a3d');
      this.cloudMat.uniforms.uHorizonColor.value.set('#2b204d');
      this.cloudMat.uniforms.uSunColor.value.set('#a8c5ff');
      this.sunDir.set(0.42, 0.26, -0.86).normalize();
      this.fogMat.uniforms.uFogColor.value.set('#1c1836');
      this.fogMat.uniforms.uSunColor.value.set('#9ab8ff');
      this.fogMat.uniforms.uIntensity.value = 0.36;
      this.wetOverlayMat.uniforms.uSkyTint.value.set('#f472b6');
      this.cloudMat.uniforms.uSteps.value = 10;
    }
    this.cloudMat.uniforms.uSunDir.value.copy(this.sunDir);
  }

  public applySettings(next: GraphicsSettings): void {
    this.settings = { ...next };
    if (this.reflector) {
      this.reflector.visible = next.planarReflections;
      const mat = this.reflector.material as THREE.ShaderMaterial;
      if (mat) mat.opacity = 0.12 + next.wetness * 0.28;
    }
    this.wetOverlay.visible = next.wetness > 0.04;
    this.wetOverlayMat.uniforms.uWetness.value = next.wetness;
    this.wetOverlayMat.uniforms.uRain.value = next.rain ? 1.0 : 0.0;
    if (this.bloomPass) {
      this.bloomPass.enabled = next.bloom;
    }
    if (this.gradePass) {
      this.gradePass.uniforms.uFogEnabled.value = next.volumetricFog ? 1.0 : 0.0;
      this.gradePass.uniforms.uGradingEnabled.value = next.colorGrading ? 1.0 : 0.0;
      this.gradePass.uniforms.uExposure.value = next.exposure;
    }
    this.renderer.toneMappingExposure = next.exposure;
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(240, height);
    const halfW = Math.max(160, Math.floor(this.width * 0.5));
    const halfH = Math.max(90, Math.floor(this.height * 0.5));
    this.composer?.setSize(this.width, this.height);
    this.bloomPass?.resolution.set(halfW, halfH);
    this.cloudRT?.setSize(halfW, halfH);
    this.fogRTA?.setSize(halfW, halfH);
    this.fogRTB?.setSize(halfW, halfH);
  }

  public render(simTime: number): void {
    this.wetOverlayMat.uniforms.uTime.value = simTime;
    this.wetOverlayMat.uniforms.uCamPos.value.copy(this.camera.position);

    // Fallback clean single-pass render on software WebGL (keeps HDRI IBL, FogExp2, ACES, wet film)
    if (this.isSoftwareGl || !this.composer || !this.cloudRT || !this.fogRTA || !this.fogRTB || !this.gradePass) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // 1. Half-res raymarched 3D FBM cumulus sky dome pass
    if (this.settings.raymarchedClouds) {
      this.camera.getWorldDirection(this._fwd);
      this._right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
      this._up.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      this.cloudMat.uniforms.uTime.value = simTime;
      this.cloudMat.uniforms.uCamFwd.value.copy(this._fwd);
      this.cloudMat.uniforms.uCamRight.value.copy(this._right);
      this.cloudMat.uniforms.uCamUp.value.copy(this._up);
      this.cloudMat.uniforms.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
      this.cloudMat.uniforms.uAspect.value = this.camera.aspect;
      this.cloudMat.uniforms.uCloudOpacity.value = 0.94;

      const prevTarget = this.renderer.getRenderTarget();
      this.renderer.setRenderTarget(this.cloudRT);
      this.renderer.render(this.cloudScene, this.cloudCam);
      this.renderer.setRenderTarget(prevTarget);
      this.scene.background = this.cloudRT.texture;
    } else {
      this.scene.background = null;
    }

    // 2. Half-res Froxel-style volumetric fog & sun shafts with temporal reprojection
    if (this.settings.volumetricFog) {
      this._sunWorld.copy(this.camera.position).addScaledVector(this.sunDir, 300);
      this._sunProj.copy(this._sunWorld).project(this.camera);
      const sx = this._sunProj.x * 0.5 + 0.5;
      const sy = this._sunProj.y * 0.5 + 0.5;
      const sunFront = this._sunProj.z < 1.0 && this._sunProj.z > -1.0 ? 1.0 : 0.22;

      const readRT = this.fogFlip ? this.fogRTA : this.fogRTB;
      const writeRT = this.fogFlip ? this.fogRTB : this.fogRTA;
      this.fogFlip = !this.fogFlip;

      this.fogMat.uniforms.tPrev.value = readRT.texture;
      this.fogMat.uniforms.uTime.value = simTime;
      this.fogMat.uniforms.uSunScreen.value.set(sx, sy);
      this.fogMat.uniforms.uSunVis.value = sunFront;
      this.fogMat.uniforms.uAspect.value = this.camera.aspect;
      this.fogMat.uniforms.uCamPos.value.copy(this.camera.position);
      this.camera.getWorldDirection(this._fwd);
      this.fogMat.uniforms.uCamYaw.value = Math.atan2(this._fwd.x, this._fwd.z);

      const prevTarget = this.renderer.getRenderTarget();
      this.renderer.setRenderTarget(writeRT);
      this.renderer.render(this.fogScene, this.cloudCam);
      this.renderer.setRenderTarget(prevTarget);

      this.gradePass.uniforms.tFog.value = writeRT.texture;
    }

    this.gradePass.uniforms.uTime.value = simTime;
    // Keep toneMapping off inside composer render pass; final ColorGradingPass applies ACESFilmic + sRGB!
    const prevTM = this.renderer.toneMapping;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.composer.render();
    this.renderer.toneMapping = prevTM;
  }

  public dispose(): void {
    this.composer?.dispose();
    this.renderTarget?.dispose();
    this.cloudRT?.dispose();
    this.fogRTA?.dispose();
    this.fogRTB?.dispose();
    this.currentEnv?.dispose();
    this.cloudMat.dispose();
    this.fogMat.dispose();
    this.wetOverlayMat.dispose();
    this.wetOverlay.geometry.dispose();
    if (this.reflector) {
      this.reflector.getRenderTarget().dispose();
      this.reflector.geometry.dispose();
    }
    this.skyQuadMesh.geometry.dispose();
    (this.skyQuadMesh.material as THREE.Material).dispose();
  }
}
