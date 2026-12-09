// Shared by the globe concepts: where the globe sits (the site hero's numbers), the turn, an optional
// headline mock (?type=1) so a still reads like the hero, and the ready handshake for engine/render.mjs.
export const q = new URLSearchParams(location.search);
export const INK = [0x0b / 255, 0x0b / 255, 0x0b / 255];

/** Where the globe sits on a W x H screen. Wide: the site's own spot (globe right, headline left). Tall: top centre. */
export function spot(W, H) {
  const o = q.get("spot");
  if (o) { const [x, y, r] = o.split(",").map(Number); return { x: W * x, y: H * y, r: W * r }; }
  if (W / H >= 1) {
    const k = Math.max(W / 1920, H / 1080), ox = (W - 1920 * k) / 2, oy = (H - 1080 * k) / 2;
    return { x: ox + 1400 * k, y: oy + 540 * k, r: 452 * k };
  }
  return { x: W / 2, y: H * 0.36, r: W * 0.40 };
}

/** Seconds per turn. The loop is 6 s, so the default is one whole turn per loop; ?period=30 matches the site's pace. */
export const PERIOD = Number(q.get("period") || 6);
export const turn = (t) => ((t / PERIOD) % 1) * Math.PI * 2;

/** The site's headline, set the way docs/index.html sets it, over the canvas. */
export function headline() {
  if (q.get("type") !== "1") return Promise.resolve();
  const tall = innerWidth / innerHeight < 1;
  const css = `
  @font-face { font-family: Archivo; src: url(../earth/archivo.woff2) format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; }
  .say { position: fixed; left: ${tall ? 64 : 96}px; ${tall ? "bottom: 78px" : "top: 50%; transform: translateY(-46%)"}; color: #f5f4ef; font-family: Archivo, sans-serif; z-index: 2; }
  .kick { font-weight: 800; font-size: ${tall ? 24 : 19}px; letter-spacing: .16em; text-transform: uppercase; margin-bottom: ${tall ? 0.8 : 1.1}em; }
  h1 { margin: 0 0 0 -.05em; font-weight: 800; font-size: ${tall ? 100 : 105.6}px; text-transform: uppercase; letter-spacing: -.035em; line-height: .88; white-space: nowrap; }
  h1 span { display: block; }
  p { display: ${tall ? "none" : "block"}; font-size: ${tall ? 30 : 24}px; line-height: 1.38; font-weight: 550; max-width: ${tall ? 30 : 25}em; margin: ${tall ? ".8em 0 0" : "1.3em 0 1.4em"}; }
  .btn { display: ${tall ? "none" : "inline-flex"}; align-items: center; min-height: 60px; padding: 0 32px; border-radius: 30px; font-weight: 650; font-size: 19px; background: #f5f4ef; color: #0b0b0b; }
  header { position: fixed; top: 0; left: 0; right: 0; padding: 26px 96px; display: flex; gap: 30px; font: 600 18px Archivo, sans-serif; color: #f5f4ef; z-index: 2; }
  header b { font-weight: 800; letter-spacing: .02em; margin-right: 14px; }`;
  document.head.append(Object.assign(document.createElement("style"), { textContent: css }));
  const d = document.createElement("div");
  d.innerHTML = `${tall ? "" : "<header><b>PERPLEX</b><span>How it works</span><span>Work</span><span>GitHub</span></header>"}
  <div class="say"><div class="kick">Perplex the world</div><h1><span>World-class</span><span>design, for</span><span>everyone.</span></h1>
  <p>Your own design studio inside your AI agent. Films, Reels, ads, posters and websites from one message. Free.</p><span class="btn">Get the studio</span></div>`;
  document.body.append(...d.children);
  return document.fonts.load("800 100px Archivo").then(() => document.fonts.ready);
}

/** Load an image as a three.js texture, resolved when it is on the GPU side and ready to draw. */
export function texture(url, { mip = true, wrap = true } = {}) {
  return new Promise((ok, bad) => {
    const im = new Image();
    im.onload = () => im.decode().catch(() => {}).then(() => {
      const t = new THREE.Texture(im);
      t.colorSpace = THREE.NoColorSpace;
      t.flipY = false;
      t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.generateMipmaps = mip;
      t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      t.anisotropy = 8;
      t.needsUpdate = true;
      ok(t);
    });
    im.onerror = bad;
    im.src = url;
  });
}

/** Finish the frame (the engine photographs after draw returns), then say we are ready. */
export function finish(renderer) {
  renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4));
}
export async function ready(draw, waits) {
  try {
    await Promise.all(waits);
    window.draw = draw;
    draw(0);
    document.body.dataset.ready = "1";
  } catch (e) {
    window.__renderError = String(e?.stack || e);
    throw e;
  }
}

/** A full-screen triangle the fragment shader paints. Returns the scene and camera to render it with. */
export function fullscreen(material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return { scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}

/** Size the renderer to the window (pixel ratio capped at 2 live, 1 in the engine). */
export function fit(renderer) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = innerWidth, h = innerHeight;
  if (renderer.__w !== w || renderer.__h !== h || renderer.__d !== dpr) {
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    renderer.__w = w; renderer.__h = h; renderer.__d = dpr;
  }
  return { w, h, dpr };
}
