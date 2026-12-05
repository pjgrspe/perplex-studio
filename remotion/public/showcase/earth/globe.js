// The opening's Earth. One WebGL2 quad, no libraries. Imagery: NASA (Blue Marble, city lights), public domain.
export function makeGlobe(canvas, base = "") {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const VS = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0,1); }`;
  const FS = `#version 300 es
  precision highp float;
  uniform sampler2D day, data; uniform vec2 res, mid; uniform float rad, lon, lat, time, ready;
  out vec4 o;
  const float PI = 3.14159265;
  float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  vec3 stars(vec2 p){
    vec3 c = vec3(0);
    for (int i=0;i<2;i++){ float s = i==0 ? 34. : 61.; vec2 g = floor(p*s), f = fract(p*s)-.5; float r = h(g+float(i)*7.);
      if (r>.93){ vec2 q = vec2(h(g+3.),h(g+9.))-.5; float d = length(f-q*.7); c += mix(vec3(.75,.85,1.),vec3(1.,.9,.78),h(g+5.))*smoothstep(.055,.0,d)*pow((r-.93)/.07,2.); } }
    return c;
  }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    vec2 px = vec2(gl_FragCoord.x, res.y-gl_FragCoord.y), p = (px-mid)/rad; p.y = -p.y;
    float l = length(p);
    vec3 L = normalize(vec3(-.72,.42,.50));
    vec3 col = stars((px-vec2(lon*rad*.04,0.))/res.y)*.9;
    // air: a thin bright line at the edge and a soft falloff into space
    float side = smoothstep(-.55,.75,dot(normalize(vec3(p,.18)),L));
    float out_ = max(l-1.,0.);
    col += vec3(.20,.47,1.)*(exp(-out_*34.)*.62+exp(-out_*8.)*.13)*side*ready;
    if (l<1.004){
      float z = sqrt(max(0.,1.-l*l)); vec3 n = vec3(p,z);
      float a = .30, cl = cos(lat), sl = sin(lat);
      vec3 q = vec3(n.x*cos(a)+n.y*sin(a), -n.x*sin(a)+n.y*cos(a), n.z);
      q = vec3(q.x, q.y*cl+q.z*sl, -q.y*sl+q.z*cl);
      float u = atan(q.x,q.z)/(2.*PI)+lon/(2.*PI)+.5, v = .5-asin(clamp(q.y,-1.,1.))/PI;
      vec2 uv = vec2(u,v), dx = dFdx(uv), dy = dFdy(uv); dx.x -= round(dx.x); dy.x -= round(dy.x);
      vec3 land = pow(textureGrad(day,uv,dx,dy).rgb,vec3(2.2));
      vec3 m = textureGrad(data,uv,dx,dy).rgb;
      float cloud = pow(textureGrad(data,uv+vec2(time*.0012,0.),dx,dy).r,2.1);
      float shade = pow(textureGrad(data,uv+vec2(time*.0012+.004,.003),dx,dy).r,1.5);
      float d = dot(n,L), lit = smoothstep(-.10,.28,d)*max(d*.86+.14,0.);
      vec3 sea = vec3(.006,.030,.085);
      vec3 ground = mix(land*1.25, sea, m.b*.86);
      vec3 H = normalize(L+vec3(0,0,1));
      ground += m.b*(pow(max(dot(n,H),0.),90.)*.9+pow(max(dot(n,H),0.),14.)*.10)*vec3(1.,.86,.66);
      vec3 c = mix(ground*(1.-.55*shade), vec3(.95,.97,1.), cloud*.8)*lit*1.35;
      c *= mix(vec3(1.35,.72,.42),vec3(1.),smoothstep(.0,.34,d));                          // warm light along the edge of night
      float night = smoothstep(.10,-.16,d);
      c += pow(m.g,1.35)*vec3(1.,.66,.30)*3.4*night*(1.-cloud*.75)+vec3(.004,.008,.02)*night;
      float rim = pow(1.-z,2.6);
      c += vec3(.17,.42,1.)*rim*smoothstep(-.25,.5,d)*1.15;
      col = mix(col, c*ready, smoothstep(1.002,1.002-3./rad,l));
    }
    col = pow(aces(col*1.05),vec3(1./2.2));
    o = vec4(col+(h(gl_FragCoord.xy)-.5)/255.,1);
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
  gl.useProgram(prog);
  const U = (n) => gl.getUniformLocation(prog, n);
  const u = Object.fromEntries(["day", "data", "res", "mid", "rad", "lon", "lat", "time", "ready"].map((n) => [n, U(n)]));
  let got = 0;
  let shown = 0;
  const tex = (unit, file, srgb) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    const im = new Image();
    im.onload = async () => {
      await im.decode().catch(() => {});
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const ext = gl.getExtension("EXT_texture_filter_anisotropic");
      if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      got++;
    };
    im.src = base + file;
  };
  tex(0, "earth-day.webp");
  tex(1, "earth-data.webp");
  gl.uniform1i(u.day, 0);
  gl.uniform1i(u.data, 1);
  return {
    get loaded() { return got === 2; },
    draw({ x, y, r, lon, lat, time, instant = false }) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      if (got === 2) shown = instant ? 1 : shown + (1 - shown) * 0.06;
      gl.uniform2f(u.res, w, h);
      gl.uniform2f(u.mid, x * dpr, y * dpr);
      gl.uniform1f(u.rad, r * dpr);
      gl.uniform1f(u.lon, lon);
      gl.uniform1f(u.lat, lat);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.ready, shown);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
