/* Images tirées d'une vidéo déposée : première image, vignette, pellicule de 12 images. Tout se passe dans l'onglet. */
const evt = (el, n, ms = 12000) => new Promise((ok, ko) => {
  const t = setTimeout(() => { fin(); ko(new Error('La vidéo ne répond pas')); }, ms), bon = () => { fin(); ok(); }, mal = () => { fin(); ko(new Error('Chrome ne sait pas lire cette vidéo')); };
  const fin = () => { clearTimeout(t); el.removeEventListener(n, bon); el.removeEventListener('error', mal); };
  el.addEventListener(n, bon); el.addEventListener('error', mal);
});
const jpeg = (c, q) => new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('Image impossible'))), 'image/jpeg', q));
export function remplir(source, sw, sh, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const k = Math.max(w / sw, h / sh);
  c.getContext('2d', { alpha: false }).drawImage(source, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k); return c;
}
export const enJpeg = jpeg;
export async function lireVideo(fichier) {
  const v = document.createElement('video'), url = URL.createObjectURL(fichier); Object.assign(v, { muted: true, preload: 'auto', playsInline: true });
  const pret = evt(v, 'loadeddata'); v.src = url; await pret;
  if (!v.videoWidth || !Number.isFinite(v.duration)) throw new Error('Chrome ne sait pas lire cette vidéo');
  const va = async (t) => { const p = evt(v, 'seeked'); v.currentTime = t; await p; };
  await va(Math.min(1, v.duration / 3));
  const L = v.videoWidth, H = v.videoHeight, [image, mini] = await Promise.all([jpeg(remplir(v, L, H, Math.round((L * Math.min(1280, H)) / H), Math.min(1280, H)), 0.86), jpeg(remplir(v, L, H, 240, 427), 0.82)]);
  return {
    secondes: v.duration, largeur: L, hauteur: H, image, mini,
    async film() {
      const c = document.createElement('canvas'); c.width = 2160; c.height = 320; const x = c.getContext('2d', { alpha: false });
      for (let k = 0; k < 12; k++) { await va(((k + 0.5) / 12) * v.duration); x.drawImage(remplir(v, L, H, 180, 320), k * 180, 0); await new Promise((r) => setTimeout(r, 30)); }
      return jpeg(c, 0.8);
    },
    fermer() { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); },
  };
}
/* photo importée : 2 160 px au plus, et sa vignette */
export async function lirePhoto(fichier) {
  let i; try { i = await createImageBitmap(fichier, { imageOrientation: 'from-image' }); } catch { throw new Error('Chrome ne sait pas lire cette image : exporte-la en JPEG'); }
  const k = Math.min(1, 2160 / Math.max(i.width, i.height)), w = Math.round(i.width * k), h = Math.round(i.height * k);
  const [grande, mini] = await Promise.all([jpeg(remplir(i, i.width, i.height, w, h), 0.9), jpeg(remplir(i, i.width, i.height, 240, 320), 0.82)]); i.close();
  return { grande, mini };
}
