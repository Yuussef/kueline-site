// Page « Mon compte » : connexion, profil, abonnement, temps d'écoute, session et suppression. Aucun secret ici.
"use strict";
const $ = (id) => document.getElementById(id);
const KS = window.KS, C = KS.C, t = KS.t;
let compte = null, abonneAvant = false;

function dire(texte) { $("message").textContent = texte; $("message").hidden = !texte; }
const nombre = (n) => Number(n).toLocaleString(KS.LOC);
const reponses = (n) => t(`${nombre(n)} réponse${n > 1 ? "s" : ""} IA`, `${nombre(n)} AI answer${n > 1 ? "s" : ""}`);
const nomOffre = (o) => (o === "pro" ? "Pro" : t("Essentiel", "Essential"));
if (C.installateurExe) for (const a of document.querySelectorAll(".lien-exe")) { a.hidden = false; a.href = KS.direct("exe"); }
if (C.telechargement) for (const a of document.querySelectorAll(".telecharger")) a.href = KS.direct("windows"); // visible une fois connecté

// arrivé ici par un bouton « Télécharger » : le téléchargement part tout seul une fois connecté
const DEMANDE = "telecharger";
function lancerTelechargement(c) {
  const sorte = sessionStorage.getItem(DEMANDE); sessionStorage.removeItem(DEMANDE);
  if (!sorte) return;
  if (!/Windows/i.test(navigator.userAgent)) return dire(t("Votre compte est prêt. Ouvrez kueline.com sur votre PC Windows pour installer Kueline.", "Your account is ready. Open kueline.com on your Windows PC to install Kueline."));
  KS.noter("telechargement");
  $("apresTelechargement").hidden = false;
  dire(t(`Connecté avec ${c.email}. Votre téléchargement commence. S'il ne démarre pas, cliquez sur « Télécharger pour Windows » plus bas.`,
    `Signed in as ${c.email}. Your download is starting. If it doesn't, click “Download for Windows” below.`));
  location.href = KS.direct(sorte);
}

function vue(nom) {
  $("chargement").hidden = nom !== "chargement";
  $("invite").hidden = nom !== "invite";
  $("tableau").hidden = nom !== "tableau";
}

