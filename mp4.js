/* Lire et écrire des MP4 / MOV, sans bibliothèque. Lecture : plan du fichier (moov) et table des images et du son,
   sans charger la vidéo en mémoire. Écriture : un MP4 neuf, plan au début, sans liste de montage (demande d'Instagram). */

const txt = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
const u64 = (d, o) => d.getUint32(o) * 4294967296 + d.getUint32(o + 4);

/* boîtes d'un bloc de mémoire */
function boites(d, deb, fin) {
  const r = [];
  let o = deb;
  while (o + 8 <= fin) {
    let t = d.getUint32(o), e = 8;
    const n = txt(d, o + 4);
    if (t === 1) { t = u64(d, o + 8); e = 16; } else if (t === 0) t = fin - o;
    if (t < e || o + t > fin) break;
    r.push({ n, deb: o + e, fin: o + t, tout: o });
    o += t;
  }
  return r;
}
const une = (d, b, ...noms) => { for (const n of noms) { if (!b) return null; b = boites(d, b.deb, b.fin).find((x) => x.n === n); } return b || null; };

async function trouverMoov(fichier) {
  let o = 0;
  while (o + 8 <= fichier.size) {
    const d = new DataView(await fichier.slice(o, o + 16).arrayBuffer());
    let t = d.getUint32(0);
    const n = txt(d, 4);
    if (t === 1) t = u64(d, 8); else if (t === 0) t = fichier.size - o;
    if (n === 'moov') return new DataView(await fichier.slice(o, o + t).arrayBuffer());
    if (n === 'moof') throw new Error('Vidéo en fragments');
    if (t < 8) break;
    o += t;
  }
  throw new Error('Ce fichier n’est pas une vidéo MP4 ou MOV');
}

/* descripteur AAC (esds) : où est le réglage du son, utile pour réécrire une entrée propre */
function chercherEsds(d, deb, fin) {
  const l = boites(d, deb, fin), e = l.find((x) => x.n === 'esds');
  if (e) return e;
  const w = l.find((x) => x.n === 'wave');
  return w ? boites(d, w.deb, w.fin).find((x) => x.n === 'esds') || null : null;
}
const octets = (d, a, z) => new Uint8Array(d.buffer.slice(d.byteOffset + a, d.byteOffset + z));

