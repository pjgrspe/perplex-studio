/* The set: a Leeds brick terrace, the van, and two painted wooden people. Wall face is z = 0, pavement y = 0. */
(() => {
  const T = window.THREE, V = window.V3, S = window.shadowed;
  const rnd = (n, s = 0) => { const x = Math.sin(n * 127.1 + s * 311.7 + 3.3) * 43758.5453; return x - Math.floor(x); };
  const C = { brick: "#964634", cream: "#fff2dc", van: "#74c9ab", ink: "#12392f", bike: "#ffc21f", door: "#1d4a63", stone: "#cbb995" };
  const std = (color, roughness = 0.7, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness: 0, envMapIntensity: 0.35, ...extra });

  window.makeMats = () => ({
    frame: std(C.bike, 0.28, { envMapIntensity: 0.9 }),
    steel: std("#d5d8da", 0.24, { metalness: 0.95, envMapIntensity: 1.25 }),
    chain: std("#b9bcbe", 0.3, { metalness: 0.9, envMapIntensity: 1.2 }),
    chain2: std("#6f7375", 0.34, { metalness: 0.9, envMapIntensity: 1 }),
    dark: std("#1c1f21", 0.55),
    tyre: std("#202224", 0.85),
    gum: std("#c79a62", 0.8),
    leather: std("#7a3f22", 0.5),
    brass: std("#e0a94a", 0.25, { metalness: 0.95, envMapIntensity: 1.2 }),
    reflector: std("#ff5a1c", 0.3, { emissive: "#ff3c00", emissiveIntensity: 0.18 }),
  });

  /* ───────── lettering */
  const font = (px) => `400 ${px}px "Tilt Warp"`;
  const canvasTex = (w, h, draw) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); g.textBaseline = "alphabetic"; draw(g, w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
    return t;
  };
  const label = (w, h, ppm, draw, rough = 0.6) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), std("#ffffff", rough, { map: canvasTex(Math.round(w * ppm), Math.round(h * ppm), (g) => draw(g, ppm)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.receiveShadow = true;
    return m;
  };
  /** Spoked wheel that stands in for the "o". */
  const wheelO = (g, x, y, r, color) => {
    g.save(); g.translate(x, y); g.strokeStyle = g.fillStyle = color;
    g.lineWidth = r * 0.3; g.beginPath(); g.arc(0, 0, r * 0.85, 0, 7); g.stroke();
    g.lineWidth = r * 0.075;
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); g.stroke(); }
    g.beginPath(); g.arc(0, 0, r * 0.2, 0, 7); g.fill();
    g.restore();
  };
  /** Draws "Spokewell" with a wheel for the o; returns where the wheel goes. */
  const wordmark = (g, x, base, px, color, withO = true) => {
    g.font = font(px); g.fillStyle = color; g.textAlign = "left";
    const r = px * 0.283, gap = px * 0.028, a = g.measureText("Sp").width;
    g.fillText("Sp", x, base);
    const ox = x + a + gap + r, oy = base - r + px * 0.012;
    if (withO) wheelO(g, ox, oy, r, color);
    g.fillText("kewell", ox + r + gap * 1.6, base);
    return { ox, oy, r, w: a + gap * 2.6 + 2 * r + g.measureText("kewell").width };
  };
  Object.assign(window, { rnd, COL: C, canvasTex, wordmark, wheelO, signFont: font });

  /* ───────── the wall */
  const DOOR = { x0: 1.06, x1: 2.02, y0: 0.14, y1: 2.5 };
  const WINS = [{ x0: -1.75, x1: -0.35, y0: 4.35, y1: 5.95 }, { x0: 0.4, x1: 1.8, y0: 4.35, y1: 5.95 }];
  const LOW = { x0: -3.6, x1: -2.1, y0: 0.95, y1: 2.5 };
  const EAVES = 6.75;

  window.makeStreet = () => {
    const g = new T.Group();
    const paint = { map: { value: null }, map2: { value: null }, swap: { value: 0 }, low: { value: 0 } };
    const PAINT = { x0: -1.6, y0: 0.9, s: 3.2 };
    const painted = (mat) => {
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { pMap: paint.map, pMap2: paint.map2, pSwap: paint.swap, pLow: paint.low });
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <project_vertex>", "#include <project_vertex>\nvec4 wpp = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nwpp = instanceMatrix*wpp;\n#endif\nvWp=(modelMatrix*wpp).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; uniform sampler2D pMap; uniform sampler2D pMap2; uniform float pSwap; uniform float pLow;").replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vec2 pu = (vWp.xy - vec2(${PAINT.x0.toFixed(2)},${PAINT.y0.toFixed(2)})) / ${PAINT.s.toFixed(2)};
          if (pu.x>0.0&&pu.x<1.0&&pu.y>0.0&&pu.y<1.0) {
            vec4 pc = pSwap > -90.0 ? texture2D(pMap2, pu) * step(vWp.x, pSwap) : texture2D(pMap, pu) * step(pLow, vWp.y);
            pc.rgb /= max(pc.a > 0.0 && pSwap > -90.0 ? step(vWp.x, pSwap) : 1.0, 0.001);
            diffuseColor.rgb = mix(diffuseColor.rgb, pc.rgb, pc.a * 0.96);
          }`,
        );
      };
      return mat;
    };
    const open = [DOOR, ...WINS, LOW];
    const W = 5.4, row = 0.075, pitch = 0.225, bricks = [];
    for (let r = 0; r * row < EAVES; r++) {
      const y = r * row + row / 2;
      let spans = [[-W, W]];
      for (const o of open) if (y > o.y0 && y < o.y1) spans = spans.flatMap(([a, b]) => (o.x1 <= a || o.x0 >= b ? [[a, b]] : [[a, o.x0], [o.x1, b]].filter(([p, q]) => q - p > 0.02)));
      for (const [a, b] of spans) {
        const off = (r % 2) * pitch * 0.5;
        for (let k = Math.floor((a - off) / pitch); k * pitch + off < b; k++) {
          const x0 = Math.max(a, k * pitch + off) + 0.005, x1 = Math.min(b, (k + 1) * pitch + off) - 0.005;
          if (x1 - x0 > 0.03) bricks.push([x0, x1, y, bricks.length]);
        }
      }
    }
    // a brick is a chamfered front face
    const bg = new T.BufferGeometry(), e = 0.5, c = 0.485, cy = 0.45;
    const P = [[-e, -e, 0], [e, -e, 0], [e, e, 0], [-e, e, 0], [-c, -cy, 1], [c, -cy, 1], [c, cy, 1], [-c, cy, 1]];
    const Q = [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], pos = [], nor = [];
    const NN = [[0, 0, 1], [0, -0.7, 0.7], [0.7, 0, 0.7], [0, 0.7, 0.7], [-0.7, 0, 0.7]];
    Q.forEach(([i, j, k, l], f) => { for (const n of [i, j, k, i, k, l]) { pos.push(...P[n]); nor.push(...NN[f]); } });
    bg.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); bg.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    const im = new T.InstancedMesh(bg, painted(std("#ffffff", 0.92)), bricks.length);
    im.receiveShadow = true; im.frustumCulled = false;
    const m = new T.Matrix4(), col = new T.Color(), base = new T.Color(C.brick);
    bricks.forEach(([x0, x1, y, i]) => {
      const d = 0.014 + 0.006 * rnd(i, 1);
      // scale z near 1 keeps the normals honest, so depth lives in the position instead
      m.compose(V((x0 + x1) / 2, y, -0.012 + d - 0.014), new T.Quaternion().setFromEuler(new T.Euler((rnd(i, 2) - 0.5) * 0.02, (rnd(i, 3) - 0.5) * 0.02, 0)), V(x1 - x0, 0.065, 0.014));
      im.setMatrixAt(i, m);
      col.copy(base).offsetHSL((rnd(i, 4) - 0.5) * 0.012, (rnd(i, 5) - 0.5) * 0.08, (rnd(i, 6) - 0.5) * 0.05);
      if (rnd(i, 7) > 0.94) col.multiplyScalar(0.72);
      im.setColorAt(i, col);
    });
    g.add(im);
    const sh = new T.Shape(); sh.moveTo(-W, 0); sh.lineTo(W, 0); sh.lineTo(W, EAVES); sh.lineTo(-W, EAVES);
    for (const o of open) { const p = new T.Path(); p.moveTo(o.x0, o.y0); p.lineTo(o.x0, o.y1); p.lineTo(o.x1, o.y1); p.lineTo(o.x1, o.y0); sh.holes.push(p); }
    const mortar = S(new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }), painted(std("#a3796a", 0.95))));
    mortar.position.z = -0.21; g.add(mortar);

    const box = (w, h, d, mat, x, y, z, r = 0.012) => { const b = S(new T.Mesh(new T.RoundedBoxGeometry(w, h, d, 3, r), mat)); b.position.set(x, y, z); g.add(b); return b; };
    const stone = std(C.stone, 0.9), white = std("#f7f1e4", 0.55), room = std("#f0c98a", 0.9, { emissive: "#ffb45e", emissiveIntensity: 0.35 });
    // ground: Yorkshire flags, kerb, road
    for (let k = 0; k < 2; k++) for (let i = 0, x = -6 - k * 0.3; x < 6; i++) {
      const w = 0.75 + 0.35 * rnd(i, 20 + k);
      box(w - 0.012, 0.1, 0.72, std(new T.Color("#b9a985").offsetHSL(0, 0, (rnd(i, 30 + k) - 0.5) * 0.07), 0.95), x + w / 2, -0.05, 0.37 + k * 0.735, 0.008);
      x += w;
    }
    for (let i = -7; i < 7; i++) box(0.895, 0.2, 0.14, std("#a59a86", 0.9), i * 0.9 + 0.4, -0.1, 1.55, 0.02);
    const noise = canvasTex(512, 512, (q) => { q.fillStyle = "#5b5d60"; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { const v = 60 + rnd(i, 41) * 70; q.fillStyle = `rgb(${v},${v},${v + 3})`; q.fillRect(rnd(i, 42) * 512, rnd(i, 43) * 512, 2, 2); } });
    noise.wrapS = noise.wrapT = T.RepeatWrapping; noise.repeat.set(14, 24);
    const road = S(new T.Mesh(new T.PlaneGeometry(24, 40), std("#ffffff", 0.95, { map: noise }))); road.rotation.x = -Math.PI / 2; road.position.set(0, -0.14, 21.6); g.add(road);
    for (let i = -4; i < 5; i++) { const d = new T.Mesh(new T.PlaneGeometry(1.5, 0.14), std("#ece7db", 0.9)); d.receiveShadow = true; d.rotation.x = -Math.PI / 2; d.position.set(i * 2.5 + 0.4, -0.136, 5.6); g.add(d); }
    // door
    const dw = DOOR.x1 - DOOR.x0, dx = (DOOR.x0 + DOOR.x1) / 2;
    box(dw + 0.22, 0.14, 0.42, stone, dx, 0.07, 0.17, 0.02);
    box(dw + 0.2, 0.25, 0.1, stone, dx, DOOR.y1 + 0.085, 0, 0.012);
    for (const s of [-1, 1]) box(0.07, DOOR.y1 - DOOR.y0, 0.14, white, dx + s * (dw / 2 - 0.035), (DOOR.y0 + DOOR.y1) / 2, -0.06);
    box(dw, 0.07, 0.14, white, dx, DOOR.y1 - 0.035, -0.06); box(dw, 0.06, 0.14, white, dx, 2.13, -0.06);
    const fan = S(new T.Mesh(new T.PlaneGeometry(dw, 0.3), room)); fan.position.set(dx, 2.3, -0.1); g.add(fan);
    const hall = S(new T.Mesh(new T.PlaneGeometry(1.6, 2.6), room)); hall.position.set(dx, 1.3, -1.1); g.add(hall);
    const door = new T.Group(); door.position.set(DOOR.x1 - 0.07, DOOR.y0, -0.09); g.add(door);
    const leafW = dw - 0.14, dm = std(C.door, 0.3, { envMapIntensity: 0.7 }), brass = std("#e0a94a", 0.25, { metalness: 0.95, envMapIntensity: 1.2 });
    const leaf = (w, h, d, mat, x, y, z, r = 0.01) => { const b = S(new T.Mesh(new T.RoundedBoxGeometry(w, h, d, 3, r), mat)); b.position.set(x, y, z); door.add(b); return b; };
    leaf(leafW, 1.96, 0.045, dm, -leafW / 2, 0.98, 0);
    for (const px of [0.27, 0.73]) { leaf(leafW * 0.36, 0.72, 0.02, dm, -leafW * px, 0.44, 0.022, 0.009); leaf(leafW * 0.36, 0.6, 0.02, dm, -leafW * px, 1.36, 0.022, 0.009); }
    leaf(0.26, 0.062, 0.014, brass, -leafW / 2, 0.93, 0.03, 0.006); leaf(0.2, 0.03, 0.01, std("#8a6224", 0.4, { metalness: 0.8 }), -leafW / 2, 0.93, 0.036, 0.004);
    const knob = S(new T.Mesh(new T.SphereGeometry(0.032, 20, 14), brass)); knob.position.set(-leafW + 0.065, 1.0, 0.055); door.add(knob);
    const num = label(0.3, 0.2, 500, (q, k) => { q.font = font(0.17 * k); q.fillStyle = "#f2c56b"; q.textAlign = "center"; q.fillText("7", 0.15 * k, 0.16 * k); }); num.position.set(-leafW / 2, 1.8, 0.034); door.add(num);
    // sash windows
    const win = (o, lamp) => {
      const w = o.x1 - o.x0, h = o.y1 - o.y0, x = (o.x0 + o.x1) / 2, y = (o.y0 + o.y1) / 2;
      box(w + 0.3, 0.11, 0.26, stone, x, o.y0 - 0.055, 0.04); box(w + 0.34, 0.26, 0.1, stone, x, o.y1 + 0.09, 0);
      for (const s of [-1, 1]) box(0.06, h, 0.12, white, x + s * (w / 2 - 0.03), y, -0.08);
      box(w, 0.06, 0.12, white, x, o.y1 - 0.03, -0.08); box(w, 0.06, 0.12, white, x, o.y0 + 0.03, -0.08);
      const wall = S(new T.Mesh(new T.PlaneGeometry(w + 0.9, h + 0.6), lamp)); wall.position.set(x, y, -1.15); g.add(wall);
    };
    const warm = std("#ffdf9f", 0.9, { emissive: "#ffc26a", emissiveIntensity: 0.55 });
    WINS.forEach((o) => win(o, warm));
    win(LOW, std("#51616a", 0.6)); box(LOW.x1 - LOW.x0, 0.04, 0.06, white, (LOW.x0 + LOW.x1) / 2, 1.72, -0.07);
    const glass = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), std("#2f3f47", 0.1, { envMapIntensity: 0.9 })); glass.position.set((LOW.x0 + LOW.x1) / 2, 1.72, -0.1); g.add(glass);
    // curtains
    for (const o of WINS) for (const s of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 24; i++) pts.push([i * 0.011, Math.sin(i * 1.15) * 0.018]);
      const cs = new T.Shape(); pts.forEach(([a, z], i) => cs[i ? "lineTo" : "moveTo"](a, z)); [...pts].reverse().forEach(([a, z]) => cs.lineTo(a, z + 0.008));
      const cur = S(new T.Mesh(new T.ExtrudeGeometry(cs, { depth: o.y1 - o.y0, bevelEnabled: false }), std("#e8694a", 0.95, { side: T.DoubleSide })));
      cur.rotation.x = -Math.PI / 2; cur.position.set(s < 0 ? o.x0 + 0.05 : o.x1 - 0.05 - 0.264, o.y0, -0.2); g.add(cur);
    }
    // the rooms: a desk and a laptop on the left, a plant and a picture on the right
    const wood = std("#8a5a34", 0.6), grey = std("#c9ced1", 0.35, { metalness: 0.5 });
    box(0.86, 0.05, 0.4, wood, -0.86, 4.74, -0.36); box(0.34, 0.22, 0.014, grey, -0.82, 4.88, -0.25, 0.008).rotation.x = -0.2; box(0.34, 0.012, 0.22, grey, -0.82, 4.772, -0.36, 0.005);
    { const apple = disc(V(-0.82, 4.89, -0.238), 0.025, 0.004, white); g.add(apple); }
    box(0.5, 0.62, 0.03, white, -1.28, 5.4, -1.1); box(0.42, 0.54, 0.02, std(C.door), -1.28, 5.4, -1.08);
    box(0.56, 0.42, 0.03, white, 1.42, 5.5, -1.1); box(0.48, 0.34, 0.02, std(C.bike), 1.42, 5.5, -1.08);
    g.add(rod(V(0.82, 4.35, -0.3), V(0.82, 4.55, -0.3), 0.085, 0.115, std("#e9dcc0", 0.7)));
    for (let i = 0; i < 11; i++) { const a = i * 2.4, l = 0.24 + 0.2 * rnd(i, 70), lf = S(new T.Mesh(new T.SphereGeometry(1, 14, 10), std(i % 2 ? "#2f7a52" : "#3f9463", 0.5))); lf.scale.set(0.045, l / 2, 0.014); lf.position.set(0.82 + Math.cos(a) * 0.1, 4.55 + l * 0.46, -0.3 + Math.sin(a) * 0.07); lf.rotation.set(Math.sin(a) * 0.4, a, -Math.cos(a) * 0.45); g.add(lf); }
    // eaves, gutter, slates, chimney
    const iron = std("#23282b", 0.5);
    box(11, 0.16, 0.2, white, 0, EAVES + 0.06, 0.06);
    g.add(rod(V(-5.5, EAVES + 0.17, 0.2), V(5.5, EAVES + 0.17, 0.2), 0.055, 0.055, iron));
    g.add(rod(V(2.35, 0, 0.07), V(2.35, EAVES + 0.1, 0.07), 0.038, 0.038, iron));
    const slate = new T.InstancedMesh(new T.BoxGeometry(0.29, 0.012, 0.36), std("#ffffff", 0.65), 9 * 38); S(slate); slate.frustumCulled = false;
    for (let r = 0, i = 0; r < 9; r++) for (let k = 0; k < 38; k++, i++) {
      m.compose(V((k - 19) * 0.3 + (r % 2) * 0.15, EAVES + 0.2 + r * 0.17, 0.14 - r * 0.19), new T.Quaternion().setFromEuler(new T.Euler(0.78, 0, 0)), V(1, 1, 1));
      slate.setMatrixAt(i, m); slate.setColorAt(i, col.set("#4d5a66").offsetHSL(0, 0, (rnd(i, 50) - 0.5) * 0.06));
    }
    g.add(slate);
    const under = S(new T.Mesh(new T.BoxGeometry(11, 0.05, 2.5), std("#39434c"))); under.rotation.x = 0.73; under.position.set(0, EAVES + 0.82, -0.76); g.add(under);
    box(1.0, 1.5, 0.6, std("#96402a", 0.92), -1.5, EAVES + 1.75, -1.3); box(1.14, 0.12, 0.74, stone, -1.5, EAVES + 2.5, -1.3);
    for (const x of [-1.8, -1.5, -1.2]) g.add(rod(V(x, EAVES + 2.5, -1.3), V(x, EAVES + 2.86, -1.3), 0.1, 0.08, std("#c9714a", 0.9)));
    // sky
    const sky = new T.Mesh(new T.PlaneGeometry(60, 34), new T.MeshBasicMaterial({ map: canvasTex(4, 512, (q) => { const l = q.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, "#7cc3dc"); l.addColorStop(0.62, "#c8e6e4"); l.addColorStop(1, "#f6ead0"); q.fillStyle = l; q.fillRect(0, 0, 4, 512); }) }));
    sky.position.set(0, 8, -8); g.add(sky);
    const plate = new T.Group(); g.add(plate);
    return { g, door, paint, PAINT, plate, label };
  };

  /* ───────── the van */
  window.makeVan = (M) => {
    const v = new T.Group(), body = new T.Group(); v.add(body);
    const mint = std(C.van, 0.34, { envMapIntensity: 0.6 }), ink = std(C.ink, 0.4), cream = std(C.cream, 0.5);
    const O = { x0: -1.92, x1: 0.66, y0: 0.84, y1: 2.18 }, Z0 = 1.78, Z1 = 3.3, ARCH = 0.4;
    const s = new T.Shape();
    s.moveTo(-2.2, 0.36); s.lineTo(-2.2, 2.2); s.quadraticCurveTo(-2.2, 2.42, -1.98, 2.42); s.lineTo(0.75, 2.42); s.quadraticCurveTo(1.02, 2.42, 1.14, 2.2);
    s.lineTo(1.52, 1.42); s.quadraticCurveTo(1.6, 1.28, 1.8, 1.24); s.quadraticCurveTo(2.14, 1.16, 2.16, 0.86); s.lineTo(2.16, 0.36);
    s.lineTo(1.4 + ARCH, 0.36); s.absarc(1.4, 0.36, ARCH, 0, Math.PI, false); s.lineTo(-1.38 + ARCH, 0.36); s.absarc(-1.38, 0.36, ARCH, 0, Math.PI, false); s.lineTo(-2.2, 0.36);
    const h = new T.Path(), r = 0.06;
    h.moveTo(O.x0 + r, O.y0); h.lineTo(O.x1 - r, O.y0); h.quadraticCurveTo(O.x1, O.y0, O.x1, O.y0 + r); h.lineTo(O.x1, O.y1 - r); h.quadraticCurveTo(O.x1, O.y1, O.x1 - r, O.y1); h.lineTo(O.x0 + r, O.y1); h.quadraticCurveTo(O.x0, O.y1, O.x0, O.y1 - r); h.lineTo(O.x0, O.y0 + r); h.quadraticCurveTo(O.x0, O.y0, O.x0 + r, O.y0);
    s.holes.push(h);
    const shell = S(new T.Mesh(new T.ExtrudeGeometry(s, { depth: Z1 - Z0 - 0.1, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.05, bevelSegments: 5, curveSegments: 24 }), mint));
    shell.position.z = Z0 + 0.05; body.add(shell);
    const box = (w, hh, d, mat, x, y, z, rr = 0.012, to = body) => { const b = S(new T.Mesh(new T.RoundedBoxGeometry(w, hh, d, 3, rr), mat)); b.position.set(x, y, z); to.add(b); return b; };
    // inside: pegboard, drawers, tools
    const peg = canvasTex(1024, 512, (q) => { q.fillStyle = "#f4dfb6"; q.fillRect(0, 0, 1024, 512); q.fillStyle = "#c9a877"; for (let y = 16; y < 512; y += 26) for (let x = 16; x < 1024; x += 26) { q.beginPath(); q.arc(x, y, 3.4, 0, 7); q.fill(); } });
    const back = S(new T.Mesh(new T.PlaneGeometry(2.7, 1.45), std("#ffffff", 0.85, { map: peg }))); back.position.set((O.x0 + O.x1) / 2, (O.y0 + O.y1) / 2, Z0 + 0.1); body.add(back);
    const zt = Z0 + 0.14;
    for (let i = 0; i < 6; i++) { // ring spanners, small to large
      const x = -1.74 + i * 0.1, L = 0.15 + i * 0.026;
      box(0.02, L, 0.012, M.steel, x, 2.04 - L / 2, zt, 0.005);
      for (const q of [0, 1]) { const t = S(new T.Mesh(new T.TorusGeometry(0.02 + i * 0.0015, 0.009, 8, 20), M.steel)); t.position.set(x, 2.04 - q * L, zt); body.add(t); }
    }
    for (let i = 0; i < 4; i++) { const x = 0.3 + i * 0.09; body.add(rod(V(x, 2.05, zt), V(x, 1.94, zt), 0.018, 0.015, std(["#e8694a", C.bike, C.door, "#e8694a"][i], 0.4)), rod(V(x, 1.94, zt), V(x, 1.8, zt), 0.006, 0.006, M.steel)); }
    for (let i = 0; i < 4; i++) { box(0.42, 0.11, 0.2, std(["#e8694a", C.cream, C.door, C.cream][i], 0.5), -1.66, 0.92 + i * 0.118, zt + 0.06, 0.012); box(0.12, 0.018, 0.02, M.steel, -1.66, 0.93 + i * 0.118, zt + 0.168, 0.006); }
    box(1.7, 0.035, 0.07, std("#fff3d0", 0.5, { emissive: "#ffe3a8", emissiveIntensity: 2.2 }), -0.62, O.y1 - 0.03, Z1 - 0.45, 0.012);
    const lamp = new T.PointLight("#ffe2b0", 0, 2.4, 1.2); lamp.position.set(-0.62, 1.9, Z1 - 0.35); body.add(lamp);
    // floor pump: the handle goes down with each push, the hose runs to the front valve
    const FL = O.y0 + 0.046, PUMP = V(0.42, FL, Z1 - 0.72), pump = new T.Group(); pump.position.copy(PUMP); body.add(pump);
    const coral = std("#e8694a", 0.35);
    pump.add(rod(V(0, 0.02), V(0, 0.4), 0.026, 0.026, coral), disc(V(0, 0.36, 0.03), 0.03, 0.02, cream));
    { const ft = S(new T.Mesh(new T.RoundedBoxGeometry(0.2, 0.024, 0.11, 3, 0.01), ink)); ft.position.y = 0.012; pump.add(ft); }
    const ph = new T.Group(); pump.add(ph); ph.add(rod(V(0, -0.3), V(0, 0), 0.009, 0.009, M.steel), rod(V(-0.11, 0), V(0.11, 0), 0.016, 0.016, ink));
    const hose = new T.Group(); body.add(hose);
    hose.add(bend([V(0.42, FL + 0.05, Z1 - 0.69), V(0.36, FL + 0.016, Z1 - 0.62), V(0.2, FL + 0.01, Z1 - 0.5), V(0.02, FL + 0.01, Z1 - 0.5), V(-0.09, FL + 0.03, Z1 - 0.56), V(-0.105, FL + 0.11, Z1 - 0.58)], 0.0075, ink, 60), rod(V(-0.105, FL + 0.085, Z1 - 0.58), V(-0.105, FL + 0.14, Z1 - 0.58), 0.011, 0.011, M.brass));
    // repair stand
    const SX = -0.86;
    body.add(rod(V(SX, 0.84, Z1 - 0.62), V(SX, 1.78, Z1 - 0.62), 0.024, 0.024, ink), ball(V(SX, 1.78, Z1 - 0.62), 0.034, M.reflector));
    // hatch: name outside, the promise inside
    const hatch = new T.Group(); hatch.position.set((O.x0 + O.x1) / 2, O.y1 + 0.02, Z1 + 0.012); body.add(hatch);
    const HW = O.x1 - O.x0 + 0.07, HH = O.y1 - O.y0 + 0.07, K = 560;
    box(HW, HH, 0.03, mint, 0, -HH / 2, 0, 0.014, hatch);
    let o;
    const out = label(HW, HH, K, (q, k) => {
      const px = 0.5 * k, w = wordmark(q, -9999, 0, px, C.ink, false).w;
      o = wordmark(q, (HW * k - w) / 2, 0.7 * k, px, C.ink, false);
      q.font = font(0.195 * k); q.textAlign = "center"; q.fillText("Bike repair at your door", (HW * k) / 2, 1.06 * k);
    });
    out.position.set(0, -HH / 2, 0.017); hatch.add(out);
    const os = (o.r / K) * 2.3;
    const oM = label(os, os, 900, (q, k) => wheelO(q, (os * k) / 2, (os * k) / 2, (o.r / K) * k, C.ink)); oM.position.set(o.ox / K - HW / 2, -o.oy / K, 0.018); hatch.add(oM);
    box(HW - 0.05, HH - 0.05, 0.008, cream, 0, -HH / 2, -0.018, 0.003, hatch);
    const day = label(HW, HH, K, (q, k) => {
      q.fillStyle = C.ink; q.textAlign = "center"; q.font = font(0.43 * k);
      q.fillText("Get on with", (HW * k) / 2, 0.61 * k); q.fillText("your day.", (HW * k) / 2, 1.08 * k);
    });
    day.rotation.x = Math.PI; day.position.set(0, -HH / 2, -0.0235); hatch.add(day);
    // outside trim
    box(1.9, 0.1, 0.05, ink, 0.01, 0.4, Z1, 0.024); box(0.36, 0.1, 0.05, ink, -2.02, 0.4, Z1, 0.024); box(0.34, 0.1, 0.05, ink, 2.01, 0.4, Z1, 0.024);
    for (const q of [-1, 1]) box(0.1, 0.16, 1.5, ink, q * 2.2, 0.46, (Z0 + Z1) / 2, 0.04);
    const gs = new T.Shape(); gs.moveTo(0.82, 1.4); gs.lineTo(0.82, 2.12); gs.quadraticCurveTo(0.82, 2.18, 0.88, 2.18); gs.lineTo(0.98, 2.18); gs.quadraticCurveTo(1.05, 2.18, 1.08, 2.1); gs.lineTo(1.4, 1.44); gs.quadraticCurveTo(1.42, 1.36, 1.36, 1.36); gs.lineTo(0.86, 1.36); gs.quadraticCurveTo(0.82, 1.36, 0.82, 1.4);
    const gl = S(new T.Mesh(new T.ExtrudeGeometry(gs, { depth: 0.006, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2 }), std("#24424a", 0.08, { envMapIntensity: 1.1 }))); gl.position.z = Z1 - 0.001; body.add(gl);
    const line = std("#5fae95", 0.6);
    box(0.009, 1.55, 0.006, line, 0.75, 1.4, Z1, 0.003); box(0.009, 0.9, 0.006, line, 1.5, 0.98, Z1, 0.003);
    box(0.14, 0.03, 0.03, ink, 0.88, 1.24, Z1 + 0.016, 0.012);
    box(0.05, 0.17, 0.12, ink, 1.4, 1.5, Z1 + 0.1, 0.025);
    box(0.05, 0.16, 0.2, std("#fff6de", 0.2, { emissive: "#ffe9b5", emissiveIntensity: 0.8 }), 2.16, 0.93, Z1 - 0.14, 0.02);
    box(0.04, 0.26, 0.1, std("#d93a1f", 0.3), -2.235, 1.1, Z1 - 0.1, 0.015);
    const wheels = [-1.38, 1.4].map((x) => {
      const w = new T.Group(); w.position.set(x, 0.34, Z1 - 0.13); v.add(w);
      w.add(disc(V(0, 0), 0.335, 0.2, M.tyre, 48), disc(V(0, 0, 0.075), 0.2, 0.08, cream, 40), disc(V(0, 0, 0.1), 0.05, 0.05, ink, 24));
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; w.add(disc(V(Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0.09), 0.03, 0.06, ink, 20)); }
      return w;
    });
    box(4.2, 0.4, 1.2, std("#101314", 0.9), 0, 0.58, (Z0 + Z1) / 2 - 0.1, 0.02);
    return { g: v, body, ph, hose, hatch, o: oM, wheels, lamp, O, SX, Z1 };
  };

  /* ───────── wooden people: turned body, round head, peg arms */
  window.makeDoll = ({ top, legs, skin, hair, style = "short" }) => {
    const d = new T.Group(), b = new T.Group(); d.add(b);
    const lathe = (pts, mat) => S(new T.Mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 48), mat));
    const wood = (c) => std(c, 0.5, { envMapIntensity: 0.4 });
    b.add(lathe([[0, 0], [0.165, 0], [0.18, 0.02], [0.182, 0.06], [0.176, 0.42]], wood(legs)));
    b.add(lathe([[0.176, 0.42], [0.182, 0.425], [0.18, 0.5], [0.165, 0.7], [0.13, 0.83], [0.075, 0.88], [0, 0.89]], wood(top)));
    const head = new T.Group(); head.position.y = 1.03; b.add(head);
    head.add(ball(V(0, 0), 0.165, wood(skin)));
    const hm = wood(hair);
    const cap = S(new T.Mesh(new T.SphereGeometry(0.175, 32, 20, 0, Math.PI * 2, 0, Math.PI * (style === "cap" ? 0.42 : 0.52)), hm)); cap.rotation.x = style === "cap" ? -0.05 : -0.42; cap.position.y = 0.008; head.add(cap);
    if (style === "bun") head.add(ball(V(0, 0.185, -0.06), 0.07, hm));
    if (style === "cap") { const pk = S(new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.018, 32), hm)); pk.position.set(0, 0.05, 0.12); pk.rotation.x = 0.12; head.add(pk); }
    const eye = std("#1d1a18", 0.4);
    for (const s of [-1, 1]) head.add(ball(V(s * 0.052, -0.015, 0.154), 0.0145, eye));
    const arms = [-1, 1].map((s) => {
      const p = new T.Group(); p.position.set(s * 0.165, 0.74, 0.02); b.add(p);
      p.add(rod(V(0, 0), V(0, -0.27, 0), 0.042, 0.036, wood(top)), ball(V(0, 0), 0.043, wood(top)), ball(V(0, -0.295, 0), 0.043, wood(skin)));
      return p;
    });
    return { g: d, b, head, arms };
  };
})();
