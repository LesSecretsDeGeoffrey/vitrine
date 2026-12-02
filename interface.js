/* Écran de Vitrine : calendrier, réserve, listes, éditeur, couvertures, réglages. Les règles sont dans logique.js,
   les données dans atelier.js. Issu de la maquette 3 validée le 02/12/2026. */
import { RES, NOMS, LIM, JOURS, JL, MOIS, MC, dx2, heure, iso, jour0, plusJ, rangJ, lundi, memeJ, duree, minute, borne, quandDit, mo, trop, statut, etatReseau, verifs, blocage, fige } from './logique.js?v=035d7083eb';
import { calme, R, B, V, anime, stoppe, poserSeg } from './mouvement.js?v=035d7083eb';
import { creerAtelier } from './atelier.js?v=035d7083eb';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ICO = {
  instagram: '<path fill-rule="evenodd" d="M8 2.500h8A5.500 5.500 0 0 1 21.500 8v8a5.500 5.500 0 0 1-5.500 5.500H8A5.500 5.500 0 0 1 2.500 16V8A5.500 5.500 0 0 1 8 2.500zm0 2A3.500 3.500 0 0 0 4.500 8v8A3.500 3.500 0 0 0 8 19.500h8a3.500 3.500 0 0 0 3.500-3.500V8A3.500 3.500 0 0 0 16 4.500zm4 3a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9zm0 2a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zm4.900-3.300a1.100 1.100 0 1 1 0 2.200 1.100 1.100 0 0 1 0-2.200z"/>',
  facebook: '<path d="M14.100 21.800v-8.500h2.900l.500-3.500h-3.400V7.600c0-1 .400-1.800 1.900-1.800h1.700V2.700c-.400-.100-1.500-.200-2.700-.200-2.700 0-4.500 1.600-4.500 4.600v2.700H7.300v3.500h3.200v8.500z"/>',
  tiktok: '<path d="M16.400 2.500c.300 2.300 1.700 3.900 4.100 4.100v3.300c-1.500.100-2.900-.300-4.100-1.100v6.300c0 4.200-3 6.500-6.200 6.500-3.500 0-6.100-2.800-6.100-6 0-3.700 3.100-6.500 7-5.900v3.400c-2-.500-3.500.900-3.500 2.500 0 1.600 1.200 2.700 2.600 2.700 1.700 0 2.800-1.300 2.800-3.100V2.500z"/>',
  youtube: '<path fill-rule="evenodd" d="M6 4.600h12a4.200 4.200 0 0 1 4.200 4.200v6.400a4.200 4.200 0 0 1-4.200 4.200H6a4.200 4.200 0 0 1-4.200-4.200V8.800A4.200 4.200 0 0 1 6 4.600zm4 4.100v6.600l5.700-3.300z"/>',
};
const net = (n, c = '') => `<svg class="net ${c}" viewBox="0 0 24 24" role="img" aria-label="${RES[n]}">${ICO[n]}</svg>`;
const ic = (d) => `<svg class="ic" viewBox="0 0 20 20">${d}</svg>`;
const COCHE = ic('<path d="M4.500 10.500l3.700 3.700 7.300-8"/>'), ALERTE = ic('<path d="M10 3.200l7.500 13.300h-15zM10 8.200v3.800M10 14.300h.01"/>');
const ech = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const copie = (p) => ({ ...p, reseaux: { ...p.reseaux }, propre: { ...p.propre }, opt: { ...p.opt }, couv: p.couv ? { ...p.couv } : null });
const VIDE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

function flip(agir, forces = new Map(), r = R) {
  const av = new Map();
  [blocs, puces, vignettes].forEach((m) => m.forEach((el, id) => { if (el.offsetParent !== null) av.set(el, el.getBoundingClientRect()); }));
  agir();
  [blocs, puces, vignettes].forEach((m) => m.forEach((el, id) => {
    if (el.offsetParent === null || el.classList.contains('cache')) return;
    const f = forces.get(id), a = f || av.get(el);
    stoppe(el);
    if (!a) { if (av.size) anime(el, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], V); return; }
    const b = el.getBoundingClientRect(), x = a.left - b.left, y = a.top - b.top;
    if (Math.abs(x) + Math.abs(y) < 0.6) return;
    el.style.zIndex = f ? 9 : '';
    anime(el, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], f ? B : r).onfinish = () => { el.style.zIndex = ''; };
  }));
}
/* ---------- données ---------- */
const A = creerAtelier({ surDonnees: () => { if (entre) rafraichir(); }, surVideo: (id) => majVideo(id), surEtat: () => majSauve() });
const relies = { has: (n) => A.relies.has(n), get size() { return A.relies.size; } }, soucis = { get: (n) => A.relies.get(n)?.souci }, ctx = () => ({ maintenant: new Date(), relies, soucis, envois: A.envois }), parti = (p) => fige(p, ctx());
const vivants = () => [...A.posts.values()].filter((p) => !p.supprimeLe), trouve = (id) => A.posts.get(id);
const SANS = { secondes: 0, largeur: 1080, hauteur: 1920, octetsOrigine: 0, octets: 0, etat: 'a_envoyer', nom: '' }, vid = (p) => { const v = A.videos.get(p.video); return v || SANS; };
const image = (p) => A.adresse(p.couv?.chemin || vid(p).image) || VIDE, mini = (p) => A.adresse(p.couv?.mini || vid(p).mini) || VIDE;
const st = (p) => statut(p, ctx()), publie = (p) => st(p) === 'publie', cacheF = (p) => !NOMS.some((n) => p.reseaux[n] && filtres.has(n));
const etat = (p, n) => etatReseau(p, n, ctx()), souci = (p) => A.etatVideo(p.video)?.erreur || null, rate = (p) => ['echec', 'verifier'].includes(st(p)) || (!!souci(p) && !!p.quand);
let semaine = lundi(new Date()), vue = 'semaine', entre = false; const filtres = new Set(NOMS);
function rafraichir() { if (tenu) return; dessiner(); if (b) { majPastille(); remplirVerifs(); } }
/* annuler : chaque geste sait se défaire, Cmd Z ou le bouton du message */
const gestes = [];
function faire(texte, agir, defaire) { agir(); gestes.push(defaire); if (texte) dire(texte, true); }
function annuler() { const g = gestes.pop(); if (!g) { dire('Rien à annuler'); return; } flip(() => { g(); dessiner(); }); }
function changer(p, modifs, texte) { const av = {}; Object.keys(modifs).forEach((k) => { av[k] = p[k]; }); faire(texte, () => { Object.assign(p, modifs); A.noter(p); dessiner(); }, () => { Object.assign(p, av); A.noter(p); }); }

/* ---------- calendrier, semaine ---------- */
const H0 = 7, blocs = new Map(), puces = new Map(), vignettes = new Map();
const grille = $('#grille'), defile = $('#defile');
grille.innerHTML = `<div class="heures">${Array.from({ length: 16 }, (_, k) => `<span style="top:calc(var(--h)*${k + 1})">${H0 + 1 + k}:00</span>`).join('')}</div>${JOURS.map((_, k) => `<div class="col" data-k="${k}"><div class="creneau"></div></div>`).join('')}<div class="ligne" hidden></div>`;
const cols = $$('.col', grille), ligne = $('.ligne', grille);
/* barre de progression de la réduction et de l'envoi, sur le bloc ou la vignette */
function avancement(el, p) { const c = A.etatVideo(p.video), z = $('.progres', el), on = !!c?.etape && c.etape !== 'attente'; if (!z) return; z.hidden = !on; if (on) z.style.transform = `scaleX(${((c.etape === 'envoi' ? 0.5 + c.part / 2 : c.part / 2) || 0.01).toFixed(3)})`; }
let aMaj = null;
function majVideo(id) {
  if (!entre) return; if (!aMaj) { aMaj = new Set(); requestAnimationFrame(() => { const l = aMaj; aMaj = null; vivants().filter((p) => l.has(p.video)).forEach((p) => { const z = blocs.get(p.id), v = vignettes.get(p.id); if (z) remplirBloc(z, p); if (v) { avancement(v, p); v.classList.toggle('souci', !!souci(p)); } if (b && b.video === p.video) { remplirVerifs(); if (ch && !ch.film && vid(b).film) { ch.film = A.adresse(vid(b).film); const f = $('#c-film'); if (f) f.style.backgroundImage = `url("${ch.film}")`; } } }); majSauve(); }); } aMaj.add(id);
}
function blocVide() { const el = document.createElement('div'); el.className = 'bloc'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.innerHTML = '<img alt="" draggable="false" decoding="async"><span class="t"><span class="l1"><b></b><span class="l3"></span></span><span class="l2"></span></span><i class="progres" hidden></i>'; return el; }
function remplirBloc(el, p) {
  const im = $('img', el), s = mini(p); if (im.getAttribute('src') !== s) im.src = s;
  const e = st(p), ko = rate(p);
  el.classList.toggle('publie', e === 'publie'); el.classList.toggle('rate', ko); el.classList.toggle('brouillon', e === 'brouillon'); el.classList.toggle('passe', e === 'passe' && !ko); el.classList.toggle('filtre', cacheF(p));
  $('.l1 b', el).innerHTML = `${p.quand ? heure(p.quand) : ''}${ko ? ALERTE : e === 'publie' ? COCHE : ''}`;
  $('.l2', el).textContent = p.titre || 'Sans nom';
  $('.l3', el).innerHTML = NOMS.filter((n) => p.reseaux[n]).map((n) => net(n, etat(p, n)[0] === 'rate' ? 'rate' : '')).join('');
  el.setAttribute('aria-label', `${p.titre}${p.quand ? `, ${quandDit(p.quand)}` : ''}${e === 'brouillon' ? ', brouillon' : e === 'passe' ? ', heure passée' : ''}`); avancement(el, p);
}
const mn = (d) => d.getHours() * 60 + d.getMinutes();
function voies(l) {
  let k = 0; const r = new Map();
  while (k < l.length) {
    const grp = [l[k]]; let fin = mn(l[k].quand) + 57, j = k + 1;
    while (j < l.length && mn(l[j].quand) < fin) { grp.push(l[j]); fin = Math.max(fin, mn(l[j].quand) + 57); j++; }
    const v = []; grp.forEach((p) => { let i = v.findIndex((f) => f <= mn(p.quand)); if (i < 0) i = v.push(0) - 1; v[i] = mn(p.quand) + 57; r.set(p.id, [i, 0]); });
    grp.forEach((p) => { r.get(p.id)[1] = v.length; }); k = j;
  }
  return r;
}
function dessinerSemaine() {
  const auj = new Date(); let vus = new Set();
  $('#jours').innerHTML = `<span></span>${JOURS.map((j, k) => { const d = plusJ(semaine, k); return `<span class="${memeJ(d, auj) ? 'auj' : ''}">${j} <b>${d.getDate()}</b></span>`; }).join('')}`;
  cols.forEach((c, k) => {
    const d = plusJ(semaine, k), l = vivants().filter((p) => p.quand && memeJ(p.quand, d)).sort((a, b) => a.quand - b.quand), vo = voies(l);
    c.classList.toggle('passe', d < jour0(auj));
    l.forEach((p) => {
      vus.add(p.id); let el = blocs.get(p.id);
      if (!el) { el = blocVide(); blocs.set(p.id, el); prise(el, p.id, 'bloc'); }
      remplirBloc(el, p); if (el.parentNode !== c) c.append(el);
      const [i, n] = vo.get(p.id); el.classList.toggle('etroit', c.clientWidth / n < 150);
      el.style.top = `${borne(mn(p.quand) - H0 * 60, 0, 964)}px`; el.style.left = `calc(4px + (100% - 8px)*${i / n})`; el.style.width = `calc((100% - 8px)/${n} - ${n > 1 ? 2 : 0}px)`;
    });
  });
  blocs.forEach((el, id) => { if (!vus.has(id)) { el.remove(); blocs.delete(id); } });
  chaleur(); ligneH();
}
let momentsDe = null;
function chaleur() {
  const M = A.reglage.lire('moments'), n = M ? momentsDe : null; $('#moments').hidden = !M || vue !== 'semaine'; $('#moments').innerHTML = `${n ? net(n) : ''}Meilleurs moments`; $('#moments').classList.toggle('allume', !!n);
    cols.forEach((c, k) => {
    let z = $('.chaleur', c); if (!z) { z = document.createElement('div'); z.className = 'chaleur'; c.prepend(z); }
    if (!n || !M?.[n]) { z.style.background = 'none'; z.dataset.pic = ''; return; }
    const j = M[n][k], st = []; for (let h = H0; h < 24; h++) { const a = Math.max(0, (j[h] / Math.max(...j) - 0.76) / 0.24) * 0.8; st.push(`rgb(var(--chaud) / ${a.toFixed(3)}) ${(h - H0) * 60 + 1}px ${(h - H0 + 1) * 60}px`); }
    z.style.background = `linear-gradient(${st.join(',')})`; const pic = j.indexOf(Math.max(...j)); z.style.setProperty('--pic', `${(pic - H0) * 60}px`); z.dataset.pic = `${pic} h, le pic`;
  });
}
$('#moments').onclick = (e) => { const z = e.currentTarget.getBoundingClientRect(); ouvrirMenu([...NOMS.map((n) => [`Audience ${RES[n]}`, () => { momentsDe = n; chaleur(); }]), '-', ['Masquer', () => { momentsDe = null; chaleur(); }]], z.left, z.bottom + 6); };
function ligneH() { const d = new Date(), ici = memeJ(lundi(d), semaine), y = mn(d) - H0 * 60; ligne.hidden = !ici || y < 0; ligne.style.top = `${y}px`; ligne.dataset.h = heure(d); $$('.heures span', grille).forEach((x, k) => { x.style.opacity = ici && Math.abs((k + 1) * 60 - y) < 17 ? 0 : 1; }); }

