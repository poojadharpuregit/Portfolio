/**
 * Home Page Entry — WebGL Hero, 3D Book, Quotes Carousel,
 * Podcast Player, Speaking Strip & Contact Forms
 */

import {
  $,
  $$,
  gsap,
  prefersReducedMotion,
  initChrome,
  initSmoothScroll,
  handleInitialHash,
  revealWipe,
  splitLines,
  initParallax,
  initReveals,
  initDialogs,
  bindForm,
} from './shared.js';
import { createStage, LOOKS, initStrip, initTrail } from './webgl.js';
import { initVariableWeight } from './weight.js';
import { BRAND, MEDIA, HOME_CONFIG } from './copy.js';

const DEBUG_MATTE = new URLSearchParams(location.search).has('matte');
const LANDSCAPE_BOX = [0.705, 0.28, 0.125, 0.24];
const PORTRAIT_BOX = [0.68, 0.28, 0.125, 0.24];

/** Mount WebGL hero stage, foreground matte cutout, and aligned variable-weight title. */
function initHero(heroEl) {
  let stage = null;
  let weightCtrl = null;
  let isPortrait = false;
  let ro = null;
  let resolveReady = () => { };

  const controller = {
    ready: new Promise((res) => {
      resolveReady = res;
    }),
    destroy: () => cleanup(),
    matteOn: false,
  };

  let anchorX = 0;
  let anchorChar = null;
  let baselineY = 0;

  const checkPortrait = () => heroEl.clientWidth / Math.max(1, heroEl.clientHeight) < 0.95;

  const layoutName = () => {
    if (!stage) return;
    const w = heroEl.clientWidth;
    const h = heroEl.clientHeight;
    const nameEl = $('.name', heroEl);
    const chars = $$('.ch', nameEl);
    if (!chars.length) return;

    const pad = Math.max(16, w * 0.04);
    const maxW = isPortrait ? w - pad * 2 : Math.max(260, w * 0.56 - pad);
    let size = isPortrait ? Math.min(w * 0.22, h * 0.14) : Math.min(w * 0.12, h * 0.22);

    const measure = () => {
      heroEl.style.setProperty('--name-size', `${size.toFixed(1)}px`);
      nameEl.style.left = `${pad.toFixed(1)}px`;
      nameEl.style.top = '0px';
      return nameEl.getBoundingClientRect().width;
    };

    const measuredW = measure();
    if (measuredW > maxW) {
      size *= maxW / measuredW;
      measure();
    }

    const topY = isPortrait ? Math.max(76, h * 0.11) : Math.max(84, h * 0.13);
    nameEl.style.left = `${pad.toFixed(1)}px`;
    nameEl.style.top = `${topY.toFixed(1)}px`;
  };

  const keepAnchorAligned = () => {
    if (!anchorChar || !stage) return;
    const nameEl = $('.name', heroEl);
    const nr = nameEl.getBoundingClientRect();
    const cr = anchorChar.getBoundingClientRect();
    const currentOffset = cr.left + cr.width / 2 - nr.left;
    const nextLeft = anchorX - currentOffset;
    const prevLeft = parseFloat(nameEl.style.left || '0');
    if (Math.abs(nextLeft - prevLeft) > 0.4) {
      nameEl.style.left = `${nextLeft.toFixed(1)}px`;
    }
  };

  let inView = true;
  new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? true;
  }).observe(heroEl);

  gsap.ticker.add(() => {
    if (inView) keepAnchorAligned();
  });

  const mount = async () => {
    isPortrait = checkPortrait();
    const oldStage = $('canvas.stage', heroEl);
    let stageCanvas;
    if (oldStage) {
      stageCanvas = oldStage.cloneNode(false);
      oldStage.replaceWith(stageCanvas);
    } else {
      stageCanvas = document.createElement('canvas');
      stageCanvas.className = 'stage';
      stageCanvas.setAttribute('aria-hidden', 'true');
      heroEl.prepend(stageCanvas);
    }

    $('canvas.cutout', heroEl)?.remove();

    stageCanvas.style.opacity = '0';
    heroEl.dataset.mode = isPortrait ? 'portrait' : 'landscape';

    const baseLook = { ...LOOKS.warmFilm };
    const stageOpts = isPortrait
      ? {
        ...baseLook,
        src: MEDIA.heroMain,
        zoom: 1.05,
        focus: [0.68, 0.45],
        contrast: 1.04,
        saturation: 0.96,
        gain: [1.01, 1, 0.97],
        lift: [0.008, 0.006, 0.004],
        halation: 0.14,
        halationColor: '#ffd9a6',
        grain: 0.06,
        vignette: 0.28,
        depth: 0.011,
        map: { shadow: '#2A1E17', mid: '#B9A981', high: '#F4EEE3', amount: 0.08 },
        topTint: { color: '#8aa0b0', amount: 0.18, end: 0.42 },
      }
      : {
        ...baseLook,
        src: MEDIA.heroMain,
        zoom: 1,
        focus: [0.5, 0.5],
        contrast: 1.04,
        saturation: 0.96,
        gain: [1.01, 1, 0.97],
        lift: [0.008, 0.006, 0.004],
        halation: 0.16,
        halationColor: '#ffd9a6',
        grain: 0.06,
        vignette: 0.28,
        depth: 0.011,
        map: { shadow: '#2A1E17', mid: '#B9A981', high: '#F4EEE3', amount: 0.08 },
        topTint: { color: '#8aa0b0', amount: 0.18, end: 0.42 },
      };

    stage = await createStage(stageCanvas, {
      ...stageOpts,
      pointerTarget: heroEl,
      onReady: () => {
        gsap.to(stageCanvas, {
          opacity: 1,
          duration: 0.6,
          ease: 'power1.out',
        });
        resolveReady();
      },
    });

    controller.matteOn = false;
    heroEl.classList.add('no-matte');
    heroEl.style.backgroundImage = '';

    const nameEl = $('.name', heroEl);
    weightCtrl?.destroy();
    weightCtrl = initVariableWeight(nameEl, BRAND.heroName, {
      min: 300,
      max: 780,
      radius: isPortrait ? 1.1 : 1.4,
    });

    layoutName();
    ro?.disconnect();
    ro = new ResizeObserver(() => {
      if (checkPortrait() !== isPortrait) {
        cleanup(true);
        mount();
      } else {
        layoutName();
      }
    });
    ro.observe(heroEl);
  };

  const cleanup = (keepObservers = false) => {
    stage?.destroy();
    stage = null;
    if (!keepObservers) {
      ro?.disconnect();
      weightCtrl?.destroy();
    }
  };

  mount();
  return controller;
}

