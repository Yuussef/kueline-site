// La démonstration de l'accroche : une question arrive, la réponse s'écrit mot par mot, comme dans l'app.
// Rien n'est envoyé nulle part : les questions et les réponses sont écrites ici, d'avance.
"use strict";
(() => {
  const demo = document.querySelector(".demo");
  if (!demo) return;
  const q = (s) => demo.querySelector(s);
  const etat = q(".demo-etat"), question = q(".demo-question"), phrase = q(".demo-phrase"), points = q(".demo-points"), puces = q(".demo-puces");
  const EXEMPLES = [
    {
      question: "Pourquoi votre offre est plus chère que celle du concurrent ?",
      phrase: "Parce qu'on ne vend pas le même résultat : notre prix inclut la mise en place et le suivi, que vous paieriez à part ailleurs.",
      points: ["Je compare le coût total sur un an, pas le prix d'entrée.",
               "Je cite un résultat que le client peut vérifier : délai, temps gagné.",
               "Je propose une option plus légère plutôt qu'une remise."],
    },
    {
      question: "On priorise comment la roadmap du trimestre ?",
      phrase: "On part de l'objectif du trimestre, et on garde seulement ce qui le fait bouger de façon mesurable.",
      points: ["Chaque sujet reçoit un score : impact, effort, confiance.",
               "On réserve environ 20 % du temps à la dette et aux imprévus.",
               "On dit clairement ce qui ne sera pas fait, et pourquoi."],
    },
    {
      question: "Les virtual threads, ça change quoi ?",
      phrase: "Avec Java 21, on peut lancer des milliers de tâches qui attendent sans épuiser les threads du système.",
      points: ["Ils sont gérés par la JVM, pas par l'OS : ils coûtent très peu.",
               "Parfait pour du code qui attend : appels HTTP, base de données.",
               "Inutile pour du calcul pur : le nombre de cœurs reste la limite."],
    },
  ];
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  const attendre = (ms) => new Promise((f) => setTimeout(f, ms));
  let visible = false, tour = 0;

  // `mot` devient du code, comme dans l'app
  function morceaux(texte) {
    return texte.split(/(`[^`]+`)/).filter(Boolean).flatMap((m) =>
      m.startsWith("`") ? [{ code: m.slice(1, -1) }] : m.split(/(?<=\s)/).map((t) => ({ t })));
  }
  function poser(el, m) {
    if (m.code) { const c = document.createElement("code"); c.textContent = m.code; el.append(c); }
    else el.append(m.t);
  }
  async function taper(el, texte, vitesse) {
    el.classList.add("tape");  // le curseur clignote là où le texte s'écrit
    for (const m of morceaux(texte)) {
      while (!visible) await attendre(200);  // hors de l'écran : on fait une pause
      poser(el, m);
      await attendre(vitesse);
    }
    el.classList.remove("tape");
  }
  function remplir(ex) {  // état final, sans animation
    question.textContent = ex.question;
    phrase.replaceChildren(); morceaux(ex.phrase).forEach((m) => poser(phrase, m));
    points.replaceChildren(...ex.points.map((p) => { const li = document.createElement("li"); morceaux(p).forEach((m) => poser(li, m)); return li; }));
    puces.hidden = false;
  }
  function vider() {
    question.textContent = ""; phrase.replaceChildren(); points.replaceChildren(); puces.hidden = true;
  }

  async function jouer() {
    for (;;) {
      const ex = EXEMPLES[tour++ % EXEMPLES.length];
      if (calme.matches) { remplir(ex); demo.dataset.etat = "ecoute"; etat.textContent = "À l'écoute"; return; }
      vider(); demo.dataset.etat = "ecoute"; etat.textContent = "À l'écoute";
      await attendre(700);
      await taper(question, ex.question, 70);
      demo.dataset.etat = "reflechit"; etat.textContent = "Réfléchit…";
      await attendre(650);
      demo.dataset.etat = "ecrit"; etat.textContent = "Écrit la réponse";
      await taper(phrase, ex.phrase, 55);
      for (const p of ex.points) {
        const li = document.createElement("li"); points.append(li);
        await taper(li, p, 38);
      }
      puces.hidden = false; demo.dataset.etat = "ecoute"; etat.textContent = "À l'écoute";
      await attendre(4200);
    }
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(demo);
  calme.addEventListener?.("change", () => { if (calme.matches) remplir(EXEMPLES[0]); });
  jouer();
})();
