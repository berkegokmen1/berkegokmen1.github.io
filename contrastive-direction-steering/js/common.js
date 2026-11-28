// Shared helpers. No external code, no network requests.
(function () {
  var C = {
    ink: "#111", grey: "#6b6b76", line: "#bfbfc8", panel: "#f4f4f9", cream: "#f5f0dc", green: "#d8ead0",
    blue: "#d6e0f5", blue2: "#b9cceb", base: "#c0392b", frs: "#b07a1a", cds: "#1f7a3a", steer: "#2a5fd0",
    target: "#f2c200", orange: "#e8771a", muted: "#9a9aa5"
  };
  var FONT = '"LM Mono", "Latin Modern Mono", "Courier New", monospace';
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, parent, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function svg(tag, attrs, parent, text) {
    var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  // crisp canvas at the device pixel ratio; returns a context scaled to the logical size
  function ctx2d(cv) {
    var W = +cv.getAttribute("width"), H = +cv.getAttribute("height");
    if (!cv._lw) { cv._lw = W; cv._lh = H; var r = Math.min(window.devicePixelRatio || 1, 2); cv.width = W * r; cv.height = H * r; cv._r = r; }
    var c = cv.getContext("2d");
    c.setTransform(cv._r, 0, 0, cv._r, 0, 0);
    return c;
  }
  function pos(cv, ev) {
    var b = cv.getBoundingClientRect();
    return [(ev.clientX - b.left) * cv._lw / b.width, (ev.clientY - b.top) * cv._lh / b.height];
  }
  function seg(parent, items, onPick, start) {
    clear(parent);
    var btns = items.map(function (it, i) {
      var b = el("button", { type: "button" }, parent, it);
      b.addEventListener("click", function () { pick(i); });
      return b;
    });
    // a row of class "line" stays on one line: when it does not fit it scrolls sideways, the picked button is brought
    // into view and a cut edge fades out
    function edges() { var m = parent.scrollWidth - parent.clientWidth; parent.classList.toggle("fl", m > 1 && parent.scrollLeft > 1); parent.classList.toggle("fr", m > 1 && parent.scrollLeft < m - 1); }
    function show(b, smooth) {
      if (parent.scrollWidth - parent.clientWidth <= 1) return;
      var a = parent.getBoundingClientRect(), r = b.getBoundingClientRect(), dx = r.left < a.left + 8 ? r.left - a.left - 48 : r.right > a.right - 8 ? r.right - a.right + 48 : 0;
      if (dx) { if (smooth && parent.scrollBy) parent.scrollBy({ left: dx, behavior: "smooth" }); else parent.scrollLeft += dx; }
    }
    var line = parent.classList.contains("line");
    if (line && !parent._line) { parent._line = 1; parent.addEventListener("scroll", edges, { passive: true }); window.addEventListener("resize", edges); if (document.fonts && document.fonts.ready) document.fonts.ready.then(edges); }
    function pick(i, silent) {
      btns.forEach(function (b, j) { b.classList.toggle("on", i === j); b.setAttribute("aria-pressed", i === j); });
      if (line && btns[i]) { show(btns[i], !silent); edges(); }
      if (!silent) onPick(i);
    }
    pick(start || 0, true);
    return pick;
  }
  // orthographic 3D view of the robot base frame (x forward, y left, z up)
  function View3(yaw, pitch) { this.yaw = yaw; this.pitch = pitch; }
  View3.prototype.p = function (v) {
    var cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    var x = v[0] * cy - v[1] * sy, y = v[0] * sy + v[1] * cy;      // turn about z
    return [-y, -(v[2] * cp - x * sp), x * cp + v[2] * sp];          // screen x, screen y (down), depth
  };
  View3.prototype.unp = function (sx, sy) {                           // screen -> unit vector facing the viewer
    var r = Math.hypot(sx, sy); if (r > 1) { sx /= r; sy /= r; r = 1; }
    var d = -Math.sqrt(Math.max(0, 1 - r * r));
    var cy = Math.cos(this.yaw), syw = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    var y = -sx, a = -sy;                                             // a = z*cp - x*sp ; d = x*cp + z*sp
    var x = d * cp - a * sp, z = a * cp + d * sp;
    return [x * cy + y * syw, -x * syw + y * cy, z];
  };
  function drag(cv, view, redraw, onClick) {
    var st = null;
    cv.addEventListener("pointerdown", function (e) { st = { x: e.clientX, y: e.clientY, moved: false }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener("pointermove", function (e) {
      if (!st) return;
      var dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) st.moved = true;
      if (st.moved) { view.yaw -= dx * 0.01; view.pitch = Math.max(-1.5, Math.min(1.5, view.pitch + dy * 0.01)); st.x = e.clientX; st.y = e.clientY; redraw(); }
    });
    cv.addEventListener("pointerup", function (e) { if (st && !st.moved && onClick) onClick(pos(cv, e)); st = null; });
  }
  function arrow(c, x0, y0, x1, y1, col, w, head) {
    var a = Math.atan2(y1 - y0, x1 - x0), h = head || 8;
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w || 1.5;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    if (Math.hypot(x1 - x0, y1 - y0) < 3) return;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - h * Math.cos(a - 0.4), y1 - h * Math.sin(a - 0.4));
    c.lineTo(x1 - h * Math.cos(a + 0.4), y1 - h * Math.sin(a + 0.4)); c.closePath(); c.fill();
  }
  function rrect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function text(c, s, x, y, size, col, align, bold) {
    c.font = (bold ? "700 " : "") + (size || 14) + "px " + FONT; c.fillStyle = col || C.ink; c.textAlign = align || "left";
    c.textBaseline = "middle"; c.fillText(s, x, y);
  }
  var hash = {};
  location.hash.replace(/^#/, "").split("&").forEach(function (kv) { var p = kv.split("="); if (p[0]) hash[p[0]] = decodeURIComponent(p[1] || ""); });
  window.CDS = { C: C, FONT: FONT, $: $, el: el, svg: svg, clear: clear, ctx2d: ctx2d, pos: pos, seg: seg, View3: View3,
    drag: drag, arrow: arrow, rrect: rrect, text: text, hash: hash };
  // nav highlight
  var links = [].slice.call(document.querySelectorAll("nav a"));
  function spy() {
    var best = null;
    links.forEach(function (a) { var h = a.getAttribute("href"), s = h && h.charAt(0) === "#" ? document.querySelector(h) : null; if (s && s.getBoundingClientRect().top < 140) best = a; });
    links.forEach(function (a) { a.classList.toggle("on", a === best || !!a.getAttribute("data-cur")); });
  }
  window.addEventListener("scroll", spy, { passive: true }); spy();
})();
