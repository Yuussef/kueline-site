// Espace administrateur. La même connexion Google que le site ; c'est le serveur qui décide qui est administrateur
// (liste ADMINS) : cette page n'affiche que ce qu'il accepte de renvoyer. Aucun secret ici.
"use strict";
// Page affichée dans le cadre d'un autre site : cachée et arrêtée, pour qu'il ne fasse pas cliquer ici sans le savoir.
// (GitHub Pages ne permet pas d'envoyer l'en-tête X-Frame-Options.)
if (window.top !== window.self) { document.documentElement.style.setProperty("display", "none", "important"); throw new Error("page encadrée"); }
const $ = (id) => document.getElementById(id);
const C = window.SOUFFLEUR || {};
const RACINE = location.origin + location.pathname.replace(/admin\.html$/, "");

// ---------- petits outils ----------
/** Construit un élément sans jamais interpréter de HTML : les e-mails viennent des utilisateurs. */
function h(tag, attrs = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (k === "style") e.style.cssText = v; // un attribut style serait refusé par la politique de sécurité de la page
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const x of enfants.flat()) if (x != null && x !== false) e.append(x instanceof Node ? x : String(x));
  return e;
}
const svg = (chemin, cls) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 20 20"); s.setAttribute("aria-hidden", "true"); if (cls) s.setAttribute("class", cls); s.innerHTML = chemin; return s; };
const nombre = (n) => Number(n || 0).toLocaleString("fr-FR");
const euros = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
function duree(s) {
  s = Math.max(0, Math.round(s || 0));
  const hh = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (hh) return `${nombre(hh)} h${m ? " " + String(m).padStart(2, "0") : ""}`;
  if (m) return `${m} min`;
  return s ? `${s} s` : "0 min";
}
const date = (d, o = { day: "numeric", month: "short", year: "numeric" }) => (d ? new Date(d).toLocaleDateString("fr-FR", o) : "–");
const dateHeure = (d) => (d ? new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–");
function relatif(d) {
  if (!d) return "Jamais";
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return "À l'instant";
  if (s < 3600) return `Il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `Il y a ${Math.floor(s / 3600)} h`;
  if (s < 2 * 86400) return "Hier";
  if (s < 30 * 86400) return `Il y a ${Math.floor(s / 86400)} j`;
  return date(d);
}
const pourcent = (a, b) => (b ? Math.round((a / b) * 100) : 0);
let minuterieToast;
function toast(texte, erreur = false) {
  const t = $("toast"); t.textContent = texte; t.classList.toggle("erreur", erreur); t.hidden = false;
  clearTimeout(minuterieToast); minuterieToast = setTimeout(() => (t.hidden = true), 3200);
}

const STATUTS = {
  essai: ["En essai", "b-bleu"], essai_fini: ["Essai terminé", "b-gris"], abonne: ["Abonné", "b-vert"],
  resilie: ["Résilié", "b-ambre"], quota_atteint: ["Quota atteint", "b-ambre"], suspendu: ["Suspendu", "b-rouge"],
};
const badge = (s) => h("span", { class: `badge ${STATUTS[s]?.[1] ?? "b-gris"}` }, STATUTS[s]?.[0] ?? s);
const ACTIONS = { offrir: "Temps offert", remettre: "Compteur remis à zéro", suspendre: "Compte suspendu", reactiver: "Compte réactivé", reglages: "Réglages modifiés", supprimer: "Compte supprimé" };
const NOMS_REGLAGES = { essai_secondes: "durée de l'essai", essai_reponses: "réponses pendant l'essai", quota_mensuel_secondes: "heures par mois, Essentiel",
  quota_mensuel_reponses: "réponses par mois, Essentiel", pro_mensuel_secondes: "heures par mois, Pro", pro_mensuel_reponses: "réponses par mois, Pro",
  alerte_pourcent: "alerte", abonne_par_minute: "réponses par minute", abonne_par_jour: "réponses par jour" };

// ---------- session (la même que celle du site) ----------
const lire = () => { try { return JSON.parse(localStorage.getItem("souffleur") || "null"); } catch { return null; } };
let session = lire();
const garder = (s) => {
  session = s && { acces: s.access_token, suite: s.refresh_token, fin: Date.now() + (s.expires_in - 60) * 1000 };
  if (session) localStorage.setItem("souffleur", JSON.stringify(session)); else localStorage.removeItem("souffleur");
};
const b64 = (o) => btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function connecter() {
  const verif = b64(crypto.getRandomValues(new Uint8Array(48)));
  sessionStorage.setItem("verif", verif);
  sessionStorage.setItem("apres", "admin"); // la page d'accueil reçoit Google, puis renvoie ici
  const defi = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verif))));
  location.href = `${C.url}/auth/v1/authorize?` + new URLSearchParams({
    provider: "google", redirect_to: RACINE, code_challenge: defi, code_challenge_method: "s256", prompt: "select_account" });
}
async function renouveler() {
  const r = await fetch(`${C.url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: C.cle, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: session.suite }) });
  if (r.ok) garder(await r.json()); else if (r.status < 500) garder(null);
  return r.ok;
}
class Refus extends Error {}
async function appeler(action, corps = {}) {
  if (!session || (session.fin < Date.now() && !(await renouveler()))) throw new Refus("connexion");
  const demander = () => fetch(`${C.url}/functions/v1/souffleur/${action}`, {
    method: "POST", headers: { apikey: C.cle, Authorization: `Bearer ${session.acces}`, "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  let r = await demander();
  if (r.status === 401) { if (!(await renouveler())) throw new Refus("connexion"); r = await demander(); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 || r.status === 403) throw new Refus(d.erreur || "interdit");
  if (!r.ok) throw new Error(d.erreur || "serveur");
  return d;
}
function quitter() {
  if (session) fetch(`${C.url}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: C.cle, Authorization: `Bearer ${session.acces}` } }).catch(() => {});
  garder(null);
}
/** Une erreur de connexion ou de droit renvoie à la porte ; les autres s'affichent sans tout casser. */
function echec(e) {
  if (e instanceof Refus) return porte(e.message);
  toast("Le serveur ne répond pas. Réessayez dans un instant.", true);
}

// ---------- porte d'entrée ----------
function porte(etat) {
  $("appli").hidden = true; $("porte").hidden = false; $("fiche").open && $("fiche").close();
  const t = $("porteTexte");
  $("connexion").hidden = $("changer").hidden = true;
  if (!C.url) { t.textContent = "Le service n'est pas encore en ligne : lancez d'abord deployer.ps1."; return; }
  if (etat === "interdit") {
    $("porteTitre").textContent = "Accès réservé";
    t.textContent = "Ce compte Google n'est pas administrateur de Kueline. Connectez-vous avec un compte autorisé.";
    $("changer").hidden = false;
    return;
  }
  $("porteTitre").textContent = "Espace administrateur";
  t.textContent = "Connectez-vous avec le compte Google d'un administrateur.";
  $("connexion").hidden = false;
}
$("connexion").onclick = connecter;
$("changer").onclick = () => { quitter(); connecter(); };
$("quitter").onclick = () => { quitter(); location.href = RACINE; };

// ---------- navigation ----------
const VUES = { tableau: "Tableau de bord", audience: "Audience", performances: "Performances", comptes: "Comptes", avis: "Avis", reglages: "Réglages", journal: "Journal" };
let vue = null, resume = null;
function aller() {
  const [nom, requete] = location.hash.slice(1).split("?");
  vue = VUES[nom] ? nom : "tableau";
  for (const v of Object.keys(VUES)) $(`vue-${v}`).hidden = v !== vue;
  for (const a of document.querySelectorAll(".cote nav a")) a.toggleAttribute("aria-current", a.dataset.vue === vue) && a.setAttribute("aria-current", "page");
  $("titre").textContent = VUES[vue];
  document.title = `${VUES[vue]} : administration de Kueline`;
  if (vue === "comptes") {
    const f = new URLSearchParams(requete || "").get("filtre");
    if (f) { filtre = f; page = 0; $("recherche").value = ""; }
    marquerFiltre();
  }
  charger();
}
addEventListener("hashchange", aller);

async function charger() {
  try {
    if (vue === "tableau") await chargerResume();
    else if (vue === "audience") await Promise.all([chargerDirect(), chargerAudience()]);
    else if (vue === "performances") await Promise.all([chargerPerformances(), chargerLignes()]);
    else if (vue === "comptes") await chargerComptes();
    else if (vue === "avis") await chargerAvis();
    else if (vue === "reglages") await chargerReglages();
    else if (vue === "journal") await chargerJournal();
    $("maj").textContent = `Mis à jour à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
  } catch (e) { echec(e); }
}
$("actualiser").onclick = charger;
// le tableau de bord se tient à jour tout seul, tant que la page est sous les yeux
setInterval(() => { if (vue === "tableau" && !document.hidden && !$("appli").hidden) charger(); }, 30_000);

// ---------- tableau de bord ----------
async function chargerResume() {
  resume = await appeler("admin_resume");
  const r = resume, payants = r.abonnes - r.resilies;
  $("moi").textContent = r.email;
  $("modeCreem").hidden = !r.creem_test;
  $("kComptes").textContent = nombre(r.comptes);
  $("kComptesSous").textContent = `+${nombre(r.nouveaux_7j)} cette semaine`;
  $("kAbonnes").textContent = nombre(r.abonnes);
  $("kAbonnesSous").textContent = `dont ${nombre(r.abonnes_pro)} Pro, ${nombre(r.abonnes_an)} à l'année` + (r.resilies ? `, ${nombre(r.resilies)} résilié${r.resilies > 1 ? "s" : ""}` : "");
  $("kRevenu").textContent = euros(r.revenu_mois);
  $("kRevenuSous").textContent = `${nombre(payants)} abonné${payants > 1 ? "s" : ""}, hors résiliés. Un abonnement annuel compte pour un douzième`;
  $("kEcoute").textContent = nombre(r.en_ecoute);
  $("kEcouteSous").textContent = `${nombre(r.actifs_24h)} actifs sur 24 h, ${nombre(r.actifs_7j)} sur 7 jours`;
  dessinerInscriptions();
  const etapes = [
    ["Comptes créés", r.comptes],
    ["Ont lancé l'écoute", r.ont_ecoute],
    ["Ont fini l'essai ou se sont abonnés", r.essai_fini + r.abonnes + r.suspendus],
    ["Abonnés", r.abonnes],
  ];
  $("entonnoir").replaceChildren(...etapes.map(([nom, n]) => h("li", {},
    h("span", {}, nom), h("span", { class: "valeur" }, nombre(n), h("span", {}, `${pourcent(n, r.comptes)} %`)),
    h("span", { class: "jauge", "aria-hidden": "true" }, h("i", { style: `width:${pourcent(n, r.comptes)}%` })))));
  const fleche = () => svg('<path d="M8 5l5 5-5 5"/>', "fleche");
  const points = [
    ["quota_atteint", "Abonnés au bout de leurs heures ou réponses", r.quota_atteint, "b-ambre"],
    ["abonne", `Abonnés à ${r.reglages.alerte_pourcent} % d'un plafond ou plus`, r.alerte, "b-ambre"],
    ["resilie", "Abonnements résiliés, encore actifs", r.resilies, "b-ambre"],
    ["essai_fini", "Essais terminés sans abonnement", r.essai_fini, "b-gris"],
    ["suspendu", "Comptes suspendus", r.suspendus, "b-rouge"],
  ];
  $("surveiller").replaceChildren(...points.map(([f, nom, n]) => h("li", {},
    h("a", { href: `#comptes?filtre=${f}` }, h("span", { class: "libelle" }, nom), h("span", { class: "n" }, nombre(n)), fleche()))));
  $("surveiller").append(h("li", {}, h("p", { class: "note", style: "padding:10px 2px 0" },
    `Abonnés ce mois-ci : ${duree(r.secondes_mois)} d'écoute, ${nombre(r.reponses_mois)} réponses. Essais : ${duree(r.secondes_essai)} au total.`)));
}

const dessinerInscriptions = () => {
  const jours = resume.inscriptions;
  dessinerGraphe($("graphe"), jours.map((j) => ({ n: j.n, long: date(j.jour, { weekday: "short", day: "numeric", month: "short" }), court: date(j.jour, { day: "numeric", month: "short" }) })),
    { titre: "Inscriptions par jour", unite: "inscription", fin: "Aujourd'hui" });
  $("inscriptionsTotal").textContent = `${nombre(jours.reduce((n, j) => n + j.n, 0))} sur les 30 derniers jours`;
};

/** Barres verticales : survol = la valeur exacte ; un tableau caché la donne aux lecteurs d'écran. */
function dessinerGraphe(g, jours, { titre, unite, fin, tous, resume: phrase }) {
  const L = Math.max(320, g.clientWidth || 640), H = 220, bas = 24, gauche = 30, haut = 8;
  const max = Math.max(1, ...jours.map((j) => j.n)), pas = Math.max(1, Math.ceil(max / 3)), plafond = pas * 3;
  const largeur = (L - gauche) / jours.length, epaisseur = Math.max(1, Math.min(22, largeur - 2));
  const y = (v) => haut + (H - bas - haut) * (1 - v / plafond);
  const NS = "http://www.w3.org/2000/svg", el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const s = el("svg", { viewBox: `0 0 ${L} ${H}`, role: "img", "aria-label": phrase ?? `${titre}, ${jours.reduce((n, j) => n + j.n, 0)} au total` });
  for (let v = 0; v <= plafond; v += pas) {
    s.append(el("line", { class: "grille-y", x1: gauche, x2: L, y1: y(v), y2: y(v) }));
    const t = el("text", { class: "axe", x: gauche - 8, y: y(v) + 4, "text-anchor": "end" }); t.textContent = v; s.append(t);
  }
  const bulle = h("div", { class: "bulle", hidden: true });
  jours.forEach((j, i) => {
    const x = gauche + i * largeur + (largeur - epaisseur) / 2, hauteur = (H - bas - haut) * (j.n / plafond), r = Math.min(4, epaisseur / 2, hauteur);
    const libelle = j.libelle ?? `${j.long} : ${nombre(j.n)} ${unite}${j.n > 1 ? "s" : ""}`;
    const cible = el("rect", { class: "cible", x: gauche + i * largeur, y: haut, width: largeur, height: H - bas - haut });
    const barre = el("path", { class: "barre", d: hauteur > 0
      ? `M${x},${H - bas} V${H - bas - hauteur + r} Q${x},${H - bas - hauteur} ${x + r},${H - bas - hauteur} H${x + epaisseur - r} Q${x + epaisseur},${H - bas - hauteur} ${x + epaisseur},${H - bas - hauteur + r} V${H - bas} Z` : "" });
    cible.addEventListener("mouseenter", () => {
      bulle.textContent = libelle; bulle.hidden = false;
      const k = g.clientWidth / L; bulle.style.left = `${(x + epaisseur / 2) * k}px`; bulle.style.top = `${Math.min(y(j.n), H - bas - 4) * (g.clientHeight / H)}px`;
    });
    cible.addEventListener("mouseleave", () => (bulle.hidden = true));
    s.append(cible, barre);
    const chaque = Math.max(tous || 1, Math.ceil(jours.length / (L < 560 ? 4 : 8))); // assez d'espace entre deux repères
    const dernier = i === jours.length - 1 && !!fin, place = !fin || (jours.length - 1 - i) * largeur >= 90; // rien de collé à « Aujourd'hui »
    if ((i % chaque === 0 && place) || dernier) {
      const t = el("text", { class: "axe", x: x + epaisseur / 2, y: H - 6, "text-anchor": dernier ? "end" : "middle" });
      t.textContent = dernier ? fin : j.court; s.append(t);
    }
  });
  const table = h("table", { class: "discret" }, h("caption", {}, titre),
    h("tbody", {}, jours.map((j) => h("tr", {}, h("th", { scope: "row" }, j.long), h("td", {}, j.n)))));
  g.replaceChildren(s, bulle, table);
}
let attente;
addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => { if (vue === "tableau" && resume) dessinerInscriptions(); if (vue === "audience" && audience) dessinerVisiteurs(); if (vue === "performances" && perfs) dessinerAttentes(); }, 150); });

