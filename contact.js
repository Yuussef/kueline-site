// Lien « Contact » des pages : l'e-mail du support vient de config.js (rempli par deployer.ps1). Sans lui, le lien reste caché.
"use strict";
if ((window.SOUFFLEUR || {}).beta) document.documentElement.classList.add("beta"); // pages légales : le bon texte
(() => {
  const e = (window.SOUFFLEUR || {}).support || "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return;
  for (const a of document.querySelectorAll("a.contact")) {
    a.href = "mailto:" + e;
    if (!a.textContent.trim()) a.textContent = "Contact";
    a.hidden = false;
  }
  for (const s of document.querySelectorAll(".email-support")) s.textContent = e;
})();
