// The opening's Earth: "the world, being designed". One WebGL2 quad, no libraries. As it turns it walks the four
// stages of a design job (a pencil sketch with design-tool guides, engraved line art, colour, the finished lit planet)
// and folds back to the sketch. Ink, paper and lime only. Coastlines: Natural Earth (public domain), baked into
// coast.png by tools/build-coast.mjs as a signed distance field.
const INK = [0x0b / 255, 0x0b / 255, 0x0b / 255];
// One cycle, drawn live like a designer at work (seconds):
//   0.0-0.9 the guides are dragged out  0.3-1.9 the pencil grid  1.1-3.7 the coast is traced clockwise by a lime pen tip
//   3.9-4.6 pencil hardens into ink     4.4-6.2 hatching, line by line from the north
//   6.0-8.2 ink bleeds along the coasts from many points at once; contour rings ripple outward like water
//   8.2-10.4 the inked engraving holds (no fill: it stays a drawing)   10.4-11 clear
//   10.9-12.4 hold   12.4-13 clear
const CYCLE = 11;
// One studio, any brand: the first drawing is in PERPLEX lime, then each new drawing takes the accent of a brand
// the studio made, in the carousel's order (Orrolo, Spokewell, Linden Row, Halo, Volt, Ninth Room), so the globe shows the studio's range.
export const ACCENTS = ["#d4ff3a", "#ffb547", "#7fe3b4", "#f4c39c", "#ff4f93", "#6f7dff", "#ff5b3f"];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const START = 0; // every first view starts from a blank canvas

