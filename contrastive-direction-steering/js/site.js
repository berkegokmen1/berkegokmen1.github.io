// Page chrome: link buttons, the video popup, figure zoom, copy buttons. No external code, no network requests, no storage.
(function () {
  // ---- ALL LINKS OF THE PAGE ARE HERE. Fill a URL to switch a button on; an empty button is shown as "coming soon".
  var LINKS = {
    paper: "https://arxiv.org/pdf/2611.39249",   // the PDF
    arxiv: "https://arxiv.org/abs/2611.39249",
    code: "https://github.com/berkegokmen1/contrastive-direction-steering",   // README only until the code is released
    x: "https://x.com/berkegokmen_/status/2127779745769378170",   // the post on X
    bibtex: "#cite"
  };
  // ---- author pages: a name with a URL becomes a link, a name without one stays plain text
  var PEOPLE = {
    gokmen: "https://berkegokmen1.github.io/",                  // Ahmet Berke Gokmen
    topcu: "https://attakuan.github.io/",                       // Atakan Topcu
    ryan: "https://fkryan.github.io/",                          // Fiona Ryan
    bai: "https://yutongbai.com/",                              // Yutong Bai
    levine: "https://people.eecs.berkeley.edu/~svlevine/",      // Sergey Levine
    darrell: "https://people.eecs.berkeley.edu/~trevor/"        // Trevor Darrell
  };
  function ext(a, url) { a.setAttribute("href", url); if (/^https?:/.test(url)) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); } }
  [].forEach.call(document.querySelectorAll("[data-link]"), function (a) {
    var url = LINKS[a.getAttribute("data-link")];
    if (url) ext(a, url);
    else { a.removeAttribute("href"); a.classList.add("soon"); a.setAttribute("aria-disabled", "true"); var s = a.querySelector(".soonTxt"); if (s) s.hidden = false; }
  });
  [].forEach.call(document.querySelectorAll("[data-person]"), function (a) {
    var url = PEOPLE[a.getAttribute("data-person")];
    if (url) ext(a, url); else a.removeAttribute("href");
  });

  var opener = null;
  function lock(on) { document.body.classList.toggle("locked", on); }

  // ---- the narrated overview video opens in a popup; its file is fetched only when the popup is first opened
  var vm = document.getElementById("vmodal"), vv = vm && vm.querySelector("video");
  function openVideo(from) {
    opener = from; vm.hidden = false; lock(true);
    if (!vv.getAttribute("src")) { vv.setAttribute("poster", vv.getAttribute("data-poster")); vv.setAttribute("src", vv.getAttribute("data-file")); }
    var p = vv.play(); if (p && p.catch) p.catch(function () {});
    vm.querySelector(".vclose").focus();
  }
  function closeVideo() { if (!vm || vm.hidden) return; vv.pause(); vm.hidden = true; lock(false); if (opener) opener.focus(); }
  if (vm) {
    [].forEach.call(document.querySelectorAll("[data-video]"), function (b) { b.addEventListener("click", function (e) { e.preventDefault(); openVideo(b); }); });
    vm.addEventListener("click", function (e) { if (e.target === vm) closeVideo(); });
    vm.querySelector(".vclose").addEventListener("click", closeVideo);
  }

  // ---- figures: click or Enter to see the image at full size; Escape or a click closes
  var box = document.getElementById("zoom"), big = box && box.querySelector("img");
  function openFig(img) { opener = img; big.src = img.currentSrc || img.src; big.alt = img.alt; box.hidden = false; lock(true); box.focus(); }
  function closeFig() { if (!box || box.hidden) return; box.hidden = true; lock(false); big.removeAttribute("src"); if (opener) opener.focus(); }
  if (box) {
    [].forEach.call(document.querySelectorAll("figure.fig img"), function (img) {
      img.setAttribute("tabindex", "0"); img.setAttribute("role", "button"); img.setAttribute("aria-label", "Enlarge the figure: " + img.alt);
      img.addEventListener("click", function () { openFig(img); });
      img.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openFig(img); } });
    });
    box.addEventListener("click", closeFig);
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeVideo(); closeFig(); } });

  // ---- copy buttons (BibTeX)
  [].forEach.call(document.querySelectorAll("[data-copy]"), function (btn) {
    var src = document.getElementById(btn.getAttribute("data-copy")), label = btn.textContent;
    function done(ok) { btn.textContent = ok ? "Copied" : "Select and copy"; setTimeout(function () { btn.textContent = label; }, 1800); }
    function select() { var r = document.createRange(); r.selectNodeContents(src); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
    btn.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(src.textContent).then(function () { done(true); }, function () { select(); done(false); });
      else { select(); done(false); }
    });
  });

  // ---- wide drawings and tables scroll inside their own box on a narrow screen: say so under the box while that is the case
  [].forEach.call(document.querySelectorAll(".scrollx"), function (el) {
    var note = document.createElement("p"); note.className = "scrollnote"; note.textContent = "Scroll sideways to see all of it."; note.hidden = true;
    el.parentNode.insertBefore(note, el.nextSibling);
    function upd() { note.hidden = !(el.scrollWidth > el.clientWidth + 4); }
    window.addEventListener("resize", upd); upd(); setTimeout(upd, 1200);
  });
})();