function remplir(c, p) {
  compte = c;
  p = p || { nom: "", photo: "", email: c.email, depuis: "" }; // profil indisponible : l'e-mail suffit

  // profil
  $("photo").replaceChildren(KS.pastille(p, 88));
  $("nom").textContent = p?.nom || KS.prenom(p) || t("Votre compte", "Your account");
  $("adresse").textContent = c.email;
  const par = p.par || "google", chez = KS.PAR[par];
  $("moyen").textContent = par === "email" ? t("Connecté par e-mail", "Signed in by email") : t(`Connecté avec ${chez}`, `Signed in with ${chez}`);
  for (const l of document.querySelectorAll("#logoMoyen svg")) l.toggleAttribute("hidden", l.dataset.par !== par);
  $("ligneNom").hidden = par === "email";
  $("texteNom").textContent = par === "azure" ? t("Votre nom vient de votre compte Microsoft. Modifiez-le chez Microsoft : Kueline le met à jour à votre prochaine connexion.", "Your name comes from your Microsoft account. Change it at Microsoft: Kueline updates it the next time you sign in.")
    : t("Ils viennent de votre compte Google. Modifiez-les chez Google : Kueline les met à jour à votre prochaine connexion.", "They come from your Google account. Change them at Google: Kueline updates them the next time you sign in.");
  $("titreNom").textContent = par === "azure" ? t("Nom", "Name") : t("Nom et photo", "Name and photo");
  $("lienNom").textContent = t(`Modifier chez ${chez}`, `Edit at ${chez}`);
  $("lienNom").href = par === "azure" ? "https://account.microsoft.com/profile" : "https://myaccount.google.com/personal-info";
  $("texteMotDePasse").textContent = par === "email" ? t("Kueline n'a pas de mot de passe : vous recevez un code par e-mail à chaque connexion.", "Kueline has no password: you get a code by email each time you sign in.")
    : t(`Kueline n'a pas de mot de passe : la connexion passe par ${chez}.`, `Kueline has no password: you sign in through ${chez}.`);
  $("lienSecurite").hidden = par === "email";
  $("lienSecurite").textContent = t(`Sécurité ${chez}`, `${chez} security`);
  $("lienSecurite").href = par === "azure" ? "https://account.microsoft.com/security" : "https://myaccount.google.com/security";
  $("depuis").textContent = p?.depuis ? `${t("Membre depuis", "Member since")} ${new Date(p.depuis).toLocaleDateString(KS.LOC, { month: "long", year: "numeric" })}` : "";
  document.title = `${p?.nom || t("Mon compte", "My account")} · Kueline`;

  // statut
  const essaiFini = !c.abonne && Math.round(c.reste) <= 0;
  const beta = !!(c.beta || C.beta);
  const [statut, classe] = c.bloque ? [t("Suspendu", "Suspended"), "rouge"] : beta && !c.abonne ? (essaiFini ? [t("Temps utilisé", "Time used up"), "gris"] : [t("Bêta", "Beta"), "bleu"]) : c.abonne ? (c.resilie ? [t("Résilié", "Cancelled"), "orange"] : [t("Abonné", "Subscribed"), "vert"])
    : essaiFini ? [t("Essai terminé", "Trial ended"), "gris"] : [t("Essai gratuit", "Free trial"), "bleu"];
  $("statut").textContent = statut; $("statut").className = "statut " + classe;

  // abonnement
  const jour = KS.date(c.fin);
  $("titreAbonnement").textContent = beta && !c.abonne ? t("Offre", "Plan") : t("Abonnement", "Subscription");
  if (beta && !c.abonne) {
    $("formule").textContent = t("Bêta gratuite", "Free beta");
    $("detailFormule").textContent = t("Kueline est gratuit pendant la bêta. Rien n'est jamais débité.", "Kueline is free during the beta. You are never charged.");
  } else if (c.abonne) {
    $("formule").textContent = `Kueline ${nomOffre(c.offre)}`;
    const prix = c.montant ? `${KS.prix(c.montant)} ${c.rythme === "an" ? t("par an", "per year") : t("par mois", "per month")}. ` : "";
    $("detailFormule").textContent = c.resilie ? t(`Résilié : votre accès reste actif jusqu'au ${jour}, puis s'arrête sans autre paiement.`, `Cancelled: your access stays active until ${jour}, then ends with no further payment.`)
      : prix + t(`Renouvellement le ${jour}.`, `Renews on ${jour}.`);
  } else {
    $("formule").textContent = t("Pas d'abonnement", "No subscription");
    $("detailFormule").textContent = t("À partir de 9,90\u00a0€ par mois. Choisissez votre offre plus bas.", "From €9.90 per month. Choose your plan below.");
  }
  $("choix").hidden = beta;
  $("titreChoix").textContent = c.abonne ? t("Changer d'offre", "Change plan") : t("Choisir une offre", "Choose a plan");
  $("regleChanger").hidden = !c.abonne;
  if (c.abonne && !abonneAvant) KS.choisirRythme(c.rythme);
  abonneAvant = !!c.abonne; KS.abonneA(c);
  $("abonner").hidden = !!c.abonne || beta; $("gerer").hidden = !c.abonne; $("aideGerer").hidden = !c.abonne;

  // temps d'écoute
  let reste, total, titre, detail;
  const avecReponses = c.abonne && typeof c.reste_reponses === "number";
  $("resteReponses").hidden = $("jaugeReponses").hidden = !avecReponses;
  if (avecReponses) {
    const p = Math.round((c.reste_reponses / Math.max(1, c.quota_reponses)) * 100);
    $("resteReponses").textContent = c.reste_reponses > 0 ? t(`${reponses(c.reste_reponses)} restante${c.reste_reponses > 1 ? "s" : ""}`, `${reponses(c.reste_reponses)} left`) : t("Réponses du mois utilisées", "This month's answers are used up");
    $("jaugeReponses").setAttribute("aria-valuenow", String(p));
    $("jaugeReponses").setAttribute("aria-valuetext", t(`${reponses(c.reste_reponses)} restantes sur ${nombre(c.quota_reponses)}`, `${reponses(c.reste_reponses)} left out of ${nombre(c.quota_reponses)}`));
    $("jaugeReponses").firstElementChild.style.width = p + "%";
    $("jaugeReponses").classList.toggle("basse", p <= 20);
  }
  if (c.abonne && typeof c.reste_mois === "number") {
    reste = Math.max(0, c.reste_mois); total = c.quota || 36000;
    titre = reste > 0 ? t(`${KS.duree(reste)} restantes`, `${KS.duree(reste)} left`) : t("Heures du mois utilisées", "This month's hours are used up");
    detail = t(`Chaque mois : ${KS.duree(total)} de réunion${avecReponses ? ` et ${reponses(c.quota_reponses)}` : ""}, sans report. `, `Every month: ${KS.duree(total)} of meetings${avecReponses ? ` and ${reponses(c.quota_reponses)}` : ""}, not carried over. `)
      + (c.retour ? t(`Tout revient le ${KS.date(c.retour)}.`, `Everything renews on ${KS.date(c.retour)}.`) : c.resilie ? t(`Votre accès s'arrête le ${jour}.`, `Your access ends on ${jour}.`) : "");
  } else if (beta) {
    reste = Math.max(0, Math.round(c.reste || 0)); total = 0;
    titre = reste > 0 ? t(`${KS.duree(reste)} restantes`, `${KS.duree(reste)} left`) : t("Temps offert utilisé", "Free time used up");
    detail = reste > 0 ? t("Temps d'écoute offert pendant la bêta. Il ne baisse pas en pause.", "Free listening time during the beta. It doesn't go down while paused.")
      : t("Besoin de plus ? Écrivez au support : nous pouvons vous offrir du temps en plus.", "Need more? Write to support: we can give you extra time.");
  } else {
    reste = Math.max(0, Math.round(c.reste || 0)); total = c.essai || 1200;
    titre = reste > 0 ? `${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, "0")} s ${t("restantes", "left")}` : t("Essai terminé", "Trial ended");
    detail = reste > 0 ? t("Votre essai gratuit, sans carte bancaire. Le temps s'arrête en pause.", "Your free trial, no credit card. The clock stops when you pause.") : t("Choisissez une offre pour continuer à utiliser Kueline.", "Choose a plan to keep using Kueline.");
  }
  $("resteEcoute").textContent = titre;
  $("jauge").hidden = !total; // bêta : le temps offert varie d'un compte à l'autre, pas de jauge
  const pct = total > 0 ? Math.round((reste / total) * 100) : 0;
  $("jauge").setAttribute("aria-valuenow", String(pct));
  $("jauge").setAttribute("aria-valuetext", t(`${KS.duree(reste)} restantes sur ${KS.duree(total)}`, `${KS.duree(reste)} left out of ${KS.duree(total)}`));
  $("jaugePlein").style.width = pct + "%";
  $("jauge").classList.toggle("basse", pct <= 20);
  $("detailEcoute").textContent = detail;

  // aide, administration, menu
  const support = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.support || "") ? c.support : "";
  $("ecrire").hidden = !support; if (support) $("ecrire").href = "mailto:" + support;
  if (c.bloque) dire(`${t("Votre compte est suspendu.", "Your account is suspended.")} ${support ? t("Écrivez au support : ", "Write to support: ") + support : t("Contactez le support.", "Contact support.")}`);
  $("ligneAdmin").hidden = !c.admin;
  KS.menu($("menuCompte"), { compte: c, profil: p, surQuitter: deconnecte });
}

