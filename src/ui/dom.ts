/** Small DOM helpers shared across UI modules. */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  for (const child of children) {
    node.append(child instanceof Node ? child : document.createTextNode(child));
  }
  return node;
}

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`#${id} not found`);
  return node as T;
}

export function toast(message: string, ms = 3400): void {
  const node = document.createElement('div');
  node.className = 'toastcopy';
  node.textContent = message;
  document.body.appendChild(node);
  setTimeout(() => { node.style.opacity = '0'; node.style.transition = 'opacity .4s'; }, ms - 500);
  setTimeout(() => node.remove(), ms);
}

export function esc(text: string): string {
  return text.replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c
  ));
}

/** Count-up animation for stat numbers. */
export function countUp(node: HTMLElement, target: number, durMs: number, fmt: (v: number) => string): void {
  const t0 = performance.now();
  const tick = (now: number): void => {
    const p = Math.min((now - t0) / durMs, 1);
    node.textContent = fmt(Math.round(target * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Reveal-on-scroll observer. */
export function initReveal(selector: string): void {
  const obs = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('vis'); obs.unobserve(e.target); }
    }
  }, { threshold: 0.12 });
  document.querySelectorAll(selector).forEach(el => {
    el.classList.add('rv-el');
    obs.observe(el);
  });
}

/** Reading-progress bar. */
export function initProgressBar(): void {
  const bar = document.getElementById('pbar');
  if (!bar) return;
  window.addEventListener('scroll', () => {
    const h = document.documentElement;
    bar.style.width = `${(h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100}%`;
  }, { passive: true });
}
