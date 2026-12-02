/* Dépôt : ce qui est à l'écran, la copie locale et la base. Chaque changement est gardé tout de suite sur le Mac,
   puis envoyé ; sans réseau il attend et repart tout seul. Rien n'est perdu si l'onglet se ferme. */
const ORDRE = ['vitrine_videos', 'vitrine_photos', 'vitrine_textes', 'vitrine_reglages', 'vitrine_posts'];
const cleDe = (t, l) => `${t}:${t === 'vitrine_reglages' ? l.cle : l.id}`;

export function creerDepot({ nuage, memoire, minuteur = (f, ms) => setTimeout(f, ms), surEtat = () => {}, surLecture = () => {} }) {
  let file = memoire.lire('file') || {}, D = memoire.lire('cache') || null, ecrits = 0, enVol = false, attente = 0, arme = null, refus = null;
  const garderFile = () => memoire.ecrire('file', file);
  const etat = () => { const n = Object.keys(file).length; surEtat({ attente: n, refus, enVol }); };
  function armer(ms) { if (arme) return; arme = minuteur(() => { arme = null; envoyer(); }, ms); }

  function poserDans(d, table, ligne) { const l = d[table] ||= [], k = l.findIndex((x) => cleDe(table, x) === cleDe(table, ligne)); if (k < 0) l.push(ligne); else l[k] = { ...l[k], ...ligne }; }
  const sansSupprimes = (d) => { for (const t of ['vitrine_textes', 'vitrine_photos']) d[t] = (d[t] || []).filter((x) => !x.supprime_le); return d; };
  function poser(table, ligne) { if (D) { poserDans(D, table, ligne); memoire.ecrire('cache', D); } file[cleDe(table, ligne)] = { table, ligne, n: (file[cleDe(table, ligne)]?.n || 0) + 1 }; garderFile(); refus = null; etat(); armer(500); }

  async function envoyer() {
    if (enVol || !Object.keys(file).length) return; enVol = true; etat();
    try {
      for (const table of ORDRE) {
        const l = Object.entries(file).filter(([, v]) => v.table === table); if (!l.length) continue;
        /* une ligne à la fois si le lot est refusé : une seule mauvaise ligne ne bloque pas les autres */
        try { await nuage.ecrire(table, l.map(([, v]) => v.ligne)); ecrits++; l.forEach(([k, v]) => { if (file[k]?.n === v.n) delete file[k]; }); }
        catch (e) {
          if (!e.statut || e.statut >= 500 || e.statut === 429 || e.session === false || l.length === 1) { if (e.statut && e.statut < 500 && e.statut !== 429) { e.definitif = true; e.cles = l.map(([k]) => k); } throw e; }
          for (const [k, v] of l) { try { await nuage.ecrire(table, [v.ligne]); ecrits++; if (file[k]?.n === v.n) delete file[k]; } catch (x) { if (!x.statut || x.statut >= 500) throw x; refus = { message: x.message, cle: k }; file[k].refuse = true; } }
        }
        garderFile();
      }
      attente = 0;
    } catch (e) {
      if (e.definitif) { refus = { message: e.message, cle: e.cles[0] }; e.cles.forEach((k) => { if (file[k]) file[k].refuse = true; }); }
      attente = Math.min(attente + 1, 5);
    }
    enVol = false; garderFile(); etat();
    if (Object.values(file).some((v) => !v.refuse)) armer([500, 2000, 5000, 15000, 30000, 60000][attente]);
  }

  /* lecture complète ; ce qui attend encore d'être envoyé l'emporte sur la base */
  async function relire(essai = 0) {
    const avant = ecrits;
    const sinon = (p) => p.catch((e) => { if (e.statut === 404) return []; throw e; });
    const [videos, posts, textes, photos, reglages, relies, envois] = await Promise.all([
      nuage.lire('vitrine_videos?select=*&order=cree_le.desc&limit=1000'), nuage.lire('vitrine_posts?select=*&order=cree_le.desc&limit=1000'), nuage.lire('vitrine_textes?select=*&supprime_le=is.null&order=rang'),
      nuage.lire('vitrine_photos?select=*&supprime_le=is.null&order=cree_le.desc'), nuage.lire('vitrine_reglages?select=cle,valeur'),
      sinon(nuage.lire('vitrine_relies?select=reseau,identifiant,nom,image,souci,a_refaire_le')), sinon(nuage.lire('vitrine_envois?select=post_id,reseau,etat,lien,erreur,avis,publie_le&order=maj_le.desc&limit=1000'))]);
    /* un envoi a fini pendant la lecture : ce qui vient d'être lu date peut-être d'avant, on relit */
    if (ecrits !== avant && essai < 3) return relire(essai + 1);
    D = { vitrine_videos: videos, vitrine_posts: posts, vitrine_textes: textes, vitrine_photos: photos, vitrine_reglages: reglages, vitrine_relies: relies, vitrine_envois: envois };
    for (const { table, ligne } of Object.values(file)) poserDans(D, table, ligne);
    sansSupprimes(D);
    memoire.ecrire('cache', D); surLecture(D); return D;
  }
  return { poser, envoyer, relire, cache: () => (D ? sansSupprimes(D) : null), enAttente: () => Object.keys(file).length, reessayer() { Object.values(file).forEach((v) => { delete v.refuse; }); refus = null; attente = 0; envoyer(); }, oublier() { file = {}; D = null; garderFile(); memoire.ecrire('cache', null); } };
}