function deconnecte() { compte = null; document.title = t("Mon compte", "My account") + " · Kueline"; KS.menu($("menuCompte"), { compte: null }); dire(t("Vous êtes déconnecté.", "You are signed out.")); vue("invite"); }

// ---------- avis : proposé après une vraie écoute, jamais publié sans l'accord coché ----------
async function chargerAvis() {
  $("carteAvis").hidden = true;
  const r = await KS.appeler("avis").catch(() => null);
  if (!r?.possible) return;
  const a = r.avis;
  $("avisNote").value = String(a?.note ?? ""); $("avisTexte").value = a?.texte ?? ""; $("avisSignature").value = a?.signature ?? ""; $("avisPubliable").checked = !!a?.publiable;
  $("avisRetirer").hidden = !a; $("carteAvis").hidden = false;
}
$("avisEnvoyer").onclick = async (e) => {
  const b = e.currentTarget, texte = $("avisTexte").value.trim();
  if (!$("avisNote").value) { $("avisEtat").textContent = t("Choisissez une note.", "Choose a rating."); return $("avisNote").focus(); }
  if (texte.length < 10) { $("avisEtat").textContent = t("Écrivez au moins quelques mots.", "Write at least a few words."); return $("avisTexte").focus(); }
  b.disabled = true;
  try {
    await KS.appeler("avis_donner", { note: Number($("avisNote").value), texte, signature: $("avisSignature").value.trim(), publiable: $("avisPubliable").checked });
    $("avisRetirer").hidden = false; $("avisEtat").textContent = t("Merci, votre avis est enregistré. Vous pouvez le modifier ou le retirer ici.", "Thank you, your review is saved. You can edit or remove it here.");
  } catch { $("avisEtat").textContent = t("L'envoi n'a pas abouti. Réessayez dans un instant.", "Your review wasn't sent. Try again in a moment."); }
  finally { b.disabled = false; }
};
$("avisRetirer").onclick = async (e) => {
  const b = e.currentTarget; b.disabled = true;
  try { await KS.appeler("avis_retirer"); await chargerAvis(); $("avisEtat").textContent = t("Votre avis est retiré.", "Your review is removed."); }
  catch { $("avisEtat").textContent = t("Le retrait n'a pas abouti. Réessayez dans un instant.", "Your review wasn't removed. Try again in a moment."); }
  finally { b.disabled = false; }
};

