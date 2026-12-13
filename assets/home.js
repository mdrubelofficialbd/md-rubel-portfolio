(function(){
  "use strict";
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".sc-tab"));
  var slides = Array.prototype.slice.call(document.querySelectorAll(".sc-slide"));
  if (!tabs.length || tabs.length !== slides.length) return;
  var current = 0, cleanupTimer = null;
  function cleanup(){
    slides.forEach(function(s, i){
      if (i !== current) s.classList.remove("exit-l", "exit-r", "from-l", "from-r");
    });
  }
  function activate(i, moveFocus){
    if (i === current) { if (moveFocus) tabs[i].focus(); return; }
    var dir = i > current ? 1 : -1;
    var out = slides[current], inn = slides[i];
    inn.classList.remove("exit-l", "exit-r", "from-l", "from-r", "active");
    inn.classList.add(dir > 0 ? "from-r" : "from-l");
    inn.removeAttribute("aria-hidden");
    void inn.offsetWidth; /* settle at the entry offset before animating in */
    inn.classList.add("active");
    out.classList.remove("active");
    out.classList.add(dir > 0 ? "exit-l" : "exit-r");
    out.setAttribute("aria-hidden", "true");
    tabs.forEach(function(t, j){
      var on = j === i;
      t.classList.toggle("on", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    current = i;
    if (cleanupTimer) clearTimeout(cleanupTimer);
    cleanupTimer = setTimeout(cleanup, 520);
    if (moveFocus) tabs[i].focus();
  }
  tabs.forEach(function(tab, i){
    tab.addEventListener("mouseenter", function(){ activate(i, false); });
    tab.addEventListener("click", function(){ activate(i, false); });
    tab.addEventListener("focus", function(){ activate(i, false); });
    tab.addEventListener("keydown", function(e){
      var n = null;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") n = (i + 1) % tabs.length;
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") n = (i + tabs.length - 1) % tabs.length;
      else if (e.key === "Home") n = 0;
      else if (e.key === "End") n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); activate(n, true); }
    });
  });
})();
