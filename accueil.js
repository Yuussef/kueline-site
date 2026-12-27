// Accueil : apparitions légères au défilement, et la réponse qui passe de l'ordinateur au téléphone. Une seule fois chacune.
// Rien n'est caché sans ce script, ni quand la personne a demandé moins d'animations.
"use strict";
(() => {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const vu = new IntersectionObserver((liste) => {
    for (const e of liste) if (e.isIntersecting) { vu.unobserve(e.target); e.target.classList.add("vu"); }
  }, { threshold: .2 });
  for (const e of document.querySelectorAll(".comparateur, .duo, .fonction, .ecran, .trajet, .marches, .tarifs")) {
    if (e.getBoundingClientRect().top < innerHeight) continue;  // déjà à l'écran : ne pas le faire disparaître
    e.classList.add("arrive"); vu.observe(e);
  }
})();
