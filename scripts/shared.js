/**
 * Shared Navigation, Smooth Scroll, Reveals, Accordions, Dialogs & Form Validation
 */

import gsap from 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js';
import { ScrollTrigger } from 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/ScrollTrigger.js';
import Lenis from 'https://cdn.jsdelivr.net/npm/lenis@1.1.18/+esm';
import { BRAND } from './copy.js?v=2';

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

export const $ = (sel, root = document) => (root ? root.querySelector(sel) : null);
export const $$ = (sel, root = document) => (root ? Array.from(root.querySelectorAll(sel)) : []);
export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeLenis = null;

/** Initialize Lenis smooth scroll synced to GSAP ticker (disabled under reduced motion). */
export function initSmoothScroll() {
  if (prefersReducedMotion()) return null;

  const lenis = new Lenis({
    lerp: 0.1,
    wheelMultiplier: 1,
  });

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  activeLenis = lenis;
  return lenis;
}

/** Smoothly scroll to a target element with sticky header offset. */
export function scrollToTarget(target) {
  if (!target) return;
  if (activeLenis) {
    activeLenis.scrollTo(target, { offset: -70, duration: 1.2 });
  } else {
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }
}

/** Scroll to URL hash on load, or reset to top on page refresh. */
export function handleInitialHash() {
  const navEntry = performance.getEntriesByType?.('navigation')?.[0];
  const isReload = navEntry?.type === 'reload';

  if (isReload) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    if (location.hash) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    window.scrollTo(0, 0);
    return;
  }

  if (location.hash.length > 1) {
    const target = document.querySelector(location.hash);
    if (target) {
      setTimeout(() => scrollToTarget(target), 350);
    }
  }
}

/** Center-line loading reveal: grows vertical slit from center, then parts curtains left/right. */
export function revealWipe(wipe, delay = 0.05) {
  if (!wipe) return Promise.resolve();
  return new Promise((resolve) => {
    if (prefersReducedMotion()) {
      gsap.set(wipe, { display: 'none' });
      resolve();
      return;
    }

    const line = wipe.querySelector('.wipe-line');
    if (!line) {
      gsap.to(wipe, {
        yPercent: -100,
        duration: 0.8,
        delay,
        ease: 'power3.inOut',
        onComplete: resolve,
      });
      setTimeout(resolve, (delay + 0.45) * 1000);
      return;
    }

    const state = { top: 50, bottom: 50, left: 49.9, right: 50.1 };
    const applyClip = () => {
      wipe.style.clipPath = `polygon(0% 0%, ${state.left}% 0%, ${state.left}% ${state.top}%, ${state.left}% ${state.bottom}%, ${state.right}% ${state.bottom}%, ${state.right}% ${state.top}%, ${state.left}% ${state.top}%, ${state.left}% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%)`;
    };

    const tl = gsap.timeline({
      delay,
      onComplete: () => {
        wipe.style.display = 'none';
        resolve();
      },
    });

    tl.to(state, {
      top: 0,
      bottom: 100,
      duration: 0.36,
      ease: 'power3.out',
      onUpdate: applyClip,
    })
      .to(line, { opacity: 0, duration: 0.16, ease: 'power2.out' }, 0.32)
      .to(
        state,
        {
          left: 0,
          right: 100,
          duration: 0.56,
          ease: 'expo.inOut',
          onUpdate: applyClip,
        },
        0.34
      );

    setTimeout(resolve, (delay + 0.72) * 1000);
  });
}

