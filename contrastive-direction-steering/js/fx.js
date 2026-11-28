// Motion of the page: the steering field behind the title, sections that rise into view, the reading-progress line.
// All of it is skipped when the visitor asks the system for reduced motion.
(function () {
  var calm = /still=1/.test(location.hash) || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // ---- reading progress under the bar
  var prog = document.getElementById("prog");
  function onScroll() { var h = document.documentElement, m = h.scrollHeight - h.clientHeight; if (prog) prog.style.transform = "scaleX(" + (m > 0 ? Math.min(1, h.scrollTop / m) : 0) + ")"; }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // ---- sections rise into view once
  if (!calm && "IntersectionObserver" in window) {
    document.documentElement.classList.add("js");
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    var sel = "main > section > h2, main > section > .lead, .stat, figure.fig, figure.clip, .panel, .phase .phead, .twocol, .duo > *, .limits li, .bib, .baselines > div, .abstract, .why > h3";
    [].forEach.call(document.querySelectorAll(sel), function (el, i) {
      if (el.closest(".hero")) return;
      el.classList.add("rv"); el.style.transitionDelay = (el.matches(".stat, .limits li, .baselines > div") ? ([].indexOf.call(el.parentNode.children, el) * 90) : 0) + "ms"; io.observe(el);
    });
  }


  // ---- recordings play by themselves while they are on screen and start again after a pause; a click on one holds it
  var K = window.CDS, ends = {};
  ["realPlayers", "vlmPlayers", "simPlayers"].forEach(function (id) {
    var el = document.getElementById(id); if (!el) return;
    el.addEventListener("click", function (e) { var g = K.groups[id.replace("Players", "")]; if (g && e.isTrusted) g._held = g.playing; }, true);
  });
  function autoplay(now) {
    if (!calm && K && K.groups) ["real", "vlm", "sim"].forEach(function (k) {
      var g = K.groups[k]; if (!g || g._held || g.playing || !g.players[0]) return;
      var b = g.players[0].cv.getBoundingClientRect(); if (b.bottom < 80 || b.top > window.innerHeight - 80) return;
      if (g.T >= g.dur - 0.05) { if (!ends[k]) ends[k] = now; if (now - ends[k] < 2600) return; }
      ends[k] = 0; g.btn.click();
    });
    setTimeout(function () { requestAnimationFrame(autoplay); }, 300);
  }
  requestAnimationFrame(autoplay);

})();
