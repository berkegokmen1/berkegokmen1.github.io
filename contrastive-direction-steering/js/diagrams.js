// Method diagrams, drawn in the page. Each <canvas data-dg="..."> is one panel in its own logical coordinates.
// A panel draws only while it is near the screen; with "reduce motion" it shows one settled frame.
(function () {
  var K = window.CDS;
  var calm = (K.hash && K.hash.still) || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var INK = "#15161a", MUTE = "#8b8c90", SOFT = "#c9c9c6", HAIR = "#e4e4e0", GROUND = "#f6f6f4";
  var GREEN = "#1c7c3c", AMBER = "#e07b00";
  var HUES = ["#1c7c3c", "#e07b00", "#a8327e", "#8a6d00", "#c2452d", "#56641f"];
  var MONO = '"LM Mono", ui-monospace, Menlo, monospace';

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function seg(t, a, b) { return ease((t - a) / (b - a)); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function label(c, s, x, y, o) {
    o = o || {};
    c.font = (o.w || 400) + " " + (o.size || 12.5) + "px " + MONO; c.fillStyle = o.color || INK;
    c.textAlign = o.align || "center"; c.textBaseline = o.base || "alphabetic"; c.fillText(s, x, y);
  }
  function line(c, x0, y0, x1, y1, col, w, dash) {
    c.beginPath(); c.setLineDash(dash || []); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = col; c.lineWidth = w || 1.5; c.lineCap = "round"; c.stroke(); c.setLineDash([]);
  }
  function arrow(c, x0, y0, x1, y1, col, w, dash) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 2) return;
    var ux = dx / L, uy = dy / L, h = Math.min(8, L * 0.6) * (w > 2.4 ? 1.25 : 1);
    line(c, x0, y0, x1 - ux * h * 0.7, y1 - uy * h * 0.7, col, w, dash);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - ux * h - uy * h * 0.5, y1 - uy * h + ux * h * 0.5); c.lineTo(x1 - ux * h + uy * h * 0.5, y1 - uy * h - ux * h * 0.5); c.closePath(); c.fillStyle = col; c.fill();
  }
  function dot(c, x, y, r, fill, stroke, w) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = w || 1.5; c.stroke(); } }
  function box(c, x, y, w, h, r, fill, stroke) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
  }
  // curved reach from (x0,y0) to (x1,y1), drawn up to fraction u
  function reach(c, x0, y0, x1, y1, bend, col, w, u) {
    var mx = (x0 + x1) / 2 + bend * (y1 - y0) * 0.25, my = (y0 + y1) / 2 - bend * (x1 - x0) * 0.25, n = 28;
    u = u == null ? 1 : u; c.beginPath();
    for (var i = 0; i <= n * u; i++) { var s = i / n, a = (1 - s) * (1 - s), b = 2 * s * (1 - s), d = s * s; var x = a * x0 + b * mx + d * x1, y = a * y0 + b * my + d * y1; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; c.stroke();
  }
  function gripper(c, x, y) { dot(c, x, y, 5.5, "#fff", INK, 1.6); dot(c, x, y, 1.8, INK); }

  var shared = {};   // state shared between the two panels of one diagram

  // ------------------------------------------------------------------ 1. discover the directions
  // One clock for both panels: s = how far the directions are learned (0 start, 1 learned), k = the direction shown.
  var ND = 6, NS = 3;
  // One loop: direction 1 before learning, learning, learned; then the other learned directions in turn; fade, start again.
  var D_T0 = 1.6, D_T1 = 6.0, D_HOLD = 7.6, D_EACH = 1.7, D_T = D_HOLD + (ND - 1) * D_EACH;
  function discoverState(t) {
    if (shared.dk != null) return { s: calm ? shared.sTo : lerp(shared.sFrom, shared.sTo, seg(t, shared.tSet, shared.tSet + 1.8)), k: shared.dk, fade: 1 };   // the visitor chose
    if (calm) return { s: 1, k: 0, fade: 1 };
    var u = t % D_T;
    return { s: seg(u, D_T0, D_T1), k: u < D_HOLD ? 0 : 1 + Math.min(ND - 2, Math.floor((u - D_HOLD) / D_EACH)),
             fade: Math.min(seg(u, 0, 0.5), 1 - seg(u, D_T - 0.5, D_T)) };
  }
  function veil(c, st, W, H) { if (st.fade < 1) { c.fillStyle = "rgba(255,255,255," + (1 - st.fade) + ")"; c.fillRect(0, 0, W, H); } }
  function effAngle(k, r, s) {         // angle of the effect of direction k in scene r
    var fin = -1.5708 + k * 6.2832 / ND + 0.35, start = rnd(k * 7 + r * 13 + 3) * 6.2832;
    var d = start - fin; d = Math.atan2(Math.sin(d), Math.cos(d));
    return fin + d * (1 - s) + (rnd(k * 5 + r) - 0.5) * 0.16 * s;
  }
  var SCN = [{ ex: -30, ey: -92, bend: 0.5 }, { ex: 6, ey: -104, bend: -0.35 }, { ex: 34, ey: -84, bend: -0.6 }];
  function drawScenes(c, t) {
    var st = discoverState(t), col = HUES[st.k];
    var nw = c.narrow, z = nw ? 0.72 : 1, fs = nw ? 12.5 : 14.5;
    label(c, "one direction, added in three scenes", nw ? 180 : 270, 22, { color: MUTE, size: fs });
    for (var r = 0; r < NS; r++) {
      var x = nw ? 4 + r * 119 : 12 + r * 176, y = 38, w = nw ? 114 : 164, h = nw ? 150 : 196, sc = SCN[r];
      box(c, x, y, w, h, 12, GROUND);
      for (var j = 0; j < 3; j++) { var ox = x + 20 + rnd(r * 9 + j) * (w - 40), oy = y + 20 + rnd(r * 17 + j + 4) * 70 * z; box(c, ox - 7, oy - 7, 14, 14, 4, "#fff", SOFT); }
      var gx = x + w / 2, gy = y + h - 24, ex = gx + sc.ex * z, ey = gy + sc.ey * z;
      var a = effAngle(st.k, r, st.s), L = 44 * z, sx = ex + Math.cos(a) * L, sy = ey + Math.sin(a) * L;
      reach(c, gx, gy, ex, ey, sc.bend, SOFT, 2.4);
      reach(c, gx, gy, sx, sy, sc.bend, col, 2.6);
      arrow(c, ex, ey, sx, sy, INK, 1.3, [3, 3]);
      dot(c, ex, ey, 3, SOFT); dot(c, sx, sy, 3.4, col);
      gripper(c, gx, gy);
      label(c, "scene " + (r + 1), x + w / 2, y + h + 19, { color: MUTE, size: fs });
    }
    if (nw) {
      line(c, 8, 232, 30, 232, SOFT, 2.4); label(c, "policy alone", 37, 236, { align: "left", color: MUTE, size: 12 });
      line(c, 150, 232, 172, 232, col, 2.6); label(c, "with the direction", 179, 236, { align: "left", color: MUTE, size: 12 });
      arrow(c, 8, 254, 31, 254, INK, 1.3, [3, 3]); label(c, "its effect", 37, 258, { align: "left", color: MUTE, size: 12 });
      veil(c, st, 360, 268); return;
    }
    line(c, 14, 284, 38, 284, SOFT, 2.4); label(c, "policy alone", 46, 289, { align: "left", color: MUTE, size: 14 });
    line(c, 172, 284, 196, 284, col, 2.6); label(c, "with the direction", 204, 289, { align: "left", color: MUTE, size: 14 });
    arrow(c, 384, 284, 410, 284, INK, 1.3, [3, 3]); label(c, "its effect", 418, 289, { align: "left", color: MUTE, size: 14 });
    veil(c, st, 540, 296);
  }
  function drawEffects(c, t) {
    var st = discoverState(t), cx = 160, cy = 150, R = 96;
    label(c, "effects of all directions", cx, 22, { color: MUTE });
    dot(c, cx, cy, R, null, HAIR, 1.2); dot(c, cx, cy, 2, SOFT);
    for (var k = 0; k < ND; k++) for (var r = 0; r < NS; r++) {
      var a = effAngle(k, r, st.s), on = k === st.k, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
      if (on) arrow(c, cx, cy, x - Math.cos(a) * 7, y - Math.sin(a) * 7, HUES[k], 1.8);
      c.globalAlpha = on ? 1 : 0.5; dot(c, x, y, on ? 5.6 : 4.2, HUES[k]); c.globalAlpha = 1;
    }
    var learned = st.s > 0.97, before = st.s < 0.03;
    label(c, learned ? "same direction: effects agree" : before ? "before learning: effects disagree" : "learning", cx, 276, { color: learned ? INK : MUTE });
    label(c, learned ? "different directions: spread apart" : before ? "from scene to scene" : "", cx, 294, { color: learned ? INK : MUTE });
    veil(c, st, 320, 304);
  }

  // ------------------------------------------------------------------ 2. steer toward a target
  var NE = 8, EFF = [];
  var S2 = { g: [170, 262], e0: [112, 112], tg: [252, 96] };
  var DA = Math.atan2(S2.tg[1] - S2.e0[1], S2.tg[0] - S2.e0[0]);
  for (var i = 0; i < NE; i++) { var ang = DA + 0.07 + i * 6.2832 / NE + (i ? (rnd(i + 40) - 0.5) * 0.3 : 0), len = i ? 0.5 + rnd(i + 60) * 0.35 : 0.8; EFF.push([Math.cos(ang) * len, Math.sin(ang) * len]); }
        // gripper, unsteered end point, target
  var DV = [(S2.tg[0] - S2.e0[0]) / 100, (S2.tg[1] - S2.e0[1]) / 100];   // needed move, in effect units
  var best = 0, bc = -2;
  EFF.forEach(function (m, i) { var cs = (m[0] * DV[0] + m[1] * DV[1]) / Math.hypot(m[0], m[1]) / Math.hypot(DV[0], DV[1]); if (cs > bc) { bc = cs; best = i; } });
  var ALOOK = EFF.map(function (m, i) { return i === best ? (m[0] * DV[0] + m[1] * DV[1]) / (m[0] * m[0] + m[1] * m[1]) : 0; });
  var AGRAD = (function () {            // strengths of smallest size that reach the target: alpha = M^T (M M^T + lam I)^-1 d
    var a = 0.02, b = 0, d = 0.02; EFF.forEach(function (m) { a += m[0] * m[0]; b += m[0] * m[1]; d += m[1] * m[1]; });
    var det = a * d - b * b, qx = (d * DV[0] - b * DV[1]) / det, qy = (a * DV[1] - b * DV[0]) / det;
    return EFF.map(function (m) { return m[0] * qx + m[1] * qy; });
  })();
  function steerState(t) {
    var T = 7.5, mode = shared.mode != null ? shared.mode : Math.floor(t / T) % 2, u = calm ? T : (t - (shared.t0 || 0)) % T;
    if (shared.mode == null) u = calm ? T : t % T;
    var al = (mode ? AGRAD : ALOOK), mv = [0, 0]; al.forEach(function (a, i) { mv[0] += a * EFF[i][0]; mv[1] += a * EFF[i][1]; });
    return { mode: mode, u: u, al: al, mv: mv, need: seg(u, 0.9, 1.7), pick: seg(u, 2.0, 3.0), go: seg(u, 3.2, 4.8) };
  }
  function drawSteerScene(c, t) {
    var st = steerState(t), g = S2.g, e = S2.e0, T = S2.tg;
    box(c, 12, 12, 336, 286, 14, GROUND);
    box(c, e[0] - 22, e[1] - 34, 30, 30, 7, "#fff", SOFT); label(c, "wrong object", e[0] - 8, e[1] - 44, { color: MUTE, size: 11.5 });
    box(c, T[0] - 15, T[1] - 15, 30, 30, 7, "#fff", SOFT);
    var ping = (st.u % 1.6) / 1.6; c.globalAlpha = 1 - ping; dot(c, T[0], T[1], 8 + ping * 18, null, AMBER, 1.5); c.globalAlpha = 1;
    dot(c, T[0], T[1], 5, AMBER); label(c, "target", T[0], T[1] - 26, { color: AMBER, w: 700 });
    reach(c, g[0], g[1], e[0], e[1], 0.45, SOFT, 2.6); dot(c, e[0], e[1], 3.4, SOFT);
    label(c, "policy alone", e[0] - 30, e[1] + 78, { color: MUTE, size: 11.5 });
    if (st.need > 0) arrow(c, e[0], e[1], lerp(e[0], T[0], st.need * 0.92), lerp(e[1], T[1], st.need * 0.92), INK, 1.3, [3, 3]);
    if (st.need > 0.9) label(c, "needed move", (e[0] + T[0]) / 2, (e[1] + T[1]) / 2 - 12, { size: 11.5 });
    if (st.go > 0) {
      var px = e[0] + st.mv[0] * 100 * st.go, py = e[1] + st.mv[1] * 100 * st.go;
      reach(c, g[0], g[1], px, py, lerp(0.45, -0.3, st.go), GREEN, 3); dot(c, px, py, 4, GREEN);
      if (st.go > 0.95) label(c, "with CDS", px + 34, py + 70, { color: GREEN, w: 700, size: 11.5 });
    }
    gripper(c, g[0], g[1]);
  }
  function drawSteerPick(c, t) {
    var st = steerState(t), cx = 150, cy = 108, U = 78;
    label(c, "measured effects of the directions", cx, 20, { color: MUTE });
    dot(c, cx, cy, 2, SOFT);
    EFF.forEach(function (m, i) {
      var a = st.al[i], w = st.mode ? clamp(Math.abs(a) / 0.6, 0, 1) : (i === best ? 1 : 0), on = st.pick * w;
      arrow(c, cx, cy, cx + m[0] * U, cy + m[1] * U, SOFT, 1.4);
      if (on > 0.05) { c.globalAlpha = on; arrow(c, cx, cy, cx + m[0] * U, cy + m[1] * U, GREEN, 1.4 + on * 1.2); c.globalAlpha = 1; }
    });
    if (st.need > 0) arrow(c, cx, cy, cx + DV[0] * U * st.need, cy + DV[1] * U * st.need, INK, 1.3, [3, 3]);
    if (st.pick > 0.6) { c.globalAlpha = seg(st.pick, 0.6, 1); arrow(c, cx, cy, cx + st.mv[0] * U, cy + st.mv[1] * U, GREEN, 3); c.globalAlpha = 1; }
    // strengths
    var bx = 34, by = 252, bw = 22, gap = 8, H = 46;
    label(c, "strengths", bx - 4, by - H - 12, { align: "left", color: MUTE });
    line(c, bx - 6, by, bx + NE * (bw + gap), by, SOFT, 1.2);
    for (var i = 0; i < NE; i++) {
      var v = st.al[i] * st.pick, x = bx + i * (bw + gap), hh = clamp(v / 1.4, -1, 1) * H;
      if (Math.abs(hh) > 0.5) { c.fillStyle = GREEN; c.fillRect(x, hh > 0 ? by - hh : by, bw, Math.abs(hh)); }
      else { c.fillStyle = HAIR; c.fillRect(x, by - 2, bw, 2); }
      label(c, String(i + 1), x + bw / 2, by + 44, { color: MUTE, size: 11 });
    }
  }

  // ------------------------------------------------------------------ 3. through the noise / inside the flow
  function phi(z) { var t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); var p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  var F = { x0: 40, x1: 380, yN: 78, yA: 236, yB: 304, xb: 150, xs: 318, c0: 2.25, c1: -1.1 };
  function zx(z) { return lerp(F.x0, F.x1, (z + 3) / 6); }
  function land(z, c) { var u = 1 / (1 + Math.exp(-(z - c) * 9)); return lerp(F.xb + (z - c) * 2.2, F.xs + (z - c) * 2.2, u); }   // where a noise sample ends
  function pathX(z, c, s) { return lerp(zx(z), land(z, c), ease(Math.pow(s, 0.85))); }
  function flowBase(c, cut, title) {
    label(c, "noise", F.x0, 26, { align: "left", color: MUTE });
    c.beginPath(); c.moveTo(F.x0, F.yN);
    for (var z = -3; z <= 3.001; z += 0.1) c.lineTo(zx(z), F.yN - Math.exp(-z * z / 2) * 44);
    c.lineTo(F.x1, F.yN); c.closePath(); c.fillStyle = GROUND; c.fill();
    line(c, F.x0, F.yN, F.x1, F.yN, SOFT, 1.2);
    for (var q = 1; q < 36; q++) {       // paths of evenly likely noise samples, and two from the far tail
      var p = q / 34, zq = 0, lo = -3, hi = 3; for (var it = 0; it < 22; it++) { zq = (lo + hi) / 2; if (phi(zq) < p) lo = zq; else hi = zq; }
      if (q > 33) zq = q === 34 ? 2.45 : 2.85;
      c.beginPath(); for (var s = 0; s <= 1.001; s += 0.05) { var x = pathX(zq, cut, s), y = lerp(F.yN, F.yA, s); if (s) c.lineTo(x, y); else c.moveTo(x, y); }
      c.strokeStyle = "rgba(21,22,26,.13)"; c.lineWidth = 1; c.stroke();
    }
    // the policy's action distribution: two motions it already has, weighted by how much noise lands on each
    var mb = phi(cut), ms = 1 - mb;
    function bump(x, m, col) { var h = 5 + m * 60, w = 13; c.beginPath(); c.moveTo(x - w * 2.2, F.yB); for (var d = -2.2; d <= 2.21; d += 0.1) c.lineTo(x + d * w, F.yB - Math.exp(-d * d * 1.6) * h); c.closePath(); c.fillStyle = col; c.fill(); }
    bump(F.xb, mb, "#dcdcd8"); bump(F.xs, ms, cut < 1 ? "rgba(28,124,60,.55)" : "#dcdcd8");
    line(c, F.x0, F.yB, F.x1, F.yB, SOFT, 1.2);
    label(c, "familiar motion", F.xb, F.yB + 20, { color: MUTE, size: 11.5 });
    label(c, "right motion", F.xs, F.yB + 20, { color: cut < 1 ? GREEN : INK, size: 11.5, w: 700 });
    label(c, "actions", F.x0, F.yA + 4, { align: "left", color: MUTE, size: 11.5 });
  }
  function drawNoise(c, t) {
    var u = calm ? 7.5 : t % 9, Z0 = 0.15, Z1 = 2.72;
    flowBase(c, F.c0);
    var xt = zx(F.c0); c.fillStyle = "rgba(224,123,0,.55)"; c.beginPath(); c.moveTo(xt, F.yN);
    for (var z = F.c0; z <= 3.001; z += 0.05) c.lineTo(zx(z), F.yN - Math.exp(-z * z / 2) * 44); c.lineTo(F.x1, F.yN); c.closePath(); c.fill();
    label(c, "rare", F.x1, 52, { align: "right", color: AMBER, size: 11.5, w: 700 });
    var a = seg(u, 0.4, 2.0), mvz = seg(u, 2.6, 4.2), b = seg(u, 4.6, 6.4), z = lerp(Z0, Z1, mvz);
    function trail(zz, upto, col, w) { c.beginPath(); for (var s = 0; s <= upto + 0.001; s += 0.04) { var x = pathX(zz, F.c0, s), y = lerp(F.yN, F.yA, s); if (s) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.stroke(); }
    trail(Z0, a, MUTE, 2.4); dot(c, pathX(Z0, F.c0, a), lerp(F.yN, F.yA, a), 4, MUTE);
    if (mvz > 0) { arrow(c, zx(Z0), F.yN - 58, zx(z), F.yN - 58, AMBER, 2); dot(c, zx(z), F.yN, 5, AMBER); }
    if (mvz > 0.9) label(c, "a large change of the noise", (zx(Z0) + zx(Z1)) / 2, F.yN - 66, { color: AMBER, size: 11.5 });
    if (b > 0) { trail(Z1, b, AMBER, 2.8); dot(c, pathX(Z1, F.c0, b), lerp(F.yN, F.yA, b), 4.5, AMBER); }
  }
  function drawFlow(c, t) {
    var u = calm ? 8.5 : t % 9, Z0 = 0.15;
    var a = seg(u, 0.4, 2.0), b = seg(u, 2.6, 4.6), tilt = seg(u, 4.8, 6.6), cut = lerp(F.c0, F.c1, tilt);
    flowBase(c, cut);
    function at(zz, cc, s) { return [pathX(zz, cc, s), lerp(F.yN, F.yA, s)]; }
    c.beginPath(); for (var s = 0; s <= a + 0.001; s += 0.04) { var p = at(Z0, F.c0, s); if (s) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.strokeStyle = MUTE; c.lineWidth = 2.4; c.lineCap = "round"; c.stroke();
    var pe = at(Z0, F.c0, a); dot(c, pe[0], pe[1], 4, MUTE);
    dot(c, zx(Z0), F.yN, 5, INK); if (b > 0) label(c, "same noise", zx(Z0), F.yN - 56, { size: 11.5 });
    if (b > 0) {
      c.beginPath(); for (var s2 = 0; s2 <= b + 0.001; s2 += 0.04) { var q = at(Z0, F.c1 - 1.2, s2); if (s2) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } c.strokeStyle = GREEN; c.lineWidth = 3; c.stroke();
      for (var i = 1; i <= 7; i++) { var si = i / 8; if (si > b) break; var p0 = at(Z0, F.c0, si), p1 = at(Z0, F.c1 - 1.2, si); if (p1[0] - p0[0] > 9) arrow(c, p1[0] - 21, p1[1], p1[0] - 4, p1[1], GREEN, 1.4); }
      var pg = at(Z0, F.c1 - 1.2, b); dot(c, pg[0], pg[1], 4.5, GREEN);
      if (b > 0.3) { label(c, "a small push", F.x1, F.yN + 26, { color: GREEN, size: 11.5, w: 700, align: "right" }); label(c, "at every step", F.x1, F.yN + 41, { color: GREEN, size: 11.5, w: 700, align: "right" }); }
    }
  }

  var PANELS = {
    scenes: [540, 296, drawScenes, [360, 268]], effects: [320, 304, drawEffects],
    steerscene: [360, 310, drawSteerScene], steerpick: [300, 310, drawSteerPick],
    noise: [420, 334, drawNoise], flow: [420, 334, drawFlow]
  };
  var live = [];
  [].forEach.call(document.querySelectorAll("canvas[data-dg]"), function (cv) {
    var P = PANELS[cv.getAttribute("data-dg")]; if (!P) return;
    cv.style.aspectRatio = P[0] + " / " + P[1];
    live.push({ cv: cv, c: cv.getContext("2d"), W: P[0], H: P[1], draw: P[2], w: 0, alt: P[3], wide: P });
  });
  function paint(now) {
    var t = now / 1000;
    live.forEach(function (p) {
      if (!calm && !K.near(p.cv)) return;
      var w = p.cv.clientWidth; if (!w) return;
      var d = Math.min(window.devicePixelRatio || 1, 2.5);
      if (p.alt) { var nr = w < 440; if (nr !== p.c.narrow) { p.c.narrow = nr; p.W = nr ? p.alt[0] : p.wide[0]; p.H = nr ? p.alt[1] : p.wide[1]; p.cv.style.aspectRatio = p.W + " / " + p.H; p.w = 0; } }
      if (w !== p.w) { p.w = w; p.cv.width = Math.round(w * d); p.cv.height = Math.round(w * p.H / p.W * d); }
      var k = p.cv.width / p.W; p.c.setTransform(k, 0, 0, k, 0, 0); p.c.clearRect(0, 0, p.W, p.H); p.draw(p.c, t);
    });
    if (!calm) requestAnimationFrame(paint);
  }
  K.paintDiagrams = function () { paint(performance.now()); };
  requestAnimationFrame(paint);
  if (calm) { window.addEventListener("resize", K.paintDiagrams); if (document.fonts && document.fonts.ready) document.fonts.ready.then(K.paintDiagrams); }

  // Direction and stage of diagram 1: a press holds the choice; "Play the loop" hands it back to the clock.
  var pick = document.getElementById("dirPick"), lm = document.getElementById("learnMode"), play = document.getElementById("dirPlay");
  if (pick && lm) {
    for (var q = 0; q < ND; q++) (function (q) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Direction " + (q + 1));
      b.innerHTML = '<i style="background:' + HUES[q] + '"></i>' + (q + 1); pick.appendChild(b);
      b.addEventListener("click", function () { hold(q, null); });
    })(q);
    [].forEach.call(lm.children, function (b, i) { b.addEventListener("click", function () { hold(null, i); }); });
    var hold = function (k, stage) {
      var now = performance.now() / 1000, st = discoverState(now);
      shared.sFrom = st.s; shared.sTo = stage == null ? (shared.dk == null ? (st.s > 0.5 ? 1 : 0) : shared.sTo) : stage;
      shared.dk = k == null ? st.k : k; shared.tSet = now; if (play) play.hidden = !!calm; sync(); if (calm) K.paintDiagrams();
    };
    if (play) play.addEventListener("click", function () { shared.dk = null; play.hidden = true; });
    var seen = "";
    var sync = function () {
      var st = discoverState(performance.now() / 1000), on = shared.dk != null ? shared.sTo : (st.s > 0.5 ? 1 : 0), key = st.k + ":" + on; if (key === seen) return; seen = key;
      [].forEach.call(pick.children, function (b, i) { b.classList.toggle("on", i === st.k); b.setAttribute("aria-pressed", i === st.k); });
      [].forEach.call(lm.children, function (b, i) { b.classList.toggle("on", i === on); b.setAttribute("aria-pressed", i === on); });
    };
    sync(); if (!calm) setInterval(sync, 200);
  }

  // Lookup / Grad switch: a press holds that mode; left alone, the two alternate.
  var sw = document.getElementById("steerMode"), cap = document.getElementById("steerCap");
  var CAPS = ["Lookup picks the one direction whose measured effect best matches the needed move, and scales it.",
              "Grad adjusts the strengths of all directions with gradient steps through the frozen sampler."];
  function showMode(m) { if (!sw) return; [].forEach.call(sw.children, function (b, i) { b.classList.toggle("on", i === m); b.setAttribute("aria-pressed", i === m); }); if (cap) cap.textContent = CAPS[m]; }
  if (sw) {
    [].forEach.call(sw.children, function (b, i) { b.addEventListener("click", function () { shared.mode = i; shared.t0 = performance.now() / 1000; showMode(i); if (calm) K.paintDiagrams(); }); });
    if (calm) { shared.mode = 1; showMode(1); } else { var last = -1; setInterval(function () { if (shared.mode != null) return; var m = Math.floor(performance.now() / 1000 / 7.5) % 2; if (m !== last) { last = m; showMode(m); } }, 200); showMode(0); }
  }
})();