/* ---------- mois ---------- */
function dessinerMois() {
  const ref = plusJ(semaine, 3), m = ref.getMonth(), prem = lundi(new Date(ref.getFullYear(), m, 1)); let n = 0;
  while (n < 42 && !(n >= 28 && plusJ(prem, n).getMonth() !== m)) n += 7;
  $('#jours-mois').innerHTML = JOURS.map((j) => `<span>${j}</span>`).join('');
  const cases = $('#cases'), vus = new Set();
  while (cases.children.length < n) { const d = document.createElement('div'); d.className = 'case'; d.innerHTML = '<b></b>'; cases.append(d); }
  while (cases.children.length > n) cases.lastChild.remove();
  [...cases.children].forEach((c, k) => {
    const d = plusJ(prem, k); c.dataset.d = iso(d); $('b', c).textContent = d.getDate(); c.classList.toggle('hors', d.getMonth() !== m); c.classList.toggle('auj', memeJ(d, new Date()));
    vivants().filter((p) => p.quand && memeJ(p.quand, d)).sort((a, b) => a.quand - b.quand).forEach((p) => {
      vus.add(p.id); let el = puces.get(p.id);
      if (!el) { el = document.createElement('div'); el.className = 'puce'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.innerHTML = '<img alt="" draggable="false"><b></b><span></span>'; puces.set(p.id, el); prise(el, p.id, 'puce'); }
      const im = $('img', el); if (im.getAttribute('src') !== mini(p)) im.src = mini(p);
      $('b', el).textContent = heure(p.quand); $('span', el).textContent = p.titre; el.classList.toggle('publie', publie(p)); el.classList.toggle('rate', rate(p)); el.classList.toggle('brouillon', st(p) === 'brouillon'); el.classList.toggle('passe', st(p) === 'passe' && !rate(p)); el.classList.toggle('filtre', cacheF(p)); c.append(el);
    });
  });
  puces.forEach((el, id) => { if (!vus.has(id)) { el.remove(); puces.delete(id); } });
}

/* ---------- listes ---------- */
const ETATS = { sort: 'Sort en ce moment', iphone: 'À publier sur TikTok', reserve: 'En réserve', brouillon: 'Brouillon', programme: 'Programmé', passe: 'Heure passée', publie: 'Publié', partiel: 'En partie publié', echec: 'Échec', verifier: 'À vérifier' };
function rangee(p) {
  return `<button class="ligne-post ${cacheF(p) ? 'filtre' : ''}" data-id="${p.id}"><b>${heure(p.quand)}</b><img src="${mini(p)}" alt=""><span class="d"><b>${ech(p.titre || 'Sans nom')}</b><span>${ech(p.legende.split('\n')[0] || 'Pas encore de légende')}</span></span><span class="etats"><span class="nets">${NOMS.filter((n) => p.reseaux[n]).map((n) => net(n, etat(p, n)[0] === 'rate' ? 'rate' : '')).join('')}</span><em class="${rate(p) ? 'rate' : st(p) === 'programme' ? 'accent' : ['passe', 'iphone'].includes(st(p)) ? 'ambre' : ''}">${souci(p) ? 'Vidéo pas en ligne' : ETATS[st(p)]}</em></span></button>`;
}
function dessinerListe(el, l, vide) {
  let j = '', h = '';
  l.forEach((p) => { const k = iso(p.quand); if (k !== j) { j = k; const d = jour0(p.quand), n = Math.round((d - jour0(new Date())) / 864e5); h += `<h2>${n === 0 ? 'Aujourd’hui' : n === 1 ? 'Demain' : n === -1 ? 'Hier' : `${JL[rangJ(d)][0].toUpperCase()}${JL[rangJ(d)].slice(1)}`}<small>${d.getDate()} ${MOIS[d.getMonth()]}</small></h2>`; } h += rangee(p); });
  el.innerHTML = h || `<p class="vide" style="padding:40px 4px">${vide}</p>`;
}
['#v-liste', '#v-publies'].forEach((s) => { $(s).addEventListener('click', (e) => { const b = e.target.closest('.ligne-post'); if (b?.dataset.id) ouvrir(b.dataset.id, $('img', b)); }); $(s).addEventListener('contextmenu', (e) => { const b = e.target.closest('.ligne-post'); if (b) { e.preventDefault(); menuPost(b.dataset.id, e.clientX, e.clientY); } }); });

function dessinerSupprimes() {
  const l = [...A.posts.values()].filter((p) => p.supprimeLe).sort((a, c) => c.supprimeLe - a.supprimeLe); if (!l.length) return; const z = document.createElement('div'); z.className = 'suppr';
  z.innerHTML = `<h2>Supprimés<small>gardés 30 jours</small></h2>${l.map((p) => `<div class="ligne-post"><b></b><img src="${mini(p)}" alt=""><span class="d"><b>${ech(p.titre || 'Sans nom')}</b><span>${p.quand ? `Était prévu ${quandDit(p.quand)}` : 'Venait de la réserve'}</span></span><button class="btn" data-r="${p.id}">Restaurer</button></div>`).join('')}`;
  $$('[data-r]', z).forEach((x) => { x.onclick = (e) => { e.stopPropagation(); const p = trouve(x.dataset.r), perdu = p.quand && trop(p.quand); changer(p, { supprimeLe: null, ...(perdu ? { quand: null, brouillon: true } : {}) }, p.quand && !perdu ? `Restauré ${quandDit(p.quand)}` : 'Restauré dans la réserve'); }; });
  $('#v-liste').append(z);
}

