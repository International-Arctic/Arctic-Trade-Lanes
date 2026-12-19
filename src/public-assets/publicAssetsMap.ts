/**
 * PUBLIC-ASSETS-20261219 -- the client boot for the /public-assets map.
 *
 * Plain MapLibre GL JS on the OpenFreeMap dark basemap (the GIS mandate: no
 * other basemap, one map instance, no setStyle after init). 68 pins is far
 * below any cluster threshold, so the layer is a simple circle layer with a
 * symbol label that appears as you zoom. Filter chips re-apply a MapLibre
 * expression; the popup is the only DOM the script creates.
 *
 * The map is an enhancement: the register below it carries every record as
 * text, and the noscript line says so.
 */
import { KIND_META, type MapPin } from "./register";

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function publicAssetsMapScript(pins: MapPin[], arcticCircle: unknown): string {
  const colours: string[] = [];
  for (const [kind, meta] of Object.entries(KIND_META)) colours.push(kind, meta.color);
  const payload = JSON.stringify(pins).replace(/</g, "\\u003c");
  const circle = JSON.stringify(arcticCircle).replace(/</g, "\\u003c");
  const match = JSON.stringify(["match", ["get", "k"], ...colours, "#94a3b8"]);
  return `<script src="/vendor/maplibre/maplibre-gl.js"></script>
<script>
(function(){
  var el = document.getElementById('pa-map');
  if (!el || !window.maplibregl) return;
  var COARSE = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pins = ${payload};
  var circle = ${circle};
  var map = new maplibregl.Map({
    container: 'pa-map',
    style: 'https://tiles.openfreemap.org/styles/dark',
    center: [16, 69], zoom: 1.55,
    antialias: false, fadeDuration: 120,
    attributionControl: { compact: true },
    maxTileCacheSize: COARSE ? 50 : 140
  });
  if (!COARSE) map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');
  map.getCanvas().setAttribute('tabindex', '0');
  map.getCanvas().setAttribute('aria-label', 'Interactive Arctic public assets map. Use the register below for the same records as text.');
  map.on('load', function(){
    try { map.setProjection({ type: 'globe' }); } catch (e) {}
    map.addSource('pa-circle', { type: 'geojson', data: circle });
    map.addLayer({ id: 'pa-circle', type: 'line', source: 'pa-circle',
      paint: { 'line-color': '#94a3b8', 'line-width': 1.1, 'line-dasharray': [3, 3], 'line-opacity': 0.8 } });
    map.addSource('pa', { type: 'geojson', data: { type: 'FeatureCollection', features: pins.map(function(p){
      return { type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: [p.lo, p.la] } };
    }) } });
    map.addLayer({ id: 'pa-points', type: 'circle', source: 'pa',
      paint: {
        'circle-color': ${match},
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 4, 3, 6.5, 6, 10],
        'circle-stroke-color': 'rgba(4,18,28,.9)',
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 0, 1.2, 4, 2],
        'circle-opacity': 0.92
      } });
    map.addLayer({ id: 'pa-labels', type: 'symbol', source: 'pa', minzoom: 2.2,
      layout: {
        'text-field': ['get', 'n'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 2.2, 10, 5, 12.5],
        'text-offset': [0, 1.15], 'text-anchor': 'top',
        'text-allow-overlap': false, 'text-optional': true,
        'text-max-width': 11
      },
      paint: { 'text-color': '#dbeafe', 'text-halo-color': 'rgba(4,18,28,.92)', 'text-halo-width': 1.2 } });
    map.on('click', 'pa-points', function(ev){
      var f = ev.features && ev.features[0]; if (!f) return;
      var p = f.properties;
      new maplibregl.Popup({ offset: 10, maxWidth: '300px' })
        .setLngLat(f.geometry.coordinates)
        .setHTML('<strong>' + esc(p.n) + '</strong><br><span style="font-size:12px;opacity:.85">' + esc(p.op) + '</span><br><span style="font-size:12px;opacity:.85">' + esc(p.pl) + ' · ' + esc(p.st) + '</span><br><a style="font-size:12px" href="#' + esc(p.id) + '">open dossier</a>')
        .addTo(map);
    });
    map.on('mouseenter', 'pa-points', function(){ map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'pa-points', function(){ map.getCanvas().style.cursor = ''; });
    if (!REDUCED && pins.length) {
      var b = new maplibregl.LngLatBounds();
      pins.forEach(function(p){ b.extend([p.lo, p.la]); });
      map.fitBounds(b, { padding: 44, maxZoom: 3.4, duration: 0 });
    }
  });
  var chips = Array.prototype.slice.call(document.querySelectorAll('#pa-chips button[data-k]'));
  var count = document.getElementById('pa-count');
  function apply(){
    var on = chips.filter(function(b){ return b.getAttribute('aria-pressed') === 'true' && b.getAttribute('data-k') !== 'all'; })
                  .map(function(b){ return b.getAttribute('data-k'); });
    var all = chips.some(function(b){ return b.getAttribute('data-k') === 'all' && b.getAttribute('aria-pressed') === 'true'; });
    if (!map.getLayer('pa-points')) { return; }
    map.setFilter('pa-points', all || !on.length ? null : ['in', ['get', 'k'], ['literal', on]]);
    map.setFilter('pa-labels', all || !on.length ? null : ['in', ['get', 'k'], ['literal', on]]);
    var n = all || !on.length ? pins.length : pins.filter(function(p){ return on.indexOf(p.k) >= 0; }).length;
    if (count) count.textContent = n + ' of ' + pins.length + ' assets shown.';
  }
  chips.forEach(function(b){
    b.setAttribute('aria-pressed', b.classList.contains('is-on') ? 'true' : 'false');
    b.addEventListener('click', function(){
      var k = b.getAttribute('data-k');
      if (k === 'all') {
        chips.forEach(function(x){ x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      } else {
        b.classList.toggle('is-on');
        b.setAttribute('aria-pressed', b.classList.contains('is-on') ? 'true' : 'false');
        var allBtn = chips.filter(function(x){ return x.getAttribute('data-k') === 'all'; })[0];
        if (allBtn) { allBtn.classList.remove('is-on'); allBtn.setAttribute('aria-pressed', 'false'); }
      }
      apply();
    });
  });
  apply();
})();
</script>`;
}