/** Staggered hero entrance sequence. */
function playHeroIntro(heroEl) {
  if (!heroEl) return gsap.timeline();
  const chars = $$('.ch', heroEl);
  const heroLine = $$('[data-hero-line]', heroEl);
  const nav = $$('.nav');
  const intros = $$('[data-intro]', heroEl);

  if (prefersReducedMotion()) {
    const targets = [...intros, ...heroLine, ...nav];
    if (targets.length) gsap.set(targets, { clearProps: 'all' });
    return gsap.timeline();
  }

  const fadeTargets = [...intros, ...heroLine];
  if (fadeTargets.length) gsap.set(fadeTargets, { opacity: 0, y: 16 });
  if (chars.length) gsap.set(chars, { yPercent: 115 });
  if (nav.length) gsap.set(nav, { opacity: 0, y: -10 });

  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  if (nav.length) tl.to(nav, { opacity: 1, y: 0, duration: 0.9 }, 0);
  if (chars.length) tl.to(chars, { yPercent: 0, duration: 1.25, stagger: 0.055, ease: 'expo.out' }, 0.05);

  const eyebrow = $('[data-intro="eyebrow"]', heroEl);
  const sub = $('[data-intro="sub"]', heroEl);
  const cta = $('[data-intro="cta"]', heroEl);
  const proof = $('[data-intro="proof"]', heroEl);

  if (eyebrow) tl.to(eyebrow, { opacity: 1, y: 0, duration: 0.9 }, 0.5);
  if (heroLine.length) tl.to(heroLine, { opacity: 1, y: 0, duration: 1 }, 0.7);
  if (sub) tl.to(sub, { opacity: 1, y: 0, duration: 0.9 }, 0.95);
  if (cta) tl.to(cta, { opacity: 1, y: 0, duration: 0.8 }, 1.15);
  if (proof) tl.to(proof, { opacity: 1, y: 0, duration: 0.9 }, 1.4);
  return tl;
}