function piste(d, trak) {
  const mdia = une(d, trak, 'mdia'), hdlr = une(d, mdia, 'hdlr'), sorte = hdlr && txt(d, hdlr.deb + 8);
  if (sorte !== 'vide' && sorte !== 'soun') return null;
  const mdhd = une(d, mdia, 'mdhd'), v1 = d.getUint8(mdhd.deb) === 1, echelle = d.getUint32(mdhd.deb + (v1 ? 20 : 12));
  const stbl = une(d, mdia, 'minf', 'stbl'); if (!stbl) return null;
  const B = Object.fromEntries(boites(d, stbl.deb, stbl.fin).map((x) => [x.n, x]));
  if (!B.stsd || !B.stsz || !B.stsc || !(B.stco || B.co64) || !B.stts) return null;
  const ent = boites(d, B.stsd.deb + 8, B.stsd.fin)[0]; if (!ent) return null;
  const p = { sorte, echelle, type: ent.n, rotation: 0, entrees: d.getUint32(B.stsd.deb + 4) };

  if (sorte === 'vide') {
    p.largeur = d.getUint16(ent.deb + 24); p.hauteur = d.getUint16(ent.deb + 26);
    for (const x of boites(d, ent.deb + 78, ent.fin)) {
      if (x.n === 'avcC' || x.n === 'hvcC') { p.conf = octets(d, x.deb, x.fin); p.confNom = x.n; }
      if (x.n === 'colr') { const t = txt(d, x.deb); if (t === 'nclx' || t === 'nclc') p.couleur = [d.getUint16(x.deb + 4), d.getUint16(x.deb + 6), d.getUint16(x.deb + 8), t === 'nclx' ? d.getUint8(x.deb + 10) >> 7 : 0]; }
      if (x.n === 'dvcC' || x.n === 'dvvC') p.dolby = true;
    }
    const tkhd = une(d, trak, 'tkhd'), m = tkhd.deb + (d.getUint8(tkhd.deb) === 1 ? 52 : 40);
    const a = d.getInt32(m) / 65536, b = d.getInt32(m + 4) / 65536;
    p.rotation = ((Math.round(Math.atan2(b, a) / (Math.PI / 2)) * 90) + 360) % 360;
  } else {
    const ver = d.getUint16(ent.deb + 8);
    p.canaux = d.getUint16(ent.deb + 16); p.frequence = d.getUint32(ent.deb + 24) / 65536;
    const e = chercherEsds(d, ent.deb + 28 + (ver === 1 ? 16 : ver === 2 ? 36 : 0), ent.fin);
    if (e) p.esds = octets(d, e.deb, e.fin);
  }

  /* montage : un départ éventuel (vide) puis un seul morceau */
  const elst = une(d, trak, 'edts', 'elst'); p.retard = 0; p.saut = 0; p.jusqua = Infinity; p.morceaux = 1;
  if (elst) {
    const v = d.getUint8(elst.deb) === 1, n = d.getUint32(elst.deb + 4); let o = elst.deb + 8, vus = 0;
    for (let k = 0; k < n; k++) {
      const dur = v ? u64(d, o) : d.getUint32(o), deb = v ? (d.getInt32(o + 8) === -1 ? -1 : u64(d, o + 8)) : d.getInt32(o + 4); o += v ? 20 : 12;
      if (deb === -1) { if (!vus) p.retard += dur; } else { if (!vus) { p.saut = deb; p.dureeMontage = dur; } vus++; }
    }
    p.morceaux = vus;
  }

  /* images : taille, place, temps */
  const fixe = d.getUint32(B.stsz.deb + 4), N = d.getUint32(B.stsz.deb + 8);
  const taille = new Uint32Array(N), place = new Float64Array(N), dts = new Float64Array(N), dur = new Float64Array(N), cle = new Uint8Array(N), dec = new Float64Array(N);
  for (let k = 0; k < N; k++) taille[k] = fixe || d.getUint32(B.stsz.deb + 12 + k * 4);
  const sc = []; for (let k = 0, n = d.getUint32(B.stsc.deb + 4); k < n; k++) sc.push([d.getUint32(B.stsc.deb + 8 + k * 12), d.getUint32(B.stsc.deb + 12 + k * 12)]);
  const co = B.co64 || B.stco, gros = !!B.co64, nc = d.getUint32(co.deb + 4); let s = 0, j = 0;
  for (let c = 1; c <= nc && s < N; c++) {
    while (j + 1 < sc.length && sc[j + 1][0] <= c) j++;
    let o = gros ? u64(d, co.deb + 8 + (c - 1) * 8) : d.getUint32(co.deb + 8 + (c - 1) * 4);
    for (let k = 0; k < sc[j][1] && s < N; k++, s++) { place[s] = o; o += taille[s]; }
  }
  let t = 0; s = 0;
  for (let k = 0, n = d.getUint32(B.stts.deb + 4); k < n; k++) { const q = d.getUint32(B.stts.deb + 8 + k * 8), v = d.getUint32(B.stts.deb + 12 + k * 8); for (let i = 0; i < q && s < N; i++, s++) { dts[s] = t; dur[s] = v; t += v; } }
  if (B.ctts) { s = 0; for (let k = 0, n = d.getUint32(B.ctts.deb + 4); k < n; k++) { const q = d.getUint32(B.ctts.deb + 8 + k * 8), v = d.getInt32(B.ctts.deb + 12 + k * 8); for (let i = 0; i < q && s < N; i++, s++) dec[s] = v; } }
  if (B.stss) { for (let k = 0, n = d.getUint32(B.stss.deb + 4); k < n; k++) cle[d.getUint32(B.stss.deb + 8 + k * 4) - 1] = 1; } else cle.fill(1);
  Object.assign(p, { N, taille, place, dts, dur, cle, pts: dts.map((x, k) => x + dec[k]), octets: taille.reduce((a, x) => a + x, 0), duree: t / echelle });
  return p;
}

