/* Wrenwater's harbour, built in metres. The channel runs along z (the boat travels toward -z),
   quays at x = +-12, water at y = 0. Everything with words on it is a real surface: the bridge girder,
   the boat's hull and cabin, the enamel board on the pontoon. */
(() => {
  const T = window.THREE;
  const V = (x, y, z = 0) => new T.Vector3(x, y, z);
  const COL = { paper: "#EFE7DA", ink: "#0F2233", amber: "#F2A541", dark: "#16304A", muted: "#6E7C88", lamp: "#FFD9A3" };
  window.COL = COL;
  window.V3 = V;

  // deterministic noise: never Math.random() in a render
  const rnd = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
  window.rnd = rnd;

  const canvasTex = (w, h, draw, srgb = true) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  window.canvasTex = canvasTex;
  const std = (color, roughness = 0.7, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

  /* a soft additive glow, for lamps, windows of the boat and car lights */
  const glowTex = canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.18, "rgba(255,255,255,0.55)");
    r.addColorStop(0.45, "rgba(255,255,255,0.12)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }, false);
  const glow = (color, size, strength = 1) => {
    const m = new T.SpriteMaterial({ map: glowTex, color: new T.Color(color).multiplyScalar(strength), blending: T.AdditiveBlending, depthWrite: false, transparent: true });
    const s = new T.Sprite(m); s.scale.set(size, size, 1); s.renderOrder = 5;
    return s;
  };

  /* text painted on a plane: draw(g, pxPerMetre) in canvas pixels */
  const LABELS = [];
  const label = (w, h, ppm, draw, mat = {}) => {
    const map = canvasTex(Math.round(w * ppm), Math.round(h * ppm), (g) => draw(g, ppm));
    const { glow: lit = 0, ...rest } = mat;
    const extra = lit ? { emissive: "#ffffff", emissiveMap: map, emissiveIntensity: lit } : {};
    const m = new T.Mesh(new T.PlaneGeometry(w, h), std("#ffffff", 0.55, { map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra, ...rest }));
    LABELS.push(m);
    return m;
  };
  const font = (weight, px, fam = "Fraunces", style = "normal") => `${style} ${weight} ${px}px "${fam}"`;
  window.font = font;

  window.buildHarbour = () => {
    const world = new T.Group();
    const lights = [];

    /* ── sky: blue hour, with the last warm band low in the west ── */
    const sky = new T.Mesh(new T.SphereGeometry(500, 48, 24), new T.MeshBasicMaterial({ side: T.BackSide, depthWrite: false, fog: false, map: canvasTex(8, 512, (g) => {
      const l = g.createLinearGradient(0, 0, 0, 512);
      l.addColorStop(0.0, "#040a14"); l.addColorStop(0.3, "#0b1a30"); l.addColorStop(0.42, "#1a2f4d");
      l.addColorStop(0.475, "#4a5670"); l.addColorStop(0.497, "#b97a5a"); l.addColorStop(0.5, "#d58e5e"); l.addColorStop(0.515, "#5d5a66"); l.addColorStop(0.55, "#2a3142"); l.addColorStop(1, "#1a2030");
      g.fillStyle = l; g.fillRect(0, 0, 8, 512);
    }) }));
    sky.renderOrder = -10;
    world.add(sky);

    /* ── quay walls, pavements and warehouses on both sides ── */
    const stone = canvasTex(512, 256, (g) => {
      g.fillStyle = "#2c3238"; g.fillRect(0, 0, 512, 256);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) {
        const x = c * 64 - (r % 2) * 32, y = r * 32, k = 36 + rnd(r * 13 + c, 3) * 22;
        g.fillStyle = `rgb(${k},${k + 4},${k + 9})`; g.fillRect(x + 2, y + 2, 60, 28);
      }
      g.fillStyle = "rgba(20,40,40,0.55)"; g.fillRect(0, 222, 512, 34); // weed line at the water
    });
    stone.wrapS = stone.wrapT = T.RepeatWrapping; stone.repeat.set(40, 1);
    for (const s of [-1, 1]) {
      const wall = new T.Mesh(new T.BoxGeometry(0.6, 1.8, 220), std("#ffffff", 0.9, { map: stone }));
      wall.position.set(s * 12.3, 0.5, -50); world.add(wall);
      const pave = new T.Mesh(new T.BoxGeometry(10, 0.3, 220), std("#3a3f45", 0.8));
      pave.position.set(s * 17.4, 1.25, -50); world.add(pave);
      const edge = new T.Mesh(new T.BoxGeometry(0.7, 0.14, 220), std("#8c8478", 0.7));
      edge.position.set(s * 12.3, 1.45, -50); world.add(edge);
      // warehouses: brick boxes with lit windows, in a row along the quay
      let z = 30, i = 0;
      while (z > -170) {
        const w = 9 + rnd(i, s + 7) * 9, h = 6 + rnd(i, s + 9) * 8, d = 12;
        const brick = ["#4a2f29", "#3b2b2a", "#54392d", "#2f2a2c", "#463a33"][Math.floor(rnd(i, s + 11) * 5)];
        const cols = Math.max(3, Math.round(w / 2.2)), rows = Math.max(3, Math.round(h / 3.1));
        const face = (lit) => canvasTex(512, 512, (g) => {
          g.fillStyle = lit ? "#000" : brick; g.fillRect(0, 0, 512, 512);
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            const on = rnd(i * 97 + r * 11 + c, s + 21) < 0.32;
            const x = (c + 0.25) * (512 / cols), y = (r + 0.22) * (512 / rows), ww = 0.5 * (512 / cols), hh = 0.55 * (512 / rows);
            if (lit) { if (on) { g.fillStyle = rnd(i + r + c, 4) < 0.7 ? "#ffcf8f" : "#ffe7c2"; g.fillRect(x, y, ww, hh); } }
            else { g.fillStyle = on ? "#c9a476" : "#1c2026"; g.fillRect(x, y, ww, hh); }
          }
        });
        const mat = std("#ffffff", 0.85, { map: face(false), emissive: "#ffffff", emissiveMap: face(true), emissiveIntensity: 1.1 });
        const b = new T.Mesh(new T.BoxGeometry(d, h, w), mat);
        b.position.set(s * (24 + rnd(i, s + 5) * 3), 1.4 + h / 2, z - w / 2);
        world.add(b);
        z -= w + 0.4; i++;
      }
    }

    // the city beyond the quays, so no view ever runs out of world
    for (const s of [-1, 1]) { const gr = new T.Mesh(new T.PlaneGeometry(400, 500), std("#1c2026", 0.95)); gr.rotation.x = -Math.PI / 2; gr.position.set(s * 212.6, 1.36, -60); world.add(gr); }
    for (const s of [-1, 1]) for (let k = 0; k < 16; k++) {
      const w = 14 + rnd(k, s + 40) * 16, h = 14 + rnd(k, s + 41) * 22;
      const mat = std("#ffffff", 0.9, { map: canvasTex(64, 128, (g) => { g.fillStyle = "#1a1d24"; g.fillRect(0, 0, 64, 128); }), emissive: "#ffffff", emissiveIntensity: 0.9, emissiveMap: canvasTex(128, 256, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, 128, 256); for (let r = 0; r < 26; r++) for (let c = 0; c < 10; c++) if (rnd(k * 300 + r * 10 + c, s + 44) < 0.18) { g.fillStyle = "#e9b878"; g.fillRect(c * 12.8 + 3, r * 9.8 + 2, 6, 5); } }) });
      const bb = new T.Mesh(new T.BoxGeometry(16, h, w), mat); bb.position.set(s * (48 + rnd(k, s + 42) * 20), 1.4 + h / 2, 40 - k * 16); world.add(bb);
    }

    /* ── lamps along both quays: dark posts, warm globes ── */
    const postMat = std("#1a2128", 0.5, { metalness: 0.6 });
    const globeMat = new T.MeshStandardMaterial({ color: "#000", emissive: COL.lamp, emissiveIntensity: 6 });
    const lamps = [];
    const lamp = (x, y, z, withLight = true, glowSize = 2.2) => {
      const g = new T.Group();
      const post = new T.Mesh(new T.CylinderGeometry(0.06, 0.09, 3.6, 10), postMat); post.position.y = 1.8; g.add(post);
      const cap = new T.Mesh(new T.ConeGeometry(0.26, 0.2, 10), postMat); cap.position.y = 3.95; g.add(cap);
      const globe = new T.Mesh(new T.SphereGeometry(0.17, 16, 10), globeMat); globe.position.y = 3.72; g.add(globe);
      const gl = glow(COL.lamp, glowSize, 0.9); gl.position.y = 3.72; g.add(gl);
      g.position.set(x, y, z); world.add(g);
      if (withLight) { const l = new T.PointLight(COL.lamp, 26, 16, 2); l.position.set(x, y + 3.5, z); world.add(l); lights.push(l); }
      lamps.push(g); return g;
    };
    for (let z = 14; z > -120; z -= 11) for (const s of [-1, 1]) lamp(s * 12.8, 1.4, z + (s > 0 ? 5 : 0), z > -100);

    /* ── the bridge at z = -30: a deep navy plate girder with the headline painted on it ── */
    const bridge = new T.Group(); bridge.position.z = -30; world.add(bridge);
    const girderMat = std(COL.dark, 0.55, { metalness: 0.2 });
    const girder = new T.Mesh(new T.BoxGeometry(34, 2.85, 0.5), girderMat); girder.position.set(0, 4.4, 0.9); bridge.add(girder);
    const deck = new T.Mesh(new T.BoxGeometry(34, 0.35, 9), std("#22272d", 0.9)); deck.position.set(0, 5.6, -3.2); bridge.add(deck);
    const under = new T.Mesh(new T.BoxGeometry(34, 2.4, 0.5), girderMat); under.position.set(0, 4.45, -7.4); bridge.add(under);
    for (const s of [-1, 1]) { const ab = new T.Mesh(new T.BoxGeometry(5, 6, 10), std("#3a3f45", 0.9, { map: stone })); ab.position.set(s * 15, 3, -3.2); bridge.add(ab); }
    // railing along the top of the girder
    const rail = new T.Mesh(new T.BoxGeometry(34, 0.07, 0.07), postMat); rail.position.set(0, 6.75, 0.9); bridge.add(rail);
    for (let x = -16; x <= 16; x += 1.1) { const p = new T.Mesh(new T.BoxGeometry(0.05, 1.0, 0.05), postMat); p.position.set(x, 6.2, 0.9); bridge.add(p); }
    // rivet line and the headline: words painted on the girder's face
    const GW = 18, GH = 2.65;
    const headline = label(GW, GH, 180, (g, k) => {
      const W = GW * k, H = GH * k;
      g.fillStyle = "rgba(239,231,218,0.35)";
      for (let x = 0.2 * k; x < W; x += 0.32 * k) { g.beginPath(); g.arc(x, 0.1 * k, 0.03 * k, 0, 7); g.fill(); g.beginPath(); g.arc(x, H - 0.1 * k, 0.03 * k, 0, 7); g.fill(); }
      g.textBaseline = "alphabetic"; g.textAlign = "center";
      // headline first, fitted to 80% of the girder (max 1.35 m); "tonight." takes the one accent
      const a = "Float home ", b = "tonight.";
      g.font = font(600, 100); const w100 = g.measureText(a + b).width;
      const size = Math.min(1.35 * k, (100 * 0.8 * W) / w100); g.font = font(600, size);
      const cap = g.measureText("FH").actualBoundingBoxAscent, desc = g.measureText("g").actualBoundingBoxDescent;
      // eyebrow, spaced by ink: gap = 0.3 x the headline's cap
      g.font = font(500, 0.36 * k, "Plex Mono");
      const ecap = g.measureText("W").actualBoundingBoxAscent;
      const blockH = ecap + 0.3 * cap + cap + desc;
      const top = (H - blockH) / 2 - 0.02 * cap;
      g.fillStyle = COL.paper;
      if ("letterSpacing" in g) g.letterSpacing = `${0.03 * k}px`;
      g.fillText("WRENWATER · NEW EVENING ROUTE", W / 2, top + ecap);
      if ("letterSpacing" in g) g.letterSpacing = "0px";
      const base = top + ecap + 0.3 * cap + cap;
      g.font = font(600, size);
      const wa = g.measureText(a).width, wb = g.measureText(b).width, x0 = W / 2 - (wa + wb) / 2;
      g.textAlign = "left";
      g.fillStyle = COL.paper; g.fillText(a, x0, base);
      g.fillStyle = COL.amber; g.fillText(b, x0 + wa, base);
    });
    headline.position.set(0, 4.4, 1.16); bridge.add(headline);
    // the girder is washed by two warm uplights on the quay
    for (const x of [-11.4, 11.4]) { const l = new T.SpotLight("#ffd7a6", 220, 0, 0.9, 0.7, 2); l.position.set(x, 1.7, -24); l.target.position.set(x * 0.35, 4.5, -29); world.add(l, l.target); lights.push(l); }
    for (const s of [-1, 1]) lamp(s * 10.5, 5.75, -29.0, false, 2.6);

    /* ── traffic stuck on the bridge: a line of cars, brake lights on ── */
    const cars = [];
    const carCols = ["#5b6670", "#2e3640", "#8a8f94", "#3f2f36", "#6a5a48", "#1f2a33", "#7a7f88"];
    const makeCar = (i, lane) => {
      const g = new T.Group();
      const col = carCols[Math.floor(rnd(i, lane + 31) * carCols.length)];
      const body = new T.Mesh(new T.RoundedBoxGeometry(4.2, 0.75, 1.8, 3, 0.18), std(col, 0.35, { metalness: 0.5 })); body.position.y = 0.6; g.add(body);
      const cab = new T.Mesh(new T.RoundedBoxGeometry(2.3, 0.6, 1.6, 3, 0.2), std("#10161c", 0.15, { metalness: 0.4 })); cab.position.set(-0.2, 1.2, 0); g.add(cab);
      const dir = lane === 0 ? 1 : -1; // lane 0 drives toward +x: its tail lights are on its -x end
      const tail = new T.Mesh(new T.BoxGeometry(0.06, 0.16, 1.5), new T.MeshStandardMaterial({ color: "#000", emissive: "#ff2a1a", emissiveIntensity: 5 }));
      tail.position.set(-2.1 * dir, 0.75, 0); g.add(tail);
      const head = new T.Mesh(new T.BoxGeometry(0.06, 0.14, 1.4), new T.MeshStandardMaterial({ color: "#000", emissive: "#fff2dc", emissiveIntensity: 5 }));
      head.position.set(2.1 * dir, 0.7, 0); g.add(head);
      const tg = glow("#ff3a22", 1.6, 1.0); tg.position.set(-2.2 * dir, 0.75, 0.3); g.add(tg);
      const hg = glow("#fff0d8", 1.5, 0.8); hg.position.set(2.2 * dir, 0.7, 0.3); g.add(hg);
      return { g, tail, tg, dir };
    };
    for (let lane = 0; lane < 2; lane++) for (let i = 0; i < 9; i++) {
      const c = makeCar(i, lane);
      c.x0 = -21 + i * 5.1 + lane * 2.3 + rnd(i, lane) * 0.4;
      c.g.position.set(c.x0, 5.78, -30 - 1.4 - lane * 3.2);
      world.add(c.g); cars.push(c);
    }

    /* ── the pontoon stop, right quay, z = -66 ── */
    const pontoon = new T.Group(); pontoon.position.set(0, 0, -66); world.add(pontoon);
    const plank = canvasTex(512, 128, (g) => { g.fillStyle = "#5b4a3d"; g.fillRect(0, 0, 512, 128); for (let i = 0; i < 16; i++) { const k = 70 + rnd(i, 9) * 30; g.fillStyle = `rgb(${k + 20},${k},${k - 14})`; g.fillRect(0, i * 8 + 1, 512, 6); } });
    plank.wrapS = plank.wrapT = T.RepeatWrapping; plank.repeat.set(2, 3);
    const pdeck = new T.Mesh(new T.BoxGeometry(4.6, 0.36, 12), std("#ffffff", 0.85, { map: plank })); pdeck.position.set(9.6, 0.2, 0); pontoon.add(pdeck);
    const pfloat = new T.Mesh(new T.BoxGeometry(4.5, 0.4, 11.8), std("#20262c", 0.6)); pfloat.position.set(9.6, -0.1, 0); pontoon.add(pfloat);
    const fender = new T.Mesh(new T.BoxGeometry(0.16, 0.22, 11.6), std(COL.paper, 0.5)); fender.position.set(7.3, 0.28, 0); pontoon.add(fender);
    // the stop: post, enamel board, hood lamp above it
    const BW = 1.25, BH = 1.6, BY = 2.45;
    const stop = new T.Group(); stop.position.set(7.9, 0.38, 0.6); pontoon.add(stop);
    const spost = new T.Mesh(new T.CylinderGeometry(0.06, 0.07, 3.7, 12), postMat); spost.position.set(0.1, 1.85, 0); stop.add(spost);
    const plate = new T.Mesh(new T.RoundedBoxGeometry(0.04, BH, BW, 4, 0.02), std(COL.ink, 0.28, { metalness: 0.1 }));
    plate.position.set(0.15, BY - 0.38, 0); stop.add(plate);
    const board = label(BW, BH, 900, (g, k) => {
      const W = BW * k, H = BH * k, P = 0.075 * k;
      g.strokeStyle = "rgba(239,231,218,0.55)"; g.lineWidth = 0.008 * k; g.strokeRect(P * 0.6, P * 0.6, W - P * 1.2, H - P * 1.2);
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      const set = (wt, px, fam, style) => { g.font = font(wt, px, fam, style); };
      const track = (px) => { if ("letterSpacing" in g) g.letterSpacing = `${px}px`; };
      // wordmark
      set(500, 0.07 * k, "Plex Mono"); track(0.03 * k); g.fillStyle = COL.paper; g.fillText("WRENWATER", W / 2, 0.215 * k); track(0);
      g.fillStyle = "rgba(239,231,218,0.35)"; g.fillRect(W / 2 - 0.08 * k, 0.27 * k, 0.16 * k, 0.004 * k);
      // the promise: every 20 min
      set(400, 0.15 * k); g.fillStyle = COL.paper; g.fillText("Every", W / 2, 0.52 * k);
      let s = 100; set(600, s); s = Math.min(0.34 * k, (100 * (W - 2.6 * P)) / g.measureText("20 min").width); set(600, s);
      g.fillText("20 min", W / 2, 0.52 * k + 0.07 * k + s * 0.7);
      // price: the one accent
      const py = 1.2 * k;
      set(600, 0.17 * k); const p1 = "£3", p2 = " a ride";
      const w1 = g.measureText(p1).width; set(400, 0.17 * k); const w2 = g.measureText(p2).width;
      const x0 = W / 2 - (w1 + w2) / 2; g.textAlign = "left";
      set(600, 0.17 * k); g.fillStyle = COL.amber; g.fillText(p1, x0, py);
      set(400, 0.17 * k); g.fillStyle = COL.paper; g.fillText(p2, x0 + w1, py);
      g.textAlign = "center";
      // sign-off
      set(400, 0.085 * k, "Fraunces", "italic"); g.fillStyle = "rgba(239,231,218,0.82)"; g.fillText("See you on the water.", W / 2, 1.43 * k);
    }, { roughness: 0.3 });
    board.rotation.y = Math.PI / 2; board.position.set(0.18, BY - 0.38, 0); stop.add(board);
    const arm = new T.Mesh(new T.BoxGeometry(0.5, 0.05, 0.05), postMat); arm.position.set(0.32, 3.62, 0); stop.add(arm);
    const hood = new T.Mesh(new T.ConeGeometry(0.2, 0.18, 14, 1, true), postMat); hood.position.set(0.55, 3.55, 0); stop.add(hood);
    const sbulb = new T.Mesh(new T.SphereGeometry(0.07, 12, 8), globeMat); sbulb.position.set(0.55, 3.47, 0); stop.add(sbulb);
    const sglow = glow(COL.lamp, 1.1, 0.6); sglow.position.set(0.55, 3.45, 0); stop.add(sglow);
    const boardLight = new T.SpotLight("#ffd9a8", 12, 6, 0.9, 0.7, 2);
    boardLight.position.set(8.9, 3.85, -66 + 0.6); boardLight.target.position.set(8.05, 2.3, -66 + 0.6);
    world.add(boardLight, boardLight.target);
    // pontoon fill: a couple of bollards
    for (const z of [-4.5, 4.5]) { const bo = new T.Mesh(new T.CylinderGeometry(0.12, 0.14, 0.45, 12), postMat); bo.position.set(7.6, 0.6, z); pontoon.add(bo); }

    /* ── Wrenwater: a small electric water taxi. Bow toward local -z. ── */
    const boat = new T.Group();
    const hullShape = new T.Shape();
    hullShape.moveTo(-1.1, -3.0);
    hullShape.quadraticCurveTo(-1.15, -3.25, -0.9, -3.3); hullShape.lineTo(0.9, -3.3); hullShape.quadraticCurveTo(1.15, -3.25, 1.1, -3.0);
    hullShape.lineTo(1.1, 0.9); hullShape.quadraticCurveTo(1.05, 2.4, 0, 3.4); hullShape.quadraticCurveTo(-1.05, 2.4, -1.1, 0.9); hullShape.lineTo(-1.1, -3.0);
    const extr = (shape, depth, bevel = 0.04) => { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 }); g.rotateX(-Math.PI / 2); return g; };
    const hull = new T.Mesh(extr(hullShape, 0.95), std(COL.dark, 0.32, { metalness: 0.15 })); hull.position.y = -0.3; boat.add(hull);
    const strake = new T.Mesh(extr(hullShape, 0.06, 0.06), std(COL.amber, 0.45)); strake.scale.set(1.03, 1, 1.02); strake.position.y = 0.66; boat.add(strake);
    const deckB = new T.Mesh(extr(hullShape, 0.02, 0.0), std("#8a7560", 0.8)); deckB.scale.set(0.95, 1, 0.97); deckB.position.y = 0.66; boat.add(deckB);
    // cabin: cream panels, warm windows, people inside
    const CL = 3.7, CWd = 1.86, CH = 1.4, CZ = 0.25;
    const cabinFace = (len, lit) => canvasTex(1536, Math.round(1536 * CH / len), (g, w, h) => {
      g.fillStyle = lit ? "#000" : COL.paper; g.fillRect(0, 0, w, h);
      const n = Math.max(1, Math.round(len / 0.95)), gap = w * 0.035, ww = (w - gap * (n + 1)) / n, top = h * 0.12, wh = h * 0.5;
      for (let i = 0; i < n; i++) {
        const x = gap + i * (ww + gap);
        if (lit) {
          const gr = g.createLinearGradient(0, top, 0, top + wh); gr.addColorStop(0, "#ffd49a"); gr.addColorStop(1, "#f3a85a");
          g.fillStyle = gr; g.fillRect(x, top, ww, wh);
          // a passenger's head and shoulders against the light
          if (rnd(i, len * 7) < 0.55) { // someone sitting by the window, soft through the glass
            g.save(); g.filter = `blur(${Math.round(wh * 0.05)}px)`; g.fillStyle = "rgba(40,24,16,0.85)";
            const cx = x + ww * (0.25 + 0.5 * rnd(i, 3)), r = wh * (0.12 + 0.03 * rnd(i, 5)), tilt = (rnd(i, 8) - 0.5) * 0.3;
            g.beginPath(); g.ellipse(cx, top + wh * 0.6, r * 0.9, r * 1.1, tilt, 0, 7); g.fill();
            g.beginPath(); g.moveTo(cx - r * 2.6, top + wh + 2); g.quadraticCurveTo(cx - r * 2.2, top + wh * 0.8, cx, top + wh * 0.78); g.quadraticCurveTo(cx + r * 2.2, top + wh * 0.8, cx + r * 2.6, top + wh + 2); g.fill();
            g.restore();
          }
          // seat backs and a ceiling light strip
          g.fillStyle = "rgba(120,60,30,0.35)"; g.fillRect(x, top + wh * 0.88, ww, wh * 0.12);
        } else { g.fillStyle = "#2a2a2a"; g.fillRect(x, top, ww, wh); }
      }
      if (!lit && len > 2) { // the cabin's own label, below the windows
        g.fillStyle = COL.ink; g.font = font(500, h * 0.15, "Plex Mono"); g.textAlign = "center"; g.textBaseline = "middle";
        if ("letterSpacing" in g) g.letterSpacing = `${h * 0.02}px`;
        g.fillText("ELECTRIC WATER TAXI", w / 2, h * 0.78);
      }
    });
    const cabMat = (len) => std("#ffffff", 0.5, { map: cabinFace(len, false), emissive: "#ffffff", emissiveMap: cabinFace(len, true), emissiveIntensity: 2.2 });
    const plain = std(COL.paper, 0.5);
    const sideM = cabMat(CL), endM = cabMat(CWd);
    const cabin = new T.Mesh(new T.BoxGeometry(CWd, CH, CL), [sideM, sideM, plain, plain, endM, endM]);
    cabin.position.set(0, 0.7 + CH / 2, CZ); boat.add(cabin);
    const roof = new T.Mesh(new T.RoundedBoxGeometry(CWd + 0.22, 0.1, CL + 0.5, 3, 0.04), std(COL.paper, 0.45)); roof.position.set(0, 0.7 + CH + 0.06, CZ); boat.add(roof);
    const cabinGlow = new T.PointLight("#ffc98a", 3.5, 5, 2); cabinGlow.position.set(0, 1.3, CZ); boat.add(cabinGlow);
    // nav lights: white masthead, red port, green starboard
    const nav = (c, x, y, z, s) => { const m = new T.Mesh(new T.SphereGeometry(0.05, 10, 6), new T.MeshStandardMaterial({ color: "#000", emissive: c, emissiveIntensity: 6 })); m.position.set(x, y, z); boat.add(m); const g = glow(c, s, 0.8); g.position.set(x, y, z); boat.add(g); };
    nav("#ffffff", 0, 2.45, -1.2, 0.9); nav("#ff3b30", -0.98, 1.0, -1.55, 0.6); nav("#3dff8a", 0.98, 1.0, -1.55, 0.6);
    const mast = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.35, 8), postMat); mast.position.set(0, 2.25, -1.2); boat.add(mast);
    // the wordmark on both sides of the hull
    const WM = 3.1, WH = 0.62;
    for (const s of [-1, 1]) {
      const wm = label(WM, WH, 500, (g, k) => {
        g.fillStyle = COL.paper; g.textAlign = "center"; g.textBaseline = "alphabetic";
        let sz = 100; g.font = font(600, sz); sz = Math.min(0.5 * k, (100 * WM * 0.94 * k) / g.measureText("Wrenwater").width); g.font = font(600, sz);
        g.fillText("Wrenwater", (WM * k) / 2, WH * k * 0.74);
      }, { roughness: 0.4, glow: 0.32 });
      wm.rotation.y = s * Math.PI / 2; wm.position.set(s * 1.152, 0.27, 1.0); boat.add(wm);
    }
    world.add(boat);

    return { labels: LABELS, world, sky, lights, lamps, cars, boat, bridge, pontoon, stop, COL };
  };
})();
