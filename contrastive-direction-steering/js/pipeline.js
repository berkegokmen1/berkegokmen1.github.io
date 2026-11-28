// The animated overview of the method (six stages, plays by itself; the stage buttons jump to one).
(function () {
  var K = window.CDS, C = K.C, $ = K.$, M = window.CDS_METHOD;
  var text = K.text, arrow = K.arrow, rrect = K.rrect;
  var usable = {}; M.usable.forEach(function (k) { usable[k] = true; });
  function box(c, x, y, w, h, fill, label, size, dotted) {
    rrect(c, x, y, w, h, 12); c.fillStyle = fill; c.fill(); c.strokeStyle = "#55555f"; c.lineWidth = 1.3;
    c.setLineDash(dotted ? [3, 4] : []); c.stroke(); c.setLineDash([]);
    if (label) text(c, label, x + w / 2, y + h / 2, size || 15, C.ink, "center");
  }
  function pill(c, x, y, w, h, fill) { rrect(c, x, y, w, h, h / 2); c.fillStyle = fill || "#fff"; c.fill(); c.strokeStyle = C.line; c.lineWidth = 1; c.stroke(); }
  // ------------------------------------------------------------------ pipeline
  var STEPS = [
    ["1 frozen policy", "The policy turns noise into a chunk of actions in ten denoising steps, given the camera images and the instruction. Its weights are never changed."],
    ["2 add a direction", "A steering direction is a fixed offset to the action tokens of the action expert. The same offset is added at every denoising step."],
    ["3 its effect", "The effect of a direction is the difference between the prediction with and without it, for the same input and the same noise. Shown: two real policy calls."],
    ["4 contrast", "Training asks effects of the same direction to agree across scenes, and effects of different directions to differ. Only the directions are trained; no labels or rewards are used."],
    ["5 measure", "After discovery the gripper move of every direction is measured once on held-out scenes. Shown: the 64 measured moves of the π0.5-DROID dictionary."],
    ["6 apply", "At a policy call a target selects directions and their strength, and their weighted sum is added at every denoising step. The chunk moves toward the target."]
  ];
  var pipe = { step: 0, t: 0, playing: true, last: 0 };
  var pv = new K.View3(-0.6, 0.35), SC = window.CDS_SCENES, imgs = [];
  SC.scenes.forEach(function (_, i) { var im = new Image(); im.onload = function () { if (!pipe.playing) drawPipe(); }; im.src = "media/method/scene_" + i + ".jpg"; imgs.push(im); });
  function effPath(c, k, s, ox, oy, sc, col, w) {
    var P = M.paths[s][k]; c.strokeStyle = col; c.lineWidth = w || 2; c.beginPath();
    P.forEach(function (p, i) { var q = pv.p(p); if (i) c.lineTo(ox + q[0] * sc, oy + q[1] * sc); else c.moveTo(ox + q[0] * sc, oy + q[1] * sc); });
    c.stroke(); var e = pv.p(P[P.length - 1]); return [ox + e[0] * sc, oy + e[1] * sc];
  }
  function drawPipe() {
    var cv = $("pipe"), c = K.ctx2d(cv), W = cv._lw, H = cv._lh, s = pipe.step, t = pipe.t;
    c.clearRect(0, 0, W, H);
    // left: the frozen policy and its denoising loop
    rrect(c, 12, 12, 560, H - 24, 18); c.fillStyle = "#f6f6f4"; c.fill(); c.strokeStyle = C.line; c.stroke();
    box(c, 28, 40, 150, 56, "#fff", "images", 15); text(c, "+ instruction", 103, 110, 13, C.grey, "center");
    box(c, 214, 40, 150, 56, "#fff", "backbone", 15); text(c, "VLM / video", 289, 110, 13, C.grey, "center");
    arrow(c, 180, 68, 212, 68, C.ink, 1.3); arrow(c, 366, 68, 398, 68, C.ink, 1.3);
    box(c, 400, 30, 156, 150, "#fff", "", 15); text(c, "action expert", 478, 50, 15, C.ink, "center");
    text(c, "frozen", 478, 164, 13, C.grey, "center");
    var stepNow = Math.min(9, Math.floor((t % 5) / 5 * 10));
    var flash = s >= 1 ? 1 - (((t % 5) / 5 * 10) % 1) : 0;
    for (var i = 0; i < 5; i++) pill(c, 416 + i * 26, 72, 20, 34, (s >= 1) ? "rgba(170,214,182," + (0.35 + 0.65 * flash) + ")" : "#fff");
    text(c, "action tokens", 478, 124, 12, C.grey, "center");
    if (s >= 1) {
      box(c, 214, 150, 150, 40, "#fff", s === 5 ? "+ Σ α b" : "+ direction b", 15, true);
      arrow(c, 366, 170, 414, 108, C.ink, 1.3);
      text(c, "at every denoising step", 289, 204, 12, C.grey, "center");
    }
    // denoising track
    text(c, "noise", 40, 262, 14, C.ink, "left"); text(c, "action", 544, 262, 14, C.ink, "right");
    for (i = 0; i < 10; i++) {
      var x = 96 + i * 40, on = i <= stepNow;
      rrect(c, x, 250, 32, 24, 8); c.fillStyle = on ? (s >= 1 ? "#cfe6d4" : "#dcdce4") : "#fff"; c.fill(); c.strokeStyle = C.line; c.stroke();
      if (s >= 1 && on) text(c, "+b", x + 16, 262, 11, "#1c7c3c", "center");
    }
    c.setLineDash([5, 4]); c.strokeStyle = C.ink; c.lineWidth = 1.2; c.beginPath(); c.moveTo(96, 290); c.lineTo(488, 290); c.stroke(); c.setLineDash([]);
    arrow(c, 480, 290, 492, 290, C.ink, 1.2, 7);
    text(c, "ten denoising steps", 292, 308, 12, C.grey, "center");
    // chunk drawn below: without (grey) and with (green) a direction, a real measured pair
    var k = 27, ox = 120, oy = 352;
    c.strokeStyle = "#9a9aa5"; c.lineWidth = 2; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + 150, oy); c.stroke();
    text(c, "predicted gripper path", ox + 170, oy, 12, C.grey, "left");
    if (s >= 1) { c.strokeStyle = "#1c7c3c"; c.beginPath(); c.moveTo(ox, oy); c.quadraticCurveTo(ox + 80, oy - 4, ox + 150, oy - 20 * Math.min(1, (t % 5) / 2)); c.stroke(); }
    // right: what this step is about
    rrect(c, 588, 12, W - 600, H - 24, 18); c.fillStyle = "#fff"; c.fill(); c.strokeStyle = C.line; c.stroke();
    var RX = 600, RW = W - 624, cx = RX + RW / 2;
    text(c, STEPS[s][0].slice(2), cx, 36, 17, C.ink, "center", true);
    var a = Math.min(1, t / 1.5);
    if (s === 0) {
      for (i = 0; i < 15; i++) { var px = RX + 40 + i * 30, py = 200 - 90 * Math.sin(i / 14 * 2.2) * a + (1 - a) * 40 * Math.sin(i * 12.9898) ; pill(c, px - 8, py - 8, 16, 16, "#fff"); }
      text(c, "a chunk of 15 actions, from noise", cx, 330, 13, C.grey, "center");
    } else if (s === 1) {
      for (var r = 0; r < 4; r++) {
        c.strokeStyle = ["#1c7c3c", C.orange, "#1c7c3c", C.base][r]; c.lineWidth = 2; c.beginPath();
        for (i = 0; i < 15; i++) { var v = M.channels[r][i] * 260 * a; var X = RX + 60 + i * 28, Y = 110 + r * 62 - v; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
        c.stroke(); c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(RX + 60, 110 + r * 62); c.lineTo(RX + 452, 110 + r * 62); c.stroke();
      }
      text(c, "four of the 1024 channels of one learned direction,", cx, 330, 13, C.grey, "center");
      text(c, "over the 15 action steps (smooth: 4 cosine components)", cx, 350, 13, C.grey, "center");
    } else if (s === 2 || s === 3) {
      // real policy calls in two scenes: the gripper path predicted alone (white) and with a direction (colour), same noise
      var ds = s === 2 ? [0] : [0, 3], cols = ["#1c7c3c", C.orange], sz = s === 2 ? 216 : 132, gapx = s === 2 ? 28 : 150;
      var x0 = cx - sz - gapx / 2, y0 = s === 2 ? 62 : 52, n = 1 + Math.min(1, t / 2.2) * 14;
      [0, 5].forEach(function (si, j) {       // the two scenes where the policy's own path is longest in the image
        var sc = SC.scenes[si];
        ds.forEach(function (di, q) {
          var x = x0 + j * (sz + gapx), y = y0 + q * (sz + 14), B = [sc.ee].concat(sc.base), P = [sc.ee].concat(sc.st[di]);
          c.save(); rrect(c, x, y, sz, sz, 12); c.clip();
          if (imgs[si].complete && imgs[si].naturalWidth) c.drawImage(imgs[si], x, y, sz, sz); else { c.fillStyle = "#ddd"; c.fillRect(x, y, sz, sz); }
          [[P, cols[q] === "#1c7c3c" ? "#3fd07a" : cols[q], 3.5], [B, "#fff", 3]].forEach(function (L) {   // white last, so it stays on top
            [["rgba(0,0,0,.6)", L[2] + 3], [L[1], L[2]]].forEach(function (st) { c.strokeStyle = st[0]; c.lineWidth = st[1]; c.lineJoin = "round"; c.lineCap = "round"; c.beginPath();
              for (var i = 0; i < L[0].length && i <= n; i++) { var X = x + L[0][i][0] * sz, Y = y + L[0][i][1] * sz; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.stroke(); });
            var e = L[0][Math.min(L[0].length - 1, Math.floor(n))]; c.fillStyle = L[1]; c.strokeStyle = "rgba(0,0,0,.7)"; c.lineWidth = 1.5; c.beginPath(); c.arc(x + e[0] * sz, y + e[1] * sz, 4, 0, 7); c.fill(); c.stroke();
          });
          c.fillStyle = C.orange; c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.beginPath(); c.arc(x + sc.ee[0] * sz, y + sc.ee[1] * sz, 3, 0, 7); c.fill(); c.stroke();
          c.restore();
          if (s === 2) text(c, j ? "scene B" : "scene A", x + sz / 2, y + sz + 16, 13, C.ink, "center");
        });
      });
      if (s === 2) { text(c, "white: the path the policy predicts alone (short here)", cx, 318, 13, C.grey, "center"); text(c, "green: same input, same noise, one direction added", cx, 338, 13, C.grey, "center"); text(c, "the difference is the effect of the direction", cx, 358, 13, C.ink, "center"); }
      else {
        [0, 1].forEach(function (q) { var yy = y0 + q * (sz + 14) + sz / 2; text(c, "agree", cx, yy - 12, 14, "#1c7c3c", "center"); arrow(c, cx - 14, yy + 6, cx - 62, yy + 6, "#1c7c3c", 1.6, 7); arrow(c, cx + 14, yy + 6, cx + 62, yy + 6, "#1c7c3c", 1.6, 7);
          [0, 1].forEach(function (j) { var bx = x0 + j * (sz + gapx) + 6, by = y0 + q * (sz + 14) + 6; rrect(c, bx, by, 92, 20, 8); c.fillStyle = "rgba(255,255,255,.9)"; c.fill(); text(c, q ? "direction 2" : "direction 1", bx + 46, by + 10.5, 12, cols[q], "center"); }); });
        var ym = y0 + sz + 7; text(c, "differ", cx, ym, 14, C.base, "center"); arrow(c, cx, ym - 11, cx, ym - 36, C.base, 1.6, 7); arrow(c, cx, ym + 11, cx, ym + 36, C.base, 1.6, 7);
        text(c, "scene A", x0 + sz / 2, y0 + 2 * sz + 30, 13, C.ink, "center"); text(c, "scene B", x0 + sz + gapx + sz / 2, y0 + 2 * sz + 30, 13, C.ink, "center");
        text(c, "the same direction should agree across scenes, two directions should differ", cx, 366, 12, C.grey, "center");
      }
    } else if (s === 4) {
      var ord = M.m.map(function (m, i) { return i; }).sort(function (p, q) { return pv.p(M.m[p])[2] - pv.p(M.m[q])[2]; });
      ord.forEach(function (i) { var p = pv.p(M.m[i]); arrow(c, cx, 190, cx + p[0] * 3400 * a, 190 + p[1] * 3400 * a, usable[i] ? "#1c7c3c" : "#b9b9c4", 1.4, 6); });
      text(c, "mean gripper move of each direction (16 held-out scenes)", cx, 350, 13, C.grey, "center");
    } else {
      var tg = [cx + 120, 110], st0 = [cx - 170, 250];
      c.setLineDash([5, 4]); c.strokeStyle = C.target; c.lineWidth = 2.5; c.beginPath(); c.arc(tg[0], tg[1], 18, 0, 7); c.stroke(); c.setLineDash([]);
      text(c, "target", tg[0], tg[1] - 32, 13, C.ink, "center");
      c.strokeStyle = "#9a9aa5"; c.lineWidth = 2; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(st0[0], st0[1]); c.quadraticCurveTo(cx - 20, 250, cx + 110, 270); c.stroke(); c.setLineDash([]);
      text(c, "policy alone", cx + 118, 286, 13, C.grey, "center");
      c.strokeStyle = "#1c7c3c"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(st0[0], st0[1]);
      c.quadraticCurveTo(cx + 10, 250 - 10 * a, cx + 110 + 8 * a, 270 - 148 * a); c.stroke();
      c.fillStyle = C.orange; c.beginPath(); c.arc(st0[0], st0[1], 6, 0, 7); c.fill(); text(c, "gripper", st0[0], st0[1] + 20, 13, C.ink, "center");
      text(c, "click, VLM or direction keys give the target", cx, 340, 13, C.grey, "center");
    }
  }
  function setStep(i) { pipe.step = i; pipe.t = 0; pickStep(i, true); $("pipeText").textContent = STEPS[i][1]; drawPipe(); }
  var stepBox = $("pipeSteps"), stepBtns = [];
  STEPS.forEach(function (s, i) { var b = K.el("button", { type: "button" }, stepBox); K.el("b", {}, b, s[0]); b.addEventListener("click", function () { setStep(i); }); stepBtns.push(b); });
  function pickStep(i) { stepBtns.forEach(function (b, j) { b.classList.toggle("on", i === j); }); }
  $("pipePlay").addEventListener("click", function () { pipe.playing = !pipe.playing; this.textContent = pipe.playing ? "Pause" : "Play"; });
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || K.hash.still) { pipe.playing = false; $("pipePlay").textContent = "Play"; }
  setStep(+(K.hash.pipe || 0)); if (!pipe.playing) { pipe.t = 3; drawPipe(); }

  function tick(now) {
    var dt = Math.min(0.1, (now - (pipe.last || now)) / 1000); pipe.last = now;
    if (pipe.playing) { pipe.t += dt; if (pipe.t > 6) setStep((pipe.step + 1) % STEPS.length); else drawPipe(); }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
