import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GammaCorrectionShader } from 'three/examples/jsm/shaders/GammaCorrectionShader.js';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';

const Lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

function hexToVec3(hex: string): THREE.Vector3 {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255
  );
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer)) {
        return true;
      }
    }
  } catch {
    // Ignore restricted WebGL debug extension access
  }
  return false;
}

const LAYERS = {
  NONE: 0,
  TORUS_SCENE: 1,
  BLOOM_SCENE: 2,
  ENTIRE_SCENE: 3,
} as const;

// Fixed scene constants (exact Colours & Settings parameters)
const BG_COLOR = '#0a0524';
const FLAME_COLOR = '#2bf0ff';
const FLAME_COLOR_2 = '#7a3cff';
const FLAME_AMT = 1.7;

const ATMO_COLOR = '#8fe6ff';
const ATMO_COUNT = 340;
const ATMO_SIZE = 5;
const ATMO_SPEED = 0.1;

const COLOR_LOW = '#180a3a';
const COLOR_HIGH = '#078089';

const LOOK_OPACITY = 0.48;
const LOOK_POINT_SIZE = 5;
const LOOK_BRIGHTNESS = 0.4;

const MOTION_SWIRL = 0.39;
const MOTION_SPIN = 0.065;
const MOTION_SCALE = 0.17;

const SCROLL_FLY = 34;
const SCROLL_SWIRL = 1.5;
const SCROLL_ROLL = 0.05;

const STEER = 0.6;
const PARALLAX = 0.12;
const POINTER_RADIUS = 2.4;
const POINTER_STRENGTH = 0.8;