/* Le plan d'une vidéo : piste image, piste son (AAC), durées en secondes. */
export async function lirePlan(fichier) {
  const d = await trouverMoov(fichier), moov = { deb: 8, fin: d.byteLength };
  const mvhd = une(d, moov, 'mvhd'), ech = d.getUint32(mvhd.deb + (d.getUint8(mvhd.deb) === 1 ? 20 : 12));
  const l = boites(d, moov.deb, moov.fin).filter((x) => x.n === 'trak').map((x) => piste(d, x)).filter(Boolean);
  const video = l.find((p) => p.sorte === 'vide' && p.N), sons = l.filter((p) => p.sorte === 'soun' && p.N), son = sons.find((p) => p.type === 'mp4a' && p.esds) || null;
  if (!video) throw new Error('Aucune image dans ce fichier');
  for (const p of [video, son]) if (p) { p.retard = p.retard / ech; p.jusqua = p.dureeMontage ? p.saut / p.echelle + p.dureeMontage / ech : Infinity; }
  const d90 = video.rotation % 180 !== 0;
  return { video, son, sonPerdu: !son && sons.length > 0, largeur: d90 ? video.hauteur : video.largeur, hauteur: d90 ? video.largeur : video.hauteur, secondes: Math.min(video.duree, video.jusqua - video.saut / video.echelle) };
}

const hex = (n) => n.toString(16).padStart(2, '0').toUpperCase();
/* nom de codec au format des navigateurs, et profondeur de couleur */
export function codec(v) {
  const c = v.conf; if (!c) return null;
  if (v.confNom === 'avcC') return { nom: `avc1.${hex(c[1])}${hex(c[2])}${hex(c[3])}`, famille: 'h264', bits: c[1] === 110 || c[1] === 122 || c[1] === 244 ? 10 : 8 };
  const prof = c[1] & 31, niv = (c[1] >> 5) & 1, comp = (c[2] << 24 | c[3] << 16 | c[4] << 8 | c[5]) >>> 0; let inv = 0; for (let k = 0; k < 32; k++) if (comp & (2 ** k)) inv = (inv | (2 ** (31 - k))) >>> 0;
  let contr = ''; const b = [...c.slice(6, 12)]; while (b.length && b[b.length - 1] === 0) b.pop(); if (b.length) contr = `.${b.map((x) => x.toString(16).toUpperCase()).join('.')}`;
  return { nom: `${v.type === 'hev1' ? 'hev1' : 'hvc1'}.${['', 'A', 'B', 'C'][c[1] >> 6]}${prof}.${inv.toString(16).toUpperCase()}.${niv ? 'H' : 'L'}${c[12]}${contr}`, famille: 'hevc', bits: (c[17] & 7) + 8 };
}

/* ---------- écriture ---------- */
const cat = (l) => { const n = l.reduce((a, x) => a + x.length, 0), r = new Uint8Array(n); let o = 0; l.forEach((x) => { r.set(x, o); o += x.length; }); return r; };
const asc = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const n32 = (...l) => { const r = new DataView(new ArrayBuffer(l.length * 4)); l.forEach((x, k) => r.setUint32(k * 4, x >>> 0)); return new Uint8Array(r.buffer); };
const n16 = (...l) => { const r = new DataView(new ArrayBuffer(l.length * 2)); l.forEach((x, k) => r.setUint16(k * 2, x & 65535)); return new Uint8Array(r.buffer); };
const boite = (n, ...l) => { const c = cat(l); return cat([n32(c.length + 8), asc(n), c]); };
const pleine = (n, v, f, ...l) => boite(n, n32((v << 24 | f) >>> 0), ...l);
const MATRICE = n32(65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824);
/* suites identiques regroupées */
const groupes = (l) => { const r = []; for (const x of l) { if (r.length && r[r.length - 1][1] === x) r[r.length - 1][0]++; else r.push([1, x]); } return r; };

function entreeVideo(p) {
  const conf = boite(p.confNom, p.conf), c = p.couleur ? [boite('colr', asc('nclx'), n16(p.couleur[0], p.couleur[1], p.couleur[2]), Uint8Array.of(p.couleur[3] ? 128 : 0))] : [];
  return boite(p.type, new Uint8Array(6), n16(1), new Uint8Array(16), n16(p.largeur, p.hauteur), n32(0x480000, 0x480000, 0), n16(1), new Uint8Array(32), n16(24, 0xFFFF), conf, ...c);
}
const entreeSon = (p) => boite('mp4a', new Uint8Array(6), n16(1), new Uint8Array(8), n16(p.canaux || 2, 16, 0, 0), n32(Math.round(p.frequence) * 65536), boite('esds', p.esds));

