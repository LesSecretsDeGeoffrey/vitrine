/* Règles de l'appli, sans écran ni réseau : dates, états, vérifications, lignes de la base. Testé par tests/logique.test.mjs. */
export const RES = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube' }, NOMS = Object.keys(RES);
export const LIM = { instagram: 2200, facebook: 63206, tiktok: 2200, youtube: 5000 };
export const JOURS = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'], JL = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MC = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const dx2 = (n) => String(n).padStart(2, '0');
export const heure = (d) => `${dx2(d.getHours())}:${dx2(d.getMinutes())}`, iso = (d) => `${d.getFullYear()}-${dx2(d.getMonth() + 1)}-${dx2(d.getDate())}`;
export const jour0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()), plusJ = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
export const rangJ = (d) => (d.getDay() + 6) % 7, lundi = (d) => plusJ(jour0(d), -rangJ(d)), memeJ = (a, b) => iso(a) === iso(b);
export const duree = (s) => { const t = Math.round(s); return t >= 60 ? `${Math.floor(t / 60)} min ${dx2(t % 60)}` : `${t} s`; }, minute = (s) => { const t = Math.round(s); return `${Math.floor(t / 60)}:${dx2(t % 60)}`; };
export const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const quandDit = (d) => `${JL[rangJ(d)]} ${d.getDate()} à ${heure(d)}`;
export const mo = (o) => (o >= 1e9 ? `${(o / 1e9).toFixed(1).replace('.', ',')} Go` : o >= 1e7 ? `${Math.round(o / 1e6)} Mo` : `${Math.max(0.1, o / 1e6).toFixed(1).replace('.', ',')} Mo`);
export const trop = (d, maintenant = new Date()) => d <= maintenant;

/* Le plan gratuit refuse un fichier de plus de 50 Mo : on vise 46 Mo, et on ne touche pas à ce qui passe déjà. */
export const MAX_FICHIER = 50e6, CIBLE = 46e6, PLAFOND = 14e6;
export function debit(secondes, octetsSon = 0, cible = CIBLE) { return Math.floor(Math.min(PLAFOND, Math.max(3e5, ((cible - octetsSon) * 8 * 0.98) / Math.max(1, secondes)))); }
/* que faire d'une vidéo : 'telle-quelle' (envoyée sans toucher aux images) ou 'reduire' */
export function planVideo({ octets, famille, bits, largeur, hauteur, recopiable }) {
  if (!recopiable || bits > 8 || !['h264', 'hevc'].includes(famille)) return 'reduire';
  if (Math.max(largeur, hauteur) > 1920 || Math.min(largeur, hauteur) > 1080) return 'reduire';
  return octets <= 48e6 ? 'telle-quelle' : 'reduire';
}
export function taille(largeur, hauteur) {
  const k = Math.min(1, 1920 / Math.max(largeur, hauteur), 1080 / Math.min(largeur, hauteur)), p = (n) => Math.max(2, Math.round((n * k) / 2) * 2);
  return [p(largeur), p(hauteur)];
}

