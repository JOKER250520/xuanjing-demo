/**
 * 玄境 25 · 3D 交互镭射全息引擎
 * ------------------------------------------------------------
 * 借鉴开源项目 simeydotme/pokemon-cards-css 与 kongyo2/cards-css 的核心原理：
 * 通过实时追踪指针位置，更新 CSS 自定义属性 (--mx, --my, --rx, --ry, --bg-x, --bg-y, --hyp)，
 * 驱动多层混合模式 (color-dodge / overlay / soft-light) 模拟实体镭射膜与彩虹折光。
 */
(function (root) {
  'use strict';

  const SELECTOR = '[data-holo]';
  let activeEl = null;

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function applyTilt(el, clientX, clientY) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = clamp((clientX - rect.left) / rect.width, 0, 1);
    const py = clamp((clientY - rect.top) / rect.height, 0, 1);
    const maxTilt = Number(el.dataset.holoTilt || 10);
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;
    const dx = px - 0.5;
    const dy = py - 0.5;
    const hyp = clamp(Math.sqrt(dx * dx + dy * dy) * 2, 0, 1);

    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    el.style.setProperty('--px', (dx * 2).toFixed(3));
    el.style.setProperty('--py', (dy * 2).toFixed(3));
    el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    el.style.setProperty('--bg-x', `${(35 + px * 30).toFixed(1)}%`);
    el.style.setProperty('--bg-y', `${(35 + py * 30).toFixed(1)}%`);
    el.style.setProperty('--hyp', hyp.toFixed(3));
    el.style.setProperty('--holo-o', '1');
    el.classList.add('is-holo-active');
  }

  function resetTilt(el) {
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
    el.style.setProperty('--px', '0');
    el.style.setProperty('--py', '0');
    el.style.setProperty('--bg-x', '50%');
    el.style.setProperty('--bg-y', '50%');
    el.style.setProperty('--hyp', '0');
    el.style.setProperty('--holo-o', '0');
    el.classList.remove('is-holo-active');
  }

  document.addEventListener('pointermove', (event) => {
    const target = event.target && event.target.closest ? event.target.closest(SELECTOR) : null;
    if (activeEl && activeEl !== target) {
      resetTilt(activeEl);
      activeEl = null;
    }
    if (target) {
      activeEl = target;
      applyTilt(target, event.clientX, event.clientY);
    }
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    if (activeEl) {
      resetTilt(activeEl);
      activeEl = null;
    }
  });

  document.addEventListener('pointercancel', () => {
    if (activeEl) {
      resetTilt(activeEl);
      activeEl = null;
    }
  });

  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.Holo = { applyTilt, resetTilt };
})(typeof globalThis !== 'undefined' ? globalThis : this);
