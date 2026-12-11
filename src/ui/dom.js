/** Small DOM helpers shared across UI modules. */
export function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === 'text')
            node.textContent = v;
        else if (k.startsWith('on') && typeof v === 'string') {
            node.setAttribute(k, v); // inline handlers preserved for demo parity
        }
        else
            node.setAttribute(k, v);
    }
    for (const child of children) {
        node.append(child instanceof Node ? child : document.createTextNode(child));
    }
    return node;
}
export function byId(id) {
    const node = document.getElementById(id);
    if (!node)
        throw new Error(`#${id} not found`);
    return node;
}
export function toast(message, ms = 3400) {
    const node = document.createElement('div');
    node.className = 'toastcopy';
    node.textContent = message;
    document.body.appendChild(node);
    setTimeout(() => { node.style.opacity = '0'; node.style.transition = 'opacity .4s'; }, ms - 500);
    setTimeout(() => node.remove(), ms);
}
export function esc(text) {
    return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
}
/** Count-up animation for stat numbers. */
export function countUp(node, target, durMs, fmt) {
    const t0 = performance.now();
    const tick = (now) => {
        const p = Math.min((now - t0) / durMs, 1);
        node.textContent = fmt(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1)
            requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}
/** Reveal-on-scroll observer. */
export function initReveal(selector) {
    const obs = new IntersectionObserver(entries => {
        for (const e of entries) {
            if (e.isIntersecting) {
                e.target.classList.add('vis');
                obs.unobserve(e.target);
            }
        }
    }, { threshold: 0.12 });
    document.querySelectorAll(selector).forEach(el => {
        el.classList.add('rv-el');
        obs.observe(el);
    });
}
/** Reading-progress bar. */
export function initProgressBar() {
    const bar = document.getElementById('pbar');
    if (!bar)
        return;
    window.addEventListener('scroll', () => {
        const h = document.documentElement;
        bar.style.width = `${(h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100}%`;
    }, { passive: true });
}
