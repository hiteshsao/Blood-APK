/**
 * The page that draws an OpenStreetMap map with Leaflet inside a WebView (Android/iOS) or an
 * iframe (web). No Google key or billing is needed. The app sends the map state with
 * window.__setState(json) and window.__flyTo(lat, lng, zoom); the page posts back
 * {type: 'ready' | 'error' | 'press' | 'marker' | 'dragend'} messages.
 */

/** Zoom level that shows about `delta` degrees across, like react-native-maps' latitudeDelta. */
export const zoomForDelta = (delta) => Math.max(3, Math.min(18, Math.round(Math.log2(360 / delta))));

/** Plain JSON the page understands. Keeps only what the map draws. */
export const toMapState = ({ center, zoom, interactive, circle, markers, fitCircle }) => ({
  center: center ? [center.latitude, center.longitude] : null,
  zoom: zoom || 13,
  interactive: interactive !== false,
  fitCircle: !!fitCircle,
  circle: circle
    ? {
        center: [circle.center.latitude, circle.center.longitude],
        radius: circle.radius,
        color: circle.color || '#DC2626',
        fillOpacity: circle.fillOpacity ?? 0.15,
      }
    : null,
  markers: (markers || [])
    .filter((m) => m && Number.isFinite(m.latitude) && Number.isFinite(m.longitude))
    .map((m) => ({
      id: String(m.id),
      at: [m.latitude, m.longitude],
      label: m.label || null,
      color: m.color || '#DC2626',
      title: m.title || null,
      selected: !!m.selected,
      draggable: !!m.draggable,
    })),
});

export const OSM_HTML = `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
  html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; background: #FFF5F5; }
  .pin { width: 26px; height: 26px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
         border: 3px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,.35); }
  .pin::after { content: ''; position: absolute; width: 8px; height: 8px; border-radius: 50%;
         background: #fff; left: 9px; top: 9px; }
  .tag { display: inline-block; white-space: nowrap; color: #fff; font: 700 12px/1 sans-serif;
         padding: 5px 8px; border-radius: 999px; border: 2px solid #fff; box-shadow: 0 2px 5px rgba(0,0,0,.3);
         transform: translate(-50%, -50%); }
  .tag.sel { font-size: 14px; padding: 7px 10px; background: #7F1D1D !important; }
  .leaflet-control-attribution { font-size: 9px; }
</style>
</head><body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function () {
  function post(m) {
    var s = JSON.stringify(m);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
    else if (window.parent && window.parent !== window) window.parent.postMessage(s, '*');
  }
  if (typeof L === 'undefined') { post({ type: 'error' }); return; }

  var map = L.map('map', { zoomControl: false, attributionControl: true });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);
  map.setView([21.8974, 83.3950], 13);
  var layer = L.layerGroup().addTo(map);
  var zoomCtl = L.control.zoom({ position: 'bottomright' });
  var last = null;

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function setInteractive(on) {
    ['dragging', 'touchZoom', 'doubleClickZoom', 'boxZoom', 'keyboard'].forEach(function (h) {
      if (map[h]) { on ? map[h].enable() : map[h].disable(); }
    });
    map.scrollWheelZoom.disable();
    if (on) zoomCtl.addTo(map); else zoomCtl.remove();
  }

  window.__setState = function (json) {
    var s = typeof json === 'string' ? JSON.parse(json) : json;
    var prev = last; last = s;
    if (!prev || prev.interactive !== s.interactive) setInteractive(s.interactive);

    layer.clearLayers();
    var circle = null;
    if (s.circle) {
      circle = L.circle(s.circle.center, {
        radius: s.circle.radius, color: s.circle.color, weight: 1.5,
        fillColor: s.circle.color, fillOpacity: s.circle.fillOpacity, interactive: false
      }).addTo(layer);
    }
    s.markers.forEach(function (m) {
      var icon = m.label
        ? L.divIcon({ className: '', html: '<span class="tag' + (m.selected ? ' sel' : '') + '" style="background:' + m.color + '">' + esc(m.label) + '</span>', iconSize: [0, 0] })
        : L.divIcon({ className: '', html: '<div class="pin" style="background:' + m.color + '"></div>', iconSize: [26, 26], iconAnchor: [13, 30] });
      var mk = L.marker(m.at, { icon: icon, draggable: m.draggable, zIndexOffset: m.selected ? 1000 : 0 }).addTo(layer);
      if (m.title) mk.bindTooltip(esc(m.title), { direction: 'top', offset: [0, -24] });
      mk.on('click', function (e) { L.DomEvent.stopPropagation(e); post({ type: 'marker', id: m.id }); });
      mk.on('dragend', function () { var p = mk.getLatLng(); post({ type: 'dragend', id: m.id, latitude: p.lat, longitude: p.lng }); });
    });

    var moved = !prev || !prev.center || !s.center || prev.center[0] !== s.center[0] || prev.center[1] !== s.center[1]
      || prev.zoom !== s.zoom || (s.fitCircle && prev.circle && s.circle && prev.circle.radius !== s.circle.radius);
    if (moved) {
      if (s.fitCircle && circle) map.fitBounds(circle.getBounds(), { padding: [12, 12] });
      else if (s.center) map.setView(s.center, s.zoom);
    }
  };

  window.__flyTo = function (lat, lng, zoom) { map.flyTo([lat, lng], zoom || map.getZoom(), { duration: 0.5 }); };

  map.on('click', function (e) {
    if (last && last.interactive) post({ type: 'press', latitude: e.latlng.lat, longitude: e.latlng.lng });
  });
  window.addEventListener('resize', function () { map.invalidateSize(); });
  post({ type: 'ready' });
})();
</script>
</body></html>`;