/** Focus trap utility for modal drawers and dialogs. */
function trapFocus(container, event) {
  if (event.key !== 'Tab') return;
  const focusables = $$(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    container
  ).filter((el) => !el.hasAttribute('hidden') && el.offsetParent !== null);

  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Initialize sticky header, mobile drawer focus trap, and page-wipe links. */
export function initChrome() {
  const nav = $('.nav');
  const wipe = $('.wipe');
  const burger = $('.burger');
  const menu = $('#menu');

  const syncHeader = () => nav?.classList.toggle('solid', window.scrollY > 40);
  syncHeader();
  window.addEventListener('scroll', syncHeader, { passive: true });
  if (menu) menu.inert = true;

  let lastTrigger = null;

  const setMenuOpen = (open) => {
    if (!burger || !menu) return;
    const isCurrentlyOpen = document.documentElement.classList.contains('menu-open');
    if (open === isCurrentlyOpen) return;

    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', String(!open));
    menu.inert = !open;
    document.documentElement.classList.toggle('menu-open', open);

    if (open) {
      lastTrigger = document.activeElement;
      const firstLink = $('a', menu);
      setTimeout(() => firstLink?.focus(), 60);
    } else if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus();
      lastTrigger = null;
    }
  };

  burger?.addEventListener('click', () => {
    const next = burger.getAttribute('aria-expanded') !== 'true';
    setMenuOpen(next);
  });

  menu?.addEventListener('click', (e) => {
    // Close when clicking a link or clicking the backdrop outside links
    if (e.target.closest('a') || e.target === menu) {
      setMenuOpen(false);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (!document.documentElement.classList.contains('menu-open')) return;
    if (e.key === 'Escape') {
      setMenuOpen(false);
    } else {
      trapFocus(menu, e);
    }
  });

  // Smooth in-page hash scrolling & cross-page wipe transitions
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a');
    if (
      !link ||
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      link.target === '_blank'
    ) {
      return;
    }

    const href = link.getAttribute('href') || '';
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || href === '#' || /^https?:/.test(href)) {
      return;
    }

    const url = new URL(href, document.baseURI);
    if (url.origin !== location.origin) return;

    if (url.pathname === location.pathname) {
      if (url.hash) {
        const target = document.querySelector(url.hash);
        if (target) {
          e.preventDefault();
          scrollToTarget(target);
          history.replaceState(null, '', url.hash);
        }
      }
      return;
    }

    e.preventDefault();
    if (prefersReducedMotion() || !wipe) {
      location.href = url.href;
      return;
    }
    gsap.set(wipe, { display: 'block', clipPath: 'none', yPercent: 100 });
    gsap.to(wipe, {
      yPercent: 0,
      duration: 0.6,
      ease: 'power3.inOut',
      onComplete: () => {
        location.href = url.href;
      },
    });
  });

  window.addEventListener('pageshow', (e) => {
    if (e.persisted && wipe) {
      gsap.set(wipe, { yPercent: -100 });
    }
  });

  initCustomSelects();

  return { nav, wipe };
}

