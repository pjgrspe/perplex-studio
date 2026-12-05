/**
 * PERPLEX Render camera: one headless Chrome per worker, driven over the DevTools protocol on a pipe.
 *
 * One Chrome per worker: a background tab in a shared browser stops getting animation frames and stalls.
 * The protocol runs over a pipe (fds 3 and 4, NUL-separated JSON), not a WebSocket: a full-frame PNG of
 * grainy footage is several MB, more than Node's WebSocket client accepts in one message.
 *
 * PERPLEX_GPU_FLAGS replaces the GPU flags; PERPLEX_CHROME_ARGS replaces every launch flag. DEBUG=1 logs.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { requireChrome } from "./chrome.mjs";

const log = (...a) => process.env.DEBUG && console.log("[debug]", ...a);
const NUL = String.fromCharCode(0);

/**
 * GPU flags. On Windows ANGLE runs on OpenGL rather than Direct3D 11: measured on PerplexReel, a screenshot
 * read back through D3D11 costs about 250 ms, through OpenGL about 50 ms, with the same pixels.
 */
export function gpuFlags(platform = process.platform) {
  return `--use-angle=${platform === "win32" ? "gl" : "default"} --ignore-gpu-blocklist --enable-gpu-rasterization`;
}

function launch(chromePath) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "perplex-render-"));
  const exe = chromePath ?? requireChrome();
  const shell = /chrome-headless-shell(\.exe)?$/i.test(exe);
  const flags = process.env.PERPLEX_CHROME_ARGS?.split(" ").filter(Boolean) ?? [
    ...(shell ? [] : ["--headless=new"]),
    "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--mute-audio", "--autoplay-policy=no-user-gesture-required",
    // colours in sRGB and unhinted glyph outlines, so frames match across machines
    "--force-color-profile=srgb", "--font-render-hinting=none",
    ...(process.env.PERPLEX_GPU_FLAGS ?? gpuFlags()).split(" ").filter(Boolean),
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--disable-background-media-suspend",
    "--disable-extensions", "--disable-component-update", "--disable-sync", "--metrics-recording-only", "--no-pings",
    "--disable-features=Translate,MediaRouter,OptimizationHints,CalculateNativeWinOcclusion",
  ];
  const proc = spawn(exe, ["--remote-debugging-pipe", `--user-data-dir=${profile}`, ...flags, "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  return { proc, profile, input: proc.stdio[3], output: proc.stdio[4] };
}

export class Tab {
  /** A fresh Chrome with one page at width x height. */
  static async open(width, height, { chrome } = {}) {
    const c = launch(chrome);
    const tab = new Tab();
    tab.chrome = c;
    tab.id = 0;
    tab.wait = new Map();
    tab.session = undefined;
    tab.closed = false;
    let pending = [];
    c.output.on("data", (chunk) => {
      let at = 0;
      for (let i = chunk.indexOf(0); i >= 0; i = chunk.indexOf(0, at)) {
        pending.push(chunk.subarray(at, i));
        const d = JSON.parse(Buffer.concat(pending).toString("utf8"));
        pending = [];
        at = i + 1;
        if (d.id && tab.wait.has(d.id)) {
          const [ok, bad] = tab.wait.get(d.id);
          tab.wait.delete(d.id);
          d.error ? bad(new Error(d.error.message)) : ok(d.result);
        }
      }
      if (at < chunk.length) pending.push(chunk.subarray(at));
    });
    c.proc.on("error", (e) => { for (const [, [, bad]] of tab.wait) bad(e); tab.wait.clear(); });
    c.proc.on("exit", () => { for (const [, [, bad]] of tab.wait) bad(new Error("Chrome exited")); tab.wait.clear(); });
    let page;
    for (let i = 0; !page; i++) {
      if (i > 200) throw new Error("Chrome did not start");
      page = (await tab.send("Target.getTargets")).targetInfos.find((x) => x.type === "page");
      if (!page) await new Promise((r) => setTimeout(r, 50));
    }
    tab.session = (await tab.send("Target.attachToTarget", { targetId: page.targetId, flatten: true })).sessionId;
    // scripts added with Page.addScriptToEvaluateOnNewDocument only run once the Page domain is on
    await tab.send("Page.enable");
    await tab.resize(width, height);
    return tab;
  }
  send(method, params = {}) {
    if (this.closed) return Promise.reject(new Error("Chrome was closed"));
    const id = ++this.id;
    this.chrome.input.write(JSON.stringify({ id, method, params, ...(this.session ? { sessionId: this.session } : {}) }) + NUL);
    return new Promise((ok, bad) => this.wait.set(id, [ok, bad]));
  }
  resize(width, height) {
    this.width = width;
    this.height = height;
    return this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  }
  async eval(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  /** Run `source` before any page script on every navigation (used to hand props to the film). */
  async inject(source) {
    if (this.injected) await this.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: this.injected });
    this.injected = (await this.send("Page.addScriptToEvaluateOnNewDocument", { source })).identifier;
  }
  /** Navigate and wait until the page sets body[data-ready=1] and defines window.draw. */
  async load(url) {
    log("navigate", url);
    await this.send("Page.navigate", { url });
    for (let i = 0; ; i++) {
      const s = await this.eval(`JSON.stringify({ ready: document.body?.dataset.ready === "1" && typeof window.draw === "function", err: window.__renderError ?? null })`).then(JSON.parse, () => ({}));
      if (s.err) throw new Error(`page failed: ${s.err}`);
      if (s.ready) return;
      if (i % 100 === 99) log("waiting for ready", await this.eval(`JSON.stringify({ href: location.href, pending: window.__pending?.() })`).catch((e) => e.message));
      if (i > 3600) throw new Error(`page never became ready: ${url}`);
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  /**
   * Draw the moment and let it paint. `t` is passed to window.draw as is (a frame number for films).
   * Two animation frames after the draw settles, so the compositor has the new picture (one measured no faster).
   */
  async draw(t) {
    const t0 = Date.now();
    const watch = process.env.DEBUG ? setInterval(() => log(`draw ${t} still running after ${Date.now() - t0} ms`), 5000) : null;
    try {
      await this.eval(`Promise.resolve(window.draw(${JSON.stringify(t)})).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))`);
    } finally {
      clearInterval(watch);
    }
  }
  /** Photograph the page. format "jpeg" | "png"; scale < 1 for thumbnails. */
  async shoot({ format = "png", quality = 92, scale = 1, fast = false } = {}) {
    const params = { format, captureBeyondViewport: false, optimizeForSpeed: fast };
    if (format === "jpeg") params.quality = quality;
    if (scale !== 1) params.clip = { x: 0, y: 0, width: this.width, height: this.height, scale };
    const shot = await this.send("Page.captureScreenshot", params);
    return Buffer.from(shot.data, "base64");
  }
  /** Stop Chrome and remove its profile. Resolves once both are done. */
  close() {
    if (this.closed) return this.closing;
    this.closed = true;
    const { proc, profile } = this.chrome;
    const exited = proc.exitCode !== null || proc.signalCode !== null ? Promise.resolve() : new Promise((r) => proc.once("exit", r));
    proc.kill();
    // Chrome's helper processes hold the profile for a moment after the browser exits
    this.closing = Promise.race([exited, new Promise((r) => setTimeout(r, 3000))])
      .then(() => new Promise((r) => setTimeout(r, 150)))
      .then(() => new Promise((r) => fs.rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }, () => r())));
    return this.closing;
  }
}
