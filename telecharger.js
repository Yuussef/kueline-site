// Boutons « Télécharger », partagés par l'accueil et les pages métiers : la connexion Google d'abord (KS.lien), puis le fichier.
// Sur un téléphone ou un Mac, rien ne s'installe : le bouton propose de garder le lien pour le PC.
"use strict";
(() => {
  const KS = window.KS, C = KS.C, t = KS.t, tous = (s) => [...document.querySelectorAll(s)];
  const windows = /Windows/i.test(navigator.userAgent), mac = /Macintosh|Mac OS X/i.test(navigator.userAgent), avecMac = !!C.telechargementMac;
  const ecrire = (a, texte) => { a.lastChild.textContent = texte; };

  addEventListener("scroll", () => document.querySelector(".haut").classList.toggle("defile", scrollY > 8), { passive: true }); // en-tête opaque dès qu'on descend

  // ---------- temps offert : la vraie valeur du serveur ----------
  if (C.url && tous(".credit").length) KS.offre().then((o) => {
    if (!(o?.secondes >= 60)) return; // sans réponse, le texte de la page reste juste
    const d = KS.duree(o.secondes).replace(/ /g, "\u00a0");
    for (const e of tous(".credit-court")) e.textContent = t(`${d} offertes`, `${d} free`);
    for (const e of tous(".credit")) e.textContent = t(`${d} d'écoute offertes`, `${d} of free listening`);
    for (const e of tous(".credit-reponses")) { e.textContent = t(`Jusqu'à ${o.reponses} réponses écrites par l'IA`, `Up to ${o.reponses} answers written by the AI`); e.hidden = false; }
  });

  // ---------- Mac ----------
  const sectionMac = document.getElementById("mac");
  if (avecMac) {
    for (const e of tous(".systemes")) e.textContent = e.textContent.replace(t("Windows 10 ou 11", "Windows 10 or 11"), t("Windows 10 ou 11, ou Mac à puce Apple", "Windows 10 or 11, or a Mac with Apple silicon"));
    document.documentElement.classList.add("avec-mac");
    if (sectionMac) sectionMac.hidden = false;
    for (const a of tous(".telecharger-mac")) {
      a.hidden = false; a.href = C.telechargementMac;
      a.addEventListener("click", () => setTimeout(() => sectionMac?.scrollIntoView({ behavior: "smooth", block: "start" }), 300));
    }
    if (mac) {  // sur un Mac, le bouton Mac passe en premier
      const haut = document.querySelector(".ouverture .telecharger"), hautMac = document.querySelector(".ouverture .telecharger-mac");
      if (haut && hautMac) { haut.classList.remove("principal"); hautMac.classList.add("principal"); haut.before(hautMac); }
    }
  } else for (const a of tous(".final .telecharger-mac")) {  // version Mac pas encore publiée : annoncée en bas de page seulement
    a.hidden = false; a.classList.add("bientot"); a.removeAttribute("href"); a.setAttribute("aria-disabled", "true");
    ecrire(a, t("Prochainement sur Mac", "Coming soon on Mac"));
  }

  // ---------- garder le lien pour le PC ----------
  let fenetre = null;
  function versPC() {
    if (!fenetre) {
      const lien = `${KS.RACINE}${KS.EN ? "en/" : ""}?utm_source=${mac ? "mac" : "telephone"}`, el = (tag, props, ...dedans) => { const e = Object.assign(document.createElement(tag), props); e.append(...dedans); return e; };
      const etat = el("p", { className: "note" }); etat.setAttribute("role", "status");
      const fait = () => KS.noter("lien_pc");
      const boutons = el("div", { className: "boutons" });
      const partager = navigator.share && el("button", { type: "button", className: "principal", textContent: t("Partager le lien", "Share the link") });
      if (partager) { partager.onclick = () => navigator.share({ title: "Kueline", url: lien }).then(fait).catch(() => {}); boutons.append(partager); }
      const mail = el("a", { className: "bouton" + (partager ? "" : " principal"), textContent: t("Me l'envoyer par e-mail", "Email it to myself"),
        href: "mailto:?subject=" + encodeURIComponent(t("Installer Kueline sur mon PC", "Install Kueline on my PC")) + "&body=" + encodeURIComponent(t("À ouvrir sur mon PC Windows : ", "Open this on my Windows PC: ") + lien) });
      mail.onclick = fait;
      const copier = el("button", { type: "button", textContent: t("Copier le lien", "Copy the link") });
      copier.onclick = () => navigator.clipboard.writeText(lien).then(() => { fait(); etat.textContent = t("Lien copié.", "Link copied."); }).catch(() => { etat.textContent = t("Copie refusée par le navigateur. L'adresse est : ", "The browser refused to copy. The address is: ") + location.host; });
      const fermer = el("button", { type: "button", className: "lien", textContent: t("Fermer", "Close") }); fermer.onclick = () => fenetre.close();
      boutons.append(mail, copier, fermer);
      fenetre = el("dialog", { className: "fenetre vers-pc" },
        el("h2", { id: "titreVersPC", textContent: t("Kueline s'installe sur un PC Windows", "Kueline installs on a Windows PC") }),
        el("p", { textContent: (mac ? t("La version Mac n'est pas encore prête. ", "The Mac version isn't ready yet. ") : "") + t(`Ouvrez ${location.host} sur votre PC, ou gardez le lien pour plus tard.`, `Open ${location.host} on your PC, or keep the link for later.`) }), boutons, etat);
      fenetre.setAttribute("aria-labelledby", "titreVersPC");
      fenetre.addEventListener("click", (e) => { if (e.target === fenetre) fenetre.close(); });
      document.body.append(fenetre);
    }
    fenetre.showModal();
  }

  // ---------- Windows ----------
  for (const a of tous(".lien-exe")) if (C.installateurExe && windows) { a.hidden = false; a.href = KS.lien("exe"); }
  for (const a of tous(".telecharger")) {
    if (C.telechargement) a.href = KS.lien("windows");
    if (windows || (mac && avecMac)) continue;
    if (!a.closest(".haut")) ecrire(a, t("L'installer sur mon PC", "Install it on my PC"));
    a.setAttribute("aria-haspopup", "dialog");
    a.addEventListener("click", (e) => { e.preventDefault(); versPC(); });
  }
})();