/** Progressively enhance native <select> elements into themed accessible listboxes. */
function initCustomSelects() {
  const selects = $$('.field select');
  if (!selects.length) return;

  const instances = [];

  const closeAll = (except = null) => {
    instances.forEach((inst) => {
      if (inst !== except) inst.close(false);
    });
  };

  selects.forEach((select) => {
    if (select.dataset.enhanced) return;
    select.dataset.enhanced = '1';

    const field = select.closest('.field');
    const label = select.id ? document.querySelector(`label[for="${select.id}"]`) : null;
    const options = Array.from(select.options);
    if (!options.length) return;

    select.classList.add('sr-only-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const wrap = document.createElement('div');
    wrap.className = 'cselect';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cselect-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (label) {
      if (!label.id) label.id = `${select.id || 'sel'}-lbl`;
      trigger.setAttribute('aria-labelledby', label.id);
    }

    const valueSpan = document.createElement('span');
    valueSpan.className = 'cselect-value';

    const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chevron.setAttribute('class', 'cselect-chevron');
    chevron.setAttribute('viewBox', '0 0 12 8');
    chevron.setAttribute('aria-hidden', 'true');
    const chevPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    chevPath.setAttribute('d', 'M1 1.5 6 6.5 11 1.5');
    chevPath.setAttribute('fill', 'none');
    chevPath.setAttribute('stroke', 'currentColor');
    chevPath.setAttribute('stroke-width', '1.4');
    chevPath.setAttribute('stroke-linecap', 'round');
    chevPath.setAttribute('stroke-linejoin', 'round');
    chevron.appendChild(chevPath);

    trigger.append(valueSpan, chevron);

    const menu = document.createElement('ul');
    menu.className = 'cselect-menu';
    menu.setAttribute('role', 'listbox');
    menu.tabIndex = -1;
    menu.hidden = true;
    if (label?.id) menu.setAttribute('aria-labelledby', label.id);

    let focusedIdx = Math.max(0, select.selectedIndex);
    const items = options.map((opt, idx) => {
      const li = document.createElement('li');
      li.className = 'cselect-opt';
      li.setAttribute('role', 'option');
      li.dataset.value = opt.value;
      li.id = `${select.id || 'cselect'}-opt-${idx}`;

      const text = document.createElement('span');
      text.className = 'cselect-opt-label';
      text.textContent = opt.textContent;

      const check = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      check.setAttribute('class', 'cselect-opt-check');
      check.setAttribute('viewBox', '0 0 12 12');
      check.setAttribute('aria-hidden', 'true');
      const chkPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      chkPath.setAttribute('d', 'M2.2 6.4 4.8 9l5-5.6');
      chkPath.setAttribute('fill', 'none');
      chkPath.setAttribute('stroke', 'currentColor');
      chkPath.setAttribute('stroke-width', '1.6');
      chkPath.setAttribute('stroke-linecap', 'round');
      chkPath.setAttribute('stroke-linejoin', 'round');
      check.appendChild(chkPath);

      li.append(text, check);
      menu.appendChild(li);
      return li;
    });

    const syncUI = () => {
      const selIdx = Math.max(0, select.selectedIndex);
      const current = options[selIdx];
      valueSpan.textContent = current ? current.textContent : '';
      items.forEach((li, i) => {
        const selected = i === selIdx;
        li.setAttribute('aria-selected', selected ? 'true' : 'false');
      });
    };

    const highlight = (idx) => {
      focusedIdx = (idx + items.length) % items.length;
      items.forEach((li, i) => li.classList.toggle('is-focused', i === focusedIdx));
      menu.setAttribute('aria-activedescendant', items[focusedIdx].id);
    };

    const open = () => {
      closeAll(inst);
      menu.hidden = false;
      requestAnimationFrame(() => wrap.classList.add('is-open'));
      trigger.setAttribute('aria-expanded', 'true');
      highlight(Math.max(0, select.selectedIndex));
    };

    const close = (returnFocus = true) => {
      if (menu.hidden) return;
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      menu.hidden = true;
      if (returnFocus) trigger.focus();
    };

    const choose = (idx) => {
      if (idx < 0 || idx >= options.length) return;
      select.selectedIndex = idx;
      syncUI();
      select.dispatchEvent(new Event('change', { bubbles: true }));
      close(true);
    };

    const inst = { wrap, close };
    instances.push(inst);

    syncUI();
    select.after(wrap);
    wrap.append(trigger, menu);

    if (label) {
      label.addEventListener('click', (e) => {
        e.preventDefault();
        trigger.focus();
      });
    }

    trigger.addEventListener('click', () => {
      if (menu.hidden) open();
      else close(false);
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (menu.hidden) {
          open();
        } else if (e.key === 'ArrowDown') {
          highlight(focusedIdx + 1);
        } else if (e.key === 'ArrowUp') {
          highlight(focusedIdx - 1);
        } else {
          choose(focusedIdx);
        }
      } else if (e.key === 'Escape' && !menu.hidden) {
        e.preventDefault();
        close(true);
      } else if (e.key === 'Home' && !menu.hidden) {
        e.preventDefault();
        highlight(0);
      } else if (e.key === 'End' && !menu.hidden) {
        e.preventDefault();
        highlight(items.length - 1);
      } else if (e.key === 'Tab' && !menu.hidden) {
        close(false);
      }
    });

    items.forEach((li, idx) => {
      li.addEventListener('pointerenter', () => highlight(idx));
      li.addEventListener('click', () => choose(idx));
    });

    select.addEventListener('change', syncUI);
    field?.closest('form')?.addEventListener('reset', () => {
      requestAnimationFrame(syncUI);
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.cselect')) closeAll();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });
}

/** Accessible modal dialog controller (Escape, outside click, focus trap, focus return). */
export function initDialogs() {
  let activeDialog = null;
  let opener = null;

  const closeDialog = (focusTargetSelector = null) => {
    if (!activeDialog) return;
    const dlg = activeDialog;
    dlg.classList.remove('open');
    setTimeout(() => {
      if (!dlg.classList.contains('open')) dlg.hidden = true;
    }, prefersReducedMotion() ? 0 : 250);
    activeDialog = null;

    if (focusTargetSelector) {
      const targetEl = $(focusTargetSelector);
      if (targetEl) {
        scrollToTarget(targetEl);
        setTimeout(() => targetEl.focus(), 350);
        opener = null;
        return;
      }
    }

    if (opener && typeof opener.focus === 'function') {
      opener.focus();
    }
    opener = null;
  };

  $$('[data-dialog-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.dialogOpen;
      const dlg = id ? document.getElementById(id) : null;
      if (!dlg) return;

      opener = btn;
      activeDialog = dlg;

      const platform = btn.dataset.platform;
      const note = $('[data-pod-dialog-note]', dlg);
      if (platform && note) {
        note.textContent = `Selected: ${platform}. Forty minutes, once a fortnight - subscribe via your podcast app or copy the RSS feed below.`;
      }

      dlg.hidden = false;
      requestAnimationFrame(() => dlg.classList.add('open'));
      const closeBtn = $('[data-dialog-close]', dlg);
      setTimeout(() => closeBtn?.focus(), 40);
    });
  });

  $$('.dialog-backdrop').forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) closeDialog();
    });
  });

  $$('[data-dialog-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeDialog(btn.dataset.focusTarget || null);
    });
  });

  window.addEventListener('keydown', (e) => {
    if (!activeDialog) return;
    if (e.key === 'Escape') {
      closeDialog();
    } else {
      trapFocus(activeDialog, e);
    }
  });

  $$('[data-copy-rss]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const url = btn.dataset.copyRss || '';
      const original = btn.textContent;
      try {
        await navigator.clipboard?.writeText(url);
        btn.textContent = 'RSS URL copied';
      } catch {
        btn.textContent = url;
      }
      setTimeout(() => {
        btn.textContent = original;
      }, 2200);
    });
  });
}

