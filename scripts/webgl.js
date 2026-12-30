/**
 * WebGL2 Film-Graded Stage, Matte Foreground Cutout,
 * Draggable Speaking Strip & Pointer Image Trail
 */

import { $, $$, gsap, prefersReducedMotion } from './shared.js?v=2';

const hexToRgb01 = (hex) => {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const VERT_SRC = `#version 300 es
in vec2 p;
out vec2 vUv;
uniform vec4 uRegion;
void main() {
  vUv = uRegion.xy + (p * 0.5 + 0.5) * uRegion.zw;
  gl_Position = vec4(p, 0., 1.);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uA, uB;
uniform vec2 uRes, uVid, uFocus, uPtr;
uniform float uZoom, uMix, uTime, uDpr;
uniform vec3 uLift, uGamma, uGain, uShadow, uMid, uHigh, uHalCol;
uniform float uContrast, uSat, uMap, uGrain, uGrainSize, uHal, uAb, uVig, uDepth;
uniform float uStyleMix, uStyleScale, uLensR, uPtrOn;
uniform int uStyle, uLens;
uniform vec4 uTint;
uniform float uTintEnd;
#ifdef MATTE
uniform vec4 uBox;
uniform vec2 uSkyOff, uKey;
uniform float uDebug;
#endif

vec3 src(vec2 uv, float lod) {
  return mix(textureLod(uA, uv, lod).rgb, textureLod(uB, uv, lod).rgb, uMix);
}

float lum(vec3 c) {
  return dot(c, vec3(.299, .587, .114));
}

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  float ar = uRes.x / uRes.y, vr = uVid.x / uVid.y;
  vec2 s = ar > vr ? vec2(1., vr / ar) : vec2(ar / vr, 1.);
  vec2 uv = (vUv - .5) * s / uZoom + uFocus;
  vec2 fc = vUv * uRes;

  // Pointer parallax using luminance as a lightweight depth proxy
  float l0 = lum(src(uv, 1.));
  uv += uPtr * uDepth * (l0 - .35);

  // Radial chromatic aberration
  vec2 d = vUv - .5;
  vec2 ab = d * uAb * (.4 + dot(d, d) * 3.);
  vec3 c = vec3(src(uv + ab, 0.).r, src(uv, 0.).g, src(uv - ab, 0.).b);

#ifdef MATTE
  // Soft chroma/luma sky-difference matte inside the figure bounding box
  vec2 mq = (uv - uBox.xy) / uBox.zw;
  float inside = 1. - smoothstep(.78, 1., max(abs(mq.x), abs(mq.y)));
  vec3 raw = src(uv, 0.);
  vec3 skyc = src(uv + uSkyOff, 3.);
  float dd = length(raw - skyc);
  float br = (raw.b - raw.r) - (skyc.b - skyc.r);
  float kk = max(dd, max(0., -br) * 1.4);
  float ma = smoothstep(uKey.x, uKey.y, kk) * inside;
  vec3 fg = clamp((raw - (1. - ma) * skyc) / max(ma, .25), 0., 1.);
  c += (fg - raw) * (1. - step(.999, ma)) * .6;
#endif

  // Warm highlight halation
  if (uHal > 0.001) {
    vec3 b = src(uv, 4.) * .5 + src(uv, 6.) * .5;
    float h = max(lum(b) - .42, 0.);
    c += uHalCol * h * uHal * 1.6;
  }

  // Film tone curve + 3-way split colour map
  c = pow(max(c + uLift, 0.), 1. / max(uGamma, .001)) * uGain;
  c = (c - .5) * uContrast + .5;
  float L = lum(c);
  c = mix(vec3(L), c, uSat);
  if (uMap > 0.) {
    vec3 gm = L < .5 ? mix(uShadow, uMid, L * 2.) : mix(uMid, uHigh, (L - .5) * 2.);
    c = mix(c, gm, uMap);
  }

  // 24 fps luminance-weighted film grain
  float gs = max(1., uGrainSize * uDpr);
  float n = hash(floor(fc / gs) + vec2(floor(uTime * 24.) * 37.13, floor(uTime * 24.) * 19.77)) - .5;
  float Lg = lum(c);
  c += n * uGrain * (.4 + 1.2 * (1. - abs(Lg - .5) * 2.));

  // Vignette & upper sky tint
  float v = smoothstep(.95, .25, length(d) * 1.15);
  c *= mix(1., v, uVig);

  float fromTop = 1. - vUv.y;
  c *= mix(vec3(1.), uTint.rgb, uTint.a * (1. - smoothstep(0., uTintEnd, fromTop)));

#ifdef MATTE
  c = clamp(c, 0., 1.);
  if (uDebug > .5) { o = vec4(vec3(1., .05, .85) * ma, ma); return; }
  o = vec4(c * ma, ma);
#else
  o = vec4(c, 1.);
#endif
}`;

function createProgram(canvas, fragSource, alpha) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'WebGL shader error');
    }
    return sh;
  };

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSource));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  const uniforms = new Map();
  const U = (name) => {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(prog, name));
    return uniforms.get(name);
  };

  const makeTex = (unit) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };

  const tA = makeTex(0);
  const tB = makeTex(1);
  gl.uniform1i(U('uA'), 0);
  gl.uniform1i(U('uB'), 1);

  return { gl, prog, tA, tB, U };
}

