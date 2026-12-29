/**
 * RUL-0004 全站琥珀玻璃按钮 · 按需交互
 * - 指针进入/聚焦/点按/键盘激活时，单次流光（1080ms，CSS 动画）；
 * - 仅鼠标移动时做 ≤3px 的轻吸附，现场计算最近按钮，不做常驻逐帧任务；
 * - 全站 document 委托 + 窗口级单例标记，Astro ClientRouter 切页后不重复绑定。
 */

type AmberKey = HTMLElement;

const amberReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
let amberNear: AmberKey | null = null;
let amberFrame = 0;
let amberPointerX = 0;
let amberPointerY = 0;
let amberHasPointer = false;

function amberKeyFrom(target: EventTarget | null): AmberKey | null {
  return target instanceof Element ? target.closest<AmberKey>('.amber-key') : null;
}

function amberDetach(): void {
  if (!amberNear) return;
  amberNear.style.removeProperty('--amber-dx');
  amberNear.style.removeProperty('--amber-dy');
  amberNear = null;
}

function amberRelease(): void {
  amberDetach();
  amberHasPointer = false;
  if (amberFrame) {
    cancelAnimationFrame(amberFrame);
    amberFrame = 0;
  }
}

function amberRay(key: AmberKey): void {
  if (amberReduce.matches) return;
  if (key.classList.contains('is-amber-lit')) return;
  key.classList.remove('is-amber-lit');
  void key.offsetWidth; // 重排一次，保证同一按钮的动画可重新开始
  key.classList.add('is-amber-lit');
}

function amberMoveFrame(): void {
  amberFrame = 0;
  if (!amberHasPointer || amberReduce.matches) return;

  let best = 24;
  let found: AmberKey | null = null;
  let bounds: DOMRect | null = null;
  for (const key of document.querySelectorAll<AmberKey>('.amber-key')) {
    const rect = key.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const dx = Math.max(rect.left - amberPointerX, amberPointerX - rect.right, 0);
    const dy = Math.max(rect.top - amberPointerY, amberPointerY - rect.bottom, 0);
    const distance = Math.hypot(dx, dy);
    if (distance < best) {
      best = distance;
      found = key;
      bounds = rect;
    }
  }

  if (amberNear !== found) amberDetach();
  if (!found || !bounds) return;
  amberNear = found;

  const x = (amberPointerX - bounds.left) / bounds.width;
  const y = (amberPointerY - bounds.top) / bounds.height;
  const pull = 3 * (1 - best / 24);
  found.style.setProperty('--amber-dx', (pull * Math.tanh(2 * x - 1)).toFixed(2) + 'px');
  found.style.setProperty('--amber-dy', (pull * Math.tanh(2 * y - 1)).toFixed(2) + 'px');
}

function amberBind(): void {
  const marker = window as Window & { __rockyouAmberBound?: boolean };
  if (marker.__rockyouAmberBound) return;
  marker.__rockyouAmberBound = true;

  document.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse') return;
    const key = amberKeyFrom(event.target);
    if (!key) return;
    const from = event.relatedTarget;
    if (from instanceof Node && key.contains(from)) return;
    amberRay(key);
  }, { passive: true });

  document.addEventListener('pointerdown', (event) => {
    const key = amberKeyFrom(event.target);
    if (!key) return;
    amberRay(key);
    key.classList.add('is-amber-down');
  }, { passive: true });

  document.addEventListener('pointerup', () => {
    document.querySelectorAll<AmberKey>('.amber-key.is-amber-down')
      .forEach((key) => key.classList.remove('is-amber-down'));
  }, { passive: true });

  document.addEventListener('pointercancel', () => {
    document.querySelectorAll<AmberKey>('.amber-key.is-amber-down')
      .forEach((key) => key.classList.remove('is-amber-down'));
  }, { passive: true });

  document.addEventListener('focusin', (event) => {
    const target = event.target;
    const key = amberKeyFrom(target);
    if (!key) return;
    if (target instanceof Element && target.matches(':focus-visible')) amberRay(key);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const key = amberKeyFrom(event.target);
    if (!key) return;
    if (!event.repeat) {
      amberRay(key);
      key.classList.add('is-amber-down');
    }
  });

  document.addEventListener('keyup', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const key = amberKeyFrom(event.target);
    key?.classList.remove('is-amber-down');
  });

  document.addEventListener('animationend', (event) => {
    if (!(event instanceof AnimationEvent) || event.animationName !== 'amber-ray') return;
    if (event.target instanceof Element) event.target.classList.remove('is-amber-lit');
  });

  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') {
      if (amberNear) amberRelease();
      return;
    }
    if (amberReduce.matches) return;
    amberPointerX = event.clientX;
    amberPointerY = event.clientY;
    amberHasPointer = true;
    if (!amberFrame) amberFrame = requestAnimationFrame(amberMoveFrame);
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', amberRelease);
  window.addEventListener('scroll', amberRelease, { passive: true });
  window.addEventListener('resize', amberRelease, { passive: true });
  amberReduce.addEventListener('change', () => {
    if (amberReduce.matches) amberRelease();
  });
  document.addEventListener('astro:page-load', amberRelease);
}

amberBind();
