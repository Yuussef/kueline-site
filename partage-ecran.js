// Illustration uniquement. Le contrôle du masquage appartient à l'application Windows.
"use strict";
(() => {
  const scene = document.querySelector(".comparateur");
  if (!scene) return;
  const curseur = scene.querySelector("input");
  const vues = scene.querySelectorAll("[data-vue]");
  const theme = scene.querySelector(".theme-partage");
  const anglais = document.documentElement.lang === "en";
  const mobile = matchMedia("(max-width: 760px)");
  function orienter() {
    curseur.setAttribute("aria-orientation", mobile.matches ? "vertical" : "horizontal");
  }

  function afficher() {
    const position = curseur.valueAsNumber;
    scene.style.setProperty("--coupe", position + "%");
    for (const bouton of vues) {
      bouton.setAttribute("aria-pressed", bouton.dataset.vue === curseur.value ? "true" : "false");
    }
    const texte = position === 100 ? vues[0].textContent : position === 0 ? vues[1].textContent
      : anglais ? `Participants’ view ${position}%, your view ${100 - position}%`
      : `Vue des participants ${position} %, votre vue ${100 - position} %`;
    curseur.setAttribute("aria-valuetext", texte);
  }

  curseur.addEventListener("input", afficher);
  for (const bouton of vues) {
    bouton.addEventListener("click", () => {
      // Un deuxième clic rétablit la comparaison.
      curseur.value = curseur.value === bouton.dataset.vue ? curseur.defaultValue : bouton.dataset.vue;
      afficher();
    });
  }
  theme.addEventListener("click", () => {
    const clair = scene.classList.toggle("clair");
    theme.setAttribute("aria-pressed", String(clair));
  });
  orienter();
  mobile.addEventListener("change", orienter);
  afficher();
  for (const el of scene.querySelectorAll("[hidden]")) el.hidden = false;
})();