/** Interactive 3D hardcover book tilt + specular sheen. */
function initBook3D(section) {
  if (!section) return;
  const stage = $('[data-book-stage]', section);
  const rig = $('[data-book-rig]', section);
  const shadow = $('.book-shadow', section);
  const gloss = $('.gloss', section);
  if (!stage || !rig || !shadow || !gloss) return;

  const base = { ry: -26, rx: 7 };
  if (prefersReducedMotion()) {
    gsap.set(rig, { rotateY: base.ry, rotateX: base.rx });
    return;
  }

  gsap.set(rig, { rotateY: base.ry, rotateX: base.rx, transformPerspective: 0 });
  const toRy = gsap.quickTo(rig, 'rotateY', { duration: 0.9, ease: 'power3.out' });
  const toRx = gsap.quickTo(rig, 'rotateX', { duration: 0.9, ease: 'power3.out' });
  const toSh = gsap.quickTo(shadow, 'x', { duration: 0.9, ease: 'power3.out' });

  let lastMove = -99;
  let elapsed = 0;
  let inView = true;

  new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? true;
  }).observe(section);

  const pose = (nx, ny) => {
    toRy(base.ry + nx * 34);
    toRx(base.rx - ny * 16);
    toSh(-nx * 30);
    gloss.style.setProperty('--gx', `${(50 + nx * 45).toFixed(1)}%`);
    gloss.style.setProperty('--gy', `${(40 - ny * 35).toFixed(1)}%`);
  };

  section.addEventListener(
    'pointermove',
    (e) => {
      const r = stage.getBoundingClientRect();
      const nx = Math.max(-1.3, Math.min(1.3, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      const ny = Math.max(
        -1.3,
        Math.min(1.3, -((e.clientY - (r.top + r.height / 2)) / (r.height / 2)))
      );
      lastMove = elapsed;
      pose(nx, ny);
    },
    { passive: true }
  );

  gsap.ticker.add((_, dtMs) => {
    elapsed += dtMs / 1000;
    if (!inView || elapsed - lastMove < 2.5) return;
    pose(Math.sin(elapsed * 0.55) * 0.7, Math.sin(elapsed * 0.37 + 1) * 0.4);
  });
}

/** Testimonials carousel + WebGL wheat field background. */
async function initQuotes(section) {
  if (!section) return;
  const quotes = $$('.quote', section);
  const dots = $$('.qdot', section);
  let active = 0;
  let timer = 0;
  let inView = false;

  gsap.set(quotes, { opacity: 0, y: 18 });
  gsap.set(quotes[0], { opacity: 1, y: 0 });

  const goTo = (nextIdx) => {
    const target = ((nextIdx % quotes.length) + quotes.length) % quotes.length;
    if (target === active) return;
    const prev = quotes[active];
    const next = quotes[target];

    prev.setAttribute('aria-hidden', 'true');
    next.removeAttribute('aria-hidden');

    const durOut = prefersReducedMotion() ? 0 : 0.8;
    const durIn = prefersReducedMotion() ? 0 : 1.1;
    const delayIn = prefersReducedMotion() ? 0 : 0.25;

    gsap.to(prev, {
      opacity: 0,
      y: -14,
      duration: durOut,
      ease: 'power2.inOut',
      overwrite: 'auto',
    });
    gsap.fromTo(
      next,
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: durIn, delay: delayIn, ease: 'power3.out', overwrite: 'auto' }
    );

    dots.forEach((d, idx) => {
      if (idx === target) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
    });
    active = target;
  };

  const restartAuto = () => {
    clearInterval(timer);
    if (!prefersReducedMotion() && inView) {
      timer = window.setInterval(() => goTo(active + 1), 7000);
    }
  };

  new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? false;
    if (inView) restartAuto();
    else clearInterval(timer);
  }).observe(section);

  dots.forEach((dot, idx) => {
    dot.addEventListener('click', () => {
      goTo(idx);
      restartAuto();
    });
  });

  $$('.qarrow', section).forEach((btn) => {
    btn.addEventListener('click', () => {
      goTo(active + parseInt(btn.dataset.dir || '1', 10));
      restartAuto();
    });
  });

  const canvas = $('canvas.qbg', section);
  if (canvas) {
    await createStage(canvas, {
      ...LOOKS.warmFilm,
      src: MEDIA.wheatVideo,
      poster: MEDIA.wheatStill,
      playbackRate: 0.7,
      zoom: 1.12,
      focus: [0.5, 0.52],
      contrast: 1.05,
      saturation: 0.9,
      gain: [1, 0.96, 0.88],
      lift: [0.015, 0.01, 0.006],
      halation: 0.28,
      halationColor: '#ffd9a0',
      grain: 0.085,
      vignette: 0.5,
      depth: 0.02,
      map: { shadow: '#2A1E17', mid: '#A8895A', high: '#E9D5A5', amount: 0.32 },
      pointerTarget: section,
    });
  }
}