/* ---------- réserve, comptes, barre ---------- */
function dessinerReserve() {
  const l = vivants().filter((p) => !p.quand), stock = $('#stock'), vus = new Set();
  l.forEach((p) => {
    vus.add(p.id); let el = vignettes.get(p.id);
    if (!el) {
      el = document.createElement('div'); el.className = 'vignette'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.innerHTML = '<span></span><i class="progres" hidden></i>'; vignettes.set(p.id, el); prise(el, p.id, 'vignette');
      el.addEventListener('pointermove', (e) => { const q = trouve(p.id), film = q && A.adresse(vid(q).film); if (!film || e.buttons) return; const r = el.getBoundingClientRect(), k = borne(Math.floor(((e.clientX - r.left) / r.width) * 12), 0, 11); el.style.backgroundImage = `url("${film}")`; el.style.backgroundSize = '1200% 100%'; el.style.backgroundPosition = `${(k / 11) * 100}% 0`; });
      el.addEventListener('pointerleave', () => fond(el, trouve(p.id)));
    }
    fond(el, p); $('span', el).textContent = minute(vid(p).secondes); el.setAttribute('aria-label', `${p.titre}, en réserve`); el.title = souci(p) || p.titre; el.classList.toggle('souci', !!souci(p)); avancement(el, p); if (el.parentNode !== stock) stock.append(el);
  });
  vignettes.forEach((el, id) => { if (!vus.has(id)) { el.remove(); vignettes.delete(id); } });
  $('#reserve h2 b').textContent = l.length || ''; $('#reserve .vide').textContent = l.length ? 'Glisse une vidéo sur le calendrier' : 'Dépose ici tes vidéos prêtes';
}
function fond(el, p) { if (!p) return; el.style.backgroundImage = `url("${mini(p)}")`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; }
function dessinerComptes() {
  $('#comptes').innerHTML = NOMS.map((n) => `<button class="compte ${relies.has(n) ? 'relie' : ''} ${filtres.has(n) ? '' : 'off'}" data-n="${n}" aria-pressed="${filtres.has(n)}" title="${relies.has(n) ? `${RES[n]}. Afficher ou masquer` : `Relier ${RES[n]}`}">${net(n)}${soucis.get(n) ? '<i></i>' : ''}</button>`).join('');
  const loin = NOMS.filter((n) => !relies.has(n)); const mal = NOMS.filter((n) => soucis.get(n)); $('#note-comptes').innerHTML = mal.length ? `<b>${mal.map((n) => RES[n]).join(' et ')} : connexion expirée.</b> <u>Relier</u>` : loin.length === NOMS.length ? 'Aucun compte relié, rien ne part. <u>Relier un compte</u>' : loin.length ? `Pas encore relié : ${loin.map((n) => RES[n]).join(', ')}` : '';
}
$('#note-comptes').onclick = () => aller('reglages');
$('#comptes').addEventListener('click', (e) => { const x = e.target.closest('.compte'); if (!x) return; const n = x.dataset.n; if (!relies.has(n)) { aller('reglages'); return; } filtres.has(n) ? filtres.delete(n) : filtres.add(n); if (!filtres.size) NOMS.forEach((k) => filtres.add(k)); dessiner(); });
/* où en est l'enregistrement */
function majSauve() {
  const el = $('#sauve'), e = A.etat(), c = A.avance(), n = e.attente, hors = !navigator.onLine; let t = 'Tout est enregistré', k = '';
  if (e.refus) { t = 'Un changement n’est pas passé. Réessayer'; k = 'refus'; }
  else if (hors) { t = n ? `Hors ligne, ${n} changement${n > 1 ? 's' : ''} en attente` : 'Hors ligne'; k = 'attend'; }
  else if (c) { t = `${c.etape === 'reduction' ? 'Réduction' : 'Envoi'} d’une vidéo, ${Math.round(c.part * 100)} %`; k = 'attend'; }
  else if (n || e.petits) { t = 'Enregistrement'; k = 'attend'; }
  el.className = `sauve ${k}`; const z = $('span', el); if (z.textContent !== t) z.textContent = t; el.title = e.refus?.message || '';
  if (vue === 'reglages' && $('#r-place')) majPlace();
}
$('#sauve').onclick = () => { if (A.etat().refus || A.etat().attente) A.reessayer(); };
addEventListener('online', () => { A.reessayer(); majSauve(); }); addEventListener('offline', majSauve);
function prochainPost() {
  const s = vivants().filter((p) => p.quand && !p.brouillon && p.quand > new Date()).sort((a, b) => a.quand - b.quand)[0], el = $('#prochain');
  if (!s) { el.hidden = true; return; } el.hidden = false; el.dataset.id = s.id;
  const m = Math.max(1, Math.round((s.quand - new Date()) / 6e4)), j = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), t = j ? `${j} j ${h} h` : h ? `${h} h ${dx2(m % 60)}` : `${m} min`;
  el.innerHTML = `<img src="${mini(s)}" alt=""><span><b>Dans ${t}</b><small>${ech(s.titre)}</small></span>`;
}
function dessiner() {
  const f = plusJ(semaine, 6), ref = plusJ(semaine, 3);
  $('#titre').textContent = vue === 'mois' ? `${MOIS[ref.getMonth()][0].toUpperCase()}${MOIS[ref.getMonth()].slice(1)} ${ref.getFullYear()}` : VUES[vue] ? VUES[vue] : `${semaine.getDate()}${semaine.getMonth() === f.getMonth() ? '' : ` ${MC[semaine.getMonth()]}`} au ${f.getDate()} ${MOIS[f.getMonth()]}`;
  const cal = vue === 'semaine' || vue === 'mois'; $('#navdate').hidden = !cal; $('#seg').hidden = !cal; $('#reserve').hidden = !cal; $('#moments').hidden = vue !== 'semaine' || !A.reglage.lire('moments'); document.body.dataset.vue = vue;
  $$('#nav button').forEach((x) => x.setAttribute('aria-current', x.dataset.v === vue || (x.dataset.v === 'semaine' && vue === 'mois')));
  $$('#seg button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === vue));
  const tous = vivants(), av = tous.filter((p) => p.quand && !publie(p)).sort((a, c) => a.quand - c.quand), ap = tous.filter(publie).sort((a, c) => c.quand - a.quand);
  $('#nav [data-v=liste] b').textContent = av.length || ''; $('#nav [data-v=publies] b').textContent = ap.length || '';
  if (vue === 'semaine') dessinerSemaine(); if (vue === 'mois') dessinerMois();
  if (vue === 'liste') { dessinerListe($('#v-liste'), av, 'Rien de programmé. Pose une vidéo de la réserve sur le calendrier'); dessinerSupprimes(); } if (vue === 'publies') dessinerListe($('#v-publies'), ap, 'Rien n’est encore sorti par Vitrine'); if (vue === 'reglages' && !$('#v-reglages').contains(document.activeElement)) dessinerReglages();
  dessinerReserve(); dessinerComptes(); prochainPost(); majSauve(); if (vue === 'reglages') $('#prochain').hidden = true;
}
const VUES = { liste: 'File d’attente', publies: 'Publiés', reglages: 'Réglages' };
function aller(v) {
  if (v === vue) return; const sens = vue === 'semaine' && v === 'mois' ? 1.015 : 0.985; vue = v;
  $$('.vue').forEach((x) => { x.hidden = x.id !== `v-${v}`; }); dessiner(); poserSeg($('#seg'));
  anime($(`#v-${v}`), [{ opacity: 0, transform: `scale(${sens})` }, { opacity: 1, transform: 'none' }], V);
}
function decale(s) {
  if (vue !== 'semaine' && vue !== 'mois') return;
  if (vue === 'mois') { const r = plusJ(semaine, 3); semaine = lundi(new Date(r.getFullYear(), r.getMonth() + s, 1)); if (plusJ(semaine, 3).getMonth() !== (r.getMonth() + s + 12) % 12) semaine = plusJ(semaine, 7); } else semaine = plusJ(semaine, 7 * s);
  dessiner(); const el = vue === 'mois' ? $('#cases') : grille; stoppe(el);
  anime(el, [{ opacity: 0, transform: `translateX(${s * 36}px)` }, { opacity: 1, transform: 'none' }], R);
}
$('#avant').onclick = () => decale(-1); $('#apres').onclick = () => decale(1);
$('#auj').onclick = () => { const l = lundi(new Date()), s = Math.sign(l - semaine); if (s) { semaine = plusJ(l, vue === 'mois' ? 0 : -7 * s); if (vue === 'mois') { semaine = l; dessiner(); } else decale(s); } };
$('#nav').onclick = (e) => { const x = e.target.closest('button'); if (x) aller(x.dataset.v); };
$('#seg').onclick = (e) => { const x = e.target.closest('button'); if (x) aller(x.dataset.v); };
$('#prochain').onclick = () => ouvrir($('#prochain').dataset.id, $('#prochain img'));
$('#cases').addEventListener('dblclick', (e) => { const c = e.target.closest('.case'); if (!c || e.target.closest('.puce')) return; const [a, m, j] = c.dataset.d.split('-').map(Number); semaine = lundi(new Date(a, m - 1, j)); aller('semaine'); });

/* ---------- glisser un post ---------- */
let tenu = null;
function cible(x, y, p, dy) {
  const rr = $('#reserve').getBoundingClientRect();
  if (x >= rr.left && x <= rr.right && y >= rr.top && y <= rr.bottom) return { reserve: true };
  if (vue === 'semaine') {
    const z = defile.getBoundingClientRect(); if (x < z.left || x > z.right || y < z.top - 30 || y > z.bottom + 30) return null;
    const k = cols.findIndex((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x < r.right; }); if (k < 0) return null;
    const m = borne(Math.round((y - dy - cols[k].getBoundingClientRect().top) / 15) * 15 + H0 * 60, H0 * 60, 23 * 60 + 45), d = plusJ(semaine, k);
    return { col: cols[k], d: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m) };
  }
  if (vue === 'mois') { const c = document.elementsFromPoint(x, y).find((n) => n.classList?.contains('case')); if (!c) return null; const [a, m, j] = c.dataset.d.split('-').map(Number), q = p?.quand; return { cas: c, d: new Date(a, m - 1, j, q ? q.getHours() : 18, q ? q.getMinutes() : 45) }; }
  return null;
}
const fantome = document.createElement('div'); fantome.className = 'fantome';
function montrerCible(c) {
  $('#reserve').classList.toggle('visee', !!c?.reserve); $$('.case.visee').forEach((x) => x !== c?.cas && x.classList.remove('visee')); c?.cas?.classList.add('visee');
  if (!c?.col) { fantome.remove(); return; }
  if (fantome.parentNode !== c.col) c.col.append(fantome);
  fantome.style.top = `${mn(c.d) - H0 * 60}px`; const t = trop(c.d) ? 'Déjà passé' : heure(c.d); if (fantome.textContent !== t) fantome.textContent = t;
}
function prise(el, id, sorte) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button || tenu) return; const r = el.getBoundingClientRect();
    tenu = { id, el, sorte, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, r, parti: false }; el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!tenu || tenu.el !== el) return; tenu.x = e.clientX; tenu.y = e.clientY;
    if (tenu.parti) return; const p = trouve(id);
    if (Math.hypot(e.clientX - tenu.x0, e.clientY - tenu.y0) < 5 || parti(p)) return;
    tenu.parti = true; const w = sorte === 'bloc' ? tenu.r.width : 156, v = blocVide(); remplirBloc(v, p); v.classList.add('vol'); v.classList.remove('brouillon', 'filtre'); v.style.width = `${w}px`;
    if (sorte !== 'bloc') { tenu.ox = 24; tenu.oy = 28; if (!p.quand) $('.l1 b', v).textContent = duree(vid(p).secondes); }
    tenu.vol = v; document.body.append(v); el.classList.add('cache'); anime(v, [{ scale: 1 }, { scale: 1.035 }], V, { fill: 'forwards' }); requestAnimationFrame(suivre);
  });
  const fin = (e) => {
    if (!tenu || tenu.el !== el) return; const t = tenu; tenu = null;
    if (!t.parti) { if (e.type === 'pointerup') ouvrir(id, sorte === 'vignette' ? el : $('img', el)); return; }
    const p = trouve(id), c = e.type === 'pointerup' ? cible(t.x, t.y, p, t.oy) : null, rv = t.vol.getBoundingClientRect(); t.vol.remove(); el.classList.remove('cache'); montrerCible(null);
    const f = new Map([[id, rv]]);
    if (!c || (c.d && trop(c.d)) || (c.reserve && !p.quand) || (c.d && p.quand && +c.d === +p.quand)) { if (c?.d && trop(c.d)) dire('Cette heure est déjà passée'); flip(() => dessiner(), f); return; }
    if (c.reserve) { flip(() => changer(p, { quand: null, brouillon: true }, `${p.titre} remis en réserve`), f); return; }
    flip(() => changer(p, { quand: c.d }, p.quand ? `Déplacé à ${quandDit(c.d)}` : `Posé ${quandDit(c.d)}, en brouillon`), f);
  };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrir(id, sorte === 'vignette' ? el : $('img', el)); } if (e.key === 'Backspace' || e.key === 'Delete') supprimer(id); });
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); menuPost(id, e.clientX, e.clientY); });
}
function suivre() {
  if (!tenu?.parti) return; const t = tenu;
  t.vol.style.transform = `translate3d(${t.x - t.ox}px,${t.y - t.oy}px,0)`;
  if (vue === 'semaine') { const z = defile.getBoundingClientRect(); if (t.x > z.left) { if (t.y < z.top + 44) defile.scrollTop -= (z.top + 44 - t.y) * 0.22; else if (t.y > z.bottom - 44) defile.scrollTop += (t.y - z.bottom + 44) * 0.22; } }
  montrerCible(cible(t.x, t.y, trouve(t.id), t.oy)); requestAnimationFrame(suivre);
}
/* survol d'un créneau vide */
cols.forEach((c, k) => {
  const cr = $('.creneau', c); let d = null;
  c.addEventListener('pointermove', (e) => {
    if (tenu || e.target !== c) { cr.classList.remove('vu'); d = null; return; }
    const m = borne(Math.floor((e.clientY - c.getBoundingClientRect().top) / 30) * 30 + H0 * 60, H0 * 60, 23 * 60 + 30), j = plusJ(semaine, k); d = new Date(j.getFullYear(), j.getMonth(), j.getDate(), 0, m);
    if (trop(d)) { cr.classList.remove('vu'); d = null; return; }
    cr.style.top = `${m - H0 * 60}px`; cr.textContent = `+ ${heure(d)}`; cr.classList.add('vu');
  });
  c.addEventListener('pointerleave', () => cr.classList.remove('vu'));
  c.addEventListener('click', (e) => { if (e.target !== c || !d) return; menuCreneau(d, e.clientX, e.clientY); });
});

