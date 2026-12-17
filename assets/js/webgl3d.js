(function (N) {
  'use strict';

  const motionOn = () => N.motion?.enabled?.() ?? true;
  const raf = globalThis.requestAnimationFrame?.bind(globalThis) || ((fn) => setTimeout(fn, 16));
  const caf = globalThis.cancelAnimationFrame?.bind(globalThis) || clearTimeout;

  const M4 = {
    create() { return new Float32Array(16); },
    identity(out) {
      out.fill(0);
      out[0] = out[5] = out[10] = out[15] = 1;
      return out;
    },
    perspective(out, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy * 0.5);
      const nf = 1.0 / (near - far);
      out.fill(0);
      out[0] = f / Math.max(0.1, aspect);
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    lookAt(out, eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[15] = 1;
      return out;
    },
    mul(out, a, b) {
      const r = out === a || out === b ? new Float32Array(16) : out;
      for (let col = 0; col < 4; col++) {
        const c = col * 4;
        const b0 = b[c], b1 = b[c + 1], b2 = b[c + 2], b3 = b[c + 3];
        r[c] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        r[c + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        r[c + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        r[c + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      if (r !== out) out.set(r);
      return out;
    },
    projectPt(vp, x, y, z, w, h) {
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
      const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
      const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14];
      const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (cw <= 0.001) return null;
      return { x: (cx / cw * 0.5 + 0.5) * w, y: (0.5 - cy / cw * 0.5) * h, z: cz / cw };
    },
  };

  function createGL(canvas, opts = {}) {
    const attr = { antialias: true, alpha: opts.alpha !== false, premultipliedAlpha: false, depth: true };
    return canvas.getContext('webgl2', attr) || canvas.getContext('webgl', attr) || canvas.getContext('experimental-webgl', attr);
  }

  function compileProgram(gl, vsSrc, fsSrc) {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const msg = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error(`Shader error: ${msg}`);
      }
      return sh;
    };
    const p = gl.createProgram();
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return p;
  }

  function makeMesh(gl, pos, norm, uv, idx) {
    const vboPos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboPos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    const vboNorm = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboNorm);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);
    const vboUv = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboUv);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vboPos, vboNorm, vboUv, ibo, count: idx.length };
  }

  function bindMesh(gl, mesh, aPos, aNorm, aUv) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboPos);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    if (aNorm >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboNorm);
      gl.enableVertexAttribArray(aNorm);
      gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);
    }
    if (aUv >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vboUv);
      gl.enableVertexAttribArray(aUv);
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
  }

  function createSphereMesh(gl, latBands = 64, lonBands = 96) {
    const pos = [], norm = [], uv = [], idx = [];
    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI) / latBands - Math.PI * 0.5;
      const sinT = Math.sin(theta), cosT = Math.cos(theta);
      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = (lon / lonBands) * Math.PI * 2 - Math.PI;
        const x = cosT * Math.sin(phi), y = sinT, z = cosT * Math.cos(phi);
        pos.push(x, y, z);
        norm.push(x, y, z);
        uv.push(lon / lonBands, 1 - lat / latBands);
      }
    }
    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const a = lat * (lonBands + 1) + lon;
        const b = a + lonBands + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return makeMesh(gl, pos, norm, uv, idx);
  }

  const EARTH_VS = `
    precision highp float;
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUv;
    uniform mat4 uModel;
    uniform mat4 uVP;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vUv;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
      vUv = aUv;
      gl_Position = uVP * wp;
    }
  `;

  // Photorealistic satellite shader with terrain bump shading, ocean specular, soft clouds & Rayleigh limb
  const EARTH_FS = `
    precision highp float;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform sampler2D uRelief;
    uniform vec3 uEye;
    uniform vec3 uSunDir;
    uniform float uZoomNorm;
    uniform float uIsLight;
    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uEye - vWorldPos);
      vec3 L = normalize(uSunDir);
      vec4 tex = texture2D(uTex, vUv);

      // Finite-difference relief normal perturbation for Atlas & Rif topography
      vec2 stepUv = vec2(1.0 / 2048.0, 1.0 / 1024.0);
      float hL = texture2D(uRelief, vUv - vec2(stepUv.x, 0.0)).r;
      float hR = texture2D(uRelief, vUv + vec2(stepUv.x, 0.0)).r;
      float hD = texture2D(uRelief, vUv - vec2(0.0, stepUv.y)).r;
      float hU = texture2D(uRelief, vUv + vec2(0.0, stepUv.y)).r;
      vec3 up = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 T = normalize(cross(up, N));
      vec3 B = cross(N, T);
      float bumpScale = mix(1.8, 3.2, uZoomNorm);
      vec3 Nb = normalize(N + T * ((hL - hR) * bumpScale) + B * ((hD - hU) * bumpScale));

      float ndotl = dot(Nb, L);
      float diff = max(ndotl, 0.0);
      float nz = max(dot(N, V), 0.0);
      float ambient = mix(0.24, 0.42, uIsLight) + 0.14 * uZoomNorm;
      float light = ambient + pow(diff, 0.85) * mix(0.92, 0.78, uIsLight);

      float isOcean = step(tex.r + 0.07, tex.b);
      vec3 H = normalize(L + V);
      float glint = isOcean * pow(max(dot(N, H), 0.0), 48.0) * smoothstep(0.05, 0.4, diff) * 0.28;

      vec3 surface = tex.rgb * light + vec3(0.92, 0.96, 1.0) * glint;
      float cloudFade = (1.0 - 0.88 * uZoomNorm) * tex.a * 0.42;
      float cloudLight = (0.45 + 0.60 * diff);
      surface = mix(surface, vec3(0.95, 0.97, 1.0) * cloudLight, cloudFade);

      // Natural atmospheric Rayleigh scattering near limb (no purple neon)
      float rim = pow(1.0 - nz, 4.2);
      float sunVis = smoothstep(-0.25, 0.45, dot(N, L));
      vec3 atmoColor = mix(vec3(0.24, 0.52, 0.88), vec3(0.42, 0.68, 0.96), sunVis);
      surface += atmoColor * rim * (0.28 + 0.36 * sunVis) * (1.0 - 0.45 * uZoomNorm);

      gl_FragColor = vec4(surface, 1.0);
    }
  `;

  const ATMO_VS = `
    precision highp float;
    attribute vec3 aPos;
    uniform mat4 uVP;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    void main() {
      vec3 wp = aPos * 1.036;
      vWorldPos = wp;
      vNormal = normalize(aPos);
      gl_Position = uVP * vec4(wp, 1.0);
    }
  `;

  const ATMO_FS = `
    precision highp float;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    uniform vec3 uEye;
    uniform vec3 uSunDir;
    uniform float uZoomNorm;
    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uEye - vWorldPos);
      vec3 L = normalize(uSunDir);
      float edge = clamp(1.0 - abs(dot(N, V)), 0.0, 1.0);
      float glow = pow(edge, 3.8) * (1.0 - 0.65 * uZoomNorm);
      float sun = smoothstep(-0.3, 0.55, dot(-N, L));
      vec3 col = mix(vec3(0.16, 0.38, 0.72), vec3(0.45, 0.72, 1.0), sun);
      gl_FragColor = vec4(col, glow * (0.18 + 0.28 * sun));
    }
  `;

  const SKY_VS = `
    precision highp float;
    attribute vec3 aPos;
    uniform mat4 uVP;
    varying vec3 vDir;
    void main() { vDir = aPos; gl_Position = uVP * vec4(aPos * 45.0, 1.0); }
  `;

  const SKY_FS = `
    precision highp float;
    varying vec3 vDir;
    uniform vec3 uBgTop;
    uniform vec3 uBgBot;
    uniform float uShowStars;
    float hash(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    void main() {
      vec3 d = normalize(vDir);
      vec3 col = mix(uBgBot, uBgTop, clamp(d.y * 0.5 + 0.5, 0.0, 1.0));
      if (uShowStars > 0.05) {
        float s = hash(floor(d * 260.0));
        float star = smoothstep(0.9965, 0.9998, s) * uShowStars;
        col += vec3(0.75, 0.84, 0.98) * star * 0.65;
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const LINE_VS = `
    precision highp float;
    attribute vec3 aPos;
    uniform mat4 uVP;
    void main() { gl_Position = uVP * vec4(aPos, 1.0); }
  `;
  const LINE_FS = `
    precision highp float;
    uniform vec4 uColor;
    void main() { gl_FragColor = uColor; }
  `;

  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    if (!l2) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function buildEarthTextures() {
    if (N._glEarthTex2) return N._glEarthTex2;
    const W = 2048, H = 1024;
    const geo = N.GEO || { land: [], morocco: [], neighbors: [], reliefSpines: [] };

    const hash = (ix, iy) => {
      let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    };
    const vnoise = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
    const fbm = (x, y) => 0.52 * vnoise(x, y) + 0.27 * vnoise(x * 2.13 + 7.1, y * 2.13 - 3.4) + 0.14 * vnoise(x * 4.31 - 2.3, y * 4.31 + 5.7) + 0.07 * vnoise(x * 8.63 + 1.9, y * 8.63 - 6.2);

    const maskCan = document.createElement('canvas');
    maskCan.width = W; maskCan.height = H;
    const mctx = maskCan.getContext('2d');
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, W, H);
    const drawPolys = (polys, fill, stroke, lw = 1) => {
      mctx.fillStyle = fill || '#000';
      if (stroke) { mctx.strokeStyle = stroke; mctx.lineWidth = lw; mctx.lineJoin = 'round'; }
      for (const flat of polys) {
        if (flat.length < 6) continue;
        mctx.beginPath();
        for (let i = 0; i < flat.length; i += 2) {
          const px = ((flat[i] + 180) / 360) * W, py = ((90 - flat[i + 1]) / 180) * H;
          if (i === 0) mctx.moveTo(px, py); else mctx.lineTo(px, py);
        }
        mctx.closePath();
        if (stroke) mctx.stroke();
        if (fill) mctx.fill();
      }
    };
    // Continental shelf halo + solid land mask
    drawPolys(geo.land, null, 'rgba(0, 140, 255, 0.45)', 12);
    drawPolys(geo.land, '#ffffff', null);
    if (geo.morocco?.length) drawPolys([geo.morocco], '#ffffff', null);
    const mask = mctx.getImageData(0, 0, W, H).data;

    const tex = new Uint8Array(W * H * 4);
    const relief = new Uint8Array(W * H);
    const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
    const mix = (a, b, t) => a + (b - a) * t;
    const rad = Math.PI / 180;
    const spines = geo.reliefSpines || [];

    for (let y = 0; y < H; y++) {
      const lat = 90 - ((y + 0.5) / H) * 180;
      const absLat = Math.abs(lat);
      const ny = (lat + 90) * 0.085;
      const inMaBox = lat > 20.0 && lat < 37.0;
      for (let x = 0; x < W; x++) {
        const lon = ((x + 0.5) / W) * 360 - 180;
        const idx4 = (y * W + x) * 4;
        const idx1 = y * W + x;
        const isLand = mask[idx4] > 140;
        const shelf = !isLand && mask[idx4 + 2] > 16 ? mask[idx4 + 2] / 255 : 0;

        const nx = Math.cos(lon * rad) * 6.5 + 14;
        const nz = Math.sin(lon * rad) * 6.5 + 14;
        const n = fbm(nx + ny * 0.35, nz + ny);
        const detail = fbm(nx * 3.8 + 19, nz * 3.8 + ny * 2.8);

        let ridge = 0;
        if (inMaBox && lon > -17.5 && lon < 0.0 && isLand) {
          for (const sp of spines) {
            for (let k = 0; k < sp.pts.length - 1; k++) {
              const d = distSeg(lon, lat, sp.pts[k][0], sp.pts[k][1], sp.pts[k + 1][0], sp.pts[k + 1][1]);
              if (d < sp.width) {
                const f = Math.exp(-(d * d) / (0.28 * sp.width * sp.width)) * sp.peak;
                if (f > ridge) ridge = f;
              }
            }
          }
        }

        let r, g, b, elev = 0;
        if (!isLand) {
          r = 8 + shelf * 24 + (n - 0.5) * 6;
          g = 30 + shelf * 56 + (n - 0.5) * 10;
          b = 64 + shelf * 66 + (n - 0.5) * 14;
          if (absLat > 75 + (n - 0.5) * 8) {
            const ice = Math.min(0.88, (absLat - 75) / 9);
            r = mix(r, 224, ice); g = mix(g, 234, ice); b = mix(b, 245, ice);
          }
          elev = 0.08 * shelf;
        } else {
          // Temperate / Mediterranean green-olive base
          let br = mix(46, 78, detail), bg = mix(82, 98, detail), bb = mix(44, 58, detail);

          // Sahara & Moroccan pre-Saharan arid gradient
          const desert = Math.min(1, Math.max(
            Math.max(0, 1 - Math.hypot((lat - 23.0) / 12.5, (lon - 12.0) / 36.0)) * 1.25,
            Math.max(0, 1 - Math.hypot((lat - 26.8) / 7.8, (lon + 9.2) / 9.0)) * 1.15
          ));
          if (desert > 0.04) {
            br = mix(br, 198 + (detail - 0.5) * 26, desert);
            bg = mix(bg, 158 + (detail - 0.5) * 22, desert);
            bb = mix(bb, 108 + (detail - 0.5) * 16, desert);
          }

          // Atlas & Rif mountains elevation shading (warm limestone & ochre highlands)
          const mtn = Math.min(1, ridge * (0.72 + 0.55 * detail));
          if (mtn > 0.08) {
            br = mix(br, 138 + (detail - 0.5) * 26, mtn * 0.72);
            bg = mix(bg, 114 + (detail - 0.5) * 22, mtn * 0.72);
            bb = mix(bb, 88 + (detail - 0.5) * 18, mtn * 0.72);
            if (mtn > 0.76) {
              const crest = Math.min(0.42, (mtn - 0.76) * 1.6) * detail;
              br = mix(br, 178, crest); bg = mix(bg, 158, crest); bb = mix(bb, 138, crest);
            }
          }

          // Polar tundra / ice
          if (absLat > 66) {
            const cold = Math.min(0.92, (absLat - 66) / 14);
            br = mix(br, 212, cold); bg = mix(bg, 220, cold); bb = mix(bb, 228, cold);
          }

          const shade = 0.84 + n * 0.24;
          r = br * shade; g = bg * shade; b = bb * shade;
          elev = Math.min(1, 0.22 + detail * 0.28 + mtn * 0.52);
        }

        const swirl = fbm(nx * 1.45 + 31.2, nz * 1.45 + ny * 1.9);
        const cloudDensity = Math.max(0, swirl - 0.62) * 2.5;
        tex[idx4] = clamp(r);
        tex[idx4 + 1] = clamp(g);
        tex[idx4 + 2] = clamp(b);
        tex[idx4 + 3] = clamp(cloudDensity * 255);
        relief[idx1] = clamp(elev * 255);
      }
    }
    N._glEarthTex2 = { W, H, data: tex, relief };
    return N._glEarthTex2;
  }

  function mountGlobeWebGL(canvas, options = {}, registerStop) {
    const gl = createGL(canvas, { alpha: false });
    if (!gl) return null;

    const parent = canvas.parentElement;
    let hudCanvas = parent?.querySelector('.vip-globe-hud-canvas');
    if (parent && !hudCanvas) {
      hudCanvas = document.createElement('canvas');
      hudCanvas.className = 'vip-globe-hud-canvas';
      hudCanvas.setAttribute('aria-hidden', 'true');
      canvas.after(hudCanvas);
    }

    const progEarth = compileProgram(gl, EARTH_VS, EARTH_FS);
    const progAtmo = compileProgram(gl, ATMO_VS, ATMO_FS);
    const progSky = compileProgram(gl, SKY_VS, SKY_FS);
    const progLine = compileProgram(gl, LINE_VS, LINE_FS);
    const sphere = createSphereMesh(gl, 64, 96);
    const atmoSphere = createSphereMesh(gl, 36, 48);
    const skySphere = createSphereMesh(gl, 20, 28);

    const earthTex = buildEarthTextures();
    const glTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, earthTex.W, earthTex.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, earthTex.data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);

    const glRelief = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, glRelief);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, earthTex.W, earthTex.H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, earthTex.relief);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const geo = N.GEO || { morocco: [], neighbors: [], corridors: [], warehouses: [], cities: [], seas: [], mountains: [] };
    const toVec3 = (lat, lon, r = 1.0) => {
      const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
      const cl = Math.cos(la);
      return [cl * Math.sin(lo) * r, Math.sin(la) * r, cl * Math.cos(lo) * r];
    };
    const makePolyStrip = (flat, r = 1.004, close = true) => {
      const arr = [];
      for (let i = 0; i < flat.length; i += 2) arr.push(...toVec3(flat[i + 1], flat[i], r));
      if (close && flat.length >= 4) arr.push(...toVec3(flat[1], flat[0], r));
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return { vbo, count: arr.length / 3 };
    };
    const moroccoBuf = geo.morocco?.length ? makePolyStrip(geo.morocco, 1.0035, true) : null;
    const neighborBufs = (geo.neighbors || []).map((n) => makePolyStrip(n, 1.002, true));

    // Subdivided road corridor geometries hugging the globe surface (no ocean crossing)
    const buildCorridor = (c) => {
      const dense = [];
      for (let i = 0; i < c.pts.length - 1; i++) {
        const [lon1, lat1] = c.pts[i];
        const [lon2, lat2] = c.pts[i + 1];
        const steps = 6;
        for (let k = 0; k < steps; k++) {
          const f = k / steps;
          dense.push(lon1 + (lon2 - lon1) * f, lat1 + (lat2 - lat1) * f);
        }
      }
      dense.push(c.pts.at(-1)[0], c.pts.at(-1)[1]);
      const pts3 = [];
      for (let i = 0; i < dense.length; i += 2) pts3.push(toVec3(dense[i + 1], dense[i], 1.0042));
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts3.flat()), gl.STATIC_DRAW);
      return { ...c, pts3, vbo, count: pts3.length };
    };
    const corridors = (geo.corridors || []).map(buildCorridor);

    const baseHubs = (geo.warehouses && geo.warehouses.length) ? geo.warehouses : [
      { id: 'WH-CAS', label: 'Casablanca', zone: 'Centre', lat: 33.5731, lon: -7.5898, main: true, approx: true },
      { id: 'WH-TNG', label: 'Tanger', zone: 'Nord', lat: 35.7595, lon: -5.8340, main: false, approx: true },
      { id: 'WH-MRK', label: 'Marrakech', zone: 'Sud', lat: 31.6295, lon: -7.9811, main: false, approx: true },
    ];
    let currentSelected = options.selected || '';
    let hubs = [];
    const syncHubs = (list) => {
      hubs = baseHubs.map((b) => {
        const found = (list || []).find((h) => h.id === b.id);
        return {
          ...b,
          otd: found?.otd ?? null,
          delivered: found?.delivered ?? 0,
          late: found?.late ?? 0,
          inTransit: found?.inTransit ?? 0,
          preparing: found?.preparing ?? 0,
          avgCost: found?.avgCost ?? null,
          pos: toVec3(b.lat, b.lon, 1.008),
        };
      });
    };
    syncHubs(options.hubs);

    const VIEW_PRESETS = {
      earth: { yaw: -0.14, pitch: 0.36, dist: 3.08 },
      morocco: { yaw: -0.125, pitch: 0.525, dist: 1.54 },
      network: { yaw: -0.118, pitch: 0.555, dist: 1.40 },
    };

    let viewMode = options.initialView || (!N._geoIntroPlayed && motionOn() && !options.skipIntro ? 'earth' : 'morocco');
    let activeLayer = options.initialLayer || 'network';
    let animPaused = false;

    const startPose = (!N._geoIntroPlayed && motionOn() && !options.skipIntro)
      ? { yaw: -0.34, pitch: 0.24, dist: 3.22 }
      : (VIEW_PRESETS[viewMode] || VIEW_PRESETS.morocco);

    let yaw = startPose.yaw, pitch = startPose.pitch, camDist = startPose.dist;
    let targetYaw = yaw, targetPitch = pitch, targetDist = camDist;
    let dragging = false, movedDuringDrag = false, lastX = 0, lastY = 0;
    let hoverHub = null, hitBoxes = [], t = 0.2, frameId = 0, stopped = false, lastTickMs = performance.now();

    // Cinematic intro state (runs once per session, interruptible on user input)
    let introActive = Boolean(!N._geoIntroPlayed && motionOn() && !options.skipIntro);
    let introElapsed = 0;
    if (introActive) N._geoIntroPlayed = true;
    const stopIntro = () => { introActive = false; };

    const projMat = M4.create(), viewMat = M4.create(), vpMat = M4.create(), skyVp = M4.create(), modelMat = M4.create();

    const rrect = (ctx, x, y, w, h, r) => {
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    };

    let cachedDpr = Math.min(2, globalThis.devicePixelRatio || 1);
    let cachedW = 400, cachedH = 340;
    let cachedDark = document.documentElement.dataset.theme === 'dark';
    let cachedTc = N.themeColors?.() || { cobalt: '#8B5CF6', emerald: '#10B981', marine: '#17122B', marineInk: '#F5F3FF' };
    const hudCtx = hudCanvas ? hudCanvas.getContext('2d') : null;

    function syncSizeCache() {
      cachedDpr = Math.min(2, globalThis.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      cachedW = Math.max(240, Math.round(rect.width || canvas.clientWidth || 400));
      cachedH = Math.max(200, Math.round(rect.height || canvas.clientHeight || 340));
    }

    function syncThemeCache() {
      cachedDark = document.documentElement.dataset.theme === 'dark';
      cachedTc = N.themeColors?.() || { cobalt: '#8B5CF6', emerald: '#10B981', marine: '#17122B', marineInk: '#F5F3FF' };
    }

    syncSizeCache();
    syncThemeCache();

    // Semantic OTD colors matching target >= 97%
    function statusFor(otd) {
      if (otd == null) return { color: '#94A3B8', glyph: '•', label: 'Sans données' };
      if (otd >= 0.97) return { color: '#10B981', glyph: '✓', label: 'Cible atteinte' };
      if (otd >= 0.90) return { color: '#F59E0B', glyph: '!', label: 'Sous cible' };
      return { color: '#F43F5E', glyph: '▲', label: 'Écart critique' };
    }

    function drawWarehouseIcon(ctx, sx, sy, scale, color, selected) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);
      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath(); ctx.ellipse(0, 5, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      // Main building silhouette (architectural industrial gable)
      ctx.fillStyle = selected ? '#2E1E57' : '#1E2538';
      ctx.strokeStyle = color;
      ctx.lineWidth = selected ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.lineTo(-8, -3);
      ctx.lineTo(0, -8);
      ctx.lineTo(8, -3);
      ctx.lineTo(8, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Loading dock bays
      ctx.fillStyle = color;
      ctx.fillRect(-5, 0, 2.6, 3.5);
      ctx.fillRect(-1.3, 0, 2.6, 3.5);
      ctx.fillRect(2.4, 0, 2.6, 3.5);
      if (selected) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-6, -4.5, 12, 1.4);
      }
      ctx.restore();
    }

    function drawTruckSprite(ctx, x, y, ang, zoomed, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (!zoomed) {
        // Directional chevron at national/orbital scale
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(4.5, 0);
        ctx.lineTo(-3.2, -2.8);
        ctx.lineTo(-1.8, 0);
        ctx.lineTo(-3.2, 2.8);
        ctx.closePath();
        ctx.fill();
      } else {
        // Miniature branded NexaShop truck aligned along road tangent
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.fillRect(-6, -2.5, 12, 5.5);
        // Trailer
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(-6, -2.6, 8.2, 4.6);
        ctx.fillStyle = '#7C3AED';
        ctx.fillRect(-6, -2.6, 8.2, 1.6);
        // Cab
        ctx.fillStyle = color;
        ctx.fillRect(2.4, -2.2, 3.4, 3.8);
        // Subtle directional headlights
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(5.6, -1.8, 1.2, 1.1);
        ctx.fillRect(5.6, 0.3, 1.2, 1.1);
      }
      ctx.restore();
    }

    function drawFrame() {
      const dpr = cachedDpr, w = cachedW, h = cachedH;
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
      const dark = cachedDark, tc = cachedTc;

      gl.viewport(0, 0, pw, ph);
      gl.clearColor(dark ? 0.03 : 0.84, dark ? 0.045 : 0.88, dark ? 0.09 : 0.94, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const eyeX = camDist * Math.cos(pitch) * Math.sin(yaw);
      const eyeY = camDist * Math.sin(pitch);
      const eyeZ = camDist * Math.cos(pitch) * Math.cos(yaw);
      const eye = [eyeX, eyeY, eyeZ];
      const sunDir = [eyeX * 0.45 - 1.25, eyeY * 0.35 + 1.15, eyeZ * 0.45 + 1.35];
      const zoomNorm = Math.max(0, Math.min(1, (3.08 - camDist) / 1.65));
      const isZoomedMa = camDist < 2.15;

      M4.perspective(projMat, (40 * Math.PI) / 180, w / h, 0.08, 100);
      M4.lookAt(viewMat, eye, [0, 0, 0], [0, 1, 0]);
      M4.mul(vpMat, projMat, viewMat);

      const skyView = new Float32Array(viewMat);
      skyView[12] = skyView[13] = skyView[14] = 0;
      M4.mul(skyVp, projMat, skyView);

      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(progSky);
      gl.uniformMatrix4fv(gl.getUniformLocation(progSky, 'uVP'), false, skyVp);
      const lightCarto = !dark && isZoomedMa;
      gl.uniform3fv(gl.getUniformLocation(progSky, 'uBgTop'), dark ? [0.03, 0.045, 0.085] : (lightCarto ? [0.80, 0.87, 0.94] : [0.055, 0.14, 0.28]));
      gl.uniform3fv(gl.getUniformLocation(progSky, 'uBgBot'), dark ? [0.06, 0.085, 0.15] : (lightCarto ? [0.91, 0.94, 0.98] : [0.10, 0.22, 0.38]));
      gl.uniform1f(gl.getUniformLocation(progSky, 'uShowStars'), dark ? (1.0 - zoomNorm * 0.7) : (lightCarto ? 0.0 : 0.35));
      bindMesh(gl, skySphere, gl.getAttribLocation(progSky, 'aPos'), -1, -1);
      gl.drawElements(gl.TRIANGLES, skySphere.count, gl.UNSIGNED_SHORT, 0);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.useProgram(progEarth);
      M4.identity(modelMat);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, glTex);
      gl.uniform1i(gl.getUniformLocation(progEarth, 'uTex'), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, glRelief);
      gl.uniform1i(gl.getUniformLocation(progEarth, 'uRelief'), 1);
      gl.uniformMatrix4fv(gl.getUniformLocation(progEarth, 'uModel'), false, modelMat);
      gl.uniformMatrix4fv(gl.getUniformLocation(progEarth, 'uVP'), false, vpMat);
      gl.uniform3fv(gl.getUniformLocation(progEarth, 'uEye'), eye);
      gl.uniform3fv(gl.getUniformLocation(progEarth, 'uSunDir'), sunDir);
      gl.uniform1f(gl.getUniformLocation(progEarth, 'uZoomNorm'), zoomNorm);
      gl.uniform1f(gl.getUniformLocation(progEarth, 'uIsLight'), dark ? 0.0 : 1.0);
      bindMesh(gl, sphere, gl.getAttribLocation(progEarth, 'aPos'), gl.getAttribLocation(progEarth, 'aNorm'), gl.getAttribLocation(progEarth, 'aUv'));
      gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);

      // Atmospheric Rayleigh scattering shell
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.cullFace(gl.FRONT);
      gl.depthMask(false);
      gl.useProgram(progAtmo);
      gl.uniformMatrix4fv(gl.getUniformLocation(progAtmo, 'uVP'), false, vpMat);
      gl.uniform3fv(gl.getUniformLocation(progAtmo, 'uEye'), eye);
      gl.uniform3fv(gl.getUniformLocation(progAtmo, 'uSunDir'), sunDir);
      gl.uniform1f(gl.getUniformLocation(progAtmo, 'uZoomNorm'), zoomNorm);
      bindMesh(gl, atmoSphere, gl.getAttribLocation(progAtmo, 'aPos'), -1, -1);
      gl.drawElements(gl.TRIANGLES, atmoSphere.count, gl.UNSIGNED_SHORT, 0);
      gl.cullFace(gl.BACK);

      // Geographic borders & road corridors
      gl.useProgram(progLine);
      gl.uniformMatrix4fv(gl.getUniformLocation(progLine, 'uVP'), false, vpMat);
      const aLinePos = gl.getAttribLocation(progLine, 'aPos');
      gl.enableVertexAttribArray(aLinePos);

      if (isZoomedMa) {
        gl.uniform4f(gl.getUniformLocation(progLine, 'uColor'), 0.85, 0.90, 0.96, dark ? 0.25 : 0.36);
        for (const nb of neighborBufs) {
          gl.bindBuffer(gl.ARRAY_BUFFER, nb.vbo);
          gl.vertexAttribPointer(aLinePos, 3, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.LINE_STRIP, 0, nb.count);
        }
      }
      if (moroccoBuf) {
        gl.uniform4f(gl.getUniformLocation(progLine, 'uColor'), 0.96, 0.72, 0.34, isZoomedMa ? 0.92 : 0.72);
        gl.bindBuffer(gl.ARRAY_BUFFER, moroccoBuf.vbo);
        gl.vertexAttribPointer(aLinePos, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.LINE_STRIP, 0, moroccoBuf.count);
      }

      const showRoutes = activeLayer === 'network' || activeLayer === 'flows' || activeLayer === 'delays' || viewMode === 'network';
      if (showRoutes) {
        for (const cor of corridors) {
          const isHighway = cor.kind === 'highway';
          const involvesSel = currentSelected && (cor.from === currentSelected || cor.to === currentSelected);
          let rgba = isHighway ? [0.22, 0.74, 0.97, 0.82] : [0.64, 0.74, 0.88, 0.45];
          if (activeLayer === 'delays') {
            rgba = isHighway ? [0.96, 0.42, 0.38, 0.88] : [0.60, 0.65, 0.75, 0.28];
          } else if (activeLayer === 'flows') {
            rgba = isHighway ? [0.06, 0.72, 0.50, 0.92] : [0.45, 0.68, 0.92, 0.52];
          } else if (involvesSel) {
            rgba = [0.66, 0.48, 0.98, 0.98];
          }
          gl.uniform4f(gl.getUniformLocation(progLine, 'uColor'), ...rgba);
          gl.bindBuffer(gl.ARRAY_BUFFER, cor.vbo);
          gl.vertexAttribPointer(aLinePos, 3, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.LINE_STRIP, 0, cor.count);
        }
      }

      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);

      if (!hudCanvas || !hudCtx) return;
      if (hudCanvas.width !== pw || hudCanvas.height !== ph) { hudCanvas.width = pw; hudCanvas.height = ph; }
      const ctx = hudCtx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const eyeNormLen = Math.hypot(...eye);
      const isFront = (px, py, pz) => (px * eye[0] + py * eye[1] + pz * eye[2]) / eyeNormLen > 0.10;

      // Screen-space collision tracker
      const placedBoxes = [];
      const overlaps = (x, y, bw, bh, pad = 4) => placedBoxes.some((b) => !(x + bw + pad < b.x || x - pad > b.x + b.w || y + bh + pad < b.y || y - pad > b.y + b.h));

      // Subtle geographical labels in Morocco / Network view
      if (isZoomedMa) {
        ctx.save();
        ctx.font = 'italic 500 10.5px "Public Sans", "Segoe UI", sans-serif';
        ctx.fillStyle = dark ? 'rgba(148, 178, 214, 0.62)' : 'rgba(255, 255, 255, 0.78)';
        for (const sea of geo.seas || []) {
          const v = toVec3(sea.lat, sea.lon, 1.002);
          if (!isFront(...v)) continue;
          const s = M4.projectPt(vpMat, ...v, w, h);
          if (!s || s.x < 24 || s.x > w - 100 || s.y < 42 || s.y > h - 38) continue;
          const tw = ctx.measureText(sea.name).width;
          if (!overlaps(s.x - tw * 0.5, s.y - 8, tw, 14, 8)) {
            ctx.fillText(sea.name, s.x - tw * 0.5, s.y);
            placedBoxes.push({ x: s.x - tw * 0.5, y: s.y - 10, w: tw, h: 14 });
          }
        }
        ctx.font = '600 10px "Public Sans", "Segoe UI", sans-serif';
        ctx.fillStyle = dark ? 'rgba(226, 202, 165, 0.65)' : 'rgba(245, 236, 215, 0.82)';
        for (const mtn of geo.mountains || []) {
          const v = toVec3(mtn.lat, mtn.lon, 1.004);
          if (!isFront(...v)) continue;
          const s = M4.projectPt(vpMat, ...v, w, h);
          if (!s || s.x < 24 || s.x > w - 70 || s.y < 42 || s.y > h - 38) continue;
          const lbl = `▲ ${mtn.name}`;
          const tw = ctx.measureText(lbl).width;
          if (!overlaps(s.x - tw * 0.5, s.y - 8, tw, 14, 10)) {
            ctx.fillText(lbl, s.x - tw * 0.5, s.y);
            placedBoxes.push({ x: s.x - tw * 0.5, y: s.y - 10, w: tw, h: 14 });
          }
        }
        ctx.restore();
      }

      // Realistic animated NexaShop trucks moving strictly along road corridor geometry
      const showTrucks = (activeLayer === 'network' || activeLayer === 'flows' || activeLayer === 'delays' || viewMode === 'network') && !animPaused;
      const hwCorridors = corridors.filter((c) => c.kind === 'highway');
      if (showTrucks && hwCorridors.length) {
        hwCorridors.forEach((cor, cIdx) => {
          const numTrucks = activeLayer === 'flows' ? 2 : 1;
          for (let ti = 0; ti < numTrucks; ti++) {
            const rawProg = motionOn() ? ((t * 0.14 + cIdx * 0.31 + ti * 0.5) % 1) : (0.35 + ti * 0.35);
            // Smooth ease-in / ease-out speed curve near warehouse endpoints
            const eased = rawProg < 0.5
              ? 2 * rawProg * rawProg
              : 1 - Math.pow(-2 * rawProg + 2, 2) / 2;
            const maxIdx = cor.pts3.length - 1;
            const fIdx = eased * maxIdx;
            const i0 = Math.min(maxIdx - 1, Math.floor(fIdx));
            const frac = fIdx - i0;
            const pA = cor.pts3[i0], pB = cor.pts3[i0 + 1];
            const px = pA[0] + (pB[0] - pA[0]) * frac;
            const py = pA[1] + (pB[1] - pA[1]) * frac;
            const pz = pA[2] + (pB[2] - pA[2]) * frac;
            if (!isFront(px, py, pz)) continue;
            const scA = M4.projectPt(vpMat, pA[0], pA[1], pA[2], w, h);
            const scB = M4.projectPt(vpMat, pB[0], pB[1], pB[2], w, h);
            const scP = M4.projectPt(vpMat, px, py, pz, w, h);
            if (!scP || !scA || !scB || scP.x < 6 || scP.x > w - 6 || scP.y < 6 || scP.y > h - 6) continue;
            const ang = Math.atan2(scB.y - scA.y, scB.x - scA.x);
            const trColor = activeLayer === 'delays' ? '#F59E0B' : (activeLayer === 'flows' ? '#10B981' : '#38BDF8');
            drawTruckSprite(ctx, scP.x, scP.y, ang, isZoomedMa, trColor);
          }
        });
      }

      // Draw major cities / ports subtly when zoomed into Morocco
      if (isZoomedMa) {
        ctx.save();
        ctx.font = '500 10.5px "Public Sans", "Segoe UI", sans-serif';
        for (const ct of geo.cities || []) {
          const v = toVec3(ct.lat, ct.lon, 1.005);
          if (!isFront(...v)) continue;
          const s = M4.projectPt(vpMat, ...v, w, h);
          if (!s || s.x < 16 || s.x > w - 60 || s.y < 42 || s.y > h - 36) continue;
          ctx.fillStyle = ct.kind === 'port' ? '#38BDF8' : 'rgba(226, 232, 240, 0.82)';
          ctx.beginPath(); ctx.arc(s.x, s.y, ct.kind === 'capital' ? 2.8 : 2.1, 0, Math.PI * 2); ctx.fill();
          const tw = ctx.measureText(ct.name).width;
          const lx = s.x + 6, ly = s.y - 6;
          if (!overlaps(lx, ly, tw, 13, 6)) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
            rrect(ctx, lx - 3, ly - 1, tw + 6, 14, 3);
            ctx.fill();
            ctx.fillStyle = '#E2E8F0';
            ctx.fillText(ct.name, lx, s.y + 3);
            placedBoxes.push({ x: lx - 3, y: ly - 1, w: tw + 6, h: 14 });
          }
        }
        ctx.restore();
      }

      // Prioritize selected hub first for collision-free labeling
      const orderedHubs = [...hubs].sort((a, b) => (a.id === currentSelected ? -1 : b.id === currentSelected ? 1 : a.main ? -1 : 1));
      hitBoxes = [];

      for (const hub of orderedHubs) {
        const [px, py, pz] = hub.pos;
        if (!isFront(px, py, pz)) continue;
        const sc = M4.projectPt(vpMat, px, py, pz, w, h);
        if (!sc) continue;
        const sx = sc.x, sy = sc.y;
        const isSel = currentSelected === hub.id;
        const isHov = hoverHub === hub.id;
        const isActive = isSel || isHov;
        const st = statusFor(hub.otd);

        // Layer-specific halo around hub
        if (activeLayer === 'otd' || activeLayer === 'delays' || activeLayer === 'activity') {
          let ringRad = 18;
          let ringColor = st.color;
          if (activeLayer === 'activity') {
            ringRad = Math.max(14, Math.min(34, 12 + Math.sqrt(hub.delivered || 100) * 0.45));
            ringColor = '#38BDF8';
          } else if (activeLayer === 'delays') {
            ringRad = Math.max(14, Math.min(32, 12 + (hub.late || 0) * 0.04));
            ringColor = (hub.late || 0) > 0 ? '#F43F5E' : '#10B981';
          }
          ctx.save();
          ctx.fillStyle = ringColor;
          ctx.globalAlpha = isActive ? 0.28 : 0.16;
          ctx.beginPath(); ctx.arc(sx, sy, ringRad, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = ringColor;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(sx, sy, ringRad, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }

        // Subtle selection pulse
        if (isActive && motionOn() && !animPaused) {
          const pulse = (t * 0.65) % 1;
          ctx.save();
          ctx.strokeStyle = isSel ? '#A78BFA' : st.color;
          ctx.globalAlpha = (1 - pulse) * 0.78;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sx, sy, 10 + pulse * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Architectural 3D warehouse marker
        const mScale = isSel ? 1.24 : isHov ? 1.12 : (isZoomedMa ? 1.02 : 0.85);
        drawWarehouseIcon(ctx, sx, sy, mScale, isSel ? '#A78BFA' : st.color, isSel);

        // Label content according to active layer
        let detailTxt = hub.otd != null ? ` ${(hub.otd * 100).toFixed(1).replace('.', ',')}\u00a0%` : '';
        if (activeLayer === 'delays' && hub.late != null) detailTxt = ` · ${hub.late} ret.`;
        else if (activeLayer === 'activity') detailTxt = ` · ${hub.delivered} liv.`;

        const text = `${st.glyph} ${hub.label}${detailTxt}`;
        ctx.font = `${isActive ? '700' : '600'} 11.5px "Public Sans", "Segoe UI", sans-serif`;
        const tw = ctx.measureText(text).width;
        const bw = tw + 14, bh = 23;

        // Candidate positions for collision avoidance
        const candidates = [
          [sx + 16, sy - bh * 0.5],
          [sx - bw - 16, sy - bh * 0.5],
          [sx - bw * 0.5, sy - bh - 15],
          [sx - bw * 0.5, sy + 15],
          [sx + 14, sy - bh - 8],
          [sx + 14, sy + 10],
        ];
        let lx = candidates[0][0], ly = candidates[0][1];
        for (const [cx, cy] of candidates) {
          const tx = Math.max(8, Math.min(w - bw - 8, cx));
          const ty = Math.max(44, Math.min(h - bh - 30, cy));
          if (!overlaps(tx, ty, bw, bh, 4)) { lx = tx; ly = ty; break; }
          lx = tx; ly = ty;
        }
        placedBoxes.push({ x: lx, y: ly, w: bw, h: bh });

        // Connector hairline
        ctx.strokeStyle = isSel ? '#A78BFA' : 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(lx + (lx > sx ? 0 : bw), ly + bh * 0.5);
        ctx.stroke();

        // Label pill
        ctx.fillStyle = isSel ? '#6D28D9' : (dark ? 'rgba(14, 17, 29, 0.90)' : 'rgba(15, 23, 42, 0.90)');
        ctx.strokeStyle = isSel ? '#DDD6FE' : st.color;
        ctx.lineWidth = isActive ? 1.4 : 1;
        rrect(ctx, lx, ly, bw, bh, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(text, lx + 7, ly + 15);
        hitBoxes.push({ hub, x: sx, y: sy, r: 18, lx, ly, bw, bh });
      }
    }

    function startLoop() {
      if (stopped || frameId || !motionOn() || !visibility.visible()) return;
      lastTickMs = performance.now();
      frameId = raf(tick);
    }

    function stopLoop() {
      if (frameId) { caf(frameId); frameId = 0; }
    }

    function setView(mode) {
      stopIntro();
      viewMode = VIEW_PRESETS[mode] ? mode : 'morocco';
      const p = VIEW_PRESETS[viewMode];
      targetYaw = p.yaw;
      targetPitch = p.pitch;
      targetDist = p.dist;
      if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; camDist = targetDist; }
      options.onModeChange?.(viewMode);
      drawFrame();
    }

    function setLayer(layer) {
      activeLayer = layer || 'network';
      drawFrame();
    }

    function focusHub(id) {
      stopIntro();
      const hub = hubs.find((h) => h.id === id);
      if (!hub) return;
      viewMode = 'morocco';
      targetYaw = (hub.lon * Math.PI) / 180;
      targetPitch = (hub.lat * Math.PI) / 180;
      targetDist = 1.32;
      if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; camDist = targetDist; }
      options.onModeChange?.('morocco');
      drawFrame();
    }

    function zoomBy(factor) {
      stopIntro();
      targetDist = Math.max(1.24, Math.min(3.8, targetDist * factor));
      viewMode = targetDist < 2.15 ? 'morocco' : 'earth';
      options.onModeChange?.(viewMode);
      if (!motionOn()) { camDist = targetDist; }
      drawFrame();
    }

    function recenterMorocco() { setView('morocco'); }
    function resetCamera() { setView('earth'); }
    function togglePause() {
      animPaused = !animPaused;
      if (!animPaused) startLoop();
      drawFrame();
      return animPaused;
    }

    const visibility = N.motion.observeScene(canvas, (isVis) => {
      if (isVis && motionOn()) startLoop();
      else stopLoop();
    });

    const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

    function tick() {
      frameId = 0;
      if (stopped || !visibility.visible() || !motionOn()) return;
      const nowMs = performance.now();
      const dt = Math.min(0.1, Math.max(0.004, (nowMs - lastTickMs) / 1000));
      lastTickMs = nowMs;
      if (!animPaused) t += dt;

      if (introActive) {
        introElapsed += dt;
        if (introElapsed < 0.9) {
          targetYaw = -0.34; targetPitch = 0.24; targetDist = 3.22;
        } else if (introElapsed < 2.9) {
          const k = easeInOut((introElapsed - 0.9) / 2.0);
          targetYaw = -0.34 + (-0.125 - -0.34) * k;
          targetPitch = 0.24 + (0.50 - 0.24) * k;
          targetDist = 3.22 + (2.75 - 3.22) * k;
        } else if (introElapsed < 5.2) {
          const k = easeInOut((introElapsed - 2.9) / 2.3);
          targetYaw = -0.125;
          targetPitch = 0.50 + (0.525 - 0.50) * k;
          targetDist = 2.75 + (1.54 - 2.75) * k;
          if (k > 0.45 && viewMode !== 'morocco') {
            viewMode = 'morocco';
            options.onModeChange?.('morocco');
          }
        } else {
          introActive = false;
          viewMode = 'morocco';
          targetYaw = VIEW_PRESETS.morocco.yaw;
          targetPitch = VIEW_PRESETS.morocco.pitch;
          targetDist = VIEW_PRESETS.morocco.dist;
          options.onModeChange?.('morocco');
        }
      } else if (!dragging && !animPaused && viewMode === 'earth') {
        const autoYaw = -0.14 + Math.sin(t * 0.16) * 0.14;
        targetYaw += (autoYaw - targetYaw) * Math.min(1, dt * 0.5);
      }

      const camAlpha = 1 - Math.exp(-dt * 6.5);
      yaw += (targetYaw - yaw) * camAlpha;
      pitch += (targetPitch - pitch) * camAlpha;
      camDist += (targetDist - camDist) * camAlpha;
      drawFrame();
      startLoop();
    }

    drawFrame();
    startLoop();

    const resize = new ResizeObserver(() => { syncSizeCache(); drawFrame(); });
    resize.observe(canvas);
    const themeObs = new MutationObserver(() => { syncThemeCache(); drawFrame(); });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const evtTarget = hudCanvas || canvas;
    evtTarget.style.cursor = 'grab';
    evtTarget.addEventListener('pointerdown', (e) => {
      stopIntro();
      dragging = true; movedDuringDrag = false; lastX = e.clientX; lastY = e.clientY;
      evtTarget.style.cursor = 'grabbing';
      evtTarget.setPointerCapture?.(e.pointerId);
    });
    evtTarget.addEventListener('pointermove', (e) => {
      const r = evtTarget.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        if (Math.hypot(dx, dy) > 3) movedDuringDrag = true;
        targetYaw -= dx * (0.0075 * (camDist / 3.05));
        targetPitch = Math.max(-1.25, Math.min(1.25, targetPitch + dy * (0.0055 * (camDist / 3.05))));
        lastX = e.clientX; lastY = e.clientY;
        if (!motionOn()) { yaw = targetYaw; pitch = targetPitch; drawFrame(); }
        return;
      }
      const hit = hitBoxes.find((b) => Math.hypot(mx - b.x, my - b.y) <= b.r || (mx >= b.lx && mx <= b.lx + b.bw && my >= b.ly && my <= b.ly + b.bh));
      hoverHub = hit ? hit.hub.id : null;
      evtTarget.style.cursor = hit ? 'pointer' : 'grab';
    });
    const endDrag = () => { dragging = false; evtTarget.style.cursor = hoverHub ? 'pointer' : 'grab'; };
    evtTarget.addEventListener('pointerup', endDrag);
    evtTarget.addEventListener('pointercancel', endDrag);
    evtTarget.addEventListener('wheel', (e) => {
      if (!e.shiftKey && !options.freeWheel) return;
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      zoomBy((e.deltaY || e.deltaX) > 0 ? 1.10 : 0.90);
    }, { passive: false });
    evtTarget.addEventListener('click', (e) => {
      if (movedDuringDrag) return;
      const r = evtTarget.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const hit = hitBoxes.find((b) => Math.hypot(mx - b.x, my - b.y) <= b.r || (mx >= b.lx && mx <= b.lx + b.bw && my >= b.ly && my <= b.ly + b.bh));
      if (hit && options.onSelect) options.onSelect(hit.hub.id);
    });

    canvas.addEventListener('keydown', (e) => {
      if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(0.86); }
      else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomBy(1.15); }
      else if (e.key.toLowerCase() === 'r') { e.preventDefault(); recenterMorocco(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stopIntro(); targetYaw -= 0.08; drawFrame(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stopIntro(); targetYaw += 0.08; drawFrame(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); stopIntro(); targetPitch = Math.min(1.2, targetPitch + 0.06); drawFrame(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); stopIntro(); targetPitch = Math.max(-1.2, targetPitch - 0.06); drawFrame(); }
    });

    registerStop?.(canvas, () => {
      stopped = true;
      stopLoop();
      visibility.stop();
      resize.disconnect();
      themeObs.disconnect();
      gl.deleteTexture(glTex);
      gl.deleteTexture(glRelief);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    });

    return {
      setView,
      setLayer,
      focusHub,
      zoomBy,
      recenterMorocco,
      resetCamera,
      togglePause,
      isPaused: () => animPaused,
      getState: () => ({ viewMode, activeLayer, yaw, pitch, camDist, animPaused }),
      restoreState(st) {
        if (!st) return;
        stopIntro();
        viewMode = st.viewMode || viewMode;
        activeLayer = st.activeLayer || activeLayer;
        yaw = targetYaw = st.yaw ?? yaw;
        pitch = targetPitch = st.pitch ?? pitch;
        camDist = targetDist = st.camDist ?? camDist;
        animPaused = Boolean(st.animPaused);
        drawFrame();
      },
      update(next = {}) {
        if ('selected' in next) currentSelected = next.selected || '';
        if (next.hubs) syncHubs(next.hubs);
        drawFrame();
      },
    };
  }

  let webglAvailable;
  function supported() {
    if (webglAvailable !== undefined) return webglAvailable;
    try {
      const context = createGL(document.createElement('canvas'));
      webglAvailable = Boolean(context);
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webglAvailable = false;
    }
    return webglAvailable;
  }

  N.GL = { supported, mountGlobeWebGL };
})(globalThis.Nexa ||= {});
