// Page « Mon compte » : profil Google, abonnement, temps d'écoute, session et suppression. Aucun secret ici.
"use strict";
const $ = (id) => document.getElementById(id);
const KS = window.KS, C = KS.C;
let compte = null;

function dire(texte) { $("message").textContent = texte; $("message").hidden = !texte; }
if (C.prix > 0) for (const e of document.querySelectorAll(".tarif"))
  e.textContent = (C.prix / 100).toLocaleString("fr-FR", { minimumFractionDigits: C.prix % 100 ? 2 : 0 }) + "\u00a0€";
if (C.telechargement) for (const a of document.querySelectorAll(".telecharger")) a.href = C.telechargement;

function vue(nom) {
  $("chargement").hidden = nom !== "chargement";
  $("invite").hidden = nom !== "invite";
  $("tableau").hidden = nom !== "tableau";
}

function remplir(c, p) {
  compte = c;
  p = p || { nom: "", photo: "", email: c.email, depuis: "" }; // profil Google indisponible : l'e-mail suffit
  const prix = (c.prix || C.prix || 1000) / 100;
  const euros = prix.toLocaleString("fr-FR", { minimumFractionDigits: prix % 1 ? 2 : 0 }) + "\u00a0€";

  // profil
  $("photo").replaceChildren(KS.pastille(p, 88));
  $("nom").textContent = p?.nom || KS.prenom(p) || "Votre compte";
  $("adresse").textContent = c.email;
  $("depuis").textContent = p?.depuis ? `Membre depuis ${new Date(p.depuis).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}` : "";
  document.title = `${p?.nom || "Mon compte"} · Kueline`;

  // statut
  const essaiFini = !c.abonne && Math.round(c.reste) <= 0;
  const beta = !!(c.beta || C.beta);
  const [statut, classe] = c.bloque ? ["Suspendu", "rouge"] : beta && !c.abonne ? (essaiFini ? ["Temps utilisé", "gris"] : ["Bêta", "bleu"]) : c.abonne ? (c.resilie ? ["Résilié", "orange"] : ["Abonné", "vert"])
    : essaiFini ? ["Essai terminé", "gris"] : ["Essai gratuit", "bleu"];
  $("statut").textContent = statut; $("statut").className = "statut " + classe;

  // abonnement
  const jour = KS.date(c.fin);
  $("titreAbonnement").textContent = beta && !c.abonne ? "Offre" : "Abonnement";
  if (beta && !c.abonne) {
    $("formule").textContent = "Bêta gratuite";
    $("detailFormule").textContent = "Kueline est gratuit pendant la bêta. Rien n'est jamais débité.";
  } else if (c.abonne) {
    $("formule").textContent = `Kueline, ${euros} par mois`;
    $("detailFormule").textContent = c.resilie ? `Résilié : votre accès reste actif jusqu'au ${jour}, puis s'arrête sans autre paiement.`
      : `Prochain paiement de ${euros} le ${jour}. Sans engagement.`;
  } else {
    $("formule").textContent = "Pas d'abonnement";
    $("detailFormule").textContent = `${euros} par mois pour ${KS.duree(c.quota || 36000)} d'écoute, sans engagement.`;
  }
  $("abonner").hidden = !!c.abonne || beta; $("gerer").hidden = !c.abonne; $("aideGerer").hidden = !c.abonne;

  // temps d'écoute
  let reste, total, titre, detail;
  if (c.abonne && typeof c.reste_mois === "number") {
    reste = Math.max(0, c.reste_mois); total = c.quota || 36000;
    titre = reste > 0 ? `${KS.duree(reste)} restantes` : "Heures du mois utilisées";
    detail = (total - reste >= 60 ? `${KS.duree(total - reste)} utilisées sur ${KS.duree(total)}. ` : `Rien d'utilisé sur vos ${KS.duree(total)} ce mois-ci. `)
      + (c.resilie ? `Votre accès s'arrête le ${jour}.` : `Vos heures reviennent le ${jour}.`);
    if (c.alerte && reste > 0) detail += " Plus de 80 % de vos heures sont utilisées.";
  } else if (beta) {
    reste = Math.max(0, Math.round(c.reste || 0)); total = 0;
    titre = reste > 0 ? `${KS.duree(reste)} restantes` : "Temps offert utilisé";
    detail = reste > 0 ? "Temps d'écoute offert pendant la bêta. Il ne baisse pas en pause."
      : "Besoin de plus ? Écrivez au support : nous pouvons vous offrir du temps en plus.";
  } else {
    reste = Math.max(0, Math.round(c.reste || 0)); total = 180;
    titre = reste > 0 ? `${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, "0")} s restantes` : "Essai terminé";
    detail = reste > 0 ? "Votre essai gratuit : 3 minutes d'écoute, sans carte bancaire." : "Abonnez-vous pour continuer à utiliser Kueline.";
  }
  $("resteEcoute").textContent = titre;
  $("jauge").hidden = !total; // bêta : le temps offert varie d'un compte à l'autre, pas de jauge
  const pct = total > 0 ? Math.round((reste / total) * 100) : 0;
  $("jauge").setAttribute("aria-valuenow", String(pct));
  $("jauge").setAttribute("aria-valuetext", `${KS.duree(reste)} restantes sur ${KS.duree(total)}`);
  $("jaugePlein").style.width = pct + "%";
  $("jauge").classList.toggle("basse", pct <= 20);
  $("detailEcoute").textContent = detail;

  // aide, administration, menu
  const support = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.support || "") ? c.support : "";
  $("ecrire").hidden = !support; if (support) $("ecrire").href = "mailto:" + support;
  if (c.bloque) dire(`Votre compte est suspendu. ${support ? "Écrivez au support : " + support : "Contactez le support."}`);
  $("ligneAdmin").hidden = !c.admin;
  KS.menu($("menuCompte"), { compte: c, profil: p, surQuitter: deconnecte });
}