/* Où en est un post. ctx : { maintenant, relies: Set de réseaux, envois: Map `${id}:${reseau}` → { etat, le, erreur } } */
export function statut(p, ctx) {
  if (!p.quand) return 'reserve';
  /* seuls comptent les réseaux reliés, ou déjà en route ; les autres sont signalés à part */
  const la = NOMS.filter((n) => p.reseaux[n] && (ctx.relies.has(n) || ctx.envois.has(`${p.id}:${n}`))), l = la.map((n) => ctx.envois.get(`${p.id}:${n}`)?.etat), tik = l[la.indexOf('tiktok')], auto = l.filter((e, k) => la[k] !== 'tiktok');
  if (l.length && l.every((e) => e === 'publie')) return 'publie';
  if (l.some((e) => e === 'echec')) return 'echec';
  if (l.some((e) => e === 'a_verifier')) return 'verifier';
  if (auto.some((e) => e === 'en_cours') || (p.quand <= ctx.maintenant && auto.some((e) => e === 'prevu' || e === 'prepare'))) return 'sort';
  /* TikTok : le rappel est parti, c'est lui qui publie */
  if (tik === 'en_cours' || (p.quand <= ctx.maintenant && ['prevu', 'prepare'].includes(tik))) return 'iphone';
  if (l.some((e) => e === 'publie')) return 'partiel';
  if (p.quand <= ctx.maintenant) return 'passe';
  return p.brouillon ? 'brouillon' : 'programme';
}
export function etatReseau(p, n, ctx) {
  if (!p.reseaux[n]) return ['', 'Pas publié ici'];
  const e = ctx.envois.get(`${p.id}:${n}`);
  if (e?.etat === 'publie') return ['ok', e.le ? `Publié à ${heure(e.le)}` : 'Publié'];
  if (e?.etat === 'echec') return ['rate', e.erreur || 'Rien n’est sorti'];
  if (e?.etat === 'a_verifier') return ['rate', e.erreur || 'À vérifier sur le réseau'];
  if (e?.etat === 'en_cours') return n === 'tiktok' ? ['ambre', 'À publier depuis ton iPhone'] : ['', 'Sort en ce moment'];
  if (!ctx.relies.has(n)) return ['ambre', 'Pas encore relié'];
  if (ctx.soucis?.get(n)) return ['rate', ctx.soucis.get(n)];
  if (e && p.quand && p.quand <= ctx.maintenant) return ['', n === 'tiktok' ? 'Le rappel part' : 'Sort en ce moment'];
  if (!p.quand) return ['', 'Pas encore de date'];
  if (p.quand <= ctx.maintenant) return ['ambre', 'Heure passée, rien n’est sorti'];
  if (n === 'tiktok') return ['', p.brouillon ? 'Rappel sur ton iPhone' : `Rappel sur ton iPhone à ${heure(p.quand)}`];
  return ['', p.brouillon ? 'Partira tout seul' : `Part tout seul à ${heure(p.quand)}`];
}
export function verifs(p, v, ctx) {
  const r = [], x = p.reseaux, loin = NOMS.filter((n) => x[n] && !ctx.relies.has(n));
  r.push(v.largeur >= v.hauteur ? ['ambre', 'Vidéo horizontale : bandes noires sur Instagram et TikTok'] : ['', `Vidéo verticale ${v.largeur} × ${v.hauteur}`]);
  if (v.secondes < 3) r.push(['rate', 'Moins de 3 secondes : refusée partout']);
  else {
    if (x.tiktok && v.secondes > 600) r.push(['rate', 'TikTok s’arrête à 10 minutes']);
    if (x.instagram && v.secondes > 900) r.push(['rate', 'Instagram s’arrête à 15 minutes']);
    if (x.facebook && v.secondes > 90) r.push(['ambre', `${duree(v.secondes)} : vidéo classique sur Facebook, ses réels s’arrêtent à 90 s`]);
    if (x.youtube && v.secondes > 180) r.push(['ambre', 'Plus de 3 min : vidéo classique sur YouTube, pas un Short']);
    if (v.secondes <= 90) r.push(['', `${duree(v.secondes)}, acceptée partout`]);
  }
  const c = v.convoi;
  if (c?.erreur) r.push(['rate', c.erreur]);
  else if (c && c.etape === 'reduction') r.push(['', `Réduction de la vidéo, ${Math.round(c.part * 100)} %`]);
  else if (c && c.etape === 'envoi') r.push(['', `Enregistrement, ${Math.round(c.part * 100)} %`]);
  else if (c) r.push(['', 'En attente d’enregistrement']);
  else if (v.etat === 'envoyee') r.push(['', v.octets && v.octets < v.octetsOrigine * 0.97 ? `Réduite de ${mo(v.octetsOrigine)} à ${mo(v.octets)}` : `${mo(v.octets || v.octetsOrigine)}, qualité d’origine`]);
  else r.push(['ambre', 'À envoyer depuis le Mac où tu l’as déposée']);
  if (v.etat === 'envoyee' && v.octets && v.octets < v.octetsOrigine * 0.97 && (v.octets * 8) / v.secondes < 3e6) r.push(['ambre', 'Vidéo longue : sa qualité baisse pour tenir dans 50 Mo']);
  const trop1 = NOMS.filter((n) => x[n] && (p.propre[n] ?? p.legende).length > LIM[n]);
  r.push(trop1.length ? ['rate', `Légende trop longue pour ${trop1.map((n) => RES[n]).join(' et ')}`] : p.legende.trim() ? ['', 'Légende écrite'] : ['ambre', 'La légende est vide']);
  if (x.youtube && !p.ytTitre.trim()) r.push(['ambre', 'Titre YouTube vide : le nom du post servira']);
  r.push(p.couv ? ['', p.couv.mode === 'photo' ? 'Couverture : ta photo' : 'Couverture choisie'] : ['ambre', 'Couverture pas encore choisie']);
  if (loin.length) r.push(['ambre', loin.length === NOMS.filter((n) => x[n]).length ? 'Aucun compte relié : rien ne partira' : `${loin.map((n) => RES[n]).join(', ')} : pas encore relié`]);
  return r;
}
/* parti, ou en train de partir : ne bouge plus */
export function fige(p, ctx) { return NOMS.some((n) => ['en_cours', 'publie', 'a_verifier'].includes(ctx.envois.get(`${p.id}:${n}`)?.etat)); }
/* ce qui empêche de programmer */
export function blocage(p, v, maintenant = new Date()) {
  if (!p.quand) return 'Choisis une date';
  if (trop(p.quand, maintenant)) return 'Choisis une heure à venir';
  if (v.secondes < 3) return 'Vidéo trop courte';
  const n = NOMS.find((x) => p.reseaux[x] && (p.propre[x] ?? p.legende).length > LIM[x]);
  return n ? `Légende trop longue pour ${RES[n]}` : null;
}

