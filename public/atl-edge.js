/* Edge bootstrap (2026-12-08): registers the offline worker, where the browser
   allows it offers a one-tap install, and replays a contribution queued while
   offline. No tracking; the only network calls are the worker file and a
   same-origin POST of a submission the visitor already filled in. The install
   chip is dismissible and remembered in localStorage; it never covers the map
   controls (bottom-left, above the safe area). */
(function () {
  var DISMISS = "atl-install-dismissed";
  var secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";

  if ("serviceWorker" in navigator && secure) {
    addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js?v=2", { scope: "/", updateViaCache: "none" }).catch(function () {});
    });
  }

  var deferred = null;
  var chip = null;

  function remove() {
    if (chip && chip.parentNode) chip.parentNode.removeChild(chip);
    chip = null;
  }

  function show() {
    if (chip || !deferred) return;
    if (!navigator.onLine) return;
    try {
      if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) return;
    } catch (_) {}
    try {
      if (localStorage.getItem(DISMISS)) return;
    } catch (_) {}
    chip = document.createElement("div");
    chip.setAttribute("role", "region");
    chip.setAttribute("aria-label", "Install app");
    chip.style.cssText = [
      "position:fixed",
      "left:max(12px,env(safe-area-inset-left))",
      "bottom:max(12px,env(safe-area-inset-bottom))",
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
    go.textContent = "Install ATL";
    go.style.cssText = "min-height:36px;padding:0 12px;border:0;border-radius:8px;background:#22d3ee;color:#061019;font:inherit;font-weight:700;cursor:pointer";
    var no = document.createElement("button");
    no.type = "button";
    no.textContent = "×";
    no.setAttribute("aria-label", "Dismiss install prompt");
    no.style.cssText = "width:36px;height:36px;border:0;border-radius:8px;background:transparent;color:#9fb0c6;font-size:18px;cursor:pointer";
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
    chip.appendChild(go);
    chip.appendChild(no);
    document.body.appendChild(chip);
  }

  /* Offline contributions (2026-12-08): /contribute queues a submission in
     localStorage when the network is down; replay it from any ATL page. One item
     at a time, same-origin only. The intake dedupes a resend by content
     fingerprint, so racing the /contribute page cannot create two rows. */
  var QUEUE = "atlx-contribute-queue";
  function flushQueue() {
    if (!navigator.onLine || typeof fetch !== "function") return;
    var q;
    try {
      q = JSON.parse(localStorage.getItem(QUEUE) || "[]");
    } catch (_) {
      q = [];
    }
    if (!q.length) return;
    var item = q[0];
    fetch("/api/contributions", {
      method: "POST",
      headers: { "content-type": "application/json", "accept": "application/json" },
      body: JSON.stringify(item && item.o ? item.o : item),
    })
      .then(function (r) {
        /* 429 is "try later", not "your note is bad": keep it queued so a rate
           limit cannot silently delete a contribution. Only 400/422 discard. */
        if (!r.ok && r.status !== 400 && r.status !== 422) return;
        q.shift();
        try {
          localStorage.setItem(QUEUE, JSON.stringify(q));
        } catch (_) {}
        try {
          dispatchEvent(new CustomEvent("atlx-queue", { detail: { sent: r.ok ? 1 : 0, left: q.length } }));
        } catch (_) {}
        if (q.length) flushQueue();
      })
      .catch(function () {});
  }
  addEventListener("online", flushQueue);
  flushQueue();

  addEventListener("online", show);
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
