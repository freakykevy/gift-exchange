// Small DOM helpers shared by every view.
export class Dom {
  static el(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const k in props || {}) {
      if (k === 'class') e.className = props[k];
      else if (k.startsWith('on')) e[k] = props[k];
      else if (props[k] !== null && props[k] !== undefined) e.setAttribute(k, props[k]);
    }
    kids.flat().forEach(c => { if (c != null) e.append(c); });
    return e;
  }
  static avatar(n) {
    let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) % 360;
    const e = Dom.el('span', { class: 'av' }, (n.trim()[0] || '?').toUpperCase());
    e.style.background = `hsl(${h} 50% 42%)`; return e;
  }
  static toast(t) { const e = Dom.el('div', { class: 'toast' }, t); document.body.append(e); setTimeout(() => e.remove(), 2200); }
  static confetti() {
    const cols = ['#c1272d', '#e5a92b', '#1f7a4d', '#fff', '#5aa9e6'];
    for (let i = 0; i < 46; i++) {
      const e = Dom.el('span', { class: 'conf' });
      e.style.cssText = `left:${Math.random() * 100}vw;width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 8}px;background:${cols[i % 5]};--dx:${(Math.random() - .5) * 160}px;--rot:${Math.random() * 720}deg;animation-delay:${Math.random() * .4}s;animation-duration:${1.4 + Math.random()}s`;
      document.body.append(e); setTimeout(() => e.remove(), 3000);
    }
  }
  static snow() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    for (let i = 0; i < 26; i++) {
      const e = Dom.el('span', { class: 'snow' }), z = 3 + Math.random() * 5;
      e.style.cssText = `left:${Math.random() * 100}vw;width:${z}px;height:${z}px;--dx:${(Math.random() - .5) * 80}px;--rot:0deg;animation-duration:${9 + Math.random() * 10}s;animation-delay:-${Math.random() * 14}s`;
      document.body.append(e);
    }
  }
}
export const el = Dom.el;
