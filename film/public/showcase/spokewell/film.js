/* Timeline and renderer. Frames at 30 fps, one beat = 15 frames. Each frame is the mean of many
   passes with the sun, the sky, the lens and the shutter moved a little: soft light and real motion blur. */
const T = window.THREE, V = window.V3, C = window.COL;
const P = new URLSearchParams(location.search);
const b = (n) => n * 15;
const clamp = (x) => Math.min(1, Math.max(0, x));
const mix = (a, c, p) => a + (c - a) * p;
const E = {
  io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: (x) => 1 - Math.pow(1 - x, 4),
  in: (x) => x * x * x,
  lin: (x) => x,
  bounce: (x) => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375; },
};
const ramp = (t, a, z, e = E.io) => e(clamp((t - a) / (z - a)));

/* the whole film in beats */
const K = { saddle: 1, pedal: 2, vanIn: 3.25, vanStop: 5, hatchUp: 8, hatchOpen: 10, saddleFix: 12, pedalFix: 13, push: 16, chainOn: 18, pump: [20, 20.5, 21], out: 21.3, hatchShut: 22.6, go: 22.75, gone: 24.5, plate: 26, door: 27 };

const CAM = [
  { t: 0, x: 0.16, y: 1.4, z: 0.1, w: 2.9 },
  { t: 3.25, x: 0.16, y: 1.4, z: 0.1, w: 2.9 },
  { t: 5, x: -0.13, y: 1.1, z: 0.1, w: 3.6 },
  { t: 8, x: -0.13, y: 1.1, z: 0.1, w: 3.6 },
  { t: 10, x: 0.0, y: 2.62, z: 0.1, w: 4.9 },
  { t: 16, x: 0.0, y: 2.62, z: 0.1, w: 4.9 },
  { t: 17.4, x: -0.42, y: 1.06, z: 2.75, w: 0.64 },
  { t: 18.7, x: -0.42, y: 1.06, z: 2.75, w: 0.64 },
  { t: 19.75, x: 0.53, y: 1.28, z: 2.75, w: 1.04 },
  { t: 21.4, x: 0.53, y: 1.28, z: 2.75, w: 1.04 },
  { t: 22.7, x: -0.13, y: 1.1, z: 0.1, w: 3.6 },
  { t: 23, x: -0.13, y: 1.1, z: 0.1, w: 3.6 },
  { t: 24.5, x: 0.17, y: 1.44, z: 0.1, w: 3.0 },
];
// ?look=x,y,z,width holds the camera still (used by the site's opening film)
const LOOK = new URLSearchParams(location.search).get("look")?.split(",").map(Number);
// ?loop=frames holds the scene at the repair and turns the pedals and wheel in a seamless loop of that many frames
const LOOP = Number(new URLSearchParams(location.search).get("loop")) || 0;
function cam(t) {
  if (LOOK) return { x: LOOK[0], y: LOOK[1], z: LOOK[2], w: LOOK[3] };
  const i = CAM.findIndex((k) => b(k.t) > t);
  if (i < 0) return CAM[CAM.length - 1];
  if (i === 0) return CAM[0];
  const a = CAM[i - 1], c = CAM[i], p = E.io((t - b(a.t)) / (b(c.t) - b(a.t)));
  return { x: mix(a.x, c.x, p), y: mix(a.y, c.y, p), z: mix(a.z, c.z, p), w: Math.exp(mix(Math.log(a.w), Math.log(c.w), p)) };
}