async function charger() {
  vue("chargement");
  try {
    const [c, p] = await Promise.all([KS.appeler("etat"), KS.profil()]);
    remplir(c, p); vue("tableau"); chargerAvis();
    return c;
  } catch {
    if (!KS.connecte) { vue("invite"); return null; }
    vue("invite"); $("invite").hidden = true;
    dire(t("Le serveur ne répond pas. Rechargez la page dans un instant.", "The server isn't responding. Reload the page in a moment."));
    return null;
  }
}

async function ouvrir(bouton, action, corps) {
  bouton.disabled = true; dire("");
  try {
    const { url, paiement } = await KS.appeler(action, corps);
    if (paiement) sessionStorage.setItem("paiement", paiement); // relu au retour
    if (!/^https:\/\/|^http:\/\/127\.0\.0\.1:/.test(url)) throw new Error("adresse");
    location.href = url;
  } catch {
    dire(KS.connecte ? t("La page de paiement ne répond pas. Réessayez dans un instant.", "The payment page isn't responding. Try again in a moment.") : t("Reconnectez-vous pour continuer.", "Sign in again to continue."));
    if (!KS.connecte) deconnecte();
  } finally { bouton.disabled = false; }
}

// ---------- connexion : Google, Microsoft, ou un code reçu par e-mail ----------
let offreVoulue = null, adresse = "";  // offre choisie sur l'accueil : le paiement suit la connexion
for (const b of document.querySelectorAll(".moyen")) b.onclick = async () => {
  b.disabled = true; dire("");
  if (!(await KS.connecter(offreVoulue ? `payer:${offreVoulue.offre}:${offreVoulue.rythme}` : "compte", b.dataset.par))) { b.disabled = false; dire(t("Les comptes ouvrent bientôt.", "Accounts open soon.")); }
};
KS.moyens().then((m) => {
  for (const b of document.querySelectorAll(".moyen")) b.hidden = !m.includes(b.dataset.par);
  $("ouEmail").hidden = !m.includes("email") || m.length < 2; $("parEmail").hidden = !m.includes("email");
});
const RAISONS = { trop: ["Trop d'essais à la suite. Attendez une minute, puis réessayez.", "Too many attempts in a row. Wait a minute, then try again."],
  adresse: ["Cette adresse e-mail n'est pas acceptée. Vérifiez-la.", "This email address isn't accepted. Please check it."],
  code: ["Ce code n'est pas le bon, ou il a expiré. Vérifiez-le, ou demandez-en un nouveau.", "This code is wrong or has expired. Check it, or ask for a new one."],
  panne: ["Le serveur ne répond pas. Réessayez dans un instant.", "The server isn't responding. Try again in a moment."] };