/* ---------- menu ---------- */
const menu = $('#menu');
function ouvrirMenu(lignes, x, y) {
  menu.innerHTML = lignes.map((l, k) => (l === '-' ? '<hr>' : `<button role="menuitem" data-k="${k}">${ech(l[0])}</button>`)).join('');
  menu.onclick = (e) => { const z = e.target.closest('button'); if (!z) return; fermerMenu(); lignes[+z.dataset.k][1](); };
  const w = menu.offsetWidth, h = menu.offsetHeight, gx = x + w > innerWidth - 10, gy = y + h > innerHeight - 10;
  menu.style.left = `${gx ? x - w : x}px`; menu.style.top = `${gy ? y - h : y}px`; menu.style.transformOrigin = `${gx ? '100%' : '0'} ${gy ? '100%' : '0'}`; menu.style.visibility = 'visible'; stoppe(menu);
  anime(menu, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], V);
}
function fermerMenu() { if (menu.style.visibility !== 'visible') return; const a = anime(menu, [{ opacity: 1 }, { opacity: 0 }], V, { duration: 120 }); a.onfinish = () => { menu.style.visibility = 'hidden'; }; }
addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu')) fermerMenu(); }, true);
function menuPost(id, x, y) {
  const p = trouve(id), pub = parti(p), l = [['Ouvrir', () => ouvrir(id)], [pub ? 'Republier plus tard' : 'Dupliquer', () => dupliquer(id)]]; if (souci(p)) l.push(['Réessayer l’envoi de la vidéo', () => { A.relancer(p.video); dessiner(); }]);
  if (!pub) { if (p.quand) l.push(['Remettre en réserve', () => flip(() => changer(p, { quand: null, brouillon: true }, 'Remis en réserve'))]); l.push('-', ['Supprimer', () => supprimer(id)]); }
  ouvrirMenu(l, x, y);
}
function menuCreneau(d, x, y) {
  const l = [[`Choisir une vidéo pour ${heure(d)}`, () => choisir(d)]], s = vivants().filter((p) => !p.quand).slice(0, 5);
  if (s.length) l.push('-', ...s.map((p) => [p.titre || 'Sans nom', () => flip(() => changer(p, { quand: d }, `Posé ${quandDit(d)}, en brouillon`))]));
  ouvrirMenu(l, x, y);
}
function supprimer(id) { const p = trouve(id); if (!p || parti(p)) return; flip(() => changer(p, { supprimeLe: new Date() }, 'Post supprimé')); }
function meilleurMoment() {
  const n = NOMS.find((x) => b?.reseaux[x]) || 'instagram', M = A.reglage.lire('moments')?.[n]; if (!M) return null;
  for (let k = 0; k < 8; k++) { const d = plusJ(jour0(new Date()), k), j = M[rangJ(d)], h = j.indexOf(Math.max(...j)), t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h); if (!trop(t) && !vivants().some((p) => p.quand && +p.quand === +t)) return t; } return null;
}
function creneauLibre(j) { const d = new Date(j.getFullYear(), j.getMonth(), j.getDate(), 18, 45); while (trop(d) || vivants().some((p) => p.quand && +p.quand === +d)) d.setHours(d.getHours() + 1); return d; }
function dupliquer(id) { const q = { ...copie(trouve(id)), id: crypto.randomUUID(), quand: null, brouillon: true, supprimeLe: null }; flip(() => faire('Copie placée dans la réserve', () => { A.posts.set(q.id, q); A.noter(q); dessiner(); }, () => { q.supprimeLe = new Date(); A.noter(q); })); }