export const LOOKS = {
  warmFilm: {
    contrast: 1.04,
    saturation: 0.92,
    gain: [1.03, 1, 0.95],
    lift: [0.02, 0.012, 0.006],
    grain: 0.09,
    grainSize: 1.8,
    halation: 0.6,
    halationColor: '#ff9a62',
    aberration: 0.0012,
    vignette: 0.38,
  },
};

/**
 * Mount a WebGL2 film-graded video or image stage onto a <canvas>.
 * Automatically pauses video/RAF when off-screen or when tab is hidden,
 * caps devicePixelRatio at 2 (1.5 on small viewports), and handles reduced motion.
 */
export async function createStage(canvas, opts) {
  const reduced = prefersReducedMotion();
  const sources = Array.isArray(opts.src) ? opts.src : [opts.src];
  let cfg = {
    focus: [0.5, 0.5],
    zoom: 1,
    playbackRate: 1,
    crossfade: true,
    lift: [0, 0, 0],
    gamma: [1, 1, 1],
    gain: [1, 1, 1],
    contrast: 1.05,
    saturation: 1,
    map: undefined,
    grain: 0.06,
    grainSize: 1.6,
    halation: 0.35,
    halationColor: '#ffb48a',
    aberration: 0.0015,
    vignette: 0.35,
    style: 'none',
    styleMix: 0,
    styleScale: 5,
    depth: 0.012,
    lens: 'none',
    lensRadius: 0.16,
    topTint: undefined,
    ...opts,
  };

  const matte = opts.matte;
  const isImage = /\.(jpe?g|png|webp|avif)(\?.*)?$/i.test(sources[0]);

  const makeVideo = () => {
    const v = document.createElement('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'metadata';
    v.crossOrigin = 'anonymous';
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.src = sources[0];
    if (opts.poster) v.poster = opts.poster;
    return v;
  };

  const vidA = isImage ? document.createElement('video') : makeVideo();
  const vidB = isImage ? document.createElement('video') : makeVideo();
  const img = new Image();
  let imgReady = false;
  if (isImage) {
    img.crossOrigin = 'anonymous';
    img.src = sources[0];
  }

  const pointerTarget = opts.pointerTarget || canvas.parentElement || canvas;
  const mainGl = createProgram(canvas, FRAG_SRC, false);

  // Graceful fallback to native HTML element when WebGL2 is unavailable
  if (!mainGl && isImage) {
    img.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:contrast(1.06) saturate(.92)';
    canvas.replaceWith(img);
    matte?.canvas.remove();
    return {
      video: vidA,
      webgl: false,
      set() {},
      destroy() {},
      project: (x, y) => [x, y],
      aspect: () => 16 / 9,
    };
  }

  if (!mainGl) {
    vidA.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:contrast(1.08) saturate(.92) brightness(.95)';
    canvas.replaceWith(vidA);
    matte?.canvas.remove();
    if (!reduced) vidA.play().catch(() => {});
    return {
      video: vidA,
      webgl: false,
      set() {},
      destroy() {
        vidA.pause();
      },
      project: (x, y) => [x, y],
      aspect: () => 16 / 9,
    };
  }

  const matteGl = matte
    ? createProgram(
        matte.canvas,
        FRAG_SRC.replace('#version 300 es', '#version 300 es\n#define MATTE 1'),
        true
      )
    : null;

  if (matte && !matteGl) matte.canvas.remove();
  const contexts = matteGl ? [mainGl, matteGl] : [mainGl];

  const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, idle: 0 };
  const onPointerMove = (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
    ptr.on = 1;
    ptr.idle = 0;
  };
  if (!reduced) {
    pointerTarget.addEventListener('pointermove', onPointerMove, { passive: true });
  }

  const uploadTex = (ctx, tex, unit, media) => {
    const gl = ctx.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, media);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  let readyFired = false;
  let videoStarted = false;
  const startVideos = () => {
    if (videoStarted) return;
    videoStarted = true;
    vidA.playbackRate = vidB.playbackRate = cfg.playbackRate;
    if (cfg.crossfade && isFinite(vidA.duration)) {
      vidB.currentTime = vidA.duration / 2;
    }
    if (!reduced) {
      vidA.play().catch(() => {});
      vidB.play().catch(() => {});
    }
  };

  if (isImage) {
    img.onload = () => {
      for (const ctx of contexts) {
        uploadTex(ctx, ctx.tA, 0, img);
        uploadTex(ctx, ctx.tB, 1, img);
      }
      imgReady = true;
    };
    if (img.complete && img.naturalWidth) img.onload();
  } else {
    vidA.addEventListener('loadedmetadata', startVideos);
    vidA.load();
    vidB.load();
    if (vidA.readyState >= 1) startVideos();
  }

  const getMediaSize = () =>
    isImage
      ? [img.naturalWidth || 16, img.naturalHeight || 9]
      : [vidA.videoWidth || 1280, vidA.videoHeight || 720];

  const project = (nx, ny, scale = 1) => {
    const [mw, mh] = getMediaSize();
    const ar = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const vr = mw / mh;
    const sx = ar > vr ? 1 : ar / vr;
    const sy = ar > vr ? vr / ar : 1;
    const z = cfg.zoom * scale * (isImage ? 1.055 : 1);
    const px = ((nx - cfg.focus[0]) * z) / sx + 0.5;
    const py = ((1 - ny - cfg.focus[1]) * z) / sy + 0.5;
    return [px, 1 - py];
  };

  let rafId = 0;
  let lastTime = performance.now();
  const startTime = lastTime;
  let dpr = 1;
  let destroyed = false;
  let region = [0, 0, 1, 1];

  const layoutMatte = () => {
    if (!matte || !matteGl) return;
    const [bx, by, bw, bh] = matte.box;
    const xs = [];
    const ys = [];
    for (const z of [0.9, 1.12]) {
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const [px, py] = project(bx + sx * bw, by + sy * bh, z);
          xs.push(px);
          ys.push(py);
        }
      }
    }
    const pad = 0.035;
    let x0 = Math.max(0, Math.min(...xs) - pad);
    let x1 = Math.min(1, Math.max(...xs) + pad);
    let y0 = Math.max(0, Math.min(...ys) - pad);
    let y1 = Math.min(1, Math.max(...ys) + pad);
    if (x1 <= x0 || y1 <= y0) {
      x0 = 0;
      y0 = 0;
      x1 = 0.002;
      y1 = 0.002;
    }
    region = [x0, 1 - y1, x1 - x0, y1 - y0];
    const s = matte.canvas.style;
    s.position = 'absolute';
    s.left = `${x0 * 100}%`;
    s.top = `${y0 * 100}%`;
    s.width = `${(x1 - x0) * 100}%`;
    s.height = `${(y1 - y0) * 100}%`;
    matte.canvas.width = Math.max(2, Math.round((x1 - x0) * canvas.width));
    matte.canvas.height = Math.max(2, Math.round((y1 - y0) * canvas.height));
    matteGl.gl.viewport(0, 0, matte.canvas.width, matte.canvas.height);
  };

  const resize = () => {
    const maxDpr = window.innerWidth <= 640 ? 1.5 : 2;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(2, Math.round(rect.width * dpr));
    canvas.height = Math.max(2, Math.round(rect.height * dpr));
    mainGl.gl.viewport(0, 0, canvas.width, canvas.height);
    layoutMatte();
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let inView = true;
  const io = new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? true;
    if (!isImage && !reduced && videoStarted) {
      if (inView) {
        vidA.play().catch(() => {});
        vidB.play().catch(() => {});
      } else {
        vidA.pause();
        vidB.pause();
      }
    }
  });
  io.observe(canvas);

  const drawPass = (ctx, now, mixVal, isMatte) => {
    const gl = ctx.gl;
    const U = ctx.U;
    gl.useProgram(ctx.prog);

    const set3 = (name, rgb) => gl.uniform3f(U(name), rgb[0], rgb[1], rgb[2]);
    const [mw, mh] = getMediaSize();

    gl.uniform4f(
      U('uRegion'),
      isMatte ? region[0] : 0,
      isMatte ? region[1] : 0,
      isMatte ? region[2] : 1,
      isMatte ? region[3] : 1
    );
    gl.uniform2f(U('uRes'), canvas.width, canvas.height);
    gl.uniform2f(U('uVid'), mw, mh);
    gl.uniform2f(U('uFocus'), cfg.focus[0], cfg.focus[1]);
    gl.uniform2f(U('uPtr'), ptr.x, ptr.y);

    const idleZoom = isImage && !reduced ? cfg.zoom * (1.04 + 0.03 * Math.sin(((now - startTime) / 1000) * 0.17)) : cfg.zoom;
    gl.uniform1f(U('uZoom'), idleZoom);
    gl.uniform1f(U('uMix'), mixVal);
    gl.uniform1f(U('uTime'), reduced ? 0 : (now - startTime) / 1000);
    gl.uniform1f(U('uDpr'), dpr);

    set3('uLift', cfg.lift);
    set3('uGamma', cfg.gamma);
    set3('uGain', cfg.gain);

    const map = cfg.map;
    set3('uShadow', map ? hexToRgb01(map.shadow) : [0, 0, 0]);
    set3('uMid', map ? hexToRgb01(map.mid) : [0.5, 0.5, 0.5]);
    set3('uHigh', map ? hexToRgb01(map.high) : [1, 1, 1]);
    set3('uHalCol', hexToRgb01(cfg.halationColor));

    gl.uniform1f(U('uContrast'), cfg.contrast);
    gl.uniform1f(U('uSat'), cfg.saturation);
    gl.uniform1f(U('uMap'), map ? map.amount : 0);
    gl.uniform1f(U('uGrain'), cfg.grain);
    gl.uniform1f(U('uGrainSize'), cfg.grainSize);
    gl.uniform1f(U('uHal'), cfg.halation);
    gl.uniform1f(U('uAb'), cfg.aberration);
    gl.uniform1f(U('uVig'), cfg.vignette);
    gl.uniform1f(U('uDepth'), reduced ? 0 : cfg.depth);
    gl.uniform1f(U('uStyleMix'), 0);
    gl.uniform1f(U('uStyleScale'), cfg.styleScale);
    gl.uniform1f(U('uLensR'), cfg.lensRadius);
    gl.uniform1f(U('uPtrOn'), ptr.on);
    gl.uniform1i(U('uStyle'), 0);
    gl.uniform1i(U('uLens'), 0);

    const tint = cfg.topTint;
    const tintRgb = tint ? hexToRgb01(tint.color) : [1, 1, 1];
    gl.uniform4f(U('uTint'), tintRgb[0], tintRgb[1], tintRgb[2], tint ? tint.amount : 0);
    gl.uniform1f(U('uTintEnd'), tint ? tint.end : 0.5);

    if (isMatte && matte) {
      const [bx, by, bw, bh] = matte.box;
      gl.uniform4f(U('uBox'), bx, 1 - by, bw, bh);
      const skyOff = matte.skyOffset || [-bw * 1.9, 0];
      gl.uniform2f(U('uSkyOff'), skyOff[0], -skyOff[1]);
      const key = matte.key || [0.075, 0.19];
      gl.uniform2f(U('uKey'), key[0], key[1]);
      gl.uniform1f(U('uDebug'), matte.debug ? 1 : 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const tick = (now) => {
    if (destroyed) return;
    rafId = requestAnimationFrame(tick);

    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!inView || document.hidden) return;

    if (!reduced) {
      ptr.idle += dt;
      if (ptr.idle > 3) {
        ptr.tx = Math.sin(now / 2600) * 0.5;
        ptr.ty = Math.sin(now / 3700 + 1.2) * 0.35;
      }
      const ease = 1 - Math.exp(-5 * dt);
      ptr.x += (ptr.tx - ptr.x) * ease;
      ptr.y += (ptr.ty - ptr.y) * ease;
    }

    const vidReady = !isImage && vidA.readyState >= 2;
    if (vidReady) {
      for (const ctx of contexts) {
        uploadTex(ctx, ctx.tA, 0, vidA);
        if (cfg.crossfade) uploadTex(ctx, ctx.tB, 1, vidB);
      }
    }

    if (isImage && !imgReady) return;

    // Seamless crossfade between dual video offsets to mask loop seam
    let mixVal = 0;
    const dur = vidA.duration;
    if (!isImage && cfg.crossfade && isFinite(dur) && dur > 0) {
      const wA = Math.pow(Math.sin(Math.PI * ((vidA.currentTime % dur) / dur)), 2);
      const wB = Math.pow(Math.sin(Math.PI * ((vidB.currentTime % dur) / dur)), 2);
      mixVal = wB / Math.max(1e-4, wA + wB);
    }

    drawPass(mainGl, now, mixVal, false);
    if (matteGl) drawPass(matteGl, now, mixVal, true);

    if (!readyFired && (imgReady || vidReady)) {
      readyFired = true;
      opts.onReady?.();
      // For reduced motion, render one crisp still frame and stop ambient loop
      if (reduced) {
        cancelAnimationFrame(rafId);
      }
    }
  };

  rafId = requestAnimationFrame(tick);

  return {
    video: vidA,
    webgl: true,
    project,
    aspect: () => {
      const [mw, mh] = getMediaSize();
      return mw / mh;
    },
    set(next) {
      cfg = { ...cfg, ...next };
      if (next.playbackRate) vidA.playbackRate = vidB.playbackRate = next.playbackRate;
      layoutMatte();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      pointerTarget.removeEventListener('pointermove', onPointerMove);
      if (!isImage) {
        vidA.pause();
        vidB.pause();
        vidA.removeAttribute('src');
        vidB.removeAttribute('src');
      }
      for (const ctx of contexts) {
        ctx.gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    },
  };
}

/** Draggable / wheel / keyboard horizontal photograph strip with velocity lean. */
export function initStrip(strip) {
  if (!strip) return;
  const track = $('.strip-track', strip);
  const progressBar = $('.strip-progress i', strip.parentElement || strip);
  if (!track) return;

  let currentX = 0;
  let targetX = 0;
  let minX = 0;
  let dragging = false;
  let startClientX = 0;
  let startTrackX = 0;
  let lastClientX = 0;
  let velocity = 0;
  let movedDistance = 0;
  let visible = true;

  const measure = () => {
    minX = Math.min(0, strip.clientWidth - track.scrollWidth);
    targetX = Math.max(minX, Math.min(0, targetX));
  };
  measure();

  new ResizeObserver(measure).observe(track);
  new ResizeObserver(measure).observe(strip);
  new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
  }).observe(strip);

  strip.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    movedDistance = 0;
    startClientX = lastClientX = e.clientX;
    startTrackX = targetX;
    velocity = 0;
    strip.classList.add('dragging');
    strip.setPointerCapture?.(e.pointerId);
  });

  strip.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastClientX;
    lastClientX = e.clientX;
    movedDistance += Math.abs(dx);
    velocity = velocity * 0.7 + dx * 0.3;
    targetX = Math.max(minX - 80, Math.min(80, startTrackX + (e.clientX - startClientX)));
  });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    strip.classList.remove('dragging');
    targetX = Math.max(minX, Math.min(0, targetX + velocity * 14));
  };

  strip.addEventListener('pointerup', endDrag);
  strip.addEventListener('pointercancel', endDrag);
  strip.addEventListener('pointerleave', endDrag);

  strip.addEventListener(
    'click',
    (e) => {
      if (movedDistance > 6) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

  strip.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        targetX = Math.max(minX, Math.min(0, targetX - e.deltaX));
      }
    },
    { passive: false }
  );

  strip.addEventListener('keydown', (e) => {
    const step = strip.clientWidth * 0.4;
    if (e.key === 'ArrowRight') {
      targetX = Math.max(minX, targetX - step);
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      targetX = Math.min(0, targetX + step);
      e.preventDefault();
    }
  });

  const cards = $$('.scard', track);
  gsap.ticker.add((_, dtMs) => {
    if (!visible) return;
    const speed = prefersReducedMotion() ? 60 : 9;
    const lerp = 1 - Math.exp(-speed * Math.min(0.05, dtMs / 1000));
    currentX += (targetX - currentX) * lerp;

    if (Math.abs(targetX - currentX) > 0.05 || !track.dataset.set) {
      track.style.transform = `translate3d(${currentX.toFixed(2)}px,0,0)`;
      track.dataset.set = '1';
    }

    if (progressBar) {
      const ratio = minX === 0 ? 1 : 0.14 + 0.86 * (currentX / minX);
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    if (!prefersReducedMotion()) {
      const lean = Math.max(-3, Math.min(3, (targetX - currentX) * 0.04));
      cards.forEach((card, idx) => {
        card.style.setProperty('--lean', `${(lean * (idx % 2 ? 1 : -1)).toFixed(2)}deg`);
      });
    }
  });
}

