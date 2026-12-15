(function(){
  "use strict";
  var serviceSelect = document.getElementById("fService");
  function mrShowSuccess(form, heading, line){
    var panel = form.parentNode.querySelector(".form-success-panel");
    if (!panel){
      panel = document.createElement("div");
      panel.className = "form-success-panel";
      panel.setAttribute("role", "status");
      panel.innerHTML = '<div class="fs-check" aria-hidden="true">&#10003;</div><h3></h3><p></p><button type="button" class="btn btn-navy fs-again">Send another message</button>';
      form.parentNode.insertBefore(panel, form.nextSibling);
      panel.querySelector(".fs-again").addEventListener("click", function(){
        panel.hidden = true;
        form.hidden = false;
        var first = form.querySelector("select, input, textarea");
        if (first) first.focus();
      });
    }
    panel.querySelector("h3").textContent = heading;
    panel.querySelector("p").textContent = line;
    form.hidden = true;
    panel.hidden = false;
    panel.scrollIntoView({behavior:"smooth", block:"nearest"});
  }
/* ---------- direct form delivery (Supabase) ----------
     Both the homepage enquiry form and the contact form send straight to
     Md. Rubel's inbox database. The publishable key is public by design;
     the database rules let visitors insert only — never read. Inserts use
     Prefer: return=minimal because the anonymous role has no SELECT on
     submissions, so asking for a returned row would fail. */
  window.MR_SB_URL = "https://impvaloabkpqddivoxls.supabase.co";
  window.MR_SB_KEY = "sb_publishable_pSCWgz1l-sRSVR1nuOQlNw_-jYvcQ8q";
  window.MR_SUBMIT = function(row){
    return fetch(window.MR_SB_URL + "/rest/v1/submissions", {
      method: "POST",
      headers: {
        "apikey": window.MR_SB_KEY,
        "Authorization": "Bearer " + window.MR_SB_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify(row)
    }).then(function(res){
      if (!res.ok) throw new Error("Submission failed: " + res.status);
      return res;
    });
  };
function wireDirectForm(formId, btnId, noteId, readFields){
    var form = document.getElementById(formId);
    var btn = document.getElementById(btnId);
    var note = document.getElementById(noteId);
    if (!form || !btn) return;
    form.addEventListener("submit", function(e){
      e.preventDefault();
      var data = readFields();
      var originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Sending\u2026";
      if (note) note.textContent = "";
      window.MR_SUBMIT(data).then(function(){
        form.reset();
        mrShowSuccess(form, "Thank you \u2014 message sent.", "Your enquiry has been sent directly to Md. Rubel. He reads every message personally and replies within 1 business day.");
      }).catch(function(){
        if (note) note.textContent = "Sorry \u2014 sending failed. Please email your enquiry directly to rubel.sbmc1207@gmail.com instead.";
      }).then(function(){
        btn.disabled = false;
        btn.textContent = originalText;
      });
    });
  }
  wireDirectForm("enquiryForm", "sendBtn", "copyNote", function(){
    var service = serviceSelect.value;
    var biz = document.getElementById("fBiz").value.trim();
    var goal = document.getElementById("fGoal").value.trim();
    return { form_type: "enquiry", services: service, message: goal,
             payload: { service: service, business: biz, goal: goal } };
  });
  /* The contact form's submit handler is registered here too — before the
     Enter-interceptor below — so the button is already disabled by the time
     the interceptor re-clicks it, and no duplicate send can happen. */
  wireDirectForm("contactForm", "cSendBtn", "cCopyNote", function(){
    var service = document.getElementById("cService").value;
    var biz = document.getElementById("cBiz").value.trim();
    var goal = document.getElementById("cGoal").value.trim();
    return { form_type: "contact", services: service, message: goal,
             payload: { service: service, business: biz, goal: goal } };
  });
  /* Pressing Enter (or the phone keyboard's Go key) inside the enquiry and
     contact draft forms used to submit the form and reload the page, wiping
     the visitor's message. Intercept submit and run the form's copy action
     instead, so the button behaviour is what always happens. (The audit
     form handles its own submit event above, with validation.) */
  [["enquiryForm","sendBtn"],["contactForm","cSendBtn"]].forEach(function(pair){
    var f = document.getElementById(pair[0]);
    if (!f) return;
    f.addEventListener("submit", function(e){
      e.preventDefault();
      var b = document.getElementById(pair[1]);
      if (b) b.click();
    });
  });
var auditFormEl = document.getElementById("auditForm");
  if (auditFormEl){
    auditFormEl.querySelectorAll(".af-pill").forEach(function(pill){
      pill.addEventListener("click", function(){
        var on = pill.classList.toggle("on");
        pill.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
    function aErr(input, errId, bad){
      var err = document.getElementById(errId);
      if (err) err.hidden = !bad;
      input.setAttribute("aria-invalid", bad ? "true" : "false");
      var wrap = input.closest(".af-field");
      if (wrap) wrap.classList.toggle("invalid", bad);
      return !bad;
    }
    function validateA(){
      var name = document.getElementById("aName");
      var email = document.getElementById("aEmail");
      var phone = document.getElementById("aPhone");
      var okName = aErr(name, "aNameErr", !name.value.trim());
      var okEmail = aErr(email, "aEmailErr", !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim()));
      var digits = phone.value.replace(/\D/g, "");
      var okPhone = aErr(phone, "aPhoneErr", digits.length < 7 || digits.length > 15);
      if (!okName) { name.focus(); return false; }
      if (!okEmail) { email.focus(); return false; }
      if (!okPhone) { phone.focus(); return false; }
      return true;
    }
    ["aName","aEmail","aPhone"].forEach(function(id){
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", function(){
        var wrap = el.closest(".af-field");
        if (wrap && wrap.classList.contains("invalid")) validateA();
      });
    });
    auditFormEl.addEventListener("submit", function(e){
      e.preventDefault();
      if (!validateA()) return;
      var btn = document.getElementById("aSubmitBtn");
      var errLine = document.getElementById("aFormError");
      if (errLine) errLine.hidden = true;
      var originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Sending\u2026";
      var svcs = [];
      auditFormEl.querySelectorAll(".af-pill.on").forEach(function(p){ svcs.push(p.textContent.trim()); });
      var fields = {
        name: document.getElementById("aName").value.trim(),
        company: document.getElementById("aCompany").value.trim(),
        email: document.getElementById("aEmail").value.trim(),
        phone: document.getElementById("aPhone").value.trim(),
        website: document.getElementById("aSite").value.trim(),
        services: svcs.join(", "),
        budget: document.getElementById("aBudget").value,
        visitors: document.getElementById("aVisitors").value,
        goals: document.getElementById("aGoals").value.trim()
      };
      window.MR_SUBMIT({
        form_type: "audit",
        name: fields.name, company: fields.company, email: fields.email,
        phone: fields.phone, website: fields.website, services: fields.services,
        budget: fields.budget, visitors: fields.visitors, message: fields.goals,
        payload: fields
      }).then(function(){
        auditFormEl.reset();
        mrShowSuccess(auditFormEl, "Request received \u2014 thank you!", "Your audit request has been sent directly to Md. Rubel. He will review your marketing and get back to you within 1 business day. Prefer email? Write to rubel.sbmc1207@gmail.com.");
        auditFormEl.querySelectorAll(".af-pill.on").forEach(function(p){
          p.classList.remove("on");
          p.setAttribute("aria-pressed", "false");
        });
      }).catch(function(){
        if (errLine) errLine.hidden = false;
      }).then(function(){
        btn.disabled = false;
        btn.textContent = originalText;
      });
    });
  }
})();
