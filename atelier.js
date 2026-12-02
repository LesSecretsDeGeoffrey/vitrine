/* Atelier : tout ce que l'appli sait (posts, vidéos, textes, photos, réglages), gardé sur le Mac et dans la base.
   L'écran (interface.js) ne parle qu'à lui. */
import { CONFIG } from './config.js?v=b2dba55933';
import { creerNuage } from './nuage.js?v=b2dba55933';
import { creerDepot } from './depot.js?v=b2dba55933';
import { creerConvoi } from './convoi.js?v=b2dba55933';
import { coffre } from './coffre.js?v=b2dba55933';
import { lireVideo, lirePhoto, enJpeg, remplir } from './video.js?v=b2dba55933';
import { nomPropre, versLigne, depuisLigne, videoVersLigne, videoDepuisLigne, aPurger, nouveauPost } from './logique.js?v=b2dba55933';

const garde = { lire: (k) => { try { return JSON.parse(localStorage.getItem(`vitrine-${k}`)); } catch { return null; } }, ecrire: (k, v) => { try { v === null || v === undefined ? localStorage.removeItem(`vitrine-${k}`) : localStorage.setItem(`vitrine-${k}`, JSON.stringify(v)); } catch { /* mémoire pleine : la base reste la référence */ } } };
const uuid = () => crypto.randomUUID(), PLACE = 1e9, PLACE_RESERVE = 0.85e9, PLACE_STOP = 0.97e9;

