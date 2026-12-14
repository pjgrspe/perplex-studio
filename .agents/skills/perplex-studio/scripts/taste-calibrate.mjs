#!/usr/bin/env node
/**
 * PERPLEX Studio: taste calibration. Shows the user pairs (type, frames, motion, sound) one at a time and records
 * which one they pick and why. The picks become the taste profile every role reads.
 *
 *   taste-calibrate.mjs <session-dir> [--port 0] [--no-open]
 *
 * <session-dir>/session.json: { "title": "...", "css": "<extra css, e.g. @font-face>", "pairs": [
 *   { "id": "type-1", "section": "Type", "ask": "Which headline feels more premium?",
 *     "a": { "label": "what A tests", "html": "<div>…</div>" | "img": "m/x.jpg" | "audio": "m/x.mp3" },
 *     "b": { … } } ] }
 * Files in the session folder are served as they are. Sides are shuffled (seeded per pair) so A is not always left.
 * Picks are saved after every answer to <session-dir>/results.json. The process prints "[done]" and exits when the
 * last pair is answered. It blocks, so run it in the background and give the user the printed URL.
 * Exit codes: 0 done · 2 bad arguments or a missing session.json.
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";

const TYPES = { ".html": "text/html; charset=utf-8", ".json": "application/json", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".mp4": "video/mp4", ".woff2": "font/woff2", ".css": "text/css" };

/** Deterministic left/right per pair, so a reload shows the same layout. */
export function leftIsA(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 2 === 0; }

