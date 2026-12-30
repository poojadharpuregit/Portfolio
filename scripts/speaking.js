/**
 * Speaking Page Entry - WebGL Stage Hero, Pointer Trail, FAQ Accordion & Enquiry Form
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
  initAccordion,
  bindForm,
} from './shared.js?v=2';
import { createStage, LOOKS, initTrail } from './webgl.js';
import { MEDIA, SPEAKING_CONFIG } from './copy.js?v=2';

async function initSpeakingHero() {
  const canvas = $('.phero canvas.stage');
  if (!canvas) return;
  const isPortrait = window.innerWidth / Math.max(1, window.innerHeight) < 0.95;

  await createStage(canvas, {
    ...LOOKS.warmFilm,
    src: MEDIA.speaking,
    zoom: isPortrait ? 1.28 : 1,
    focus: isPortrait ? [0.74, 0.5] : [0.5, 0.5],
    contrast: 1.08,
    saturation: 0.92,
    gain: [1.04, 1, 0.92],
    lift: [0.012, 0.008, 0.004],
    halation: 0.34,
    halationColor: '#ffc98a',
    grain: 0.085,
    vignette: 0.45,
    depth: 0.014,
    map: { shadow: '#150f0b', mid: '#7a5b3a', high: '#F4EEE3', amount: 0.14 },
    pointerTarget: $('.phero'),
  });
}

async function boot() {
  const { wipe } = initChrome();
  initSmoothScroll();
  handleInitialHash();

  const heroEl = $('.phero');
  const stageReady = initSpeakingHero();

  splitLines();
  initParallax();
  initReveals();
  initAccordion();
  initTrail($('#talks'), SPEAKING_CONFIG.trail);

  const err = SPEAKING_CONFIG.form.errors;
  bindForm(
    $('#enquiry'),
    [
      { name: 'name', msg: err.name },
      { name: 'email', type: 'email', msg: err.email },
      { name: 'org', msg: err.org },
      { name: 'date', msg: err.date },
    ],
    SPEAKING_CONFIG.form.sending
  );

  await Promise.race([stageReady, new Promise((res) => setTimeout(res, 1100))]);
  await revealWipe(wipe, 0.05);

  const intros = $$('[data-intro]', heroEl);
  if (!prefersReducedMotion()) {
    gsap.fromTo(
      intros,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out' }
    );
  }
}

boot();