/* pistes : { sorte, echelle, entree, images: [{ dts, pts, dur, cle, octets, donnee }] } ; donnee = Uint8Array ou Blob. Rend un Blob. */
export function ecrire(pistes) {
  /* morceaux d'une demi-seconde, image et son entrelacés */
  const morceaux = [];
  pistes.forEach((p, i) => {
    let m = null;
    p.images.forEach((im, k) => { const t = im.dts / p.echelle; if (!m || t - m.t >= 0.5) { m = { i, t, de: k, n: 0, octets: 0 }; morceaux.push(m); } m.n++; m.octets += im.octets; });
  });
  morceaux.sort((a, z) => a.t - z.t || a.i - z.i);
  const ftyp = boite('ftyp', asc('isom'), n32(512), asc('isomiso2avc1mp41'));
  const MS = 1000, dureeS = (p) => (p.images.length ? Math.max(...p.images.map((x) => x.pts + x.dur)) / p.echelle : 0);
  const faire = (base) => {
    let o = base; const pos = morceaux.map((m) => { const r = o; o += m.octets; return r; });
    const trak = pistes.map((p, i) => {
      const vid = p.sorte === 'vide', I = p.images, mes = morceaux.map((m, k) => [m, pos[k]]).filter(([m]) => m.i === i);
      const stts = groupes(I.map((x) => x.dur)), dec = I.map((x) => x.pts - x.dts), ctts = dec.some((x) => x) ? groupes(dec) : null, cles = I.map((x, k) => (x.cle ? k + 1 : 0)).filter(Boolean);
      const stsc = []; mes.forEach(([m], k) => { if (!stsc.length || stsc[stsc.length - 1][1] !== m.n) stsc.push([k + 1, m.n]); });
      const stbl = boite('stbl', pleine('stsd', 0, 0, n32(1), p.entree), pleine('stts', 0, 0, n32(stts.length), n32(...stts.flat())), ...(ctts ? [pleine('ctts', 1, 0, n32(ctts.length), n32(...ctts.flat()))] : []), ...(vid && cles.length < I.length ? [pleine('stss', 0, 0, n32(cles.length), n32(...cles))] : []),
        pleine('stsc', 0, 0, n32(stsc.length), n32(...stsc.flatMap(([a, n]) => [a, n, 1]))), pleine('stsz', 0, 0, n32(0, I.length), n32(...I.map((x) => x.octets))), pleine('stco', 0, 0, n32(mes.length), n32(...mes.map(([, x]) => x))));
      const dM = Math.round(I.reduce((a, x) => a + x.dur, 0)), ms = Math.round(dureeS(p) * MS);
      return boite('trak', pleine('tkhd', 0, 3, n32(0, 0, i + 1, 0, ms), new Uint8Array(8), n16(0, 0, vid ? 0 : 256, 0), MATRICE, n32(vid ? p.largeur * 65536 : 0, vid ? p.hauteur * 65536 : 0)),
        ...(p.retard ? [boite('edts', pleine('elst', 0, 0, n32(2, Math.round(p.retard * MS), -1, 65536, ms, 0, 65536)))] : []),
        boite('mdia', pleine('mdhd', 0, 0, n32(0, 0, p.echelle, dM), n16(0x55C4, 0)), pleine('hdlr', 0, 0, n32(0), asc(p.sorte), new Uint8Array(12), asc('Vitrine\0')),
          boite('minf', vid ? pleine('vmhd', 0, 1, new Uint8Array(8)) : pleine('smhd', 0, 0, new Uint8Array(4)), boite('dinf', pleine('dref', 0, 0, n32(1), pleine('url ', 0, 1))), stbl)));
    });
    return { moov: boite('moov', pleine('mvhd', 0, 0, n32(0, 0, MS, Math.round(Math.max(...pistes.map(dureeS)) * MS), 65536), n16(256, 0), new Uint8Array(8), MATRICE, new Uint8Array(24), n32(pistes.length + 1)), ...trak), fin: o };
  };
  const t0 = faire(0).moov.length, base = ftyp.length + t0 + 8, { moov, fin } = faire(base);
  const corps = []; morceaux.forEach((m) => { const I = pistes[m.i].images; for (let k = m.de; k < m.de + m.n; k++) corps.push(I[k].donnee); });
  return new Blob([ftyp, moov, n32(fin - base + 8), asc('mdat'), ...corps], { type: 'video/mp4' });
}