function erreurEmail(raison) { $("erreurEmail").textContent = raison ? t(...RAISONS[raison]) : ""; $("erreurEmail").hidden = !raison; }
function etapeCode(oui) {
  $("formEmail").hidden = oui; $("formCode").hidden = !oui; erreurEmail("");
  $("codeEnvoye").textContent = t(`Un code à 6 chiffres est parti à ${adresse}. Pensez à regarder les indésirables.`, `We sent a 6-digit code to ${adresse}. Check your spam folder too.`);
  $(oui ? "code" : "email").focus();
}
async function demanderCode(bouton) {
  bouton.disabled = true; erreurEmail("");
  const raison = await KS.envoyerCode(adresse);
  bouton.disabled = false;
  if (raison) erreurEmail(raison); else { $("code").value = ""; etapeCode(true); }
}
$("formEmail").onsubmit = (e) => { e.preventDefault(); adresse = $("email").value.trim(); demanderCode($("continuerEmail")); };
$("renvoyer").onclick = (e) => demanderCode(e.currentTarget);
$("autreAdresse").onclick = () => etapeCode(false);
$("formCode").onsubmit = async (e) => {
  e.preventDefault(); $("validerCode").disabled = true; erreurEmail("");
  const raison = await KS.verifierCode(adresse, $("code").value.replace(/\D/g, ""));
  $("validerCode").disabled = false;
  if (raison) return erreurEmail(raison);
  KS.noter("connecte"); etapeCode(false); $("email").value = "";
  const c = await charger();
  if (c) lancerTelechargement(c);
  if (c && offreVoulue && !c.abonne) { const o = offreVoulue; offreVoulue = null; ouvrir($("abonner"), "payer", o); }
};
$("abonner").onclick = () => $("choix").scrollIntoView({ behavior: "smooth" });

// ---------- offres : s'abonner, ou passer à une offre plus grande après confirmation ----------
let choixVoulu = null;
KS.offres((bouton, choix) => {
  if (!compte?.abonne) return ouvrir(bouton, "payer", choix);
  choixVoulu = choix;
  $("texteChanger").textContent = t(`Votre abonnement passe à ${nomOffre(choix.offre)}, ${choix.rythme === "an" ? "payé à l'année" : "payé au mois"}, dès maintenant. Creem débite tout de suite la différence sur votre carte enregistrée, en tenant compte du temps déjà payé.`,
    `Your subscription switches to ${nomOffre(choix.offre)}, billed ${choix.rythme === "an" ? "yearly" : "monthly"}, right away. Creem charges the difference to your saved card now, taking into account the time you already paid for.`);
  $("fenetreChanger").showModal();
});
$("garderOffre").onclick = () => $("fenetreChanger").close();
$("fenetreChanger").addEventListener("click", (e) => { if (e.target === $("fenetreChanger")) $("fenetreChanger").close(); });
$("confirmerChangement").onclick = async (e) => {
  const b = e.currentTarget; b.disabled = true; dire("");
  try {
    const c = await KS.appeler("changer", choixVoulu);
    remplir(c, await KS.profil());
    dire(t(`C'est fait : vous êtes sur ${nomOffre(c.offre)}.`, `Done: you are now on ${nomOffre(c.offre)}.`));
  } catch {
    dire(KS.connecte ? t("Le changement n'a pas abouti. Vérifiez votre carte avec « Gérer l'abonnement », puis réessayez.", "The switch didn't go through. Check your card under “Manage subscription”, then try again.") : t("Reconnectez-vous pour continuer.", "Sign in again to continue."));
    if (!KS.connecte) deconnecte();
  } finally { $("fenetreChanger").close(); b.disabled = false; scrollTo({ top: 0, behavior: "smooth" }); }
};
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
    dire(t("Votre compte est supprimé. Vous pouvez aussi supprimer Kueline.exe de votre PC.", "Your account is deleted. You can also uninstall Kueline from your PC."));
  } catch {
    $("fenetreSupprimer").close();
    dire(KS.connecte ? t("La suppression n'a pas abouti. Réessayez dans un instant.", "The deletion didn't complete. Try again in a moment.") : t("Reconnectez-vous pour supprimer votre compte.", "Sign in again to delete your account."));
    if (!KS.connecte) deconnecte();
  } finally { b.disabled = false; }
};

