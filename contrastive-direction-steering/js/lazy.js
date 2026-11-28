// Lazy loading. Nothing below the first screen is fetched or animated before the visitor gets near it.
//   K.whenNear(el, fn, margin)   run fn once when el comes within `margin` of the screen (default 700 px)
//   K.near(el)                   false while el is far from the screen: drawing loops skip their work then
// Clips written as <video data-src data-poster> get their poster first, then their file, as they come near. Those marked
// data-auto play (muted, looping) while most of them is on screen and pause when they leave it; with "reduce motion" set
// in the system they wait for the play button.
(function () {
  var K = window.CDS, IO = "IntersectionObserver" in window;
  K.whenNear = function (el, fn, margin) {
    if (!IO || !el) { fn(); return; }
    var o = new IntersectionObserver(function (es) { for (var i = 0; i < es.length; i++) if (es[i].isIntersecting) { o.disconnect(); fn(); return; } }, { rootMargin: margin || "700px 0px" });
    o.observe(el);
  };
  var state = IO ? new WeakMap() : null;
  var watcher = IO ? new IntersectionObserver(function (es) { es.forEach(function (e) { state.set(e.target, e.isIntersecting); }); }, { rootMargin: "200px 0px" }) : null;
  K.near = function (el) { if (!IO || !el) return true; if (!state.has(el)) { state.set(el, true); watcher.observe(el); } return state.get(el); };

  var calm = K.hash.still || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function arm(v) { if (!v.getAttribute("src")) { v.setAttribute("src", v.getAttribute("data-src")); } }
  [].forEach.call(document.querySelectorAll("video[data-src]"), function (v) {
    v.muted = true; v.addEventListener("click", function () { if (v.paused) { arm(v); v.play(); } else v.pause(); });
    K.whenNear(v, function () { if (v.getAttribute("data-poster")) v.setAttribute("poster", v.getAttribute("data-poster")); }, "1500px 0px");
    K.whenNear(v, function () { v.preload = "metadata"; arm(v); }, "350px 0px");
    if (v.hasAttribute("data-auto") && IO && !calm) {
      new IntersectionObserver(function (es) {
        var e = es[es.length - 1];
        if (e.intersectionRatio >= 0.6) { arm(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else if (!v.paused) v.pause();
      }, { threshold: [0, 0.6] }).observe(v);
    }
  });
})();
