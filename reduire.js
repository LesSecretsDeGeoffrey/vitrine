/* Ouvrier (Web Worker) : prépare la version en ligne d'une vidéo. Soit recopiée image par image sans perte,
   soit ré-encodée en H.264 sous 46 Mo par la puce du Mac. Rien ne sort du Mac ici. */
import { lirePlan, codec, recopiable, recopier, assembler, depart } from './mp4.js?v=0ce33e5f5b';
import { planVideo, taille, debit, CIBLE, MAX_FICHIER } from './logique.js?v=0ce33e5f5b';

const dire = (m) => postMessage(m);
async function encoder(fichier, plan, c, bps, part0, part1) {
  const v = plan.video, [W, H] = taille(plan.largeur, plan.hauteur), conf = { codec: c.nom, description: v.conf, codedWidth: v.largeur, codedHeight: v.hauteur };
  const ok = await VideoDecoder.isConfigSupported(conf).catch(() => null); if (!ok?.supported) throw new Error('Chrome ne sait pas lire cette vidéo : exporte-la en MP4 (H.264)');
  const d0 = v.saut / v.echelle, fin = Math.min(v.jusqua, v.duree + 1), ips = Math.min(60, Math.max(1, Math.round(v.N / v.duree)));
  const enc = { codec: 'avc1.64002A', width: W, height: H, bitrate: bps, framerate: ips, bitrateMode: 'variable', latencyMode: 'quality', avc: { format: 'avc' } };
  if (!(await VideoEncoder.isConfigSupported(enc)).supported) throw new Error('Chrome ne sait pas réduire cette vidéo');
  const images = []; let descr = null, couleur = null, panne = null, sorties = 0, dernierCle = -10;
  const E = new VideoEncoder({ output: (ch, m) => { const o = new Uint8Array(ch.byteLength); ch.copyTo(o); images.push({ t: ch.timestamp, cle: ch.type === 'key', donnee: o }); if (m?.decoderConfig?.description) descr = new Uint8Array(m.decoderConfig.description.slice?.(0) ?? m.decoderConfig.description); }, error: (e) => { panne = e; } });
  E.configure(enc);
  const toile = new OffscreenCanvas(W, H), x = toile.getContext('2d', { alpha: false }), dessiner = v.rotation || c.bits > 8 || W !== v.largeur || H !== v.hauteur;
  const D = new VideoDecoder({
    output: (f) => {
      const t = f.timestamp / 1e6; sorties++;
      if (t < d0 - 0.001 || t >= fin - 0.001 || panne) { f.close(); return; }
      let g = f;
      if (dessiner) {
        x.save(); x.translate(W / 2, H / 2); x.rotate((v.rotation * Math.PI) / 180); const q = v.rotation % 180 !== 0, w = q ? H : W, h = q ? W : H;
        x.drawImage(f, -w / 2, -h / 2, w, h); x.restore(); g = new VideoFrame(toile, { timestamp: f.timestamp, duration: f.duration ?? undefined }); f.close();
      } else if (!couleur && f.colorSpace?.primaries === 'bt709') couleur = [1, 1, 1, f.colorSpace.fullRange ? 1 : 0];
      const cle = t - dernierCle >= 2; if (cle) dernierCle = t;
      try { E.encode(g, { keyFrame: cle }); } catch (e) { panne ||= e; } g.close();
    }, error: (e) => { panne = e; } });
  D.configure(conf);
  const souffle = () => new Promise((r) => setTimeout(r, 4)); let dit = 0;
  /* lecture par paquets de 4 Mo : les images se suivent dans le fichier */
  let tampon = null, t0 = 0, t1 = 0;
  const lire = async (o, n) => { if (!tampon || o < t0 || o + n > t1) { const z = Math.min(fichier.size, o + Math.max(n, 4e6)); tampon = new Uint8Array(await fichier.slice(o, z).arrayBuffer()); t0 = o; t1 = z; } return tampon.subarray(o - t0, o - t0 + n); };
  for (let k = 0; k < v.N; k++) {
    if (panne) break;
    D.decode(new EncodedVideoChunk({ type: v.cle[k] ? 'key' : 'delta', timestamp: Math.round((v.pts[k] / v.echelle) * 1e6), duration: Math.round((v.dur[k] / v.echelle) * 1e6), data: await lire(v.place[k], v.taille[k]) }));
    while ((D.decodeQueueSize > 12 || E.encodeQueueSize > 12) && !panne) await souffle();
    if (k - dit > 20) { dit = k; dire({ part: part0 + (part1 - part0) * (k / v.N) }); }
  }
  if (!panne) { await D.flush().catch((e) => { panne ||= e; }); await E.flush().catch((e) => { panne ||= e; }); }
  for (const z of [D, E]) if (z.state !== 'closed') z.close();
  if (panne) throw new Error(`La réduction a échoué (${panne.message})`);
  if (!images.length || !descr) throw new Error('La réduction n’a donné aucune image');
  images.sort((a, z) => a.t - z.t);
  return assembler({ images, largeur: W, hauteur: H, conf: descr, couleur: couleur || (dessiner ? [1, 1, 1, 0] : null) }, fichier, plan, depart(v) + images[0].t / 1e6, plan.secondes);
}
onmessage = async ({ data: { fichier } }) => {
  try {
    const plan = await lirePlan(fichier), c = codec(plan.video); if (!c) throw new Error('Chrome ne sait pas lire cette vidéo : exporte-la en MP4 (H.264)');
    if (plan.sonPerdu) throw new Error('Le son de cette vidéo n’est pas en AAC : exporte-la en MP4');
    const quoi = planVideo({ octets: fichier.size, famille: c.famille, bits: c.bits, largeur: plan.largeur, hauteur: plan.hauteur, recopiable: recopiable(plan) });
    let blob;
    if (quoi === 'telle-quelle') blob = recopier(fichier, plan);
    else {
      let bps = debit(plan.secondes, plan.son?.octets || 0, Math.min(CIBLE, Math.max(fichier.size, 4e6)));
      blob = await encoder(fichier, plan, c, bps, 0, 1);
      /* l'encodeur dépasse parfois : un second passage, plus serré */
      for (let k = 0; k < 2 && blob.size > 48.5e6; k++) { bps = Math.floor(bps * (CIBLE / blob.size) * 0.96); blob = await encoder(fichier, plan, c, bps, 0, 1); }
      if (blob.size > MAX_FICHIER) throw new Error('Vidéo trop longue pour tenir dans 50 Mo');
    }
    const info = await lirePlan(blob);
    dire({ fini: true, blob, quoi, secondes: info.secondes, largeur: info.largeur, hauteur: info.hauteur });
  } catch (e) { dire({ erreur: e.message || 'La vidéo n’a pas pu être préparée' }); }
};
