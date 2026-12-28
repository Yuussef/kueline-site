// Téléchargement, connexion Google (Supabase, PKCE), état du compte et abonnement. Aucun secret ici.
"use strict";
const $ = (id) => document.getElementById(id);
const KS = window.KS, C = KS.C, t = KS.t;
let compte = null;
function dire(texte) { $("message").textContent = texte; $("message").hidden = !texte; }

// ---------- offres envisagées après la bêta : un clic compté, rien n'est vendu ----------
for (const b of document.querySelectorAll(".vote")) b.onclick = () => {
  const compte = KS.noter("offre_" + b.dataset.offre);
  for (const x of document.querySelectorAll(".vote")) x.disabled = true;
  $("merciOffre").textContent = compte ? t("Merci, votre choix est noté, sans votre nom.", "Thank you, your choice is recorded, without your name.")
    : t("Vos visites ne sont pas comptées sur ce navigateur : votre choix n'a pas été noté. Écrivez-le plutôt au support.", "Your visits are not counted in this browser, so your choice was not recorded. Write it to support instead.");
};

// ---------- compte : un menu dans l'en-tête, le détail sur compte.html ----------
async function afficher(c) {
  compte = c;
  $("compteHaut").hidden = !C.url || !!c;
  KS.abonneA(c);
  KS.menu($("menuCompte"), { compte: c, profil: c && await KS.profil(), surQuitter: () => { afficher(null); dire(""); } });
}
async function ouvrir(bouton, action, corps) {
  bouton.disabled = true; dire("");
  try {
    const { url, paiement } = await KS.appeler(action, corps);
    if (paiement) sessionStorage.setItem("paiement", paiement); // relu au retour, sur la page du compte
    if (!/^https:\/\/|^http:\/\/127\.0\.0\.1:/.test(url)) throw new Error("adresse");
    location.href = url;
  } catch {
    dire(KS.connecte ? t("La page de paiement ne répond pas. Réessayez dans un instant.", "The payment page isn't responding. Try again in a moment.") : t("Reconnectez-vous pour continuer.", "Sign in again to continue."));
    if (!KS.connecte) afficher(null);
  } finally { bouton.disabled = false; }
}
// l'écran du compte montre les moyens de connexion et les conditions
$("compteHaut").onclick = () => { location.href = "compte.html"; };
// depuis le prix : connexion d'abord si besoin, puis paiement
KS.offres((bouton, choix) => {
  if (compte?.abonne) return void (location.href = "compte.html#choix"); // le changement d'offre se confirme sur la page du compte
  if (compte) return ouvrir(bouton, "payer", choix);
  if (!C.url) return dire(t("Les comptes ouvrent bientôt.", "Accounts open soon."));
  location.href = `compte.html?offre=${choix.offre}&rythme=${choix.rythme}`; // choisir comment se connecter, puis payer
});

(async () => {
  // « Se connecter » reste caché tant qu'on ne sait pas si la personne est connectée
  const q = new URLSearchParams(location.search);
  // retour du paiement vers l'ancienne adresse : la page du compte affiche le résultat
  if (q.get("paiement")) return location.replace("compte.html" + location.search);
  if (location.search) history.replaceState(null, "", location.pathname + location.hash); // le code de connexion ne reste pas dans l'adresse
  const reussie = await KS.terminer(q); if (reussie && q.get("code")) KS.noter("connecte");
  const apres = sessionStorage.getItem("apres"); sessionStorage.removeItem("apres");
  const dossier = !KS.EN && sessionStorage.getItem("langue") === "en" ? "en/" : ""; sessionStorage.removeItem("langue"); // Google renvoie à la racine
  if (!reussie && dossier) return location.replace("en/?echec=1");
  if (!reussie || q.get("echec")) dire(t("La connexion n'a pas abouti. Réessayez.", "Sign-in didn't complete. Try again."));
  if (apres === "admin" && KS.connecte) return location.replace("admin.html"); // connexion demandée par l'espace administrateur
  if (apres === "compte" && KS.connecte) return location.replace(dossier + "compte.html");
  if (!KS.connecte) return afficher(null);
  // connecté : le menu s'affiche tout de suite avec le profil gardé, l'état du compte suit
  const p = await KS.profil();
  if (p) KS.menu($("menuCompte"), { compte: { email: p.email, admin: false }, profil: p, surQuitter: () => { afficher(null); dire(""); } });
  let c = null;
  try { c = await KS.appeler("etat"); } catch { if (KS.connecte) dire(t("Le serveur ne répond pas. Rechargez la page dans un instant.", "The server isn't responding. Reload the page in a moment.")); }
  if (c || !KS.connecte) await afficher(c);
  const [demande, offre, rythme] = (apres || "").split(":");
  const bouton = demande === "payer" && document.querySelector(`.choisir[data-offre="${offre === "pro" ? "pro" : "essentiel"}"]`);
  if (c && bouton && !c.abonne) { KS.choisirRythme(rythme); return ouvrir(bouton, "payer", { offre: bouton.dataset.offre, rythme: rythme === "an" ? "an" : "mois" }); }
})();
