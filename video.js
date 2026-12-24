// Les vidéos de l'accueil. La démonstration (30 s, muette) démarre quand on la voit et s'arrête hors de l'écran.
// Le film avec le son ne se charge et ne part que si on le demande.
"use strict";
(() => {
  const demo = document.getElementById("demo"), video = document.getElementById("pub"), son = document.getElementById("sonPub");
  let pauseVoulue = matchMedia("(prefers-reduced-motion: reduce)").matches, parNous = false, vue = false;  // animations réduites : rien ne part tout seul
  demo.addEventListener("pause", () => { if (!parNous) pauseVoulue = true; parNous = false; });
  demo.addEventListener("play", () => { pauseVoulue = false; });
  demo.addEventListener("timeupdate", () => { if (!vue && demo.currentTime >= 15) { vue = true; window.noterMesure?.("demo"); } });  // une moitié regardée
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (!pauseVoulue) demo.play().catch(() => {}); }  // lecture refusée par le navigateur : l'affiche et les commandes restent
    else if (!demo.paused) { parNous = true; demo.pause(); }
  }, { threshold: .35 }).observe(demo);

  son.hidden = false;
  son.onclick = () => { video.muted = false; video.play().catch(() => {}); video.focus(); };
  video.addEventListener("play", () => { son.hidden = true; if (!demo.paused) { parNous = true; demo.pause(); } });
})();
