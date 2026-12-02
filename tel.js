/* La page iPhone : les rappels TikTok. Copier la légende, envoyer la vidéo à TikTok, dire que c'est publié. Rien d'autre. */
import { CONFIG } from './config.js?v=c790864828';
import { creerNuage } from './nuage.js?v=c790864828';
import { aFaire, quandDit } from './telregles.js?v=c790864828';

const $ = (s, z = document) => z.querySelector(s), M = $('#m'), ech = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const garde = { lire: (k) => { try { return JSON.parse(localStorage.getItem(`vitrine-${k}`)); } catch { return null; } }, ecrire: (k, v) => { try { v === null ? localStorage.removeItem(`vitrine-${k}`) : localStorage.setItem(`vitrine-${k}`, JSON.stringify(v)); } catch { /* mémoire pleine */ } } };
const N = creerNuage({ ...CONFIG, memoire: { lire: () => garde.lire('tel-session'), ecrire: (v) => garde.ecrire('tel-session', v) } }), serveur = (c) => N.fonction('vitrine-relier', c);
const appel = new URLSearchParams(location.hash.slice(1)); let vise = appel.get('p'), D = { posts: [], videos: new Map(), envois: new Map(), relie: null }, fichiers = new Map(), fin = null;
function dire(t) { const z = $('#msg'); z.textContent = t; z.classList.add('la'); clearTimeout(fin); fin = setTimeout(() => z.classList.remove('la'), 3600); }

/* ---------- entrée ---------- */
function porte(t = '') {
  M.innerHTML = `<div class="carte"><form><input type="text" name="username" autocomplete="username" value="Vitrine" hidden><input type="password" id="code" placeholder="Ton code" autocomplete="current-password" aria-label="Ton code"><button class="plein">Entrer</button><p id="dit" style="margin-top:12px">${ech(t)}</p></form></div>`;
  $('form').onsubmit = async (e) => { e.preventDefault(); const b = $('button', M); if (!$('#code').value) return; b.disabled = true; $('#dit').textContent = ''; try { await N.connecter($('#code').value); await charger(); } catch (x) { $('#dit').textContent = x.message; b.disabled = false; } };
}
/* ---------- lecture ---------- */
async function charger() {
  const depuis = new Date(Date.now() - 3 * 864e5).toISOString();
  const [posts, videos, envois, relies] = await Promise.all([
    N.lire(`vitrine_posts?select=id,titre,legende,propre,couverture,quand,video_id,reseaux,brouillon&supprime_le=is.null&brouillon=is.false&quand=gte.${depuis}&order=quand&limit=100`), N.lire('vitrine_videos?select=id,chemin,image,mini,secondes&limit=1000'),
    N.lire('vitrine_envois?select=post_id,reseau,etat,erreur,publie_le&reseau=eq.tiktok&order=maj_le.desc&limit=200'), N.lire('vitrine_relies?select=reseau,souci&reseau=eq.tiktok')]);
  D = { posts, videos: new Map(videos.map((v) => [v.id, v])), envois: new Map(envois.map((e) => [e.post_id, e])), relie: relies[0] || null }; dessiner();
}
async function relire() { if (!N.connecte()) return porte(); try { $('#etat').textContent = ''; await charger(); } catch (e) { if (e.session === false) porte('Ta connexion a expiré, retape ton code'); else $('#etat').textContent = 'Hors ligne'; } }

