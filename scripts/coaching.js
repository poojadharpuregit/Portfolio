/**
 * Coaching Programs Page Entry - Variable Title, Program Pre-Select,
 * Weekday Slot Picker, FAQ Accordion & Application Form
 */

import {
  $,
  $$,
  gsap,
  prefersReducedMotion,
  initChrome,
  initSmoothScroll,
  handleInitialHash,
  scrollToTarget,
  revealWipe,
  splitLines,
  initParallax,
  initReveals,
  initAccordion,
  bindForm,
} from './shared.js?v=2';
import { initVariableWeight } from './weight.js';
import { COACHING_CONFIG } from './copy.js?v=2';

/** Generate the next N weekdays for discovery call time slots. */
function getNextWeekdays(count) {
  const days = [];
  const cursor = new Date();
  while (days.length < count) {
    cursor.setDate(cursor.getDate() + 1);
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) {
      days.push({
        iso: cursor.toISOString().slice(0, 10),
        label: cursor.toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }),
      });
    }
  }
  return days;
}

function renderSlots() {
  const container = $('[data-slots]');
  if (!container) return;

  const { slotDays, slotTimes } = COACHING_CONFIG.form;
  container.innerHTML = getNextWeekdays(slotDays)
    .map(
      (day) =>
        `<div class="slotday">${day.label}<span>UK time</span></div>` +
        slotTimes
          .map(
            (time) =>
              `<label class="slot"><input type="radio" name="slot" value="${day.iso} ${time}" data-label="${day.label}, ${time}"><span>${time}</span></label>`
          )
          .join('')
    )
    .join('');
}

async function boot() {
  const { wipe } = initChrome();
  initSmoothScroll();
  handleInitialHash();
  renderSlots();

  const titleEl = $('[data-ptitle]');
  const titleCtrl = titleEl
    ? initVariableWeight(titleEl, ['Programs'], { min: 300, max: 780, radius: 1.1 })
    : { chars: [] };

  splitLines();
  initParallax();
  initReveals();
  initAccordion();

  $$('[data-choose]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const radio = $(`input[name="program"][value="${btn.dataset.choose}"]`);
      if (radio) radio.checked = true;
      scrollToTarget($('#apply'));
    });
  });

  const form = $('#apply-form');
  const okEl = $('.form-ok', form?.parentElement || document);
  const err = COACHING_CONFIG.form.errors;

  bindForm(
    form,
    [
      { name: 'slot', msg: err.slot },
      { name: 'name', msg: err.name },
      { name: 'email', type: 'email', msg: err.email },
      { name: 'message', msg: err.message },
    ],
    COACHING_CONFIG.form.sending,
    (data) => {
      const chosenSlot = form?.querySelector('input[name="slot"]:checked')?.dataset.label || '';
      const chosenProg =
        COACHING_CONFIG.programs.find((p) => p.id === data.program)?.title || '';
      if (okEl) {
        okEl.textContent = `${COACHING_CONFIG.form.successPrefix} ${
          chosenProg ? `${chosenProg}, ` : ''
        }${chosenSlot}.`;
      }
    }
  );

  await revealWipe(wipe, 0.05);

  const intros = $$('[data-intro]');
  if (prefersReducedMotion()) {
    gsap.set([...titleCtrl.chars, ...intros], { clearProps: 'all' });
    return;
  }

  gsap.set(titleCtrl.chars, { yPercent: 115 });
  gsap.set(intros, { opacity: 0, y: 16 });
  gsap.to(titleCtrl.chars, { yPercent: 0, duration: 1.2, stagger: 0.06, ease: 'expo.out' });
  gsap.to(intros, { opacity: 1, y: 0, duration: 0.9, stagger: 0.12, delay: 0.3, ease: 'power3.out' });
}

boot();