const formatTime = (sec) =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** Interactive podcast waveform player with keyboard & pointer scrub + speed control. */
function initPlayer(section) {
  if (!section) return;
  const player = $('[data-player]', section);
  if (!player) return;

  const length = parseFloat(player.dataset.length || String(HOME_CONFIG.podcast.lengthSeconds));
  const playBtn = $('.play', player);
  const wave = $('.wave', player);
  const curLabel = $('.t-cur', player);
  const speedBtn = $('.speed', player);
  if (!playBtn || !wave || !curLabel || !speedBtn) return;

  wave.innerHTML = Array.from({ length: 56 }, (_, idx) => {
    const pct =
      18 +
      70 * Math.abs(Math.sin(idx * 0.61) * Math.cos(idx * 0.17 + 1.3)) +
      12 * Math.abs(Math.sin(idx * 2.3));
    return `<i style="height:${Math.min(100, pct).toFixed(0)}%"></i>`;
  }).join('');

  const bars = $$('i', wave);
  let pos = length * HOME_CONFIG.podcast.initialProgress;
  let playing = false;
  let speed = 1;
  let inView = true;
  const speeds = [1, 1.25, 1.5, 2];

  const renderProgress = () => {
    const ratio = pos / length;
    const activeCount = Math.floor(ratio * bars.length);
    bars.forEach((bar, i) => bar.classList.toggle('on', i < activeCount));
    curLabel.textContent = formatTime(pos);
    wave.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  };
  renderProgress();

  const setPlaying = (next) => {
    playing = next;
    playBtn.setAttribute('aria-pressed', String(next));
    playBtn.setAttribute('aria-label', next ? 'Pause episode' : 'Play episode');
    player.classList.toggle('playing', next);
    if (!next) {
      bars.forEach((b) => {
        b.style.opacity = '';
      });
    }
  };

  playBtn.addEventListener('click', () => setPlaying(!playing));

  speedBtn.addEventListener('click', () => {
    speed = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    speedBtn.textContent = `${speed}×`;
  });

  const seekClientX = (clientX) => {
    const rect = wave.getBoundingClientRect();
    pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * length;
    renderProgress();
  };

  let scrubbing = false;
  wave.addEventListener('pointerdown', (e) => {
    scrubbing = true;
    wave.setPointerCapture?.(e.pointerId);
    seekClientX(e.clientX);
  });
  wave.addEventListener('pointermove', (e) => {
    if (scrubbing) seekClientX(e.clientX);
  });
  wave.addEventListener('pointerup', () => {
    scrubbing = false;
  });
  wave.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      pos = Math.min(length, pos + 15);
      renderProgress();
      e.preventDefault();
    } else if (e.key === 'ArrowLeft') {
      pos = Math.max(0, pos - 15);
      renderProgress();
      e.preventDefault();
    }
  });

  new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? true;
  }).observe(player);

  let lastQuarter = -1;
  gsap.ticker.add((timeSec, dtMs) => {
    if (!inView || !playing) return;
    pos += (dtMs / 1000) * speed;
    if (pos >= length) {
      pos = 0;
      setPlaying(false);
      renderProgress();
      return;
    }
    if (Math.floor(pos * 4) !== lastQuarter) {
      lastQuarter = Math.floor(pos * 4);
      renderProgress();
    }
    if (!prefersReducedMotion()) {
      const head = Math.floor((pos / length) * bars.length);
      for (let i = 0; i < 4; i++) {
        const bar = bars[head + i];
        if (bar) {
          bar.style.opacity = String(0.55 + 0.45 * Math.abs(Math.sin(timeSec * 6 + i)));
        }
      }
    }
  });
}

