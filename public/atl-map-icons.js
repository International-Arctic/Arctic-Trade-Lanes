/* ATL-MAP-ICONS (2026-12-14): class glyphs for the polar main-page map.
 * The SPA bundle draws flat circles for ports, airports, shipyards, industry,
 * cities, tankers, icebreakers and vessels. Its source is not in this repo, but
 * it leaves `window.ol` and `window.__atlMap` reachable, so this file wraps the
 * existing style functions and swaps ONLY the circle images for small SVG
 * badges. Geometry, filters, hover, click and every line/text style are the
 * originals -- nothing is added to or removed from the map data.
 * Icons shrink at overview resolutions and grow when zoomed in.
 *
 * Edge-aware since 2026-12-14: the same page is opened on phones, foldables,
 * laptops, TVs and hubs, online and offline. The script classifies the device
 * from the browser's own floor readings (no fingerprinting, nothing stored or
 * sent), scales the decorative glyphs to match, registers the offline worker so
 * the polar tiles survive a lost connection, and shows one small status pill
 * when the map is running from cache.
 *
 * v4 (2026-12-14): resilience and measurement -- restoring from the back/forward
 * cache, rotating a foldable or returning to a backgrounded tab forces one
 * deferred updateSize/render, a lost WebGL context is recovered, tile
 * load/error counters and the live viewport are exposed on
 * window.__atlMapHealth for QA agents, the offline pill only claims cache mode
 * when the network is really unreachable, and a localized "save view offline"
 * button in the OSINT panel pre-fills the tile cache for the current view.
 *
 * Kill switch: localStorage 'atl-icons' = 'off' (then reload).
 * No photographs, no brand marks: one hand-drawn glyph per class.
 */
