// Players: video with overlays drawn from the logged data of each recording; groups of clips that play together.
(function () {
  var K = window.CDS, C = K.C, $ = K.$, R = window.CDS_REAL, TR = window.CDS_TRIALS || [], SIM = window.CDS_SIM || [];
  var KEYS = { "key forward": "W", "key back": "S", "key left": "A", "key right": "D", "key up": "Q", "key down": "E" };
  var OUTCOL = { "task success": C.cds, "success": C.cds, "partial": C.frs };
  var COLM = { "policy alone": "#ff6b5a", "FRS": "#f0b040", "CDS": "#3fd07a" };
  var RATES = [1, 2, 4], chosen = {};               // playback speeds offered under the players (1 = the recording as stored); the choice per panel

  function Player(parent, d) {
    var self = this; this.d = d; this.dur = d.n / d.fps;
    var box = K.el("div", { class: "player" }, parent), head = K.el("div", { class: "head" }, box);
    K.el("span", {}, head, d.label || (d.method === "policy alone" ? "policy alone" : d.method + (d.source === "vlm" ? ", targets from Qwen" : d.source === "keys" ? ", direction keys" : d.source === "pointing model" ? ", target from a pointing model" : d.source === "click" ? ", clicked target" : "")));
    this.out = K.el("span", { class: "out" }, head, d.outcome); this.out.style.color = OUTCOL[d.outcome] || C.base;
    var st = K.el("div", { class: "stage" }, box); st.style.aspectRatio = d.w + " / " + d.h;
    this.v = K.el("video", { class: "ext", src: "media/" + d.name + ".mp4", muted: "", playsinline: "", preload: "auto" }, st); this.v.muted = true;
    this.cv = K.el("canvas", { width: d.w, height: d.h }, st);
    if (!d.plain) { this.w = K.el("video", { class: "wrist", "data-src": "media/" + d.name + "_wrist.mp4", muted: "", playsinline: "", preload: "none" }, st); this.w.muted = true; }
    this.read = K.el("div", { class: "readout" }, box); if (d.plain) this.read.style.minHeight = "0";
    this.v.addEventListener("seeked", function () { self.draw(); }); this.v.addEventListener("loadeddata", function () { self.draw(); });
  }
  Player.prototype.frame = function () { return Math.max(0, Math.min(this.d.n - 1, Math.floor(this.v.currentTime * this.d.fps + 0.02))); };
  Player.prototype.seek = function (t) {
    t = Math.max(0, Math.min(t, this.dur - 0.03));
    if (Math.abs(this.v.currentTime - t) > 0.02) { try { this.v.currentTime = t; if (this.w) this.w.currentTime = t; } catch (e) {} }
  };
  function ready(v) { return v.readyState >= 3 && !v.seeking; }
  Player.prototype.sync = function (T, playing, rate) {
    var v = this.v, w = this.w && this.w.getAttribute("src") ? this.w : null, end = T >= this.dur - 0.04;
    v.playbackRate = rate; if (w) w.playbackRate = rate;
    var slack = 0.25 * Math.max(1, rate);               // faster playback drifts further between two frames before a seek is worth it
    if (playing && !end) {                               // a clip still loading is never sought again: each seek would restart its download
      if (v.paused) { if (Math.abs(v.currentTime - T) > 0.04) v.currentTime = T; v.play().catch(function () {}); }
      else if (ready(v) && Math.abs(v.currentTime - T) > slack) v.currentTime = T;
      if (w) { if (w.paused) { w.currentTime = v.currentTime; w.play().catch(function () {}); } else if (ready(w) && Math.abs(w.currentTime - v.currentTime) > slack) w.currentTime = v.currentTime; }
    } else { if (!v.paused) v.pause(); if (w && !w.paused) w.pause(); if (end) this.seek(this.dur); }
    this.out.classList.toggle("show", end);
    this.draw();
  };
  Player.prototype.draw = function () {
    var d = this.d, o = this.opt, f = this.frame(), c = K.ctx2d(this.cv);
    var u = this.fit && this.cv.clientWidth ? Math.max(1, Math.min(1.9, 0.75 * d.w / this.cv.clientWidth)) : 1;   // small tiles (the opening row): marks and labels grow so they stay readable
    c.clearRect(0, 0, d.w, d.h);
    if (d.plain) return;
    var call = d.calls[d.call[f]];
    this.w.style.display = o.wrist ? "block" : "none";
    if (o.wrist && !this.w.getAttribute("src")) { this.w.setAttribute("src", this.w.getAttribute("data-src")); this.w.preload = "auto"; }   // fetched on demand
    function path(P, col, w) {
      c.lineJoin = "round"; c.lineCap = "round";
      [["rgba(0,0,0,.55)", w + 3], [col, w]].forEach(function (s) { c.strokeStyle = s[0]; c.lineWidth = s[1]; c.beginPath(); P.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); });
      var e = P[P.length - 1]; c.fillStyle = col; c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 1.5; c.beginPath(); c.arc(e[0], e[1], 5, 0, 7); c.fill(); c.stroke();
    }
    function ring(p, col, r, dash, w) { r *= u; w = (w || 4) * u; c.setLineDash((dash || []).map(function (x) { return x * u; })); c.strokeStyle = "rgba(0,0,0,.5)"; c.lineWidth = w + 3 * u; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.stroke(); c.setLineDash([]); }
    function tag(s, x, y, col) {
      c.font = 17 * u + "px " + K.FONT; var w = c.measureText(s).width + 16 * u; x = Math.max(4, Math.min(d.w - w - 4, x - w / 2)); y = Math.max(4, Math.min(d.h - 30 * u, y));
      K.rrect(c, x, y, w, 26 * u, 9 * u); c.fillStyle = "rgba(255,255,255,.92)"; c.fill(); c.strokeStyle = col; c.lineWidth = 1.5 * u; c.stroke(); K.text(c, s, x + 8 * u, y + 14 * u, 17 * u, C.ink);
    }
    var V = d.vlm, cur = 0, held = false, msg = null;
    if (V) {
      V.ends.forEach(function (e) { if (e <= f) cur++; });
      if (cur < V.plan.length) held = f >= V.hold[cur];
      V.checks.forEach(function (k) { if (k[0] <= f) msg = k; });
      if (o.points) {
        V.plan.forEach(function (s, i) {
          [0, 1].forEach(function (j) {
            var p = V.points[s[j]]; if (!p) return;
            var active = i === cur && ((j === 0) !== held), col = active ? C.orange : "rgba(255,255,255,.75)";
            var a = 11 * u;
            [["rgba(0,0,0,.6)", 6], [col, 3]].forEach(function (k) { c.strokeStyle = k[0]; c.lineWidth = k[1] * u; c.beginPath(); c.moveTo(p[0] - a, p[1]); c.lineTo(p[0] + a, p[1]); c.moveTo(p[0], p[1] - a); c.lineTo(p[0], p[1] + a); c.stroke(); });
            if (active) { ring(p, C.orange, 34, null, 4); tag("Qwen points: " + s[j], p[0], p[1] + 44 * u, C.orange); }
          });
        });
      }
    }
    if (call) {
      if (o.target && call.t) ring(call.t, C.target, 22, [7, 6], 3.5);
      if (o.base && (call.on || !o.steered || !call.s)) path(call.b, "#fff", 2.5);
      if (o.steered && call.s) path(call.s, "#4d86ff", 3.5);
      if (o.keys && KEYS[call.kind]) {
        var kx = d.w - 150 * u, ky = d.h - 108 * u, q = 46 * u, lay = [["Q", 0, 0], ["W", 1, 0], ["E", 2, 0], ["A", 0, 1], ["S", 1, 1], ["D", 2, 1]];
        lay.forEach(function (k) {
          var on = call.on && KEYS[call.kind] === k[0]; K.rrect(c, kx + k[1] * q, ky + k[2] * q, 40 * u, 40 * u, 9 * u);
          c.fillStyle = on ? C.target : "rgba(255,255,255,.85)"; c.fill(); c.strokeStyle = "#333"; c.lineWidth = 1.5 * u; c.stroke(); K.text(c, k[0], kx + k[1] * q + 20 * u, ky + k[2] * q + 21 * u, 19 * u, C.ink, "center", on);
        });
      }
    }
    function trail(dd, upto, col, w) {            // the last four seconds of the gripper path, fading out
      var N = 60; c.lineCap = "round";
      for (var i = Math.max(1, upto - N + 1); i <= Math.min(upto, dd.n - 1); i++) {
        var a = dd.dot[i - 1], b = dd.dot[i]; if (!a || !b) continue;
        c.globalAlpha = Math.pow(1 - (upto - i) / N, 1.5); c.strokeStyle = "rgba(0,0,0,.45)"; c.lineWidth = w + 2.5 * u; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      }
      c.globalAlpha = 1;
    }
    var me = this, tf = this.group ? Math.floor(this.group.T * d.fps) : f;
    if (o.others && this.group) this.group.players.forEach(function (q) { if (q !== me) { trail(q.d, Math.min(tf, q.d.n - 1), COLM[q.d.method] || "#fff", 2);
      var e = q.d.dot[Math.min(tf, q.d.n - 1)]; if (e) { c.fillStyle = COLM[q.d.method]; c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 1.5; c.beginPath(); c.arc(e[0], e[1], 5, 0, 7); c.fill(); c.stroke(); } } });
    if (o.trail) trail(d, f, COLM[d.method] || "#fff", 3 * u);
    if (o.dot && d.dot[f]) { var p = d.dot[f]; c.fillStyle = C.orange; c.strokeStyle = "#fff"; c.lineWidth = 2.5 * u; c.beginPath(); c.arc(p[0], p[1], 8 * u, 0, 7); c.fill(); c.stroke(); }
    var s = "";
    if (o.read && call) {
      if (KEYS[call.kind]) s = call.on ? "key " + KEYS[call.kind] + " (" + call.kind.slice(4) + "): this chunk is steered one step that way" : "no steering in this chunk";
      else if (call.on && call.d0 != null) s = "steered toward the " + (call.kind === "place" ? "place" : call.kind === "vlm" ? (held ? "pointed place" : "pointed object") : "object") + " · predicted chunk end to target: " + call.d0.toFixed(0) + " cm alone, " + call.d1.toFixed(0) + " cm steered";
      else s = d.method === "policy alone" ? "no target, no steering" : (call.t && call.d0 != null ? "no push in this chunk · predicted chunk end to target: " + call.d0.toFixed(0) + " cm" : "no push in this chunk");
    }
    this.read.textContent = s; this.read.style.display = o.read ? "" : "none";
    if (this.side) this.side(cur, held, msg, f);
  };

  // a set of clips on one clock: play / pause, scrub (keeps playing), speed, overlay switches
  function Group(datas, playersEl, ctlEl, togEl, toggles) {
    var self = this; this.T = 0; this.playing = false; this.rate = 1; this.opt = {};
    K.clear(playersEl); K.clear(ctlEl); if (togEl) K.clear(togEl);
    this.players = datas.map(function (d) { var p = new Player(playersEl, d); p.opt = self.opt; p.group = self; p.cv.style.cursor = "pointer"; p.cv.addEventListener("click", function () { self.btn.click(); }); return p; });
    this.dur = Math.max.apply(null, this.players.map(function (p) { return p.dur; }));
    this.btn = K.el("button", { type: "button" }, ctlEl, "Play");
    this.btn.addEventListener("click", function () { if (!self.playing && self.T >= self.dur - 0.05) self.T = 0; self.playing = !self.playing; self.btn.textContent = self.playing ? "Pause" : "Play"; self.last = 0; if (!self.playing) self.apply(); });
    this.sl = K.el("input", { type: "range", min: 0, max: this.dur, step: 1 / 30, value: 0, "aria-label": "position in the recording" }, ctlEl);
    this.sl.addEventListener("input", function () { self.set(+this.value); });
    this.lab = K.el("span", { class: "pill" }, ctlEl, "");
    this.rateEl = K.el("span", { class: "rate", role: "group", "aria-label": "playback speed" }, ctlEl);
    this.rateBtns = RATES.map(function (r) { var b = K.el("button", { type: "button", title: r === 1 ? "speed of the recording" : r + " times faster" }, self.rateEl, r + "×"); b.addEventListener("click", function () { self.setRate(r, true); }); return b; });
    this.setRate(1);
    // timeline: one row per clip, coloured by what happened in each policy call; click or drag to jump
    var host = ctlEl.parentNode; [].slice.call(host.querySelectorAll(".tlwrap")).forEach(function (n) { if (n._for === ctlEl) host.removeChild(n); });
    if (!datas[0].plain) {
      var wrap = K.el("div", { class: "tlwrap" }); wrap._for = ctlEl; host.insertBefore(wrap, ctlEl); this.tlWrap = wrap;
      this.tl = K.el("canvas", { class: "view", width: 1100, height: 26 * datas.length + 8, style: "cursor:pointer" }, wrap);
      this.tlInfo = K.el("div", { class: "note", style: "min-height:22px" }, wrap, "One row per run, one block per policy call: blue = steered, yellow = steered by a key, grey = the policy alone, dark bar = gripper closed. White path = the chunk the policy predicts, blue path = the steered chunk. Click or drag to jump.");
      var down = false;
      function at(e) { var q = K.pos(self.tl, e), x0 = 120, w = self.tl._lw - x0 - 10; return { t: Math.max(0, Math.min(1, (q[0] - x0) / w)) * self.dur, row: Math.max(0, Math.min(datas.length - 1, Math.floor((q[1] - 4) / 26))) }; }
      this.tl.addEventListener("pointerdown", function (e) { down = true; try { self.tl.setPointerCapture(e.pointerId); } catch (x) {} self.set(at(e).t); });
      this.tl.addEventListener("pointerup", function () { down = false; });
      this.tl.addEventListener("pointermove", function (e) {
        var a = at(e), d = datas[a.row]; if (down) self.set(a.t);
        var f = Math.min(d.n - 1, Math.floor(a.t * d.fps)), c = d.calls[d.call[f]], txt = d.method + ", " + a.t.toFixed(1) + " s: ";
        if (a.t > d.n / d.fps) txt += "recording over";
        else if (!c) txt += "no policy call logged";
        else if (c.on && KEYS[c.kind]) txt += "steered one step " + c.kind.slice(4) + " (key " + KEYS[c.kind] + ")";
        else if (c.on) txt += "steered toward the " + (c.kind === "place" ? "place" : c.kind === "vlm" ? "pointed target" : "object") + (c.d0 != null ? ", predicted chunk end " + c.d0.toFixed(0) + " cm from the target alone, " + c.d1.toFixed(0) + " cm steered" : "");
        else txt += "no push in this chunk" + (c.t && c.d0 != null ? ", predicted chunk end " + c.d0.toFixed(0) + " cm from the target" : "");
        self.tlInfo.textContent = txt + (d.grip[f] > 0.3 ? " · gripper closed" : "");
      });
    }
    // each switch sets a group of overlays: [key, label, on at the start, overlays]
    function put(t, v) { self.opt[t[0]] = v; (t[3] || []).forEach(function (k) { self.opt[k] = v; }); if (self.tlWrap) self.tlWrap.style.display = self.opt.tl ? "" : "none"; }
    (toggles || []).forEach(function (t) {
      if (t[4]) { put(t, t[2]); return; }          // fixed: no switch on the page
      var l = K.el("label", { class: "chk" }, togEl), i = K.el("input", { type: "checkbox" }, l); l.appendChild(document.createTextNode(t[1]));
      var v = K.hash[t[0]] ? K.hash[t[0]] === "1" : t[2]; i.checked = v; put(t, v);
      i.addEventListener("change", function () { put(t, i.checked); self.redraw(); self.ui(); });
    });
    if (this.tlWrap) this.tlWrap.style.display = this.opt.tl ? "" : "none";
  }
  Group.prototype.setRate = function (r, byVisitor) {   // r times the speed of the recording; a visitor's choice also holds for the next clips of the panel
    this.rate = r; if (byVisitor && this.key) chosen[this.key] = r;
    this.rateBtns.forEach(function (b, i) { var on = RATES[i] === r; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    this.players.forEach(function (p) { p.v.playbackRate = r; if (p.w) p.w.playbackRate = r; });
  };
  Group.prototype.redraw = function () { this.players.forEach(function (p) { p.draw(); }); };
  Group.prototype.apply = function () { var T = this.T; this.players.forEach(function (p) { p.v.pause(); if (p.w) p.w.pause(); p.seek(T); p.out.classList.toggle("show", T >= p.dur - 0.04); p.draw(); }); this.ui(); };
  Group.prototype.set = function (t) {                 // jump to a time; a playing group goes on playing from there
    this.T = Math.max(0, Math.min(this.dur, t)); this.last = 0;
    if (this.playing) { var T = this.T; this.players.forEach(function (p) { if (T < p.dur - 0.04) p.v.currentTime = T; }); this.ui(); } else this.apply();
  };
  Group.prototype.ui = function () { this.sl.value = this.T; this.lab.textContent = this.T.toFixed(1) + " s / " + this.dur.toFixed(1) + " s"; if (this.tl) this.drawTL(); };
  Group.prototype.drawTL = function () {
    var cv = this.tl, c = K.ctx2d(cv), W = cv._lw, x0 = 120, w = W - x0 - 10, dur = this.dur;
    c.clearRect(0, 0, W, cv._lh);
    this.players.forEach(function (p, r) {
      var d = p.d, y = 4 + r * 26, f0 = 0, px = w / (dur * d.fps);
      K.text(c, d.method === "policy alone" ? "policy alone" : d.method, 6, y + 10, 14, C.ink);
      c.fillStyle = "#f0f0f4"; c.fillRect(x0, y, w, 20);
      for (var f = 1; f <= d.n; f++) {
        if (f === d.n || d.call[f] !== d.call[f0]) {
          var cl = d.calls[d.call[f0]];
          c.fillStyle = !cl ? "#e2e2e8" : cl.on ? (KEYS[cl.kind] ? "#f2c200" : "#4d86ff") : "#b9b9c4";
          c.fillRect(x0 + f0 * px, y, Math.max(1, (f - f0) * px - 1), 14); f0 = f;
        }
      }
      c.fillStyle = "#33333c"; for (f = 0; f < d.n; f++) if (d.grip[f] > 0.3) c.fillRect(x0 + f * px, y + 15, px + 0.5, 4);
      if (d.vlm) d.vlm.ends.forEach(function (e, k) { var X = x0 + e * px; c.strokeStyle = C.cds; c.lineWidth = 2; c.beginPath(); c.moveTo(X, y - 2); c.lineTo(X, y + 21); c.stroke(); K.text(c, "step " + (k + 1) + " done", X + 4, y + 8, 11, C.cds); });
    });
    var X = x0 + this.T / dur * w; c.strokeStyle = C.orange; c.lineWidth = 2; c.beginPath(); c.moveTo(X, 0); c.lineTo(X, cv._lh); c.stroke();
  };
  Group.prototype.tick = function (now) {
    if (this.playing) {
      var dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0, T = this.T; this.last = now;
      var wait = this.players.some(function (p) { return T < p.dur - 0.04 && !p.v.paused && !p.v.error && !ready(p.v); });   // a clip still loading holds the clock
      if (!wait) this.T += dt * this.rate;
      if (this.T >= this.dur) { this.T = this.dur; this.playing = false; this.btn.textContent = "Play"; }
      var self = this; this.players.forEach(function (p) { p.sync(self.T, self.playing, self.rate); }); this.ui();
    }
  };
  Group.prototype.stop = function () { this.playing = false; this.players.forEach(function (p) { [p.v, p.w].forEach(function (v) { if (v) { v.pause(); v.removeAttribute("src"); v.load(); } }); }); };
  var groups = {};
  var offObs = {};
  function mount(key, g) {                               // one group per place; a playing group pauses when it leaves the screen
    if (groups[key]) groups[key].stop(); groups[key] = g; g.key = key;
    if (chosen[key]) g.setRate(chosen[key]);
    if (offObs[key]) offObs[key].disconnect();
    if (key.indexOf("hero") !== 0 && "IntersectionObserver" in window && g.players[0]) {   // the opening row (hero.js) handles this itself
      offObs[key] = new IntersectionObserver(function (es) { if (!es[es.length - 1].isIntersecting && g.playing) g.btn.click(); });
      offObs[key].observe(g.players[0].cv);
    }
    return g;
  }

  // ---- same layout, three ways (large clips)
  var LAYOUTS = [["carrot", ["carrot_base", "carrot_frs", "carrot_cds"]], ["corn", ["corn_base", "corn_frs", "corn_cds"]],   // short names: the instruction is shown under the row
    ["furthest cup", ["cup_base", "cup_frs", "cup_cds"]],
    ["stack 3 cups", ["stack_base", "stack_frs", "stack_cds"]], ["stack 4 cups", ["stack4_base", "stack4_frs", "stack4_cds"]], ["stack 5 cups", ["stack5_base", "stack5_frs", "stack5_cds"]],
    ["monkey", ["monkey_base", "monkey_frs", "monkey_cds"]]];
  var TOG = [["show", "", true, ["dot", "target", "keys", "trail"], 1], ["detail", "", false, ["base", "steered", "read", "tl"], 1], ["wrist", "", true, null, 1]];
  function layout(i) {
    var g = mount("real", new Group(LAYOUTS[i][1].map(function (id) { return R[id]; }), $("realPlayers"), $("realCtl"), $("realToggles"), TOG));
    $("realTask").textContent = "“" + R[LAYOUTS[i][1][0]].task + "”"; g.set(K.hash.t ? +K.hash.t : 0);
  }
  K.seg($("realTabs"), LAYOUTS.map(function (l) { return l[0]; }), layout, +(K.hash.layout || 0)); K.whenNear($("realPlayers"), function () { if (!groups.real) layout(+(K.hash.layout || 0)); });

  // ---- every trial behind the per-task table
  (function () {
    if (!TR.length) return;
    var rows = [], seen = {}; TR.forEach(function (t) { if (!seen[t.row]) { seen[t.row] = 1; rows.push(t.row); } });
    var METH = ["policy alone", "FRS", "CDS"], cur = { row: K.hash.trow ? +K.hash.trow : 2, lay: K.hash.tlay ? +K.hash.tlay : 1 };
    function score(list) { var s = 0; list.forEach(function (t) { s += t.outcome === "success" ? 1 : t.outcome === "partial" ? 0.5 : 0; }); if (!list.length) return null; var x = 100 * s / list.length, r = Math.round(x); return (Math.abs(x % 1 - 0.5) < 1e-9 && r % 2) ? r - 1 : r; }   // halves to even, as in the paper's table
    function sel(row, m, lay) { return TR.filter(function (t) { return t.row === row && (!m || t.method === m) && (!lay || t.layout === lay); }); }
    var tb = $("trialTable"); K.clear(tb);
    var hd = K.el("tr", {}, K.el("thead", {}, tb)); K.el("th", {}, hd, "task"); METH.forEach(function (m) { K.el("th", {}, hd, m === "policy alone" ? "π0.5 alone" : m); }); K.el("th", {}, hd, "layouts");
    var body = K.el("tbody", {}, tb), trs = [];
    rows.forEach(function (row, i) {
      var tr = K.el("tr", { tabindex: 0, style: "cursor:pointer" }, body); trs.push(tr); K.el("td", {}, tr, row);
      METH.forEach(function (m) { var l = sel(row, m); K.el("td", {}, tr, score(l) + " (" + l.length + ")"); });
      var nl = 0; sel(row).forEach(function (t) { nl = Math.max(nl, t.layout); }); K.el("td", {}, tr, nl);
      function go() { cur.row = i; cur.lay = 1; show(); } tr.addEventListener("click", go); tr.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    });
    var tr = K.el("tr", { class: "sep" }, body); K.el("td", {}, tr, "all tasks"); METH.forEach(function (m) { var l = TR.filter(function (t) { return t.method === m; }); K.el("td", {}, tr, score(l) + " (" + l.length + ")"); }); K.el("td", {}, tr, "");
    function show() {
      trs.forEach(function (r, i) { r.style.background = i === cur.row ? C.blue : ""; });
      var row = rows[cur.row], nl = 0; sel(row).forEach(function (t) { nl = Math.max(nl, t.layout); });
      var names = []; for (var l = 1; l <= nl; l++) { var ls = sel(row, null, l); names.push("layout " + l + " · " + METH.map(function (m) { var x = ls.filter(function (t) { return t.method === m; }); return x.map(function (t) { return t.outcome === "success" ? "✓" : t.outcome === "partial" ? "½" : "✗"; }).join(""); }).join(" | ")); }
      K.seg($("trialLayouts"), names, function (i) { cur.lay = i + 1; play(); }, cur.lay - 1); play();
    }
    function play() {
      var list = sel(rows[cur.row], null, cur.lay);
      $("trialPlayers").className = "players" + (list.length > 3 ? " four" : "");
      var g = mount("trial", new Group(list, $("trialPlayers"), $("trialCtl"), $("trialToggles"), TOG));
      $("trialTask").textContent = "“" + list[0].task + "” · layout " + cur.lay + " · " + list.length + " trials"; g.set(K.hash.tt ? +K.hash.tt : 0);
    }
    show();
  })();

  // ---- targets from a vision-language model
  var VL = [["banana in the furthest cup", "vlm_banana"], ["blocks in the container", "vlm_blocks"], ["vegetables on the blue plate", "vlm_vegetables"],
    ["fork and spoon on the blue plate", "vlm_forkspoon"], ["vegetables, another layout", "vlm_vegetables2"]];
  var VTOG = [["points", "", true, ["dot", "trail"], 1], ["detail", "", false, ["target", "base", "steered", "read", "tl", "checks"], 1], ["wrist", "", true, null, 1]];
  var WHERE = { table: "on the table", gripper: "in the gripper", place: "at its place" };
  function vlmBuild(key, d, host, ctlEl, togEl) {
    var V = d.vlm;
    var g = mount(key, new Group([d], host, ctlEl, togEl, VTOG));
    var side = K.el("div", { class: "vlmside" }, host);
    var bPlan = K.el("div", { class: "white" }, side), bChk = K.el("div", { class: "white" }, side), bAns = K.el("div", { class: "white" }, side);
    K.el("h4", {}, bPlan, "Qwen's plan (click a step to jump to it)");
    var rows = V.plan.map(function (s, k) { var r = K.el("div", { class: "step", tabindex: 0, style: "cursor:pointer", title: "jump to this step" }, bPlan); r.addEventListener("click", function () { g.set((k ? V.ends[k - 1] || 0 : 0) / d.fps); }); K.el("span", {}, r, (k + 1) + ". " + s[0] + " → " + s[1]); return [r, K.el("span", {}, r, "")]; });
    K.el("h4", {}, bChk, "Qwen's latest check of the scene"); var chk = K.el("div", {}, bChk, "");
    K.el("h4", {}, bAns, "Qwen's answer to the planning query, points in thousandths of the image"); K.el("pre", {}, bAns, V.answer);
    g.players[0].side = function (cur, held, msg) {
      rows.forEach(function (r, k) { r[0].className = "step" + (k < cur ? " done" : k === cur ? " now" : ""); r[1].textContent = k < cur ? "done" : k === cur ? (held ? "carrying" : "picking") : ""; });
      chk.textContent = msg ? V.plan.map(function (s, k) { return s[0] + ": " + (WHERE[msg[1][k]] || msg[1][k]); }).join(" · ") + ". “" + msg[2] + "”" : "no check yet";
      bChk.style.display = g.opt.checks ? "" : "none"; bAns.style.display = "none";
    };
    return g;
  }
  K.vlmBuild = vlmBuild;
  function vlm(i) {
    var d = R[VL[i][1]], g = vlmBuild("vlm", d, $("vlmPlayers"), $("vlmCtl"), $("vlmToggles"));
    $("vlmTask").textContent = "“" + d.task + "”"; g.set(K.hash.vt ? +K.hash.vt : 0);
  }
  K.seg($("vlmTabs"), VL.map(function (l) { return l[0]; }), vlm, +(K.hash.vlm || 0)); K.whenNear($("vlmPlayers"), function () { if (!groups.vlm) vlm(+(K.hash.vlm || 0)); });

  // ---- simulation: all methods from the same initial state
  (function () {
    if (!SIM.length) return;
    var SETS = [["A", "LIBERO"], ["B", "RoboLab"]], cur = { set: K.hash.sset ? +K.hash.sset : 0, g: K.hash.sg ? +K.hash.sg : 0 };
    var NOTE = { A: "Four policies, one task each. Frames as stored by the rollouts, 256 px. Runs that fail are cut five seconds after the last success.",
      B: "π0.5-DROID, the RoboLab scene of the method-comparison figure of the main paper, with the Reach baseline. The lookup clip is a repeat run.",
      C: "π0.5-DROID, runs recorded at higher resolution. Chosen episodes: the policy alone fails and CDS (grad) succeeds; FRS and lookup are shown as they went. Clips are cut a few seconds after the last success." };
    function data(g) { return g.clips.map(function (c) { var lib = g.bench === "LIBERO", fps = lib ? 20 : 15;
      return { name: c.file.replace(/\.mp4$/, ""), label: c.method, method: c.method, outcome: c.ok ? "success" : c.cut ? "no success yet" : "fail", fps: fps, n: Math.round(c.dur * fps), w: lib ? 256 : 480, h: lib ? 256 : 268, plain: true }; }); }
    function pick() {
      var gs = SIM.filter(function (g) { return g.set === SETS[cur.set][0]; });
      cur.g = Math.min(cur.g, gs.length - 1);
      K.seg($("simGroups"), gs.map(function (g) { return g.set === "A" ? g.policy : g.task.trim().replace(/\.$/, ""); }), function (i) { cur.g = i; play(gs); }, cur.g);   // the task is shown under the row
      $("simNote").textContent = NOTE[SETS[cur.set][0]]; play(gs);
    }
    function play(gs) {
      var g = gs[cur.g], ds = data(g);
      $("simPlayers").className = "players " + (ds.length > 4 ? "many" : "four");
      mount("sim", new Group(ds, $("simPlayers"), $("simCtl"), null, [])).set(K.hash.st ? +K.hash.st : 0);
      $("simTask").textContent = g.bench + " · " + g.policy + " · “" + g.task.trim() + "”";
    }
    K.seg($("simSets"), SETS.map(function (s) { return s[1]; }), function (i) { cur.set = i; cur.g = 0; pick(); }, cur.set); K.whenNear($("simPlayers"), function () { if (!groups.sim) pick(); });
  })();

  K.Group = Group; K.mountGroup = mount; K.REAL = R; K.groups = groups;      // used by hero.js and fx.js
  function loop(now) { for (var k in groups) groups[k].tick(now); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  if (K.hash.go) {   // show one section alone (used for checking the page in screenshots)
    [].forEach.call(document.querySelectorAll("main > section, header.hero"), function (n) { if (n.id !== K.hash.go) n.style.display = "none"; });
  }
})();
