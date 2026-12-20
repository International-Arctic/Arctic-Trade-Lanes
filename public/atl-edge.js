/* Edge bootstrap (2026-12-08): registers the offline worker, where the browser
   allows it offers a one-tap install, and replays a contribution queued while
   offline. No tracking; the only network calls are the worker file and a
   same-origin POST of a submission the visitor already filled in. The install
   chip is dismissible and remembered in localStorage; it never covers the map
   controls (bottom-left, above the safe area). */
(function () {
  var DISMISS = "atl-install-dismissed";
  var secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";

  /* Edge-first hardware adaptation (2026-12-11): the same pages are opened on
     flagships, foldables, TVs, routers and old phones. Classify the device once,
     expose it as data-atl-* on <html> for CSS, and push it to the worker so the
     offline cache scales down instead of filling a 2 GB handset. */
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var saveData = !!(conn && conn.saveData);
  var mem = navigator.deviceMemory || 4;
  var cores = navigator.hardwareConcurrency || 4;
  var tier = saveData || mem <= 2 || cores <= 2 ? "lite" : mem >= 8 && cores >= 8 ? "full" : "std";
  var root = document.documentElement;
  if (root) {
    root.setAttribute("data-atl-device", tier);
    if (saveData) root.setAttribute("data-atl-save-data", "1");
    try {
      if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) root.setAttribute("data-atl-standalone", "1");
    } catch (_) {}
  }

  function postProfile() {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "device-profile", tier: tier, saveData: saveData });
    }
  }

  if ("serviceWorker" in navigator && secure) {
    addEventListener("load", function () {
      navigator.serviceWorker
        .register("/sw.js?v=4", { scope: "/", updateViaCache: "none" })
        .then(postProfile)
        .catch(function () {});
      navigator.serviceWorker.addEventListener("controllerchange", postProfile);
      /* Ask the browser to keep the offline pack. Without it an installed
         app's cache counts as "best effort" and the OS may evict it under
         storage pressure. */
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    });
  }

  var deferred = null;
  var chip = null;

  /* The install chip is the only visible string this bootstrap owns, so it
     follows the visitor's language instead of staying English on a Japanese
     phone. Unknown locales fall back to English; the rest of the site is
     localized server-side. */
  var CHIP = {
    en: ["Install ATL", "Dismiss install prompt", "Install app"],
    ru: ["Установить ATL", "Скрыть предложение установки", "Установить приложение"],
    zh: ["安装 ATL", "关闭安装提示", "安装应用"],
    ja: ["ATL をインストール", "インストール案内を閉じる", "アプリをインストール"],
    ko: ["ATL 설치", "설치 안내 닫기", "앱 설치"],
    el: ["Εγκατάσταση ATL", "Απόκρυψη πρότασης εγκατάστασης", "Εγκατάσταση εφαρμογής"],
    de: ["ATL installieren", "Installationshinweis schließen", "App installieren"],
    nl: ["ATL installeren", "Installatiemelding sluiten", "App installeren"],
    fr: ["Installer ATL", "Fermer l'invite d'installation", "Installer l'application"],
    es: ["Instalar ATL", "Cerrar aviso de instalación", "Instalar aplicación"],
    it: ["Installa ATL", "Chiudi invito installazione", "Installa app"],
    pt: ["Instalar ATL", "Fechar aviso de instalação", "Instalar aplicativo"],
    tr: ["ATL'i yükle", "Yükleme istemini kapat", "Uygulamayı yükle"],
    ar: ["تثبيت ATL", "إغلاق اقتراح التثبيت", "تثبيت التطبيق"],
    hi: ["ATL इंस्टॉल करें", "इंस्टॉल सुझाव बंद करें", "ऐप इंस्टॉल करें"],
    vi: ["Cài ATL", "Đóng gợi ý cài đặt", "Cài ứng dụng"],
    id: ["Pasang ATL", "Tutup saran pemasangan", "Pasang aplikasi"],
    da: ["Installer ATL", "Luk installationsforslag", "Installer app"],
    fi: ["Asenna ATL", "Sulje asennusehdotus", "Asenna sovellus"],
    sv: ["Installera ATL", "Stäng installationsförslaget", "Installera appen"],
    nb: ["Installer ATL", "Lukk installasjonsforslaget", "Installer appen"],
    is: ["Setja ATL upp", "Loka uppsetningartillögu", "Setja app upp"],
  };
  function chipText() {
    var langs = navigator.languages || [navigator.language || "en"];
    for (var i = 0; i < langs.length; i++) {
      var k = String(langs[i] || "").toLowerCase().slice(0, 2);
      if (CHIP[k]) return CHIP[k];
    }
    return CHIP.en;
  }

  function remove() {
    if (chip && chip.parentNode) chip.parentNode.removeChild(chip);
    chip = null;
  }

  function show() {
    if (chip || !deferred) return;
    if (!navigator.onLine) return;    if (saveData) return;
    try {
      if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) return;
    } catch (_) {}
    try {
      if (localStorage.getItem(DISMISS)) return;
    } catch (_) {}
    var t = chipText();
    /* On a phone the chip sits above the FX pill instead of on top of it, and the
       buttons keep a 44px touch target; a scroll of the page hides the chip so it
       never parks over the map or the asset card (2026-12-20). */
    var narrow = window.matchMedia && matchMedia("(max-width:640px)").matches;
    var coarse = window.matchMedia && matchMedia("(pointer:coarse)").matches;
    chip = document.createElement("div");
    chip.setAttribute("role", "region");
    chip.setAttribute("aria-label", t[2]);
    chip.style.cssText = [
      "position:fixed",
      "left:max(12px,env(safe-area-inset-left))",
      narrow ? "bottom:calc(60px + env(safe-area-inset-bottom))" : "bottom:max(12px,env(safe-area-inset-bottom))",
      "z-index:2147483000",
      "display:flex",
      "align-items:center",
      "gap:6px",
      "padding:6px",
      "border:1px solid #1f2d44",
      "border-radius:12px",
      "background:#0d1626",
      "box-shadow:0 8px 28px rgba(0,0,0,.45)",
      "font:13px/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif",
      "color:#e5edf7",
    ].join(";");
    var go = document.createElement("button");
    go.type = "button";
    go.textContent = t[0];
    go.style.cssText = "min-height:" + (coarse ? 44 : 36) + "px;padding:0 12px;border:0;border-radius:8px;background:#22d3ee;color:#061019;font:inherit;font-weight:700;cursor:pointer";
    var no = document.createElement("button");
    no.type = "button";
    no.textContent = "×";
    no.setAttribute("aria-label", t[1]);
    no.style.cssText = "width:" + (coarse ? 44 : 36) + "px;height:" + (coarse ? 44 : 36) + "px;border:0;border-radius:8px;background:transparent;color:#9fb0c6;font-size:18px;cursor:pointer";
    go.addEventListener("click", function () {
      if (!deferred) return remove();
      deferred.prompt();
      var p = deferred;
      deferred = null;
      p.userChoice.then(remove, remove);
    });
    no.addEventListener("click", function () {
      try {
        localStorage.setItem(DISMISS, "1");
      } catch (_) {}
      remove();
    });
    var hideOnScroll = function () {
      if (window.scrollY > 240) {
        remove();
        removeEventListener("scroll", hideOnScroll);
      }
    };
    addEventListener("scroll", hideOnScroll, { passive: true });
    chip.appendChild(go);
    chip.appendChild(no);
    document.body.appendChild(chip);
  }

  /* Offline contributions (2026-12-08): /contribute queues a submission in
     localStorage when the network is down; replay it from any ATL page. One item
     at a time, same-origin only. The intake dedupes a resend by content
     fingerprint, so racing the /contribute page cannot create two rows. */
  var QUEUE = "atlx-contribute-queue", LOCK = "atlx-contribute-lock", TTL = 2592000000;
  function readQ() { try { return JSON.parse(localStorage.getItem(QUEUE) || "[]"); } catch (_) { return []; } }
  function writeQ(q) { try { localStorage.setItem(QUEUE, JSON.stringify(q)); } catch (_) {} }
  function retryAfter(r) {
    var v = r && r.headers && r.headers.get ? r.headers.get("retry-after") : null;
    if (!v) return 0;
    var n = Number(v);
    if (isFinite(n) && n > 0) return Math.min(n * 1000, 3600000);
    var d = Date.parse(v);
    return isFinite(d) ? Math.min(Math.max(d - Date.now(), 0), 3600000) : 0;
  }
  function release() { try { localStorage.removeItem(LOCK); } catch (_) {} }
  function flushQueue() {
    if (!navigator.onLine || typeof fetch !== "function") return;
    var now = Date.now(), q = readQ().filter(function (x) { return x && (x.o || x) && now - (x.t || now) < TTL; });
    writeQ(q);
    if (!q.length) return;
    var held = 0;
    try { held = Number(localStorage.getItem(LOCK) || 0); } catch (_) {}
    if (held && now - held < 120000) return;
    try { localStorage.setItem(LOCK, String(now)); } catch (_) {}
    var item = q[0];
    if (item.next && now < item.next) { release(); setTimeout(flushQueue, Math.min(item.next - now, 60000)); return; }
    fetch("/api/contributions", {
      method: "POST",
      headers: { "content-type": "application/json", "accept": "application/json" },
      body: JSON.stringify(item.o || item),
      keepalive: true,
    })
      .then(function (r) {
        if (r.status === 429 || r.status === 503) {
          item.n = (item.n || 0) + 1;
          item.next = Date.now() + (retryAfter(r) || Math.min(1800000, 30000 * Math.pow(2, item.n)));
          q[0] = item; writeQ(q); release();
          setTimeout(flushQueue, Math.min(item.next - Date.now(), 60000));
          return;
        }
        if (!r.ok && r.status !== 400 && r.status !== 422) { release(); return; }
        q.shift(); writeQ(q); release();
        try { dispatchEvent(new CustomEvent("atlx-queue", { detail: { sent: r.ok ? 1 : 0, left: q.length } })); } catch (_) {}
        if (q.length) flushQueue();
      })
      .catch(function () {
        item.n = (item.n || 0) + 1;
        item.next = Date.now() + Math.min(1800000, 30000 * Math.pow(2, item.n));
        q[0] = item; writeQ(q); release();
      });
  }
  addEventListener("online", flushQueue);
  flushQueue();

  addEventListener("online", show);

  /* An install prompt while the link is down cannot complete, and it would sit
     on top of the map's own offline pill: hide it until the connection returns. */
  addEventListener("offline", remove);
  addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    show();
  });
  addEventListener("appinstalled", function () {
    try {
      localStorage.setItem(DISMISS, "1");
    } catch (_) {}
    deferred = null;
    remove();
  });
})();