/** Split [data-lines] headings into word masks for crisp line-rise reveals. */
export function splitLines(root = document) {
  $$('[data-lines]', root).forEach((el) => {
    const wrapText = (node, out) => {
      node.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          (child.textContent || '').split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              out.appendChild(document.createTextNode(' '));
              return;
            }
            const mask = document.createElement('span');
            mask.className = 'w-mask';
            mask.style.cssText =
              'display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em';
            const word = document.createElement('span');
            word.className = 'w';
            word.style.display = 'inline-block';
            word.textContent = part;
            mask.appendChild(word);
            out.appendChild(mask);
          });
        } else if (child.nodeName === 'BR') {
          out.appendChild(child.cloneNode());
        } else if (child instanceof HTMLElement) {
          const clone = child.cloneNode(false);
          out.appendChild(clone);
          wrapText(child, clone);
        }
      });
    };

    const temp = document.createElement('div');
    wrapText(el, temp);
    el.setAttribute('aria-label', el.textContent || '');
    el.innerHTML = temp.innerHTML;

    const words = $$('.w', el);
    if (prefersReducedMotion()) {
      gsap.set(words, { clearProps: 'all' });
      return;
    }

    gsap.set(words, { yPercent: 112, opacity: 0 });
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(el);
          gsap.to(words, {
            yPercent: 0,
            opacity: 1,
            duration: 0.78,
            stagger: 0.04,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -4% 0px' }
    );
    io.observe(el);
  });
}

