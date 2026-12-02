/* Règles de la page iPhone, sans écran ni réseau. Testées par tests/logique.test.mjs. */
const J = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], MO = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], d2 = (n) => String(n).padStart(2, '0');
export const quandDit = (d, maintenant = new Date()) => `${d.toDateString() === maintenant.toDateString() ? 'Aujourd’hui' : `${J[d.getDay()][0].toUpperCase()}${J[d.getDay()].slice(1)} ${d.getDate()} ${MO[d.getMonth()]}`} à ${d2(d.getHours())}:${d2(d.getMinutes())}`;
/* à publier : l'heure est là (ou le rappel est parti) et ce n'est pas encore dit publié ; le post touché dans la notification passe devant */
export function aFaire(posts, envois, maintenant, vise = null) {
  const l = posts.filter((p) => p.reseaux?.tiktok && p.quand && !p.brouillon), etat = (p) => envois.get(p.id)?.etat, du = (p) => new Date(p.quand) <= maintenant || ['en_cours', 'a_verifier'].includes(etat(p));
  const ici = l.filter((p) => etat(p) && etat(p) !== 'publie' && (du(p) || p.id === vise)), fait = l.filter((p) => p.id === vise && etat(p) === 'publie');
  return { maintenant: [...ici, ...fait].sort((a, b) => (b.id === vise) - (a.id === vise) || new Date(a.quand) - new Date(b.quand)), bientot: l.filter((p) => !ici.includes(p) && etat(p) !== 'publie' && new Date(p.quand) > maintenant).slice(0, 8) };
}
