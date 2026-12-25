(function () {
  "use strict";

  /* ---------- ابزارهای عمومی ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var track = function (n, p) { if (window.palladiumTrack) window.palladiumTrack(n, p); };
  var faDigits = "۰۱۲۳۴۵۶۷۸۹";
  var faNum = function (n) { return String(n).replace(/\d/g, function (d) { return faDigits[d]; }); };
  var WA = "989999959369";
  var safeGet = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var safeSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  function normalizeFa(str) {
    return (str || "")
      .replace(/[۰-۹]/g, function (d) { return String(faDigits.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[\u200c\u200f\u200e]/g, " ")
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ه")
      .replace(/\s+/g, " ").trim();
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function tokRegex(tokens) {
    var parts = tokens.filter(Boolean).map(function (t) {
      return t.split("").map(function (ch) {
        if (ch === " ") return "[\\s\\u200c]+";
        if (/\d/.test(ch)) return "[" + ch + faDigits[ch] + "]";
        if (ch === "ی") return "[یيى]";
        if (ch === "ک") return "[کك]";
        return ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\\u200c]?";
      }).join("");
    });
    return parts.length ? new RegExp("(" + parts.join("|") + ")", "g") : null;
  }
  function showSMS(form, box, msg) {
    if (!box) { box = document.createElement("div"); form.appendChild(box); }
    box.style.color = ""; box.textContent = "پیام هنوز ارسال نشده است. آن را در پیامک بفرستید یا متن را کپی کنید. شماره: 09999959369";
    var area = document.createElement("textarea"); area.readOnly = true; area.rows = 6; area.value = msg; area.style.width = "100%";
    var a = document.createElement("a"); a.className = "btn btn-green"; a.href = "sms:+989999959369?&body=" + encodeURIComponent(msg); a.textContent = "باز کردن پیامک";
    var b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = "کپی متن";
    b.addEventListener("click", function () {
      function manual() { area.select(); b.textContent = document.execCommand("copy") ? "کپی شد" : "متن را دستی کپی کنید"; }
      if (navigator.clipboard) navigator.clipboard.writeText(msg).then(function () { b.textContent = "کپی شد"; }, manual); else manual();
    });
    box.appendChild(area); box.appendChild(a); box.appendChild(b);
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) a.click();
  }

  function openWA(text, number) {
    var url = "https://wa.me/" + (number || WA) + "?text=" + encodeURIComponent(text);
    var w = window.open(url, "_blank");
    if (w) w.opener = null; else location.href = url;
  }

  /* ---------- منوی موبایل ---------- */
  var toggle = $(".menu-toggle"), nav = $(".nav");
  if (toggle && nav) {
    var closeNav = function () { toggle.setAttribute("aria-expanded", "false"); nav.classList.remove("is-open"); };
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });
    $$("a", nav).forEach(function (a) { a.addEventListener("click", closeNav); });
    document.addEventListener("click", function (e) {
      if (nav.classList.contains("is-open") && e.target instanceof Element && !nav.contains(e.target) && !toggle.contains(e.target)) closeNav();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { closeNav(); toggle.focus(); }
    });
  }

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- ثبت رویدادهای کلیک (data-track-event) ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target instanceof Element ? e.target.closest("[data-track-event]") : null;
    if (!t || t.matches('a[href^="tel:"], a[href*="wa.me/"]')) return;
    track(t.getAttribute("data-track-event") || "interaction", {
      event_category: "engagement",
      event_label: t.getAttribute("data-track-label") || t.textContent.trim().slice(0, 80)
    });
  });

  /* تماس و واتساپ: یک رویداد برای هر کلیک، بدون متن پیام یا داده شخصی */
  document.addEventListener("click", function (e) {
    var a = e.target instanceof Element ? e.target.closest('a[href^="tel:"], a[href*="wa.me/"]') : null;
    if (!a) return;
    track(a.getAttribute("href").indexOf("tel:") === 0 ? "phone_click" : "whatsapp_click", { event_label: a.getAttribute("data-track-label") || location.pathname });
  });

  document.addEventListener("click", function (e) {
    if (e.target instanceof Element && e.target.closest("[data-print]")) window.print();
  });

  /* ---------- کپی ---------- */
  document.addEventListener("click", function (e) {
    var btn = e.target instanceof Element ? e.target.closest("[data-copy-text]") : null;
    if (!btn) return;
    var text = btn.getAttribute("data-copy-text") || "";
    var fb = btn.getAttribute("data-copy-feedback") || "کپی شد";
    var box = btn.closest(".contact-item") || document.body;
    var st = box.querySelector(".copy-status");
    var show = function (m) { if (st) st.textContent = m; };
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { show(fb); }, function () { show("امکان کپی خودکار نبود؛ لطفاً دستی کپی کنید."); });
    } else show("امکان کپی خودکار در این مرورگر وجود ندارد.");
  });

  /* ---------- اشتراک‌گذاری ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target instanceof Element ? e.target.closest("[data-share]") : null;
    if (!b) return;
    var url = b.getAttribute("data-share-url") || location.href;
    var title = b.getAttribute("data-share-title") || document.title;
    track("share", { event_label: title });
    if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); }
    else if (navigator.clipboard) { navigator.clipboard.writeText(url).then(function () { var o = b.textContent; b.textContent = "لینک کپی شد"; setTimeout(function () { b.textContent = o; }, 2000); }); }
  });

  /* ---------- رسانه‌های اختیاری (بدون HEAD؛ با رویداد خطا) ---------- */
  $$(".audio-box audio[data-src]").forEach(function (au) {
    var box = au.parentNode, status = $("[data-audio-status]", box);
    au.addEventListener("loadedmetadata", function () {
      box.hidden = false;
      var d = au.duration;
      if (status) status.textContent = Number.isFinite(d) && d > 0 ? "آماده پخش • مدت: " + Math.floor(d / 60) + ":" + String(Math.floor(d % 60)).padStart(2, "0") : "فایل صوتی آماده پخش است";
    });
    au.addEventListener("error", function () { box.hidden = true; });
    au.addEventListener("play", function () { track("article_audio_play", { event_label: location.pathname }); });
    au.preload = "metadata";
    au.src = au.getAttribute("data-src");
  });
  $$("figure img[data-src]").forEach(function (im) {
    var p = new Image();
    p.onload = function () {
      im.src = im.getAttribute("data-src");
      im.parentNode.hidden = false;
      var sec = im.closest("section"); if (sec) sec.hidden = false;
      im.dispatchEvent(new CustomEvent("media-ready", { bubbles: true }));
    };
    p.src = im.getAttribute("data-src");
  });

  /* ================= جستجوی سراسری ================= */
  var indexPromise = null, INDEX = null;
  function loadIndex() {
    if (indexPromise) return indexPromise;
    indexPromise = new Promise(function (resolve) {
      if (window.SITE_INDEX) return resolve(window.SITE_INDEX);
      var s = document.createElement("script");
      s.src = "/search-index.js?v=" + (window.SITE_V || "20261226");
      s.onload = function () { resolve(window.SITE_INDEX || []); };
      s.onerror = function () { resolve([]); };
      document.head.appendChild(s);
    }).then(function (arr) {
      INDEX = arr.map(function (it) {
        it._t = normalizeFa(it.t); it._x = normalizeFa(it.x || "");
        it._tc = it._t.replace(/ /g, ""); it._xc = it._x.replace(/ /g, "");
        return it;
      });
      return INDEX;
    });
    return indexPromise;
  }
  var GROUP_ORDER = ["صفحه", "راهنما", "فایل", "محله", "پرسش", "بخش"];
  function searchIndex(q) {
    var nq = normalizeFa(q);
    if (!nq || !INDEX) return { tokens: [], list: [] };
    var tokens = nq.split(" ");
    var out = [];
    INDEX.forEach(function (it) {
      var score = 0, ok = true;
      for (var i = 0; i < tokens.length; i++) {
        var tk = tokens[i], tc = tk;
        var inT = it._t.indexOf(tk) !== -1 || it._tc.indexOf(tc) !== -1;
        var inX = it._x.indexOf(tk) !== -1 || it._xc.indexOf(tc) !== -1;
        if (!inT && !inX) { ok = false; break; }
        score += (inT ? 6 : 0) + (inX ? 1 : 0);
      }
      if (!ok) return;
      if (it._t.indexOf(nq) !== -1) score += 8;
      score += it.g === "صفحه" ? 3 : it.g === "راهنما" ? 2 : 0;
      out.push({ it: it, s: score });
    });
    out.sort(function (a, b) { return b.s - a.s; });
    return { tokens: tokens, list: out.slice(0, 40).map(function (o) { return o.it; }) };
  }
  function markNode(text, re) {
    var frag = document.createDocumentFragment();
    if (!re) { frag.appendChild(document.createTextNode(text)); return frag; }
    var last = 0, m; re.lastIndex = 0;
    while ((m = re.exec(text)) !== null) {
      if (m[0] === "") { re.lastIndex++; continue; }
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      var mk = document.createElement("mark"); mk.textContent = m[0]; frag.appendChild(mk);
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }
  function snippet(raw, re) {
    raw = raw || "";
    if (!re) return raw.slice(0, 160);
    re.lastIndex = 0;
    var m = re.exec(raw), at = m ? m.index : 0;
    var start = Math.max(0, at - 50), end = Math.min(raw.length, start + 170);
    return (start > 0 ? "… " : "") + raw.slice(start, end) + (end < raw.length ? " …" : "");
  }
  function renderResults(container, q, opts) {
    opts = opts || {};
    container.textContent = "";
    var nq = normalizeFa(q);
    if (!nq) { if (opts.empty) opts.empty(container); return 0; }
    var res = searchIndex(q), re = tokRegex(res.tokens);
    if (!res.list.length) {
      var p = document.createElement("p"); p.className = "search-hint";
      p.textContent = "موردی برای «" + q + "» پیدا نشد. عبارت کوتاه‌تر یا نام شهرک/نوع ملک را امتحان کنید، یا مستقیم با دفتر تماس بگیرید.";
      container.appendChild(p);
      var a = document.createElement("a"); a.className = "btn btn-green"; a.target = "_blank"; a.rel = "noopener noreferrer";
      a.href = "https://wa.me/" + WA + "?text=" + encodeURIComponent("دنبال این موضوع در سایت می‌گردم: " + q);
      a.textContent = "بپرسید در واتساپ"; a.setAttribute("data-track-event", "whatsapp_click"); a.setAttribute("data-track-label", "search_no_result");
      container.appendChild(a);
      return 0;
    }
    GROUP_ORDER.forEach(function (g) {
      var items = res.list.filter(function (x) { return (x.g || "بخش") === g; });
      if (!items.length) return;
      var h = document.createElement("div"); h.className = "search-group"; h.textContent = g === "صفحه" ? "صفحات سایت" : g === "راهنما" ? "راهنماها و مقاله‌ها" : g === "فایل" ? "فایل‌های ملکی" : g === "محله" ? "محله‌ها و شهرک‌ها" : g === "پرسش" ? "پرسش‌های پرتکرار" : "بخش‌های داخل صفحات";
      container.appendChild(h);
      items.slice(0, 8).forEach(function (it) {
        var a = document.createElement("a"); a.className = "search-item"; a.href = it.u;
        var s = document.createElement("strong"); s.appendChild(markNode(it.t, re)); a.appendChild(s);
        var sm = document.createElement("small"); sm.appendChild(markNode(snippet(it.x || it.d || "", re), re)); a.appendChild(sm);
        if (it.p) { var w = document.createElement("small"); w.className = "where"; w.textContent = "در: " + it.p; a.appendChild(w); }
        a.addEventListener("click", function () { track("search_result_click", { event_label: it.t.slice(0, 80), search_term: q }); });
        container.appendChild(a);
      });
    });
    return res.list.length;
  }
  var lastTracked = "", trackTimer = null;
  function trackQuery(q, n) {
    clearTimeout(trackTimer);
    var nq = normalizeFa(q);
    if (nq.length < 3 || nq === lastTracked) return;
    trackTimer = setTimeout(function () {
      lastTracked = nq;
      track(n ? "site_search" : "search_no_result", { search_term: nq, results: n });
    }, 900);
  }
  var QUICK = ["آپارتمان ۳ خواب", "مغازه", "زمین", "سند تک‌برگ", "پایان کار", "شهرک آرین", "کمیسیون", "اجاره", "نقشه"];

  function bindSearchUI(input, results, opts) {
    opts = opts || {};
    var go = function () {
      var q = input.value;
      loadIndex().then(function () {
        var n = renderResults(results, q, { empty: opts.empty });
        trackQuery(q, n);
      });
    };
    input.addEventListener("input", go);
    input.addEventListener("keydown", function (e) {
      var items = $$(".search-item", results);
      if (!items.length) return;
      var cur = items.findIndex(function (x) { return x.classList.contains("is-active"); });
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (cur >= 0) items[cur].classList.remove("is-active");
        cur = e.key === "ArrowDown" ? (cur + 1) % items.length : (cur <= 0 ? items.length - 1 : cur - 1);
        items[cur].classList.add("is-active"); items[cur].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        e.preventDefault();
        (items[cur >= 0 ? cur : 0]).click();
      }
    });
    return go;
  }

  /* پنجره جستجو (دکمه‌های data-search-open) */
  var modal = null, modalInput = null, modalResults = null, lastFocus = null;
  function buildModal() {
    modal = document.createElement("div");
    modal.className = "search-modal"; modal.hidden = true;
    modal.setAttribute("role", "dialog"); modal.setAttribute("aria-modal", "true"); modal.setAttribute("aria-label", "جستجو در همه مطالب سایت");
    modal.innerHTML =
      '<div class="search-panel">' +
      '<div class="search-field"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input type="search" id="modal-search-input" placeholder="جستجو در همه مطالب، فایل‌ها و محله‌ها…" autocomplete="off" enterkeyhint="search" aria-label="عبارت جستجو">' +
      '<button type="button" class="search-close">بستن</button></div>' +
      '<div class="search-body" id="modal-search-results" aria-live="polite"></div></div>';
    document.body.appendChild(modal);
    modalInput = $("#modal-search-input", modal); modalResults = $("#modal-search-results", modal);
    var showQuick = function (c) {
      var p = document.createElement("p"); p.className = "search-hint"; p.textContent = "نام شهرک، نوع ملک یا موضوع را بنویسید؛ در تمام صفحات، راهنماها و فایل‌ها جستجو می‌شود. نمونه‌ها:";
      c.appendChild(p);
      var d = document.createElement("div"); d.className = "search-quick";
      QUICK.forEach(function (q) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = q;
        b.addEventListener("click", function () { modalInput.value = q; modalInput.dispatchEvent(new Event("input")); modalInput.focus(); });
        d.appendChild(b);
      });
      c.appendChild(d);
      var a = document.createElement("a"); a.className = "card-link"; a.href = "/site-index/"; a.textContent = "یا فهرست کامل مطالب سایت را ببینید ←";
      c.appendChild(a);
    };
    bindSearchUI(modalInput, modalResults, { empty: showQuick });
    showQuick(modalResults);
    $(".search-close", modal).addEventListener("click", closeModal);
    modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
  }
  function openModal(prefill) {
    if (!modal) buildModal();
    lastFocus = document.activeElement;
    modal.hidden = false; document.body.style.overflow = "hidden";
    loadIndex();
    if (typeof prefill === "string" && prefill) { modalInput.value = prefill; modalInput.dispatchEvent(new Event("input")); }
    setTimeout(function () { modalInput.focus(); }, 30);
    track("search_open", { event_label: location.pathname });
  }
  function closeModal() {
    if (!modal) return;
    modal.hidden = true; document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener("click", function (e) {
    var b = e.target instanceof Element ? e.target.closest("[data-search-open]") : null;
    if (!b) return;
    e.preventDefault(); openModal(b.getAttribute("data-search-open") || "");
  });
  document.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (e.key === "Escape" && modal && !modal.hidden) closeModal();
    if ((e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(tag)) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault(); openModal();
    }
  });

  /* صفحه /search/ و چیپ‌های data-search-query */
  var pageInput = $("#site-search-input"), pageResults = $("#site-search-results");
  if (pageInput && pageResults) {
    var run = bindSearchUI(pageInput, pageResults, { empty: function (c) { var p = document.createElement("p"); p.className = "search-hint"; p.textContent = "عبارت مورد نظر را بنویسید."; c.appendChild(p); } });
    var params = new URLSearchParams(location.search), q0 = params.get("q");
    if (q0) { pageInput.value = q0; }
    run();
    var clr = $("#site-search-clear");
    if (clr) clr.addEventListener("click", function () { pageInput.value = ""; pageResults.textContent = ""; pageInput.focus(); });
    $$("[data-search-query]").forEach(function (b) {
      b.addEventListener("click", function () { pageInput.value = b.getAttribute("data-search-query") || ""; run(); pageInput.focus(); });
    });
  }

  /* ================= فهرست کشویی ================= */
  document.addEventListener("toggle", function (e) {
    var d = e.target;
    if (!(d instanceof Element) || !d.matches("details[data-acc]")) return;
    if (d.open) track("accordion_open", { event_label: d.getAttribute("data-acc"), item_category: d.getAttribute("data-cat") || "" });
  }, true);

  $$("[data-acc-root]").forEach(function (root) {
    var items = $$("details.acc", root), groups = $$(".acc-group", root);
    var input = $("[data-acc-filter]", root), chips = $$("[data-acc-cat]", root), none = $(".no-results", root);
    var cat = "";
    function apply() {
      var q = normalizeFa(input ? input.value : ""), n = 0;
      var tokens = q ? q.split(" ") : [];
      items.forEach(function (it) {
        var hay = normalizeFa(it.getAttribute("data-search") || "");
        var ok = (!cat || it.getAttribute("data-cat") === cat) && tokens.every(function (t) { return hay.indexOf(t) !== -1; });
        it.hidden = !ok; if (ok) n++;
        if (q && ok) it.open = true;
      });
      groups.forEach(function (g) { g.hidden = !$$("details.acc:not([hidden])", g).length; });
      if (none) none.hidden = n > 0;
    }
    if (input) { input.addEventListener("input", apply); input.addEventListener("input", function () { trackQuery(input.value, 1); }); }
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        cat = c.getAttribute("data-acc-cat") || "";
        chips.forEach(function (x) { x.setAttribute("aria-pressed", String(x === c)); });
        track("filter_category", { event_label: cat || "all" }); apply();
      });
    });
    var oa = $("[data-acc-open-all]", root), ca = $("[data-acc-close-all]", root);
    if (oa) oa.addEventListener("click", function () { items.forEach(function (i) { if (!i.hidden) i.open = true; }); });
    if (ca) ca.addEventListener("click", function () { items.forEach(function (i) { i.open = false; }); });
    if (location.hash) {
      var t = document.getElementById(location.hash.slice(1));
      if (t && t.matches("details")) { t.open = true; setTimeout(function () { t.scrollIntoView({ block: "start" }); }, 50); }
    }
    apply();
  });

  /* ================= فایل‌های ملکی ================= */
  var FAV_KEY = "palladium_fav_v1";
  function getFavs() { try { return JSON.parse(safeGet(FAV_KEY) || "[]"); } catch (e) { return []; } }
  function setFavs(a) { safeSet(FAV_KEY, JSON.stringify(a)); }
  function sizeText(l) { if (!l.min) return ""; return l.min === l.max ? faNum(l.min) + " متر" : faNum(l.min) + " تا " + faNum(l.max) + " متر"; }
  function listingTitle(l) { return l.deal + " " + l.type + (l.beds ? " " + faNum(l.beds) + " خوابه" : "") + (sizeText(l) ? " " + sizeText(l) : ""); }
  function waText(l) { return "سلام، درباره این فایل سؤال دارم (کد " + l.id + "): " + listingTitle(l) + " در " + l.area + ". لطفاً قیمت و جزئیات را اعلام کنید."; }

  function cardEl(l) {
    var c = document.createElement("article"); c.className = "l-card"; c.setAttribute("data-id", l.id);
    var top = document.createElement("div"); top.className = "l-top";
    var b1 = document.createElement("span"); b1.className = "badge " + (l.deal === "فروش" ? "green" : "amber"); b1.textContent = l.deal; top.appendChild(b1);
    var b2 = document.createElement("span"); b2.className = "badge"; b2.textContent = l.type; top.appendChild(b2);
    var code = document.createElement("span"); code.className = "badge"; code.style.marginInlineStart = "auto"; code.textContent = "کد " + l.id; top.appendChild(code);
    c.appendChild(top);
    var h = document.createElement("h3"); h.textContent = listingTitle(l); c.appendChild(h);
    var meta = document.createElement("div"); meta.className = "l-meta";
    [[sizeText(l) ? "متراژ: " + sizeText(l) : "متراژ: هنگام تماس"], l.beds ? ["خواب: " + faNum(l.beds)] : null, ["محدوده: " + l.area]].forEach(function (m) {
      if (!m) return; var s = document.createElement("span"); s.textContent = m[0]; meta.appendChild(s);
    });
    c.appendChild(meta);
    var pr = document.createElement("div"); pr.className = "l-price"; pr.textContent = l.price ? l.price : "قیمت: برای اطلاع تماس بگیرید"; c.appendChild(pr);
    var n = document.createElement("p"); n.className = "l-note"; n.textContent = l.note; c.appendChild(n);
    if (l.features && l.features.length) {
      var dt = document.createElement("details"); dt.className = "l-more"; dt.setAttribute("data-acc", "فایل " + l.id); dt.setAttribute("data-cat", "listing");
      var sm = document.createElement("summary"); sm.textContent = "جزئیات بیشتر"; dt.appendChild(sm);
      var ul = document.createElement("ul"); l.features.forEach(function (f) { var li = document.createElement("li"); li.textContent = f; ul.appendChild(li); }); dt.appendChild(ul);
      c.appendChild(dt);
    }
    var act = document.createElement("div"); act.className = "l-actions";
    var wa = document.createElement("a"); wa.className = "btn btn-green"; wa.target = "_blank"; wa.rel = "noopener noreferrer";
    wa.href = "https://wa.me/" + WA + "?text=" + encodeURIComponent(waText(l)); wa.textContent = "قیمت و جزئیات (واتساپ)";
    wa.setAttribute("data-track-event", "listing_whatsapp"); wa.setAttribute("data-track-label", l.id); act.appendChild(wa);
    var tel = document.createElement("a"); tel.className = "btn btn-dark"; tel.href = "tel:+989999959369"; tel.textContent = "تماس";
    tel.setAttribute("data-track-event", "listing_call"); tel.setAttribute("data-track-label", l.id); act.appendChild(tel);
    var fav = document.createElement("button"); fav.type = "button"; fav.className = "fav-btn"; fav.textContent = "♥"; fav.setAttribute("aria-label", "افزودن به علاقه‌مندی‌ها");
    var isFav = getFavs().indexOf(l.id) !== -1; fav.setAttribute("aria-pressed", String(isFav));
    fav.addEventListener("click", function () {
      var a = getFavs(), i = a.indexOf(l.id);
      if (i === -1) { a.push(l.id); track("favorite_add", { event_label: l.id }); } else a.splice(i, 1);
      setFavs(a); fav.setAttribute("aria-pressed", String(i === -1));
      document.dispatchEvent(new CustomEvent("favs-changed"));
    });
    act.appendChild(fav);
    var rq = document.createElement("a"); rq.className = "share-btn"; rq.href = "/request/?ref=" + encodeURIComponent(l.id); rq.textContent = "رزرو بازدید";
    rq.setAttribute("data-track-event", "listing_visit_request"); rq.setAttribute("data-track-label", l.id); rq.style.display = "inline-flex"; rq.style.alignItems = "center"; act.appendChild(rq);
    c.appendChild(act);
    return c;
  }

  var featured = $("[data-featured]");
  if (featured && window.LISTINGS) {
    var lim = Number(featured.getAttribute("data-featured")) || 6;
    featured.textContent = "";
    window.LISTINGS.filter(function (l) { return l.featured; }).slice(0, lim).forEach(function (l) { featured.appendChild(cardEl(l)); });
  }

  var root = $("#listings-root");
  if (root && window.LISTINGS) {
    var L = window.LISTINGS, grid = $("#list-grid"), count = $("#list-count");
    var f = { deal: $("#f-deal"), type: $("#f-type"), beds: $("#f-beds"), size: $("#f-size"), sort: $("#f-sort"), q: $("#f-q") };
    var favOnly = false, favBtn = $("#f-fav");
    var P = new URLSearchParams(location.search);
    ["deal", "type", "beds", "size", "q"].forEach(function (k) { if (P.get(k) && f[k]) f[k].value = P.get(k); });
    var buckets = { "": null, "s1": [0, 99], "s2": [100, 150], "s3": [151, 250], "s4": [251, 600], "s5": [601, 99999] };
    function render() {
      var q = normalizeFa(f.q.value), b = buckets[f.size.value], favs = getFavs();
      var a = L.filter(function (l) {
        if (f.deal.value && l.deal !== f.deal.value) return false;
        if (f.type.value && l.type !== f.type.value) return false;
        if (f.beds.value && String(l.beds) !== f.beds.value) return false;
        if (b && (!l.min || l.max < b[0] || l.min > b[1])) return false;
        if (favOnly && favs.indexOf(l.id) === -1) return false;
        if (q && normalizeFa([l.deal, l.type, l.area, l.note, sizeText(l), l.id, (l.features || []).join(" ")].join(" ")).indexOf(q) === -1) return false;
        return true;
      });
      var s = f.sort.value;
      a = a.slice().sort(function (x, y) {
        if (s === "size-asc") return x.min - y.min;
        if (s === "size-desc") return y.max - x.max;
        return (y.date || "").localeCompare(x.date || "") || 0;
      });
      grid.textContent = "";
      a.forEach(function (l) { grid.appendChild(cardEl(l)); });
      count.textContent = a.length ? faNum(a.length) + " فایل یافت شد" : "";
      $("#list-empty").hidden = a.length > 0;
      if (favBtn) favBtn.textContent = "♥ علاقه‌مندی‌ها (" + faNum(favs.length) + ")";
      var fw = $("#fav-wa"); if (fw) fw.hidden = favs.length === 0;
    }
    [f.deal, f.type, f.beds, f.size, f.sort].forEach(function (el) { el.addEventListener("change", function () { track("listing_filter", { event_label: el.id + "=" + el.value }); render(); }); });
    f.q.addEventListener("input", render);
    if (favBtn) favBtn.addEventListener("click", function () { favOnly = !favOnly; favBtn.setAttribute("aria-pressed", String(favOnly)); render(); });
    document.addEventListener("favs-changed", function () { if (favOnly) render(); else { var fb = $("#f-fav"); if (fb) fb.textContent = "♥ علاقه‌مندی‌ها (" + faNum(getFavs().length) + ")"; var fw = $("#fav-wa"); if (fw) fw.hidden = getFavs().length === 0; } });
    var fw2 = $("#fav-wa");
    if (fw2) fw2.addEventListener("click", function () {
      var favs = getFavs(), t = "سلام، این فایل‌ها را از سایت پسندیده‌ام و می‌خواهم قیمت و جزئیاتشان را بدانم:";
      L.forEach(function (l) { if (favs.indexOf(l.id) !== -1) t += "\n- کد " + l.id + ": " + listingTitle(l); });
      track("favorites_whatsapp", { event_label: String(favs.length) }); openWA(t);
    });
    var rst = $("#f-reset");
    if (rst) rst.addEventListener("click", function () { [f.deal, f.type, f.beds, f.size, f.q].forEach(function (e) { e.value = ""; }); favOnly = false; if (favBtn) favBtn.setAttribute("aria-pressed", "false"); render(); });
    render();
  }

  /* ================= فرم‌ها → پیامک با امکان کپی ================= */
  function normPhone(v) {
    v = normalizeFa(v).replace(/[^\d+]/g, "");
    if (/^\+98/.test(v)) v = "0" + v.slice(3); else if (/^0098/.test(v)) v = "0" + v.slice(4); else if (/^98\d{10}$/.test(v)) v = "0" + v.slice(2);
    return v;
  }
  $$("form[data-wa-form]").forEach(function (form) {
    var P2 = new URLSearchParams(location.search);
    $$("[name]", form).forEach(function (el) { var v = P2.get(el.name); if (v && (el.tagName === "SELECT" || !el.value)) { try { el.value = v; } catch (e) {} } });
    var ref = P2.get("ref");
    if (ref && window.LISTINGS) {
      var l = window.LISTINGS.filter(function (x) { return x.id === ref; })[0];
      var refBox = $("[data-ref-box]", form);
      if (l && refBox) { refBox.hidden = false; refBox.textContent = "درخواست برای فایل «" + listingTitle(l) + "» (کد " + l.id + ")"; }
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var status = $(".form-status", form); if (status) status.textContent = "";
      var ph = form.elements["phone"];
      if (ph && ph.value.trim()) {
        var p = normPhone(ph.value);
        if (!/^09\d{9}$/.test(p) && !/^0\d{10}$/.test(p)) { if (status) { status.style.color = "#b91c1c"; status.textContent = "شماره تماس معتبر نیست (مثال: 09123456789)."; } ph.focus(); return; }
        ph.value = p;
      }
      var filled = $$('input:not([name="phone"]), textarea', form).some(function (el) { return el.value.trim(); });
      if (!filled && !(ph && ph.value.trim())) { if (status) { status.style.color = "#b91c1c"; status.textContent = "دست‌کم شماره موبایل، محله یا توضیح درخواست را بنویسید."; } return; }
      var mode = (e.submitter && e.submitter.getAttribute("data-mode")) || "request";
      if (mode === "callback" && (!ph || !ph.value.trim())) { if (status) { status.style.color = "#b91c1c"; status.textContent = "برای درخواست تماس، شماره موبایل را بنویسید."; } if (ph) ph.focus(); return; }
      var title = form.getAttribute("data-wa-title") || "درخواست از سایت";
      var t = (mode === "callback" ? "لطفاً با من تماس بگیرید.\n" : "") + title;
      var fd = new FormData(form);
      fd.forEach(function (v, k) {
        v = String(v).trim(); if (!v) return;
        var el = form.elements[k]; var label = (el && el.getAttribute && el.getAttribute("data-key")) || k;
        t += "\n" + label + ": " + v;
      });
      if (ref) t += "\nکد فایل: " + ref;
      track(form.id === "val" ? "valuation_submit" : "property_request", { event_label: form.getAttribute("data-wa-title") || form.id });
      showSMS(form, status, t);
    });
  });

  /* فرم جستجوی صفحه اصلی */
  var finder = $("#finder-form");
  if (finder) finder.addEventListener("submit", function (e) {
    e.preventDefault();
    var qs = new URLSearchParams();
    ["deal", "type", "beds", "q"].forEach(function (k) { var el = finder.elements[k]; if (el && el.value) qs.set(k, el.value); });
    track("finder_submit", { event_label: qs.toString() });
    location.href = "/listings/" + (qs.toString() ? "?" + qs.toString() : "");
  });
  var siteQ = $("#home-site-search");
  if (siteQ) siteQ.addEventListener("submit", function (e) {
    e.preventDefault(); var v = siteQ.elements["q"].value.trim();
    openModal(v);
  });

  /* ================= نقشه‌ها و نشانگر محله‌ها ================= */
  $$("[data-map-fig]").forEach(function (fig) {
    var key = fig.getAttribute("data-map-fig"), img = $("img", fig);
    var layer = document.createElement("div"); layer.className = "pin-layer"; fig.insertBefore(layer, $("figcaption", fig));
    var pinsAll = (window.MAP_PINS || {})[key] || [];
    function draw() {
      layer.textContent = "";
      pinsAll.forEach(function (p) {
        var d = document.createElement("div"); d.className = "pin"; d.style.left = p.x + "%"; d.style.top = p.y + "%";
        d.innerHTML = "<b></b><i></i>"; d.firstChild.textContent = p.n; layer.appendChild(d);
      });
    }
    draw();
    if (new URLSearchParams(location.search).get("edit") === "1") {
      var names = $$("[data-hood]").map(function (x) { return x.getAttribute("data-hood"); });
      var box = document.createElement("div"); box.className = "edit-box";
      box.innerHTML = '<strong>حالت ویرایش نشانگرها (فقط برای مدیر سایت)</strong><p>نام محله را انتخاب کنید و روی نقطه درست نقشه کلیک کنید. در پایان متن زیر را در فایل <code>maps/pins.js</code> جایگزین کنید.</p>';
      var sel = document.createElement("select"); names.forEach(function (n) { var o = document.createElement("option"); o.textContent = n; sel.appendChild(o); }); box.appendChild(sel);
      var ta = document.createElement("textarea"); box.appendChild(ta); fig.parentNode.insertBefore(box, fig);
      var refresh = function () { var all = window.MAP_PINS || {}; all[key] = pinsAll; ta.value = "window.MAP_PINS = " + JSON.stringify(all, null, 1) + ";"; };
      img.style.cursor = "crosshair";
      img.addEventListener("click", function (ev) {
        var r = img.getBoundingClientRect();
        var x = Math.round(((ev.clientX - r.left) / r.width) * 1000) / 10, y = Math.round(((ev.clientY - r.top) / r.height) * 1000) / 10;
        pinsAll = pinsAll.filter(function (p) { return p.n !== sel.value; }); pinsAll.push({ n: sel.value, x: x, y: y }); draw(); refresh();
      });
      refresh();
    }
  });

  /* ================= چک‌لیست قرارداد ================= */
  var items = $$(".chk-item"), prog = document.getElementById("checklist-progress"), rst2 = document.getElementById("reset-checklist-btn");
  if (items.length && prog) {
    var key = "palladium_contract_checklist_v1", saved = {};
    try { saved = JSON.parse(safeGet(key) || "{}"); } catch (e) { saved = {}; }
    var upd = function () { var n = items.filter(function (c) { return c.checked; }).length; prog.textContent = faNum(n) + " از " + faNum(items.length) + " مورد بررسی‌شده"; };
    items.forEach(function (cb) {
      var id = cb.getAttribute("data-chk-id");
      if (id && saved[id]) cb.checked = true;
      cb.addEventListener("change", function () { if (id) { saved[id] = cb.checked; safeSet(key, JSON.stringify(saved)); } upd(); });
    });
    upd();
    if (rst2) rst2.addEventListener("click", function () { items.forEach(function (c) { c.checked = false; }); saved = {}; try { localStorage.removeItem(key); } catch (e) {} upd(); });
  }
})();