function page(session) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${session.title || "Taste calibration"}</title><style>
${session.css || ""}
*{box-sizing:border-box}body{margin:0;background:#0f0f10;color:#eae8e2;font:16px/1.5 system-ui,sans-serif}
main{max-width:1400px;margin:0 auto;padding:28px 32px 60px}
.top{display:flex;align-items:baseline;gap:16px}.top h1{font-size:18px;margin:0;font-weight:600}.top .n{color:#8a877e}
.bar{height:3px;background:#262628;margin:12px 0 22px}.bar i{display:block;height:100%;background:#d4ff3a;transition:width .3s}
.sec{color:#8a877e;font-size:13px;text-transform:uppercase;letter-spacing:.1em}.ask{font-size:24px;margin:4px 0 20px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.opt{border:2px solid #2a2a2d;border-radius:10px;overflow:hidden;cursor:pointer;background:#000;transition:border-color .15s}
.opt:hover{border-color:#6a6a70}.opt.on{border-color:#d4ff3a}
.stage{position:relative;aspect-ratio:16/9;container-type:inline-size;display:flex;align-items:center;justify-content:center;overflow:hidden}
.stage img{width:100%;height:100%;object-fit:cover}.stage audio{width:85%}
.lab{display:flex;justify-content:space-between;padding:10px 14px;font-size:14px;color:#8a877e;background:#151517}.lab b{color:#eae8e2}
.row{display:flex;gap:10px;margin-top:18px;align-items:center;flex-wrap:wrap}
button{font:inherit;background:#1d1d20;color:#eae8e2;border:1px solid #333;border-radius:8px;padding:10px 16px;cursor:pointer}
button:hover{border-color:#777}button.go{background:#d4ff3a;color:#111;border-color:#d4ff3a;font-weight:600}button:disabled{opacity:.35;cursor:default}
input{flex:1;min-width:280px;font:inherit;background:#151517;color:#eae8e2;border:1px solid #333;border-radius:8px;padding:10px 14px}
.keys{color:#6a675f;font-size:13px;margin-top:10px}.replay{position:absolute;right:10px;bottom:10px;font-size:12px;padding:4px 10px;opacity:.7}
.done{text-align:center;padding:120px 0}.done h2{font-size:32px}
</style></head><body><main id="app"></main><script>
const S=${JSON.stringify(session)};const LEFTA=${JSON.stringify(Object.fromEntries((session.pairs || []).map((p) => [p.id, leftIsA(p.id)])))};
let i=0,pick=null,answers={};
fetch("results.json").then(r=>r.ok?r.json():{answers:{}}).then(d=>{answers=d.answers||{};i=S.pairs.findIndex(p=>!answers[p.id]);if(i<0)i=S.pairs.length;draw();});
function stage(o,k){if(o.img)return '<img src="'+o.img+'">';if(o.audio)return '<audio controls preload="auto" src="'+o.audio+'" id="au'+k+'"></audio>';return '<div class="h" id="h'+k+'" style="width:100%;height:100%">'+o.html+'</div><button class="replay" onclick="event.stopPropagation();replay('+k+')">replay</button>';}
function replay(k){const h=document.getElementById('h'+k);const x=h.innerHTML;h.innerHTML='';void h.offsetWidth;h.innerHTML=x;}
function draw(){const app=document.getElementById('app');if(i>=S.pairs.length){app.innerHTML='<div class="done"><h2>Done. Thank you.</h2><p>'+Object.keys(answers).length+' picks saved. You can close this tab.</p></div>';fetch('done',{method:'POST'});return;}
const p=S.pairs[i],la=LEFTA[p.id],L=la?p.a:p.b,R=la?p.b:p.a;pick=null;
app.innerHTML='<div class="top"><h1>'+(S.title||'Taste calibration')+'</h1><span class="n">'+(i+1)+' of '+S.pairs.length+'</span></div><div class="bar"><i style="width:'+(100*i/S.pairs.length)+'%"></i></div>'+
'<div class="sec">'+(p.section||'')+'</div><div class="ask">'+p.ask+'</div><div class="pair">'+
'<div class="opt" id="o0" onclick="sel(0)"><div class="stage">'+stage(L,0)+'</div><div class="lab"><b>1</b><span>left</span></div></div>'+
'<div class="opt" id="o1" onclick="sel(1)"><div class="stage">'+stage(R,1)+'</div><div class="lab"><b>2</b><span>right</span></div></div></div>'+
'<div class="row"><input id="why" placeholder="Why? (optional, a few words is plenty)"><button onclick="sel(2)">Both bad</button><button onclick="sel(3)">Can\\'t tell</button><button class="go" id="next" disabled onclick="next()">Next</button></div>'+
'<div class="keys">Keys: 1 left · 2 right · 3 both bad · 4 can\\'t tell · Enter next</div>';}
function sel(k){pick=k;[0,1].forEach(j=>document.getElementById('o'+j).classList.toggle('on',j===k));document.getElementById('next').disabled=false;}
function next(){if(pick==null)return;const p=S.pairs[i],la=LEFTA[p.id];const v=pick===0?(la?'a':'b'):pick===1?(la?'b':'a'):pick===2?'both-bad':'cant-tell';
const a={picked:v,reason:document.getElementById('why').value.trim(),left:la?'a':'b',at:new Date().toISOString()};answers[p.id]=a;
fetch('answer',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:p.id,...a})}).then(()=>{i++;draw();scrollTo(0,0);});}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'&&e.key!=='Enter')return;if(e.key==='1')sel(0);else if(e.key==='2')sel(1);else if(e.key==='3')sel(2);else if(e.key==='4')sel(3);else if(e.key==='Enter')next();});
</script></body></html>`;
}

function main(argv) {
  const dir = argv.find((a) => !a.startsWith("--"));
  if (!dir || argv.includes("--help")) { console.log("usage: taste-calibrate.mjs <session-dir> [--port 0] [--no-open]"); return dir ? 0 : 2; }
  const root = path.resolve(dir), sp = path.join(root, "session.json"), rp = path.join(root, "results.json");
  if (!fs.existsSync(sp)) { console.error(`[err] no session.json in ${root}`); return 2; }
  const session = JSON.parse(fs.readFileSync(sp, "utf8"));
  const pi = argv.indexOf("--port"), port = pi >= 0 ? Number(argv[pi + 1]) : 0;
  const load = () => { try { return JSON.parse(fs.readFileSync(rp, "utf8")); } catch { return { title: session.title, answers: {} }; } };
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split("?")[0]);
    if (req.method === "POST" && url === "/answer") {
      let body = ""; req.on("data", (c) => (body += c)); req.on("end", () => {
        const a = JSON.parse(body), d = load(); const { id, ...rest } = a; d.answers[id] = rest; fs.writeFileSync(rp, JSON.stringify(d, null, 2));
        console.log(`[pick] ${id}: ${rest.picked}${rest.reason ? ` (${rest.reason})` : ""}`); res.end("ok");
      }); return;
    }
    if (req.method === "POST" && url === "/done") { res.end("ok"); console.log(`[done] ${Object.keys(load().answers).length} picks in ${rp}`); setTimeout(() => process.exit(0), 300); return; }
    if (url === "/" || url === "/index.html") { res.writeHead(200, { "content-type": TYPES[".html"] }); res.end(page(session)); return; }
    if (url === "/results.json") { res.writeHead(200, { "content-type": TYPES[".json"] }); res.end(JSON.stringify(load())); return; }
    const f = path.join(root, url);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
  });
  server.listen(port, "127.0.0.1", () => {
    const url = `http://127.0.0.1:${server.address().port}/`;
    console.log(`[ready] ${url}`);
    if (!argv.includes("--no-open")) spawn(process.platform === "win32" ? "cmd" : process.platform === "darwin" ? "open" : "xdg-open", process.platform === "win32" ? ["/c", "start", "", url] : [url], { stdio: "ignore", detached: true }).unref();
  });
  return null;
}

const code = main(process.argv.slice(2));
if (code != null) process.exit(code);
