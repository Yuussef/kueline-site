// La vidéo de l'accueil : elle démarre sans son quand on la voit, s'arrête hors de l'écran, et un bouton la relance avec le son.
"use strict";
(() => {
  const video = document.getElementById("pub"), son = document.getElementById("sonPub");
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;  // animations réduites : rien ne part tout seul
  let pauseVoulue = calme, parNous = false;
  son.hidden = false;
  son.onclick = () => { pauseVoulue = false; video.muted = false; video.loop = false; video.currentTime = 0; son.hidden = true; video.play().catch(() => {}); video.focus(); };
  video.addEventListener("volumechange", () => { son.hidden = !video.muted; });
  video.addEventListener("pause", () => { if (!parNous) pauseVoulue = true; parNous = false; });
  video.addEventListener("play", () => { pauseVoulue = false; });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (!pauseVoulue) video.play().catch(() => {}); }  // lecture refusée par le navigateur : l'affiche et les commandes restent
    else if (!video.paused) { parNous = true; video.pause(); }
  }, { threshold: .35 }).observe(video);
})();