/** Pointer-following photograph trail inside dark Speaking section (desktop fine pointer only). */
export function initTrail(section, urls) {
  if (
    !section ||
    !window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
    prefersReducedMotion()
  ) {
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'trail';
  wrap.setAttribute('aria-hidden', 'true');

  const items = urls
    .concat(urls)
    .slice(0, 10)
    .map((src) => {
      const card = document.createElement('div');
      card.className = 'trail-img';
      card.innerHTML = `<img src="${src}" alt="" decoding="async">`;
      wrap.appendChild(card);
      return card;
    });
  section.appendChild(wrap);

  let idx = 0;
  let lastX = -999;
  let lastY = -999;
  const angles = [-7, 5, -3, 8, -5, 3];

  section.addEventListener('pointerleave', () => {
    lastX = lastY = -999;
  });

  section.addEventListener('pointermove', (e) => {
    if (e.target.closest('a,button,input')) return;
    const rect = section.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (Math.hypot(x - lastX, y - lastY) < 120) return;

    const dx = x - lastX;
    const dy = y - lastY;
    lastX = x;
    lastY = y;

    const el = items[idx % items.length];
    idx++;
    gsap.killTweensOf(el);
    gsap.set(el, {
      x,
      y,
      xPercent: -50,
      yPercent: -50,
      rotate: angles[idx % angles.length],
      scale: 0.7,
      opacity: 0,
      zIndex: idx,
    });
    gsap
      .timeline()
      .to(el, { opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out' })
      .to(
        el,
        {
          x: x + Math.max(-60, Math.min(60, dx * 0.4)),
          y: y + Math.max(-60, Math.min(60, dy * 0.4)),
          duration: 0.9,
          ease: 'power2.out',
        },
        0
      )
      .to(el, { opacity: 0, scale: 0.85, duration: 0.5, ease: 'power2.in' }, 0.55);
  });
}