(async () => {
  const q = new URLSearchParams(location.search);
  if (location.search) history.replaceState(null, "", location.pathname + location.hash);
  if (!C.url) { vue("invite"); return dire(t("Les comptes ouvrent bientôt.", "Accounts open soon.")); }
  const demande = q.get("telecharger");
  if (demande) sessionStorage.setItem(DEMANDE, demande === "exe" ? "exe" : "windows");
  else if (!KS.connecte) sessionStorage.removeItem(DEMANDE);
  if (demande) {
    $("suiteInvite").hidden = false;
    $("titreInvite").textContent = t("Créez votre compte pour télécharger Kueline", "Create your account to download Kueline");
    $("texteInvite").textContent = t("C'est gratuit, et le téléchargement commence juste après. Utilisez ensuite ce même compte dans l'application.", "It's free, and your download starts right after. Then use the same account in the app.");
  }
  if (["essentiel", "pro"].includes(q.get("offre"))) {
    offreVoulue = { offre: q.get("offre"), rythme: q.get("rythme") === "an" ? "an" : "mois" };
    $("titreInvite").textContent = t(`Connectez-vous pour choisir ${nomOffre(offreVoulue.offre)}`, `Sign in to choose ${nomOffre(offreVoulue.offre)}`);
    $("texteInvite").textContent = t("La page de paiement s'ouvre juste après. Utilisez ensuite ce même compte dans l'application.", "The payment page opens right after. Then use the same account in the app.");
  }
  if (!KS.connecte) return vue("invite");
  const ancre = location.hash;
  let c = await charger();
  if (c && ancre === "#choix" && !$("choix").hidden) $("choix").scrollIntoView();
  if (c) lancerTelechargement(c);
  if (q.get("paiement") === "ok") {
    dire(t("Paiement reçu. J'active votre abonnement…", "Payment received. Activating your subscription…"));
    // le serveur relit ce paiement chez Creem : l'abonnement s'ouvre sans attendre l'annonce de Creem
    const paiement = q.get("checkout_id") || sessionStorage.getItem("paiement"); sessionStorage.removeItem("paiement");
    if (paiement && c && !c.abonne) try { c = await KS.appeler("verifier", { paiement }); remplir(c, await KS.profil()); } catch { /* l'annonce de Creem suivra */ }
    for (let i = 0; i < 15 && c && !c.abonne; i++) {
      await new Promise((f) => setTimeout(f, 2000));
      try { c = await KS.appeler("etat"); remplir(c, await KS.profil()); } catch { /* on réessaie */ }
    }
    dire(c?.abonne ? t("Votre abonnement est actif. Vous pouvez revenir à Kueline.", "Your subscription is active. You can go back to Kueline.") : t("L'activation prend plus de temps que prévu. Rechargez la page dans quelques minutes.", "Activation is taking longer than expected. Reload the page in a few minutes."));
  }
})();