(function () {
  if (window.__atlMapIcons) return;
  if (window.localStorage && window.localStorage.getItem("atl-icons") === "off") return;

  /* Device + link profile: same thresholds as the edge bootstrap
     (atl-edge.js), so a phone, a TV and a workstation agree everywhere. */
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var saveData = !!(conn && conn.saveData);
  var mem = navigator.deviceMemory || 4;
  var cores = navigator.hardwareConcurrency || 4;
  var tier = saveData || mem <= 2 || cores <= 2 ? "lite" : mem >= 8 && cores >= 8 ? "full" : "std";
  /* Reachability: navigator.onLine is only a hint (a captive portal or a dead
     uplink still says "online"). One tiny same-origin API call decides whether
     the map is really online; while it is unknown the browser's own reading is
     the honest default. */
  var reach = null;
  var probeTimer = 0;
  var probeFail = 0;
  function probeReach() {
    clearTimeout(probeTimer);
    if (navigator.onLine === false) { reach = false; publishNet(); paintStatus(); return; }
    if (typeof fetch !== "function") { reach = true; publishNet(); paintStatus(); return; }
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 4000);
    fetch("/api/edge/pool.json", { cache: "no-store", credentials: "omit", signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        clearTimeout(t);
        reach = !!(r && r.ok);
        if (reach) probeFail = 0;
        publishNet(); paintStatus();
        if (!reach) retryProbe();
      }, function () {
        clearTimeout(t);
        reach = false;
        publishNet(); paintStatus();
        retryProbe();
      });
  }
  function retryProbe() {
    if (probeFail >= 3 || navigator.onLine === false) return;
    probeFail++;
    probeTimer = setTimeout(probeReach, 20000);
  }
  function lang2() {
    var lang = (document.documentElement && document.documentElement.lang) || navigator.language || "en";
    return String(lang).toLowerCase().slice(0, 2);
  }

  function netFactor() {
    if (saveData) return 0.82;
    var et = conn && conn.effectiveType;
    if (et === "slow-2g" || et === "2g") return 0.7;
    if (et === "3g") return 0.88;
    if (tier === "lite") return 0.82;
    return tier === "full" ? 1.05 : 1;
  }

  function publishNet() {
    var net = {
      online: navigator.onLine !== false && reach !== false,
      reachable: reach,
      effectiveType: (conn && conn.effectiveType) || (navigator.onLine === false ? "offline" : "online"),
      saveData: saveData,
      tier: tier,
      icons: netFactor()
    };
    window.__atlMapNet = net;
    var root = document.documentElement;
    if (root) {
      root.setAttribute("data-atl-online", net.online ? "1" : "0");
      root.setAttribute("data-atl-device", tier);
      if (saveData) root.setAttribute("data-atl-save-data", "1");
    }
    return net;
  }
  publishNet();
  if (navigator.onLine !== false) probeReach();

  /* One root-scope worker, already conservative: money paths are never cached.
     Registering from the map page is what gives / the same offline tiles the
     atlas and /dp-world pages already had. */
  var secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  function postProfile() {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "device-profile", tier: tier, saveData: saveData });
    }
  }
  if ("serviceWorker" in navigator && secure) {
    addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js?v=4", { scope: "/", updateViaCache: "none" }).then(postProfile).catch(function () {});
      navigator.serviceWorker.addEventListener("controllerchange", postProfile);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    });
  }

  var GLYPHS = {
    anchor: '<path d="M12 2.4a2.3 2.3 0 0 1 1.2 4.3V8h3v1.9h-3v9c2.3-.3 4-1.8 4.8-3.9l-1.7.4 1.5-3.5 3.3 1.1-1.8.6c-1.1 3.4-3.8 5.7-7.3 6.1v.1h-2v-.1c-3.5-.4-6.2-2.7-7.3-6.1l-1.8-.6 3.3-1.1 1.5 3.5-1.7-.4C6.8 15.1 8.5 16.6 10.8 17V9.9h-3V8h3V6.7A2.3 2.3 0 0 1 12 2.4z"/>',
    plane: '<path d="M22 15.4v-1.9l-8.2-4.7V3.6a1.8 1.8 0 1 0-3.6 0v5.2L2 13.5v1.9l8.2-2.4v4.8l-2.2 1.6v1.4l4-1.1 4 1.1v-1.4l-2.2-1.6v-4.8z"/>',
    tanker: '<path d="M2.5 15.3h19l-2.4 4.3H4.9z"/><rect x="4.5" y="11" width="3.3" height="3.6" rx=".6"/><rect x="8.8" y="11" width="3.3" height="3.6" rx=".6"/><rect x="13.1" y="11" width="3.3" height="3.6" rx=".6"/><rect x="17.5" y="8" width="2.4" height="6.6" rx=".6"/><rect x="5.5" y="8" width="5.8" height="2.2" rx=".6"/>',
    icebreaker: '<path d="M2.4 15.2h19.2l-2.3 4.4H4.8z"/><rect x="5" y="11.5" width="6.2" height="3" rx=".6"/><rect x="12.6" y="9.2" width="4.8" height="5.3" rx=".6"/><path d="M7.6 2.4v5.6M4.9 3.8l5.4 2.8M10.3 3.8 4.9 6.6" stroke="#071018" stroke-width="1.5" stroke-linecap="round" fill="none"/>',
    drone: '<path d="M2.5 15.5h19l-2.2 4.2H4.9z"/><rect x="8.4" y="11" width="7.2" height="3.4" rx=".8"/><path d="M12 2.6v4.4M8.7 4.7a4.7 4.7 0 0 1 6.6 0M6.4 2.4a8 8 0 0 1 11.2 0" stroke="#071018" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
    yard: '<path d="M3.2 21V6h2.2v13h15.2v2z"/><path d="M6.4 5h12.8v2.2H9.6v3.6h6.4v2.2H9.6V19H6.4z"/>',
    factory: '<path d="M2.8 21V10.4l5.5 3.3v-3.3l5.5 3.3V6.2h2.3v6.3l4.9 2.9V21z"/><rect x="4.6" y="17" width="2" height="2.4"/><rect x="9" y="17" width="2" height="2.4"/><rect x="13.4" y="17" width="2" height="2.4"/>',
    city: '<path d="M2.6 21V7.4h6.2V21zM10.4 21V3h5.8v18zM17.8 21V10h3.8v11z"/>',
    train: '<rect x="4.6" y="2.8" width="14.8" height="13.4" rx="3.2"/><rect x="7.2" y="5.4" width="9.6" height="4.2" rx="1"/><circle cx="8.6" cy="18.4" r="2.1"/><circle cx="15.4" cy="18.4" r="2.1"/><path d="M3.4 21.4h17.2v1.4H3.4z"/>',
    yacht: '<path d="M12 2.2 4.6 13.2H12zM13.7 6.4 19.7 13.2h-6z"/><path d="M2.4 15.2h19.2l-2.4 4.4H4.8z"/>',
    ship: '<path d="M2.5 15h19l-2.3 4.4H4.8z"/><rect x="5" y="10.2" width="6.8" height="3.3" rx=".6"/><rect x="12.8" y="7.2" width="3.1" height="6.3" rx=".6"/><rect x="16.9" y="9.2" width="3" height="4.3" rx=".6"/>',
    rescue: '<path d="M10.4 2.8h3.2v7.6h7.6v3.2h-7.6v7.6h-3.2v-7.6H2.8v-3.2h7.6z"/>',
    dot: '<circle cx="12" cy="12" r="5.2"/>'
  };

  var SPECS = {
    port: { color: "#22d3ee", glyph: "anchor", scale: 0.8 },
    airport: { color: "#a3e635", glyph: "plane", scale: 0.92 },
    shipyard: { color: "#a78bfa", glyph: "yard", scale: 0.78 },
    industry: { color: "#fb923c", glyph: "factory", scale: 0.74 },
    city: { color: "#60a5fa", glyph: "city", scale: 0.62 },
    tanker: { color: "#fbbf24", glyph: "tanker", scale: 0.98 },
    icebreaker: { color: "#fb7185", glyph: "icebreaker", scale: 0.98 },
    autonomous: { color: "#e879f9", glyph: "drone", scale: 0.94 },
    vessel: { color: "#67e8f9", glyph: "ship", scale: 0.86 },
    yacht: { color: "#7dd3fc", glyph: "yacht", scale: 0.96 },
    silkport: { color: "#fb7185", glyph: "anchor", scale: 0.58 },
    rescue: { color: "#94a3b8", glyph: "rescue", scale: 0.66 }
  };

  /* Resolution buckets keep the overview readable and the zoomed view rich. */
  function zoomFactor(resolution) {
    if (!(resolution > 0)) return 1;
    if (resolution >= 8000) return 0.68;
    if (resolution >= 2500) return 0.84;
    if (resolution >= 800) return 1;
    return 1.15;
  }

  function iconURI(spec) {
    var g = GLYPHS[spec.glyph] || GLYPHS.dot;
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">' +
      '<circle cx="12" cy="12" r="11.2" fill="' + spec.color + '" opacity=".2"/>' +
      '<circle cx="12" cy="12" r="9.6" fill="' + spec.color + '" stroke="#071018" stroke-width="1.5"/>' +
      '<g fill="#071018">' + g + '</g></svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  var styleCache = new Map();
  var clsCache = typeof WeakMap === "function" ? new WeakMap() : null;
  var lastMap = null;
  var wrappedIdx = {};
  function iconStyle(key, spec, ol) {
    var hit = styleCache.get(key);
    if (hit) return hit;
    var st = new ol.style.Style({
      image: new ol.style.Icon({ src: iconURI(spec), anchor: [0.5, 0.5], scale: spec.scale }),
      zIndex: spec.z
    });
    styleCache.set(key, st);
    return st;
  }

  function classOf(p, li) {
    if (li === 9) {
      var t = String(p.type || "").toLowerCase();
      var n = String(p.name || "").toLowerCase();
      if (t === "tanker") return "tanker";
      if (t === "icebreaker") return "icebreaker";
      if (t === "autonomous") return "autonomous";
      if (n.indexOf("yacht") >= 0) return "yacht";
      return "vessel";
    }
    if (li === 11) return "silkport";
    var l = String(p.layer || "").toLowerCase();
    if (l === "ports") return "port";
    if (l === "airports") return "airport";
    if (l === "shipyards") return "shipyard";
    if (l === "industry") return "industry";
    if (l === "cities") return "city";
    if (l === "tankers") return "tanker";
    if (l === "icebreakers") return "icebreaker";
    if (l === "rescue") return "rescue";
    return null;
  }

  function detailFactor(resolution) {
    return zoomFactor(resolution) * netFactor();
  }

  function specFor(cls, li, resolution) {
    if (!cls) return null;
    var s = SPECS[cls];
    if (!s) return null;
    var scale = s.scale * detailFactor(resolution);
    if (li === 8 && (cls === "tanker" || cls === "icebreaker")) scale = 0.5 * detailFactor(resolution);
    return { color: s.color, glyph: s.glyph, scale: scale, z: 20 };
  }

  function start(ol, map) {
    if (!ol || !ol.style || !ol.style.Icon || !map) return false;
    var wrapped = [];
    [8, 9, 11].forEach(function (idx) {
      var layer = map.getLayers().item(idx);
      if (!layer) return;
      if (layer.__atlIconWrapped) { wrappedIdx[idx] = 1; return; }
      var orig = layer.getStyle();
      if (typeof orig !== "function") return;
      layer.setStyle(function (feature, resolution) {
        var style = orig.call(this, feature, resolution);
        if (!style) return style;
        var p = feature.getProperties() || {};
        var cls = clsCache.get(feature);
        if (cls === undefined) { cls = classOf(p, idx); try { clsCache.set(feature, cls); } catch (_) {} }
        var spec = specFor(cls, idx, resolution);
        if (!spec) return style;
        var bucket = detailFactor(resolution).toFixed(2);
        var arr = Array.isArray(style) ? style : [style];
        var out = [];
        for (var i = 0; i < arr.length; i++) {
          var s = arr[i];
          if (!s) continue;
          var img = s.getImage && s.getImage();
          if (img && typeof img.getRadius === "function") {
            out.push(iconStyle(idx + ":" + cls + ":" + bucket, spec, ol));
            var txt = s.getText && s.getText();
            if (txt) out.push(new ol.style.Style({ text: txt, zIndex: 21 }));
          } else {
            out.push(s);
          }
        }
        if (idx === 11) out.push(iconStyle(idx + ":" + cls + ":" + bucket, spec, ol));
        return Array.isArray(style) || out.length > 1 ? out : out[0] || style;
      });
      layer.__atlIconWrapped = true;
      wrapped.push(idx);
    });
    if (map !== lastMap || !statusEl || !document.body.contains(statusEl)) {
      lastMap = map;
      mountStatus(map);
    }
    mountPack(map);
    if (!map.__atlLifecycle) {
      map.__atlLifecycle = true;
      setA11y(map);
      watchContext(map);
      watchSources(map);
      decoratePopup(map);
      map.on("moveend", function () { health(map, "moveend"); });
      health(map, "init");
      refreshMap("init");
    }
    var icons = window.__atlMapIcons || (window.__atlMapIcons = {});
    icons.version = 4;
    icons.wrapped = Object.keys(wrappedIdx).map(Number).sort(function (a, b) { return a - b; });
    icons.specs = Object.keys(SPECS);
    icons.tier = tier;
    icons.probe = function () { return summary(window.__atlMap); };
    icons.packUrls = function () { return packUrls(window.__atlMap); };
    icons.cacheReport = function () { return cacheReport(); };
    if (!map.__atlIce) {
      map.__atlIce = true;
      /* Clamp before the first tile burst where possible: a cached date applies
         synchronously, so only a handful of un-clamped tiles slip through. The
         delayed pass catches a sea-ice source that appears after the map. */
      fixIceDate(map);
      setTimeout(function () { fixIceDate(map); health(map, "ice"); }, 2500);
    }
    return icons.wrapped.length >= 3;
  }

  /* Offline pill: the only string this file owns. It says the map is running
     from cache, not that something failed. Hidden again the moment the link
     returns. Positions itself inside the map container, bottom-left, above the
     safe area and below the install chip. */
  var OFFLINE = {
    en: "Offline · cached map", ru: "Офлайн · карта из кеша", zh: "离线 · 缓存地图", ja: "オフライン · キャッシュ地図", ko: "오프라인 · 캐시 지도",
    el: "Εκτός σύνδεσης · χάρτης από μνήμη", de: "Offline · Karte aus dem Cache", nl: "Offline · kaart uit cache", fr: "Hors ligne · carte en cache",
    es: "Sin conexión · mapa en caché", it: "Offline · mappa in cache", pt: "Offline · mapa em cache", tr: "Çevrimdışı · önbellek harita",
    ar: "دون اتصال · خريطة مخزّنة", hi: "ऑफ़लाइन · कैश मानचित्र", vi: "Ngoại tuyến · bản đồ đã lưu", id: "Luring · peta tersimpan",
    da: "Offline · kort fra cache", fi: "Offline · kartta välimuistista", sv: "Offline · karta från cache", nb: "Offline · kart fra cache",
    is: "Ótengdur · kort úr skyndiminni", cs: "Offline · mapa z mezipaměti"
  };
  function offlineText() {
    return OFFLINE[lang2()] || OFFLINE.en;
  }

  /* The accessible name of the map region and the one action this file adds to
     the OSINT panel, in the same 23 languages as the offline pill. Unknown
     locales fall back to English; numbers need no translation. */
  var ARIA = {
    en: "Arctic map", ru: "Арктическая карта", zh: "北极地图", ja: "北極地図", ko: "북극 지도",
    el: "Χάρτης της Αρκτικής", de: "Arktiskarte", nl: "Arctische kaart", fr: "Carte de l'Arctique",
    es: "Mapa del Ártico", it: "Mappa dell'Artico", pt: "Mapa do Ártico", tr: "Arktik haritası",
    ar: "خريطة القطب الشمالي", hi: "आर्कटिक मानचित्र", vi: "Bản đồ Bắc Cực", id: "Peta Arktik",
    da: "Arktisk kort", fi: "Arktinen kartta", sv: "Arktisk karta", nb: "Arktisk kart",
    is: "Norðurslóðakort", cs: "Arktická mapa"
  };
  var PACK = {
    en: "Save view offline", ru: "Сохранить вид офлайн", zh: "离线保存当前视图", ja: "表示範囲をオフライン保存", ko: "현재 화면 오프라인 저장",
    el: "Αποθήκευση προβολής εκτός σύνδεσης", de: "Ansicht offline speichern", nl: "Weergave offline opslaan", fr: "Enregistrer la vue hors ligne",
    es: "Guardar vista sin conexión", it: "Salva vista offline", pt: "Salvar vista offline", tr: "Görünümü çevrimdışı kaydet",
    ar: "حفظ العرض دون اتصال", hi: "दृश्य ऑफ़लाइन सहेजें", vi: "Lưu chế độ xem ngoại tuyến", id: "Simpan tampilan luring",
    da: "Gem visning offline", fi: "Tallenna näkymä offline-tilaan", sv: "Spara vyn offline", nb: "Lagre visningen offline",
    is: "Vista sýn ótengt", cs: "Uložit pohled offline"
  };
  function packLabel() {
    return PACK[lang2()] || PACK.en;
  }

  /* ---- diagnostics ------------------------------------------------------
     One plain object any QA agent can read from the console: device tier,
     link, reachability, viewport, wrapped layers, ice date and tile counters.
     No identifiers, nothing sent anywhere. */

  /* ---- offline pack -----------------------------------------------------
     Pre-fills the worker's tile cache for the current view so the polar map
     still draws after the link drops. Explicit click only, capped by device
     tier, three requests in flight, and it stops the moment the browser says
     it is offline. The urls are exposed for QA agents via packUrls(). */
  function tileSources(map) {
    var out = [];
    if (!map || !map.getLayers) return out;
    var layers = map.getLayers();
    for (var i = 0; i < layers.getLength(); i++) {
      var src = layers.item(i).getSource();
      if (!src || !src.getTileGrid || !src.getTileUrlFunction) continue;
      if (!src.getTileUrlFunction()) continue;
      if (out.indexOf(src) < 0) out.push(src);
    }
    return out;
  }

  /* The pack button lives in the OSINT panel the SPA already renders (the
     column that holds the layer toggles and the search box), so it inherits
     the panel's collapse behaviour instead of floating over the map. */
  var packBtn = null;
  var packBusy = false;
  var packTimer = 0;
  function findPanel() {
    var els = document.querySelectorAll("div.ol-unselectable.w-56");
    for (var i = 0; i < els.length; i++) {
      if (els[i].querySelector && els[i].querySelector('input[placeholder^="Search"]')) return els[i];
    }
    /* Collapsed panel: no search box, no place for the button. The 3 s tick
       re-runs mountPack(), so it appears as soon as the panel is opened. */
    return null;
  }
  function setPackText(t) {
    if (packBtn) packBtn.textContent = t;
  }
  function syncPack() {
    if (!packBtn || packBusy) return;
    setPackText(packLabel());
    packBtn.disabled = navigator.onLine === false;
    packBtn.style.opacity = packBtn.disabled ? ".6" : "1";
  }
  function mountPack() {
    if (packBtn && document.body.contains(packBtn)) return;
    packBtn = null;
    var panel = findPanel();
    if (!panel) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "atl-offline-pack";
    btn.style.cssText = [
      "margin-top:4px",
      "padding:5px 8px",
      "border:1px solid #24344d",
      "border-radius:8px",
      "background:#0d1626",
      "color:#cbd5e1",
      "font:11px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif",
      "cursor:pointer",
      "text-align:left"
    ].join(";");
    btn.addEventListener("click", function () { runPack(); });
    panel.appendChild(btn);
    packBtn = btn;
    syncPack();
  }
  function runPack() {
    if (packBusy) return;
    var map = window.__atlMap;
    if (!map) return;
    var pending = packUrls(map);
    var total = pending.length;
    if (!total) {
      setPackText(packLabel() + " · 0");
      return;
    }
    packBusy = true;
    if (packBtn) {
      packBtn.disabled = true;
      packBtn.style.opacity = ".75";
    }
    var done = 0;
    var ok = 0;
    var fail = 0;
    var active = 0;
    function paint() { setPackText(done + "/" + total); }
    paint();
    function finish() {
      if (!packBusy) return;
      packBusy = false;
      healthData.pack = { at: new Date().toISOString(), total: total, ok: ok, fail: fail };
      setPackText("✓ " + ok + (fail ? " · " + fail : ""));
      if (packBtn) {
        packBtn.disabled = navigator.onLine === false;
        packBtn.style.opacity = "1";
      }
      clearTimeout(packTimer);
      packTimer = setTimeout(function () { if (!packBusy) syncPack(); }, 6000);
    }
    function pull() {
      if (!pending.length) {
        if (!active) finish();
        return;
      }
      if (navigator.onLine === false) {
        fail += pending.length;
        pending = [];
        if (!active) finish();
        return;
      }
      var u = pending.shift();
      active++;
      function one(good) {
        active--;
        done++;
        if (good) ok++; else fail++;
        paint();
        setTimeout(pull, 50);
      }
      fetch(u, { mode: "cors", credentials: "omit" }).then(
        function (r) { one(!!(r && r.ok)); },
        function () {
          fetch(u, { mode: "no-cors", credentials: "omit" }).then(
            function (r) { one(!!r); },
            function () { one(false); }
          );
        }
      );
    }
    for (var i = 0; i < Math.min(3, total); i++) pull();
  }

  /* ---- resilience ------------------------------------------------------- */
  function watchContext(map) {
    if (!map || !map.getViewport) return;
    var vp = map.getViewport();
    if (!vp) return;
    var canvases = vp.querySelectorAll ? vp.querySelectorAll("canvas") : [];
    for (var i = 0; i < canvases.length; i++) {
      (function (c) {
        if (!c || c.__atlCtxWatched) return;
        c.__atlCtxWatched = true;
        c.addEventListener("webglcontextlost", function (e) {
          if (e && e.preventDefault) e.preventDefault();
          health(map, "context-lost").contextLost++;
        }, false);
        c.addEventListener("webglcontextrestored", function () { refreshMap("context-restored"); }, false);
      })(canvases[i]);
    }
  }
  /* Tile counters: a silent 404 wall (the sea-ice date bug) is visible here
     as errors climbing while end stays flat. Plain counters, no map work. */
  function watchSources(map) {
    if (!map || !map.getLayers) return;
    var layers = map.getLayers();
    for (var i = 0; i < layers.getLength(); i++) {
      var src = layers.item(i).getSource();
      if (!src || src.__atlWatched || !src.on) continue;
      src.__atlWatched = true;
      /* The host is a property of the source, not of one tile: read it once
         from the URL template. A GIBS miss outside the product's coverage is
         not the same failure as a basemap miss, and a wrong sea-ice date makes
         EVERY ice tile fail while partial coverage only misses edges. */
      var host = (function () {
        try {
          var u = (src.getUrls && src.getUrls()[0]) || (src.getUrl && src.getUrl()) || "";
          if (u.indexOf("gibs.earthdata") >= 0) return "gibs";
          if (u.indexOf("openfreemap") >= 0) return "openfreemap";
          if (u) return "other";
        } catch (_) {}
        return "unknown";
      })();
      (function (s, idx, host) {
        function row() {
          var by = tileStats().byHost || (tileStats().byHost = {});
          var r = by[host] || (by[host] = { start: 0, end: 0, error: 0 });
          return r;
        }
        s.on("tileloadstart", function () { tileStats().start++; row().start++; });
        s.on("tileloadend", function () { tileStats().end++; row().end++; });
        s.on("tileloaderror", function (ev) {
          tileStats().error++;
          row().error++;
          /* Keep the last failing keys: a silent 404/400 wall is then
             identifiable by URL. The event may carry the tile, its image or
             only coordinates; take the first thing that names the request. */
          var tile = ev && (ev.tile || (ev.target && ev.target.getImage ? ev.target : null));
          var key = "";
          try {
            if (tile && tile.getImage) { var im = tile.getImage(); if (im && im.src) key = im.src; }
            if (!key && tile && tile.src_) key = String(tile.src_);
            if (!key && tile && tile.getKey) key = String(tile.getKey() || "");
            if (!key && tile && tile.tileCoord) {
              var fn = s.getTileUrlFunction && s.getTileUrlFunction();
              var pr = s.getProjection && s.getProjection();
              key = (fn && fn(tile.tileCoord, 1, pr)) || "tile:" + tile.tileCoord.join("/");
            }
          } catch (_) {}
          if (!key) key = "tile:?";
          var h = window.__atlMapHealth || (window.__atlMapHealth = {});
          var last = h.lastTileErrors || (h.lastTileErrors = []);
          last.push(host + ": " + key.slice(0, 160));
          if (last.length > 8) last.shift();
        });
      })(src, i, host);
    }
  }
  function setA11y(map) {
    if (!map || !map.getViewport) return;
    var vp = map.getViewport();
    if (!vp) return;
    try {
      vp.setAttribute("role", "region");
      vp.setAttribute("aria-label", ARIA[lang2()] || ARIA.en);
      if (!vp.hasAttribute("tabindex")) vp.setAttribute("tabindex", "0");
    } catch (_) {}
  }
  /* Popup polish without touching the SPA's content: bidi isolation for names
     in Arabic/Hebrew, and locale-grouped digits for big counts (120000 ->
     120,000). The observer re-applies after every innerHTML rewrite. */
  function decoratePopup(map) {
    if (!map || !map.getOverlays) return;
    var ovs = map.getOverlays();
    for (var i = 0; i < ovs.getLength(); i++) {
      var el = ovs.item(i).getElement && ovs.item(i).getElement();
      if (!el || el.__atlPopup) continue;
      if (!el.className || String(el.className).indexOf("pointer-events-auto") < 0) continue;
      el.__atlPopup = true;
      el.setAttribute("dir", "auto");
      if (typeof MutationObserver === "function") {
        var mo = new MutationObserver(function () {
          if (el.__atlBusy) return;
          el.__atlBusy = true;
          mo.takeRecords();
          formatPopupNumbers(el);
          el.__atlBusy = false;
        });
        mo.observe(el, { childList: true, subtree: true, characterData: true });
      }
    }
  }
  function formatPopupNumbers(el) {
    if (!el || !el.querySelectorAll) return;
    var nf = null;
    try { nf = new Intl.NumberFormat(lang2()); } catch (_) {}
    if (!nf) return;
    var spans = el.querySelectorAll("span");
    for (var i = 0; i < spans.length; i++) {
      var s = spans[i];
      if (s.__atlFmt || s.children.length) continue;
      var t = (s.textContent || "").trim();
      if (!/^\d{4,}(\.\d+)?$/.test(t)) continue;
      var n = Number(t);
      if (!isFinite(n)) continue;
      s.textContent = nf.format(n);
      s.__atlFmt = true;
    }
  }

  /* ---- measurement ------------------------------------------------------ */
  var healthData = { contextLost: 0, tiles: { start: 0, end: 0, error: 0 }, refreshes: {} };
  var packCache = {};
  function tileStats() { return healthData.tiles; }
  function center4326(map) {
    var view = map.getView();
    var c = view.getCenter() || [0, 0];
    var proj = view.getProjection();
    var key = (proj.getCode ? proj.getCode() : "?") + ":" + c[0].toFixed(0) + ":" + c[1].toFixed(0);
    if (packCache.centerKey === key) return packCache.center;
    var out = c;
    try {
      if (window.ol && window.ol.proj && window.ol.proj.transform) {
        var t = window.ol.proj.transform(c, proj, "EPSG:4326");
        if (t && t[0] !== null && t[1] !== null && isFinite(t[0]) && isFinite(t[1])) out = t;
      }
    } catch (_) {}
    packCache.centerKey = key;
    packCache.center = out;
    return out;
  }
  function scaleLabel(res) {
    var map = window.__atlMap;
    var v = map && map.getView && map.getView();
    var mpp = res;
    try {
      if (v && window.ol && ol.proj && ol.proj.getPointResolution) mpp = ol.proj.getPointResolution(v.getProjection(), res, v.getCenter()) || res;
    } catch (_) {}
    var meters = 110 * mpp;
    return meters >= 1000 ? Math.round(meters / 1000) + " km" : Math.round(meters) + " m";
  }
  /* Candidate tile URLs for the current view: two zoom levels around the
     centre, one ring of neighbours, every class of tile source, capped by the
     device tier so a phone never prefetches a workstation pack. */
  function packUrls(map) {
    if (!map || !map.getLayers || !map.getView || !map.getSize) return [];
    var view = map.getView();
    var size = map.getSize();
    if (!size) return [];
    var extent = view.calculateExtent(size);
    var res = view.getResolution();
    var vp = view.getProjection();
    var cap = tier === "lite" ? 48 : tier === "full" ? 180 : 96;
    var out = [];
    var seen = {};
    var ol = window.ol;
    var layers = map.getLayers();
    for (var li = 0; li < layers.getLength(); li++) {
      var src = layers.item(li).getSource();
      if (!src || !src.getTileGrid || !src.getTileUrlFunction) continue;
      var grid, fn, sp;
      try {
        grid = src.getTileGrid();
        fn = src.getTileUrlFunction();
        sp = src.getProjection() || vp;
      } catch (_) { continue; }
      if (!grid || !fn) continue;
      var sres = res;
      try {
        if (ol && ol.proj && ol.proj.getPointResolution) sres = ol.proj.getPointResolution(sp, res, center4326(map)) || res;
      } catch (_) {}
      var z = 2;
      try { z = grid.getZForResolution(sres); } catch (_) {}
      if (!(z >= 0)) z = 2;
      var minZ = grid.getMinZoom ? grid.getMinZoom() : 0;
      var maxZ = grid.getMaxZoom ? grid.getMaxZoom() : z;
      if (z < minZ) z = minZ;
      if (z > maxZ) z = maxZ;
      for (var dz = 0; dz < 2 && out.length < cap; dz++) {
        var zz = Math.min(z + dz, maxZ);
        var pts = [[extent[0], extent[1]], [(extent[0] + extent[2]) / 2, (extent[1] + extent[3]) / 2], [extent[2], extent[3]]];
        for (var pi = 0; pi < pts.length && out.length < cap; pi++) {
          var coord = pts[pi];
          try {
            if (sp !== vp && ol && ol.proj && ol.proj.transform) coord = ol.proj.transform(coord, vp, sp);
          } catch (_) { coord = null; }
          if (!coord || coord[0] === null || coord[1] === null || !isFinite(coord[0]) || !isFinite(coord[1])) continue;
          var tc = null;
          try { tc = grid.getTileCoordForCoordAndResolution(coord, sres / Math.pow(2, dz)); } catch (_) {}
          if (!tc) continue;
          for (var dx = -1; dx <= 1; dx++) {
            for (var dy = -1; dy <= 1; dy++) {
              if (out.length >= cap) break;
              var c2 = [tc[0], tc[1] + dx, tc[2] + dy];
              var u = null;
              try { u = fn(c2, 1, sp); } catch (_) {}
              if (!u || seen[u]) continue;
              seen[u] = 1;
              out.push(u);
            }
          }
        }
      }
    }
    return out;
  }
  /* Cache occupancy: how many tile responses are really stored for offline
     use. Reads the same Cache Storage buckets the service worker writes, so an
     agent can verify the offline pack landed instead of trusting the button. */
  function cacheReport() {
    var out = { supported: typeof caches !== "undefined", buckets: {}, total: 0, tiles: 0 };
    if (!out.supported) return Promise.resolve(out);
    return caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        return caches.open(name).then(function (c) { return c.keys(); }).then(function (reqs) {
          var row = { entries: reqs.length, openfreemap: 0, gibs: 0, origin: 0 };
          reqs.forEach(function (r) {
            var u = (r && r.url) || "";
            if (u.indexOf("openfreemap") >= 0) row.openfreemap++;
            else if (u.indexOf("gibs.earthdata") >= 0) row.gibs++;
            else row.origin++;
          });
          out.buckets[name] = row;
          out.total += row.entries;
          out.tiles += row.openfreemap + row.gibs;
        });
      }));
    }).then(function () { return out; }, function () { return out; });
  }
  function health(map, reason) {
    var h = healthData;
    h.version = 4;
    h.device = tier;
    h.online = navigator.onLine !== false;
    h.reachable = reach;
    h.effectiveType = (conn && conn.effectiveType) || null;
    h.saveData = saveData;
    h.refreshedAt = new Date().toISOString();
    h.lastReason = reason || "probe";
    h.refreshes[h.lastReason] = (h.refreshes[h.lastReason] || 0) + 1;
    if (map && map.getView) {
      var v = map.getView();
      h.resolution = v.getResolution();
      h.zoom = v.getZoom();
      h.center = v.getCenter();
      h.projection = v.getProjection && v.getProjection().getCode();
      h.layers = map.getLayers ? map.getLayers().getLength() : undefined;
      var size = map.getSize && map.getSize();
      if (size) h.size = size;
    }
    h.iceDate = (window.__atlMapIcons && window.__atlMapIcons.iceDate) || null;
    h.wrappedLayers = window.__atlMapIcons && window.__atlMapIcons.wrapped ? window.__atlMapIcons.wrapped.length : 0;
    h.wrapped = (window.__atlMapIcons && window.__atlMapIcons.wrapped) || [];
    h.status = statusEl ? (document.body.contains(statusEl) ? "attached" : "detached") : "none";
    window.__atlMapHealth = h;
    return h;
  }
  function summary(map) {
    var h = health(map, "probe");
    var v = map && map.getView && map.getView();
    var r = v && v.getResolution && v.getResolution();
    return {
      version: h.version,
      device: h.device,
      link: h.effectiveType,
      online: h.online,
      reachable: h.reachable,
      zoom: h.zoom,
      center4326: center4326(map),
      scaleLabel: r ? scaleLabel(r) : null,
      wrappedLayers: h.wrappedLayers,
      layers: h.layers,
      iceDate: h.iceDate,
      tiles: h.tiles,
      pack: h.pack || null,
      contextLost: h.contextLost
    };
  }

  var statusEl = null;
  function mountStatus(map) {
    if (statusEl && document.body.contains(statusEl)) return paintStatus();
    statusEl = null;
    var host = document.body;
    if (!host) return;
    statusEl = document.createElement("div");
    statusEl.id = "atl-offline-pill";
    statusEl.setAttribute("role", "status");
    statusEl.setAttribute("aria-live", "polite");
    statusEl.style.cssText = [
      "position:fixed",
      "left:50%",
      "transform:translateX(-50%)",
      "bottom:max(14px,env(safe-area-inset-bottom))",
      "z-index:2147482000",
      "display:none",
      "align-items:center",
      "gap:6px",
      "padding:5px 9px",
      "border:1px solid #24344d",
      "border-radius:999px",
      "background:rgba(13,22,38,.92)",
      "color:#e5edf7",
      "font:11px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif",
      "pointer-events:none",
      "box-shadow:0 4px 18px rgba(0,0,0,.4)",
    ].join(";");
    host.appendChild(statusEl);
    paintStatus();
  }

  function paintStatus() {
    if (!statusEl) return;
    var online = navigator.onLine !== false && reach !== false;
    statusEl.style.display = online ? "none" : "flex";
    if (online) return;
    statusEl.textContent = "";
    var dot = document.createElement("span");
    dot.style.cssText = "width:7px;height:7px;border-radius:50%;background:#fbbf24;display:inline-block";
    statusEl.appendChild(dot);
    statusEl.appendChild(document.createTextNode(offlineText()));
  }

  addEventListener("online", function () { reach = null; publishNet(); paintStatus(); syncPack(); probeReach(); });
  addEventListener("offline", function () { reach = false; clearTimeout(probeTimer); publishNet(); paintStatus(); syncPack(); });

  /* Lifecycle: a phone that was backgrounded, a foldable that changed posture or
     a page restored from the back/forward cache often keeps a canvas sized for
     the old viewport -- the map looks blank or half-drawn until a pan. One
     deferred updateSize/render per event fixes that without fighting the SPA's
     own ResizeObserver. */
  var refreshTimer = null;
  function refreshMap(reason) {
    if (refreshTimer) return;
    refreshTimer = setTimeout(function () {
      refreshTimer = null;
      var map = window.__atlMap;
      if (!map) return;
      try { map.updateSize(); } catch (_) {}
      try { map.render(); } catch (_) {}
      health(map, reason);
    }, 120);
  }
  addEventListener("pageshow", function (e) { refreshMap(e && e.persisted ? "bfcache" : "pageshow"); });
  addEventListener("orientationchange", function () { refreshMap("orientation"); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    refreshMap("visible");
    if (reach === false && navigator.onLine !== false) probeReach();
  });
  if (conn && conn.addEventListener) {
    conn.addEventListener("change", function () {
      publishNet();
      if (window.__atlMap && window.__atlMap.render) window.__atlMap.render();
    });
  }

  /* Sea-ice raster date: the SPA asks NASA GIBS for YESTERDAY's MODIS NRT
     imagery. The NRT product lags in reality (it ended 2026-12-02 while the
     map asked for 2026-12-13), and then every ice tile is a 404 and the polar
     cap loses its ice overlay with no error shown. Probe back from the
     requested day (one tiny tile per day, 21 days max) and clamp the source
     to the newest day that answers. The resolved day is kept per session. */
  var ICE_KEY = "atl-ice-date";
  function applyIce(src, base, oldDay, day) {
    if (!day || oldDay === day) return;
    src.setUrl(base.replace("/" + oldDay + "/", "/" + day + "/"));
    if (src.refresh) src.refresh();
    /* refresh() reloads the source, but the map only re-requests tiles on its
       next frame: without this the corrected date sits idle until a pan. */
    if (window.__atlMap && window.__atlMap.render) window.__atlMap.render();
    if (window.__atlMapIcons) window.__atlMapIcons.iceDate = day;
  }
  function probeIce(base, days, done) {
    if (navigator.onLine === false || days > 21) return done(null);
    var day = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
    var url = base.replace(/\/\d{4}-\d{2}-\d{2}\//, "/" + day + "/").replace("{z}/{y}/{x}", "1/0/0");
    fetch(url, { mode: "cors" }).then(function (r) {
      if (r.ok) return done(day);
      probeIce(base, days + 1, done);
    }, function () {
      probeIce(base, days + 1, done);
    });
  }
  function fixIceDate(map) {
    var layers = map.getLayers();
    for (var i = 0; i < layers.getLength(); i++) {
      (function (src) {
        if (!src || typeof src.getUrls !== "function") return;
        var urls = src.getUrls() || [];
        var base = null;
        for (var j = 0; j < urls.length; j++) if (urls[j].indexOf("gibs.earthdata") >= 0) base = urls[j];
        var m = base && /\/(\d{4}-\d{2}-\d{2})\//.exec(base);
        if (!m) return;
        var cached = null;
        try { cached = sessionStorage.getItem(ICE_KEY); } catch (_) {}
        if (cached) return applyIce(src, base, m[1], cached);
        probeIce(base, 1, function (day) {
          if (!day) return;
          try { sessionStorage.setItem(ICE_KEY, day); } catch (_) {}
          applyIce(src, base, m[1], day);
        });
      })(layers.item(i).getSource());
    }
  }

  /* Keep a slow watchdog after the first successful wrap: the SPA can replace
     the map host (or the whole map) on a re-render, which would leave the
     offline pill attached to a detached node. The fast 250 ms retry finds the
     map; the 3 s one only re-checks that the pill and panel button are still
     in the document. */
  var tries = 0;
  var slow = false;
  var timer = setInterval(tick, 250);
  function tick() {
    tries++;
    if (start(window.ol, window.__atlMap)) {
      paintStatus();
      if (!slow) {
        slow = true;
        clearInterval(timer);
        timer = setInterval(tick, 3000);
      }
    } else if (!slow && tries > 240) {
      clearInterval(timer);
    }
  }
})();