/* ---------- éditeur ---------- */
const feuille = $('#feuille'), voile = $('#voile'); let b = null, base = null, onglet = 'tout', source = null, avion = null, modif = false, ferme = null;
function elDe(id) { const e = vue === 'semaine' ? blocs.get(id) : vue === 'mois' ? puces.get(id) : $(`.ligne-post[data-id="${id}"]`); return vignettes.get(id) || (e && (e.tagName === 'IMG' ? e : $('img', e))); }
function ouvrir(id, depuis) {
  base = trouve(id); if (!base || b) return; b = copie(base); onglet = 'tout'; modif = false; source = id; fermerMenu();
  clearTimeout(ferme); construire();
  const ecran = $('.ecran', feuille), a = (depuis || elDe(id))?.getBoundingClientRect(), z = ecran.getBoundingClientRect();
  feuille.style.visibility = voile.style.visibility = 'visible'; stoppe(feuille); stoppe(voile);
  anime(voile, [{ opacity: 0 }, { opacity: 1 }], R, { fill: 'forwards' }); anime(feuille, [{ opacity: 0, transform: 'scale(.97) translateY(10px)' }, { opacity: 1, transform: 'none' }], R);
  if (a && a.width && a.top > -200 && a.top < innerHeight && !calme.matches) voler(image(b), a, z, ecran, () => lourd()); else setTimeout(lourd, R.d);
}
function voler(src, a, z, cache, apres) {
  avion?.remove(); const im = new Image(); avion = im; im.src = src; im.alt = '';
  im.style.cssText = `position:fixed;z-index:70;left:${z.left}px;top:${z.top}px;width:${z.width}px;height:${z.height}px;object-fit:cover;border-radius:22px;transform-origin:0 0;pointer-events:none;will-change:transform`;
  document.body.append(im); if (cache) cache.style.visibility = 'hidden';
  const s = a.width / z.width;
  anime(im, [{ transform: `translate(${a.left - z.left}px,${a.top - z.top}px) scale(${s},${a.height / z.height})` }, { transform: 'none' }], R).onfinish = () => { if (cache) cache.style.visibility = ''; im.remove(); if (avion === im) avion = null; apres?.(); };
}
/* la vidéo n'est chargée qu'une fois la feuille posée : c'est ce qui figeait la première maquette */
function lourd() { if (!b) return; const v = $('.ecran video', feuille); const id = b.video; if (v && !v.src) A.source(id).then((u) => { if (u && v.isConnected && !v.src && b?.video === id) v.src = u; }); const film = A.adresse(vid(b).film); if (film) { const f = new Image(); f.src = film; f.decode?.().catch(() => {}); lourd.film = f; } }
function fermer(sansGarder) {
  if (!b) return;
  if ($('.page.choix', feuille) && !sansGarder) { quitterChoix(); return; }
  const gard = modif && !sansGarder, ecran = $('.ecran', feuille), z = ecran?.getBoundingClientRect(), img = image(b), id = source;
  if (gard) garder(base.brouillon || !b.quand || !!blocage(b, vid(b)));
  b = null; stoppe(feuille); const d = { duration: 200, easing: 'cubic-bezier(.3,0,.4,1)', fill: 'forwards' };
  feuille.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.975) translateY(8px)' }], d); voile.animate([{ opacity: 1 }, { opacity: 0 }], d);
  const c = elDe(id), r = c?.getBoundingClientRect();
  if (z && r && r.width && !calme.matches && r.top > 40 && r.top < innerHeight) { c.style.opacity = 0; voler(img, z, r, null, () => { c.style.opacity = ''; }); if (avion) avion.style.borderRadius = '7px'; }
  ferme = setTimeout(() => { if (!b) { feuille.style.visibility = voile.style.visibility = 'hidden'; feuille.innerHTML = ''; stoppe(feuille); stoppe(voile); } }, 230);
}
function garder(brouillon) {
  const p = base, av = copie(p), ap = { ...copie(b), brouillon, supprimeLe: p.supprimeLe }; modif = false;
  flip(() => faire(null, () => { Object.assign(p, ap); A.noter(p); if (p.quand && vue === 'semaine' && !memeJ(lundi(p.quand), semaine)) semaine = lundi(p.quand); dessiner(); }, () => { Object.assign(p, av); A.noter(p); }));
}
const RAIL = { coeur: 'M10 16.500S3.700 12.700 3.700 8.200A3.500 3.500 0 0 1 10 6a3.500 3.500 0 0 1 6.300 2.200c0 4.500-6.300 8.300-6.300 8.300z', bulle: 'M3.500 10a6.500 6.500 0 1 1 2.900 5.400L3.500 16.500l.8-3A6.400 6.400 0 0 1 3.500 10z', envoi: 'M16.500 3.500L8 12M16.500 3.500l-4.900 13L8 12 3.500 8.400z', signet: 'M5.500 3.500h9v13L10 13.300l-4.500 3.200z', pouce: 'M6 9v7.500H3.500V9zm0 0l3.300-5.700c1.200 0 2 .9 2 2.100v2.400h4a1.300 1.300 0 0 1 1.300 1.500l-1.100 5.800a1.700 1.700 0 0 1-1.700 1.400H6' };
const rail = (...k) => `<span class="rail">${k.map((x) => ic(`<path d="${RAIL[x]}"/>`)).join('')}</span>`;
function habillage() {
  const t = ech(b.propre[onglet] ?? b.legende), m = { instagram: ['lessecretsdegeoffrey', t, ['coeur', 'bulle', 'envoi']], tiktok: ['@lessecretsdegeoffrey', t, ['coeur', 'bulle', 'signet', 'envoi']], facebook: ['Les Secrets De Geoffrey', t, ['pouce', 'bulle', 'envoi']], youtube: ['Les Secrets De Geoffrey', ech(b.ytTitre), ['pouce', 'bulle', 'envoi']] }[onglet];
  return m ? `<div class="habillage"><span class="mots"><b>${m[0]}</b>${m[1]}</span>${rail(...m[2])}</div>` : '';
}
function construire() {
  const pub = parti(b);
  feuille.innerHTML = `<header><input id="e-titre" maxlength="300" aria-label="Nom du post" value="${ech(b.titre)}"><span id="e-past"></span><button class="rond" id="e-x" aria-label="Fermer">${ic('<path d="M5 5l10 10M15 5L5 15"/>')}</button></header>
  <div class="scene"><div class="page edit">
    <div class="g"><div class="seg" id="e-ong"><i></i><button data-o="tout">Vidéo</button>${NOMS.map((n) => `<button data-o="${n}" aria-label="Aperçu ${RES[n]}" title="Aperçu ${RES[n]}">${net(n)}</button>`).join('')}</div>
      <div class="ecran"><img src="${image(b)}" alt=""><video muted loop playsinline preload="auto" crossorigin="anonymous"></video><button class="lect" aria-label="Lire ou mettre en pause"><span><svg viewBox="0 0 20 20"><path d="M5 3.500v13l11-6.500z"/></svg></span></button><div id="e-hab"></div></div>
      <button class="couv" id="e-couv" ${pub ? 'disabled' : ''}><img src="${mini(b)}" alt=""><span><b>Couverture</b><small></small></span>${pub ? '' : '<em>Choisir</em>'}</button></div>
    <div class="m" id="e-m"></div><div class="d" id="e-d"></div>
  </div></div><footer id="e-pied"></footer>`;
  $('#e-titre').oninput = (e) => { b.titre = e.target.value; modif = true; };
  $('#e-x').onclick = () => fermer(); $('#e-couv').onclick = entrerChoix;
  $('#e-ong').onclick = (e) => { const x = e.target.closest('button'); if (!x || x.disabled) return; onglet = x.dataset.o; majOnglets(); remplirMilieu(); };
  const v = $('.ecran video', feuille), l = $('.lect', feuille);
  l.onclick = async () => { lourd(); if (!v.src && !(await A.source(b.video))) { dire('La vidéo n’est pas encore en ligne : ouvre Vitrine sur le Mac où tu l’as déposée'); return; } if (v.paused) { v.play().catch(() => {}); v.classList.add('vu'); l.classList.add('joue'); } else { v.pause(); l.classList.remove('joue'); } };
  majOnglets(true); remplirMilieu(); remplirDroite(); remplirPied(); majCouv();
}
function majOnglets(net0) {
  if (onglet !== 'tout' && !b.reseaux[onglet]) onglet = 'tout';
  $$('#e-ong button').forEach((x) => { x.setAttribute('aria-pressed', x.dataset.o === onglet); x.disabled = x.dataset.o !== 'tout' && !b.reseaux[x.dataset.o]; });
  poserSeg($('#e-ong'), net0); $('#e-hab').innerHTML = habillage();
}
function majCouv() { const im = $('#e-couv img'); if (!im) return; if (im.getAttribute('src') !== mini(b)) im.src = mini(b); $('.ecran img', feuille).src = image(b); $('#e-couv small').textContent = !b.couv ? 'Pas encore choisie' : b.couv.mode === 'photo' ? 'Ta photo' : `Image à ${b.couv.t.toFixed(1).replace('.', ',')} s`; }
const TAGS0 = ['#patisserie', '#patisseriemaison', '#recette', '#gourmandise', '#faitmaison'];
const tags = () => { const t = A.reglage.lire('tags'); return Array.isArray(t) ? t : TAGS0; }, textes = () => [...A.textes.values()].sort((x, y) => x.rang - y.rang);
function remplirMilieu() {
  const pub = parti(b), n = onglet, propre = n !== 'tout' && b.propre[n] !== undefined, max = n === 'tout' ? Math.min(...NOMS.filter((x) => b.reseaux[x]).map((x) => LIM[x])) : LIM[n], z = $('#e-m');
  const opt = { instagram: [['fil', 'Aussi dans le fil du profil', 'Sinon, seulement dans l’onglet Réels']], tiktok: [['commentaires', 'Commentaires'], ['duos', 'Duos'], ['collages', 'Collages'], ['promo', 'Contenu promotionnel', 'TikTok affichera la mention']] }[n] || [];
  z.innerHTML = `${n === 'youtube' ? `<div class="groupe"><p class="lib">Titre YouTube<small id="e-ytn"></small></p><input class="champ" id="e-yt" style="height:42px;font-size:14px" maxlength="100" value="${ech(b.ytTitre)}" ${pub ? 'readonly' : ''}></div>` : ''}
  <div class="groupe"><p class="lib">${n === 'tout' ? 'Légende pour tous les réseaux' : `Légende ${RES[n]}`}<small id="e-n"></small></p><textarea class="leg" id="e-leg" maxlength="63206" placeholder="Écris ta légende" aria-label="Légende" ${pub ? 'readonly' : ''}>${ech(propre ? b.propre[n] : b.legende)}</textarea>
  ${pub ? '' : `<div class="puces">${tags().map((t) => `<button data-t="${ech(t)}">${ech(t)}</button>`).join('')}<button class="plus" id="e-textes">Textes enregistrés</button></div>`}
  ${!pub && propre ? '<button class="lien" id="e-commune">Reprendre la légende commune</button>' : ''}${!pub && n !== 'tout' && !propre ? '<p class="note">Écris ici pour donner à ce réseau sa propre légende. Sinon, il garde la commune</p>' : ''}${n === 'tout' && Object.keys(b.propre).length ? `<p class="note">${Object.keys(b.propre).map((x) => RES[x]).join(' et ')} garde sa propre légende</p>` : ''}</div>
  ${opt.length ? `<div class="groupe"><p class="lib">Réglages ${RES[n]}</p>${opt.map(([k, t, s]) => `<div class="option"><span>${t}${s ? `<small>${s}</small>` : ''}</span><button class="bascule" role="switch" aria-label="${t}" aria-checked="${b.opt[k]}" data-k="${k}" ${pub ? 'disabled' : ''}><i></i></button></div>`).join('')}</div>` : ''}`;
  if (n === 'instagram' || n === 'youtube' || n === 'facebook') z.insertAdjacentHTML('beforeend', `<div class="groupe"><p class="lib">Premier commentaire<small>posté juste après</small></p><input class="champ" id="e-com" placeholder="Facultatif" value="${ech(b.opt.com || '')}" ${pub ? 'readonly' : ''}></div>${n === 'instagram' ? `<div class="groupe"><p class="lib">Collaborateur</p><input class="champ" id="e-collab" placeholder="@compte" value="${ech(b.opt.collab || '')}" ${pub ? 'readonly' : ''}></div>` : ''}`);
  const ta = $('#e-leg'), cpt = () => { const el = $('#e-n'); el.textContent = `${ta.value.length.toLocaleString('fr-FR')} sur ${max.toLocaleString('fr-FR')}`; el.className = ta.value.length > max ? 'trop' : ''; };
  const ecrit = () => { if (n === 'tout') b.legende = ta.value; else b.propre[n] = ta.value; modif = true; cpt(); $('#e-hab').innerHTML = habillage(); remplirVerifs(); };
  cpt(); ta.oninput = ecrit;
  $$('.puces button[data-t]', z).forEach((x) => { x.onclick = () => { if (ta.value.includes(x.dataset.t)) return; ta.value = `${ta.value.trimEnd()}${/#\S+$/.test(ta.value.trimEnd()) ? ' ' : ta.value.trim() ? '\n\n' : ''}${x.dataset.t}`; ecrit(); }; });
  if ($('#e-textes')) $('#e-textes').onclick = (e) => { const q = e.currentTarget.getBoundingClientRect(); ouvrirMenu([...textes().map((t) => [t.titre, () => { ta.value = `${ta.value.trimEnd()}${ta.value.trim() ? '\n\n' : ''}${t.texte}`; ecrit(); }]), ...(textes().length ? ['-'] : []), ['Garder cette légende comme texte', () => { if (!ta.value.trim()) { dire('La légende est vide'); return; } A.texte.poser({ titre: ta.value.trim().split('\n')[0].slice(0, 40), texte: ta.value.trim().slice(0, 5000), rang: textes().length }); dire('Texte gardé, à renommer dans Réglages'); }]], q.left, q.bottom + 6); };
  if ($('#e-com')) $('#e-com').oninput = (e) => { b.opt.com = e.target.value; modif = true; };
  if ($('#e-collab')) $('#e-collab').oninput = (e) => { b.opt.collab = e.target.value; modif = true; };
  if ($('#e-commune')) $('#e-commune').onclick = () => { delete b.propre[n]; modif = true; remplirMilieu(); $('#e-hab').innerHTML = habillage(); };
  $$('.bascule', z).forEach((x) => { x.onclick = () => { b.opt[x.dataset.k] = !b.opt[x.dataset.k]; modif = true; x.setAttribute('aria-checked', b.opt[x.dataset.k]); }; });
  if ($('#e-yt')) { const y = $('#e-yt'), c = () => { $('#e-ytn').textContent = `${y.value.length} sur 100`; }; c(); y.oninput = () => { b.ytTitre = y.value; modif = true; c(); $('#e-hab').innerHTML = habillage(); }; }
}
/* sous un réseau : voir le post, réessayer, dire qu'il est bien sorti */
function suites(n) {
  const e = A.envois.get(`${source}:${n}`); if (!e) return ''; const l = [];
  if (e.etat === 'publie' && /^https:\/\//.test(e.lien || '')) l.push(`<a class="lien" href="${ech(e.lien)}" target="_blank" rel="noopener">Voir</a>`);
  if (e.etat === 'en_cours' && n === 'tiktok') l.push(`<button class="lien" data-faire="sorti" data-r="${n}">C’est publié</button>`);
  if (e.etat === 'echec' || e.etat === 'a_verifier') l.push(`<button class="lien" data-faire="reessayer" data-r="${n}">Réessayer</button>`); if (e.etat === 'a_verifier') l.push(`<button class="lien" data-faire="sorti" data-r="${n}">${n === 'tiktok' ? 'C’est publié' : 'Il est bien sorti'}</button>`);
  return `${e.avis && e.etat === 'publie' ? `<small class="ambre">${ech(e.avis)}</small>` : ''}${l.length ? `<span class="suites">${l.join('')}</span>` : ''}`;
}
function remplirDroite() {
  const pub = parti(b), z = $('#e-d'); if (!z) return;
  z.innerHTML = `<div class="groupe"><p class="lib">Où</p>${NOMS.map((n) => { const [c, t] = etat(b, n); return `<div class="res ${b.reseaux[n] ? '' : 'off'}">${net(n)}<span><b>${RES[n]}</b><small class="${c}">${ech(t)}</small>${suites(n)}</span>${pub ? '' : `<button class="bascule" role="switch" aria-label="Publier sur ${RES[n]}" aria-checked="${b.reseaux[n]}" data-n="${n}"><i></i></button>`}</div>`; }).join('')}</div>
  ${pub ? '' : `<div class="groupe"><p class="lib">Quand</p><div class="quand"><input class="champ" type="date" id="e-date" aria-label="Jour" min="${iso(new Date())}" value="${b.quand ? iso(b.quand) : ''}"><input class="champ" type="time" id="e-heure" aria-label="Heure" value="${b.quand ? heure(b.quand) : ''}"></div><div class="puces" id="e-vite"></div></div><div class="groupe"><p class="lib">Vérifications</p><div id="e-ver"></div></div>`}`;
  $$('.bascule[data-n]', z).forEach((x) => { x.onclick = () => { const n = x.dataset.n; if (b.reseaux[n] && NOMS.filter((k) => b.reseaux[k]).length === 1) { dire('Garde au moins un réseau'); return; } b.reseaux[n] = !b.reseaux[n]; modif = true; x.setAttribute('aria-checked', b.reseaux[n]); const l = x.closest('.res'), [c, t] = etat(b, n); l.classList.toggle('off', !b.reseaux[n]); $('small', l).className = c; $('small', l).textContent = t; majOnglets(); remplirVerifs(); }; });
  $$('[data-faire]', z).forEach((x) => { x.onclick = async () => {
    /* réessayer un envoi douteux pourrait le sortir deux fois : on demande d'abord d'aller voir */
    if (x.dataset.faire === 'reessayer' && A.envois.get(`${source}:${x.dataset.r}`)?.etat === 'a_verifier' && !x.dataset.sur) { x.dataset.sur = 1; x.textContent = `Pas sur ${RES[x.dataset.r]} ? ${x.dataset.r === 'tiktok' ? 'Rappeler' : 'Réessayer'}`; return; }
    x.disabled = true; try { await A.serveur({ action: 'envoi', faire: x.dataset.faire, post: source, reseau: x.dataset.r }); await A.relire(); dire(x.dataset.faire === 'sorti' ? 'Noté comme sorti' : x.dataset.r === 'tiktok' ? 'Le rappel repart dans la minute' : 'Il repart dans la minute'); if (b) { remplirDroite(); remplirPied(); } } catch (e) { dire(e.message); x.disabled = false; }
  }; });
  majPastille(); if (pub) return;
  const demain = plusJ(jour0(new Date()), 1), bm = meilleurMoment(), vites = [...(bm ? [[`Pic ${JL[rangJ(bm)].slice(0, 3)}. ${heure(bm)}`, bm]] : []), ['Ce soir', creneauLibre(new Date())], ['Demain 12:00', new Date(demain.getFullYear(), demain.getMonth(), demain.getDate(), 12)], ['Demain 18:45', new Date(demain.getFullYear(), demain.getMonth(), demain.getDate(), 18, 45)]];
  $('#e-vite').innerHTML = vites.map(([t, d], k) => `<button data-k="${k}">${t === 'Ce soir' ? (memeJ(d, new Date()) ? `Ce soir ${heure(d)}` : '') : t}</button>`).join(''); $$('#e-vite button').forEach((x) => { if (!x.textContent) x.remove(); else x.onclick = () => poser(vites[+x.dataset.k][1]); });
  const poser = (d) => { if (trop(d)) { dire('Choisis une heure à venir'); remplirDroite(); return; } b.quand = d; modif = true; remplirDroite(); remplirPied(); };
  const lu = () => { const a = $('#e-date').value, h = $('#e-heure').value; if (!a || !h) return; const [y, m, j] = a.split('-').map(Number), [q, r] = h.split(':').map(Number); poser(new Date(y, m - 1, j, q, r)); };
  $('#e-date').onchange = lu; $('#e-heure').onchange = lu; remplirVerifs();
}
function remplirVerifs() { const z = $('#e-ver'); if (z) z.innerHTML = verifs(b, { ...vid(b), convoi: A.etatVideo(b.video) }, ctx()).map(([c, t]) => `<div class="verif ${c}">${c ? ALERTE : COCHE}<span>${ech(t)}</span></div>`).join(''); majPastille(); }
function majPastille() { const z = $('#e-past'); if (!z || !b) return; const e = st(b); z.className = `pastille ${{ publie: 'ok', programme: 'accent', echec: 'rate', verifier: 'rate', passe: 'ambre', iphone: 'ambre' }[e] || ''}`; z.textContent = ETATS[e]; majOk(); }
/* le bouton dit toujours pourquoi il est fermé */
function majOk() { const z = $('#e-ok'); if (!z || !b) return; const non = blocage(b, vid(b)); z.disabled = !!non; z.textContent = non || (b.brouillon ? `Programmer ${JL[rangJ(b.quand)]} ${b.quand.getDate()} à ${heure(b.quand)}` : 'Enregistrer'); }
function remplirPied() {
  const pub = parti(b), z = $('#e-pied');
  z.innerHTML = pub ? `<span class="note" style="margin:0">${publie(b) ? 'Sorti' : 'Prévu'} ${quandDit(b.quand)}</span><span class="esp"></span><button class="btn" id="e-dup">Republier plus tard</button>` : `<button class="btn nu danger" id="e-sup">Supprimer</button><button class="btn nu" id="e-dup">Dupliquer</button><span class="esp"></span>${b.quand && b.brouillon ? '<button class="btn" id="e-br">Garder en brouillon</button>' : ''}<button class="btn plein" id="e-ok"></button>`;
  $('#e-dup').onclick = () => { const id = source; fermer(); setTimeout(() => dupliquer(id), 240); };
  if (pub) return; majOk();
  $('#e-sup').onclick = () => { const id = source; fermer(true); setTimeout(() => supprimer(id), 230); };
  if ($('#e-br')) $('#e-br').onclick = () => { garder(true); fermer(); };
  $('#e-ok').onclick = programmer;
}
function programmer() { if (!b) return; const non = blocage(b, vid(b)); if (non) { dire(non); return; } const neuf = b.brouillon, d = b.quand; b.brouillon = false; garder(false); fermer(); dire(`${neuf ? `Programmé ${quandDit(d)}` : 'Modifications enregistrées'}${relies.size ? '' : '. Rien ne part tant qu’aucun compte n’est relié'}`, true); }

/* ---------- couverture ---------- */
let ch = null;
const mesPhotos = () => [...A.photos.values()].sort((x, y) => String(y.cree_le || '9').localeCompare(String(x.cree_le || '9')));
function entrerChoix() {
  const v0 = $('.ecran video', feuille); v0?.pause(); $('.lect', feuille)?.classList.remove('joue');
  ch = { mode: b.couv?.mode || 'video', t: b.couv?.t ?? 0.8, d: 0, img: null, nom: b.couv?.photo || null, z: b.couv?.z || 1, x: b.couv?.x || 0, y: b.couv?.y || 0, film: A.adresse(vid(b).film) };
  const autres = vivants().filter((p) => p.quand && p.id !== source).sort((a, c) => c.quand - a.quand).slice(0, 8);
  const pg = document.createElement('div'); pg.className = 'page choix';
  pg.innerHTML = `<div class="g"><div class="toile" id="c-toile"></div></div><div class="m"><div class="seg" id="c-seg" style="margin-bottom:20px"><i></i><button data-m="video">Une image de la vidéo</button><button data-m="photo">Une photo</button></div><div id="c-outils"></div></div><div class="d"><p class="lib">Ton profil</p><div class="profil"><canvas width="120" height="160" style="width:100%;aspect-ratio:3/4;display:block;outline:2.500px solid var(--accent);outline-offset:-2.500px"></canvas>${autres.map((p) => `<img src="${mini(p)}" alt="">`).join('')}</div><p class="note">Instagram ne montre que le cadre central sur ton profil. Garde ton dessert et ton texte dedans</p><div class="ira"><p class="lib">Utilisée sur</p>${NOMS.filter((n) => b.reseaux[n]).map((n) => `<div>${net(n, '')}${RES[n]}<span class="${n === 'facebook' || n === 'tiktok' ? 'ambre' : ''}">${n === 'facebook' || n === 'tiktok' ? 'À confirmer' : 'Oui'}</span></div>`).join('')}</div></div>`;
  const ed = $('.page.edit', feuille); $('.scene', feuille).append(pg); stoppe(ed);
  anime(ed, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(-60px)', opacity: 0 }], R, { fill: 'forwards' }); anime(pg, [{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], R);
  ed.inert = true; $('#e-pied').innerHTML = '<button class="btn nu" id="c-non">Annuler</button><span class="esp"></span><button class="btn plein" id="c-oui">Utiliser cette couverture</button>';
  $('#c-non').onclick = quitterChoix; $('#c-oui').onclick = validerChoix; $('#c-seg').onclick = (e) => { const x = e.target.closest('button'); if (!x || ch.mode === x.dataset.m) return; ch.mode = x.dataset.m; outilsChoix(); };
  outilsChoix(true);
}
function quitterChoix() {
  const pg = $('.page.choix', feuille), ed = $('.page.edit', feuille); if (!pg) return; ch = null; stoppe(ed);
  anime(ed, [{ transform: 'translateX(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], R); anime(pg, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(60px)', opacity: 0 }], R, { fill: 'forwards' }).onfinish = () => pg.remove();
  pg.inert = true; ed.inert = false; remplirPied();
}
function outilsChoix(net0) {
  $$('#c-seg button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.m === ch.mode)); poserSeg($('#c-seg'), net0);
  const t = $('#c-toile'), o = $('#c-outils'); t.className = `toile ${ch.mode}`; t.onpointerdown = t.onwheel = null;
  if (ch.mode === 'video') {
    t.innerHTML = `<img src="${image(b)}" alt=""><video muted playsinline preload="auto" crossorigin="anonymous"></video><div class="cadre"></div>`;
    const v = $('video', t); v.style.opacity = 0; ch.v = v;
    o.innerHTML = `<p class="lib">Fais glisser jusqu’à la bonne image</p><div class="film" id="c-film" role="slider" tabindex="0" aria-label="Moment de la vidéo" style="background-image:url('${ch.film || ''}')"><i></i></div><div class="pas"><button class="rond" data-p="-1" aria-label="Image précédente">${ic('<path d="M12.500 4.500L7 10l5.500 5.500"/>')}</button><span id="c-t"></span><button class="rond" data-p="1" aria-label="Image suivante">${ic('<path d="M7.500 4.500L13 10l-5.500 5.500"/>')}</button></div><p class="note">Les flèches avancent image par image</p>`;
    const f = $('#c-film'), cur = $('i', f); let vise = null, occupe = false;
    const place = () => { const w = f.clientWidth, r = ch.d ? ch.t / ch.d : 0; cur.style.transform = `translateX(${29 + r * (w - 58)}px)`; $('#c-t').textContent = `${ch.t.toFixed(2).replace('.', ',')} s`; f.setAttribute('aria-valuenow', ch.t.toFixed(2)); };
    const chercher = () => { if (occupe || vise === null || !v.duration) return; occupe = true; v.currentTime = vise; vise = null; };
    const va = (s) => { ch.t = borne(s, 0, Math.max(0, (ch.d || v.duration || 1) - 0.05)); vise = ch.t; place(); chercher(); };
    v.addEventListener('loadedmetadata', () => { ch.d = v.duration; va(ch.t); }); v.addEventListener('seeked', () => { occupe = false; v.style.opacity = 1; profilDepuis(v, v.videoWidth, v.videoHeight); chercher(); });
    setTimeout(() => { if (ch && b) A.source(b.video).then((u) => { if (ch && u && v.isConnected) v.src = u; }); }, net0 ? R.d : 0); place();
    let pris = false; const vers = (e) => { const r = f.getBoundingClientRect(); if (ch.d) va(((e.clientX - r.left - 29) / (r.width - 58)) * ch.d); };
    f.onpointerdown = (e) => { pris = true; f.setPointerCapture(e.pointerId); vers(e); }; f.onpointermove = (e) => pris && vers(e); f.onpointerup = f.onpointercancel = () => { pris = false; };
    f.onkeydown = (e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); e.stopPropagation(); va(ch.t + s / 25); } }; $$('.pas .rond', o).forEach((x) => { x.onclick = () => va(ch.t + +x.dataset.p / 25); });
  } else {
    t.innerHTML = '<canvas width="1080" height="1920"></canvas><div class="cadre"></div>'; ch.v = null;
    o.innerHTML = `<p class="lib">Tes photos</p><div class="photos"><button class="ajout" id="c-import">Importer une photo</button>${mesPhotos().map((m) => `<button data-n="${m.id}" style="background-image:url('${A.adresse(m.mini)}')" aria-label="Photo" aria-pressed="${ch.nom === m.id}"></button>`).join('')}</div><div class="zoom"><span>Taille</span><input type="range" id="c-z" min="1" max="3" step=".01" value="${ch.z}" aria-label="Taille de la photo"></div><p class="note">${mesPhotos().length ? 'Déplace la photo directement dans l’aperçu. Clic droit sur une photo pour la retirer' : 'Tu peux aussi déposer une photo depuis le Finder'}</p>`;
    const prendre = (n, garder) => { const m = A.photos.get(n); if (!m) return; const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { if (!ch) return; ch.img = im; ch.nom = n; if (!garder) { ch.z = 1; ch.x = ch.y = 0; } $('#c-z').value = ch.z; $$('.photos button', o).forEach((x) => x.setAttribute('aria-pressed', x.dataset.n === n)); peindre(); }; im.src = A.adresse(m.chemin); };
    $('.photos', o).onclick = (e) => { const x = e.target.closest('button'); if (!x) return; if (x.id === 'c-import') { $('#photo').value = ''; $('#photo').click(); return; } prendre(x.dataset.n); };
    $('.photos', o).oncontextmenu = (e) => { const x = e.target.closest('button[data-n]'); if (!x) return; e.preventDefault(); ouvrirMenu([['Retirer cette photo', () => { A.retirerPhoto(x.dataset.n); if (ch.nom === x.dataset.n) { ch.nom = null; ch.img = null; } outilsChoix(); }]], e.clientX, e.clientY); };
    $('#photo').onchange = (e) => { const f = e.target.files[0]; if (f) importerPhoto(f); };
    $('#c-z').oninput = (e) => { ch.z = +e.target.value; peindre(); };
    if (ch.img) peindre(); else if (A.photos.has(ch.nom)) prendre(ch.nom, true); else if (mesPhotos().length) prendre(mesPhotos()[0].id);
    t.onpointerdown = (e) => { if (!ch.img) return; t.setPointerCapture(e.pointerId); const k = 1080 / t.clientWidth, d = { x: e.clientX, y: e.clientY, ox: ch.x, oy: ch.y }; t.onpointermove = (m) => { ch.x = d.ox + (m.clientX - d.x) * k; ch.y = d.oy + (m.clientY - d.y) * k; peindre(); }; t.onpointerup = t.onpointercancel = () => { t.onpointermove = null; }; };
    t.onwheel = (e) => { e.preventDefault(); ch.z = borne(ch.z * (1 - e.deltaY * 0.003), 1, 3); $('#c-z').value = ch.z; peindre(); };
  }
}
async function importerPhoto(f) {
  if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic)$/i.test(f.name)) { dire('Choisis une image'); return; }
  try { const l = await A.nouvellePhoto(f); if (!ch) return; Object.assign(ch, { mode: 'photo', img: null, nom: l.id, z: 1, x: 0, y: 0 }); outilsChoix(); } catch (e) { dire(e.message); }
}
let aPeindre = 0;
function peindre() {
  if (aPeindre) return; aPeindre = requestAnimationFrame(() => {
    aPeindre = 0; const c = $('#c-toile canvas'); if (!c || !ch?.img) return; const W = 1080, H = 1920, i = ch.img, s = Math.max(W / i.width, H / i.height) * ch.z, w = i.width * s, h = i.height * s;
    ch.x = borne(ch.x, -(w - W) / 2, (w - W) / 2); ch.y = borne(ch.y, -(h - H) / 2, (h - H) / 2);
    c.getContext('2d').drawImage(i, (W - w) / 2 + ch.x, (H - h) / 2 + ch.y, w, h); profilDepuis(c, W, H);
  });
}
function profilDepuis(s, w, h) { const c = $('.profil canvas', feuille); if (!c) return; const hh = w * 4 / 3; try { c.getContext('2d').drawImage(s, 0, (h - hh) / 2, w, hh, 0, 0, 120, 160); } catch (_) { /* rien */ } }
async function validerChoix() {
  const s = ch.mode === 'video' ? ch.v : $('#c-toile canvas'); if (!s || (ch.mode === 'video' && !s.videoWidth) || (ch.mode === 'photo' && !ch.img)) { dire('La vidéo se prépare, réessaie dans une seconde'); return; }
  const oui = $('#c-oui'); oui.disabled = true; let f;
  try { f = await A.nouvelleCouverture(s, ch.mode === 'video' ? s.videoWidth : s.width, ch.mode === 'video' ? s.videoHeight : s.height); } catch (_) { dire('La vidéo se prépare encore, réessaie'); oui.disabled = false; return; }
  if (!ch || !b) return; b.couv = { mode: ch.mode, t: ch.t, z: ch.z, x: ch.x, y: ch.y, photo: ch.mode === 'photo' ? ch.nom : null, ...f }; modif = true; quitterChoix(); majCouv(); remplirVerifs();
  const v = $('.ecran video', feuille); v?.classList.remove('vu');
}

