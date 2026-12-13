/* ---------- projects from the database (admin-managed) ----------
   Replaces the static work cards with the published projects from
   Supabase. If the request fails or there are no projects yet, the
   static cards below stay exactly as they are. */
(function(){
  "use strict";
  var SB_URL = "https://impvaloabkpqddivoxls.supabase.co";
  var SB_KEY = "sb_publishable_pSCWgz1l-sRSVR1nuOQlNw_-jYvcQ8q";
  function esc(s){
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function card(p, i, withCat){
    var cat = (p.category || "").trim();
    var dataCat = cat === "Website" ? "independent" : "experience";
    var num = (i + 1 < 10 ? "0" : "") + (i + 1);
    var link = (p.url && String(p.url).trim())
      ? '<a class="work-link" href="' + esc(p.url) + '" target="_blank" rel="noopener">Visit website \u2192</a>'
      : '<a class="work-link" href="/contact/">Start a conversation \u2192</a>';
    return '<article class="work-card"' + (withCat ? ' data-cat="' + dataCat + '"' : '') + '>' +
      '<div class="work-top"><span class="work-tag">' + esc(cat) + '</span>' +
      '<span class="work-num">' + num + '</span></div>' +
      '<h3>' + esc(p.title) + '</h3><p>' + esc(p.description || "") + '</p>' + link + '</article>';
  }
  fetch(SB_URL + "/rest/v1/projects?select=title,category,description,url&published=eq.true&order=sort_order.asc,created_at.asc", {
    headers: { "apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY }
  }).then(function(res){
    if (!res.ok) throw new Error("Projects request failed: " + res.status);
    return res.json();
  }).then(function(rows){
    if (!rows || !rows.length) return;
    var homeGrid = document.querySelector(".work-sec .work-grid");
    if (homeGrid) homeGrid.innerHTML = rows.map(function(p, i){ return card(p, i, false); }).join("");
    var workGrid = document.querySelector('[data-view="work"] .work-grid');
    if (workGrid) workGrid.innerHTML = rows.map(function(p, i){ return card(p, i, true); }).join("");
  }).catch(function(){ /* keep the static cards */ });
})();
