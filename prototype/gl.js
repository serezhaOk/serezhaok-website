// Слой превью: один шейдер, одна сетка-плоскость. Рисует прямоугольник с картинкой,
// гнёт его линзой (lens) и по скорости полёта (vel). Координаты — CSS-пиксели экрана.
window.createGL = function (canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;

  const VS = `#version 300 es
  in vec2 a; uniform vec4 rect; uniform vec2 res, bend; uniform float lens; uniform vec3 L; // L: сила, отдаление центра, радиус
  out vec2 uv;
  void main(){
    vec2 c = a - .5;
    vec2 p = rect.xy + c * rect.zw - res * .5;
    p -= bend * dot(c, c) * 2.;                     // углы отстают от центра
    float r2 = dot(p, p) / (L.z * L.z);             // впуклая линза: чем дальше от центра, тем сильнее растягивает
    vec2 q = p * (1. - L.y) * (1. + L.x * r2 / (1. + .25 * r2));
    p = mix(p, q, lens);
    uv = a;
    gl_Position = vec4(p.x / res.x * 2., -p.y / res.y * 2., 0., 1.);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D tex; uniform vec4 rect; uniform vec3 color; uniform float ready, alpha, radius, ar, zoom, focus;
  void main(){
    vec2 s = rect.zw, h = s * .5, p = abs((uv - .5) * s) - h + radius;
    float d = length(max(p, 0.)) + min(max(p.x, p.y), 0.) - radius;
    float w = max(fwidth(d), 1e-4), m = clamp(-d / w, 0., 1.);
    float box = s.x / s.y;                          // cover: обрезаем картинку под рамку
    vec2 k = box > ar ? vec2(1., ar / box) : vec2(box / ar, 1.);
    vec3 c = mix(color, texture(tex, (uv - .5) * k / zoom + .5).rgb, ready);
    float ring = smoothstep(4. * w, 3. * w, -d) * focus;
    c = mix(c, vec3(.1, .36, 1.), ring);
    float al = m * alpha; o = vec4(c * al, al);
  }`;
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog); gl.useProgram(prog);
  const u = {};
  for (const n of ['rect', 'res', 'bend', 'lens', 'L', 'color', 'ready', 'alpha', 'radius', 'ar', 'zoom', 'focus']) u[n] = gl.getUniformLocation(prog, n);

  const N = 28, v = [], ix = [];
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) v.push(x / N, y / N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * (N + 1) + x; ix.push(i, i + 1, i + N + 1, i + 1, i + N + 2, i + N + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  return {
    canvas,
    texture() {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      return t;
    },
    upload(t, src) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D); // миниатюры в столбике без мипмапов рябят
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    },
    begin(W, H, lens) {
      const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(W * d), h = Math.round(H * d);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, W, H); gl.uniform3f(u.L, lens.k, lens.z, lens.R);
    },
    // p: {x, y, w, h, l, r}; m: {tex, color, ready, ar}
    draw(p, m, alpha, zoom = 1, focus = 0, bx = 0, by = 0) {
      gl.bindTexture(gl.TEXTURE_2D, m.tex);
      gl.uniform4f(u.rect, p.x, p.y, p.w, p.h); gl.uniform1f(u.lens, p.l);
      gl.uniform1f(u.radius, Math.max(0, Math.min(p.r, p.w / 2, p.h / 2)));
      gl.uniform3f(u.color, m.color[0] / 255, m.color[1] / 255, m.color[2] / 255);
      gl.uniform1f(u.ready, m.ready); gl.uniform1f(u.ar, m.ar); gl.uniform1f(u.alpha, alpha);
      gl.uniform1f(u.zoom, zoom); gl.uniform1f(u.focus, focus); gl.uniform2f(u.bend, bx, by);
      gl.drawElements(gl.TRIANGLES, N * N * 6, gl.UNSIGNED_SHORT, 0);
    },
  };
};