/* ses fichiers s'appellent souvent A36065F1-…, copy_A36065F1-…, IMG_6792 : ça ne dit rien, on met la date */
export function nomPropre(fichier, le = new Date()) {
  const n = fichier.replace(/\.[^.]+$/, '').replace(/^copy_/i, '').trim();
  if (!n || /^[0-9A-F]{8}-[0-9A-F]{4}-/i.test(n) || /^(IMG|DSC|DJI|MVI|VID|PXL|GOPR|RPReplay|ScreenRecording|A\d{3})[_-]?/i.test(n)) return `Vidéo du ${le.getDate()} ${MOIS[le.getMonth()]}`;
  return n.replace(/_/g, ' ').replace(/\s+/g, ' ').slice(0, 100);
}
/* base ↔ appli */
export const OPTIONS = { fil: true, commentaires: true, duos: true, collages: true, promo: false, com: '', collab: '' };
export function nouveauPost(id, videoId, titre, plus = {}) { return { id, video: videoId, titre: titre.slice(0, 300), legende: '', propre: {}, ytTitre: titre.slice(0, 100), reseaux: { instagram: true, facebook: true, tiktok: true, youtube: true }, opt: { ...OPTIONS }, couv: null, quand: null, brouillon: true, supprimeLe: null, ...plus }; }
export function versLigne(p, maintenant = new Date()) {
  const couv = p.couv ? { mode: p.couv.mode, t: p.couv.t ?? null, z: p.couv.z ?? 1, x: p.couv.x ?? 0, y: p.couv.y ?? 0, photo: p.couv.photo ?? null, chemin: p.couv.chemin, mini: p.couv.mini } : null;
  return { id: p.id, video_id: p.video, titre: p.titre, legende: p.legende, yt_titre: p.ytTitre, propre: p.propre, reseaux: p.reseaux, options: p.opt, couverture: couv, quand: p.quand ? p.quand.toISOString() : null, brouillon: p.brouillon || !p.quand, supprime_le: p.supprimeLe ? p.supprimeLe.toISOString() : null, maj_le: maintenant.toISOString() };
}
export function depuisLigne(l) { return { id: l.id, video: l.video_id, titre: l.titre, legende: l.legende, ytTitre: l.yt_titre, propre: l.propre || {}, reseaux: { instagram: false, facebook: false, tiktok: false, youtube: false, ...l.reseaux }, opt: { ...OPTIONS, ...l.options }, couv: l.couverture ? { ...l.couverture } : null, quand: l.quand ? new Date(l.quand) : null, brouillon: l.brouillon, supprimeLe: l.supprime_le ? new Date(l.supprime_le) : null }; }
export function videoVersLigne(v, maintenant = new Date()) { return { id: v.id, nom: v.nom.slice(0, 300), etat: v.etat, chemin: v.chemin ?? null, image: v.image ?? null, mini: v.mini ?? null, film: v.film ?? null, secondes: Math.round(v.secondes * 1000) / 1000, largeur: v.largeur, hauteur: v.hauteur, octets_origine: v.octetsOrigine, octets: v.octets ?? null, maj_le: maintenant.toISOString() }; }
export function videoDepuisLigne(l) { return { id: l.id, nom: l.nom, etat: l.etat, chemin: l.chemin, image: l.image, mini: l.mini, film: l.film, secondes: +l.secondes, largeur: l.largeur, hauteur: l.hauteur, octetsOrigine: +l.octets_origine, octets: l.octets === null ? null : +l.octets }; }
/* supprimés depuis plus de 30 jours : à effacer pour de bon, avec les fichiers que plus rien n'utilise */
export function aPurger(posts, videos, maintenant = new Date()) {
  const vieux = posts.filter((p) => p.supprimeLe && maintenant - p.supprimeLe > 30 * 864e5), garde = new Set(posts.filter((p) => !vieux.includes(p)).map((p) => p.video));
  return { posts: vieux, videos: videos.filter((v) => !garde.has(v.id) && vieux.some((p) => p.video === v.id)) };
}