(async () => {
  await document.fonts.load('400 40px "Tilt Warp"');
  const W = innerWidth, H = innerHeight;
  const R = new T.WebGLRenderer({ canvas: document.getElementById("c"), antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  const dpr = devicePixelRatio || 1;
  R.setPixelRatio(dpr); R.setSize(W, H, false);
  R.toneMapping = T.NoToneMapping; R.outputColorSpace = T.LinearSRGBColorSpace;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  { // soft daylight for reflections
    const es = new T.Scene();
    es.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, map: canvasTex(8, 256, (g) => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, "#ffffff"); l.addColorStop(0.4, "#dcebf2"); l.addColorStop(0.52, "#c08a6a"); l.addColorStop(0.6, "#5b4a40"); l.addColorStop(1, "#3a332e"); g.fillStyle = l; g.fillRect(0, 0, 8, 256); }) })));
    const sb = new T.Mesh(new T.PlaneGeometry(9, 5), new T.MeshBasicMaterial({ color: new T.Color(5, 4.7, 4.2), side: T.DoubleSide })); sb.position.set(-8, 9, 9); sb.lookAt(0, 0, 0); es.add(sb);
    scene.environment = new T.PMREMGenerator(R).fromScene(es, 0.03).texture;
  }
  const M = makeMats(), street = makeStreet(), van = makeVan(M), bike = makeBike(M);
  scene.add(street.g, van.g, bike.g);
  const you = makeDoll({ top: "#f5f0e2", legs: "#3b6ea8", skin: "#e2aa80", hair: "#4a2716", style: "bun" });
  const me = makeDoll({ top: "#2b6b58", legs: "#12392f", skin: "#c98d62", hair: "#e8694a", style: "cap" });
  scene.add(you.g); van.body.add(me.g);
  const mug = new T.Group(); mug.add(rod(V(0, 0), V(0, 0.1, 0), 0.04, 0.043, new T.MeshStandardMaterial({ color: "#ffc21f", roughness: 0.4 })));
  mug.position.set(0, -0.3, 0.07); mug.rotation.x = 1.35; you.arms[1].add(mug);

  /* what is painted on the wall */
  const PX = 2048, U = PX / street.PAINT.s;
  const wallTex = (draw, tint) => canvasTex(PX, PX, (g) => {
    // a faint tint everywhere keeps letter edges clean when the texture is filtered
    draw(g, (x) => (x - street.PAINT.x0) * U, (y) => PX - (y - street.PAINT.y0) * U);
    g.globalCompositeOperation = "destination-out"; // brush wear: pinholes where the brick shows
    for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.35 * rnd(i, 61); g.beginPath(); g.arc(rnd(i, 62) * PX, rnd(i, 63) * PX, 0.8 + 2.2 * rnd(i, 64), 0, 7); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = "destination-over"; g.fillStyle = tint; g.globalAlpha = 0.012; g.fillRect(0, 0, PX, PX);
  });
  const fit = (g, text, w) => { g.font = signFont(100); return (100 * w) / g.measureText(text).width; };
  const LX = -0.98, TW = 1.72;
  street.paint.map.value = wallTex((g, X, Y) => {
    g.fillStyle = C.cream; g.textAlign = "left";
    let s = fit(g, "Bike broken?", TW * U); g.font = signFont(s); g.fillText("Bike broken?", X(LX), Y(2.7));
    s = fit(g, "Stay", TW * 0.95 * U); g.font = signFont(s); g.fillText("Stay", X(LX - 0.02), Y(1.96)); g.fillText("in.", X(LX - 0.02), Y(1.22));
  }, C.cream);
  street.paint.map2.value = wallTex((g, X, Y) => {
    const w = wordmark(g, -99999, 0, 100, C.cream).w;
    wordmark(g, X(LX), Y(3.05), (100 * 1.4 * U) / w, C.cream);
    g.fillStyle = C.bike; g.textAlign = "left";
    const p = fit(g, "£45", 1.62 * U); g.font = signFont(p); g.fillText("£45", X(LX), Y(2.21));
    g.fillStyle = C.cream; const q = fit(g, "Full bike service", TW * U); g.font = signFont(q); g.fillText("Full bike service", X(LX), Y(1.92));
  }, C.cream);
  { // enamel plate: how to book
    const w = TW, h = 0.5, pl = street.plate;
    const bd = shadowed(new T.Mesh(new T.RoundedBoxGeometry(w, h, 0.024, 4, 0.012), new T.MeshStandardMaterial({ color: C.van, roughness: 0.25, envMapIntensity: 0.6 })));
    const tx = street.label(w, h, 700, (g, k) => { g.fillStyle = C.ink; g.textAlign = "center"; const s = fit(g, "Book online", (w - 0.5) * k); g.font = signFont(s); g.fillText("Book online", (w * k) / 2, 0.245 * k); g.font = signFont(0.165 * k); g.fillText("Link in bio", (w * k) / 2, 0.425 * k); });
    const hang = new T.Group(); hang.position.y = -h / 2; tx.position.z = 0.0135; hang.add(bd, tx); pl.add(hang); pl.position.set(LX + w / 2, 1.47 + h / 2, 0.03);
  }

  /* light */
  const sun = new T.DirectionalLight("#fff0d6", 5.6), skyL = new T.DirectionalLight("#cfe4ff", 2.3);
  for (const l of [sun, skyL]) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.004; l.shadow.radius = 1; scene.add(l, l.target); }
  scene.add(new T.HemisphereLight("#dfeaf5", "#c98a66", 0.6));

  const camera = new T.PerspectiveCamera(16, W / H, 1, 80);
  const basis = (dir) => { const r = V(0, 1, 0).cross(dir).normalize(); return [r, dir.clone().cross(r)]; };

  function pose(t) {
    const ph = LOOP ? (((t % LOOP) + LOOP) % LOOP) / LOOP : -1;
    if (LOOP) t = 290;
    const q = t / 15; // beats
    const x = t < b(12) ? mix(-7.2, 0.5, ramp(t, b(K.vanIn), b(K.vanStop), E.out)) : mix(0.5, 8.5, ramp(t, b(K.go), b(K.gone), E.in));
    van.g.position.set(x, -0.14, 0);
    const since = t - b(K.vanStop - 0.55);
    const rock = since > 0 && t < b(12) ? Math.exp(-since / 7) * Math.sin(since * 0.5) : 0;
    const squat = ramp(t, b(K.go), b(K.go + 0.6)) * (1 - ramp(t, b(K.go + 0.9), b(K.gone)));
    van.body.rotation.z = -0.02 * rock + 0.012 * squat; van.body.position.y = -0.018 * Math.abs(rock);
    van.wheels.forEach((w) => (w.rotation.z = -x / 0.335));
    van.o.rotation.z = -x / 0.16 - (t < b(12) ? 2.4 * ramp(t, b(K.vanStop), b(K.vanStop + 2), E.out) : 0);
    const up = ramp(t, b(K.hatchUp), b(K.hatchOpen), (u) => (u < 0.82 ? 1.03 * E.io(u / 0.82) : 1.03 - 0.03 * E.io((u - 0.82) / 0.18))) * (1 - ramp(t, b(K.out + 0.4), b(K.hatchShut)));
    van.hatch.rotation.x = -Math.PI * up;
    van.lamp.intensity = 2.2 * clamp(up * 2);
    // bike
    const inVan = t > b(K.vanStop + 1) && t < b(K.go - 0.2), fixed = t >= b(K.go - 0.2);
    const air = fixed ? 1 : K.pump.reduce((s, p) => s + ramp(t, b(p), b(p) + 5, E.out) / 3, 0);
    const off = fixed ? 0 : 1 - ramp(t, b(K.chainOn) - 3, b(K.chainOn), E.in);
    const sp = Math.max(0, t - b(K.chainOn));
    const crank = ph >= 0 ? 3.5 + 8 * Math.PI * ph : inVan ? 2.4 + (sp < 10 ? 0.011 * sp * sp : 1.1 + 0.22 * (sp - 10)) : 0.35;
    if (inVan) { bike.g.position.set(x - 0.64, 0.8, 2.72); bike.g.rotation.set(0, 0, 0); }
    else { bike.g.position.set(-0.12, 0, 0.3); bike.g.rotation.set(-0.11, 0, 0); }
    bike.set({ air, off, crank, rearSpin: ph >= 0 ? 20 * Math.PI * ph : inVan ? (crank - 2.4) * 2.4 : 0.9, frontSpin: inVan ? Math.PI / 2 + 0.02 * Math.max(0, t - b(21.2)) ** 2 : 0.4, ground: !inVan,
      seat: fixed ? 0 : 0.8 * (ramp(t, b(K.saddle), b(K.saddle) + 12, E.bounce) - ramp(t, b(K.saddleFix) - 3, b(K.saddleFix), E.in)),
      pedal: fixed || t > b(6) ? (t > b(6) && t < b(K.pedalFix) ? 0 : 0) : ramp(t, b(K.pedal), b(K.pedal) + 14, E.bounce) });
    const push = K.pump.reduce((s, p) => s + ramp(t, b(p) - 2, b(p) + 4) * (1 - ramp(t, b(p) + 5, b(p) + 7.4)), 0);
    van.ph.position.y = 0.665 - 0.17 * push;
    van.hose.position.y = -0.5 * ramp(t, b(21.15), b(21.35), E.in);
    // the mechanic works behind the bike
    const hop = (p) => Math.abs(Math.sin(p * Math.PI)), w = clamp((q - 10) * 3);
    me.g.position.set(mix(-1.18, 0.42, ramp(t, b(13.5), b(14.75))), 0.886 + 0.05 * hop(clamp((q - 13.5) / 1.25) * 3), t < b(13.5) ? 2.2 : 2.24);
    me.g.scale.setScalar(0.96);
    const atPump = ramp(t, b(14.5), b(15));
    [0, 1].forEach((i) => me.arms[i].rotation.set(mix(-1.25 + (i ? 0.35 : -0.35) * Math.sin(q * Math.PI * 2) * w, -1.5 + 0.6 * push, atPump), 0, (i ? -0.2 : 0.2) * atPump));
    me.b.position.y = -0.0; me.b.rotation.x = 0.1 * push * atPump;
    me.head.rotation.x = 0.22;
    // you, upstairs: from one room to the other, then at the door
    const walk = ramp(t, b(12.5), b(13.6), E.lin), atDoor = t > b(K.go);
    if (atDoor) { you.g.position.set(1.43, 0.14, mix(-0.75, -0.42, ramp(t, b(K.door), b(K.door + 1), E.out))); you.g.scale.setScalar(1.25); }
    else { you.g.position.set(mix(-1.05, 1.1, walk), 4.42 + 0.09 * hop(walk * 5), -0.55); you.g.scale.setScalar(1.14); }
    you.b.rotation.z = walk > 0 && walk < 1 && !atDoor ? 0.07 * Math.sin(walk * 5 * Math.PI) : 0;
    const sip = atDoor ? 0.35 : 0.5 + 0.5 * Math.sin((q - 10) * Math.PI * 0.5);
    const desk = !atDoor && walk < 0.5;
    mug.visible = !desk;
    if (desk) [0, 1].forEach((i) => you.arms[i].rotation.set(-1.15 - 0.12 * Math.max(0, Math.sin(t * 1.3 + i * 3.1)), 0, i ? -0.25 : 0.25));
    else { you.arms[1].rotation.set(-1.0 - 0.75 * sip, 0, -0.25); you.arms[0].rotation.set(-0.1, 0, -0.12); }
    street.door.rotation.y = 1.9 * ramp(t, b(K.door), b(K.door + 1), E.out);
    street.paint.low.value = t > b(5.5) ? 2.58 : 0; // behind the van, the lower lines are done
    // the new sign is uncovered by the tail of the van
    const cc = cam(t);
    street.paint.swap.value = t > b(12) ? cc.x + (x - 2.2 - cc.x) * 0.87 : -99;
    const pl = t - b(K.plate); // the plate swings down on its top edge, like the hatch
    street.plate.visible = pl > -9;
    street.plate.rotation.x = pl < 0 ? -1.5 * (1 - E.in(clamp((pl + 9) / 9))) : -0.16 * Math.abs(Math.sin(pl * 0.45)) * Math.exp(-pl / 4);
    const vx = x, day = ramp(t, b(9.5), b(16)); // the day goes by
    sun.color.set("#ffeed2").lerp(new T.Color("#ffe0b8"), day);
    return { x: vx, sun: V(mix(-0.75, 0.85, day), mix(0.95, 0.8, day), 0.72).normalize() };
  }

  /* accumulate in float */
  const opt = { type: T.HalfFloatType, format: T.RGBAFormat, colorSpace: T.NoColorSpace, depthBuffer: true, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
  const rt = new T.WebGLRenderTarget(W * dpr, H * dpr, opt), acc = new T.WebGLRenderTarget(W * dpr, H * dpr, { ...opt, depthBuffer: false });
  const qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }";
  const addM = new T.ShaderMaterial({ vertexShader: vs, fragmentShader: "varying vec2 u; uniform sampler2D m; uniform float k; void main(){ gl_FragColor=vec4(min(texture2D(m,u).rgb,vec3(6.))*k,1.); }", uniforms: { m: { value: rt.texture }, k: { value: 1 } }, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false });
  const outM = new T.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { m: { value: acc.texture }, e: { value: Number(P.get("e") || 0.74) }, s: { value: 0 } },
    fragmentShader: `varying vec2 u; uniform sampler2D m; uniform float e; uniform float s;
    vec3 neutral(vec3 c){ float st=0.76, d=0.15; float x=min(c.r,min(c.g,c.b)); float o=x<0.08? x-6.25*x*x:0.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<st) return c; float dd=1.-st; float np=1.-dd*dd/(p+dd-st); c*=np/p; float g=1.-1./(d*(p-np)+1.); return mix(c,vec3(np),g); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+s)*43758.5453); }
    void main(){ vec3 c=neutral(texture2D(m,u).rgb*e); c=mix(c*12.92,1.055*pow(max(c,vec3(0.0)),vec3(1./2.4))-.055,step(.0031308,c));
      float v=length((u-.5)*vec2(.8,1.)); c*=1.-.16*smoothstep(.35,.75,v); c+=(h(gl_FragCoord.xy)-.5)*.022; gl_FragColor=vec4(c,1.); }` });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), addM); quad.frustumCulled = false; qs.add(quad);
  const ham = (i, base) => { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; };

  const speed = (t) => { const a = cam(t - 0.5), c = cam(t + 0.5); return (Math.hypot(a.x - c.x, a.y - c.y) + Math.abs(a.w - c.w)) / a.w + Math.abs(pose(t + 0.25).x - pose(t - 0.25).x) * 0.2; };
  window.draw = (t) => {
    const N = Math.round(P.has("n") ? Number(P.get("n")) : 32 + 64 * clamp(speed(Math.max(1, t)) * 8)); // fast frames need more shutter samples
    addM.uniforms.k.value = 1 / N;
    R.setRenderTarget(acc); R.setClearColor(0, 1); R.clear();
    for (let i = 0; i < N; i++) {
      const h2 = ham(i + 1, 2), h3 = ham(i + 1, 3), h5 = ham(i + 1, 5), h7 = ham(i + 1, 7);
      const ts = Math.max(0, t + ((i + 0.5) / N - 0.5) * 0.5);
      const L = pose(ts), c = cam(ts);
      const hgt = (c.w * H) / W, dist = hgt / (2 * Math.tan((8 * Math.PI) / 180)), close = clamp((1.6 - c.w) / 0.6);
      camera.position.set(c.x + dist * 0.05 * close, c.y + dist * 0.06 * close, c.z + dist);
      // a small aperture when close, so the background falls away
      const a = h5 * 6.2832, rr = Math.sqrt(h7) * 0.06 * close;
      camera.position.x += Math.cos(a) * rr; camera.position.y += Math.sin(a) * rr;
      camera.lookAt(c.x, c.y, c.z);
      camera.near = Math.max(0.4, dist * 0.3); camera.far = dist + 14;
      camera.setViewOffset(W, H, h2 - 0.5, h3 - 0.5, W, H);
      const ctr = V(c.x, c.y, 1.2), cover = Math.max(1.5, hgt * 0.62);
      const aim = (l, d, spread) => {
        const [r, u] = basis(d), an = h3 * 6.2832, q = Math.sqrt(h2) * spread;
        const dd = d.clone().addScaledVector(r, Math.cos(an) * q).addScaledVector(u, Math.sin(an) * q).normalize();
        l.position.copy(ctr).addScaledVector(dd, 14); l.target.position.copy(ctr); l.target.updateMatrixWorld();
        const s = l.shadow.camera; s.left = s.bottom = -cover; s.right = s.top = cover; s.near = 1; s.far = 28; s.updateProjectionMatrix();
      };
      aim(sun, L.sun, 0.035);
      // one patch of sky per pass
      const sy = 0.12 + 0.88 * h5, sa = (h7 - 0.5) * Math.PI * 1.05, sr = Math.sqrt(1 - sy * sy);
      aim(skyL, V(Math.sin(sa) * sr, sy, Math.cos(sa) * sr + 0.1).normalize(), 0);
      R.autoClear = true; R.setRenderTarget(rt); R.render(scene, camera);
      R.autoClear = false; R.setRenderTarget(acc); quad.material = addM; R.render(qs, qc);
    }
    R.setRenderTarget(null); outM.uniforms.s.value = Math.floor(t / 2) % 97; quad.material = outM; R.render(qs, qc); R.autoClear = true;
  };
  const one = window.draw;
  window.draw = (t) => { one(t); R.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); }; // waits for the GPU
  document.body.dataset.ready = "1";
})();
