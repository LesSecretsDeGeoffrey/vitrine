/* Convoi : une vidéo à la fois, réduite puis enregistrée en ligne. Reprend tout seul au retour. */
export function creerConvoi({ coffre, televerser, ouvrier, surVideo, surFait, minuteur = (f, ms) => setTimeout(f, ms) }) {
  const file = [], echecs = new Map(); let actif = null, essais = 0;
  const trouver = (id) => (actif?.id === id ? actif : file.find((x) => x.id === id));
  function ajouter(id, devant) { const la = file.findIndex((x) => x.id === id); if (la > 0 && devant) file.unshift(file.splice(la, 1)[0]); if (trouver(id)) return; file[devant ? 'unshift' : 'push']({ id, etape: 'attente', part: 0 }); surVideo(id); suivre(); }
  function retirer(id) { echecs.delete(id); const k = file.findIndex((x) => x.id === id); if (k >= 0) file.splice(k, 1); if (actif?.id === id) { actif.arret = true; actif.couper?.(); } }
  async function suivre() {
    if (actif || !file.length) return; const x = file.shift(); actif = x;
    try {
      const f = await coffre.lire(x.id); if (!f) throw Object.assign(new Error('Le fichier n’est plus sur ce Mac : dépose la vidéo à nouveau'), { definitif: true });
      let r = await coffre.lire(`${x.id}:reduite`);
      if (!r) {
        x.etape = 'reduction'; x.part = 0; surVideo(x.id);
        r = await new Promise((ok, ko) => { const o = ouvrier(f, (m) => { if (m.part !== undefined) { x.part = m.part; surVideo(x.id); } else if (m.fini) ok({ blob: m.blob, secondes: m.secondes, largeur: m.largeur, hauteur: m.hauteur }); else ko(Object.assign(new Error(m.erreur), { definitif: true })); }); x.couper = () => { o.arreter(); ko(new Error('Arrêté')); }; });
        await coffre.poser(`${x.id}:reduite`, r);
      }
      if (x.arret) throw new Error('Arrêté');
      x.etape = 'envoi'; x.part = 0; surVideo(x.id); const c = new AbortController(); x.couper = () => c.abort();
      const chemin = await televerser(x.id, r.blob, { signal: c.signal, progres: (p) => { x.part = p; surVideo(x.id); } });
      actif = null; essais = 0; await coffre.effacer(`${x.id}:reduite`); await surFait(x.id, { chemin, octets: r.blob.size }); surVideo(x.id);
    } catch (e) {
      actif = null;
      if (!x.arret) {
        if (e.definitif || (e.statut >= 400 && e.statut < 500 && e.statut !== 401 && e.statut !== 429)) { echecs.set(x.id, e.message); surVideo(x.id); }
        else { x.etape = 'attente'; x.part = 0; file.unshift(x); surVideo(x.id); essais = Math.min(essais + 1, 5); minuteur(suivre, [1000, 3000, 8000, 20000, 60000][essais - 1]); return; }
      }
    }
    suivre();
  }
  return { ajouter, retirer, etat: (id) => { const e = echecs.get(id); if (e) return { erreur: e }; const x = trouver(id); return x ? { etape: x.etape, part: x.part } : null; }, relancer(id) { echecs.delete(id); ajouter(id); }, occupe: () => !!actif || file.length > 0 };
}