/** Scrubbed vertical image parallax inside .photo[data-par]. */
export function initParallax(root = document) {
  if (prefersReducedMotion()) return;
  $$('.photo[data-par]', root).forEach((fig) => {
    const inner = $('.ph-in', fig);
    if (!inner) return;
    gsap.fromTo(
      inner,
      { yPercent: -7 },
      {
        yPercent: 7,
        ease: 'none',
        scrollTrigger: {
          trigger: fig,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      }
    );
  });
}

/** Scroll reveals, staggered section micro-entrances, signature draw-in, and active nav tracking. */
export function initReveals(root = document) {
  const reduced = prefersReducedMotion();
  const reveals = $$('[data-reveal]', root);
  if (!reduced && reveals.length) {
    reveals.forEach((el) => {
      if (el.dataset.reveal === 'from-right') {
        gsap.set(el, { opacity: 0, x: 42 });
      } else {
        gsap.set(el, { opacity: 0, y: 22 });
      }
    });
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          revealObs.unobserve(el);
          const delay = parseFloat(el.dataset.revealDelay || '0');
          gsap.to(el, {
            opacity: 1,
            x: 0,
            y: 0,
            duration: 0.72,
            delay,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -5% 0px' }
    );
    reveals.forEach((el) => revealObs.observe(el));
  }

  // Optimized staggered group entrances across About, Experience, Skills, Projects & Footer
  if (!reduced) {
    const groups = [
      { sel: '.bento-chips', child: '.bento-chip', stagger: 0.045, y: 14 },
      { sel: '.bento-stack', child: '.stack-item', stagger: 0.06, y: 16 },
      { sel: '.proj-stack-icons', child: '.stack-chip', stagger: 0.035, y: 12 },
      { sel: '.checks', child: 'li', stagger: 0.065, y: 16 },
      { sel: '.fcols', child: '.fcol', stagger: 0.075, y: 18 },
    ];
    groups.forEach(({ sel, child, stagger, y }) => {
      $$(sel, root).forEach((container) => {
        const items = $$(child, container);
        if (!items.length) return;
        gsap.set(items, { opacity: 0, y });
        const obs = new IntersectionObserver(
          (entries) => {
            if (!entries[0]?.isIntersecting) return;
            obs.disconnect();
            gsap.to(items, {
              opacity: 1,
              y: 0,
              duration: 0.56,
              stagger,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            });
          },
          { threshold: 0.15, rootMargin: '0px 0px -4% 0px' }
        );
        obs.observe(container);
      });
    });
  }

  // Pause CSS skills marquee & about orbit off-screen so zero GPU work runs out of view
  $$('.bento-strip, .about', root).forEach((el) => {
    if (reduced) return;
    const obs = new IntersectionObserver(
      (entries) => {
        el.classList.toggle('in-view', entries[0]?.isIntersecting ?? false);
      },
      { threshold: 0.02 }
    );
    obs.observe(el);
  });

  // Track active navigation section underline smoothly on scroll
  const navLinks = $$('.nav ul a');
  if (navLinks.length) {
    const sections = navLinks
      .map((a) => {
        const hash = a.getAttribute('href')?.split('#')[1];
        return hash ? { a, el: document.getElementById(hash) } : null;
      })
      .filter((item) => item && item.el);

    if (sections.length) {
      const secObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            sections.forEach(({ a, el }) => {
              if (el === entry.target) a.setAttribute('aria-current', 'location');
              else a.removeAttribute('aria-current');
            });
          });
        },
        { rootMargin: '-40% 0px -48% 0px', threshold: 0 }
      );
      sections.forEach(({ el }) => secObs.observe(el));
    }
  }

  $$('.signature, .exp-art, .exp-timeline, .skills-underline, .principle, .thankyou, .about', root).forEach((el) => {
    if (reduced) {
      el.classList.add('in');
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            el.classList.add('in');
            obs.disconnect();
          }
        });
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
  });

  const formatNum = (val) => Math.round(val).toLocaleString('en-GB');
  const countEls = $$('[data-count]', root);
  const countObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        countObs.unobserve(el);
        const targetVal = parseFloat(el.dataset.count || '0');
        const suffix = el.dataset.suffix || '';
        if (prefersReducedMotion()) {
          el.textContent = formatNum(targetVal) + suffix;
          return;
        }
        const state = { v: 0 };
        gsap.to(state, {
          v: targetVal,
          duration: 1.8,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = formatNum(state.v) + suffix;
          },
        });
      });
    },
    { threshold: 0.5 }
  );

  countEls.forEach((el) => {
    const targetVal = parseFloat(el.dataset.count || '0');
    const suffix = el.dataset.suffix || '';
    if (prefersReducedMotion()) {
      el.textContent = formatNum(targetVal) + suffix;
    } else {
      el.textContent = '0' + suffix;
      countObs.observe(el);
    }
  });
}

/** Smooth single-open FAQ accordion with ARIA state management. */
export function initAccordion(root = document) {
  $$('.acc', root).forEach((acc) => {
    const rows = $$('.acc-row', acc);
    rows.forEach((row) => {
      const btn = $('.acc-btn', row);
      const panel = $('.acc-panel', row);
      if (!btn || !panel) return;
      panel.hidden = false;
      gsap.set(panel, { height: 0 });

      btn.addEventListener('click', () => {
        const opening = btn.getAttribute('aria-expanded') !== 'true';
        rows.forEach((other) => {
          const otherBtn = $('.acc-btn', other);
          const otherPanel = $('.acc-panel', other);
          const active = other === row && opening;
          otherBtn?.setAttribute('aria-expanded', String(active));
          if (otherPanel) {
            gsap.to(otherPanel, {
              height: active ? 'auto' : 0,
              duration: prefersReducedMotion() ? 0 : 0.5,
              ease: 'power3.out',
            });
          }
        });
      });
    });
  });
}

