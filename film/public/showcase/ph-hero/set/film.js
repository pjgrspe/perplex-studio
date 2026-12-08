/* PH hero copy of run #2's set (five-lines-run-2/remotion/public/films/wrenwater), unchanged except two switches:
   ?mirror=1  restores the bug the agent's review caught at 17:32: painted words were drawn into the reflection pass,
              so the headline showed upside down in the water.
   ?build=<s>&cam=<s>  the set rises into place over <s> seconds, seen from shot 1's camera at <s> (no other change).
   Wrenwater: timeline, cameras and renderer. 30 fps, 100 BPM, one beat = 18 frames, one bar = 72 frames.
   Each frame is the mean of many passes with time (shutter), sub-pixel position and lens aperture moved a little. */
(() => {
const T = window.THREE, V = window.V3;
const P = new URLSearchParams(location.search);
const MIRROR = P.has("mirror");
const BUILD = P.has("build") ? Number(P.get("build")) : 0;
const CAM = Number(P.get("cam") || 0);
const BEAT = 18, b = (n) => n * BEAT;
const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, c, p) => a + (c - a) * p;
const E = {
  io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: (x) => 1 - Math.pow(1 - x, 4),
  out5: (x) => 1 - Math.pow(1 - x, 5),
  in: (x) => x * x * x,
  lin: (x) => x,
  // 87% of the way in the first 20%, then a slow creep to the end: long holds that stay alive
  ext: (x) => (x < 0.2 ? 0.87 * (1 - Math.pow(1 - x / 0.2, 3)) : 0.87 + 0.13 * ((x - 0.2) / 0.8)),
};
const ramp = (t, a, z, e = E.io) => e(clamp((t - a) / (z - a)));
const lerpV = (a, c, p) => V(mix(a.x, c.x, p), mix(a.y, c.y, p), mix(a.z, c.z, p));

/* ── shots (frames) ── */
const SHOTS = [0, b(8), b(16), b(25)]; // S1 wide high over the bridge | S2 close at water level | S3 the stop
const shotOf = (f) => (f < SHOTS[1] ? 0 : f < SHOTS[2] ? 1 : 2);

/* the boat, per shot: position (x, z), speed (m/s), heading toward -z */
function boatAt(f) {
  const s = shotOf(f);
  if (s === 0) { const z = mix(-17, -30, (f - 0) / b(8)); return { x: -0.4, z, v: 3.0 }; }
  if (s === 1) { const z = mix(-45, -62, (f - b(8)) / b(8)); return { x: -1.0, z, v: 3.6 }; }
  const p = ramp(f, b(16), b(24), E.out);
  return { x: -2.6, z: mix(-57, -66.5, p), v: 3.2 * (1 - p) + 0.08 };
}

/* cameras: position, look-at point, vertical fov, aperture radius (metres) */
function camAt(f) {
  const s = shotOf(f);
  if (s === 0) {
    const drift = ramp(f, 0, b(6), E.ext), push = ramp(f, b(6), b(8), E.in);
    const pos = lerpV(lerpV(V(1.3, 6.9, 2.2), V(1.0, 6.65, 0.6), drift), V(0.0, 3.2, -15), push);
    const look = lerpV(V(0, 2.6, -30), V(-1.0, 1.6, -30), push);
    return { pos, look, fov: 44, ap: 0 };
  }
  if (s === 1) {
    const B = boatAt(f), Bs = boatAt(Math.min(f, b(14)));
    const enter = ramp(f, b(8), b(8) + 13, E.out5);
    const drift = mix(-0.55, 0.45, ramp(f, b(8), b(14), E.io));
    const camZ = Bs.z + 1.0 + drift; // tracks the boat's wordmark until beat 14, then lets it go
    const pos = V(9.5, mix(2.3, 0.95, enter), camZ + mix(1.2, 0, enter));
    let look = V(-1.0, 1.15, camZ + mix(1.2, 0, enter));
    // beat 15 to 16: the whip, panning right after the boat
    const whip = ramp(f, b(15), b(16), E.in);
    const yaw = -0.62 * whip;
    const d = look.clone().sub(pos);
    look = pos.clone().add(V(d.x * Math.cos(yaw) - d.z * Math.sin(yaw), d.y, d.x * Math.sin(yaw) + d.z * Math.cos(yaw)));
    return { pos, look, fov: 40, ap: 0 };
  }
  // S3: on the pontoon, facing the stop. The whip lands (entry keeps the pan's direction), then a slow dolly in.
  const land = ramp(f, b(16), b(16) + 16, E.out5);
  const dolly = ramp(f, b(16) + 10, b(25), E.ext);
  const pos = V(mix(12.0, 11.45, dolly), mix(1.72, 1.78, dolly), -65.4);
  const look0 = V(8.08, 2.04, -65.4);
  const yaw = -0.42 * (1 - land); // same sign as the whip in S2: the pan keeps its direction across the cut
  const d = look0.clone().sub(pos);
  const look = pos.clone().add(V(d.x * Math.cos(yaw) - d.z * Math.sin(yaw), d.y, d.x * Math.sin(yaw) + d.z * Math.cos(yaw)));
  return { pos, look, fov: 51, ap: 0.05 };
}

(async () => {
  await Promise.all([
    document.fonts.load('600 80px "Fraunces"'), document.fonts.load('400 80px "Fraunces"'),
    document.fonts.load('italic 400 80px "Fraunces"'), document.fonts.load('500 40px "Plex Mono"'),
  ]);
  const W = innerWidth, H = innerHeight;
  const R = new T.WebGLRenderer({ canvas: document.getElementById("c"), antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  R.setPixelRatio(1); R.setSize(W, H, false);
  R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace;
  R.localClippingEnabled = false;

  const scene = new T.Scene();
  const H0 = window.buildHarbour();
  scene.add(H0.world);
  scene.add(new T.HemisphereLight("#5d7fa8", "#141a22", 0.55));
  const dusk = new T.DirectionalLight("#e8a47a", 0.25); dusk.position.set(-40, 6, -120); scene.add(dusk, dusk.target);

  /* ── water: mirror of the world, broken by ripples and the boat's wake ── */
  const opt = { type: T.HalfFloatType, format: T.RGBAFormat, colorSpace: T.NoColorSpace, depthBuffer: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
  const reflRT = new T.WebGLRenderTarget(W, H, opt);
  const waterMat = new T.ShaderMaterial({
    uniforms: { refl: { value: reflRT.texture }, res: { value: new T.Vector2(W, H) }, time: { value: 0 }, boat: { value: new T.Vector3() }, speed: { value: 0 }, deep: { value: new T.Color("#0a1a29") } },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",
    fragmentShader: `
    uniform sampler2D refl; uniform vec2 res; uniform float time; uniform vec3 boat; uniform float speed; uniform vec3 deep;
    varying vec3 vW;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
    float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
    void main(){
      vec2 p = vW.xz;
      vec2 g = vec2(0.);
      // long swell plus short chop, all slow: a sheltered harbour at dusk
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float a = fi * 2.399 + 0.6;
        vec2 dir = vec2(cos(a), sin(a));
        float fr = 0.55 * pow(1.55, fi), am = 0.06 / pow(1.5, fi);
        g += dir * am * fr * cos(dot(dir, p) * fr + time * (0.55 + 0.35 * fi));
      }
      g += (vec2(vnoise(p * 1.7 + time * 0.3), vnoise(p * 1.7 - time * 0.27 + 7.)) - 0.5) * 0.18;
      // the wake: Kelvin arms at about 19 degrees behind the stern, and a wash straight behind
      vec2 rel = p - boat.xy; vec2 fwd = vec2(0., -1.); vec2 side = vec2(1., 0.);
      float dd = -dot(rel, fwd) - 3.1, ll = dot(rel, side);
      float arm = 0., wash = 0., bow = 0.;
      if (dd > -6.5) {
        float d = max(dd, 0.);
        float w = 0.3 + 0.07 * d;
        arm = exp(-pow((abs(ll) - 0.36 * d - 1.0) / w, 2.)) * exp(-d / 16.) * step(0., dd);
        wash = exp(-ll * ll / (1.0 + 0.05 * d)) * exp(-d / 9.) * step(0., dd);
        // bow wave hugging the hull
        float along = -dd - 3.1; // 0 at the stern, ~6.6 at the bow
        bow = exp(-pow((abs(ll) - 1.25) / 0.25, 2.)) * smoothstep(-0.5, 2.0, along) * step(dd, 0.);
      }
      float k = speed / 3.5;
      arm *= k; wash *= k; bow *= k;
      g += side * sign(ll) * arm * 1.4 * sin(dd * 4.2 - time * 3.0);
      g += fwd * arm * 0.9 * cos(dd * 4.2 - time * 3.0);
      g += (vec2(vnoise(p * 4. + time), vnoise(p * 4. - time + 3.)) - 0.5) * (wash * 1.6 + bow * 1.2);
      // ripples stretched along the line of sight break reflections into long vertical streaks
      vec2 vh = normalize(vW.xz - cameraPosition.xz), vp = vec2(-vh.y, vh.x);
      float along = dot(p, vh), across = dot(p, vp);
      vec2 st = vec2(vnoise(vec2(across * 0.9, along * 3.2 + time * 0.8)), vnoise(vec2(across * 2.3 + 5., along * 7.0 - time * 1.1))) - 0.5;
      float dist = length(cameraPosition - vW);
      vec3 n = normalize(vec3(-g.x * 0.35, 1., -g.y * 0.35));
      vec3 v = normalize(cameraPosition - vW);
      float cosT = clamp(dot(n, v), 0., 1.);
      float F = 0.12 + 0.7 * pow(1. - cosT, 3.0);
      float kd = 1.4 / (1. + dist * 0.03);
      vec2 uv = gl_FragCoord.xy / res + vec2(st.x * 0.012 + g.x * 0.006, st.y * 0.16 + (g.y + 0.6 * g.x) * 0.05) * kd;
      vec3 r = texture2D(refl, clamp(uv, 0.001, 0.999)).rgb;
      float foam = clamp(wash * 0.45 + arm * 0.22 + bow * 0.5, 0., 1.) * (0.55 + 0.45 * vnoise(p * 9. + time * 2.));
      vec3 c = deep * 0.55 + r * F * 0.95 + foam * vec3(0.32, 0.36, 0.42);
      gl_FragColor = vec4(c, 1.);
    }`,
  });
  const water = new T.Mesh(new T.PlaneGeometry(600, 600), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.z = -60;
  scene.add(water);

  /* ── accumulation in float, then grade and grain ── */
  const rt = new T.WebGLRenderTarget(W, H, opt), acc = new T.WebGLRenderTarget(W, H, { ...opt, depthBuffer: false });
  const qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }";
  const addM = new T.ShaderMaterial({ vertexShader: vs, fragmentShader: "varying vec2 u; uniform sampler2D m; uniform float k; void main(){ gl_FragColor=vec4(min(texture2D(m,u).rgb,vec3(12.))*k,1.); }", uniforms: { m: { value: rt.texture }, k: { value: 1 } }, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false });
  const outM = new T.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { m: { value: acc.texture }, e: { value: Number(P.get("e") || 1.25) }, s: { value: 0 } },
    fragmentShader: `varying vec2 u; uniform sampler2D m; uniform float e; uniform float s;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+s)*43758.5453); }
    void main(){
      vec3 c = texture2D(m,u).rgb * e;
      // a soft halo around the brightest lights, from a few taps of the same buffer
      c = aces(c);
      c = mix(c*12.92, 1.055*pow(max(c,vec3(0.0)),vec3(1./2.4))-.055, step(.0031308,c));
      float v = length((u-.5)*vec2(.75,1.)); c *= 1. - .22*smoothstep(.3,.78,v);
      c += (h(gl_FragCoord.xy)-.5)*.03;
      gl_FragColor = vec4(c,1.);
    }` });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), addM); quad.frustumCulled = false; qs.add(quad);
  const ham = (i, base) => { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; };
  const camera = new T.PerspectiveCamera(40, W / H, 0.1, 1200);
  const mirrorClip = [new T.Plane(V(0, -1, 0), 0)];

  /* ── everything that moves, at frame f ── */
  function pose(f) {
    const B = boatAt(f), sec = f / 30;
    const bob = Math.sin(sec * 1.9) * 0.025 + Math.sin(sec * 3.1 + 1) * 0.012;
    H0.boat.position.set(B.x, bob, B.z);
    H0.boat.rotation.set(0.012 * Math.sin(sec * 1.4) - 0.01 * clamp(B.v / 3.5), 0, 0.016 * Math.sin(sec * 1.1 + 0.5));
    waterMat.uniforms.boat.value.set(B.x, B.z, 0);
    waterMat.uniforms.speed.value = B.v;
    waterMat.uniforms.time.value = sec;
    // the jam: the near lane creeps forward a car's nose, then stops; brake lights flare
    const creep = ramp(f, 40, 76, E.io), brake = 1 + 1.3 * ramp(f, 72, 78, E.lin);
    for (const c of H0.cars) {
      if (c.dir > 0) { c.g.position.x = c.x0 + 0.9 * creep; c.tail.material.emissiveIntensity = 5 * brake; c.tg.material.color.set("#ff3a22").multiplyScalar(brake); }
    }
  }

  const fastAt = (f) => (f > b(6) && f < b(8) + 14) || (f > b(14.6) && f < b(16) + 18);
  // build mode: every part of the set (not the sky, ground or lights) rises out of the water in the order it was written
  const parts = H0.world.children.filter((o) => o !== H0.sky && !o.isLight && !(o.geometry && o.geometry.type === "PlaneGeometry" && o.rotation.x !== 0) && o.type !== "Object3D");
  const base = parts.map((o) => o.position.y);
  const rise = (sec) => {
    const p = clamp(sec / BUILD);
    parts.forEach((o, i) => {
      const k = i / parts.length, q = clamp((p * 1.25 - k) / 0.25), e = 1 - Math.pow(1 - q, 3);
      o.position.y = base[i] - (1 - e) * 40;
      o.visible = q > 0;
    });
  };
  window.draw = (sec) => {
    if (BUILD) rise(sec);
    const f = BUILD ? CAM * 30 + sec * 2 : sec * 30;
    const shot = shotOf(f), lo = SHOTS[shot], hi = SHOTS[shot + 1] - 0.01;
    const N = Math.round(P.has("n") ? Number(P.get("n")) : fastAt(f) ? 40 : shotOf(f) === 2 ? 56 : 18);
    addM.uniforms.k.value = 1 / N;
    R.setRenderTarget(acc); R.setClearColor(0, 1); R.clear();
    for (let i = 0; i < N; i++) {
      const h2 = ham(i + 1, 2), h3 = ham(i + 1, 3), h5 = ham(i + 1, 5), h7 = ham(i + 1, 7);
      // 180-degree shutter, kept inside the current shot so a cut never smears into the next one
      const fs = Math.min(hi, Math.max(lo, f + ((i + 0.5) / N - 0.5) * 0.5));
      pose(fs);
      const c = camAt(fs);
      camera.fov = c.fov; camera.updateProjectionMatrix();
      camera.position.copy(c.pos);
      if (c.ap > 0) { // aperture: move the lens on a disc, keep the focus point fixed
        const dir = c.look.clone().sub(c.pos).normalize(), r = V(0, 1, 0).cross(dir).normalize(), u = dir.clone().cross(r);
        const a = h5 * 6.2832, rr = Math.sqrt(h7) * c.ap;
        camera.position.addScaledVector(r, Math.cos(a) * rr).addScaledVector(u, Math.sin(a) * rr);
      }
      camera.lookAt(c.look);
      camera.setViewOffset(W, H, h2 - 0.5, h3 - 0.5, W, H);
      // pass 1: the world upside down, below the waterline only
      water.visible = false; if (!MIRROR) for (const l of H0.labels) l.visible = false; H0.world.scale.y = -1; H0.world.updateMatrixWorld(true);
      R.clippingPlanes = mirrorClip;
      R.setRenderTarget(reflRT); R.setClearColor(0x050b12, 1); R.clear(); R.render(scene, camera);
      R.clippingPlanes = [];
      water.visible = true; for (const l of H0.labels) l.visible = true; H0.world.scale.y = 1; H0.world.updateMatrixWorld(true);
      // pass 2: the world, with water
      R.autoClear = true; R.setClearColor(0x000000, 1); R.setRenderTarget(rt); R.render(scene, camera);
      R.autoClear = false; R.setRenderTarget(acc); quad.material = addM; R.render(qs, qc); R.autoClear = true;
    }
    R.setRenderTarget(null); outM.uniforms.s.value = Math.floor(f / 2) % 97; quad.material = outM; R.render(qs, qc);
    R.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); // waits for the GPU
  };
  document.body.dataset.ready = "1";
  if (P.has("t")) window.draw(Number(P.get("t")));
})();
})();