// ---------- audience du site ----------
let periode = 7, audience = null;
const PAGES = { accueil: "Accueil", compte: "Mon compte", conditions: "Conditions d'utilisation", confidentialite: "Confidentialité", mentions: "Mentions légales", tarifs: "Tarifs", questions: "Questions", remboursement: "Remboursement", usages: "Usages interdits" };
for (const [p, nom] of Object.entries(PAGES)) PAGES[`en-${p}`] = `${nom} (anglais)`;
for (const [p, nom] of [["commercial", "commercial"], ["developpeur", "développeur"], ["chef-de-projet", "chef de projet"], ["product-manager", "product manager"]]) PAGES[`assistant-reunion-${p}`] = `Page métier : ${nom}`;
const CLICS = { telecharger: "Télécharger, depuis un PC", telecharger_exe: "Installateur classique (.exe)", pas_windows: "Télécharger, depuis un téléphone ou un Mac", lien_pc: "Lien gardé pour le PC", connexion: "Se connecter avec Google", connecte: "Connexion réussie", telechargement: "Téléchargement lancé",
  demo: "Démo regardée 15 secondes", video_son: "Film avec le son", offre_essentiel: "Choisirait Essentiel", offre_pro: "Choisirait Pro", abonner: "S'abonner", contact: "Contact" };