export function makeGlobe(canvas, base = "") {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const VS = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0,1); }`;
  const FS = `#version 300 es
  precision highp float;
  uniform sampler2D coast; uniform vec2 res, mid; uniform float rad, spin, tilt, stage, ready, room, T; uniform vec3 ACC;   // the drawing's accent: PERPLEX lime, then a brand the studio made
  out vec4 o;
  const float PI = 3.14159265;
  const vec3 INK = vec3(.043), PAPER = vec3(.961,.957,.937), LIME = vec3(.831,1.,.227), SEA = vec3(.085);
  float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  // a line of width w px where f crosses a whole number; fw is f's change per pixel
  float iso(float f, float fw, float w){ float d = abs(fract(f+.5)-.5)/max(fw,1e-5); return clamp(.5*w+.5-d, 0., 1.)*min(1., w); }
  // the globe's own frame: undo the tilt, then the turn
  float spinE;   // the turn, plus one extra revolution for each drawing pass (the globe turns under the pen)
  vec3 tilted(vec3 n){ float c = cos(tilt), s = sin(tilt); return vec3(n.x, n.y*c + n.z*s, -n.y*s + n.z*c); }
  vec3 body(vec3 n){
    n = tilted(n);
    float a = spinE; return vec3(n.x*cos(a) - n.z*sin(a), n.y, n.x*sin(a) + n.z*cos(a));
  }
  // smooth value noise on the sphere (body coordinates), for ink and paint that spread organically
  float h3(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
  struct Geo { vec2 uv; float lat, lon; };
  Geo geo(vec3 q){ Geo g; g.lon = atan(q.x, q.z); g.lat = asin(clamp(q.y,-1.,1.)); g.uv = vec2(g.lon/(2.*PI)+.5, .5-g.lat/PI); return g; }
  float sdf(vec2 uv, vec2 dx, vec2 dy){ return (textureGrad(coast, uv, dx*2.5, dy*2.5).r*255. - 128.)*.5; } // px of the 2048 map, <0 on land
  void main(){
    vec2 p = (gl_FragCoord.xy - mid)/rad;
    float l = length(p), px = 1./rad;                 // one screen pixel in globe units
    vec3 col = INK;
    // the drawing, live: each part of the job appears as it is made (T = seconds into the cycle; stage >= 3 is static)
    float still = step(3., stage);
    float tt = mix(T, 9.5, still);                     // reduced motion: the finished drawing, still
    float gd  = clamp(tt/.9, 0., 1.);                 // guides dragged out
    float grd = clamp((tt-.3)/1.6, 0., 1.);           // pencil grid
    float cd  = clamp((tt-1.1)/2.6, 0., 1.);          // coast traced, clockwise, by a lime pen tip
    float wS  = 1. - smoothstep(3.9, 4.6, tt);        // pencil and guides give way to ink
    float hd  = clamp((tt-4.4)/1.8, 0., 1.);          // hatching
    float ik  = clamp((tt-6.)/2.2, 0., 1.);           // ink bleeds along the coasts from many points at once
    float pf  = clamp((tt-8.2)/2.6, 0., 1.);          // white paint pools from inland out to each coast
    float thick = 0.;
    float clr = 1. - smoothstep(10.4, 11., tt);       // the canvas clears for the next drawing
    float sweep = fract(.25 - atan(p.y, p.x)/(2.*PI)); // clockwise from twelve o'clock: only the guides use it
    // each pass turns the globe one extra revolution under a fixed pen, so the drawing goes round the world
    spinE = spin;
    // construction guides around the globe, like a canvas in a design tool; drawn in closer when the screen is narrow
    float gf = clamp((room - 1.02)/.32, .45, 1.), B = 1. + .12*gf, C = 1. + .26*gf, X = 1. + .32*gf;
    float g1 = clamp(1.2 - min(abs(abs(p.x)-B), abs(abs(p.y)-B))/px, 0., 1.)*step(max(abs(p.x),abs(p.y)), B+px);
    float cross = clamp(1.1 - min(abs(p.x), abs(p.y))/px, 0., 1.)*step(l, X);
    float dash = step(.5, fract(atan(p.y,p.x)*30./PI));
    float g2 = clamp(1.1 - abs(l-C)/px, 0., 1.)*dash;
    float handle = 0.;
    for (int k = 0; k < 4; k++){ vec2 c4 = vec2(k<2?-B:B, (k==0||k==2)?-B:B); vec2 d = abs(p-c4); handle = max(handle, step(max(d.x,d.y), 7.*px)*(1.-step(max(d.x,d.y), 5.*px))); }
    float gReveal = step(sweep, gd);
    col = mix(col, ACC, (g1*.40*gReveal + handle*.80*step(.15, gd))*wS*clr);
    col = mix(col, PAPER, (cross*.14*step(.3, gd) + g2*.18*step(sweep, gd*1.15-.15))*wS*clr);
    // a quiet instrument ring around the planet: hairline plus ticks that turn with it
    float ringR = 1.075, rr = abs(l-ringR)/px;
    float ang = atan(p.y, p.x) - (spin - .35)/12.;    // the ring turns a twelfth as fast
    float arc = 2.*PI*l/px;                             // pixels around the ring
    float minor = clamp(1.2 - abs(fract(ang/(2.*PI)*72.+.5)-.5)*arc/72., 0., 1.);
    float major = clamp(1.4 - abs(fract(ang/(2.*PI)*12.+.5)-.5)*arc/12., 0., 1.);
    float band = smoothstep(ringR-.012-px, ringR-.012, l)*step(l, ringR);
    float bandM = smoothstep(ringR-.03-px, ringR-.03, l)*step(l, ringR);
    float tick = max(minor*band*.5, major*bandM);
    col = mix(col, PAPER, (clamp(1.1-rr, 0., 1.)*.16 + tick*.24)*(1.-wS)*clr);
    if (l < 1.+2.*px){
      float z = sqrt(max(0., 1.-l*l));
      vec3 L = normalize(vec3(-.62,.48,.62));
      // far side first: coastlines only, very faint, as if the sea were glass
      vec3 qb = body(vec3(p, -z)); Geo gb = geo(qb);
      vec2 bdx = dFdx(gb.uv), bdy = dFdy(gb.uv); bdx.x -= round(bdx.x); bdy.x -= round(bdy.x);
      float sb = sdf(gb.uv, bdx, bdy);
      float back = iso(sb/1e3, fwidth(sb)/1e3, 1.1)*.085;
      // near side
      vec3 n = vec3(p, z), q = body(n); Geo g = geo(q);
      // ink and paint spread organically: a soft noise field on the globe sets where each starts
      float nz = vnoise(q*3.1)*.65 + vnoise(q*7.3)*.35;
      float ink = smoothstep(nz - .06, nz + .06, ik*1.25 - .12);   // lime bleeds in from many points
      float wC = ink;
      vec2 dx = dFdx(g.uv), dy = dFdy(g.uv); dx.x -= round(dx.x); dy.x -= round(dy.x);
      float s = sdf(g.uv, dx, dy), fs = fwidth(s);
      float land = clamp(.5 - s/max(fs, 1e-4), 0., 1.);
      float lit = clamp(dot(n, L)*.75 + .35, 0., 1.);
      float edge = smoothstep(0., .35, z);              // everything softens into the limb
      // graticule every 15 degrees (meridians stop short of the poles)
      float latd = degrees(g.lat), lond = degrees(g.lon);
      float flw = fwidth(latd), lx = dFdx(lond), ly = dFdy(lond);
      float fln = abs(lx - 360.*round(lx/360.)) + abs(ly - 360.*round(ly/360.));   // across the date line too
      // each parallel draws itself out along its length, both ways from the meridian that faces you at the start, top to bottom;
      // drawn on the globe, not the screen, so the lines stay with it when it is dragged
      float pk = clamp(grd*1.6 - (90.-latd)/180.*.6, 0., 1.);
      float par = iso(latd/15., flw/15., 1.2)*step(abs(mod(lond + 20. + 180., 360.) - 180.)/180., pk);
      float mer = iso(lond/15., fln/15., 1.2)*smoothstep(80., 70., abs(latd))*step((90.-latd)/180., grd*1.1);
      float grat = max(par, mer);
      float eq = iso(latd/180.+.5, flw/180., 1.6)*step(abs(latd), 45.);   // the equator, a touch stronger (not the poles)
      // land: engraved hatching along the parallels, its weight following the light
      float hf = latd/1.15, hw = fwidth(hf);
      float wgt = mix(mix(.55, 2.1, lit*lit), 14., thick);
      float hatch = iso(hf, hw, wgt);
      hatch = clamp(mix(hatch, wgt*.45, smoothstep(.22, .45, hw)), 0., 1.);   // too fine to draw: the line's average tone
      hatch *= smoothstep(-.03, .03, hd*1.08 - (90.-latd)/180.);
      // coast: a crisp line, a faint inner echo, then lime ripples out to sea
      float coastL = iso(s/1e3, fs/1e3, 2.1);
      float inner = iso((s+4.5)/1e3, fs/1e3, 1.)*.35*land;
      float sea = 1.-land;
      // contour rings ripple outward from the coast like water, starting where the ink has reached
      float rfront = 4. + 24.*clamp(ik*1.35 - nz*.35, 0., 1.);
      float rip = iso(s/8., fs/8., 1.3)*sea*step(4., s)*smoothstep(21., 6., s)*step(s, rfront);
      float wave = smoothstep(2.5, 0., abs(s - rfront))*sea*step(.001, ik)*step(ik, .999)*step(s, 26.);
      // white paint pools from deep inland out to each coast (s < 0 on land: -s is the depth inland)
      // a soft, wide edge and paint that thickens as it spreads, so the fill flows rather than steps
      float wF = 0.;                                    // no fill: the globe finishes as a drawing
      float seaF = 0.;
      // light falls off around the back, so the planet has a lit face and a quiet night side
      float day = smoothstep(-.6, .5, dot(n, L));
      vec3 c = mix(INK, SEA, sea*(.35 + .65*day)*smoothstep(6., 8.4, tt));   // the sea darkens evenly; only the lines are drawn
      c = mix(c, PAPER, back*sea*(1.-.5*day));
      c = mix(c, PAPER, grat*(.15 + .25*wS)*(1.-.6*wF)*edge);
      c = mix(c, ACC, eq*.40*edge);
      c = mix(c, PAPER, hatch*land*mix(.62, .85, wC)*mix(.45, 1., day)*edge*(1.-wS)*(1.-.75*wF));
      c = mix(c, ACC, rip*mix(.40, .85, day)*edge*(1.-wS));
      // finished: solid land and sea, lit
      c = mix(c, PAPER*(.28 + .85*lit), land*wF);
      c = mix(c, SEA*(.8 + .6*day), sea*seaF*.9);
      // sketch: a thinner, doubled pencil coast; later the crisp engraved line
      float pencil = max(iso(s/1e3, fs/1e3, 1.0), iso((s+2.6)/1e3, fs/1e3, .8)*.6);
      // the pen goes clockwise round the face of the globe it started on, measured on the globe itself, so the traced
      // coast stays with the land when the globe is dragged (a screen-fixed sweep cut the coasts off mid-drag)
      vec3 FA = normalize(vec3(-.3204, .3523, .8798));            // the point facing you at the start (lon -20, tilt .36)
      vec3 FU = normalize(vec3(0., 1., 0.) - FA*.3523);
      vec3 FR = FU.yzx*FA.zxy - FU.zxy*FA.yzx;                       // FU x FA (the name cross is taken by the guides)
      float gsw = fract(atan(dot(q, FR), dot(q, FU))/(2.*PI) + 1.);
      float traced = step(gsw, cd*1.02);
      float tip = smoothstep(.035, 0., abs(gsw - cd))*step(.001, cd)*step(cd, .999);
      float lineA = mix(max(coastL, inner), pencil, wS)*mix(.70, 1., day)*mix(.6, 1., edge)*(1.-.35*wF)*traced;
      c = mix(c, mix(PAPER*mix(.8, 1., 1.-wS), ACC, wC), lineA);
      c = mix(c, ACC, max(coastL, pencil)*tip*edge);                 // the pen tip glows where it is drawing
      c = mix(c, ACC, wave*.6*mix(.5, 1., day)*edge);                // the ripple's leading edge
      c *= clr;
      float inside = clamp((1.-l)/px + .5, 0., 1.);
      col = mix(col, c, inside);
      // the outline: a paper hairline, lit side brighter, with a lime breath on the night side
      float rim = clamp(1.4-abs(l-1.)/px*.8, 0., 1.);
      float side = dot(normalize(p), normalize(L.xy));
      col = mix(col, mix(ACC, PAPER, smoothstep(-.6, .4, side)), rim*mix(.55, .9, smoothstep(-.6, .4, side)));
    }
    col = mix(INK, col, ready*mix(clr, 1., step(l, 1.+2.*px)));
    o = vec4(col + (h(gl_FragCoord.xy)-.5)/255., 1);
  }`;
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const x = gl.createShader(t);
    gl.shaderSource(x, s);
    gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x));
    gl.attachShader(prog, x);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const u = Object.fromEntries(["coast", "res", "mid", "rad", "spin", "tilt", "stage", "ready", "room", "T", "ACC"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.clearColor(INK[0], INK[1], INK[2], 1);

  // the coastline: open sea until it arrives
  let got = 0;
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  const im = new Image();
  im.onload = async () => {
    await im.decode().catch(() => {});
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const ext = gl.getExtension("EXT_texture_filter_anisotropic");
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    got = 1;
  };
  im.src = base + "coast.png";
  gl.uniform1i(u.coast, 0);

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  // The cycle's clock only runs while the globe is drawn, so each return to Earth picks the story up where it left it.
  let clock = START, last = null, shown = 0, ink = 0;
  // Pixel ratio: at most 2, stepped down (to no less than 1.25) while frames run long, as on a phone straining at full
  // resolution. A step that does not make frames faster is undone and adapting stops: the frame rate is held back by
  // something else (a 30 Hz power-saving mode, a busy page), and a softer globe would buy nothing.
  let cap = Math.min(devicePixelRatio || 1, 2), avg = 0, n = 0, then = 0, tried = null, settled = false;
  const adapt = () => {
    if (settled || ++n < 90) return;
    n = 0;
    if (tried && avg > tried.avg * 0.85) { cap = tried.cap; settled = true; return; }
    tried = null;
    if (avg > 24 && cap > 1.25) { tried = { cap, avg }; cap = Math.max(1.25, cap - 0.25); }
  };
  return {
    get loaded() { return got === 1; },
    get stage() { return calm.matches ? 3 : clock % CYCLE; },
    /** Seconds into the current drawing (always finished under reduced motion). */
    get drawing() { return calm.matches ? CYCLE : clock % CYCLE; },
    /** Start a fresh drawing from the blank canvas: each visit to the Earth draws it again. */
    restart() { clock = START; ink = (ink + 1) % ACCENTS.length; },
    get pixelRatio() { return Math.min(devicePixelRatio || 1, cap); },
    /** `at` (seconds into the drawing) and `accent` (an index into ACCENTS) are for films: they set the drawing directly,
     *  so every frame renders the same however it was reached. The site passes neither. */
    draw({ x, y, r, lon, lat, time, instant = false, at, accent }) {
      const now = performance.now(), ft = now - then;
      then = now;
      if (ft > 0 && ft < 100) {
        avg = avg ? avg * 0.94 + ft * 0.06 : ft;
        adapt();
      }
      const dpr = Math.min(devicePixelRatio || 1, cap);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      if (accent !== undefined) ink = ((accent % ACCENTS.length) + ACCENTS.length) % ACCENTS.length;
      if (at !== undefined) clock = at;
      else if (got && last !== null && time > last) clock += Math.min(time - last, 0.1); // the drawing starts once the coastline has loaded
      last = time;
      if (got) shown = instant ? 1 : shown + (1 - shown) * 0.06;
      const R = r * dpr, cx = x * dpr, cy = h - y * dpr;
      gl.uniform2f(u.res, w, h);
      gl.uniform2f(u.mid, cx, cy);
      gl.uniform1f(u.rad, R);
      gl.uniform1f(u.spin, -lon);
      gl.uniform1f(u.tilt, lat);
      gl.uniform1f(u.stage, calm.matches ? 3 : 0);
      gl.uniform1f(u.T, clock % CYCLE);
      gl.uniform3f(u.ACC, ...rgb(ACCENTS[ink]));
      gl.uniform1f(u.ready, shown);
      gl.uniform1f(u.room, Math.min(x, canvas.clientWidth - x) / r);
      // everything past the guides is plain ink: clear it, and run the shader only around the globe
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const e = Math.ceil(R * 1.34 + 4);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.floor(cx - e), Math.floor(cy - e), 2 * e, 2 * e);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