export function creerAtelier({ surDonnees, surVideo, surEtat }) {
  const posts = new Map(), videos = new Map(), textes = new Map(), photos = new Map(), reglages = new Map(), relies = new Map(), envois = new Map(), locaux = new Map(), sources = new Map(), clesCoffre = new Set();
  let etat = { attente: 0, refus: null, enVol: false }, place = null, petits = [], petitEnVol = false;
  const nuage = creerNuage({ ...CONFIG, memoire: { lire: () => garde.lire('session'), ecrire: (v) => garde.ecrire('session', v) } });
  const depot = creerDepot({ nuage, memoire: garde, surEtat: (e) => { etat = e; surEtat(); }, surLecture: prendre });
  const dossier = () => nuage.uid();

  /* ---------- ce qui vient de la base ---------- */
  function ranger(carte, lignes, lire) { const vus = new Set(); lignes.forEach((l) => { const x = lire(l); vus.add(x.id); const a = carte.get(x.id); if (a) Object.assign(a, x); else carte.set(x.id, x); }); [...carte.keys()].forEach((k) => { if (!vus.has(k)) carte.delete(k); }); }
  function prendre(D) {
    ranger(videos, D.vitrine_videos, videoDepuisLigne); ranger(posts, D.vitrine_posts, depuisLigne); ranger(textes, D.vitrine_textes, (l) => ({ ...l })); ranger(photos, D.vitrine_photos, (l) => ({ ...l }));
    reglages.clear(); D.vitrine_reglages.forEach((l) => reglages.set(l.cle, l.valeur));
    relies.clear(); (D.vitrine_relies || []).forEach((l) => relies.set(l.reseau, l)); envois.clear(); (D.vitrine_envois || []).forEach((l) => envois.set(`${l.post_id}:${l.reseau}`, { etat: l.etat, le: l.publie_le ? new Date(l.publie_le) : null, erreur: l.erreur, avis: l.avis, lien: l.lien })); surDonnees();
  }
  async function relire() { await depot.relire(); reprendre(); majPlace(); }
  async function majPlace() { try { place = await nuage.appeler('vitrine_place'); surEtat(); } catch { /* sans réseau, la dernière valeur reste */ } }

  /* ---------- fichiers ---------- */
  const adresse = (chemin) => (chemin ? locaux.get(chemin) || nuage.adresse(chemin) : null);
  async function petit(chemin, blob) { locaux.set(chemin, URL.createObjectURL(blob)); await coffre.poser(`envoi:${chemin}`, blob).catch(() => {}); petits.push({ chemin, blob }); envoyerPetits(); return chemin; }
  async function envoyerPetits() {
    if (petitEnVol || !petits.length) return; petitEnVol = true; let pause = 0;
    while (petits.length) {
      const { chemin, blob } = petits[0];
      try { await nuage.televerser(chemin, blob, { type: 'image/jpeg' }); petits.shift(); await coffre.effacer(`envoi:${chemin}`).catch(() => {}); }
      catch (e) { if (e.statut >= 400 && e.statut < 500 && ![401, 403, 429].includes(e.statut)) { petits.shift(); continue; } pause = 8000; break; }
    }
    petitEnVol = false; surEtat(); if (pause) setTimeout(envoyerPetits, pause);
  }
  /* l'original reste dans Chrome (aperçu sans trafic, et YouTube le recevra) ; ailleurs, la version en ligne */
  function source(id) {
    if (!sources.has(id)) sources.set(id, (async () => { const f = clesCoffre.has(id) ? await coffre.lire(id).catch(() => null) : null; if (f) return URL.createObjectURL(f); const v = videos.get(id); if (v?.chemin) return nuage.adresse(v.chemin); sources.delete(id); return null; })());
    return sources.get(id);
  }

  /* ---------- vidéos : réduites puis envoyées, une à la fois ---------- */
  const vivants = (id) => [...posts.values()].filter((p) => !p.supprimeLe && p.video === id);
  const convoi = creerConvoi({
    coffre, surVideo,
    ouvrier(fichier, dit) { const w = new Worker(new URL('./reduire.js?v=b2dba55933', import.meta.url), { type: 'module' }); w.onmessage = (e) => { dit(e.data); if (e.data.fini || e.data.erreur) w.terminate(); }; w.onerror = (e) => { dit({ erreur: `Réduction impossible (${e.message || 'erreur'})` }); w.terminate(); }; w.postMessage({ fichier }); return { arreter: () => w.terminate() }; },
    async televerser(id, blob, o) { const chemin = `${dossier()}/videos/${id}.mp4`; await nuage.televerser(chemin, blob, { type: 'video/mp4', ...o }); return chemin; },
    async surFait(id, { chemin, octets }) { const v = videos.get(id); if (!v) return; Object.assign(v, { chemin, octets, etat: 'envoyee' }); depot.poser('vitrine_videos', videoVersLigne(v)); await majPlace(); reprendre(); },
  });
  /* les vidéos datées passent d'abord ; quand la place baisse, la réserve attend sur le Mac */
  function reprendre() {
    for (const v of videos.values()) {
      /* effacée en ligne après sa sortie, et reprise pour un nouveau post : l'original est là, elle repart */
      if (v.etat === 'effacee' && clesCoffre.has(v.id) && vivants(v.id).some((p) => !p.quand || p.quand > new Date())) { Object.assign(v, { etat: 'a_envoyer', chemin: null }); depot.poser('vitrine_videos', videoVersLigne(v)); }
      if (v.etat !== 'a_envoyer' || !clesCoffre.has(v.id)) continue; const l = vivants(v.id); if (!l.length) continue;
      const datee = l.some((p) => p.quand && !p.brouillon), limite = datee ? PLACE_STOP : PLACE_RESERVE;
      v.attend = place !== null && place + Math.min(46e6, v.octetsOrigine) > limite; if (!v.attend) convoi.ajouter(v.id, datee);
    }
  }
  function etatVideo(id) { const c = convoi.etat(id); if (c) return c; const v = videos.get(id); if (v?.attend && v.etat === 'a_envoyer') return { erreur: vivants(id).some((p) => p.quand) ? 'Plus de place en ligne : vide la corbeille dans Réglages' : 'Gardée sur ce Mac, la place en ligne est presque pleine' }; return null; }

  /* ---------- gestes ---------- */
  const noter = (p) => { depot.poser('vitrine_posts', versLigne(p)); if (p.supprimeLe) { if (!vivants(p.video).length) convoi.retirer(p.video); } else reprendre(); };
  async function nouvelleVideo(fichier, quand) {
    const f = await lireVideo(fichier), id = uuid(), d = dossier(), nom = fichier.name.slice(0, 300), titre = nomPropre(fichier.name, new Date(fichier.lastModified || Date.now()));
    const v = { id, nom, etat: 'a_envoyer', chemin: null, image: `${d}/images/${id}.jpg`, mini: `${d}/images/${id}-mini.jpg`, film: null, secondes: f.secondes, largeur: f.largeur, hauteur: f.hauteur, octetsOrigine: fichier.size, octets: null };
    videos.set(id, v); const garder = coffre.poser(id, fichier).then(() => { clesCoffre.add(id); }); petit(v.image, f.image); petit(v.mini, f.mini);
    depot.poser('vitrine_videos', videoVersLigne(v));
    const p = nouveauPost(uuid(), id, titre, { quand }); posts.set(p.id, p); sources.set(id, Promise.resolve(URL.createObjectURL(fichier)));
    const suite = (async () => {
      try { const b = await f.film(); const c = `${d}/images/${id}-film.jpg`; await petit(c, b); v.film = c; depot.poser('vitrine_videos', videoVersLigne(v)); surVideo(id); } catch { /* la pellicule est un confort */ }
      f.fermer(); await garder; reprendre();
    })();
    suite.catch(() => {}); navigator.storage?.persist?.().catch(() => {});
    return p;
  }
  async function nouvellePhoto(fichier) { const f = await lirePhoto(fichier), id = uuid(), d = dossier(), l = { id, chemin: `${d}/photos/${id}.jpg`, mini: `${d}/photos/${id}-mini.jpg`, supprime_le: null }; petit(l.chemin, f.grande); petit(l.mini, f.mini); photos.set(id, l); depot.poser('vitrine_photos', l); return l; }
  function retirerPhoto(id) { const l = photos.get(id); if (!l) return; photos.delete(id); depot.poser('vitrine_photos', { ...l, cree_le: undefined, user_id: undefined, supprime_le: new Date().toISOString() }); }
  /* couverture : 1080 × 1920 pour les réseaux, petite pour l'écran */
  async function nouvelleCouverture(source0, sw, sh) {
    const k = Math.min(1, 1920 / Math.max(sw, sh), 1080 / Math.min(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k), id = uuid(), base = `${dossier()}/couvertures/${id}`;
    const [g, m] = await Promise.all([enJpeg(remplir(source0, sw, sh, w, h), 0.92), enJpeg(remplir(source0, sw, sh, 240, 427), 0.84)]); petit(`${base}.jpg`, g); petit(`${base}-mini.jpg`, m); return { chemin: `${base}.jpg`, mini: `${base}-mini.jpg` };
  }
  const texte = { poser(t) { const l = { id: t.id || uuid(), titre: t.titre, texte: t.texte, rang: t.rang || 0, supprime_le: null }; textes.set(l.id, l); depot.poser('vitrine_textes', l); return l; }, retirer(id) { const t = textes.get(id); if (!t) return; textes.delete(id); depot.poser('vitrine_textes', { id, titre: t.titre, texte: t.texte, rang: t.rang, supprime_le: new Date().toISOString() }); } };
  const reglage = { lire: (k) => reglages.get(k), poser(k, v) { reglages.set(k, v); depot.poser('vitrine_reglages', { cle: k, valeur: v }); } };

  /* effacer pour de bon : supprimés depuis 30 jours, ou toute la corbeille si Geoffrey la vide */
  async function purger(tout) {
    const l = [...posts.values()], x = tout ? aPurger(l.map((p) => (p.supprimeLe ? { ...p, supprimeLe: new Date(0) } : p)), [...videos.values()]) : aPurger(l, [...videos.values()]);
    if (!x.posts.length) return 0;
    const restent = l.filter((p) => !x.posts.some((q) => q.id === p.id)), sert = new Set(restent.flatMap((p) => (p.couv ? [p.couv.chemin, p.couv.mini] : [])));
    const chemins = [...x.posts.flatMap((p) => (p.couv ? [p.couv.chemin, p.couv.mini] : [])).filter((c) => !sert.has(c)), ...x.videos.flatMap((v) => [v.chemin, v.image, v.mini, v.film].filter(Boolean))];
    await depot.envoyer(); if (depot.enAttente()) throw new Error('Attends que tout soit enregistré');
    await nuage.effacerFichiers([...new Set(chemins)]);
    for (const p of x.posts) { await nuage.effacer(`vitrine_posts?id=eq.${p.id}`); posts.delete(p.id); }
    for (const v of x.videos) { convoi.retirer(v.id); await nuage.effacer(`vitrine_videos?id=eq.${v.id}`); videos.delete(v.id); clesCoffre.delete(v.id); for (const c of [v.id, `${v.id}:reduite`]) await coffre.effacer(c).catch(() => {}); }
    await relire(); return x.posts.length;
  }

  /* ---------- départ ---------- */
  async function demarrer() {
    const c = depot.cache(); if (c) prendre(c);
    for (const k of await coffre.cles().catch(() => [])) {
      if (k.startsWith('envoi:')) { const chemin = k.slice(6), blob = await coffre.lire(k).catch(() => null); if (blob) { locaux.set(chemin, URL.createObjectURL(blob)); petits.push({ chemin, blob }); } } else if (!k.includes(':')) clesCoffre.add(k);
    }
    if (c) { surDonnees(); reprendre(); } envoyerPetits(); depot.envoyer();
  }
  /* première connexion : les textes de la maquette, une seule fois */
  function semer() { if (reglages.has('depart')) return; [['Invitation GO', 'Commente GO et je t’envoie ton invitation'], ['Lien en bio (TikTok)', 'Clique sur le lien dans ma bio'], ['Pastry Academy', 'Réussis les desserts qui te font rêver dans la Pastry Academy']].forEach(([t, x], k) => texte.poser({ titre: t, texte: x, rang: k })); reglage.poser('depart', 1); }
  async function entrer(code) {
    if (code !== undefined) await nuage.connecter(code);
    let ok; try { ok = await nuage.appeler('vitrine_ok'); } catch (e) { if (e.statut === 404) throw new Error('La base n’est pas encore prête : il reste une commande à coller dans Supabase'); throw e; }
    if (ok !== true) { throw new Error('Ce compte n’est pas encore autorisé : recolle la commande dans Supabase'); }
    await relire(); semer(); purger(false).catch(() => {}); envoyerPetits(); depot.envoyer();
  }
  return {
    posts, videos, textes, photos, relies, envois, adresse, serveur: (corps) => nuage.fonction('vitrine-relier', corps), source, noter, nouvelleVideo, nouvellePhoto, retirerPhoto, nouvelleCouverture, texte, reglage, purger, demarrer, entrer, relire, etatVideo,
    relancer: (id) => { const v = videos.get(id); if (v) v.attend = false; convoi.relancer(id); }, reessayer: () => { depot.reessayer(); envoyerPetits(); },
    connecte: () => nuage.connecte(), sortir() { nuage.deconnecter(); depot.oublier(); [posts, videos, textes, photos, reglages].forEach((m) => m.clear()); },
    etat: () => ({ ...etat, petits: petits.length, place, placeMax: PLACE }), occupe: () => convoi.occupe(),
    /* une vidéo programmée n'est pas encore en ligne : fermer l'onglet la mettrait en pause */
    pressant: () => [...videos.values()].some((v) => v.etat === 'a_envoyer' && convoi.etat(v.id)?.etape && vivants(v.id).some((p) => p.quand && !p.brouillon)),
    avance() { let x = null; for (const v of videos.values()) { const c = convoi.etat(v.id); if (c?.etape && c.etape !== 'attente') x = c; } return x; },
    origineLocale: () => clesCoffre.size,
  };
}