const nomPropre = (type) => { const n = new Intl.DisplayNames("fr", { type }); return (c) => { try { return c === "?" ? "Inconnu" : majuscule(n.of(c)); } catch { return c; } }; };
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const nomPays = nomPropre("region"), nomLangue = nomPropre("language");
/** Une liste classée, avec la part de chaque ligne. */
function classement(id, lignes, total, nommer = (x) => x) {
  $(id).replaceChildren(...(lignes?.length ? lignes.map(({ nom, n }) => h("li", {}, h("span", { class: "coupe" }, nommer(nom)),
    h("span", { class: "valeur" }, nombre(n), h("span", {}, `${pourcent(n, total)} %`)),
    h("span", { class: "jauge", "aria-hidden": "true" }, h("i", { style: `width:${Math.min(100, pourcent(n, total))}%` })))) : [h("li", { class: "note" }, "Rien pour l'instant.")]));
}
async function chargerDirect() {
  const d = await appeler("admin_audience_direct");
  $("dPresents").textContent = nombre(d.presents);
  $("dApp").textContent = `${nombre(d.app)} en écoute dans l'application`;
  const max = Math.max(1, ...d.minutes);
  $("dMinutes").replaceChildren(...d.minutes.map((n, i) => h("i", { class: n ? "" : "nul", style: `height:${n ? Math.max(8, (n / max) * 100) : 3}%`, title: `Il y a ${29 - i} min : ${n} page${n > 1 ? "s" : ""}` })),
    h("span", { class: "discret" }, `${d.minutes.reduce((a, b) => a + b, 0)} pages vues en 30 minutes`));
  classement("dPays", d.pays, d.presents, nomPays);
  classement("dPages", d.pages, d.presents, (p) => PAGES[p] ?? p);
  $("dDerniers").replaceChildren(...(d.derniers.length ? d.derniers.map((e) => h("li", {}, h("time", { datetime: e.quand }, relatif(e.quand)),
    h("span", {}, e.type === "vue" ? `Page ${PAGES[e.nom] ?? e.nom}` : `Clic : ${CLICS[e.nom] ?? e.nom}`,
      h("span", { class: "detail" }, ` ${[e.pays && nomPays(e.pays), e.appareil, e.source].filter(Boolean).join(", ")}`)))) : [h("li", { class: "note" }, "Personne depuis 24 heures.")]));
}
const minutes = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`);
/** L'écart avec la période précédente ; bien = l'écart qui est une bonne nouvelle (hausse ou baisse). */
function ecart(a, b, bien = 1) {
  if (!audience.comparable || !b) return h("p", { class: "sous" }, "Pas encore de comparaison");
  const p = Math.round(((a - b) / b) * 100);
  return h("p", { class: "sous" }, h("b", { class: p === 0 ? "" : p * bien > 0 ? "hausse" : "baisse" }, p === 0 ? "Stable" : `${p > 0 ? "+" : "−"}${nombre(Math.abs(p))} %`), periode === 1 ? " qu'hier, même heure" : " sur la période d'avant");
}
function dessinerVisiteurs() {
  const jour = periode === 1, points = audience.serie.map(({ quand, n }) => jour ? { n, long: `De ${quand} h à ${quand + 1} h`, court: `${quand} h` }
    : { n, long: date(`${quand}T12:00`, { weekday: "short", day: "numeric", month: "short" }), court: date(`${quand}T12:00`, { day: "numeric", month: "short" }) });
  dessinerGraphe($("aGraphe"), points, { titre: jour ? "Visiteurs par heure" : "Visiteurs par jour", unite: "visiteur", fin: jour ? null : "Aujourd'hui", tous: jour ? 3 : 1 });
}
async function chargerAudience() {
  const demande = periode, r = await appeler("admin_audience", { jours: demande });
  if (demande !== periode) return; // une autre période a été choisie entre-temps
  audience = r;
  const t = audience.total, a = audience.avant, l = audience.listes, rebond = (x) => pourcent(x.rebonds, x.visites);
  const tuile = (nom, valeur, sous) => h("article", { class: "tuile" }, h("h2", {}, nom), h("p", { class: "chiffre" }, valeur), sous);
  $("aTuiles").replaceChildren(
    tuile("Visiteurs", nombre(t.visiteurs), ecart(t.visiteurs, a.visiteurs)),
    tuile("Visites", nombre(t.visites), ecart(t.visites, a.visites)),
    tuile("Pages vues", nombre(t.vues), ecart(t.vues, a.vues)),
    tuile("Temps moyen", minutes(t.duree), ecart(t.duree, a.duree)),
    tuile("Taux de rebond", `${rebond(t)} %`, h("p", { class: "sous" }, "partis en moins de 10 s, sans rien ouvrir")));
  $("aDepuis").textContent = audience.depuis ? `Mesuré depuis le ${date(audience.depuis)}` : "La mesure commence à la première visite";
  $("aTotal").textContent = periode === 1 ? "par heure, à l'heure de Paris" : "par jour";
  dessinerVisiteurs();
  classement("aEntonnoir", [["Visiteurs du site", t.visiteurs], ["Ont cliqué sur Télécharger", t.telechargements], ["Se sont connectés avec Google", t.connectes], ["Téléchargement lancé", t.lancements], ["Comptes créés", t.comptes], ["Ont lancé l'écoute", t.ecoute]].map(([nom, n]) => ({ nom, n })), t.visiteurs);
  classement("aActions", l.actions, t.visiteurs, (x) => CLICS[x] ?? x);
  classement("aPages", l.pages, t.visiteurs, (x) => PAGES[x] ?? x);
  classement("aPays", l.pays, t.visiteurs, nomPays);
  classement("aLangues", l.langues, t.visiteurs, nomLangue);
  for (const [id, cle] of [["aSources", "sources"], ["aCanaux", "canaux"], ["aAppareils", "appareils"], ["aSystemes", "systemes"], ["aNavigateurs", "navigateurs"], ["aCampagnes", "campagnes"]]) classement(id, l[cle], t.visiteurs);
}
for (const b of $("periodes").children) b.onclick = () => {
  periode = Number(b.dataset.jours);
  for (const x of $("periodes").children) x.setAttribute("aria-pressed", x === b);
  chargerAudience().catch(echec);
};
// en direct : toutes les 15 secondes, tant que la page est sous les yeux
setInterval(() => { if (vue === "audience" && !document.hidden && !$("appli").hidden) chargerDirect().catch(() => {}); }, 15_000);

// ---------- vitesse de l'app ----------
let perfs = null, pJours = 7, pFiltre = "tous", pCompte = null, pPage = 0;
const TRANCHES = ["Moins de 1 s", "De 1 à 2 s", "De 2 à 3 s", "De 3 à 5 s", "De 5 à 10 s", "Plus de 10 s"];
const ETAPES = { transcription: "Transcription", reponse: "Premier mot de la réponse", preparation: "Préparation au lancement", saute: "Passage sauté", erreur: "Erreur" };
const VOIX = { Moi: "sa voix", Eux: "les autres", transcription: "transcription", reponse: "réponse de l'IA", preparation: "préparation au lancement" };
const secondes = (ms) => (ms == null ? "–" : `${(ms / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`);
const versionLisible = (v) => v || "Depuis le code";
/** Une durée, et un mot quand elle est trop longue : la couleur seule ne suffit pas. */
const attenteBadge = (ms) => (ms == null ? "–" : ms >= 5000 ? h("span", { class: "badge b-rouge" }, `${secondes(ms)}, très lent`) : ms >= 3000 ? h("span", { class: "badge b-ambre" }, `${secondes(ms)}, lent`) : secondes(ms));

function dessinerAttentes() {
  const jour = pJours === 1;
  dessinerGraphe($("pGraphe"), perfs.serie.map(({ quand, ms, n }) => {
    const long = jour ? `De ${quand} h à ${quand + 1} h` : date(`${quand}T12:00`, { weekday: "short", day: "numeric", month: "short" });
    return { n: Math.round((ms ?? 0) / 100) / 10, long, court: jour ? `${quand} h` : date(`${quand}T12:00`, { day: "numeric", month: "short" }),
      libelle: n ? `${long} : ${secondes(ms)}, ${nombre(n)} phrase${n > 1 ? "s" : ""}` : `${long} : aucune phrase` };
  }), { titre: "Attente habituelle en secondes", fin: jour ? null : "Aujourd'hui", tous: jour ? 3 : 1, resume: `Attente habituelle par ${jour ? "heure" : "jour"}, en secondes` });
}
async function chargerPerformances() {
  const demande = pJours, r = await appeler("admin_performances", { jours: demande });
  if (demande !== pJours) return; // une autre période a été choisie entre-temps
  perfs = r;
  const t = r.total, tuile = (nom, valeur, sous) => h("article", { class: "tuile" }, h("h2", {}, nom), h("p", { class: "chiffre" }, valeur), h("p", { class: "sous" }, sous));
  $("pTuiles").replaceChildren(
    tuile("Attente habituelle", secondes(t.p50), t.phrases ? `${nombre(t.phrases)} phrase${t.phrases > 1 ? "s" : ""}, ${nombre(t.comptes)} compte${t.comptes > 1 ? "s" : ""}` : "pas encore de mesure"),
    tuile("Pires cas", secondes(t.p95), "5 phrases sur 100 attendent plus"),
    tuile("Premier mot de l'IA", secondes(t.r50), t.reponses ? `${nombre(t.reponses)} réponse${t.reponses > 1 ? "s" : ""}, pires cas ${secondes(t.r95)}` : "pas encore de mesure"),
    tuile("Problèmes", nombre(t.sautes + t.erreurs), `${nombre(t.sautes)} passage${t.sautes > 1 ? "s" : ""} sauté${t.sautes > 1 ? "s" : ""}, ${nombre(t.erreurs)} erreur${t.erreurs > 1 ? "s" : ""}`));
  $("pUnite").textContent = `en secondes, par ${pJours === 1 ? "heure, à l'heure de Paris" : "jour"}`;
  dessinerAttentes();
  classement("pTranches", t.phrases ? r.tranches.map((n, i) => ({ nom: TRANCHES[i], n })) : [], t.phrases);
  $("pVersions").replaceChildren(...(r.versions.length ? r.versions.map((v) => h("li", {}, h("span", { class: "coupe" }, versionLisible(v.version)),
    h("span", { class: "valeur" }, secondes(v.p50), h("span", {}, `${nombre(v.n)} phrase${v.n > 1 ? "s" : ""}`)))) : [h("li", { class: "note" }, "Rien pour l'instant.")]));
  $("pPcs").replaceChildren(...r.pcs.map((p) => {
    const voir = () => { pCompte = { id: p.compte, email: p.email }; pPage = 0; chargerLignes().then(() => $("pLignesTitre").scrollIntoView({ block: "start" })).catch(echec); };
    return h("tr", { class: "cliquable", onclick: voir },
      h("td", { class: "email" }, h("button", { type: "button", onclick: (e) => { e.stopPropagation(); voir(); } }, p.email || "(sans e-mail)"),
        h("div", { class: "detail" }, [p.processeur || "Processeur inconnu", p.coeurs && `${p.coeurs} cœurs logiques`, p.memoire && `${p.memoire} Go`].filter(Boolean).join(", "))),
      h("td", {}, p.carte ? "Carte graphique" : "Processeur", h("div", { class: "detail" }, versionLisible(p.version))),
      h("td", { class: "temps" }, attenteBadge(p.p50)), h("td", { class: "temps" }, attenteBadge(p.p95)),
      h("td", { class: "temps col-usage" }, nombre(p.n)), h("td", { class: "temps col-usage" }, `${nombre(p.sautes)}, ${nombre(p.erreurs)}`), h("td", { class: "temps col-ecoute" }, relatif(p.vu)));
  }));
  $("pPcsVide").hidden = r.pcs.length > 0;
}
async function chargerLignes() {
  const cle = JSON.stringify([pFiltre, pCompte, pPage]), d = await appeler("admin_performances_lignes", { filtre: pFiltre, id: pCompte?.id ?? null, page: pPage });
  if (cle !== JSON.stringify([pFiltre, pCompte, pPage])) return;
  $("pLignesTitre").textContent = pCompte ? `Journal des mesures de ${pCompte.email}` : "Journal des mesures";
  $("pTousComptes").hidden = !pCompte;
  $("pLignes").replaceChildren(...d.lignes.map((l) => h("tr", {},
    h("td", { class: "temps" }, new Date(l.quand).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })),
    h("td", {}, ETAPES[l.type] ?? l.type, VOIX[l.detail] ? h("div", { class: "detail" }, VOIX[l.detail]) : null),
    h("td", { class: "temps" }, l.type === "saute" ? "–" : l.type === "preparation" ? secondes(l.delai_ms) : attenteBadge(l.delai_ms)),
    h("td", { class: "temps col-usage" }, l.son_ms ? secondes(l.son_ms) : "–"),
    h("td", { class: "temps col-usage" }, l.type === "transcription" ? secondes(l.attente_ms) : "–"),
    h("td", { class: "temps col-usage" }, l.type === "saute" ? "–" : secondes(l.duree_ms)),
    h("td", { class: "email" }, l.email), h("td", { class: "temps col-ecoute" }, versionLisible(l.version)))));
  $("pLignesVide").hidden = d.lignes.length > 0;
  $("pCompteur").textContent = d.total ? `${nombre(pPage * 50 + 1)} à ${nombre(pPage * 50 + d.lignes.length)} sur ${nombre(d.total)}` : "";
  $("pPrecedent").disabled = pPage === 0; $("pSuivant").disabled = (pPage + 1) * 50 >= d.total;
}
for (const b of $("pPeriodes").children) b.onclick = () => {
  pJours = Number(b.dataset.jours);
  for (const x of $("pPeriodes").children) x.setAttribute("aria-pressed", x === b);
  chargerPerformances().catch(echec);
};
for (const b of $("pFiltres").children) b.onclick = () => {
  pFiltre = b.dataset.filtre; pPage = 0;
  for (const x of $("pFiltres").children) x.setAttribute("aria-pressed", x === b);
  chargerLignes().catch(echec);
};
$("pTousComptes").onclick = () => { pCompte = null; pPage = 0; chargerLignes().catch(echec); };
$("pPrecedent").onclick = () => { pPage--; chargerLignes().catch(echec); };
$("pSuivant").onclick = () => { pPage++; chargerLignes().catch(echec); };

// ---------- avis ----------
async function chargerAvis() {
  const d = await appeler("admin_avis"), n = d.lignes.filter((a) => a.publiable).length;
  $("avisResume").textContent = d.total ? `${nombre(d.total)} avis, note moyenne ${Number(d.moyenne).toLocaleString("fr-FR")} sur 5. ${nombre(n)} avec accord de publication.` : "Les avis laissés dans « Mon compte », après au moins une minute d'écoute.";
  $("listeAvis").replaceChildren(...d.lignes.map((a) => h("tr", {}, h("td", { class: "temps" }, dateHeure(a.maj)), h("td", {}, `${a.note} / 5`),
    h("td", {}, a.texte, a.signature ? h("div", { class: "detail" }, a.signature) : null), h("td", {}, a.publiable ? "D'accord" : "Privé"),
    h("td", { class: "email" }, h("button", { type: "button", onclick: () => ouvrir(a.compte) }, a.email)))));
  $("avisVide").hidden = d.lignes.length > 0;
}

// ---------- comptes ----------
let filtre = "tous", page = 0, total = 0;
const OFFRE = { essentiel: "Essentiel", pro: "Pro" };
function marquerFiltre() { for (const b of $("filtres").children) b.setAttribute("aria-pressed", b.dataset.filtre === filtre); }
for (const b of $("filtres").children) b.onclick = () => { filtre = b.dataset.filtre; page = 0; marquerFiltre(); history.replaceState(null, "", "#comptes"); chargerComptes().catch(echec); };
let frappe;
$("recherche").oninput = () => { clearTimeout(frappe); frappe = setTimeout(() => { page = 0; chargerComptes().catch(echec); }, 250); };
$("precedent").onclick = () => { page--; chargerComptes().catch(echec); };
$("suivant").onclick = () => { page++; chargerComptes().catch(echec); };

function usage(l, essai) {
  const fait = l.abonne ? l.mois : l.essai, sur = l.abonne ? l.quota : essai;
  // la jauge montre le plafond le plus proche, heures ou réponses
  const p = Math.min(100, Math.max(pourcent(Math.max(0, fait), sur), l.abonne ? pourcent(Math.max(0, l.reponses), l.quota_reponses) : 0));
  return h("div", { class: "usage" }, `${duree(fait)} sur ${duree(sur)}${l.abonne ? `, ${nombre(Math.max(0, l.reponses))} rép. sur ${nombre(l.quota_reponses)}` : " d'essai"}`,
    h("span", { class: `jauge${p >= 100 ? " rouge" : p >= 80 ? " ambre" : ""}`, "aria-hidden": "true" }, h("i", { style: `width:${p}%` })));
}
async function chargerComptes() {
  const d = await appeler("admin_comptes", { recherche: $("recherche").value, filtre, page });
  total = d.total;
  $("lignes").replaceChildren(...d.lignes.map((l) => {
    const ouvrirFiche = () => ouvrir(l.id);
    return h("tr", { class: "cliquable", onclick: ouvrirFiche },
      h("td", { class: "email" }, h("button", { type: "button", onclick: (e) => { e.stopPropagation(); ouvrirFiche(); } }, l.email || "(sans e-mail)")),
      h("td", {}, badge(l.statut), l.abonne ? ` ${OFFRE[l.offre] ?? ""}` : null),
      h("td", { class: "col-usage" }, usage(l, d.essai)),
      h("td", { class: "temps col-ecoute" }, relatif(l.derniere_ecoute)),
      h("td", { class: "temps col-cree" }, date(l.cree)));
  }));
  const vide = d.lignes.length === 0;
  $("vide").hidden = !vide;
  $("vide").textContent = $("recherche").value ? "Aucun compte ne correspond à cette recherche." : "Aucun compte dans cette catégorie.";
  $("compteur").textContent = total ? `${nombre(page * 50 + 1)} à ${nombre(page * 50 + d.lignes.length)} sur ${nombre(total)} compte${total > 1 ? "s" : ""}` : "";
  $("precedent").disabled = page === 0; $("suivant").disabled = (page + 1) * 50 >= total;
  $("precedent").hidden = $("suivant").hidden = total <= 50;
}

// ---------- fiche d'un compte ----------
let ficheId = null;
async function ouvrir(id) {
  ficheId = id;
  try { afficherFiche(await appeler("admin_compte", { id })); } catch (e) { echec(e); }
}
async function agir(action, extra = {}, message) {
  try {
    afficherFiche(await appeler("admin_agir", { id: ficheId, action, ...extra }));
    toast(message);
    if (vue === "comptes") chargerComptes().catch(() => {});
  } catch (e) { echec(e); }
}
async function supprimer(c) {
  if (!confirm(`Supprimer définitivement le compte ${c.email || c.id} ?\n\nSon abonnement s'arrête tout de suite. Cette action ne s'annule pas.`)) return;
  try {
    const r = await appeler("admin_supprimer", { id: c.id });
    $("fiche").close();
    toast(r.abonnement_arrete ? "Compte supprimé, abonnement arrêté." : "Compte supprimé.");
    if (vue === "comptes") chargerComptes().catch(() => {});
    else if (vue === "tableau") chargerResume().catch(() => {});
  } catch (e) {
    if (e.message === "demande") return toast("Votre propre compte se supprime depuis le site, pas d'ici.", true);
    if (e.message === "introuvable") { $("fiche").close(); return toast("Ce compte est déjà supprimé.", true); }
    echec(e);
  }
}
function afficherFiche(c) {
  const abonne = c.abonne, d = $("fiche");
  const lien = c.stripe_client && h("a", { href: "https://www.creem.io/dashboard/customers", target: "_blank", rel: "noopener" }, "Ouvrir dans Creem");
  const offrir = (s, nom) => h("button", { type: "button", class: "petit", onclick: () => agir("offrir", { secondes: s }, `Temps offert : ${nom}.`) }, `+ ${nom}`);
  const copier = h("button", { type: "button", class: "lien", onclick: () => navigator.clipboard?.writeText(c.id).then(() => toast("Identifiant copié.")) }, "Copier");
  const quota = c.quota, reste = abonne ? quota - c.mois : c.essai_total - c.essai;
  const corps = [
    h("div", { class: "fiche-tete" },
      h("div", {}, h("h2", { id: "ficheEmail" }, c.email || "(sans e-mail)"), badge(c.statut)),
      h("button", { type: "button", class: "fermer", "aria-label": "Fermer", onclick: () => d.close() }, svg('<path d="M5 5l10 10M15 5L5 15"/>'))),
    h("dl", { class: "infos" },
      h("dt", {}, "Inscrit le"), h("dd", {}, date(c.cree)),
      h("dt", {}, "Dernière écoute"), h("dd", {}, c.derniere_ecoute ? `${relatif(c.derniere_ecoute)} (${dateHeure(c.derniere_ecoute)})` : "Jamais"),
      h("dt", {}, "Essai gratuit"), h("dd", {}, `${duree(Math.max(0, c.essai))} utilisées sur ${duree(c.essai_total)}, ${c.reponses_essai} réponse${c.reponses_essai > 1 ? "s" : ""} sur ${c.reponses_essai_max}`),
      abonne && [h("dt", {}, "Ce mois-ci"), h("dd", {}, usage(c, 0))],
      h("dt", {}, "Abonnement"), h("dd", {}, c.abonnement_statut
        ? `${OFFRE[c.offre] ?? ""}${c.montant ? `, ${euros(c.montant)} par ${c.rythme === "an" ? "an" : "mois"}` : ""}, ${c.abonnement_statut === "active" ? "actif" : c.abonnement_statut}${c.fin ? (c.resilie ? `, se termine le ${date(c.fin)}` : `, renouvelé le ${date(c.fin)}`) : ""}`
        : "Aucun"),
      lien && [h("dt", {}, "Creem"), h("dd", {}, lien)],
      h("dt", {}, "Réponses aujourd'hui"), h("dd", {}, nombre(c.reponses_jour)),
      h("dt", {}, "Identifiant"), h("dd", {}, h("code", {}, c.id), " ", copier)),
    h("section", { class: "bloc separe" },
      h("h3", {}, abonne ? "Offrir des heures ce mois-ci" : "Offrir du temps d'essai"),
      h("p", { class: "aide" }, abonne ? `Il lui reste ${duree(reste)} et ${nombre(Math.max(0, c.quota_reponses - c.reponses))} réponses ce mois-ci. Une heure offerte donne aussi 200 réponses, jusqu'au prochain renouvellement.`
        : `Il lui reste ${duree(Math.max(0, reste))} d'essai. Offrir du temps remet aussi à zéro son nombre de réponses d'essai.`),
      h("div", { class: "boutons" }, offrir(900, "15 min"), offrir(3600, "1 h"), offrir(5 * 3600, "5 h")),
      h("div", { class: "boutons" }, h("button", { type: "button", class: "petit", onclick: () => {
        if (confirm(`Remettre à zéro ${abonne ? "les heures et les réponses du mois" : "l'essai"} de ${c.email} ?`)) agir("remettre", {}, "Compteur remis à zéro.");
      } }, abonne ? "Remettre le mois à zéro" : "Recommencer l'essai"))),
    h("section", { class: "bloc separe" },
      h("h3", {}, c.bloque ? "Compte suspendu" : "Suspendre le compte"),
      h("p", { class: "aide" }, c.bloque ? "L'IA ne lui répond plus. L'abonnement Creem, lui, continue : résiliez-le dans Creem s'il le faut."
        : "L'IA ne lui répondra plus, et l'app lui affichera « Compte suspendu ». Rien n'est supprimé."),
      h("div", { class: "boutons" }, c.bloque
        ? h("button", { type: "button", class: "principal petit", onclick: () => agir("reactiver", {}, "Compte réactivé.") }, "Réactiver le compte")
        : h("button", { type: "button", class: "danger petit", onclick: () => {
          if (confirm(`Suspendre ${c.email} ? L'IA ne lui répondra plus.`)) agir("suspendre", {}, "Compte suspendu.");
        } }, "Suspendre le compte"))),
    h("section", { class: "bloc separe" },
      h("h3", {}, "Supprimer le compte"),
      h("p", { class: "aide" }, (c.abonnement_statut && !["canceled", "incomplete_expired"].includes(c.abonnement_statut) ? "Son abonnement Creem s'arrête tout de suite, sans remboursement automatique. " : "")
        + "Le compte et son usage sont effacés pour de bon. S'il revient avec le même compte Google dans les 12 mois, il retrouve son essai déjà utilisé et sa suspension."),
      h("div", { class: "boutons" }, h("button", { type: "button", class: "danger petit", onclick: () => supprimer(c) }, "Supprimer le compte"))),
    h("section", { class: "bloc separe" }, h("h3", {}, "Historique"),
      c.journal.length ? h("ul", { class: "historique" }, c.journal.map((j) => h("li", {}, h("time", { datetime: j.quand }, dateHeure(j.quand)),
        h("span", {}, ACTIONS[j.action] ?? j.action, j.detail?.secondes ? ` (${duree(j.detail.secondes)})` : "", j.detail?.abonnement_arrete ? " (abonnement arrêté)" : "", h("span", { class: "detail" }, ` par ${j.admin}`)))))
        : h("p", { class: "aide" }, "Aucune action d'administrateur sur ce compte.")),
  ];
  $("ficheCorps").replaceChildren(...corps.flat().filter(Boolean));
  if (!d.open) d.showModal();
}
$("fiche").addEventListener("click", (e) => { if (e.target === $("fiche")) $("fiche").close(); }); // clic à côté : fermer

