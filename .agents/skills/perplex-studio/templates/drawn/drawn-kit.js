/**
 * Drawn-film kit: small tools for a film that is one function of time, drawn as SVG.
 * Everything returns an SVG string and depends only on its arguments, so any frame can be drawn alone.
 * Load it with <script src="drawn-kit.js"></script>; it defines window.Kit. Times are seconds, sizes are px in a 1920x1080 frame.
 */
(() => {
  let uid = 0;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  /** 0 before a, 1 after b, straight in between: every move starts as span(t, start, end) then an ease. */
  const span = (t, a, b) => cl((t - a) / (b - a));
  const out = (t) => 1 - Math.pow(1 - cl(t), 4);
  const inn = (t) => Math.pow(cl(t), 3);
  const inOut = (t) => { t = cl(t); return t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2; };
  /** A damped spring from 0 to 1. f = wobbles a second, d = how fast it settles. Landings: 2.5, 9. Pops: 3.2, 9. */
  const spring = (t, f = 2.5, d = 9) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(2 * Math.PI * f * t));
  const group = (body, x = 0, y = 0, s = 1, r = 0, sy = s) => `<g transform="translate(${x.toFixed(2)},${y.toFixed(2)}) rotate(${r.toFixed(3)}) scale(${s.toFixed(4)},${sy.toFixed(4)})">${body}</g>`;
  const rect = (x, y, w, h, fill, r = 0, extra = "") => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${r}" fill="${fill}" ${extra}/>`;
  const shape = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;

  // ── type ──
  const ctx = document.createElement("canvas").getContext("2d");
  const widths = {};
  /** Real width of a string; `font` is a CSS font at 100 px, for example "600 100px Brand". Load fonts before drawing. */
  const width = (s, size, font, track = -0.03) => {
    const k = font + s;
    if (widths[k] === undefined) { ctx.font = font; widths[k] = ctx.measureText(s).width; }
    return (widths[k] / 100) * size + track * size * s.length;
  };
  const cssFont = (font) => { const m = /^(\d+)\s+(?:([a-z-]+)\s+)?100px\s+(.+)$/.exec(font); if (!m) throw new Error(`font must look like "600 100px Brand", got "${font}"`); return `font-family="${m[3].replace(/"/g, "'")}" font-weight="${m[1]}"${m[2] ? ` style="font-stretch:${m[2]}"` : ""}`; };
  /** Words rise out of a hard mask one after another, and drop away at `until`. "|" breaks the line. align: "left" | "center". */
  function words(t, text, { at, until = 1e9, x, y, size, font, fill, gap = 0.12, align = "left", track = -0.03, lead = 1.1 }) {
    if (t < at || t > until + 0.25) return "";
    const space = size * 0.235;
    let o = "", i = 0;
    text.split("|").forEach((line, li) => {
      const list = line.split(" ");
      const total = list.reduce((a, w) => a + width(w, size, font, track) + space, -space);
      let X = align === "center" ? x - total / 2 : x;
      const Y = y + li * size * lead;
      for (const w of list) {
        const a = out((t - at - i * gap) / 0.42), b = inn((t - until) / 0.2), id = "w" + ++uid, ww = width(w, size, font, track);
        o += `<clipPath id="${id}"><rect x="${X - size * 0.1}" y="${Y - size * 0.95}" width="${ww + size * 0.28}" height="${size * 1.27}"/></clipPath><g clip-path="url(#${id})"><text x="${X}" y="${(Y + (1 - a - b) * size * 1.3).toFixed(2)}" ${cssFont(font)} font-size="${size}" letter-spacing="${track * size}" fill="${fill}">${w}</text></g>`;
        X += ww + space; i++;
      }
    });
    return o;
  }

  // ── fast moves ──
  /** Blur along one axis by how fast the thing is moving: whip(body, speedPx, "x"). Speed from `speed(fn, t)`. */
  const whip = (body, v, axis = "x") => { if (v < 1.5) return body; const i = "b" + ++uid; return `<filter id="${i}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${axis === "x" ? v.toFixed(1) + " 0" : "0 " + v.toFixed(1)}"/></filter><g filter="url(#${i})">${body}</g>`; };
  const speed = (fn, t) => Math.abs(fn(t + 0.012) - fn(t - 0.012)) * 0.28;
  /** Show `body` only inside a window, so moving cards never cross captions or headers. */
  const within = (body, x, y, w, h, r = 0) => { const i = "c" + ++uid; return `<clipPath id="${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath><g clip-path="url(#${i})">${body}</g>`; };

  // ── the pencil: grainy strokes with pressure, drawn by a hand that slows on curves and lifts between strokes ──
  const hash = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  const noise = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(hash(i + s * 57), hash(i + 1 + s * 57), u) * 2 - 1; };
  function sample(d, id) {
    const e = document.createElementNS("http://www.w3.org/2000/svg", "path"); e.setAttribute("d", d);
    const l = e.getTotalLength(), N = Math.max(14, Math.min(420, Math.round(l / 5))), P = [];
    for (let i = 0; i <= N; i++) { const o = e.getPointAtLength((l * i) / N); P.push([o.x + noise(i / 9, id) * 1.5, o.y + noise(i / 9, id + 9) * 1.5]); }
    const T = [0];
    for (let i = 1; i <= N; i++) {
      let bend = 0;
      if (i > 1 && i < N) { const a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]), b = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]); bend = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); }
      const u = i / N; T.push(T[i - 1] + 1 + Math.min(5, bend * 5) + 1.3 * Math.exp(-u * 14) + 1.3 * Math.exp(-(1 - u) * 14));
    }
    return { P, T: T.map((x) => x / T[N]), N, id };
  }
  const index = (S, q) => { q = cl(q); let a = 0, b = S.N; while (b - a > 1) { const m = (a + b) >> 1; if (S.T[m] <= q) a = m; else b = m; } return a + cl((q - S.T[a]) / (S.T[b] - S.T[a] || 1)); };
  const point = (S, f) => { const i = Math.min(S.N - 1, Math.floor(f)), u = f - i; return [mix(S.P[i][0], S.P[i + 1][0], u), mix(S.P[i][1], S.P[i + 1][1], u)]; };
  /** strokes([{ d, from, to, w }]): times in seconds, in drawing order. Make them once, after the page loads. */
  const strokes = (list) => list.map((s, i) => ({ w: 6, ...s, S: sample(s.d, i + 1) }));
  /** One stroke drawn from q0 to q1 (0..1). `map` places a point on screen, so line weight stays constant at any zoom. */
  function ink(s, q1, { q0 = 0, map = (z) => z, color = "#2B2B2B" } = {}) {
    if (q1 <= q0) return "";
    const { S, w } = s, a = index(S, q0), b = index(S, q1), Q = [];
    for (let i = Math.ceil(a); i <= b; i++) Q.push([...map(S.P[i]), i]);
    Q.push([...map(point(S, b)), b]);
    if (Q.length < 3) return "";
    const L = [], R = [];
    Q.forEach((z, k) => {
      const u = Q[Math.max(0, k - 1)], v = Q[Math.min(Q.length - 1, k + 1)], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy) || 1, i = z[2];
      const h = (w / 2) * (0.35 + 0.65 * Math.min(1, i / 7)) * (0.3 + 0.7 * Math.min(1, (S.N - i) / 10)) * (1 + 0.3 * noise(i / 13, S.id + 3) + 0.12 * (dy / l));
      L.push([z[0] - (dy / l) * h, z[1] + (dx / l) * h]); R.push([z[0] + (dy / l) * h, z[1] - (dx / l) * h]);
    });
    return `<path d="M${L.concat(R.reverse()).map((z) => z[0].toFixed(1) + " " + z[1].toFixed(1)).join("L")}Z" fill="${color}"/>`;
  }
  /** Wrap all ink once: paper grain inside the line, and a slight redraw 8 times a second so the line feels alive. */
  const graphite = (body, t) => { const i = "g" + ++uid; return `<filter id="${i}" filterUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="${3 + (Math.floor(t * 8) % 4)}" result="b"/><feDisplacementMap in="SourceGraphic" in2="b" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 3.4 0 0 0 -.80"/><feComposite in="d" operator="in"/></filter><g filter="url(#${i})">${body}</g>`; };
  function pencil(x, y, lift, rot, [dark, body, side, shine]) {
    const L = lift * 46, i = "s" + ++uid;
    return `<filter id="${i}" x="-200%" y="-20%" width="500%" height="140%"><feGaussianBlur stdDeviation="${(7 + lift * 9).toFixed(1)}"/></filter><g filter="url(#${i})" opacity="${(0.26 - 0.1 * lift).toFixed(2)}">${group(shape("M0 0L-15 -66V-900H15V-66Z", "#000"), x + 6 + L * 0.9, y + 5 + L * 0.5, 1, rot + 11)}</g>` +
      group(shape("M-19 -84L-6.5 -84L-3.4 -18L-4.6 -17Z", "#C99E6C") + shape("M-6.5 -84L7 -84L3.4 -18L-3.4 -18Z", "#E7C595") + shape("M7 -84L19 -84L4.6 -17L3.4 -18Z", "#B98A58") + shape("M-4.6 -18Q0 -14 4.6 -18L1.1 -1Q0 1 -1.1 -1Z", "#26262A") +
        shape("M-19 -900V-84Q-13 -97 -6.5 -84V-900Z", dark) + shape("M-6.5 -900V-84Q0 -99 7 -84V-900Z", body) + shape("M7 -900V-84Q13 -97 19 -84V-900Z", side) + rect(-3, -900, 3.4, 790, shine, 1.5, 'opacity=".7"'), x + L * 0.28, y - L, 1.12, rot);
  }
  /** The pencil for a list of strokes: it comes in, draws each one, lifts across the gaps, and leaves. */
  function hand(t, list, { map = (z) => z, from = [2050, -160], to = [2080, -200], colors = ["#8E1F0C", "#E5391B", "#B92A12", "#FF8B6E"] } = {}) {
    const tilt = (z) => 30 + ((z[0] - 960) / 960) * 9 - ((z[1] - 500) / 500) * 5 + noise(t * 1.7, 5) * 1.2;
    const first = list[0], last = list[list.length - 1], start = (s) => map(s.S.P[0]), end = (s) => map(s.S.P[s.S.N]);
    let a, b, u, h, e;
    if (t < first.from) { u = span(t, first.from - 0.42, first.from); if (u <= 0) return ""; a = from; b = start(first); h = 1 - inOut(u); e = 1 - Math.pow(1 - u, 3); }
    else if (t >= last.to) { u = span(t, last.to, last.to + 0.42); if (u >= 1) return ""; a = end(last); b = to; h = inOut(u); e = inn(u); }
    else {
      const i = list.findIndex((s) => t < s.to), s = list[i];
      if (t >= s.from) { const z = map(point(s.S, index(s.S, span(t, s.from, s.to)))); return pencil(z[0], z[1], 0, tilt(z), colors); }
      a = end(list[i - 1]); b = start(s); u = span(t, list[i - 1].to, s.from); h = Math.sin(Math.PI * u) * Math.min(1, 0.25 + Math.hypot(b[0] - a[0], b[1] - a[1]) / 420); e = u * u * (3 - 2 * u);
    }
    const z = [mix(a[0], b[0], e), mix(a[1], b[1], e)];
    return pencil(z[0], z[1], h, tilt(z), colors);
  }

  // ── the page ──
  const images = {};
  /** Load pictures once as blobs: images({ name: "file.jpg" }), then picture("name", x, y, w, h). */
  const load = async (files) => { await Promise.all(Object.entries(files).map(async ([k, u]) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); images[k] = URL.createObjectURL(await r.blob()); const i = new Image(); i.src = images[k]; await i.decode(); })); };
  const picture = (k, x, y, w, h, fit = "slice") => { if (!images[k]) throw new Error(`picture "${k}" was not loaded`); return `<image href="${images[k]}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid ${fit}"/>`; };
  /** Start the film: film({ length, fonts, files, setup, frame }). frame(t) returns the SVG for that second. */
  async function film({ length, fonts = [], files = {}, setup, frame }) {
    try {
      const got = await Promise.all(fonts.map((f) => document.fonts.load(f)));
      got.forEach((g, i) => { if (!g.length) throw new Error(`font did not load: ${fonts[i]}`); });
      await load(files);
      if (setup) await setup();
      const svg = document.querySelector("svg");
      window.LENGTH = length;
      window.draw = async (t) => { uid = 0; svg.innerHTML = frame(t); await Promise.all([...svg.querySelectorAll("image")].map((e) => { const i = new Image(); i.src = e.getAttribute("href"); return i.decode().catch(() => {}); })); };
      await window.draw(0);
      document.body.dataset.ready = "1";
      const q = new URLSearchParams(location.search);
      if (q.has("t")) window.draw(Number(q.get("t")));
      else if (q.has("play")) { const t0 = performance.now(); (function go() { window.draw(((performance.now() - t0) / 1000) % length); requestAnimationFrame(go); })(); }
    } catch (e) { window.__renderError = e.message; throw e; }
  }
  window.Kit = { cl, mix, span, out, inn, inOut, spring, group, rect, shape, width, words, whip, speed, within, noise, strokes, ink, graphite, hand, picture, film };
})();
