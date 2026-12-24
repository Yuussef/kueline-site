// Mesure d'audience de Kueline : envoyée à notre serveur seulement. Rien n'est écrit dans le navigateur du visiteur
// (ni cookie, ni identifiant), et rien n'est envoyé s'il a demandé à ne pas être suivi ou s'il a refusé la mesure.
"use strict";
window.noterMesure = () => false; // remplacée plus bas quand la visite est comptée
(() => {
  const EN = document.documentElement.lang === "en", t = (fr, en) => (EN ? en : fr);
  const C = window.SOUFFLEUR || {}, NON = "kueline-sans-mesure";
  const refus = () => { try { return localStorage.getItem(NON) === "1"; } catch { return false; } };
  const signal = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";

  // page Confidentialité : le bouton pour refuser, seule chose gardée dans le navigateur, et seulement si on clique
  const bouton = document.getElementById("refuserMesure"), etat = document.getElementById("etatMesure");
  if (bouton) {
    const montrer = () => {
      etat.textContent = signal ? t("Votre navigateur demande de ne pas être suivi : vos visites ne sont pas comptées.", "Your browser asks not to be tracked: your visits are not counted.")
        : refus() ? t("Vos visites ne sont pas comptées sur ce navigateur.", "Your visits are not counted in this browser.") : t("Vos visites sont comptées, de façon anonyme.", "Your visits are counted anonymously.");
      bouton.textContent = refus() ? t("Accepter la mesure d'audience", "Allow visit counting") : t("Refuser la mesure d'audience", "Refuse visit counting");
      bouton.hidden = signal;
    };
    bouton.onclick = () => { try { if (refus()) localStorage.removeItem(NON); else localStorage.setItem(NON, "1"); } catch { /* navigateur sans stockage */ } montrer(); };
    montrer();
  }
  if (!C.url || signal || refus() || navigator.webdriver) return;

  // texte simple et sans identifiants : une seule requête, qui part même quand la page se ferme
  const envoyer = (d) => { if (!refus()) fetch(`${C.url}/functions/v1/souffleur/mesure`, { method: "POST", body: JSON.stringify(d), keepalive: true, credentials: "omit" }).catch(() => {}); };
  const page = location.pathname.split("/").pop().replace(/\.html$/, "") || "accueil";
  const nom = (EN ? "en-" : "") + (page === "index" || page === "en" ? "accueil" : page), q = new URLSearchParams(location.search);
  window.noterMesure = (n) => { envoyer({ t: "action", n }); return !refus(); };
  if (q.get("code") || q.get("error") || q.get("paiement")) return; // simple passage, au retour de Google ou de Stripe
  let referent = "";
  try { referent = new URL(document.referrer).origin; } catch { /* accès direct */ }
  envoyer({ t: "vue", n: nom, r: referent, z: Intl.DateTimeFormat().resolvedOptions().timeZone,
    u: { source: q.get("utm_source") || undefined, campagne: q.get("utm_campaign") || undefined } });

  // temps passé, page visible seulement : un signe par minute pendant 10 minutes au plus, puis au départ
  let debut = document.hidden ? 0 : Date.now(), signes = 0;
  const temps = () => { const s = debut ? Math.round((Date.now() - debut) / 1000) : 0; debut = document.hidden ? 0 : Date.now(); if (s > 0) envoyer({ t: "temps", s: Math.min(s, 90) }); };
  setInterval(() => { if (!document.hidden && signes < 10) { signes++; temps(); } }, 60_000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { if (signes < 10) temps(); debut = 0; } else debut = Date.now(); });

  // un clic sur « Télécharger » n'a de sens que depuis Windows ; ailleurs, il est compté à part
  const PC = /Windows/i.test(navigator.userAgent), COMPTE = page === "compte";
  const CLICS = [[".telecharger[href]", COMPTE ? "telechargement" : PC ? "telecharger" : "pas_windows"], [".lien-exe", COMPTE ? "telechargement" : PC ? "telecharger_exe" : "pas_windows"],
    ["#sonPub", "video_son"], ["#connexion", "connexion"], ["#abonnerPrix, #abonner", "abonner"], [".contact", "contact"]];
  document.addEventListener("click", (e) => {
    const a = CLICS.find(([s]) => e.target.closest?.(s));
    if (a) window.noterMesure(a[1]);
  }, true);
})();