/** Interactive sticky project preview stage synchronized with project index rows. */
function initProjectIndex(section) {
  if (!section) return;
  const rows = $$('.proj-row', section);
  const preview = $('[data-proj-preview]', section);
  const img = $('[data-preview-img]', section);
  const cat = $('[data-preview-cat]', section);
  const title = $('[data-preview-title]', section);
  const desc = $('[data-preview-desc]', section);
  const stack = $('[data-preview-stack]', section);
  const link = $('[data-preview-link]', section);
  if (!rows.length || !preview) return;

  let activeIdx = 0;
  let swapTimer = 0;
  let autoTimer = 0;
  let inView = false;
  let paused = false;

  const activate = (row) => {
    const idx = rows.indexOf(row);
    if (idx === -1 || idx === activeIdx) return;
    activeIdx = idx;
    rows.forEach((r, i) => r.classList.toggle('is-active', i === activeIdx));

    const apply = () => {
      if (img && row.dataset.img) {
        img.src = row.dataset.img;
        img.alt = `${row.dataset.title || 'Project'} preview`;
        img.style.objectPosition = row.dataset.pos || '50% 50%';
      }
      if (cat) cat.textContent = row.dataset.cat || '';
      if (title) title.textContent = row.dataset.title || '';
      if (desc) desc.textContent = row.dataset.desc || '';
      if (stack) stack.textContent = row.dataset.stack || '';
      if (link) link.setAttribute('href', row.getAttribute('href') || '#projects');
      preview.classList.remove('is-swapping');
    };

    if (prefersReducedMotion()) {
      apply();
      return;
    }

    clearTimeout(swapTimer);
    preview.classList.add('is-swapping');
    swapTimer = window.setTimeout(apply, 140);
  };

  const stopAuto = () => {
    clearInterval(autoTimer);
    autoTimer = 0;
  };

  const startAuto = () => {
    stopAuto();
    if (prefersReducedMotion() || !inView || paused || document.hidden) return;
    autoTimer = window.setInterval(() => {
      activate(rows[(activeIdx + 1) % rows.length]);
    }, 1000);
  };

  new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? false;
    if (inView) startAuto();
    else stopAuto();
  }).observe(section);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAuto();
    else startAuto();
  });

  rows.forEach((row) => {
    row.addEventListener('pointerenter', () => {
      paused = true;
      stopAuto();
      activate(row);
    });
    row.addEventListener('pointerleave', () => {
      paused = false;
      startAuto();
    });
    row.addEventListener('focus', () => {
      paused = true;
      stopAuto();
      activate(row);
    });
    row.addEventListener('blur', () => {
      paused = false;
      startAuto();
    });
  });

  preview.addEventListener('pointerenter', () => {
    paused = true;
    stopAuto();
  });
  preview.addEventListener('pointerleave', () => {
    paused = false;
    startAuto();
  });
}

