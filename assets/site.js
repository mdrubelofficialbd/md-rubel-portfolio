(function(){
  "use strict";
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
  var menuBtn = document.getElementById("menuBtn");
  var nav = document.getElementById("mainNav");
  function closeAllDrops(except){
    document.querySelectorAll(".nav-item.open").forEach(function(it){
      if (it !== except) { it.classList.remove("open"); var b = it.querySelector(".nav-link"); if (b) b.setAttribute("aria-expanded","false"); }
    });
  }
  if (menuBtn && nav){
    menuBtn.addEventListener("click", function(){
      var open = nav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      if (!open) closeAllDrops(null);
    });
    nav.addEventListener("click", function(e){
      if (e.target.closest(".drop a") || e.target.closest(".mobile-ctas a")) { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded","false"); closeAllDrops(null); }
    });
  }
  document.querySelectorAll(".nav-item > .nav-link").forEach(function(btn){
    btn.addEventListener("click", function(){
      var item = btn.closest(".nav-item");
      var willOpen = !item.classList.contains("open");
      closeAllDrops(item);
      item.classList.remove("suppress");
      item.classList.toggle("open", willOpen);
      btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });
  });
  document.querySelectorAll(".nav-item").forEach(function(item){
    item.addEventListener("mouseleave", function(){ item.classList.remove("suppress"); });
  });
  document.addEventListener("click", function(e){
    if (!e.target.closest(".nav-item") && !e.target.closest("#menuBtn")) closeAllDrops(null);
  });
  document.addEventListener("keydown", function(e){
    if (e.key === "Escape") { document.querySelectorAll(".nav-item").forEach(function(it){ it.classList.add("suppress"); }); closeAllDrops(null); if (nav) nav.classList.remove("open"); if (menuBtn) menuBtn.setAttribute("aria-expanded","false"); }
  });
  document.querySelectorAll(".faq-btn").forEach(function(btn){
    btn.addEventListener("click", function(){
      var item = btn.closest(".faq");
      var willOpen = !item.classList.contains("open");
      document.querySelectorAll(".faq.open").forEach(function(o){
        o.classList.remove("open");
        var b = o.querySelector(".faq-btn"); if (b) b.setAttribute("aria-expanded","false");
      });
      if (willOpen) { item.classList.add("open"); btn.setAttribute("aria-expanded","true"); }
    });
  });
  /* work filter chips */
  document.querySelectorAll(".filter-chip").forEach(function(chip){
    chip.addEventListener("click", function(){
      document.querySelectorAll(".filter-chip").forEach(function(c){ c.classList.remove("on"); });
      chip.classList.add("on");
      var f = chip.getAttribute("data-filter");
      document.querySelectorAll("[data-view='work'] .work-card").forEach(function(card){
        card.style.display = (f === "all" || card.getAttribute("data-cat") === f) ? "" : "none";
      });
    });
  });
  /* preselect service from ?service= (links from service pages) */
  try {
    var wanted = new URLSearchParams(location.search).get("service");
    if (wanted){
      ["fService","cService"].forEach(function(id){
        var sel = document.getElementById(id); if (!sel) return;
        for (var i = 0; i < sel.options.length; i++){
          if (sel.options[i].text === wanted){ sel.selectedIndex = i; break; }
        }
      });
    }
  } catch(e){}
})();
