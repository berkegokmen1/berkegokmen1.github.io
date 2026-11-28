// The opening row: three real-robot runs of CDS, one for each way of giving the target (Qwen points at it, a person
// clicks it, a person presses direction keys). Built from the player groups of real.js. Each run plays by itself (muted, faster than the recording)
// on its own clock and starts again a few seconds after it ends, until the visitor clicks it; a run off the screen waits.
// Nothing moves when the visitor asks for reduced motion.
(function () {
  var K = window.CDS, $ = K.$, R = K.REAL, host = $("heroPlayers");
  // [recording, how the target is given, overlays drawn on it, words after the instruction, times the speed of the recording]
  var CLIPS = [
    ["vlm_banana", "Qwen points at the target", ["points", "dot", "trail"], "", 2],
    ["corn_cds", "A person clicks the target", ["dot", "target", "trail"], "", 2],
    ["stack5_cds", "A person steers with keys", ["dot", "keys", "trail"], " · five cups", 3]
  ];
  if (!host || !K.Group || !K.mountGroup) return;
  for (var i = 0; i < CLIPS.length; i++) if (!R[CLIPS[i][0]]) return;
  K.clear(host);
  var still = K.hash.still || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function press(t) { t.byScript = true; t.g.btn.click(); t.byScript = false; }
  var runs = CLIPS.map(function (c, i) {
    var src = R[c[0]], d = {}; for (var k in src) d[k] = src[k]; d.label = c[1];
    var tile = K.el("div", { class: "tile" }, host), box = K.el("div", {}, tile), ctl = K.el("div", { class: "controls", style: "display:none" }, tile);
    K.el("p", { class: "ttask" }, tile, "“" + d.task + "”" + c[3]);
    var g = K.mountGroup("hero" + i, new K.Group([d], box, ctl, null, [["show", "", true, c[2], 1]]));
    g.players[0].fit = true; g.set(0); g.setRate(c[4]);
    var t = { g: g, auto: !still, visible: true, endAt: 0, byScript: false };
    g.btn.addEventListener("click", function () { if (!t.byScript) t.auto = false; });          // the visitor took over this run
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        t.visible = es[es.length - 1].isIntersecting;
        if (t.auto && !t.visible && g.playing) press(t);                                        // pause while out of view
      }, { threshold: 0.15 }).observe(tile);
    }
    return t;
  });
  function align() {                                                                            // same head height in every tile, so the videos line up
    var hs = runs.map(function (t) { return t.g.players[0].out.parentNode; });
    hs.forEach(function (h) { h.style.minHeight = ""; });
    var m = Math.max.apply(null, hs.map(function (h) { return h.offsetHeight; }));
    hs.forEach(function (h) { h.style.minHeight = m + "px"; });
  }
  align(); setTimeout(align, 1500);
  window.addEventListener("resize", function () { align(); runs.forEach(function (t) { t.g.redraw(); }); });   // marks are sized to the tile
  function watch(now) {
    runs.forEach(function (t) {
      var g = t.g;
      if (!t.auto || !t.visible) return;
      if (!g.playing && g.T < g.dur - 0.05) press(t);                                           // start, or resume after scrolling back
      else if (!g.playing) { if (!t.endAt) t.endAt = now; else if (now - t.endAt > 3200) { t.endAt = 0; press(t); } }   // hold the outcome, then again
      else t.endAt = 0;
    });
    requestAnimationFrame(watch);
  }
  requestAnimationFrame(watch);
})();
