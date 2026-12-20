// Téléchargement, connexion Google (Supabase, PKCE), état du compte et abonnement. Aucun secret ici.
"use strict";
const $ = (id) => document.getElementById(id);
const KS = window.KS, C = KS.C;
let compte = null;
function dire(texte) { $("message").textContent = texte; $("message").hidden = !texte; }
const heures = (s) => KS.duree(s);

// ---------- prix et heures : réglés par deployer.ps1 (config.js) ----------
if (C.prix > 0) for (const e of document.querySelectorAll(".tarif"))
  e.textContent = (C.prix / 100).toLocaleString("fr-FR", { minimumFractionDigits: C.prix % 100 ? 2 : 0 }) + "\u00a0€";
if (C.heures > 0) for (const e of document.querySelectorAll(".heures")) e.textContent = heures(C.heures * 3600).replace(" ", "\u00a0");

// ---------- téléchargement : pour tout le monde, le compte se crée dans l'app ----------
const windows = /Windows/i.test(navigator.userAgent), mac = /Macintosh|Mac OS X/i.test(navigator.userAgent);
const avecMac = !!C.telechargementMac;
if (avecMac) {
  for (const e of document.querySelectorAll(".systemes")) e.textContent = e.textContent.replace("Windows 10 ou 11", "Windows 10 ou 11, ou Mac à puce Apple");
  document.documentElement.classList.add("avec-mac");
  $("mac").hidden = false;
  for (const a of document.querySelectorAll(".telecharger-mac")) {
    a.hidden = false; a.href = C.telechargementMac;
    a.addEventListener("click", () => {
      dire("Ensuite, suivez les étapes « Installer sur Mac » : deux autorisations à donner au premier lancement.");
      setTimeout(() => $("mac").scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    });
  }
  if (mac) {  // sur un Mac, le bouton Mac passe en premier
    const haut = document.querySelector(".accroche .telecharger"), hautMac = document.querySelector(".accroche .telecharger-mac");
    haut.classList.remove("principal"); hautMac.classList.add("principal"); haut.before(hautMac);
  }
}
else {  // version Mac pas encore publiée : bouton grisé « bientôt »
  for (const a of document.querySelectorAll(".telecharger-mac")) {
    a.hidden = false; a.classList.add("bientot"); a.removeAttribute("href");
    a.setAttribute("aria-disabled", "true"); a.title = "La version Mac arrive prochainement";
    a.lastChild.textContent = "Prochainement sur Mac";
  }
}
for (const a of document.querySelectorAll(".telecharger")) {
  if (C.telechargement) a.href = C.telechargement;
  a.addEventListener("click", (e) => {
    if (!C.telechargement) { e.preventDefault(); dire("Le téléchargement ouvre bientôt."); return $("message").scrollIntoView({ block: "center" }); }
    if (mac && avecMac) dire("C'est la version Windows : sur ce Mac, prenez « Télécharger pour Mac ».");
    else if (mac) dire("La version Mac arrive prochainement. Pour l'instant, Kueline fonctionne sur Windows 10 et 11 : ouvrez cette page sur votre PC.");
    else if (!windows) dire("Kueline fonctionne sur Windows 10 et 11" + (avecMac ? " et sur Mac" : "") + " : ouvrez cette page sur votre ordinateur pour l'installer.");
  });
}
// ---------- installateur signé par Microsoft (Store) sur le bouton Windows ; KuelineSetup.exe en second ----------
if (C.installateurExe) {
  document.documentElement.classList.add("avec-store");
  for (const a of document.querySelectorAll(".lien-exe")) { a.hidden = false; a.href = C.installateurExe; }
}
addEventListener("scroll", () => document.querySelector(".haut").classList.toggle("defile", scrollY > 8), { passive: true });

// ---------- compte : un menu dans l'en-tête, le détail sur compte.html ----------
async function afficher(c) {
  compte = c;
  $("compteHaut").hidden = !C.url || !!c;
  $("abonnerPrix").textContent = c?.abonne ? "Gérer l'abonnement" : "S'abonner";
  KS.menu($("menuCompte"), { compte: c, profil: c && await KS.profil(), surQuitter: () => { afficher(null); dire(""); } });
}
async function ouvrir(bouton, action) {
  bouton.disabled = true; dire("");
  try {
    const { url } = await KS.appeler(action);
    if (!/^https:\/\/|^http:\/\/127\.0\.0\.1:/.test(url)) throw new Error("adresse");
    location.href = url;
  } catch {
    dire(KS.connecte ? "La page de paiement ne répond pas. Réessayez dans un instant." : "Reconnectez-vous pour continuer.");
    if (!KS.connecte) afficher(null);
  } finally { bouton.disabled = false; }
}
$("compteHaut").onclick = async (e) => { e.currentTarget.disabled = true; if (!(await KS.connecter())) { e.currentTarget.disabled = false; dire("Les comptes ouvrent bientôt."); } };
// depuis le prix : connexion d'abord si besoin, puis paiement
$("abonnerPrix").onclick = (e) => {
  if (compte) return ouvrir(e.currentTarget, compte.abonne ? "gerer" : "payer");
  if (!C.url) return dire("Les comptes ouvrent bientôt.");
  KS.connecter("payer");
};

(async () => {
  // « Se connecter » reste caché tant qu'on ne sait pas si la personne est connectée
  const q = new URLSearchParams(location.search);
  // retour de Stripe vers l'ancienne adresse : la page du compte affiche le résultat
  if (q.get("paiement")) return location.replace("compte.html?paiement=" + encodeURIComponent(q.get("paiement")));
  if (location.search) history.replaceState(null, "", KS.RACINE); // le code de connexion ne reste pas dans l'adresse
  if (!(await KS.terminer(q))) dire("La connexion n'a pas abouti. Réessayez.");
  const apres = sessionStorage.getItem("apres"); sessionStorage.removeItem("apres");
  if (apres === "admin" && KS.connecte) return location.replace("admin.html"); // connexion demandée par l'espace administrateur
  if (apres === "compte" && KS.connecte) return location.replace("compte.html");
  if (!KS.connecte) return afficher(null);
  // connecté : le menu s'affiche tout de suite avec le profil gardé, l'état du compte suit
  const p = await KS.profil();
  if (p) KS.menu($("menuCompte"), { compte: { email: p.email, admin: false }, profil: p, surQuitter: () => { afficher(null); dire(""); } });
  let c = null;
  try { c = await KS.appeler("etat"); } catch { if (KS.connecte) dire("Le serveur ne répond pas. Rechargez la page dans un instant."); }
  if (c || !KS.connecte) await afficher(c);
  if (c && apres === "payer" && !c.abonne) return ouvrir($("abonnerPrix"), "payer");
})();
