/* ============ VEWO interactions ============ */
(function () {
 "use strict";

 /* ---- Nav: scrolled state + mobile toggle ---- */
 var nav = document.getElementById("nav");
 var toggle = document.getElementById("navToggle");

 window.addEventListener("scroll", function () {
  nav.classList.toggle("scrolled", window.scrollY > 12);
 }, { passive: true });

 if (toggle) {
  toggle.addEventListener("click", function () {
   var open = nav.classList.toggle("open");
   toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  // The Content menu (founder 2026-10-15): opens on hover (CSS), on click or Enter for touch and keyboards, and
  // closes on Escape, on a click outside, or when one of its links is chosen.
  var cmenu = document.getElementById("navContent");
  if (cmenu) {
    var cbtn = cmenu.querySelector(".nav__menubtn");
    var setOpen = function (on) { cmenu.classList.toggle("open", on); cbtn.setAttribute("aria-expanded", String(on)); };
    cbtn.addEventListener("click", function (e) { e.stopPropagation(); setOpen(!cmenu.classList.contains("open")); });
    document.addEventListener("click", function (e) { if (!cmenu.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && cmenu.classList.contains("open")) { setOpen(false); cbtn.focus(); } });
    cmenu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { setOpen(false); cbtn.blur(); }); });
  }
  document.querySelectorAll("#navMobile a").forEach(function (a) {
   a.addEventListener("click", function () {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
   });
  });
 }

 /* ---- Scroll reveal ---- */
 var revealEls = document.querySelectorAll(".reveal");
 if ("IntersectionObserver" in window) {
  var io = new IntersectionObserver(function (entries) {
   entries.forEach(function (e) {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
   });
  }, { threshold: 0, rootMargin: "0px 0px -40px 0px" });
  revealEls.forEach(function (el) { io.observe(el); });
  // Failsafe: never leave content hidden. Reveal anything still unanimated after 2s.
  setTimeout(function () {
   revealEls.forEach(function (el) { el.classList.add("in"); });
  }, 2000);
 } else {
  revealEls.forEach(function (el) { el.classList.add("in"); });
 }

 /* ---- FAQ: single-open accordion ---- */
 var faqItems = document.querySelectorAll(".faq__item");
 faqItems.forEach(function (item) {
  item.addEventListener("toggle", function () {
   if (item.open) {
    faqItems.forEach(function (other) { if (other !== item) other.open = false; });
   }
  });
 });

 /* ---- The form's human check (hCaptcha, ~780 KB) loads only when the form is near or a field is used ---- */
 var captchaBox = document.querySelector(".h-captcha");
 if (captchaBox) {
  var captchaLoaded = false;
  var loadCaptcha = function () {
   if (captchaLoaded) return;
   captchaLoaded = true;
   var s = document.createElement("script");
   s.src = "https://web3forms.com/client/script.js";
   s.async = true;
   // A failed load (blocked or offline) can be tried again on the next submit or field focus.
   s.onerror = function () { captchaLoaded = false; s.remove(); };
   document.body.appendChild(s);
  };
  window.vewoLoadCaptcha = loadCaptcha;
  var captchaForm = captchaBox.closest("form");
  if (captchaForm) { captchaForm.addEventListener("focusin", loadCaptcha); }
  if ("IntersectionObserver" in window) {
   var captchaIo = new IntersectionObserver(function (entries) {
    if (entries.some(function (e) { return e.isIntersecting; })) { captchaIo.disconnect(); loadCaptcha(); }
   }, { rootMargin: "800px 0px" });
   captchaIo.observe(captchaForm || captchaBox);
  } else {
   loadCaptcha();
  }
 }

 /* ---- Audit form (submits to Web3Forms) ---- */
 var form = document.getElementById("auditForm");
 var note = document.getElementById("formNote");
 if (form) {
  form.addEventListener("submit", function (e) {
   e.preventDefault();
   var name = (form.elements["name"] ? form.elements["name"].value : "").trim();
   var email = (form.elements["email"] ? form.elements["email"].value : "").trim();
   var emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
   if (!name || !emailOk) {
    note.textContent = "Please enter your name and a valid email.";
    note.className = "form-note err";
    return;
   }
   var website = (form.elements["website"] ? form.elements["website"].value : "").trim();
   if (!/[a-z0-9-]+\.[a-z]{2,}/i.test(website)) {
    note.textContent = "Please enter your website, for example yourbrand.com.";
    note.className = "form-note err";
    if (form.elements["website"]) { form.elements["website"].focus(); }
    return;
   }
   var revenueEl = form.elements["revenue"];
   if (revenueEl && !revenueEl.value) {
    note.textContent = "Please select your annual revenue range.";
    note.className = "form-note err";
    revenueEl.focus();
    return;
   }

   // hCaptcha: the widget writes its token into this textarea once the check is done.
   // A missing widget (not loaded yet, or blocked) counts as not done: start loading it and ask again.
   var captcha = form.querySelector('textarea[name="h-captcha-response"]');
   if (!captcha) { if (window.vewoLoadCaptcha) { window.vewoLoadCaptcha(); } }
   if (!captcha || !captcha.value) {
    note.textContent = "Please complete the human check above the button. If it won't load for you, email hello@vewo.ai instead.";
    note.className = "form-note err";
    return;
   }

   var submitBtn = form.querySelector('button[type="submit"]');
   var originalLabel = submitBtn ? submitBtn.textContent : "";
   if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending…"; }
   note.textContent = "Sending your request…";
   note.className = "form-note";

   // Start their Brand Radar Intake as a Lead in VEWO Hub (2026-10-05), which also emails hello@vewo.ai a lead alert
   // (2026-12-07). Sent first and on its own, so it never depends on the email service below; a duplicate is refused by
   // the Hub. Plain text body and no keepalive (2026-12-07): a JSON keepalive request needs a cross-site permission check
   // that some browsers refuse, which silently dropped the Hub copy. Nothing is sent to the person until VEWO approves.
   try {
    fetch("https://app.vewo.ai/api/report-request", {
     method: "POST",
     headers: { "Content-Type": "text/plain;charset=UTF-8" },
     body: JSON.stringify({
      name: name,
      email: email,
      website: website,
      platform: form.elements["platform"] ? form.elements["platform"].value : "",
      revenue: form.elements["revenue"] ? form.elements["revenue"].value : "",
      botcheck: form.elements["botcheck"] ? form.elements["botcheck"].checked : false
     })
    }).then(function (res) {
     if (!res.ok && res.status !== 429 && window.console) { console.warn("VEWO intake not started (" + res.status + ")."); }
    }).catch(function () { /* the email below still reaches us */ });
   } catch (err) { /* older browsers: the email below still reaches us */ }

   fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: { "Accept": "application/json" },
    body: new FormData(form)
   })
    // A non-JSON answer (a gateway page) is a failure with its status, not a "network error".
    .then(function (res) { return res.json().catch(function () { return { success: false, message: "The form service didn't answer properly (" + res.status + ")." }; }); })
    .then(function (data) {
     if (data.success) {
      note.textContent = "Thanks, " + name + ", your Visibility Report request has been received. We'll be in touch at " + email + ".";
      note.className = "form-note ok";
      if (window.fbq) { fbq("track", "Lead"); }
      if (window.gtag) { gtag("event", "generate_lead", { form: "visibility_report" }); }
      form.reset();
     } else {
      note.textContent = (data && data.message ? data.message + " " : "Something went wrong. ") + "Please try again, or email hello@vewo.ai directly.";
      note.className = "form-note err";
     }
    })
    .catch(function () {
     note.textContent = "Network error. Please email hello@vewo.ai directly.";
     note.className = "form-note err";
    })
    .finally(function () {
     if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = originalLabel; }
     // A token works once; get a fresh check for the next attempt.
     if (window.hcaptcha && typeof window.hcaptcha.reset === "function") { try { window.hcaptcha.reset(); } catch (err) { /* widget not ready */ } }
    });
  });
 }

 /* ---- Radar waitlist form (VEWO Hub app.vewo.ai/api/waitlist -> Airtable Waitlist table, since 2026-10-14) ---- */
 var rform = document.getElementById("radarForm");
 var rnote = document.getElementById("radarNote");
 var RADAR_WAITLIST = "https://app.vewo.ai/api/waitlist";
 if (rform) {
  rform.addEventListener("submit", function (e) {
   e.preventDefault();
   var first = rform.first_name.value.trim();
   var email = rform.email.value.trim();
   var valid = first && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
   if (!valid) {
    rnote.textContent = "Please enter your first name and a valid work email.";
    rnote.className = "form-note err";
    return;
   }
   var submitBtn = rform.querySelector('button[type="submit"]');
   var originalLabel = submitBtn ? submitBtn.textContent : "";
   if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Submitting…"; }
   rnote.textContent = "Adding you to the waitlist…";
   rnote.className = "form-note";

   function done(ok, message) {
    if (ok) {
     rnote.textContent = "You're on the Radar waitlist. We'll keep you posted as early access becomes available.";
     rnote.className = "form-note ok";
     if (window.fbq) { fbq("track", "Lead"); }
     rform.reset();
    } else {
     rnote.textContent = message || "Network error. Please email hello@vewo.ai directly.";
     rnote.className = "form-note err";
    }
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = originalLabel; }
   }

   // VEWO Hub stores the sign-up; its worker copies it into the Airtable Waitlist table.
   fetch(RADAR_WAITLIST, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
     first_name: first,
     last_name: rform.last_name.value.trim(),
     email: email,
     company: rform.company.value.trim(),
     website: rform.website.value.trim(),
     radar_wishlist: rform.radar_wishlist.value.trim(),
     botcheck: rform.elements["botcheck"] ? rform.elements["botcheck"].checked : false
    })
   })
    .then(function (res) { return res.json().catch(function () { return {}; }).then(function (data) { done(res.ok && data.ok !== false, data && data.error); }); })
    .catch(function () { done(false); });
  });
 }

 /* ---- Footer year (keep static 2026 per source, but guard) ---- */
})();