// ---------- réglages ----------
const F = () => $("formReglages").elements;
async function chargerReglages() {
  if (!resume) resume = await appeler("admin_resume");
  const r = resume.reglages, f = F();
  f.essai_minutes.value = r.essai_secondes / 60;
  f.essai_reponses.value = r.essai_reponses;
  f.quota_heures.value = r.quota_mensuel_secondes / 3600; f.quota_reponses.value = r.quota_mensuel_reponses;
  f.pro_heures.value = r.pro_mensuel_secondes / 3600; f.pro_reponses.value = r.pro_mensuel_reponses;
  f.alerte_pourcent.value = r.alerte_pourcent;
  f.abonne_par_minute.value = r.abonne_par_minute;
  f.abonne_par_jour.value = r.abonne_par_jour;
  $("prixAff").textContent = resume.offres.map((o) => `${o.nom} ${euros(o.mois)} par mois ou ${euros(o.an)} par an`).join(" ; ");
  $("regMsg").textContent = "";
}
$("formReglages").onsubmit = async (e) => {
  e.preventDefault();
  const form = e.currentTarget, f = form.elements;
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const valeurs = {
    essai_secondes: Math.round(Number(f.essai_minutes.value) * 60), essai_reponses: Number(f.essai_reponses.value),
    alerte_pourcent: Number(f.alerte_pourcent.value), abonne_par_minute: Number(f.abonne_par_minute.value), abonne_par_jour: Number(f.abonne_par_jour.value),
    quota_mensuel_secondes: Math.round(Number(f.quota_heures.value) * 3600), quota_mensuel_reponses: Number(f.quota_reponses.value),
    pro_mensuel_secondes: Math.round(Number(f.pro_heures.value) * 3600), pro_mensuel_reponses: Number(f.pro_reponses.value),
  };
  const bouton = form.querySelector("button[type=submit]"); bouton.disabled = true;
  try {
    resume.reglages = await appeler("admin_reglages", { valeurs });
    $("regMsg").textContent = `Enregistré à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`;
    toast("Réglages enregistrés. Ils s'appliquent tout de suite.");
  } catch (err) {
    if (err instanceof Refus) return echec(err);
    toast(err.message === "demande" ? "Une valeur est hors des limites permises." : "Le serveur ne répond pas. Réessayez.", true);
  } finally { bouton.disabled = false; }
};

