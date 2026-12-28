// La simulation de l'accueil : on choisit un métier, la question arrive, Kueline prépare puis écrit sa réponse.
// Les textes viennent de demo-fr.js ou demo-en.js. Sans script, la première réponse reste affichée.
"use strict";
(() => {
  const TEXTES = window.KUELINE_DEMO, zone = document.getElementById("exemples"), fenetre = zone.querySelector(".simulation");
  const un = (s) => zone.querySelector(s), tous = (s) => [...zone.querySelectorAll(s)], t = window.KS.t;
  const question = un(".k-question"), reponse = un(".k-reponse"), statut = un(".k-statut"), annonce = document.getElementById("annonceDemo");
  const metiers = tous("[data-metier]"), suites = tous("[data-suite]"), rejouer = un(".rejouer span");
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  let metier = "vente", numero = 0, suite = "base", passage = 0;  // passage : un nouveau numéro arrête l'animation en cours

  const scenario = () => TEXTES[metier][numero];
  const creer = (nom, classe, texte) => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte) e.textContent = texte; return e; };
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

  // une réponse : la phrase à dire, puis une liste numérotée, un exemple ou du code
  function construire([dire, ...reste]) {
    const blocs = [creer("p", "k-dire", dire)], liste = reste.length > 2 && !reste.some((x) => x.code);
    if (liste) { const ol = creer("ol"); for (const x of reste) ol.append(creer("li", "", x)); blocs.push(ol); }
    else for (const x of reste) {
      if (!x.code) { blocs.push(creer("p", "", x)); continue; }
      const pre = creer("pre"); pre.tabIndex = 0; pre.append(creer("code", "", x.code)); blocs.push(pre);
    }
    reponse.replaceChildren(...blocs);
  }
  const lignes = () => [...reponse.querySelectorAll("li, :scope > p:not(.k-dire), pre")];
  function etape(nom) {
    fenetre.dataset.etape = nom;
    statut.textContent = nom === "prepare" ? t("Kueline prépare une réponse", "Kueline is preparing an answer") : t("À l'écoute", "Listening");
    rejouer.textContent = nom === "fini" ? t("Rejouer", "Replay") : t("Voir le résultat", "Skip to the answer");
  }
  function boutons() {
    for (const b of metiers) b.setAttribute("aria-pressed", String(b.dataset.metier === metier));
    for (const b of suites) { b.hidden = !scenario()[b.dataset.suite]; b.setAttribute("aria-pressed", String(b.dataset.suite === suite)); }
  }
  function resultat() {
    passage++;
    question.textContent = scenario().question; construire(scenario()[suite]); boutons(); etape("fini");
  }
  // lecteurs d'écran : la réponse entière, une seule fois, et seulement après une action de la personne
  function dire() { annonce.textContent = `${suite === "base" ? scenario().question + " " : ""}${scenario()[suite].map((x) => x.code || x).join(" ")}`; }

  async function mots(el, texte, ms, moi) {
    const liste = texte.split(" ");
    el.textContent = "";
    for (let i = 1; i <= liste.length; i++) { if (moi !== passage) return; el.textContent = liste.slice(0, i).join(" "); await attendre(ms); }
  }
  async function ecrire(moi) {
    construire(scenario()[suite]);
    const reste = lignes(); for (const x of reste) x.classList.add("attend");
    etape("ecrit");
    await mots(reponse.querySelector(".k-dire"), scenario()[suite][0], 38, moi);
    for (const x of reste) { if (moi !== passage) return; x.classList.remove("attend"); await attendre(170); }
    if (moi === passage) etape("fini");
  }
  async function jouer() {
    suite = "base";
    if (calme.matches) return resultat();
    const moi = ++passage;
    boutons(); construire(scenario().base); question.textContent = ""; etape("ecoute");
    await attendre(500); if (moi !== passage) return;
    await mots(question, scenario().question, 85, moi); if (moi !== passage) return;
    etape("prepare"); await attendre(800); if (moi !== passage) return;
    await ecrire(moi);
  }

  for (const b of metiers) b.onclick = () => { metier = b.dataset.metier; numero = 0; jouer(); dire(); };
  for (const b of suites) b.onclick = () => {
    suite = suite === b.dataset.suite ? "base" : b.dataset.suite;  // un deuxième clic revient à la première réponse
    if (calme.matches) resultat(); else { const moi = ++passage; question.textContent = scenario().question; boutons(); ecrire(moi); }
    dire();
  };
  un(".autre").onclick = () => { numero = (numero + 1) % TEXTES[metier].length; jouer(); dire(); };
  un(".rejouer").onclick = () => { if (fenetre.dataset.etape === "fini") jouer(); else resultat(); };
  un(".k-repondre").onclick = () => { suite = "base"; resultat(); dire(); };  // comme dans l'app : la réponse, tout de suite
  document.querySelector(".voir-demo").addEventListener("click", () => { jouer(); });
  for (const e of zone.querySelectorAll(".metiers, .k-repondre, .k-suites, .essai-commandes")) e.hidden = false;
  boutons();

  // une seule lecture automatique, la première fois que la fenêtre est visible
  if (!calme.matches) {
    const vu = new IntersectionObserver(([e]) => { if (e.isIntersecting) { vu.disconnect(); if (!passage) jouer(); } }, { threshold: .3 });
    vu.observe(fenetre);
  }
})();