const SNOISE = /* glsl */ `
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + 1.0 * C.xxx; vec3 x2 = x0 - i2 + 2.0 * C.xxx; vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0/7.0; vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z *ns.z);
  vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ *ns.x + ns.yyyy; vec4 y = y_ *ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0; vec4 s1 = floor(b1)*2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy,h.x); vec3 p1 = vec3(a0.zw,h.y); vec3 p2 = vec3(a1.xy,h.z); vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0); m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

const TUNNEL_VERT = /* glsl */ `
uniform float uTime; uniform float uSize; uniform float uSwirl; uniform float uScale;
uniform vec3 uColLow; uniform vec3 uColHigh;
uniform vec3 uCursor; uniform float uRepelRadius; uniform float uRepelStrength; uniform float uActivity;
varying float vFade; varying vec3 vColor;
${SNOISE}
void main() {
  vec3 wp = vec3(position.x * 7.0, 0.0, position.z * 25.0);
  wp.x += position.y * 6.0;
  float wn = snoise(vec3(wp.x * 0.08, wp.z * 0.08, uTime * 0.15)) * 2.0;
  wn += snoise(vec3(wp.x * 0.16, wp.z * 0.16, uTime * 0.3)) * 0.8;

  float tunnelR = 12.0;
  float currentSliceRadius = sqrt(max(0.0, 17.64 - position.z * position.z));
  float maxSliceWidth = 9.2195 * currentSliceRadius;
  float normalizedX = wp.x / (maxSliceWidth + 0.001);
  float tunnelAngle = normalizedX * 3.14159265;

  float jitterAngle = snoise(vec3(position.x * 15.0, position.y * 15.0, uTime * 0.1)) * 0.35;
  float jitterZ = snoise(vec3(position.y * 15.0, position.z * 15.0, uTime * 0.1)) * 4.0;
  float ambientSwirl = snoise(vec3(position.x * 5.0, position.y * 5.0, uTime * 0.2)) * 3.0;
  tunnelAngle += jitterAngle + ambientSwirl * uSwirl;

  float dynamicR = tunnelR - wn;
  vec3 tunnelPos = vec3(dynamicR * sin(tunnelAngle), -dynamicR * cos(tunnelAngle), wp.z + jitterZ);

  vec3 finalPos = tunnelPos * uScale;
  vec4 modelPosition = modelMatrix * vec4(finalPos, 1.0);
  vec3 toP = modelPosition.xyz - uCursor;
  float cd = length(toP);
  float fall = smoothstep(uRepelRadius, 0.0, cd);
  modelPosition.xyz += normalize(toP + vec3(0.0001)) * fall * uRepelStrength * uActivity;
  vec4 mvPosition = viewMatrix * modelPosition;

  float colMix = smoothstep(-3.0, 3.0, position.y + position.x * 0.5);
  vColor = mix(uColLow, uColHigh, clamp(colMix, 0.0, 1.0));
  vFade = 1.0;

  gl_PointSize = uSize * (10.0 / -mvPosition.z);
  gl_PointSize = max(gl_PointSize, 1.5);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const TUNNEL_FRAG = /* glsl */ `
uniform float uOpacity; uniform float uBrightness; uniform float uAppear;
varying float vFade; varying vec3 vColor;
void main() {
  vec2 xy = gl_PointCoord - 0.5;
  float ll = length(xy);
  if (ll > 0.5) discard;
  float a = smoothstep(0.5, 0.1, ll);
  gl_FragColor = vec4(vColor * uBrightness, vFade * a * uOpacity * uAppear);
}
`;

const ATMO_VERT = /* glsl */ `
attribute float size; attribute float seed; uniform float uTime; uniform vec2 uRes;
varying float vA;
vec3 warp(vec3 p, float t){ float c=0.9,a=1.9,b=0.02,s=0.05; p*=2.;
  p.x+=c*sin(s*t+a*p.y)+t*b; p.y+=c*cos(s*t+a*p.x); p.y+=c*sin(s*t+a*p.z)+t*b;
  p.z+=c*cos(s*t+a*p.y); p.z+=c*sin(s*t+a*p.x)+t*b; p.x+=c*cos(s*t+a*p.z);
  return cos(p+vec3(1,2,4)); }
void main(){
  vec3 v = position*4.0 + warp(position, uTime)*1.2;
  vec4 mv = modelViewMatrix * vec4(v, 1.0);
  float r = length(v); float farF = 1.0 - smoothstep(5.0, 6.5, r); float nearF = smoothstep(0.0, 0.5, -mv.z);
  vA = farF * nearF;
  gl_PointSize = size * uRes.y / 900.0 / -mv.z; gl_PointSize = max(gl_PointSize, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

const ATMO_FRAG = /* glsl */ `
uniform vec3 uColor; varying float vA;
void main(){ vec2 p = gl_PointCoord - 0.5; float l = length(p); if (l > 0.5) discard;
  float tex = smoothstep(0.5, 0.0, l); gl_FragColor = vec4(uColor * tex, tex * vA * 0.6); }
`;

const FINAL_PASS_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }
`;

const FINAL_PASS_FRAG = /* glsl */ `
uniform float iTime; uniform sampler2D tDiffuse; uniform sampler2D bloomTexture; uniform sampler2D torusTexture; uniform sampler2D haloTexture;
uniform vec3 uBg; uniform vec3 uFlameA; uniform vec3 uFlameB; uniform float uFlameAmt;
varying vec2 vUv;
vec3 warp3d(vec3 pos, float t){ float curv=.8,a=1.9,b=0.7; pos*=2.;
  pos.x+=curv*sin(t+a*pos.y)+t*b; pos.y+=curv*cos(t+a*pos.x);
  pos.y+=curv*sin(t+a*pos.z)+t*b; pos.z+=curv*cos(t+a*pos.y);
  pos.z+=curv*sin(t+a*pos.x)+t*b; pos.x+=curv*cos(t+a*pos.z);
  return 0.5+0.5*cos(pos.xyz+vec3(1,2,4)); }
void main(){
  vec2 uv = 2.*vUv - 1.;
  vec3 w = pow(warp3d(vec3(uv.x, sin(uv.y), uv.y), iTime*1.5), vec3(1.5));
  vec3 flame = 1.5*uFlameA*w.x; flame*=w.y; flame += uFlameB*w.z;
  flame *= smoothstep(0.25, 1., abs(uv.y));
  float md = smoothstep(-0.7, 1., -uv.y*uv.x); flame *= md*md;
  vec3 bg = uBg * (1.0 - 0.4 * length(uv));
  vec3 halo = texture2D(haloTexture, vUv).xyz;
  gl_FragColor = vec4(bg + flame*uFlameAmt + texture2D(bloomTexture, vUv).xyz + texture2D(torusTexture, vUv).xyz + texture2D(tDiffuse, vUv).xyz + halo, 1.);
}
`;

// Pre-allocated math helpers (zero per-frame GC allocation)
const _ndc = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _tgt = new THREE.Vector3();

export const TunnelBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let renderer: THREE.WebGL1Renderer;
    try {
      renderer = new THREE.WebGL1Renderer({
        canvas,
        antialias: true,
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareWebGL(gl);
    const getDpr = () =>
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const w0 = window.innerWidth || 1280;
    const h0 = window.innerHeight || 720;
    const dpr0 = getDpr();

    renderer.setPixelRatio(dpr0);
    renderer.setSize(w0, h0, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.VSMShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.fog = new THREE.Fog(0x000000, 0, 15);

    const camera = new THREE.PerspectiveCamera(45, w0 / h0, 0.1, 400);
    camera.position.set(0, 0, 20);
    camera.layers.enable(LAYERS.TORUS_SCENE);
    camera.layers.enable(LAYERS.BLOOM_SCENE);
    camera.layers.enable(LAYERS.ENTIRE_SCENE);
    scene.add(camera);

    // Postprocessing 3-composer pipeline
    const renderScene = new RenderPass(scene, camera);

    const torusComposer = new EffectComposer(renderer);
    torusComposer.renderToScreen = false;
    torusComposer.setPixelRatio(dpr0);
    torusComposer.setSize(w0, h0);
    torusComposer.addPass(renderScene);
    torusComposer.addPass(new ShaderPass(GammaCorrectionShader));
    torusComposer.addPass(
      new UnrealBloomPass(new THREE.Vector2(w0, h0), 0.22, 0.2, 0)
    );
    torusComposer.addPass(new ShaderPass(CopyShader));

    const bloomComposer = new EffectComposer(renderer);
    bloomComposer.renderToScreen = false;
    bloomComposer.setPixelRatio(dpr0);
    bloomComposer.setSize(w0, h0);
    bloomComposer.addPass(renderScene);
    bloomComposer.addPass(
      new UnrealBloomPass(new THREE.Vector2(w0, h0), 0.7, 0.6, 0)
    );
    bloomComposer.addPass(new ShaderPass(GammaCorrectionShader));

    const FinalPass = {
      uniforms: {
        iTime: { value: 0 },
        tDiffuse: { value: null as THREE.Texture | null },
        torusTexture: { value: null as THREE.Texture | null },
        bloomTexture: { value: null as THREE.Texture | null },
        haloTexture: { value: null as THREE.Texture | null },
        uBg: { value: hexToVec3(BG_COLOR) },
        uFlameA: { value: hexToVec3(FLAME_COLOR) },
        uFlameB: { value: hexToVec3(FLAME_COLOR_2) },
        uFlameAmt: { value: FLAME_AMT },
      },
      vertexShader: FINAL_PASS_VERT,
      fragmentShader: FINAL_PASS_FRAG,
    };

    const finalPass = new ShaderPass(FinalPass);
    finalPass.uniforms.bloomTexture.value = bloomComposer.renderTarget1.texture;
    finalPass.uniforms.torusTexture.value = torusComposer.renderTarget1.texture;

    const finalComposer = new EffectComposer(renderer);
    finalComposer.setPixelRatio(dpr0);
    finalComposer.setSize(w0, h0);
    finalComposer.addPass(renderScene);
    finalComposer.addPass(finalPass);

    // 1. Tunnel Points inside barrel-rolling Group
    const group = new THREE.Group();
    scene.add(group);

    const tunnelGeo = new THREE.SphereGeometry(4.2, 200, 600);
    const uniforms = {
      uTime: { value: 0 },
      uAppear: { value: prefersReducedMotion ? 1 : 0 },
      uColLow: { value: hexToVec3(COLOR_LOW) },
      uColHigh: { value: hexToVec3(COLOR_HIGH) },
      uOpacity: { value: LOOK_OPACITY },
      uSize: { value: LOOK_POINT_SIZE },
      uBrightness: { value: LOOK_BRIGHTNESS },
      uSwirl: { value: MOTION_SWIRL },
      uScale: { value: MOTION_SCALE },
      uCursor: { value: new THREE.Vector3() },
      uRepelRadius: { value: POINTER_RADIUS },
      uRepelStrength: { value: POINTER_STRENGTH },
      uActivity: { value: 0 },
    };

    const tunnelMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: TUNNEL_VERT,
      fragmentShader: TUNNEL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(tunnelGeo, tunnelMat);
    points.frustumCulled = false;
    points.layers.enable(LAYERS.ENTIRE_SCENE);
    group.add(points);

    // 2. Atmosphere — ambient drifting cyan motes attached to camera lens
    const positions = new Float32Array(ATMO_COUNT * 3);
    const sizes = new Float32Array(ATMO_COUNT);
    const seeds = new Float32Array(ATMO_COUNT);
    for (let i = 0; i < ATMO_COUNT; i++) {
      positions[i * 3] = 2 * Math.random() - 1;
      positions[i * 3 + 1] = 2 * Math.random() - 1;
      positions[i * 3 + 2] = 2 * Math.random() - 1;
      sizes[i] = ATMO_SIZE * (0.4 + Math.random());
      seeds[i] = Math.random();
    }

    const atmoGeo = new THREE.BufferGeometry();
    atmoGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    atmoGeo.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    atmoGeo.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));

    const atmoMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: hexToVec3(ATMO_COLOR) },
        uRes: { value: new THREE.Vector2(w0 * dpr0, h0 * dpr0) },
      },
      vertexShader: ATMO_VERT,
      fragmentShader: ATMO_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });

    const atmoPoints = new THREE.Points(atmoGeo, atmoMat);
    atmoPoints.frustumCulled = false;
    atmoPoints.layers.enable(LAYERS.ENTIRE_SCENE);
    atmoPoints.onBeforeRender = () => {
      const t = prefersReducedMotion ? 0 : performance.now() / 1000;
      atmoMat.uniforms.uTime.value = t * ATMO_SPEED * 8.0;
      atmoPoints.position.copy(camera.position);
      finalPass.uniforms.iTime.value = t;
    };
    scene.add(atmoPoints);

    // Interaction state (scroll & pointer)
    let scrollTarget = 0;
    let scrollSmooth = 0;
    let scrollCurrent = 0;

    const mouseTarget = { x: 0, y: 0 };
    const mouse = { x: 0, y: 0 };
    const POINTER = {
      active: false,
      lastMove: 0,
      world: new THREE.Vector3(),
      activity: 0,
    };

    const updateScrollTarget = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      scrollTarget = clamp(window.scrollY / maxScroll, 0, 1);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      mouseTarget.x = (e.clientX / w) * 2 - 1;
      mouseTarget.y = -(e.clientY / h) * 2 - 1;
      POINTER.active = true;
      POINTER.lastMove = performance.now();
    };

    const handleMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        POINTER.active = false;
      }
    };

    const handleResize = () => {
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      const dpr = getDpr();

      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);

      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      torusComposer.setPixelRatio(dpr);
      torusComposer.setSize(w, h);
      bloomComposer.setPixelRatio(dpr);
      bloomComposer.setSize(w, h);
      finalComposer.setPixelRatio(dpr);
      finalComposer.setSize(w, h);

      atmoMat.uniforms.uRes.value.set(w * dpr, h * dpr);
      updateScrollTarget();
    };

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
    };

    updateScrollTarget();
    window.addEventListener('scroll', updateScrollTarget, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseout', handleMouseOut, { passive: true });
    window.addEventListener('resize', handleResize);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => updateScrollTarget())
        : null;
    resizeObserver?.observe(document.body);

    const updatePointerWorld = () => {
      _tgt.set(0, 0, 0);
      if (POINTER.active) {
        _ndc.set(mouse.x, mouse.y, 0.5).unproject(camera);
        _dir.copy(_ndc).sub(camera.position).normalize();
        const dn = _dir.z;
        if (Math.abs(dn) > 1e-4) {
          const tt = -camera.position.z / dn;
          if (tt > 0 && Number.isFinite(tt)) {
            _tgt.copy(camera.position).addScaledVector(_dir, tt);
          }
        }
      }
      POINTER.world.lerp(_tgt, 0.12);
      const idle = (performance.now() - POINTER.lastMove) / 1000;
      POINTER.activity +=
        ((POINTER.active && idle < 3 ? 1 : 0) - POINTER.activity) * 0.06;
    };

    let rafId = 0;
    let paceTimerId = 0;
    let disposed = false;
    let t0 = performance.now() / 1000;
    let rollPhase = 0;
    const appearStart = performance.now();

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const webgl2 = gl as unknown as Partial<WebGL2RenderingContext>;
      if (
        typeof webgl2.fenceSync === 'function' &&
        typeof webgl2.getSyncParameter === 'function' &&
        typeof webgl2.deleteSync === 'function'
      ) {
        const sync = webgl2.fenceSync(webgl2.SYNC_GPU_COMMANDS_COMPLETE!, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) webgl2.deleteSync!(sync);
            return;
          }
          const state = sync
            ? webgl2.getSyncParameter!(sync, webgl2.SYNC_STATUS!)
            : webgl2.SIGNALED;
          if (state === webgl2.UNSIGNALED) {
            paceTimerId = window.setTimeout(poll, 5);
          } else {
            if (sync) webgl2.deleteSync!(sync);
            paceTimerId = window.setTimeout(cb, 80);
          }
        };
        paceTimerId = window.setTimeout(poll, 5);
      } else {
        gl.finish();
        paceTimerId = window.setTimeout(cb, 80);
      }
    };

    const renderFrame = () => {
      if (disposed || contextLost) return;

      const t = prefersReducedMotion ? 0 : performance.now() / 1000;
      const dt = prefersReducedMotion ? 0 : Math.min(0.05, Math.max(0, t - t0));
      t0 = t;

      // Double-damped scroll & pointer smoothing
      scrollSmooth = Lerp(scrollSmooth, scrollTarget, 0.1);
      scrollCurrent = Lerp(scrollCurrent, scrollSmooth, 0.06);
      mouse.x = Lerp(mouse.x, mouseTarget.x, 0.06);
      mouse.y = Lerp(mouse.y, mouseTarget.y, 0.06);

      uniforms.uTime.value = t;

      // Warp-fly down the tube; bank the flight toward the cursor
      camera.position.set(
        mouse.x * PARALLAX,
        mouse.y * PARALLAX,
        20 - scrollCurrent * SCROLL_FLY
      );
      camera.lookAt(
        mouse.x * STEER,
        mouse.y * STEER,
        camera.position.z - 12
      );
      updatePointerWorld();

      uniforms.uSwirl.value = MOTION_SWIRL * (1 + scrollCurrent * SCROLL_SWIRL);
      rollPhase += dt * (MOTION_SPIN + scrollCurrent * SCROLL_ROLL);
      group.rotation.z = rollPhase;

      uniforms.uCursor.value.copy(POINTER.world);
      uniforms.uActivity.value = POINTER.activity;

      const elapsed = (performance.now() - appearStart) / 1000;
      uniforms.uAppear.value = prefersReducedMotion
        ? 1
        : Math.max(0, Math.min(1, (elapsed - 0.2) / 1.4));

      atmoPoints.position.copy(camera.position);

      // 3-composer layered pass sequence
      camera.layers.set(LAYERS.TORUS_SCENE);
      torusComposer.render();

      camera.layers.set(LAYERS.BLOOM_SCENE);
      bloomComposer.render();

      camera.layers.set(LAYERS.ENTIRE_SCENE);
      finalComposer.render();
    };

    const scheduleNext = () => {
      if (disposed || prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(() => {
          if (!disposed) {
            rafId = window.requestAnimationFrame(tick);
          }
        });
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      renderFrame();
      scheduleNext();
    };

    rafId = window.requestAnimationFrame(
      prefersReducedMotion ? renderFrame : tick
    );

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(paceTimerId);

      window.removeEventListener('scroll', updateScrollTarget);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseout', handleMouseOut);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      resizeObserver?.disconnect();

      const disposeComposer = (composer: EffectComposer) => {
        composer.renderTarget1?.dispose();
        composer.renderTarget2?.dispose();
        for (const pass of composer.passes) {
          const disposable = pass as unknown as { dispose?: () => void };
          disposable.dispose?.();
        }
      };

      tunnelGeo.dispose();
      tunnelMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      disposeComposer(torusComposer);
      disposeComposer(bloomComposer);
      disposeComposer(finalComposer);
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      id="scene"
      aria-hidden="true"
      className="no-print fixed inset-0 w-screen h-screen block pointer-events-none z-0"
    />
  );
};