function deconnecte() { compte = null; document.title = "Mon compte · Kueline"; KS.menu($("menuCompte"), { compte: null }); dire("Vous êtes déconnecté."); vue("invite"); }

async function charger() {
  vue("chargement");
  try {
    const [c, p] = await Promise.all([KS.appeler("etat"), KS.profil()]);
    remplir(c, p); vue("tableau");
    return c;
  } catch {
    if (!KS.connecte) { vue("invite"); return null; }
    vue("invite"); $("invite").hidden = true;
    dire("Le serveur ne répond pas. Rechargez la page dans un instant.");
    return null;
  }
}

async function ouvrir(bouton, action) {
  bouton.disabled = true; dire("");
  try {
    const { url } = await KS.appeler(action);
    if (!/^https:\/\/|^http:\/\/127\.0\.0\.1:/.test(url)) throw new Error("adresse");
    location.href = url;
  } catch {
    dire(KS.connecte ? "La page de paiement ne répond pas. Réessayez dans un instant." : "Reconnectez-vous pour continuer.");
    if (!KS.connecte) deconnecte();
  } finally { bouton.disabled = false; }
}

$("connexion").onclick = async (e) => { e.currentTarget.disabled = true; if (!(await KS.connecter("compte"))) { e.currentTarget.disabled = false; dire("Les comptes ouvrent bientôt."); } };
$("abonner").onclick = (e) => ouvrir(e.currentTarget, "payer");
$("gerer").onclick = (e) => ouvrir(e.currentTarget, "gerer");
$("quitter").onclick = () => { KS.quitter(); deconnecte(); };
$("supprimer").onclick = () => { $("supprimerAbonnement").hidden = !(compte?.abonne && !compte.resilie); $("fenetreSupprimer").showModal(); };
$("garder").onclick = () => $("fenetreSupprimer").close();
$("fenetreSupprimer").addEventListener("click", (e) => { if (e.target === $("fenetreSupprimer")) $("fenetreSupprimer").close(); });
$("confirmerSuppression").onclick = async (e) => {
  const b = e.currentTarget; b.disabled = true;
  try {
    await KS.appeler("supprimer", { confirmation: true });
    $("fenetreSupprimer").close(); KS.quitter(); compte = null;
    KS.menu($("menuCompte"), { compte: null });
    vue("invite");
    dire("Votre compte est supprimé. Vous pouvez aussi supprimer Kueline.exe de votre PC.");
  } catch {
    $("fenetreSupprimer").close();
    dire(KS.connecte ? "La suppression n'a pas abouti. Réessayez dans un instant." : "Reconnectez-vous pour supprimer votre compte.");
    if (!KS.connecte) deconnecte();
  } finally { b.disabled = false; }
};

(async () => {
  const q = new URLSearchParams(location.search);
  if (location.search) history.replaceState(null, "", location.pathname);
  if (!C.url) { vue("invite"); return dire("Les comptes ouvrent bientôt."); }
  if (!KS.connecte) return vue("invite");
  let c = await charger();
  if (q.get("paiement") === "annule") dire("Paiement annulé : rien n'a été débité.");
  if (q.get("paiement") === "ok") {
    dire("Paiement reçu. J'active votre abonnement…");
    for (let i = 0; i < 15 && c && !c.abonne; i++) {
      await new Promise((f) => setTimeout(f, 2000));
      try { c = await KS.appeler("etat"); remplir(c, await KS.profil()); } catch { /* on réessaie */ }
    }
    dire(c?.abonne ? "Votre abonnement est actif. Vous pouvez revenir à Kueline." : "L'activation prend plus de temps que prévu. Rechargez la page dans quelques minutes.");
  }
})();
