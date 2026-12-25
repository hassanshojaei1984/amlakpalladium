/* املاک پالادیوم — تنظیمات آمار.
   فقط کافی است شناسه‌ها را در همین‌جا بنویسید؛ هر چه خالی باشد اجرا نمی‌شود.
   - GA4_ID:      مثل  G-XXXXXXXXXX      (Google Analytics 4)
   - METRICA_ID:  مثل  12345678          (Yandex Metrica، در ایران رایج‌تر است)
   - CLARITY_ID:  مثل  abcd1234ef        (Microsoft Clarity: نقشه حرارتی و ویدیوی جلسه)
   همه رویدادهای سایت (باز شدن عنوان‌ها، جستجو، تماس، واتساپ، علاقه‌مندی و ...)
   از طریق window.palladiumTrack(name, params) ثبت می‌شوند. */
(function () {
  "use strict";
  var CFG = { GA4_ID: "G-JFR77FYHX8", METRICA_ID: "", CLARITY_ID: "" };

  window.palladiumEvents = window.palladiumEvents || [];

  window.palladiumTrack = function (name, params) {
    params = params || {};
    try {
      window.palladiumEvents.push({ event: name, params: params, page: location.pathname, t: new Date().toISOString() });
      if (window.palladiumEvents.length > 100) window.palladiumEvents.shift();
      if (typeof window.gtag === "function") window.gtag("event", name, params);
      if (typeof window.ym === "function" && CFG.METRICA_ID) window.ym(Number(CFG.METRICA_ID), "reachGoal", name, params);
    } catch (e) {}
  };

  function addScript(src, attrs) {
    var s = document.createElement("script");
    s.async = true; s.src = src;
    for (var k in (attrs || {})) s.setAttribute(k, attrs[k]);
    document.head.appendChild(s);
  }

  if (CFG.GA4_ID) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", CFG.GA4_ID, { anonymize_ip: true });
    addScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(CFG.GA4_ID));
  }
  if (CFG.METRICA_ID) {
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    addScript("https://mc.yandex.ru/metrika/tag.js");
    window.ym(Number(CFG.METRICA_ID), "init", { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
  }
  if (CFG.CLARITY_ID) {
    (function (c, l, a, r, i) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      var t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i;
      l.head.appendChild(t);
    })(window, document, "clarity", "script", CFG.CLARITY_ID);
  }
})();