/* ---------- vidéos du Finder ---------- */
let jourVise = null;
function choisir(d) { jourVise = d; $('#fichier').value = ''; $('#fichier').click(); }
$('#neuf').onclick = () => choisir(null);
$('#fichier').onchange = (e) => [...e.target.files].forEach((f, k) => ajouter(f, k ? null : jourVise, k === 0));
let chaine = Promise.resolve();
const estVideo = (f) => f.type.startsWith('video/') || /\.(mp4|mov|m4v)$/i.test(f.name);
/* une vidéo après l'autre : dix d'un coup ne figent pas l'écran */
function ajouter(f, quand, montrer) {
  if (!estVideo(f)) { dire(f.type.startsWith('image/') ? 'Vidéos seulement pour l’instant' : 'Dépose une vidéo MP4 ou MOV'); return; }
  chaine = chaine.then(async () => {
    dire(`Lecture de ${f.name}`);
    let p; try { p = await A.nouvelleVideo(f, quand); } catch (e) { dire(`${f.name} : ${e.message}`); return; }
    flip(() => faire(null, () => dessiner(), () => { p.supprimeLe = new Date(); A.noter(p); })); A.noter(p);
    if (montrer && !b) { taire(); ouvrir(p.id); } else dire(quand ? `Posé ${quandDit(quand)}, en brouillon` : 'Ajouté à la réserve', true);
  });
}
let dep = 0; const fichiers = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', (e) => { if (!fichiers(e)) return; e.preventDefault(); dep++; document.body.classList.add('depose'); });
addEventListener('dragover', (e) => { if (!fichiers(e)) return; e.preventDefault(); if (!b) montrerCible(cible(e.clientX, e.clientY, null, 20)); });
addEventListener('dragleave', () => { if (--dep <= 0) { dep = 0; montrerCible(null); document.body.classList.remove('depose'); } });
addEventListener('drop', (e) => {
  e.preventDefault(); dep = 0; document.body.classList.remove('depose'); const l = [...(e.dataTransfer?.files || [])]; montrerCible(null); if (!l.length) return;
  if (ch) { importerPhoto(l[0]); return; } if (b) return;
  const c = cible(e.clientX, e.clientY, null, 20), d = c?.d && !trop(c.d) ? c.d : null; l.forEach((f, k) => ajouter(f, k ? null : d, l.length === 1));
});

