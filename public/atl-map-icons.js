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
      online: navigator.onLine !== false,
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
      if (!layer || layer.__atlIconWrapped) return;
      var orig = layer.getStyle();
      if (typeof orig !== "function") return;
      layer.setStyle(function (feature, resolution) {
        var style = orig.call(this, feature, resolution);
        if (!style) return style;
        var p = feature.getProperties() || {};
        var cls = classOf(p, idx);
        var spec = specFor(cls, idx, resolution);
        if (!spec) return style;
        var bucket = detailFactor(resolution).toFixed(2);
        var arr = Array.isArray(style) ? style : [style];
        var out = [];
        for (var i = 0; i < arr.length; i++) {
          var s = arr[i];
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
    window.__atlMapIcons = { version: 3, wrapped: wrapped, specs: Object.keys(SPECS), tier: tier };
    mountStatus(map);
    fixIceDate(map);
    return wrapped.length > 0;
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
    var lang = (document.documentElement && document.documentElement.lang) || navigator.language || "en";
    return OFFLINE[String(lang).toLowerCase().slice(0, 2)] || OFFLINE.en;
  }

  var statusEl = null;
  function mountStatus(map) {
    if (statusEl) return paintStatus();
    var host = map.getTargetElement && map.getTargetElement();
    host = host && host.parentElement;
    if (!host) return;
    try { if (getComputedStyle(host).position === "static") host.style.position = "relative"; } catch (_) {}
    statusEl = document.createElement("div");
    statusEl.setAttribute("role", "status");
    statusEl.setAttribute("aria-live", "polite");
    statusEl.style.cssText = [
      "position:absolute",
      "left:max(10px,env(safe-area-inset-left))",
      "bottom:max(10px,env(safe-area-inset-bottom))",
      "z-index:1200",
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
    var online = navigator.onLine !== false;
    statusEl.style.display = online ? "none" : "flex";
    if (online) return;
    statusEl.textContent = "";
    var dot = document.createElement("span");
    dot.style.cssText = "width:7px;height:7px;border-radius:50%;background:#fbbf24;display:inline-block";
    statusEl.appendChild(dot);
    statusEl.appendChild(document.createTextNode(offlineText()));
  }

  addEventListener("online", function () { publishNet(); paintStatus(); });
  addEventListener("offline", function () { publishNet(); paintStatus(); });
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

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (start(window.ol, window.__atlMap)) {
      clearInterval(timer);
      paintStatus();
    } else if (tries > 240) {
      clearInterval(timer);
    }
  }, 250);
})();