/* ---------- rappels ---------- */
const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, iphone = /iPhone|iPad/.test(navigator.userAgent);
async function abonnement() { if (!('serviceWorker' in navigator) || !('PushManager' in self)) return null; const r = await navigator.serviceWorker.ready; return r.pushManager.getSubscription(); }
async function activer(b) {
  b.disabled = true;
  try {
    const p = await Notification.requestPermission(); if (p !== 'granted') throw new Error('Les notifications sont refusées : autorise Vitrine dans Réglages, Notifications');
    const { cle } = await serveur({ action: 'rappel-cle' }), r = await navigator.serviceWorker.ready; let a = await r.pushManager.getSubscription(); if (a) await a.unsubscribe().catch(() => {});
    a = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(cle.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) });
    await serveur({ action: 'rappel-abonner', abonnement: a.toJSON() }); garde.ecrire('rappels', 1); await serveur({ action: 'rappel-essai' }); dire('Rappels activés, un essai arrive'); await charger();
  } catch (e) { dire(e.message); b.disabled = false; }
}
async function carteRappels() {
  const z = $('#rappels'); if (!z) return;
  if (!installee() && iphone) { z.innerHTML = '<div class="carte"><p>Pour recevoir les rappels, mets Vitrine sur ton écran d’accueil</p><ol class="etapes"><li>Touche le bouton Partager de Safari</li><li>Choisis « Sur l’écran d’accueil »</li><li>Ouvre Vitrine depuis l’écran d’accueil et tape ton code</li></ol></div>'; return; }
  if (!('Notification' in self) || !('PushManager' in self)) { z.innerHTML = '<div class="carte"><p>Ce navigateur ne reçoit pas les rappels</p></div>'; return; }
  const a = await abonnement().catch(() => null), bon = a && Notification.permission === 'granted' && garde.lire('rappels') && D.relie && !D.relie.souci;
  z.innerHTML = bon ? '<div class="carte"><p>Les rappels arrivent sur cet iPhone</p><button id="essai">Envoyer un essai</button></div>' : '<div class="carte"><p>À l’heure de chaque post TikTok, une notification t’amène ici avec la vidéo et la légende prêtes</p><button class="plein" id="activer">Activer les rappels</button></div>';
  if ($('#activer')) $('#activer').onclick = (e) => activer(e.currentTarget);
  if ($('#essai')) $('#essai').onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { await serveur({ action: 'rappel-essai' }); dire('Essai envoyé'); } catch (x) { dire(x.message); } b.disabled = false; };
}
/* ---------- un post ---------- */
const image = (p) => { const v = D.videos.get(p.video_id), c = p.couverture?.mini || v?.mini || v?.image; return c ? N.adresse(c) : ''; }, texte = (p) => p.propre?.tiktok ?? p.legende ?? '';
function carte(p) {
  const e = D.envois.get(p.id), fait = e?.etat === 'publie';
  return `<div class="carte" data-p="${ech(p.id)}"><div class="haut"><img src="${ech(image(p))}" alt=""><span><b>${ech(p.titre || 'Vidéo')}</b><small class="${fait ? 'ok' : ''}">${fait ? 'Publié sur TikTok' : ech(quandDit(new Date(p.quand)))}</small></span></div>${fait ? '' : `${texte(p) ? `<div class="legende">${ech(texte(p))}</div>` : ''}<ol>${texte(p) ? `<li><button data-g="copier">1. Copier la légende</button></li>` : ''}<li><button class="plein" data-g="envoyer" disabled>Vidéo en préparation<i></i></button><small>Choisis TikTok, ou « Enregistrer la vidéo » puis ouvre TikTok</small></li>${p.couverture?.chemin ? '<li><button data-g="couv">Enregistrer la couverture</button></li>' : ''}<li><button data-g="fini">3. C’est publié</button></li></ol>`}</div>`;
}
async function preparer(p, b) {
  const v = D.videos.get(p.video_id), barre = $('i', b); if (!v?.chemin) { b.textContent = 'La vidéo n’est plus en ligne'; return; }
  try {
    if (!fichiers.has(p.id)) fichiers.set(p.id, (async () => {
      const r = await fetch(N.adresse(v.chemin)); if (!r.ok) throw new Error('Vidéo introuvable'); const total = +r.headers.get('content-length') || 0, l = r.body.getReader(), bouts = []; let n = 0;
      for (;;) { const { done, value } = await l.read(); if (done) break; bouts.push(value); n += value.length; if (total && barre?.isConnected) barre.style.width = `${Math.min(100, (n / total) * 100)}%`; }
      return new File(bouts, `${(p.titre || 'video').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'video'}.mp4`, { type: 'video/mp4' });
    })());
    const f = await fichiers.get(p.id); if (!b.isConnected) return;
    if (!navigator.canShare?.({ files: [f] })) { b.textContent = 'Enregistrer la vidéo'; b.disabled = false; b.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); }; return; }
    b.textContent = '2. Envoyer la vidéo à TikTok'; b.disabled = false; b.onclick = async () => { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') dire('Le partage ne s’est pas ouvert, réessaie'); } };
  } catch (e) { fichiers.delete(p.id); if (b.isConnected) { b.disabled = false; b.textContent = 'Réessayer de préparer la vidéo'; b.onclick = () => { b.disabled = true; b.innerHTML = 'Vidéo en préparation<i></i>'; preparer(p, b); }; } }
}
async function copier(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }
function brancher(p) {
  const z = M.querySelector(`[data-p="${CSS.escape(p.id)}"]`); if (!z) return; const g = (n) => z.querySelector(`[data-g="${n}"]`);
  if (g('copier')) g('copier').onclick = async (e) => { const b = e.currentTarget; if (await copier(texte(p))) { b.textContent = 'Légende copiée'; b.classList.add('fait'); } else dire('Maintiens le doigt sur la légende pour la copier'); };
  if (g('couv')) g('couv').onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { const r = await fetch(N.adresse(p.couverture.chemin)), f = new File([await r.blob()], 'couverture.jpg', { type: 'image/jpeg' }); b.disabled = false; await navigator.share({ files: [f] }); } catch (x) { b.disabled = false; if (x.name !== 'AbortError') dire('Réessaie dans un instant'); } };
  if (g('fini')) g('fini').onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { await serveur({ action: 'envoi', post: p.id, reseau: 'tiktok', faire: 'sorti' }); fichiers.delete(p.id); dire('Noté, publié sur TikTok'); await charger(); } catch (x) { dire(x.message); b.disabled = false; } };
  if (g('envoyer')) preparer(p, g('envoyer'));
}
function dessiner() {
  const { maintenant: l, bientot } = aFaire(D.posts, D.envois, new Date(), vise);
  M.innerHTML = `${l.length ? `<h2>${l.some((p) => D.envois.get(p.id)?.etat !== 'publie') ? 'À publier sur TikTok' : 'C’est fait'}</h2>${l.map(carte).join('')}` : '<h2>Rien à publier</h2><div class="carte"><p>Le prochain rappel arrivera ici, avec la vidéo et la légende prêtes</p></div>'}${bientot.length ? `<h2>Bientôt</h2><div class="carte">${bientot.map((p) => `<div class="ligne"><img src="${ech(image(p))}" alt=""><span><b>${ech(p.titre || 'Vidéo')}</b><small>${ech(quandDit(new Date(p.quand)))}</small></span></div>`).join('')}</div>` : ''}<h2>Rappels</h2><div id="rappels"></div>`;
  l.forEach(brancher); carteRappels(); if (vise) M.querySelector(`[data-p="${CSS.escape(vise)}"]`)?.scrollIntoView({ block: 'start' });
}
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js?v=c790864828').catch(() => {}); navigator.serviceWorker.addEventListener('message', (e) => { const q = new URLSearchParams(String(e.data?.ouvrir || '').split('#')[1] || ''); if (q.get('p')) vise = q.get('p'); relire(); }); }
addEventListener('hashchange', () => { vise = new URLSearchParams(location.hash.slice(1)).get('p') || vise; relire(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && N.connecte() && !document.querySelector('#code')) relire(); });
relire();