/* départ de l'image sur la ligne de temps, en secondes */
const debut = (p) => p.retard - p.saut / p.echelle;

/* le son, recopié tel quel, calé sur l'image : les paquets d'avant le départ sont retirés (à 12 ms près) */
export function pisteSon(fichier, plan, depart, fin) {
  const p = plan.son; if (!p) return null;
  const d0 = debut(p), im = [];
  for (let k = 0; k < p.N; k++) {
    const t = p.dts[k] / p.echelle + d0 - depart, dur = p.dur[k] / p.echelle;
    if (t + dur / 2 < 0 || t >= fin || (p.dts[k] / p.echelle) >= p.jusqua) continue;
    im.push({ dur: p.dur[k], cle: true, octets: p.taille[k], donnee: fichier.slice(p.place[k], p.place[k] + p.taille[k]) });
  }
  if (!im.length) return null;
  /* son qui démarre après l'image : un départ vide sur sa piste */
  const t0 = p.dts[0] / p.echelle + d0 - depart; let t = 0;
  im.forEach((x) => { x.dts = x.pts = t; t += x.dur; });
  return { sorte: 'soun', echelle: p.echelle, entree: entreeSon(p), images: im, ...(t0 > 0.03 ? { retard: t0 } : {}) };
}

/* peut-on recopier les images sans les toucher ? (un seul morceau, rien de coupé au début) */
export function recopiable(plan) {
  const v = plan.video; if (v.morceaux > 1 || v.entrees > 1 || v.rotation || !v.conf) return false;
  let min = Infinity; for (let k = 0; k < v.N; k++) min = Math.min(min, v.pts[k]);
  return Math.abs(min - v.saut) < 2 && (v.jusqua === Infinity || v.duree + 0.05 >= v.jusqua - v.saut / v.echelle) && v.jusqua >= v.duree - 0.1 && v.cle[0] === 1 && (!plan.son || (plan.son.morceaux <= 1 && pisteSon({ slice: () => null }, plan, debut(v) + v.saut / v.echelle, 1e9)?.retard === undefined));
}

/* MP4 neuf, images et son identiques à l'original */
export function recopier(fichier, plan) {
  const v = plan.video, im = []; let min = Infinity; for (let k = 0; k < v.N; k++) min = Math.min(min, v.pts[k]);
  for (let k = 0; k < v.N; k++) im.push({ dts: v.dts[k], pts: v.pts[k] - min, dur: v.dur[k], cle: !!v.cle[k], octets: v.taille[k], donnee: fichier.slice(v.place[k], v.place[k] + v.taille[k]) });
  const depart = debut(v) + min / v.echelle, son = pisteSon(fichier, plan, depart, plan.secondes);
  return ecrire([{ sorte: 'vide', echelle: v.echelle, largeur: v.largeur, hauteur: v.hauteur, entree: entreeVideo(v), images: im }, ...(son ? [son] : [])]);
}

/* MP4 neuf depuis des images ré-encodées (temps en microsecondes) */
export function assembler({ images, largeur, hauteur, conf, couleur }, fichier, plan, depart, fin) {
  const E = 90000, l = [...images].sort((a, z) => a.t - z.t), T = l.map((x) => Math.round((x.t - l[0].t) * 0.09)), durs = T.map((t, k) => (k + 1 < T.length ? T[k + 1] - t : k ? T[k] - T[k - 1] : 3000));
  const im = l.map((x, k) => ({ dts: T[k], pts: T[k], dur: durs[k], cle: x.cle, octets: x.donnee.length, donnee: x.donnee }));
  const son = pisteSon(fichier, plan, depart, fin);
  return ecrire([{ sorte: 'vide', echelle: E, largeur, hauteur, entree: entreeVideo({ type: 'avc1', confNom: 'avcC', conf, largeur, hauteur, couleur }), images: im }, ...(son ? [son] : [])]);
}
export const depart = debut;
