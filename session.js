// Session (Supabase : Google, Microsoft ou code reçu par e-mail) commune au site et à la page « Mon compte ». Aucun secret ici.
"use strict";
// Page affichée dans le cadre d'un autre site : cachée et arrêtée, pour qu'il ne fasse pas cliquer ici sans le savoir.
// (GitHub Pages ne permet pas d'envoyer l'en-tête X-Frame-Options.)
if (window.top !== window.self) { document.documentElement.style.setProperty("display", "none", "important"); throw new Error("page encadrée"); }
window.KS = (() => {
  const C = window.SOUFFLEUR || {};
  if (C.beta) document.documentElement.classList.add("beta"); // bêta gratuite : les prix et l'abonnement sont cachés
  // site en deux langues : les pages anglaises sont dans en/, avec les mêmes scripts ; t(français, anglais) choisit
  const EN = document.documentElement.lang === "en", LOC = EN ? "en-GB" : "fr-FR", t = (fr, en) => (EN ? en : fr);
  // la connexion revient toujours à la racine du site : c'est l'adresse autorisée chez Supabase
  const RACINE = location.origin + location.pathname.replace(/[^/]*$/, "").replace(EN ? /en\/$/ : /$^/, "");
  const prix = (c) => { const n = (c / 100).toLocaleString(LOC, { minimumFractionDigits: c % 100 ? 2 : 0 }); return t(`${n}\u00a0€`, `€${n}`); };
  const lire = () => { try { return JSON.parse(localStorage.getItem("souffleur") || "null"); } catch { return null; } };
  let session = lire();

  const PAR = { google: "Google", azure: "Microsoft", email: "e-mail" }; // moyens de connexion, sous leur nom chez Supabase
  // le profil (nom, photo) vient de Google ou de Microsoft, par Supabase ; seule une photo https de Google est gardée
  const photoSure = (u) => (typeof u === "string" && /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(u) ? u : "");
  const profilDe = (u) => {
    const m = u?.user_metadata || {};
    return { nom: String(m.full_name || m.name || "").slice(0, 80), photo: photoSure(m.avatar_url || m.picture),
      email: u?.email || "", depuis: u?.created_at || "", par: PAR[u?.app_metadata?.provider] ? u.app_metadata.provider : "google" };
  };
  const garder = (s) => {
    session = s && { acces: s.access_token, suite: s.refresh_token, fin: Date.now() + (s.expires_in - 60) * 1000,
      profil: s.user ? profilDe(s.user) : session?.profil || null };
    if (session) localStorage.setItem("souffleur", JSON.stringify(session)); else localStorage.removeItem("souffleur");
  };
  const b64 = (o) => btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const jeton = (type, corps) => fetch(`${C.url}/auth/v1/token?grant_type=${type}`, {
    method: "POST", headers: { apikey: C.cle, "Content-Type": "application/json" }, body: JSON.stringify(corps) });

  // les moyens ouverts chez Supabase : un bouton n'apparaît que s'il marche vraiment
  const moyens = () => fetch(`${C.url}/auth/v1/settings`, { headers: { apikey: C.cle } }).then((r) => r.json())
    .then((r) => Object.keys(PAR).filter((m) => r.external?.[m] === true)).catch(() => ["google"]);
  // code à 6 chiffres reçu par e-mail : ni mot de passe, ni lien à ouvrir. Rend "" si tout va bien, sinon la raison
  const poster = async (chemin, corps) => fetch(`${C.url}/auth/v1/${chemin}`, {
    method: "POST", headers: { apikey: C.cle, "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
  async function envoyerCode(email) {
    const r = await poster("otp", { email, create_user: true });
    return r?.ok ? "" : r?.status === 429 ? "trop" : r?.status === 400 || r?.status === 422 ? "adresse" : "panne";
  }
  async function verifierCode(email, code) {
    const r = await poster("verify", { type: "email", email, token: code });
    if (!r?.ok) return !r || r.status >= 500 ? "panne" : r.status === 429 ? "trop" : "code";
    garder(await r.json()); return "";
  }

  async function connecter(apres, par = "google") {
    if (!C.url) return false;
    const verif = b64(crypto.getRandomValues(new Uint8Array(48)));
    sessionStorage.setItem("verif", verif);
    if (apres) sessionStorage.setItem("apres", apres);
    sessionStorage.setItem("langue", EN ? "en" : "fr"); // pour revenir dans la même langue
    const defi = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verif))));
    location.href = `${C.url}/auth/v1/authorize?` + new URLSearchParams({
      provider: par, redirect_to: RACINE, code_challenge: defi, code_challenge_method: "s256", prompt: "select_account",
      ...(par === "azure" && { scopes: "email profile" }) });
    return true;
  }
  // retour de Google ou de Microsoft : échange le code contre une session ; rend false si la connexion a échoué
  async function terminer(q) {
    const verif = sessionStorage.getItem("verif");
    if (q.get("code") && verif) {
      sessionStorage.removeItem("verif");
      const r = await jeton("pkce", { auth_code: q.get("code"), code_verifier: verif }).catch(() => null);
      if (r?.ok) { garder(await r.json()); return true; }
      return false;
    }
    return !q.get("error");
  }
  async function renouveler() {
    const r = await jeton("refresh_token", { refresh_token: session.suite }).catch(() => null);
    if (r?.ok) garder(await r.json());
    else if (r && r.status < 500) garder(null);
    return !!r?.ok;
  }
  async function valide() {
    if (!session) return false;
    return session.fin > Date.now() || renouveler();
  }
  async function appeler(action, corps) {
    if (!(await valide())) throw new Error("connexion");
    const demander = () => fetch(`${C.url}/functions/v1/souffleur/${action}`, { method: "POST", body: corps && JSON.stringify(corps),
      headers: { apikey: C.cle, Authorization: `Bearer ${session.acces}`, ...(corps && { "Content-Type": "application/json" }) } });
    let r = await demander();
    if (r.status === 401) { if (!(await renouveler())) throw new Error("connexion"); r = await demander(); }
    if (!r.ok) throw new Error("serveur");
    return r.json();
  }
  // profil : déjà connu, sinon demandé une fois à Supabase (sessions ouvertes avant cette version)
  async function profil() {
    if (session?.profil) return session.profil;
    if (!(await valide())) return null;
    const r = await fetch(`${C.url}/auth/v1/user`, { headers: { apikey: C.cle, Authorization: `Bearer ${session.acces}` } }).catch(() => null);
    if (!r?.ok) return null;
    session.profil = profilDe(await r.json());
    localStorage.setItem("souffleur", JSON.stringify(session));
    return session.profil;
  }
  function quitter() {
    if (session) fetch(`${C.url}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: C.cle, Authorization: `Bearer ${session.acces}` } }).catch(() => {});
    garder(null);
  }
  // pastille : la photo Google, sinon l'initiale sur un rond gris
  function pastille(p, taille) {
    const el = document.createElement("span");
    el.className = "pastille"; el.style.setProperty("--taille", taille + "px");
    const initiale = (p?.nom || p?.email || "?").trim().charAt(0).toUpperCase();
    el.textContent = initiale;
    if (p?.photo) {
      const img = new Image(taille, taille);
      img.alt = ""; img.referrerPolicy = "no-referrer"; img.src = p.photo;
      img.onload = () => { el.textContent = ""; el.append(img); };
    }
    return el;
  }
  const prenom = (p) => (p?.nom || "").split(/\s+/)[0] || (p?.email || "").split("@")[0];
  const duree = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return h ? `${h} h${m ? " " + String(m).padStart(2, "0") : ""}` : m ? `${m} min` : `${s} s`; };
  const date = (d) => d ? new Date(d).toLocaleDateString(LOC, { day: "numeric", month: "long", year: "numeric" }) : "";

  // télécharger demande un compte : le lien mène toujours à la page du compte, qui vérifie la connexion puis lance le fichier
  if (C.installateurExe) document.documentElement.classList.add("avec-store"); // le bouton donne l'installateur du Store ; KuelineSetup.exe en second
  const direct = (sorte) => ((sorte === "exe" && C.installateurExe) || C.telechargement);
  const lien = (sorte) => (C.url ? `compte.html?telecharger=${sorte}` : direct(sorte));

  // étapes du parcours (mesure.js) ; rend false si la visite n'est pas comptée
  const noter = (n) => !!window.noterMesure?.(n);
  // temps offert à un nouveau compte : la vraie valeur, réglée dans l'espace administrateur
  const offre = () => fetch(`${C.url}/functions/v1/souffleur/offre`, { method: "POST" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  // ---------- offres : mensuel ou annuel, puis le bouton d'une offre ----------
  let rythme = "mois", abonnement = null;
  const RANG = { essentiel: 0, pro: 1, mois: 0, an: 1 };
  function choisirRythme(r) {
    rythme = r === "an" ? "an" : "mois";
    document.documentElement.dataset.rythme = rythme;
    for (const b of document.querySelectorAll(".rythme button")) b.setAttribute("aria-pressed", String(b.dataset.rythme === rythme));
    etiqueter();
  }
  /** Le texte des boutons selon l'abonnement. En ligne, on ne change que vers le haut (même règle que le serveur). */
  function etiqueter() {
    const a = abonnement;
    for (const b of document.querySelectorAll(".choisir")) {
      const o = b.dataset.offre, nom = o === "pro" ? "Pro" : t("Essentiel", "Essential");
      const meme = a && o === a.offre && rythme === (a.rythme || "mois");
      const monte = a && !meme && !a.resilie && RANG[o] >= RANG[a.offre] && RANG[rythme] >= RANG[a.rythme || "mois"];
      b.disabled = !!a && !monte;
      b.textContent = !a ? t(`Choisir ${nom}`, `Choose ${nom}`) : meme ? t("Votre offre actuelle", "Your current plan")
        : !monte ? t("À la fin de votre période", "When your period ends") : o === a.offre ? t("Passer à l'annuel", "Switch to yearly") : t(`Passer à ${nom}`, `Switch to ${nom}`);
    }
  }
  function abonneA(c) { abonnement = c?.abonne ? c : null; etiqueter(); }
  /** Branche les cartes d'offres de la page : surChoix(bouton, { offre, rythme }). */
  function offres(surChoix) {
    for (const b of document.querySelectorAll(".rythme button")) b.onclick = () => choisirRythme(b.dataset.rythme);
    for (const b of document.querySelectorAll(".choisir")) b.onclick = () => surChoix(b, { offre: b.dataset.offre, rythme });
  }

  return { C, RACINE, offres, choisirRythme, abonneA, noter, offre, EN, LOC, t, prix, lien, direct, get connecte() { return !!session; }, connecter, terminer, moyens, envoyerCode, verifierCode, PAR, appeler, profil, quitter, pastille, prenom, duree, date };
})();

// menu du compte dans l'en-tête : photo + prénom, puis Mon compte, Administration, Se déconnecter
window.KS.menu = (hote, { compte, profil, surQuitter }) => {
  const KS = window.KS, t = KS.t;
  hote.replaceChildren();
  if (!compte) return;
  profil = profil || { nom: "", photo: "", email: compte.email, depuis: "" };
  const bouton = document.createElement("button");
  bouton.type = "button"; bouton.className = "puce-compte"; bouton.setAttribute("aria-haspopup", "menu"); bouton.setAttribute("aria-expanded", "false");
  const nom = document.createElement("span"); nom.className = "puce-nom"; nom.textContent = KS.prenom(profil) || t("Mon compte", "My account");
  bouton.append(KS.pastille(profil, 30), nom);
  bouton.setAttribute("aria-label", `${t("Compte de", "Account of")} ${profil?.nom || compte.email}`);

  const menu = document.createElement("div");
  menu.className = "menu-compte"; menu.setAttribute("role", "menu"); menu.hidden = true;
  const tete = document.createElement("div"); tete.className = "menu-tete";
  const qui = document.createElement("div");
  const n = document.createElement("b"); n.textContent = profil?.nom || t("Votre compte", "Your account");
  const e = document.createElement("span"); e.textContent = compte.email;
  qui.append(n, e); tete.append(KS.pastille(profil, 40), qui);
  menu.append(tete);
  const entree = (texte, action) => {
    const el = document.createElement(typeof action === "string" ? "a" : "button");
    el.className = "menu-entree"; el.setAttribute("role", "menuitem"); el.textContent = texte;
    if (typeof action === "string") el.href = action; else { el.type = "button"; el.onclick = action; }
    menu.append(el); return el;
  };
  entree(t("Mon compte", "My account"), "compte.html");
  if (compte.admin) entree("Administration", KS.RACINE + "admin.html");
  entree(t("Se déconnecter", "Sign out"), () => { KS.quitter(); fermer(); surQuitter(); });

  const fermer = () => { menu.hidden = true; bouton.setAttribute("aria-expanded", "false"); };
  bouton.onclick = () => {
    const ouvrir = menu.hidden;
    menu.hidden = !ouvrir; bouton.setAttribute("aria-expanded", String(ouvrir));
    if (ouvrir) menu.querySelector(".menu-entree")?.focus();
  };
  menu.addEventListener("keydown", (ev) => {
    const items = [...menu.querySelectorAll(".menu-entree")], i = items.indexOf(document.activeElement);
    if (ev.key === "Escape") { fermer(); bouton.focus(); }
    else if (ev.key === "ArrowDown") { ev.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  });
  // un seul écouteur par en-tête, même si le menu est refait
  hote.fermer = fermer;
  if (!hote.ecoute) { hote.ecoute = true; document.addEventListener("click", (ev) => { if (!hote.contains(ev.target)) hote.fermer?.(); }); }
  hote.append(bouton, menu);
};

// retour arrière depuis Google : la page revient du cache, ses boutons doivent revivre
addEventListener("pageshow", (e) => { if (e.persisted) for (const b of document.querySelectorAll("button:disabled")) b.disabled = false; });
