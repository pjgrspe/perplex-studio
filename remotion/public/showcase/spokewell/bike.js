/* A bicycle built part by part. Metres. Faces +x, drivetrain side towards +z, ground at y = 0. */
(() => {
  const T = window.THREE;
  const V = (x, y, z = 0) => new T.Vector3(x, y, z);
  const WR = 0.345; // wheel radius to the tread
  const REAR = V(-0.5, WR), FRONT = V(0.535, WR), BB = V(-0.065, 0.285);
  const SEAT = V(-0.215, 0.78), HEADT = V(0.335, 0.83), HEADB = V(0.375, 0.68);

  const shadow = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  function rod(a, b, r1, r2 = r1, mat, seg = 18) {
    const d = b.clone().sub(a);
    const m = shadow(new T.Mesh(new T.CylinderGeometry(r2, r1, d.length(), seg), mat));
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1), d.normalize());
    return m;
  }
  function bend(pts, r, mat, seg = 40, closed = false) {
    return shadow(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed, "catmullrom", 0.5), seg, r, 12, closed), mat));
  }
  const ball = (p, r, mat) => { const m = shadow(new T.Mesh(new T.SphereGeometry(r, 20, 14), mat)); m.position.copy(p); return m; };
  const disc = (p, r, h, mat, seg = 40) => { const m = shadow(new T.Mesh(new T.CylinderGeometry(r, r, h, seg), mat)); m.rotation.x = Math.PI / 2; m.position.copy(p); return m; };

  /* toothed ring with spider cut-outs, in the xy plane */
  function sprocket(r, teeth, holes, mat, depth = 0.004) {
    const s = new T.Shape();
    const n = teeth * 6;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r + 0.0042 * Math.max(-0.4, Math.cos(a * teeth));
      s[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    for (let k = 0; k < holes; k++) {
      const a0 = (k / holes) * Math.PI * 2 + 0.16, a1 = ((k + 1) / holes) * Math.PI * 2 - 0.16;
      const p = new T.Path();
      p.absarc(0, 0, r * 0.84, a0, a1, false);
      p.absarc(0, 0, r * 0.42, a1 - 0.12, a0 + 0.12, true);
      s.holes.push(p);
    }
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 1, curveSegments: 10 });
    return shadow(new T.Mesh(g, mat));
  }

  function wheel(M) {
    const g = new T.Group(), spin = new T.Group();
    const rim = shadow(new T.Mesh(new T.TorusGeometry(0.303, 0.0125, 12, 90), M.steel));
    spin.add(rim);
    const n = 28, sp = new T.InstancedMesh(new T.CylinderGeometry(0.0011, 0.0011, 1, 6), M.steel, n);
    sp.castShadow = true;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, lace = (i % 4 < 2 ? 1 : -1) * 0.9, side = i % 2 ? 1 : -1;
      const p = V(Math.cos(a + lace) * 0.021, Math.sin(a + lace) * 0.021, side * 0.028), q = V(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
      const d = q.clone().sub(p), L = d.length();
      sp.setMatrixAt(i, new T.Matrix4().compose(p.clone().addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(V(0, 1), d.normalize()), V(1, L, 1)));
    }
    spin.add(sp);
    const hub = disc(V(0, 0), 0.014, 0.07, M.steel); spin.add(hub);
    spin.add(disc(V(0, 0, 0.03), 0.024, 0.004, M.steel), disc(V(0, 0, -0.03), 0.024, 0.004, M.steel));
    const refl = shadow(new T.Mesh(new T.RoundedBoxGeometry(0.085, 0.03, 0.014, 3, 0.006), M.reflector));
    refl.position.set(0, 0.215, 0.006); spin.add(refl);
    const refl2 = refl.clone(); refl2.position.set(0, -0.215, 0.006); spin.add(refl2);
    spin.add(rod(V(0.295, 0), V(0.262, 0), 0.0028, 0.0028, M.steel, 8));
    const tread = shadow(new T.Mesh(new T.TorusGeometry(0.3225, 0.0225, 20, 110), M.tyre));
    const wall = shadow(new T.Mesh(new T.TorusGeometry(0.3145, 0.0222, 18, 110), M.gum));
    const tyres = [tread, wall].map((m) => ({ m, base: m.geometry.attributes.position.array.slice() }));
    g.add(spin, tread, wall);
    let last = -1;
    /** air: 1 = hard, 0 = flat on the floor. Returns how far the axle sits down. */
    const setAir = (air) => {
      const drop = 0.03 * (1 - air);
      if (Math.abs(air - last) > 1e-4) {
        last = air;
        for (const { m, base } of tyres) {
          const p = m.geometry.attributes.position, a = p.array, floor = -(WR - drop);
          for (let i = 0; i < a.length; i += 3) {
            const y = base[i + 1], z = base[i + 2];
            const low = Math.max(0, Math.min(1, (-y - 0.24) / 0.08));
            const over = Math.max(0, floor - y);
            const sag = (1 - air) * low * (Math.hypot(base[i], y) > 0.318 ? 1 : 0.5);
            a[i] = base[i] * (1 + 0.012 * sag);
            a[i + 1] = y + over;
            a[i + 2] = z * (1 + 1.15 * sag);
          }
          p.needsUpdate = true;
          m.geometry.computeVertexNormals();
        }
      }
      return drop;
    };
    return { g, spin, setAir };
  }

  /* chain: a closed loop sampled by arc length */
  const CZ = 0.052, R1 = 0.036, R2 = 0.088, LINKS = 108;
  function resample(pts, n) {
    const L = [0];
    for (let i = 1; i <= pts.length; i++) L.push(L[i - 1] + pts[i % pts.length].distanceTo(pts[i - 1]));
    const total = L[pts.length], out = [];
    let k = 0;
    for (let i = 0; i < n; i++) {
      const s = (i / n) * total;
      while (L[k + 1] < s) k++;
      out.push(pts[k].clone().lerp(pts[(k + 1) % pts.length], (s - L[k]) / (L[k + 1] - L[k])));
    }
    return out;
  }
  const DENSE = 1296;
  const LOOP_ON = (() => {
    const d = BB.clone().sub(REAR), phi = Math.atan2(d.y, d.x), al = Math.acos((R1 - R2) / d.length()), pts = [];
    const arc = (c, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(V(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r)); } };
    arc(BB, R2, phi + al, phi - al, 60);
    arc(REAR, R1, phi - al, phi + al - Math.PI * 2, 40);
    return resample(pts, DENSE);
  })();
  const LOOP_OFF = (() => {
    const pts = [], r = 0.027;
    const run = (a, b, sag, n = 40) => { for (let i = 0; i < n; i++) { const u = i / n; pts.push(V(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - 4 * sag * u * (1 - u))); } };
    const arc = (c, rr, a0, a1, n) => { for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(V(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr)); } };
    arc(BB, r, Math.PI * 0.62, -Math.PI * 0.42, 16);
    run(V(BB.x + 0.008, BB.y - r), V(REAR.x + 0.02, REAR.y - R1), 0.205);
    arc(REAR, R1, -Math.PI * 0.45, -Math.PI * 1.6, 30);
    run(V(REAR.x + 0.01, REAR.y + R1), V(BB.x - 0.01, BB.y + r), 0.05);
    return resample(pts, DENSE);
  })();

  window.makeBike = (M) => {
    const bike = new T.Group();
    const F = M.frame;
    const add = (...m) => { bike.add(...m); return m[0]; };
    // main triangle
    add(rod(BB, SEAT, 0.0165, 0.0165, F), rod(SEAT.clone().add(V(0.005, -0.03)), HEADT.clone().add(V(0.003, -0.02)), 0.0155, 0.0155, F), rod(BB, HEADB.clone().add(V(-0.004, 0.015)), 0.0195, 0.0195, F), rod(HEADT.clone().add(V(-0.005, 0.02)), HEADB.clone().add(V(0.006, -0.02)), 0.0225, 0.0225, F));
    add(disc(BB, 0.024, 0.075, F));
    add(ball(SEAT.clone().add(V(0, -0.028)), 0.0195, F));
    for (const s of [-1, 1]) {
      add(rod(V(BB.x - 0.02, BB.y, s * 0.02), V(REAR.x, REAR.y, s * 0.062), 0.011, 0.008, F), rod(V(SEAT.x, SEAT.y - 0.03, s * 0.014), V(REAR.x, REAR.y, s * 0.062), 0.009, 0.0075, F));
      add(disc(V(REAR.x, REAR.y, s * 0.066), 0.016, 0.006, M.steel), disc(V(REAR.x, REAR.y, s * 0.072), 0.009, 0.01, M.dark, 6));
    }
    // seat post, clamp, saddle
    const post = V(-0.245, 0.885);
    add(rod(SEAT, post, 0.0125, 0.0125, M.steel), rod(SEAT.clone().add(V(0.004, -0.012)), SEAT.clone().add(V(-0.002, 0.008)), 0.021, 0.021, M.steel));
    const sh = new T.Shape();
    sh.moveTo(0.16, 0); sh.bezierCurveTo(0.165, 0.02, 0.13, 0.024, 0.1, 0.026); sh.bezierCurveTo(0.02, 0.03, -0.04, 0.085, -0.1, 0.082); sh.bezierCurveTo(-0.135, 0.08, -0.14, 0.045, -0.14, 0);
    sh.bezierCurveTo(-0.14, -0.045, -0.135, -0.08, -0.1, -0.082); sh.bezierCurveTo(-0.04, -0.085, 0.02, -0.03, 0.1, -0.026); sh.bezierCurveTo(0.13, -0.024, 0.165, -0.02, 0.16, 0);
    const saddle = shadow(new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.014, bevelSegments: 5, curveSegments: 24 }), M.leather));
    saddle.rotation.x = -Math.PI / 2; saddle.position.set(-0.012, 0.02, 0);
    const seat = new T.Group(); seat.position.copy(post); seat.add(saddle); add(seat);
    for (const s of [-1, 1]) seat.add(rod(V(-0.1, 0.012, s * 0.02), V(0.1, 0.012, s * 0.02), 0.0035, 0.0035, M.steel, 8));
    // fork
    const crown = V(0.387, 0.645);
    add(rod(HEADB.clone().add(V(0.003, -0.012)), crown, 0.02, 0.023, F));
    const fork = new T.Group(); add(fork);
    for (const s of [-1, 1]) {
      fork.add(bend([V(crown.x - 0.002, crown.y + 0.012, s * 0.018), V(crown.x + 0.006, crown.y - 0.02, s * 0.046), V(0.455, 0.47, s * 0.05), V(FRONT.x - 0.022, 0.385, s * 0.05), V(FRONT.x, FRONT.y, s * 0.05)], 0.0098, F));
      fork.add(disc(V(FRONT.x, FRONT.y, s * 0.056), 0.014, 0.008, M.steel), disc(V(FRONT.x, FRONT.y, s * 0.064), 0.008, 0.01, M.dark, 6));
    }
    // stem, bars, grips, levers, cables
    const st = V(0.322, 0.885), clampP = V(0.392, 0.915);
    add(rod(HEADT.clone().add(V(-0.005, 0.02)), st, 0.0145, 0.0145, M.steel), rod(st, clampP, 0.0125, 0.0125, M.steel), ball(st, 0.0165, M.steel));
    add(disc(clampP, 0.019, 0.045, M.steel));
    add(bend([V(0.21, 0.93, -0.28), V(0.3, 0.93, -0.25), V(0.385, 0.925, -0.14), V(0.394, 0.915, 0), V(0.385, 0.925, 0.14), V(0.3, 0.93, 0.25), V(0.21, 0.93, 0.28)], 0.0108, M.steel, 80));
    for (const s of [-1, 1]) {
      add(rod(V(0.205, 0.93, s * 0.281), V(0.3, 0.931, s * 0.25), 0.0165, 0.0165, M.leather));
      add(ball(V(0.205, 0.93, s * 0.281), 0.0165, M.leather));
      add(bend([V(0.335, 0.918, s * 0.225), V(0.315, 0.895, s * 0.245), V(0.225, 0.885, s * 0.285)], 0.0052, M.steel, 20));
    }
    add(bend([V(0.345, 0.917, 0.21), V(0.46, 0.93, 0.12), V(0.45, 0.8, 0.03), V(0.395, 0.69, 0.028)], 0.0028, M.dark, 40));
    add(bend([V(0.345, 0.917, -0.21), V(0.47, 0.9, -0.1), V(0.43, 0.78, 0.02), V(0.33, 0.79, 0.022), V(0.1, 0.785, 0.022), V(-0.18, 0.775, 0.022), V(-0.235, 0.7, 0.02)], 0.0028, M.dark, 70));
    // bell
    const bell = shadow(new T.Mesh(new T.SphereGeometry(0.024, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.brass)); bell.position.set(0.372, 0.938, 0.1); add(bell);
    // rim brakes
    for (const [p, a] of [[V(0.402, 0.665), -0.2], [V(-0.268, 0.63), 0.55]]) {
      const b = new T.Group(); b.position.copy(p); b.rotation.z = a;
      for (const s of [-1, 1]) b.add(bend([V(0.02, 0.01, s * 0.004), V(0.03, 0.0, s * 0.034), V(0.024, -0.045, s * 0.03)], 0.006, M.steel, 20), rod(V(0.005, -0.048, s * 0.024), V(0.045, -0.048, s * 0.024), 0.0065, 0.0065, M.dark, 10));
      add(b);
    }
    // wheels
    const rear = wheel(M), front = wheel(M);
    rear.g.position.copy(REAR); front.g.position.copy(FRONT); add(rear.g, front.g);
    const cog = sprocket(R1 - 0.003, 16, 0, M.steel); cog.position.z = CZ - 0.002; rear.spin.add(cog);
    for (let i = 1; i < 5; i++) { const c = disc(V(0, 0, CZ - 0.002 - i * 0.0055), 0.03 + i * 0.0045, 0.0028, M.steel); rear.spin.add(c); }
    // cranks
    const crank = new T.Group(); crank.position.copy(BB); add(crank);
    const ring = sprocket(R2 - 0.003, 42, 5, M.steel); ring.position.z = CZ - 0.002; crank.add(ring);
    crank.add(disc(V(0, 0, CZ + 0.006), 0.02, 0.016, M.steel), disc(V(0, 0, CZ + 0.016), 0.009, 0.006, M.dark, 6));
    const pedals = [];
    for (const s of [1, -1]) {
      const arm = shadow(new T.Mesh(new T.RoundedBoxGeometry(0.19, 0.022, 0.012, 3, 0.006), M.steel));
      arm.position.set(s * 0.083, 0, s * (CZ + 0.014)); crank.add(arm);
      const ped = new T.Group(); ped.position.set(s * 0.168, 0, s * (CZ + 0.062));
      const pb = shadow(new T.Mesh(new T.RoundedBoxGeometry(0.095, 0.022, 0.075, 3, 0.007), M.dark)); ped.add(pb);
      for (const q of [-1, 1]) { const r = shadow(new T.Mesh(new T.RoundedBoxGeometry(0.004, 0.012, 0.045, 1, 0.001), M.reflector)); r.position.x = q * 0.0485; ped.add(r); }
      ped.add(rod(V(0, 0, -s * 0.05), V(0, 0, 0), 0.006, 0.006, M.steel, 10));
      crank.add(ped); pedals.push(ped);
    }
    // chain: alternating outer and inner links
    const outer = new T.InstancedMesh(new T.RoundedBoxGeometry(0.0128, 0.0082, 0.0074, 2, 0.0032), M.chain, LINKS / 2);
    const inner = new T.InstancedMesh(new T.RoundedBoxGeometry(0.012, 0.0062, 0.0045, 2, 0.0022), M.chain2, LINKS / 2);
    for (const c of [outer, inner]) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; add(c); }
    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), one = V(1, 1, 1), zed = V(0, 0, 1);
    const at = (s, off) => {
      const i = (((s % 1) + 1) % 1) * DENSE, k = Math.floor(i) % DENSE, f = i - Math.floor(i), n = (k + 1) % DENSE;
      const a = LOOP_ON[k].clone().lerp(LOOP_ON[n], f);
      return off <= 0 ? a : a.lerp(LOOP_OFF[k].clone().lerp(LOOP_OFF[n], f), off);
    };
    /** off: 1 = the chain has fallen off. turn: crank angle in radians (clockwise, riding forwards). */
    const setChain = (off, turn) => {
      const move = (turn * R2) / (LINKS * 0.0128);
      for (let i = 0; i < LINKS; i++) {
        const s = i / LINKS + move, p = at(s, off), n = at(s + 0.5 / LINKS, off), o = at(s - 0.5 / LINKS, off);
        const z = CZ - 0.012 * Math.min(1, off) * Math.max(0, Math.min(1, (p.x + 0.3) / 0.2));
        q4.setFromAxisAngle(zed, Math.atan2(n.y - o.y, n.x - o.x));
        m4.compose(p.setZ(z), q4, one);
        (i % 2 ? inner : outer).setMatrixAt(i >> 1, m4);
      }
      outer.instanceMatrix.needsUpdate = inner.instanceMatrix.needsUpdate = true;
    };
    const holder = new T.Group(); holder.add(bike);
    /** air: front tyre. off: chain. crank, rearSpin, frontSpin: radians. ground: tyre carries weight (tips the bike as it goes flat). */
    const set = ({ air = 1, off = 0, crank: c = 0, rearSpin = 0, frontSpin = 0, ground = true, seat: tilt = 0, pedal = 0 }) => {
      // pedal: 0 on the crank, 1 lying on the pavement
      const pd = pedals[0], px = 0.168 + pedal * 0.0, fall = [0.1 * pedal, -(BB.y - 0.03 - Math.sin(c) * 0.168) * pedal];
      pd.position.set(px + fall[0] * Math.cos(c) - fall[1] * Math.sin(c), fall[0] * Math.sin(c) + fall[1] * Math.cos(c), CZ + 0.062 + 0.09 * pedal);
      seat.rotation.z = -tilt;
      const drop = front.setAir(ground ? air : 1);
      bike.rotation.z = ground ? -Math.asin(drop / 1.035) : 0;
      bike.position.y = ground ? -Math.sin(drop / 1.035) * 0.5 : 0;
      if (!ground) front.g.children.slice(1).forEach((m) => { const k = 0.935 + 0.065 * air; m.scale.set(k, k, 0.55 + 0.45 * air); });
      else front.g.children.slice(1).forEach((m) => m.scale.set(1, 1, 1));
      rear.spin.rotation.z = -rearSpin; front.spin.rotation.z = -frontSpin; crank.rotation.z = -c;
      pedals.forEach((p, i) => (p.rotation.z = c - (i ? 0 : pedal * Math.PI * 2)));
      setChain(off, c);
    };
    set({});
    return { g: holder, set, valve: FRONT, BB, REAR, FRONT };
  };
  Object.assign(window, { rod, bend, ball, disc, shadowed: shadow, V3: V });
})();