// ---------- journal ----------
let jPage = 0;
$("jPrecedent").onclick = () => { jPage--; chargerJournal().catch(echec); };
$("jSuivant").onclick = () => { jPage++; chargerJournal().catch(echec); };
function detailReglages(d) {
  return Object.entries(d || {}).map(([k, { avant, apres }]) => {
    const f = (v) => (k.endsWith("secondes") ? duree(v) : k === "alerte_pourcent" ? `${v} %` : nombre(v));
    return `${NOMS_REGLAGES[k] ?? k} : ${f(avant)} → ${f(apres)}`;
  }).join(", ");
}
async function chargerJournal() {
  const d = await appeler("admin_journal", { page: jPage });
  $("journal").replaceChildren(...d.lignes.map((l) => h("tr", {},
    h("td", { class: "temps" }, dateHeure(l.quand)),
    h("td", {}, h("span", { class: "action-nom" }, ACTIONS[l.action] ?? l.action),
      l.detail?.secondes ? h("span", { class: "detail" }, ` ${duree(l.detail.secondes)}`) : null,
      l.action === "reglages" ? h("div", { class: "detail" }, detailReglages(l.detail)) : null,
      l.detail?.abonnement_arrete ? h("span", { class: "detail" }, " abonnement arrêté") : null),
    h("td", { class: "email" }, !l.compte ? "–" : l.email ? h("button", { type: "button", onclick: () => ouvrir(l.compte) }, l.email) : h("span", { class: "detail" }, "Effacé")),
    h("td", { class: "temps col-cree" }, l.admin))));
  $("journalVide").hidden = d.lignes.length > 0;
  $("journalCompteur").textContent = d.total ? `${nombre(d.total)} action${d.total > 1 ? "s" : ""}` : "";
  $("jPrecedent").disabled = jPage === 0; $("jSuivant").disabled = (jPage + 1) * 50 >= d.total;
  $("jPrecedent").hidden = $("jSuivant").hidden = d.total <= 50;
}

// ---------- démarrage ----------
(async () => {
  if (!C.url || !session) return porte();
  try { resume = await appeler("admin_resume"); }
  catch (e) {
    if (e instanceof Refus) return porte(e.message);
    porte(); $("connexion").hidden = true;
    $("porteTexte").textContent = "Le serveur ne répond pas. Rechargez la page dans un instant.";
    return;
  }
  try { localStorage.setItem("kueline-sans-mesure", "1"); } catch { /* sans stockage */ } // un administrateur ne gonfle pas ses propres chiffres
  $("porte").hidden = true; $("appli").hidden = false;
  aller();
})();