/* ---------- message, clavier ---------- */
const msg = $('#message'); let finM = 0;
function dire(t, ann, ms) {
  clearTimeout(finM); msg.textContent = t; if (ann) { const x = document.createElement('button'); x.textContent = 'Annuler'; x.onclick = () => { taire(); annuler(); }; msg.append(x); }
  stoppe(msg); if (msg.style.visibility !== 'visible') anime(msg, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], R); msg.style.visibility = 'visible'; finM = setTimeout(taire, ms || (ann ? 5500 : 2800));
}
function taire() { clearTimeout(finM); if (msg.style.visibility !== 'visible') return; anime(msg, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(10px)' }], V, { duration: 160 }).onfinish = () => { msg.style.visibility = 'hidden'; }; }
voile.onclick = () => fermer();
addEventListener('keydown', (e) => {
  const s = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '') && document.activeElement.type !== 'range';
  if (e.key === 'Escape') { if (menu.style.visibility === 'visible') fermerMenu(); else if (b) fermer(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && b && !ch) { programmer(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !s && !b) { e.preventDefault(); taire(); annuler(); return; }
  if (!entre || s || b || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'n') { e.preventDefault(); choisir(null); } if (k === 't') $('#auj').click(); if (k === '1') aller('semaine'); if (k === '2') aller('mois'); if (k === '3') aller('liste'); if (k === '4') aller('publies');
  if (e.key === 'ArrowLeft') decale(-1); if (e.key === 'ArrowRight') decale(1);
});
addEventListener('resize', () => { poserSeg($('#seg'), true); if (b) poserSeg($('#e-ong'), true); if (vue === 'semaine') dessinerSemaine(); });
function majTheme() { const t = document.documentElement.dataset.theme || 'auto'; $$('#theme button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.t === t)); }
$('#theme').onclick = (e) => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = x.dataset.t; try { localStorage.setItem('vitrine-theme', x.dataset.t); } catch (_) { /* rien */ } majTheme(); };
majTheme();

/* ---------- réglages ---------- */
function majPlace() {
  const { place, placeMax } = A.etat(), z = $('#r-place'); if (!z) return; const k = place === null ? 0 : place / placeMax;
  z.innerHTML = place === null ? '<p class="note">Pas encore lue</p>' : `<div class="jauge"><i style="width:${Math.min(100, k * 100).toFixed(1)}%"></i></div><p>${mo(place)} sur 1 Go</p>`;
}
const FENETRE = { instagram: 'Facebook', facebook: 'Facebook', youtube: 'Google' };
function ligneCompte(n) {
  const r = A.relies.get(n), jours = r?.a_refaire_le ? Math.ceil((new Date(r.a_refaire_le) - new Date()) / 864e5) : null, vieux = jours !== null && jours < 15;
  const dit = r ? (r.souci ? ['rate', r.souci] : vieux ? ['ambre', `${r.nom}, à relier de nouveau d’ici ${Math.max(0, jours)} jours`] : ['ok', r.nom]) : ['ambre', n === 'tiktok' ? 'Pas encore relié : rappel sur ton iPhone à l’heure du post' : 'Pas encore relié'];
  const bout = r && !r.souci && !vieux ? `<button class="btn nu" data-delier="${n}">Délier</button>` : `<button class="btn plein" data-relier="${n}">${r ? 'Relier de nouveau' : 'Relier'}</button>`;
  return `<div class="res compte-l">${net(n)}<span><b>${RES[n]}</b><small class="${dit[0]}">${ech(dit[1])}</small></span>${bout}</div>`;
}
async function relier(x) {
  const n = x.dataset.relier, qui = FENETRE[n]; if (!qui) { carteTel(); return; }
  x.disabled = true; const av = x.textContent; x.textContent = `Ouverture de ${qui}`;
  try { const r = await A.serveur({ action: 'ouvrir', ...(n === 'youtube' ? { reseau: n } : {}) }); if (r.adresse && n === 'youtube' && r.adresse.startsWith('https://www.facebook.com/')) throw new Error('La liaison YouTube n’est pas encore en service'); if (r.adresse && /^https:\/\/(www\.facebook\.com|accounts\.google\.com)\//.test(r.adresse)) { location.href = r.adresse; return; } if (r.adresse?.startsWith(`${location.origin}/`)) { location.href = r.adresse; return; } dire(r.dit || `${qui} ne s’est pas ouvert`); } catch (e) { dire(e.message); }
  x.disabled = false; x.textContent = av;
}
/* TikTok : la page à installer sur l'iPhone ; la carte se ferme toute seule quand l'iPhone est relié */
function carteTel() {
  const z = document.createElement('div'), lien = new URL('tel.html', location.href.split('#')[0]).href; z.className = 'tel-fond';
  z.innerHTML = `<div class="tel-carte" role="dialog" aria-modal="true" aria-label="Relier TikTok"><h2>Relier TikTok</h2><p>TikTok ne laisse pas une appli personnelle publier à ta place. À l’heure du post, ton iPhone te prévient avec la vidéo et la légende prêtes</p><div class="tel-corps"><img src="qr-tel.svg" alt="Code à scanner avec ton iPhone" width="180" height="180"><ol><li>Scanne ce code avec l’appareil photo de ton iPhone</li><li>Dans Safari, touche Partager, puis « Sur l’écran d’accueil »</li><li>Ouvre Vitrine depuis l’écran d’accueil et tape ton code</li><li>Touche « Activer les rappels »</li></ol></div><p class="note">${ech(lien.replace(/^https?:\/\//, ''))}</p><div class="tel-pied"><button class="btn" data-ferme>Fermer</button></div></div>`;
  const av = document.activeElement, fin = () => { clearInterval(veille); document.removeEventListener('keydown', touche, true); z.remove(); av?.isConnected && av.focus(); }, touche = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fin(); } };
  const deja = !!A.relies.get('tiktok') && !A.relies.get('tiktok').souci, veille = setInterval(async () => { if (document.hidden) return; try { await A.relire(); } catch { return; } const r = A.relies.get('tiktok'); if (r && !r.souci && !deja) { fin(); dessinerReglages(); bravo('tiktok', 0); } }, 5000);
  z.onclick = (e) => { if (e.target === z || e.target.closest('[data-ferme]')) fin(); }; document.addEventListener('keydown', touche, true); document.body.append(z); $('[data-ferme]', z).focus();
}
/* retour de Facebook ou de Google : le résultat est après le # de l'adresse */
async function retourLiaison() {
  const q = new URLSearchParams(location.hash.slice(1)); if (![...q.keys()].length) return; history.replaceState(null, '', location.pathname + location.search);
  if (q.has('souci')) { aller('reglages'); dire(q.get('souci').slice(0, 200)); return; }
  if (q.has('relie')) { aller('reglages'); const [quoi, n] = q.get('relie').split(':'); bravo(quoi, +n || 0); return; }
  if (!q.has('choisir')) return;
  try {
    const etat = q.get('choisir'), { pages } = await A.serveur({ action: 'choix', etat });
    const z = document.createElement('div'); z.className = 'entree'; z.innerHTML = `<form><p class="marque"><span></span>Vitrine</p><p class="dit" style="color:inherit;margin:0 0 14px">Quelle Page relier ?</p>${pages.map((p) => `<button type="button" data-p="${ech(p.id)}">${ech(p.nom)}${p.instagram ? ` et @${ech(p.instagram)}` : ', sans Instagram'}</button>`).join('')}</form>`; document.body.append(z);
    z.onclick = async (e) => { const x = e.target.closest('[data-p]'); if (!x) return; x.disabled = true; try { const r = await A.serveur({ action: 'choisir', etat, page: x.dataset.p }); z.remove(); await A.relire(); aller('reglages'); bravo('meta', r.brouillons || 0); } catch (er) { z.remove(); dire(er.message); } };
  } catch (e) { dire(e.message); }
}
function bravo(quoi, n) {
  const l = quoi === 'meta' ? ['instagram', 'facebook'].filter((x) => A.relies.has(x)) : [quoi], qui = l.map((x) => RES[x] || 'Compte').join(' et '), autre = quoi !== 'meta' && [...A.relies.keys()].some((x) => x !== quoi), prog = vivants().filter((p) => p.quand && p.quand > new Date() && !p.brouillon).length;
  if (autre && prog) { dire(`${qui} relié. Il reste décoché sur ${prog > 1 ? `tes ${prog} posts déjà programmés` : 'ton post déjà programmé'} : coche-le là où tu le veux`, false, 9000); return; }
  if (quoi === 'tiktok') { dire('TikTok relié : ton iPhone te prévient à l’heure de chaque post', false, 9000); return; }
  dire(`${qui} relié${l.length > 1 ? 's' : ''}.${n ? ` ${n} post${n > 1 ? 's' : ''} programmé${n > 1 ? 's' : ''} repass${n > 1 ? 'ent' : 'e'} en brouillon : reprogramme-${n > 1 ? 'les' : 'le'} pour de vrai` : ' Un post programmé part maintenant pour de vrai'}`, false, 9000);
}
function dessinerReglages() {
  const z = $('#v-reglages'), supp = [...A.posts.values()].filter((p) => p.supprimeLe).length;
  z.innerHTML = `<div class="reg-p">
  <section><h2>Comptes</h2>${NOMS.map(ligneCompte).join('')}</section>
  <section><h2>Textes enregistrés</h2>${textes().map((t) => `<div class="un-texte" data-id="${t.id}"><input class="champ" maxlength="80" aria-label="Nom du texte" value="${ech(t.titre)}"><textarea class="champ" maxlength="5000" aria-label="Texte">${ech(t.texte)}</textarea><button class="rond" aria-label="Retirer ce texte">${ic('<path d="M5 5l10 10M15 5L5 15"/>')}</button></div>`).join('')}<button class="btn" id="r-texte">Ajouter un texte</button></section>
  <section><h2>Hashtags proposés</h2><input class="champ" id="r-tags" aria-label="Hashtags proposés" value="${ech(tags().join(' '))}"><p class="note">Séparés par un espace, proposés sous chaque légende</p></section>
  <section><h2>Place en ligne</h2><div id="r-place"></div><p class="note">Chaque vidéo sera effacée 24 h après sa publication. Au-delà de 85 %, la réserve attend sur ce Mac</p>${supp ? `<button class="btn" id="r-vider">Vider la corbeille (${supp})</button>` : ''}</section>
  <section><h2>Ce Mac</h2><p class="note" id="r-mac">Les vidéos d’origine restent dans Chrome, pour YouTube et pour l’aperçu</p><button class="btn" id="r-sortir">Se déconnecter</button></section></div>`;
  $$('[data-relier]', z).forEach((x) => { x.onclick = () => relier(x); });
  $$('[data-delier]', z).forEach((x) => { x.onclick = async () => { if (!x.dataset.sur) { x.dataset.sur = 1; x.textContent = 'Délier pour de bon'; x.classList.add('danger'); return; } x.disabled = true; try { await A.serveur({ action: 'delier', reseau: x.dataset.delier }); await A.relire(); dire(`${RES[x.dataset.delier]} délié, plus rien n’y part`); } catch (e) { dire(e.message); } document.activeElement.blur(); dessinerReglages(); }; });
  majPlace(); navigator.storage?.estimate?.().then((e) => { const x = $('#r-mac'); if (x && e.usage) x.textContent = `${mo(e.usage)} de vidéos d’origine gardées dans Chrome, pour YouTube et pour l’aperçu`; });
  $$('.un-texte', z).forEach((l) => {
    const t = A.textes.get(l.dataset.id), [a, x] = [$('input', l), $('textarea', l)];
    const garder = () => { if (!a.value.trim()) { a.value = t.titre; return; } if (a.value !== t.titre || x.value !== t.texte) { A.texte.poser({ ...t, titre: a.value.trim(), texte: x.value }); Object.assign(t, { titre: a.value.trim(), texte: x.value }); } };
    a.onchange = x.onchange = garder; $('button', l).onclick = () => { const av = { ...t }; document.activeElement.blur(); A.texte.retirer(t.id); dessinerReglages(); gestes.push(() => { A.texte.poser(av); dessinerReglages(); }); dire('Texte retiré', true); };
  });
  $('#r-texte').onclick = () => { const t = A.texte.poser({ titre: 'Nouveau texte', texte: '', rang: textes().length }); document.activeElement.blur(); dessinerReglages(); const l = $(`.un-texte[data-id="${t.id}"] input`); l.focus(); l.select(); };
  $('#r-tags').onchange = (e) => { A.reglage.poser('tags', [...new Set(e.target.value.split(/[\s,]+/).filter(Boolean).map((t) => `#${t.replace(/^#+/, '')}`))].slice(0, 20)); };
  if ($('#r-vider')) $('#r-vider').onclick = async (e) => {
    const x = e.currentTarget; if (!x.dataset.sur) { x.dataset.sur = 1; x.textContent = `Effacer ${supp} post${supp > 1 ? 's' : ''} pour de bon`; x.classList.add('danger'); return; }
    x.disabled = true; try { await A.purger(true); gestes.length = 0; dire('Corbeille vidée'); } catch (er) { dire(er.session === false || er.statut === undefined ? er.message : 'Rien n’a été effacé, réessaie'); } document.activeElement.blur(); dessinerReglages();
  };
  $('#r-sortir').onclick = () => { const e = A.etat(); if (e.attente || e.petits) { dire('Attends que tout soit enregistré'); return; } A.sortir(); location.reload(); };
}

/* ---------- entrée ---------- */
const porte = $('#entree');
function montrerPorte(t = '') { porte.hidden = false; $('.app').inert = true; $('#e-dit').textContent = t; setTimeout(() => $('#e-code').focus(), 30); }
function carton(titre, texte, bouton, action) { const z = document.createElement('div'); z.className = 'entree'; z.innerHTML = `<form><p class="marque"><span></span>Vitrine</p><p class="dit" style="color:inherit;margin:0 0 18px">${ech(titre)}<br><span style="color:var(--c-encre2)">${ech(texte)}</span></p><button>${ech(bouton)}</button></form>`; document.body.append(z); $('form', z).onsubmit = (e) => { e.preventDefault(); action(z); }; }
let monte = false;
function montrer() { entre = true; $('.app').inert = false; if (!monte) { monte = true; dessiner(); poserSeg($('#seg'), true); defile.scrollTop = 200; vivants().slice(0, 60).forEach((p) => { const i = new Image(); i.src = image(p); i.decode?.().catch(() => {}); }); setInterval(() => { if (!tenu && !b) dessiner(); else ligneH(); suivreSorties(); }, 30000); } else dessiner(); }
/* autour de l'heure d'un post, l'appli va voir où il en est */
function suivreSorties() { if (document.hidden || !relies.size || A.etat().attente || tenu) return; const t = Date.now(); if (vivants().some((p) => p.quand && !p.brouillon && p.quand - t < 16 * 60e3 && t - p.quand < 3 * 3600e3 && !publie(p))) { lu = t; A.relire().then(() => { if (b && b.id) { remplirDroite(); remplirPied(); } }).catch(() => {}); } }
$('#e-form').onsubmit = async (e) => {
  e.preventDefault(); const c = $('#e-code'), x = $('#e-entrer'); if (!c.value) return; x.disabled = true; $('#e-dit').textContent = '';
  try { await A.entrer(c.value); c.value = ''; montrer(); anime(porte, [{ opacity: 1 }, { opacity: 0 }], R).onfinish = () => { porte.hidden = true; }; } catch (er) { $('#e-dit').textContent = er.statut && !/ne correspond|Trop d|refusée|prête|autorisé/.test(er.message) ? 'Connexion impossible, réessaie' : er.message; c.select(); }
  x.disabled = false;
};
let lu = 0;
async function rafraichirBase(force) { if (!entre || (!force && Date.now() - lu < 20000) || A.etat().attente || b || tenu) return; lu = Date.now(); try { await A.relire(); } catch (e) { if (e.session === false && !A.connecte()) { entre = false; montrerPorte('Ta connexion a expiré, retape ton code'); } } }
addEventListener('focus', () => rafraichirBase()); document.addEventListener('visibilitychange', () => { if (!document.hidden) rafraichirBase(); });
addEventListener('beforeunload', (e) => { if (A.pressant()) e.preventDefault(); });

/* un seul onglet à la fois : deux envoyeraient la même vidéo */
function verrou(prendre) { return new Promise((ok) => { if (!navigator.locks) { ok(true); return; } navigator.locks.request('vitrine', prendre ? { steal: true } : { ifAvailable: true }, (l) => { if (!l) { ok(false); return undefined; } ok(true); return new Promise(() => {}); }).catch(() => location.reload()); }); }
async function partir(prendre) {
  if (!(await verrou(prendre))) { carton('Vitrine est déjà ouverte dans un autre onglet', '', 'L’utiliser ici', (z) => { z.remove(); partir(true); }); return; }
  await A.demarrer();
  if (!A.connecte()) { montrerPorte(); return; }
  montrer(); try { await A.entrer(); lu = Date.now(); retourLiaison(); } catch (e) { if (e.session === false && !A.connecte()) { entre = false; montrerPorte('Ta connexion a expiré, retape ton code'); } else if (/prête|autorisé/.test(e.message)) { entre = false; montrerPorte(e.message); } else majSauve(); }
}
partir();
