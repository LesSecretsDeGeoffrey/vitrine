/* Nuage : connexion par code, session, base et fichiers Supabase. Repris de maison-sud/page/nuage.js. Aucune bibliothèque ;
   fetch, horloge, mémoire et envoi de fichier sont injectés pour les tests. */
export function creerNuage({ url, cle, compte, seau = 'vitrine', fetch: f = globalThis.fetch.bind(globalThis), memoire, horloge = () => Date.now(), XHR = globalThis.XMLHttpRequest }) {
  /* le service de fichiers répond 400 et met le vrai code dans le message (403 connexion expirée, 413 trop lourd) */
  const vraiStatut = (s, t) => { if (s !== 400) return s; try { return +JSON.parse(t).statusCode || s; } catch { return s; } };
  const enTetes = { apikey: cle, 'Content-Type': 'application/json' };
  const traduire = (j) => {
    const m = (j && (j.error_code || j.msg || j.error_description || j.message)) || '';
    if (/invalid_credentials|invalid login/i.test(m)) return 'Ce code ne correspond pas';
    if (/rate|too many/i.test(m)) return 'Trop d’essais, attends une minute';
    return m ? `Connexion refusée (${m})` : 'Connexion impossible';
  };
  async function jeton(corps) {
    const r = await f(`${url}/auth/v1/token?grant_type=${corps.refresh_token ? 'refresh_token' : 'password'}`, { method: 'POST', headers: enTetes, body: JSON.stringify(corps) });
    let j = null; try { j = await r.json(); } catch (e) { j = null; }
    if (!r.ok) { const e = new Error(traduire(j)); e.statut = r.status; throw e; }
    return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: horloge() + (j.expires_in || 3600) * 1000, uid: j.user?.id };
  }
  /* un seul renouvellement à la fois : deux demandes avec le même jeton de renouvellement se gêneraient */
  let enCours = null;
  function session() {
    const s = memoire.lire(); if (!s) return Promise.resolve(null);
    if (s.expires_at - horloge() > 60000) return Promise.resolve(s);
    enCours ||= (async () => {
      try { const n = await jeton({ refresh_token: s.refresh_token }); n.uid ||= s.uid; memoire.ecrire(n); return n; }
      catch (e) { if (e.statut && e.statut < 500 && e.statut !== 429) memoire.ecrire(null); return null; }
      finally { enCours = null; }
    })();
    return enCours;
  }
  const sansSession = () => { const e = new Error('Pas de session'); e.session = false; return e; };
  async function requete(methode, chemin, o = {}, deuxieme = false) {
    const s = await session(); if (!s) throw sansSession();
    const r = await f(`${url}${chemin}`, { method: methode, headers: { ...enTetes, Authorization: `Bearer ${s.access_token}`, ...(o.prefer ? { Prefer: o.prefer } : {}) }, ...(o.corps !== undefined ? { body: JSON.stringify(o.corps) } : {}) });
    if (r.status === 401 && !deuxieme) { const c = memoire.lire(); if (c) memoire.ecrire({ ...c, expires_at: 0 }); return requete(methode, chemin, o, true); }
    if (!r.ok) { let t = ''; try { t = await r.text(); } catch (e) { t = ''; } const e = new Error(`${chemin.split('?')[0]} : HTTP ${r.status} ${t.slice(0, 200)}`); e.statut = chemin.startsWith('/storage/') ? vraiStatut(r.status, t) : r.status; throw e; }
    return r;
  }
  return {
    connecte: () => !!memoire.lire(), deconnecter() { memoire.ecrire(null); }, uid: () => memoire.lire()?.uid,
    async connecter(code) {
      try { const s = await jeton({ email: compte, password: code }); memoire.ecrire(s); return s; }
      catch (e) { if (!e.statut) throw new Error('Pas de réseau : réessaie dans un instant'); throw e; }
    },
    lire: async (chemin) => (await requete('GET', `/rest/v1/${chemin}`)).json(),
    ecrire: async (table, lignes) => { await requete('POST', `/rest/v1/${table}`, { corps: lignes, prefer: 'resolution=merge-duplicates,return=minimal' }); },
    effacer: async (chemin) => { await requete('DELETE', `/rest/v1/${chemin}`, { prefer: 'return=minimal' }); },
    appeler: async (nom) => (await requete('POST', `/rest/v1/rpc/${nom}`, { corps: {} })).json(),
    /* une fonction du serveur ; l'erreur porte la phrase à montrer */
    fonction: async (nom, corps) => {
      const s = await session(); if (!s) throw sansSession();
      let r; try { r = await f(`${url}/functions/v1/${nom}`, { method: 'POST', headers: { ...enTetes, Authorization: `Bearer ${s.access_token}` }, body: JSON.stringify(corps) }); } catch (e) { throw new Error('Le serveur n’a pas répondu, réessaie dans un instant'); }
      let j = null; try { j = await r.json(); } catch (e) { j = null; }
      if (!r.ok) { const e = new Error(j?.dit || (r.status === 404 ? 'La liaison n’est pas encore en service' : 'Le serveur n’a pas répondu')); e.statut = r.status; throw e; }
      return j;
    },
    effacerFichiers: async (chemins) => { if (chemins.length) await requete('DELETE', `/storage/v1/object/${seau}`, { corps: { prefixes: chemins } }); },
    adresse: (chemin) => (chemin ? `${url}/storage/v1/object/public/${seau}/${chemin}` : null),
    /* envoi d'un fichier avec sa progression ; rejouable (x-upsert) */
    async televerser(chemin, blob, { type = blob.type, progres = () => {}, signal } = {}) {
      const envoi = async () => {
        const s = await session(); if (!s) throw sansSession();
        return new Promise((ok, ko) => {
          const x = new XHR(); x.open('POST', `${url}/storage/v1/object/${seau}/${chemin}`);
          x.setRequestHeader('apikey', cle); x.setRequestHeader('Authorization', `Bearer ${s.access_token}`); x.setRequestHeader('Content-Type', type); x.setRequestHeader('x-upsert', 'true'); x.setRequestHeader('cache-control', 'max-age=31536000');
          x.upload.onprogress = (e) => { if (e.lengthComputable) progres(e.loaded / e.total); };
          x.onload = () => { if (x.status >= 200 && x.status < 300) ok(); else { const e = new Error(`Envoi refusé : HTTP ${x.status} ${String(x.responseText || '').slice(0, 160)}`); e.statut = vraiStatut(x.status, x.responseText); ko(e); } };
          x.onerror = () => ko(new Error('Pas de réseau')); x.onabort = () => ko(new Error('Arrêté'));
          signal?.addEventListener('abort', () => x.abort(), { once: true }); x.send(blob);
        });
      };
      try { await envoi(); }
      catch (e) { if (e.statut !== 401 && e.statut !== 403) throw e; const c = memoire.lire(); if (c) memoire.ecrire({ ...c, expires_at: 0 }); await envoi(); }
    },
  };
}
