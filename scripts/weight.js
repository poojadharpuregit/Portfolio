/**
 * Variable Font Proximity & Breathing Weight Effect (Fraunces SOFT/wght)
 */

import { gsap, prefersReducedMotion } from './shared.js?v=2';

export function initVariableWeight(el, words, opts = {}) {
  const minW = opts.min ?? 300;
  const maxW = opts.max ?? 760;
  const radiusScale = opts.radius ?? 1.45;
  const riseSpeed = opts.up ?? 14;
  const fallSpeed = opts.down ?? 1.5;

  el.setAttribute('aria-label', words.join(' '));
  el.innerHTML = '';

  const chars = [];
  words.forEach((word, wIdx) => {
    const wordSpan = document.createElement('span');
    wordSpan.className = 'nw';
    wordSpan.setAttribute('aria-hidden', 'true');

    for (const ch of word) {
      const mask = document.createElement('span');
      mask.className = 'nm';
      const charSpan = document.createElement('span');
      charSpan.className = 'ch';
      charSpan.textContent = ch;
      mask.appendChild(charSpan);
      wordSpan.appendChild(mask);
      chars.push(charSpan);
    }

    el.appendChild(wordSpan);
    if (wIdx < words.length - 1) {
      const sp = document.createElement('span');
      sp.className = 'sp';
      sp.setAttribute('aria-hidden', 'true');
      sp.textContent = ' ';
      el.appendChild(sp);
    }
  });

  const weights = chars.map(() => minW);
  const applyWeight = (index, weight) => {
    chars[index].style.fontVariationSettings = `"wght" ${Math.round(weight)}, "SOFT" 60`;
  };

  chars.forEach((_, idx) => applyWeight(idx, minW));

  if (prefersReducedMotion()) {
    chars.forEach((_, idx) => applyWeight(idx, (minW + maxW) / 2.4));
    return { chars, destroy() {} };
  }

  let ptrX = -9999;
  let ptrY = -9999;
  let lastMoveTime = -99;
  let elapsed = 0;
  let inView = true;

  const onMove = (e) => {
    ptrX = e.clientX;
    ptrY = e.clientY;
    lastMoveTime = elapsed;
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  const io = new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? true;
  });
  io.observe(el);

  const tick = (_, dtMs) => {
    const dt = Math.min(0.05, dtMs / 1000);
    elapsed += dt;
    if (!inView) return;

    const fontSize = parseFloat(getComputedStyle(el).fontSize) || 100;
    const radius = radiusScale * fontSize;
    const pointerActive = elapsed - lastMoveTime < 2.4;

    for (let i = 0; i < chars.length; i++) {
      let factor = 0;
      if (pointerActive) {
        const rect = chars[i].getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot((ptrX - cx) * 0.9, (ptrY - cy) * 1.15);
        const norm = Math.max(0, 1 - dist / radius);
        factor = norm * norm * (3 - 2 * norm);
      } else {
        const wave = Math.sin(elapsed * 0.85 - i * 0.62) * 0.5 + 0.5;
        factor = wave * wave * 0.62;
      }

      const targetW = minW + (maxW - minW) * factor;
      const speed = targetW > weights[i] ? riseSpeed : fallSpeed;
      const nextW = weights[i] + (targetW - weights[i]) * (1 - Math.exp(-speed * dt));

      if (Math.abs(nextW - weights[i]) > 0.25) {
        weights[i] = nextW;
        applyWeight(i, nextW);
      }
    }
  };

  gsap.ticker.add(tick);

  return {
    chars,
    destroy() {
      gsap.ticker.remove(tick);
      window.removeEventListener('pointermove', onMove);
      io.disconnect();
    },
  };
}
