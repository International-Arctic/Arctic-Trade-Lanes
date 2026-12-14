/* ATL-MAP-ICONS (2026-12-14): class glyphs for the polar main-page map.
 * The SPA bundle draws flat circles for ports, airports, shipyards, industry,
 * cities, tankers, icebreakers and vessels. Its source is not in this repo, but
 * it leaves `window.ol` and `window.__atlMap` reachable, so this file wraps the
 * existing style functions and swaps ONLY the circle images for small SVG
 * badges. Geometry, filters, hover, click and every line/text style are the
 * originals -- nothing is added to or removed from the map data.
 * Icons shrink at overview resolutions and grow when zoomed in.
 * Kill switch: localStorage 'atl-icons' = 'off' (then reload).
 * No photographs, no brand marks: one hand-drawn glyph per class.
 */
(function () {
  if (window.__atlMapIcons) return;
  if (window.localStorage && window.localStorage.getItem("atl-icons") === "off") return;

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

  function specFor(cls, li, resolution) {
    if (!cls) return null;
    var s = SPECS[cls];
    if (!s) return null;
    var scale = s.scale * zoomFactor(resolution);
    if (li === 8 && (cls === "tanker" || cls === "icebreaker")) scale = 0.5 * zoomFactor(resolution);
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
        var bucket = zoomFactor(resolution).toFixed(2);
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
    window.__atlMapIcons = { version: 2, wrapped: wrapped, specs: Object.keys(SPECS) };
    return wrapped.length > 0;
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (start(window.ol, window.__atlMap)) {
      clearInterval(timer);
    } else if (tries > 240) {
      clearInterval(timer);
    }
  }, 250);
})();
