/* avant l'affichage : pas d'éclair clair en mode sombre */
try { const t = localStorage.getItem('vitrine-theme'); if (t && t !== 'auto') document.documentElement.dataset.theme = t; } catch (e) { /* rien */ }
