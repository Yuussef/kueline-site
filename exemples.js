// « Une phrase à dire, tout de suite » : on choisit un métier, la question arrive et la réponse s'écrit.
// Les textes sont dans la page (data-question, data-reponse) ; sans script, le premier exemple reste affiché.
"use strict";
(() => {
  const zone = document.getElementById("exemples"), choix = zone.querySelector(".choix-metier"), boutons = choix.querySelectorAll("button");
  const question = zone.querySelector(".ex-question"), reponse = zone.querySelector(".ex-reponse"), annonce = zone.querySelector("[role=status]");
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  let minuteur = 0;
  for (const b of boutons) b.addEventListener("click", () => {
    clearInterval(minuteur);
    for (const x of boutons) x.setAttribute("aria-pressed", String(x === b));
    question.textContent = b.dataset.question;
    annonce.textContent = `${b.dataset.question} ${b.dataset.reponse}`;  // lecteur d'écran : la phrase entière, une seule fois
    if (calme.matches) { reponse.textContent = b.dataset.reponse; return; }
    const mots = b.dataset.reponse.split(" "); let n = 0;
    reponse.textContent = "";
    minuteur = setInterval(() => { reponse.textContent = mots.slice(0, ++n).join(" "); if (n >= mots.length) clearInterval(minuteur); }, 70);
  });
  choix.hidden = false;
})();
