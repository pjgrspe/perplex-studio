// The opening's other worlds: the same Earth (Natural Earth coastlines, coast.png), drawn in six more art styles.
// One WebGL2 quad. Styles: 1 risograph, 4 cyberpunk, 6 comic, 9 16-bit pixel, 11 Y2K, 12 minimal.
// Made on the test page in artifacts/hero-styles (not on the site); change a style there first, then copy it here.
export function makeStyleGlobe(canvas, sty, base = "") {
  let style = sty, quality = 1;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return null;
  const VS = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0,1); }`;
  const FS = `#version 300 es
  precision highp float;
  uniform sampler2D coast, glyphs, txt; uniform vec2 res, mid; uniform float rad, spin, tilt, T, dpr, hasTxt; uniform int sty;
  out vec4 o;
  const float PI = 3.14159265;
  float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float iso(float f, float fw, float w){ float d = abs(fract(f+.5)-.5)/max(fw,1e-5); return clamp(.5*w+.5-d, 0., 1.)*min(1., w); }
  float h3(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float n2(vec2 p){ return vnoise(vec3(p, 0.)); }
  vec3 body(vec3 n){ float c = cos(tilt), s = sin(tilt); n = vec3(n.x, n.y*c + n.z*s, -n.y*s + n.z*c);
    return vec3(n.x*cos(spin) - n.z*sin(spin), n.y, n.x*sin(spin) + n.z*cos(spin)); }
  const vec3 L = normalize(vec3(-.62,.48,.62));
  // everything about the sphere at screen point p (globe units): land, coast distance (map px, <0 inland), light
  struct S { float inside, z, s, fs, land, lit, day, lat, lon, flw, fln; vec3 n, q; };
  S at(vec2 p){
    S r; float l = length(p); r.inside = step(l, 1.); r.z = sqrt(max(0., 1.-l*l));
    r.n = vec3(p, r.z); r.q = body(r.n);
    r.lon = atan(r.q.x, r.q.z); r.lat = asin(clamp(r.q.y,-1.,1.));
    vec2 uv = vec2(r.lon/(2.*PI)+.5, .5-r.lat/PI);
    vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= round(dx.x); dy.x -= round(dy.x);
    r.s = (textureGrad(coast, uv, dx*2.5, dy*2.5).r*255. - 128.)*.5; r.fs = max(fwidth(r.s), 1e-4);
    r.land = clamp(.5 - r.s/r.fs, 0., 1.)*r.inside;
    r.lit = clamp(dot(r.n, L)*.75 + .35, 0., 1.); r.day = smoothstep(-.6, .5, dot(r.n, L));
    r.flw = fwidth(degrees(r.lat)); float lx = dFdx(degrees(r.lon)), ly = dFdy(degrees(r.lon));
    r.fln = abs(lx - 360.*round(lx/360.)) + abs(ly - 360.*round(ly/360.));
    return r;
  }
  // a halftone screen: dot coverage for tone (0..1) on a grid of 'cell' px turned by 'ang'
  float ht(vec2 fc, float ang, float cell, float tone){
    float c = cos(ang), s = sin(ang); vec2 r = mat2(c,-s,s,c)*fc;
    vec2 f = fract(r/cell)-.5; float d = length(f)*cell, rr = sqrt(clamp(tone,0.,1.))*cell*.62;
    return smoothstep(rr+.8, rr-.8, d);
  }
  // a pattern cell on the globe's surface: rows along the latitudes (rowpx tall), a whole number of cells per row (each colpx wide),
  // so dots, grain and gouges wrap the sphere, turn with it and foreshorten into the limb. Returns (x, y in -.5...5, a random id).
  vec3 cellOn(float lat, float lon, float rowpx, float colpx){
    float rh = rowpx/rad, y = (lat + PI*.5)/rh, ry = floor(y);
    float cl = max(cos(-PI*.5 + (ry + .5)*rh), .02);
    float N = max(3., floor(2.*PI*cl*rad/colpx));
    float x = (lon/(2.*PI) + .5)*N + mod(ry, 2.)*.5;
    return vec3(fract(x) - .5, fract(y) - .5, h(vec2(mod(floor(x), N), ry)));
  }
  float sdot(S g, float cellpx, float tone){ vec3 c = cellOn(g.lat, g.lon, cellpx, cellpx); float rr = sqrt(clamp(tone, 0., 1.))*.62; return smoothstep(rr + .09, rr - .09, length(c.xy)); }
  float circle(float l, float R, float w, float px){ return clamp(.5*w + .5 - abs(l-R)/px, 0., 1.); }
  // printed type: the headline drawn into a texture, then printed like the art
  float txtAt(vec2 q){ return texture(txt, vec2(q.x/res.x, 1. - q.y/res.y)).r; }
  // ink spread: a soft sum around the point, pushed past or short of the edge by the paper's fibres, so edges swell unevenly
  vec2 bledInk(vec2 q, float u){
    float s = txtAt(q)*.4;
    for (int i = 0; i < 6; i++){ float a = float(i)*1.0472; s += txtAt(q + vec2(cos(a), sin(a))*1.8*u)*.1; }
    float nz = n2(q/(5.*u))*.55 + n2(q/(1.6*u))*.45;
    float cov = smoothstep(.28, .56, s + (nz - .5)*.34);
    float pool = smoothstep(.3, .45, s)*(1. - smoothstep(.62, .85, s));   // ink gathers at the edge
    return vec2(cov, pool);
  }
  float fbm3(vec3 x){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a*vnoise(x); x = x*2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }
  // distance to a five-point star (r: outer radius, rf: how deep the inner points cut)
  float sdStar5(vec2 q, float r, float rf){
    const vec2 k1 = vec2(.809016994375, -.587785252292);
    vec2 k2 = vec2(-k1.x, k1.y);
    q.x = abs(q.x);
    q -= 2.*max(dot(k1, q), 0.)*k1;
    q -= 2.*max(dot(k2, q), 0.)*k2;
    q.x = abs(q.x);
    q.y -= r;
    vec2 ba = rf*vec2(-k1.y, k1.x) - vec2(0., 1.);
    float hh = clamp(dot(q, ba)/dot(ba, ba), 0., r);
    return length(q - ba*hh)*sign(q.y*ba.x - q.x*ba.y);
  }
  void main(){
    vec2 fc = gl_FragCoord.xy, p = (fc - mid)/rad; float l = length(p), px = 1./rad, u = dpr;
    S g = at(p);
    vec3 col;
    if (sty == 1) { // RISOGRAPH: fluoro pink + blue on cream, halftone, off-register, grain
      // two riso inks, red and blue, on cream paper. Nothing is uniform: ink density blotches at several scales, roller streaks
      // run across the sheet, ink pools at edges, speckle gathers where ink is thin, and the registration drifts across the sheet
      // three inks on warm grey paper: riso blue (screens and fills), fluorescent yellow (lights, overprints to green), black (line)
      vec3 paper = vec3(.91,.875,.83), RED = vec3(1.,.91,.05), BLUE = vec3(.1,.4,.86), BLK = vec3(.08,.08,.09);
      float fib = n2(vec2(fc.x/(2.5*u), fc.y/(60.*u)))*.5 + n2(vec2(fc.x/(70.*u), fc.y/(2.2*u)))*.5;
      col = paper*(.975 + .04*fib)*(.985 + .03*n2(fc/(80.*u)));
      {
        // the sheet is not one texture: broad tonal clouds, warm age stains, a faint diagonal crease, flecks and fibres
        // pressed into the pulp, ghost ink set off from the sheet above, and edges a touch darker from handling
        vec2 uvP = fc/res;
        col *= .955 + .07*n2(fc/(420.*u)) + .03*n2(fc/(150.*u) + 4.);
        float stain = smoothstep(.62, .82, n2(fc/(190.*u) + 9.));
        col = mix(col, col*vec3(.93, .88, .8), stain*.35);
        col = mix(col, col*vec3(.86, .82, .76), smoothstep(.05, 0., abs(n2(fc/(190.*u) + 9.) - .62))*.18);   // the stain's dried edge
        float cr = abs(dot(uvP - vec2(.18, .0), normalize(vec2(.9, -.45)))*res.x/u);
        col *= 1. - .035*smoothstep(3., 0., cr) + .02*smoothstep(8., 3., cr);
        col = mix(col, vec3(.35, .3, .26), step(.9988, h(floor(fc/(1.6*u))))*.55);
        col = mix(col, vec3(.98, .96, .92), step(.9975, h(floor(fc/(1.3*u)) + 3.))*.5);
        col = mix(col, BLUE, smoothstep(.72, .9, n2(fc/(110.*u) + 21.))*.05);
        col *= 1. - .07*smoothstep(.35, .75, max(abs(uvP.x - .5), abs(uvP.y - .5))*1.1);
      }
      float fr = floor(T*1.5);
      // registration: a base offset that drifts across the sheet, plus a slow shift between runs
      vec2 drift = (vec2(n2(fc/(320.*u)), n2(fc/(320.*u) + 7.)) - .5)*4.*u;
      vec2 jb = (vec2(h(vec2(fr, 1.)), h(vec2(2., fr))) - .5)*1.2*u;
      vec2 jr = vec2(4., -3.)*u + drift + (vec2(h(vec2(fr, 5.)), h(vec2(7., fr))) - .5)*1.4*u;
      // each plate's own ink: blotches at three scales and roller streaks along the feed direction
      float blotB = n2(fc/(230.*u))*.5 + n2(fc/(60.*u))*.3 + n2(fc/(15.*u))*.2;
      float blotR = n2(fc/(230.*u) + 3.1)*.5 + n2(fc/(60.*u) + 5.2)*.3 + n2(fc/(15.*u) + 1.7)*.2;
      float streakB = n2(vec2(fc.x/(600.*u), fc.y/(2.6*u)))*.6 + n2(vec2(fc.x/(1100.*u), fc.y/(11.*u)))*.4;
      float streakR = n2(vec2(fc.x/(600.*u) + 4., fc.y/(2.6*u)))*.6 + n2(vec2(fc.x/(1100.*u), fc.y/(11.*u) + 2.))*.4;
      float inkB = clamp(.7 + .38*blotB - .16*streakB, .45, 1.), inkR = clamp(.7 + .38*blotR - .16*streakR, .45, 1.);
      // speckle: pinholes where the plate ran light, almost none where it ran heavy
      float pinB = step(1. - (1. - inkB)*.28, h(floor((fc + jb)/(1.5*u))));
      float pinR = step(1. - (1. - inkR)*.28, h(floor((fc + jr)/(1.5*u)) + 7.));
      float grain = h(floor(fc/(1.3*u)))*.55 + n2(fc/(3.*u))*.45;
      // BLUE: the sea as a dot screen on the surface, the land's shade, a solid coast line and outline
      S b = at((fc + jb - mid)/rad); float lb = length((fc + jb - mid)/rad);
      float seaB = (1.-b.land)*b.inside;
      float bt = seaB*mix(.62, .98, 1.-b.day) + b.land*(1.-b.lit)*.75;
      float blue = sdot(b, 6.5*u, bt)*b.inside;
      // black plate, printed true: the coast line and the outline
      // RED: the land solid, screened only in its deepest shade; the sun-disc; a second outline
      vec2 pr = (fc + jr - mid)/rad; S k = at(pr);
      float red = k.land;                                                        // yellow: the land, solid
      float sun = step(length(pr - vec2(.78, .62)), .48);
      red = max(red, sun);
      float poolB = 0., poolR = 0.;
      // the headline, printed with the same plates: both bleed, pool at the edges, and carry the same blotches
      float blk = max(iso(g.s/1e3, g.fs/1e3, 1.6*u)*g.inside, circle(l, 1., 3.*u, px));
      float poolK = 0.;
      if (hasTxt > .5) { vec2 tk = bledInk(fc, u); blk = max(blk, tk.x); poolK = tk.y; }
      col *= mix(vec3(1.), RED, clamp(red*.92*inkR*(1. - pinR), 0., 1.));
      col *= mix(vec3(1.), BLUE*(1. - .18*poolB), clamp(blue*.9*inkB*(1. - pinB), 0., 1.));
      col *= mix(vec3(1.), BLK*(1. - .3*poolK), clamp(blk*.95*(.9 + .1*inkB)*(1. - pinB*.6), 0., 1.));
    } else if (sty == 4) { // CYBERPUNK: the Earth in characters, neon cyan and magenta on violet-black, a neon grid floor,
      // a soft neon bloom round the globe, and now and then a glitch that slips bands of the picture sideways
      vec2 uvT = fc/res;
      col = mix(vec3(.02,.01,.06), vec3(.09,.03,.16), smoothstep(.8, .0, length((uvT - vec2(.65, .5))*vec2(1.3, 1.))));
      float hz = .3;
      if (uvT.y < hz) {
        float zz = 1./max(hz - uvT.y, .003);
        float gx = (uvT.x - .65)*zz*1.4, gz = zz*.25 + T*.35;
        float gl = max(iso(gx, fwidth(gx), 1.2*u), iso(gz, fwidth(gz), 1.2*u));
        col += vec3(1.,.16,.43)*gl*smoothstep(0., .22, hz - uvT.y)*.5*smoothstep(.34, .6, uvT.x);   // clear under the words
      }
      col += vec3(1.,.16,.43)*.22*exp(-abs(uvT.y - hz)*res.y/(5.*u))*smoothstep(.3, .55, uvT.x);
      col += vec3(.02,.02,.04)*(h(fc + floor(T*30.)) - .5);
      float gt = floor(T*5.), glitch = step(.93, h(vec2(gt, 3.)));
      float band = step(.6, h(vec2(floor(fc.y/(14.*u)), gt)));
      vec2 fg = fc + vec2((h(vec2(floor(fc.y/(14.*u)), gt + 7.)) - .5)*40.*u*glitch*band, 0.);
      vec2 cs = vec2(.6, 1.)*rad/14.;
      vec2 cell = floor(fg/cs), cc = (cell + .5)*cs, lc = fract(fg/cs);
      S k = at((cc - mid)/rad);
      float kl = length((cc - mid)/rad);
      float coastK = smoothstep(7., 1., abs(k.s))*k.inside;
      float tone = k.inside*(k.land*mix(.68, 1., k.lit) + (1.-k.land)*(.08 + .12*k.day));
      tone = max(tone, coastK*.55);
      tone = max(tone, smoothstep(.05, 0., abs(kl - 1.))*.42);
      float idx = floor(clamp(tone, 0., .999)*10.);
      float gly = texture(glyphs, vec2((idx + lc.x)/10., 1. - lc.y)).r;
      vec3 CY = vec3(.02,.85,.91), MG = vec3(1.,.16,.43);
      vec3 PH = mix(vec3(.42,.2,.75), CY, k.land);
      PH = mix(PH, MG, coastK*.85);
      col += PH*gly*(.6 + .9*tone);
      col += PH*.06*tone;
      float halo = exp(-max(l - 1., 0.)*9.)*step(1., l);
      col += mix(MG, CY, smoothstep(-.4, .6, dot(normalize(vec3(p, 0.)), L)))*halo*.22;
      col.r += glitch*band*.08; col.b += glitch*band*.06;
      col *= .86 + .14*step(.5, fract(fc.y/(3.*u)));
    } else if (sty == 9) { // 16-BIT PIXEL: big pixels, a small console palette, dithered shading, dark outline pixels, a pixel starfield
      float ps = max(3., floor(rad/42.));                                       // one art pixel, in screen px
      vec2 pc = (floor(fc/ps) + .5)*ps;
      vec2 pp = (pc - mid)/rad; float pl = length(pp);
      // a dark space ground with pixel stars that twinkle in steps
      col = vec3(.07,.06,.16);
      vec2 cell = floor(fc/ps);
      float s1 = step(.992, h(cell)), tw = step(.5, fract(h(cell + 3.)*7. + floor(T*2.)*.5));
      col = mix(col, mix(vec3(.55,.55,.85), vec3(1.), tw), s1);
      // the Bayer 4x4 dither, for shading in a few colours
      int bx = int(mod(cell.x, 4.)), by = int(mod(cell.y, 4.));
      int bayer[16] = int[16](0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5);
      float dth = (float(bayer[by*4 + bx]) + .5)/16.;
      if (pl < 1.) {
        S k = at(pp);
        float shade = clamp(dot(k.n, L)*.75 + .4, 0., 1.);
        float lvl = floor(shade*3. + dth);                                     // 0..3, dithered between levels
        vec3 seaP[4] = vec3[4](vec3(.1,.13,.35), vec3(.13,.26,.6), vec3(.2,.45,.85), vec3(.42,.7,1.));
        vec3 landP[4] = vec3[4](vec3(.1,.26,.17), vec3(.16,.45,.22), vec3(.33,.68,.27), vec3(.66,.88,.35));
        int li = int(clamp(lvl, 0., 3.));
        vec3 c = k.land > .5 ? landP[li] : seaP[li];
        // snow caps
        if (k.land > .5 && abs(degrees(k.lat)) > 62.) c = mix(vec3(.75,.8,.9), vec3(.97), step(1.5, lvl));
        // a dark outline pixel where land meets sea
        S kx = at(pp + vec2(ps/rad, 0.)), ky = at(pp + vec2(0., ps/rad));
        float edge = step(.5, abs(k.land - kx.land) + abs(k.land - ky.land))*k.land;
        c = mix(c, vec3(.06,.12,.1), edge);
        // a two-pixel highlight on the lit side
        c = mix(c, vec3(.85,.95,1.), step(length(pp - vec2(-.42, .44)), .12)*.55*(1. - k.land));
        col = c;
      }
      // the outline: one dark pixel ring
      col = mix(col, vec3(.04,.03,.1), step(1., pl)*step(pl, 1. + ps/rad*1.2));
    } else if (sty == 12) { // MINIMAL: bone paper, a soft matte sphere, land a shade warmer, one hairline coast, one thin orbit
      vec3 BONE = vec3(.955,.945,.925), INK = vec3(.11,.105,.1);
      vec2 uvS = fc/res;
      col = BONE*(1. - .03*length(uvS - vec2(.7, .5)));
      // a soft contact shadow beneath, nothing else around it
      col *= 1. - .06*smoothstep(.6, 0., length((p - vec2(.1, -1.16))*vec2(1., 3.6)));
      // one thin orbit, tilted, passing behind the globe
      vec2 op = p*mat2(cos(.32), -sin(.32), sin(.32), cos(.32));
      float orb = abs(length(op*vec2(1., 3.4)) - 1.42*1.) ;
      // the orbit in champagne gold: a fine line that catches the light as it goes round, a small gold bead travelling on it
      float oa = atan(op.y/.42, op.x/1.42);
      float ringD = abs(length(op/vec2(1.42, .42)) - 1.)*.42;
      float ringA = smoothstep(1.5*u/rad, .2*u/rad, ringD);
      float sheen = pow(.5 + .5*cos(oa*2. - T*.35 + 1.), 3.);
      vec3 GOLD = mix(vec3(.6, .47, .26), vec3(.97, .9, .72), sheen);
      // no ring: the Earth's own Moon, a small champagne-gold sphere on a slow, unseen orbit, lit from the same sun
      float ba = -T*.07 + 3.75;
      vec2 bd = op - vec2(1.4*cos(ba), .5*sin(ba));
      float br = .085 - .012*sin(ba);
      float md = length(bd)/br, beadIn = smoothstep(1., 1. - 2.*px/br, md);
      vec3 mn = vec3(bd/br, sqrt(max(0., 1. - md*md)));
      vec3 mL = vec3(L.xy*mat2(cos(.32), -sin(.32), sin(.32), cos(.32)), L.z);
      float mdif = max(dot(mn, normalize(mL)), 0.);
      vec3 beadC = mix(vec3(.5, .4, .25), vec3(.93, .84, .64), mdif)*(.92 + .08*vnoise(vec3(mn.xy*9., 1.)));
      beadC += vec3(1., .96, .86)*pow(max(dot(reflect(-normalize(mL), mn), vec3(0, 0, 1)), 0.), 40.)*.5;
      bool beadFront = sin(ba) < 0.;

      if (g.inside > 0.) {
        float ndl = dot(g.n, L);
        float shade = .9 + .1*smoothstep(-.6, .8, ndl);
        vec3 sea = vec3(.94,.93,.91), land = vec3(.86,.84,.8);
        float isLand = clamp(.5 - g.s/max(g.fs, 1e-3), 0., 1.);
        vec3 c = mix(sea, land, isLand)*shade;
        c *= 1. - .05*pow(1. - g.z, 3.);
        c = mix(c, mix(vec3(.6, .47, .26), vec3(.9, .8, .58), smoothstep(-.2, .7, ndl)), iso(g.s/1e3, g.fs/1e3, .9*u)*.8*smoothstep(0., .25, g.z));   // a gold-leaf coastline, brighter where the light falls
        col = mix(col, c, smoothstep(1., 1. - 1.5*px, l));
      }
      col = mix(col, vec3(.66, .54, .34), circle(l, 1., 1.*u, px)*.8);   // a gold hairline round the globe
      // the orbit in front of the globe
      col *= 1. - .25*smoothstep(br*3., 0., length(bd + vec2(0., .02)))*(1. - beadIn)*0.;
    } else if (sty == 11) { // Y2K: a chrome sea mirroring a sky and horizon, holographic foil continents, a pearl iridescent world,
      // a glowing perspective grid floor, sparkles, a lens flare
      vec2 uvS = fc/res;
      // silver-blue iridescence, for reflections and foil
      vec3 holo = .78 + .22*cos(6.2832*(vec3(.55, .6, .7) + uvS.x*.3 + uvS.y*.2 + T*.015));
      // an XP-blue sky, soft clouds drifting low
      col = mix(vec3(.93,.97,1.), vec3(.32,.58,.98), smoothstep(.1, 1., uvS.y));
      float cl = n2(vec2(fc.x/(170.*u) + T*.02, fc.y/(70.*u)))*.6 + n2(fc/(45.*u) + vec2(T*.03, 0.))*.4;
      col = mix(col, vec3(1.), smoothstep(.55, .72, cl)*smoothstep(.85, .25, uvS.y)*.85);
      // a big electric-blue star outline behind the globe
      float sd = sdStar5((p - vec2(.18, .06))*vec2(1., 1.), 1.55, .45);
      float starL = smoothstep(1.4*u/rad, 0., abs(sd))*step(1.03, l);
      starL *= 1. - step(.78, uvS.x)*step(uvS.y, .14);   // keep the date stamp clear
      col = mix(col, vec3(.12,.33,1.), starL*.7);
      // four-point sparkles
      vec2 sg = floor(fc/(60.*u)), sf = fract(fc/(60.*u)) - .5;
      float on = step(.94, h(sg)), tw = .5 + .5*sin(T*2. + h(sg + 4.)*20.);
      float star = smoothstep(.03, .0, abs(sf.x)*abs(sf.y)*30. + length(sf)*.08)*on*tw;
      col = mix(col, vec3(1.), star);
      if (g.inside > 0.) {
        // a gentle bump on the land so the foil catches light at its edges
        #define BUMP(s) (sqrt(clamp(-(s)/20., 0., 1.))*.03)
        float e = 3.*u;
        S gx2 = at(p + vec2(e/rad, 0.)), gy2 = at(p + vec2(0., e/rad));
        float b0 = BUMP(g.s);
        vec3 N = normalize(g.n - vec3((BUMP(gx2.s) - b0)/(e/rad), (BUMP(gy2.s) - b0)/(e/rad), 0.)*.6*smoothstep(0., .3, g.z));
        vec3 V = vec3(0., 0., 1.), R = reflect(-V, N);
        // chrome: a bright sky above the horizon, a dark band below it, then a pale floor; sharp at the horizon
        float hy = R.y;
        vec3 env = hy > 0. ? mix(vec3(.9,.94,1.), vec3(.5,.68,1.), smoothstep(0., .8, hy)) : mix(vec3(.52,.58,.78), vec3(.86,.89,.98), smoothstep(-.02, -.6, hy));
        env = mix(env, vec3(1.), smoothstep(.06, .0, abs(hy))*.35);
        env *= mix(vec3(1.), holo, .25);
        // holographic foil: thin-film colours that shift with the viewing angle and a little across the surface
        float film = (1. - N.z)*1.8 + vnoise(g.q*3.)*.7 + T*.02;
        // a narrow iridescence: silver shifting through ice-blue and lilac, like a holographic sticker
        // full holographic foil: rainbow thin film that shifts with angle, a diffraction grating that throws
        // fine rainbow bands across it, and glints of prismatic sparkle
        float grate = sin((g.q.x*.7 + g.q.y*.7)*rad*.35/u + film*6.)*.5 + .5;
        vec3 foil = .6 + .36*cos(6.2832*(vec3(0., .33, .67) + film*.7 + grate*.04));
        float glint = step(.996, h(floor(fc/(2.*u)) + floor(T*6.)))*smoothstep(.2, .8, max(dot(N, L), 0.));
        foil = mix(foil, env, .32)*(.82 + .3*max(dot(N, L), 0.));
        foil += (.5 + .5*cos(6.2832*(vec3(0., .33, .67) + h(floor(fc/(2.*u))))))*glint*.8;
        float isLand = smoothstep(.5, -2., g.s);
        vec3 c = mix(env*.95, foil, isLand);
        c = mix(c, vec3(.1,.2,.6), iso(g.s/1e3, g.fs/1e3, 1.*u)*.45);
        float rv = max(dot(reflect(-L, N), V), 0.);
        c += vec3(1.)*(pow(rv, 80.)*1.1 + pow(rv, 12.)*.12);
        c += vec3(.7,.85,1.)*pow(1. - N.z, 3.)*.35;
        col = mix(col, c, smoothstep(1., 1. - 2.*px, l));
      }
      // the lens flare on the highlight: a four-point star
      vec2 fp = p - vec2(-.42, .44);
      float fl = exp(-abs(fp.y)*rad/(1.4*u))*exp(-abs(fp.x)*2.5) + exp(-abs(fp.x)*rad/(1.4*u))*exp(-abs(fp.y)*2.5);
      col += vec3(.9,.95,1.)*fl*.35 + vec3(1.)*exp(-length(fp)*rad/(7.*u))*.55;
    } else { // COMIC, MULTIVERSE POP: colour printed off the black line (cyan one way, magenta the other), Ben-Day dots on the
      // surface, shadows drawn as hatching, heavy ink, a dark ground with big neon dots; the globe turns on twos
      vec3 K = vec3(.04,.03,.06), MAG = vec3(1.,.18,.55), CYN = vec3(.0,.86,1.), YEL = vec3(1.,.88,.2), PUR = vec3(.17,.07,.3);
      // the ground: deep purple into navy; a fine halftone fading in from two corners only, so the middle stays clean
      vec2 uvS = fc/res;
      col = mix(vec3(.1,.05,.2), vec3(.05,.06,.18), uvS.x);
      float magT = smoothstep(.75, .0, length((uvS - vec2(0., 0.))*vec2(1.4, 1.)))*.65;
      float cynT = smoothstep(.7, .0, length((uvS - vec2(1., 1.))*vec2(1.4, 1.)))*.55;
      col = mix(col, MAG*.8, ht(fc, .5, 7.*u, magT));
      col = mix(col, CYN*.6, ht(fc + 3., .5, 7.*u, cynT));
      float bar = step(.992, h(vec2(floor(fc.y/(10.*u)), floor(T*4.))))*step(.6, h(vec2(floor(fc.x/(160.*u)), floor(fc.y/(10.*u)))));
      // (the glitch bars read as rendering errors; off)
      // colour plates: the cyan and magenta passes land a few px either side of the black line
      vec2 oc = vec2(-4., 2.)*u, om = vec2(4., -2.)*u;
      S c1 = at((fc + oc - mid)/rad), m1 = at((fc + om - mid)/rad);
      float cyanP = c1.inside*max((1.-c1.land)*(.75 + .25*sdot(c1, 7.*u, mix(.2, .7, 1.-c1.day))), c1.land*sdot(c1, 6.*u, (1.-c1.lit)*.6));
      float magP = m1.inside*max(m1.land*mix(.85, 1., sdot(m1, 6.*u, .35)), (1.-m1.land)*sdot(m1, 7.*u, (1.-m1.day)*.55));
      float yelP = g.inside*g.land*smoothstep(.5, .95, g.lit)*sdot(g, 5.*u, .8);
      vec3 inkC = vec3(1.);
      inkC *= mix(vec3(1.), vec3(0., .86, 1.), cyanP*.95);
      inkC *= mix(vec3(1.), vec3(1., .2, .6), magP*.95);
      inkC *= mix(vec3(1.), vec3(1., .95, .25), yelP*.8);
      col = mix(col, inkC, max(max(c1.inside, m1.inside), g.inside)*max(max(cyanP, magP), yelP));
      col = mix(col, inkC, g.inside*.35);
      // shadows as hatching that follows the surface, then solid black past it
      float dn = dot(g.n, L);
      float hatchA = iso(degrees(g.lat)/1.6, g.flw/1.6, mix(.3, 2.2, smoothstep(.25, -.25, dn))*u);
      float hatchB = iso((degrees(g.lon)*cos(g.lat) + degrees(g.lat))/1.6, (g.fln + g.flw)/1.6, mix(.0, 1.8, smoothstep(-.05, -.4, dn))*u);
      col = mix(col, K, max(hatchA, hatchB)*step(dn, .25)*g.inside);
      col = mix(col, K, step(dn, -.55)*g.inside*.92);
      // heavy ink: coasts and a fat outline, heavier on the shadow side
      col = mix(col, K, iso(g.s/1e3, g.fs/1e3, mix(1.6, 3.4, 1. - g.day)*u)*g.inside);
      col = mix(col, K, circle(l, 1.006, mix(4., 10., smoothstep(.4, -.6, dot(normalize(p), normalize(L.xy))))*u, px));
      // a rim of cyan light on the dark side, cut sharp like a cel
      col = mix(col, CYN, circle(l, .975, 3.*u, px)*smoothstep(.1, -.5, dot(normalize(p), normalize(L.xy)))*.9);
    }
    if (sty == 11) {
      // a 2000s screen: fewer colours with a dither, a touch of noise, faint scanlines
      float bd = h(floor(fc)) - .5;
      col = floor(col*28. + .5 + bd*.9)/28.;
      col *= .96 + .04*step(.5, fract(fc.y*.5));
      col += (h(fc + floor(T*12.)) - .5)*.03;
      // a screen that's alive: a soft bright band rolling down, a faint flicker, and now and then a thin tracking line
      float yy = fc.y/res.y;
      float roll = fract(-T*.09);
      col *= 1. + .07*exp(-pow((yy - roll)/.05, 2.)) + .03*exp(-pow((yy - roll + .14)/.15, 2.));
      col *= .985 + .015*sin(T*47.)*sin(T*13.);
      float tk = step(.93, h(vec2(floor(T*3.), 1.)));
      float ty = h(vec2(floor(T*3.), 2.));
      col = mix(col, col*1.12 + .03, tk*smoothstep(.006, 0., abs(yy - ty))*.8);
    }
    float gr = h(fc + fract(T*7.)*vec2(61.3, 17.9)) - .5;
    col *= 1. + gr*(sty == 4 ? .1 : .035);
    col *= 1. - .08*smoothstep(.6, 1.25, length((fc/res - .5)*vec2(res.x/res.y, 1.)))*(sty == 2 || sty == 4 ? 0. : 1.);
    o = vec4(col + (h(fc)-.5)/255., 1);
  }`;
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x));
    gl.attachShader(prog, x);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  const u = Object.fromEntries(["coast", "glyphs", "txt", "res", "mid", "rad", "spin", "tilt", "T", "dpr", "sty", "hasTxt"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const tex = (unit, src, mip) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); }
    else { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  // the ASCII ramp, drawn into a strip of cells shaped like the screen's (0.6 wide); redrawn once the mono font has loaded
  const gc = document.createElement("canvas"); gc.width = 400; gc.height = 64;
  const drawRamp = (font) => {
    const gx = gc.getContext("2d"); gx.fillStyle = "#000"; gx.fillRect(0, 0, 400, 64);
    gx.fillStyle = "#fff"; gx.font = font; gx.textAlign = "center"; gx.textBaseline = "middle";
    [..." .:-=+*#%@"].forEach((ch, i) => gx.fillText(ch, i * 40 + 20, 33));
    tex(1, gc, false); gl.uniform1i(u.glyphs, 1);
  };
  drawRamp("600 50px 'Courier New', monospace");
  document.fonts?.load("400 50px 'Share Tech Mono'").then(() => drawRamp("400 50px 'Share Tech Mono', 'Courier New', monospace")).catch(() => {});
  let ready = false;
  const im = new Image();
  im.onload = () => { tex(0, im, true); gl.uniform1i(u.coast, 0); ready = true; };
  im.src = base + "coast.png";
  gl.uniform1f(u.hasTxt, 0);
  const blank = document.createElement("canvas"); blank.width = blank.height = 1; tex(2, blank, false); gl.uniform1i(u.txt, 2);
  return {
    /** A canvas the size of the drawing buffer with white text on black: printed with the art's inks. */
    setText(c) { tex(2, c, false); gl.uniform1i(u.txt, 2); gl.uniform1f(u.hasTxt, 1); },
    get ready() { return ready; },
    /** Draw each style once into a tiny buffer, so the graphics driver has done its first-run work before anyone sees it. */
    warm(list) {
      if (!ready) return false;
      canvas.width = canvas.height = 64; gl.viewport(0, 0, 64, 64);
      gl.uniform2f(u.res, 64, 64); gl.uniform2f(u.mid, 32, 32); gl.uniform1f(u.rad, 20); gl.uniform1f(u.dpr, 1);
      for (const n of list) { gl.uniform1i(u.sty, n); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      return true;
    },
    /** Switch the art style this canvas draws. */
    set style(n) { style = n; },
    /** Lower it (down to 0.6) when frames run long: the worlds are textured, so a little less resolution barely shows. */
    set quality(q) { quality = q; },
    get quality() { return quality; },
    get style() { return style; },
    draw({ x, y, r, lon, lat, time }) {
      // at most 1.5x and about 2.6 million pixels: these worlds are grain, ink and glow, and the type over them stays sharp
      let dpr = Math.min(devicePixelRatio || 1, 1.5);
      const area = canvas.clientWidth * canvas.clientHeight * dpr * dpr;
      if (area > 2.6e6) dpr *= Math.sqrt(2.6e6 / area);
      dpr *= quality * (style === 11 ? 0.5 : 1);   // Y2K: a low-res capture, softly upscaled
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(u.res, w, h); gl.uniform2f(u.mid, x * dpr, h - y * dpr); gl.uniform1f(u.rad, r * dpr);
      gl.uniform1f(u.spin, -lon); gl.uniform1f(u.tilt, lat); gl.uniform1f(u.T, time ?? 0); gl.uniform1f(u.dpr, dpr); gl.uniform1i(u.sty, style);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