/** Inline blur + submit form validation with accessible error focus and success state. */
export function bindForm(form, rules, sendingLabel = 'Sending', onSubmitData) {
  if (!form) return null;
  const okEl = $('.form-ok', form.parentElement || document);
  const submitBtn = $('button[type="submit"]', form);
  const defaultBtnText = submitBtn ? submitBtn.innerHTML : '';

  const setFieldError = (name, msg) => {
    const control = form.elements.namedItem(name);
    const field =
      form.querySelector(`[data-field="${name}"]`) ||
      (control && 'closest' in control ? control.closest('.field') : null);
    const errEl = field ? $('.err', field) : null;
    if (errEl) errEl.textContent = msg;
    field?.classList.toggle('bad', Boolean(msg));
    if (control && 'setAttribute' in control) {
      control.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
  };

  const validateRule = (rule) => {
    const control = form.elements.namedItem(rule.name);
    const val = String(control?.value || '').trim();
    const invalid =
      !val || (rule.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val));
    setFieldError(rule.name, invalid ? rule.msg : '');
    return !invalid;
  };

  rules.forEach((rule) => {
    const control = form.elements.namedItem(rule.name);
    if (!control || !('addEventListener' in control)) {
      form.querySelectorAll(`[name="${rule.name}"]`).forEach((radio) => {
        radio.addEventListener('change', () => validateRule(rule));
      });
      return;
    }
    control.addEventListener('blur', () => validateRule(rule));
    control.addEventListener('input', () => {
      if (control.closest('.field')?.classList.contains('bad')) {
        validateRule(rule);
      }
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const allValid = rules.map(validateRule).every(Boolean);
    if (!allValid) {
      const firstBad = form.querySelector('.bad input, .bad select, .bad textarea');
      firstBad?.focus();
      form.querySelector('.bad')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = `${sendingLabel}…`;
    }

    const data = Object.fromEntries(new FormData(form).entries());
    onSubmitData?.(data);

    const subject = encodeURIComponent(`Portfolio Enquiry: ${data.topic || 'Contact'}`);
    const body = encodeURIComponent(
      `Name: ${data.name || ''}\nEmail: ${data.email || ''}\nTopic: ${data.topic || ''}\n\n${data.message || ''}`
    );
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(BRAND.email)}&su=${subject}&body=${body}`;

    let statusMessage = 'Thank you. Pooja reads every note herself and will reply soon.';

    try {
      if (BRAND.endpoint) {
        const res = await fetch(BRAND.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            name: data.name || '',
            email: data.email || '',
            topic: data.topic || '',
            message: data.message || '',
            _subject: `Portfolio Enquiry: ${data.topic || 'Contact'}`,
            _replyto: data.email || '',
            _template: 'table',
            _captcha: 'false',
          }),
        });
        const json = await res.json().catch(() => null);
        const msg = String(json?.message || '');
        if (/activat/i.test(msg)) {
          statusMessage = `One-time setup: FormSubmit sent an activation email to ${BRAND.email} (check Inbox or Spam). Click Activate Form once so all future messages deliver directly.`;
        } else if (!res.ok || (json?.success !== 'true' && json?.success !== true)) {
          throw new Error(msg || `HTTP ${res.status}`);
        }
      } else {
        await new Promise((resolve) => setTimeout(resolve, 650));
      }
    } catch {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = defaultBtnText;
      }
      let netErr = $('.form-net-err', form);
      if (!netErr) {
        netErr = document.createElement('p');
        netErr.className = 'err form-net-err';
        netErr.setAttribute('role', 'alert');
        netErr.style.marginTop = '10px';
        form.appendChild(netErr);
      }
      netErr.innerHTML = `Could not send automatically right now. <a href="${gmailUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">Send directly via Gmail</a>.`;
      return;
    }

    if (okEl) {
      okEl.textContent = statusMessage;
    }

    const finish = () => {
      form.hidden = true;
      if (okEl) {
        okEl.hidden = false;
        gsap.fromTo(
          okEl,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: prefersReducedMotion() ? 0 : 0.7, ease: 'power3.out' }
        );
        okEl.focus();
      }
    };

    if (prefersReducedMotion()) {
      finish();
    } else {
      gsap.to(form, { opacity: 0, y: -10, duration: 0.35, onComplete: finish });
    }
  });

  return {
    reset() {
      form.reset();
      form.hidden = false;
      if (okEl) okEl.hidden = true;
      gsap.set(form, { opacity: 1, y: 0 });
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = defaultBtnText;
      }
    },
  };
}
