/* Mouvement : ressorts calculés une fois, joués par la carte graphique. */
export const calme = matchMedia('(prefers-reduced-motion: reduce)');
function ressort(zeta, rep) {
  const w = (2 * Math.PI) / rep, x = (t) => { if (zeta >= 1) return 1 - (1 + w * t) * Math.exp(-w * t); const o = w * Math.sqrt(1 - zeta * zeta); return 1 - Math.exp(-zeta * w * t) * (Math.cos(o * t) + ((zeta * w) / o) * Math.sin(o * t)); };
  let T = 0.1; while (T < 2) { let ok = true; for (let k = 0; k < 12; k++) if (Math.abs(1 - x(T + k * 0.02)) > 0.002) ok = false; if (ok) break; T += 0.02; }
  const N = 36, pts = []; for (let k = 0; k <= N; k++) pts.push((k === N ? 1 : x((k / N) * T)).toFixed(4));
  return { e: `linear(${pts.join(',')})`, d: Math.round(T * 1000) };
}
export const R = ressort(1, 0.34), B = ressort(0.8, 0.36), V = ressort(1, 0.22);
document.documentElement.style.setProperty('--ressort', R.e); document.documentElement.style.setProperty('--vite', `${V.d}ms`);
export const anime = (el, k, r = R, o = {}) => el.animate(k, { duration: calme.matches ? 1 : r.d, easing: r.e, ...o });
export const stoppe = (el) => el.getAnimations().forEach((a) => a.cancel());
export function poserSeg(s, net0) {
  const i = s.querySelector('i'), b = s.querySelector('[aria-pressed=true]'); if (!b || !b.offsetWidth) return;
  const x = b.offsetLeft, w = b.offsetWidth, a = s._a; s._a = { x, w };
  const r = a && !net0 ? i.getBoundingClientRect() : null, p = r && s.getBoundingClientRect();
  stoppe(i); i.style.width = `${w}px`; i.style.transform = `translateX(${x}px)`;
  if (r) anime(i, [{ transform: `translateX(${r.left - p.left}px) scaleX(${r.width / w})` }, { transform: `translateX(${x}px)` }], V);
}
