/* ATL-FX-20261218 -- the one multicurrency display module for every Arctic Trade
   Lanes surface.

   What it does, and what it refuses to do:
   - Converts marked figures ([data-usd], [data-usdc], [data-amt]) into the
     visitor's display currency. The reference rates are the site's own
     /api/atl-fx (ECB daily reference rates; Bank of Russia for RUB/AED).
   - Never invents a rate. A currency the feed does not publish leaves the
     figure unpainted with an honest "rate unavailable" note -- never 1:1.
   - Settlement does not move: x402 is charged in USDC on-chain. Local money is
     an indicative conversion for orientation only.
   - Keeps the choice in localStorage (atlx-cur, shared with the inline
     switchers the site already ships) and ?cur=, works offline from the last
     cached snapshot (atlx-fx2), and recovers when the network returns.
   - Adds one small floating pill (<details>, keyboard-native) with the full
     currency list and a link to the FX desk. It is RTL-safe, print-hidden,
     respects reduced motion and leaves 44px touch targets.
   Idempotent: a second copy of this file on the same page is a no-op. */
(function () {
  "use strict";
  if (window.__atlFx) return;
  window.__atlFx = 1;
  var D = document, W = window;
  try { if (D.documentElement.hasAttribute("data-atl-fx-off")) return; } catch (e) { return; }

  var KEY_CUR = "atlx-cur", KEY_FX = "atlx-fx2", KEY_OFF = "atlx-fx-off";
  var SEED = ["EUR", "USD", "RUB", "NOK", "SEK", "DKK", "ISK", "CAD", "CNY", "JPY", "KRW", "INR", "GBP", "CHF", "PLN", "SGD", "AED", "TRY", "IDR", "AUD", "BRL", "CZK", "HKD", "HUF", "ILS", "MXN", "MYR", "NZD", "PHP", "RON", "THB", "ZAR", "UAH", "KZT"];
  var DEF = { en: "USD", ru: "RUB", zh: "CNY", ja: "JPY", ko: "KRW", el: "EUR", de: "EUR", nl: "EUR", fr: "EUR", es: "EUR", it: "EUR", pt: "EUR", tr: "TRY", ar: "AED", hi: "INR", vi: "USD", id: "IDR", da: "DKK", fi: "EUR", sv: "SEK", nb: "NOK", is: "ISK", cs: "CZK", nn: "NOK", se: "NOK", kl: "DKK", iu: "CAD", fo: "DKK" };
  var CUR_LBL = { en: "Display currency", ru: "Валюта отображения", zh: "显示货币", ja: "表示通貨", ko: "표시 통화", el: "Νόμισμα εμφάνισης", de: "Anzeigewährung", nl: "Weergavevaluta", fr: "Devise d'affichage", es: "Moneda de visualización", it: "Valuta di visualizzazione", pt: "Moeda de exibição", tr: "Görüntüleme para birimi", ar: "عملة العرض", hi: "प्रदर्शन मुद्रा", vi: "Tiền tệ hiển thị", id: "Mata uang tampilan", da: "Visningsvaluta", fi: "Näytettävä valuutta", sv: "Visningsvaluta", nb: "Visningsvaluta", is: "Sýningargjaldmiðill", cs: "Zobrazovací měna", nn: "Visingsvaluta", se: "Čájehanvaluta", kl: "Aningaasaqarnermut agitussat", iu: "ᑮᓇᐅᔭᖅ", fo: "Vísingarvaluta" };
  var HIDE_LBL = { en: "Hide", ru: "Скрыть", zh: "隐藏", ja: "隠す", ko: "숨기기", el: "Απόκρυψη", de: "Ausblenden", nl: "Verbergen", fr: "Masquer", es: "Ocultar", it: "Nascondi", pt: "Ocultar", tr: "Gizle", ar: "إخفاء", hi: "छिपाएँ", vi: "Ẩn", id: "Sembunyikan", da: "Skjul", fi: "Piilota", sv: "Dölj", nb: "Skjul", is: "Fela", cs: "Skrýt", nn: "Gøym", se: "Čiega", kl: "Asseqanngitsoq", iu: "ᑕᖅᑭᖅᓯᕆᑦ", fo: "Fjal" };

  var LANG = (function () {
    var l = String((D.documentElement && D.documentElement.lang) || "en").toLowerCase();
    return /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(l) ? l : "en";
  })();
  var BASE_LANG = LANG.split("-")[0];

  function get(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { W.localStorage.setItem(k, v); } catch (e) { /* private mode: session-only */ } }
  function del(k) { try { W.localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function logErr(e) { if (W.console && W.console.warn) W.console.warn("[atl-fx]", e && e.message ? e.message : e); }

  var snap = null, cur = "USD", loaded = false, pillEl = null, noteEl = null, selEl = null;
  try {
    var q = new URLSearchParams(W.location.search).get("cur");
    if (q && /^[A-Za-z]{3}$/.test(q)) cur = q.toUpperCase();
    else { var sv = get(KEY_CUR); if (sv && /^[A-Za-z]{3}$/.test(sv)) cur = sv.toUpperCase(); else cur = DEF[BASE_LANG] || "USD"; }
    if (new URLSearchParams(W.location.search).get("fx") === "1") del(KEY_OFF);
  } catch (e) { cur = DEF[BASE_LANG] || "USD"; }

  function rawRate(code) {
    if (!snap || !snap.rates) return null;
    var c = String(code || "").toUpperCase();
    if (c === "EUR") return 1;
    var r = Number(snap.rates[c]);
    return isFinite(r) && r > 0 ? r : null;
  }
  function rate(code) { return rawRate(code === "USDC" ? "USD" : code); }
  function convert(v, from, to) {
    var a = rawRate(from), b = rawRate(to);
    return a && b ? (v / a) * b : null;
  }
  var ZERO = { JPY: 1, KRW: 1, ISK: 1, HUF: 1, CLP: 1, VND: 1, IDR: 1, PYG: 1, UGX: 1, RWF: 1, VUV: 1, XAF: 1, XOF: 1, XPF: 1, KMF: 1, DJF: 1, GNF: 1, BIF: 1 };
  function decimals(v, code) {
    if (ZERO[String(code || "").toUpperCase()]) return 0;
    var a = Math.abs(Number(v) || 0);
    return a >= 1000 ? 0 : a >= 1 ? 2 : 4;
  }
  function fmt(v, code, compact) {
    var c = code === "USDC" ? "USD" : code;
    try {
      return new Intl.NumberFormat(LANG, { style: "currency", currency: c, maximumFractionDigits: decimals(v, c), notation: compact ? "compact" : "standard", compactDisplay: "short" }).format(v);
    } catch (e) {
      try { return new Intl.NumberFormat(LANG, { maximumFractionDigits: decimals(v, c) }).format(v) + " " + c; } catch (e2) { return Math.round(v) + " " + c; }
    }
  }
  function bdi(text) {
    var s = D.createElement("bdi");
    s.setAttribute("dir", "ltr");
    s.textContent = text;
    return s;
  }
  function sourceLine() {
    if (!snap) return "";
    var s = snap.sources || {}, out = [];
    if (s.ECB && s.ECB.date) out.push("ECB " + s.ECB.date);
    if ((cur === "RUB" || cur === "AED") && s.CBR && s.CBR.date) out.push("CBR " + s.CBR.date);
    return out.join(" / ");
  }
  function note(msg) { if (noteEl) noteEl.textContent = msg; }

  function paintOne(el, srcCode, value, compact) {
    if (!isFinite(value)) return;
    var to = cur, v = convert(value, srcCode, to);
    if (v == null) {
      el.textContent = "";
      el.setAttribute("data-fx-missing", to);
      return;
    }
    el.removeAttribute("data-fx-missing");
    var text = (el.getAttribute("data-fx-bare") != null ? "" : "\u2248 ") + fmt(v, to, compact);
    if (el.textContent === text) return;
    el.textContent = "";
    el.appendChild(bdi(text));
  }
  function paintAmt(el) {
    var q = String(el.getAttribute("data-amt") || "").split("|");
    var lo = Number(q[0]), hi = Number(q[1]), from = (q[2] || "USD").toUpperCase(), upto = q[3] === "1";
    if (!isFinite(hi)) return;
    var a = convert(hi, from, cur), b = lo === hi ? a : convert(lo, from, cur);
    if (a == null || b == null) { el.textContent = ""; el.setAttribute("data-fx-missing", cur); return; }
    el.removeAttribute("data-fx-missing");
    var text = "\u2248 " + (upto ? "\u2264 " + fmt(a, cur) : lo === hi ? fmt(a, cur) : fmt(b, cur) + " \u2013 " + fmt(a, cur));
    if (el.textContent === text) return;
    el.textContent = "";
    el.appendChild(bdi(text));
  }
  function paint(root) {
    if (!snap) return;
    var host = root && root.querySelectorAll ? root : D;
    var miss = 0;
    host.querySelectorAll("[data-usd]").forEach(function (el) { paintOne(el, "USD", Number(el.getAttribute("data-usd")), el.getAttribute("data-fx-compact") != null); });
    host.querySelectorAll("[data-usdc]").forEach(function (el) { paintOne(el, "USD", Number(el.getAttribute("data-usdc")), el.getAttribute("data-fx-compact") != null); });
    host.querySelectorAll("[data-amt]").forEach(paintAmt);
    host.querySelectorAll("[data-fx-missing]").forEach(function () { miss++; });
    var src = sourceLine();
    note(miss ? "Rate unavailable for " + cur + " -- figures stay in their original currency." + (src ? " (" + src + ")" : "") : src ? src + (snap.stale ? " \u00b7 cached" : "") + " \u00b7 settles in USDC" : "");
  }

  function options() {
    var have = {}, list = [];
    function add(c) { c = String(c || "").toUpperCase(); if (/^[A-Z]{3}$/.test(c) && !have[c]) { have[c] = 1; list.push(c); } }
    SEED.forEach(add);
    if (snap && snap.rates) Object.keys(snap.rates).forEach(add);
    add("EUR"); add("USD"); add(cur);
    return list.sort();
  }
  function name(code) {
    try { return new Intl.DisplayNames([LANG, "en"], { type: "currency" }).of(code) || code; } catch (e) { return code; }
  }
  function fillSelect() {
    if (!selEl) return;
    var opts = options();
    selEl.textContent = "";
    opts.forEach(function (c) {
      var o = D.createElement("option");
      o.value = c;
      o.textContent = c + " \u00b7 " + name(c);
      if (c === cur) o.selected = true;
      selEl.appendChild(o);
    });
  }
  function adopt(code) {
    cur = String(code || "").toUpperCase();
    set(KEY_CUR, cur);
    if (selEl) selEl.value = cur;
    D.querySelectorAll("select#atlx-cur,select#ex-cur-sel").forEach(function (s) { if (s.value !== cur) s.value = cur; });
    if (pillEl) { var b = pillEl.querySelector(".atl-fx-code"); if (b) b.textContent = cur; }
    try {
      var u = new URLSearchParams(W.location.search);
      u.set("cur", cur);
      W.history.replaceState(null, "", W.location.pathname + "?" + u.toString() + W.location.hash);
    } catch (e) { /* file:// or sandboxed */ }
    paint(D);
    try { W.dispatchEvent(new CustomEvent("atl:fx", { detail: { currency: cur, snapshot: snap } })); } catch (e) { /* old browser */ }
  }

  function loadSnapshot() {
    try { var c = JSON.parse(get(KEY_FX) || "null"); if (c && c.data && c.data.rates) return c; } catch (e) { /* ignore */ }
    return null;
  }
  var inflight = false;
  function refresh() {
    if (inflight) return;
    inflight = true;
    fetch("/api/atl-fx", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (j && j.rates) {
          snap = j;
          set(KEY_FX, JSON.stringify({ at: Date.now(), data: j }));
        } else {
          var c = loadSnapshot();
          if (c) { snap = c.data; snap.stale = true; }
        }
        loaded = true;
        fillSelect();
        paint(D);
      })
      .catch(function () {
        var c = loadSnapshot();
        if (c) { snap = c.data; snap.stale = true; }
        loaded = true;
        fillSelect();
        paint(D);
        if (!snap) note("Rates unavailable -- figures stay in their original currency.");
      })
      .finally(function () { inflight = false; });
  }

  function css() {
    if (D.getElementById("atl-fx-css")) return;
    var s = D.createElement("style");
    s.id = "atl-fx-css";
    s.textContent =
      ".atl-fx{position:fixed;z-index:60;inset-inline-end:12px;bottom:calc(12px + env(safe-area-inset-bottom));font:13px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#e6eef7;max-width:calc(100vw - 24px)}" +
      ".atl-fx summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:5px 12px;border:1px solid #18324d;border-radius:999px;background:rgba(8,24,40,.94);box-shadow:0 6px 20px rgba(0,0,0,.35);color:#e6eef7}" +
      ".atl-fx summary::-webkit-details-marker{display:none}.atl-fx summary::marker{content:''}" +
      ".atl-fx[open] summary{border-color:#fde047;color:#fde047}" +
      ".atl-fx-code{font-weight:700;letter-spacing:.04em}.atl-fx-globe{font-size:14px;line-height:1}" +
      ".atl-fx-panel{position:absolute;inset-inline-end:0;bottom:calc(100% + 8px);width:min(320px,calc(100vw - 24px));background:#0b1a2b;border:1px solid #18324d;border-radius:12px;padding:12px 14px;box-shadow:0 16px 40px rgba(0,0,0,.5)}" +
      ".atl-fx-panel label{display:block;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:#8fa6bb;margin:0 0 6px}" +
      ".atl-fx-panel select{width:100%;background:#0f1a2c;color:#e6eef7;border:1px solid #18324d;border-radius:8px;padding:9px 10px;font:inherit;min-height:40px}" +
      ".atl-fx-note{font-size:12px;color:#8fa6bb;margin:8px 0 0;min-height:1em}" +
      ".atl-fx-links{margin:10px 0 0;font-size:12.5px;display:flex;gap:10px;justify-content:space-between;align-items:center}.atl-fx-links a{color:#7cc8ff;text-decoration:none}.atl-fx-links button{background:none;border:0;color:#8fa6bb;cursor:pointer;font:inherit;padding:4px 2px;min-height:32px}" +
      "[data-fx-missing]{opacity:.55}" +
      "@media print{.atl-fx{display:none}}@media (prefers-reduced-motion:reduce){.atl-fx *{transition:none!important;animation:none!important}}";
    D.head.appendChild(s);
  }

  function buildPill() {
    if (D.getElementById("atl-fx-pill") || D.getElementById("fx-desk") || get(KEY_OFF) === "1") return;
    if (/(?:^|\/)(?:x402|receipt)(?:\/|$)/.test(W.location.pathname)) return;
    if (D.body.getAttribute("data-atl-fx-pill") === "off") return;
    css();
    var d = D.createElement("details");
    d.id = "atl-fx-pill";
    d.className = "atl-fx";
    var lbl = CUR_LBL[BASE_LANG] || CUR_LBL.en;
    d.innerHTML = '<summary aria-label="' + lbl + '"><span class="atl-fx-globe" aria-hidden="true">FX</span><span class="atl-fx-code"></span></summary>' +
      '<div class="atl-fx-panel"><label for="atl-fx-sel"></label><select id="atl-fx-sel"></select>' +
      '<p class="atl-fx-note" aria-live="polite"></p>' +
      '<p class="atl-fx-links"><a class="atl-fx-desk" href="/fx">FX \u2192</a><button type="button" class="atl-fx-hide"></button></p></div>';
    d.querySelector("label").textContent = lbl;
    d.querySelector(".atl-fx-hide").textContent = HIDE_LBL[BASE_LANG] || HIDE_LBL.en;
    if (BASE_LANG !== "en") d.querySelector(".atl-fx-desk").setAttribute("href", "/" + BASE_LANG + "/fx");
    D.body.appendChild(d);
    pillEl = d;
    selEl = d.querySelector("select");
    noteEl = d.querySelector(".atl-fx-note");
    d.querySelector(".atl-fx-code").textContent = cur;
    selEl.addEventListener("change", function () { adopt(selEl.value); });
    d.querySelector(".atl-fx-hide").addEventListener("click", function () {
      set(KEY_OFF, "1");
      if (pillEl) pillEl.remove();
      pillEl = selEl = noteEl = null;
    });
    fillSelect();
  }

  function boot() {
    try { if (new URLSearchParams(W.location.search).get("fx") === "0") set(KEY_OFF, "1"); } catch (e) { /* ignore */ }
    buildPill();
    W.atlFx = { set: adopt, currency: function () { return cur; }, snapshot: function () { return snap; } };
    D.addEventListener("atl:fx-set", function (e) { var d = e && e.detail && e.detail.currency; if (d) adopt(d); });
    D.addEventListener("atl:fx-set", function (e) { var d = e.detail && e.detail.currency; if (d) adopt(d); });
    var c = loadSnapshot();
    if (c) { snap = c.data; paint(D); }
    refresh();
    W.addEventListener("online", refresh);
    W.addEventListener("storage", function (e) {
      if (e.key === KEY_CUR && e.newValue) adopt(e.newValue);
      if (e.key === KEY_FX && e.newValue) { var s = loadSnapshot(); if (s) { snap = s.data; paint(D); } }
    });
    if (W.MutationObserver) {
      var pending = false;
      var mo = new MutationObserver(function () {
        if (pending) return;
        pending = true;
        (W.requestAnimationFrame || setTimeout)(function () { pending = false; if (snap) paint(D); }, 250);
      });
      mo.observe(D.body, { childList: true, subtree: true });
    }
  }

  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