/** Auto-advancing project screenshot slideshow with crossfade & dot controls. */
function initProjectSlideshows() {
  $$('[data-slideshow]').forEach((box) => {
    const slides = $$('.proj-slide', box);
    const dots = $$('.proj-slide-dot', box);
    if (slides.length < 2) return;

    let current = 0;
    let timer = 0;
    let leaveTimer = 0;
    let inView = true;
    let paused = false;

    const goTo = (next) => {
      const target = ((next % slides.length) + slides.length) % slides.length;
      if (target === current) return;
      const prevEl = slides[current];
      const nextEl = slides[target];

      slides.forEach((s) => s.classList.remove('is-leaving'));
      prevEl.classList.remove('is-active');
      prevEl.classList.add('is-leaving');

      nextEl.classList.remove('is-leaving');
      void nextEl.offsetWidth; // ensure fresh slide enters from the right
      requestAnimationFrame(() => {
        nextEl.classList.add('is-active');
      });

      clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(() => {
        prevEl.classList.remove('is-leaving');
      }, 680);

      dots.forEach((d, idx) => {
        if (idx === target) d.setAttribute('aria-current', 'true');
        else d.removeAttribute('aria-current');
      });
      current = target;
    };

    const stop = () => {
      clearInterval(timer);
      timer = 0;
    };

    const start = () => {
      stop();
      if (prefersReducedMotion() || !inView || paused || document.hidden) return;
      timer = window.setInterval(() => goTo(current + 1), 1000);
    };

    start();

    new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      if (inView) start();
      else stop();
    }).observe(box);

    box.addEventListener('pointerenter', () => {
      paused = true;
      stop();
    });
    box.addEventListener('pointerleave', () => {
      paused = false;
      start();
    });

    dots.forEach((dot, idx) => {
      dot.addEventListener('click', () => {
        goTo(idx);
        start();
      });
    });
  });
}

/** Duplicate marquee items once for a seamless infinite loop. */
function initSkills(section) {
  const track = $('[data-marquee-track]', section);
  if (!track || prefersReducedMotion()) return;
  Array.from(track.children).forEach((item) => {
    const clone = item.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    track.appendChild(clone);
  });
}

async function boot() {
  const { wipe } = initChrome();
  initSmoothScroll();
  handleInitialHash();
  initDialogs();

  const heroEl = $('.hero');
  const heroCtrl = initHero(heroEl);

  splitLines();
  initParallax();
  initReveals();
  initSkills($('#skills'));
  initProjectIndex($('#projects'));
  initProjectSlideshows();
  initStrip($('[data-strip]'));
  initTrail($('#speaking'), HOME_CONFIG.speakingTrail);
  initBook3D($('#book'));
  initPlayer($('#podcast'));
  initQuotes($('.quotes'));

  bindForm($('#chapter-form'), [{ name: 'email', type: 'email', msg: HOME_CONFIG.forms.chapterErrors.email }]);
  bindForm(
    $('#contact-form'),
    [
      { name: 'name', msg: HOME_CONFIG.forms.contactErrors.name },
      { name: 'email', type: 'email', msg: HOME_CONFIG.forms.contactErrors.email },
      { name: 'message', msg: HOME_CONFIG.forms.contactErrors.message },
    ],
    HOME_CONFIG.forms.contactSending
  );

  await Promise.all([
    Promise.race([heroCtrl.ready, new Promise((res) => setTimeout(res, 1200))]),
    new Promise((res) => setTimeout(res, 1150)),
  ]);
  await revealWipe(wipe, 0.08);
  playHeroIntro(heroEl);
}

boot();
