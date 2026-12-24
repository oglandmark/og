/**
 * ExploreMapView — Web: iframe with Mapbox-backed tiles showing all property pins.
 *
 * Web parity with native:
 *  • OG gold price-pill markers per property (with selected styling)
 *  • Light English-label street tiles with OG gold price markers
 *  • User location dot (userLat / userLng)
 *  • Area circle follows the current map center while the user pans
 *  • Compact popup preview: title / type / area / location + select action
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/LocalizedText';
import type { ImageSourcePropType } from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { MapAreaRange } from '@/components/MapAreaRange';
import {
  createMapAreaRadiusMessage,
  MAP_AREA_DEFAULT_KM,
  MAP_AREA_MAX_KM,
  MAP_AREA_COLOR,
  mapAreaZoomForRadius,
  mapAreaRadiusMeters,
  normalizeMapAreaRange,
} from '@/components/mapRadius';
import {
  MAP_VIEW_MODE_SWITCH_SCRIPT,
  setMapViewModeForFrame,
} from '@/components/MapViewModes';
import { MapViewModeControl, type MapViewMode } from '@/components/MapViewModeControl';
import brandColors from '@/constants/colors';
import { DEFAULT_EXPLORE_MAP_CENTER } from '@/lib/exploreMapRegion';
import { getPropertyCoordinates, type PropertyCoordinateSource } from '@/lib/propertyCoordinates';

const MAPBOX_ACCESS_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim() ?? '';

export interface PropertyLike extends PropertyCoordinateSource {
  id: number;
  city: string;
  price: number;
  type: string;
  status?: string;
  title?: string;
  area: number;
  areaUnit?: string;
  address?: string;
  bedrooms?: number;
  bathrooms?: number;
  image?: ImageSourcePropType;
}

export interface MapBounds {
  north: number; south: number; east: number; west: number;
  centerLat: number; centerLng: number;
}

interface Props {
  properties?: PropertyLike[];
  count?: number;
  colors: any;
  onSelect: (id: number) => void;
  selectedId?: string | number;
  userLat?: number;
  userLng?: number;
  centerLat?: number;
  centerLng?: number;
  fullScreen?: boolean;
  initialRadiusKm?: number;
  onApplyArea?: (area: { lat: number; lng: number; radiusKm: number }) => void;
  compactPreview?: boolean;
}

// ─── Price formatter (mirrors native) ────────────────────────────────────────
function fmtPrice(price?: number): string {
  const n = Number(price ?? 0);
  if (!n || !isFinite(n)) return '';
  if (n >= 10_000_000) return (n / 10_000_000).toFixed(n % 10_000_000 === 0 ? 0 : 1) + ' Cr';
  if (n >= 100_000) return (n / 100_000).toFixed(n % 100_000 === 0 ? 0 : 1) + ' Lac';
  return n.toLocaleString();
}

// Escape a value for safe embedding inside single-quoted JS strings / HTML.
function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\r?\n/g, ' ');
}

function buildExploreHtml(
  properties: PropertyLike[],
  selectedId?: string | number,
  userLat?: number,
  userLng?: number,
  centerLat?: number,
  centerLng?: number,
  channel = 'og-explore-map',
  mapGlass = 'rgba(255, 253, 247, 0.92)',
  mapGlassBorder = 'rgba(0, 31, 63, 0.88)',
  palette = brandColors.light,
  compactPreview = false,
  mapSearchStyle = false,
  initialRadiusKm?: number,
) {
  const validProps = properties.flatMap((property) => {
    const coordinates = getPropertyCoordinates(property);
    return coordinates
      ? [{ ...property, lat: coordinates.latitude, lng: coordinates.longitude }]
      : [];
  });

  const hasUser = userLat != null && userLng != null && isFinite(Number(userLat)) && isFinite(Number(userLng));
  const mapCenterLat = centerLat != null
    ? Number(centerLat)
    : hasUser ? Number(userLat) : DEFAULT_EXPLORE_MAP_CENTER.latitude;
  const mapCenterLng = centerLng != null
    ? Number(centerLng)
    : hasUser ? Number(userLng) : DEFAULT_EXPLORE_MAP_CENTER.longitude;
  const selectedRadiusKm = normalizeMapAreaRange(
    initialRadiusKm ?? (mapSearchStyle ? MAP_AREA_MAX_KM : MAP_AREA_DEFAULT_KM),
  );
  const mapAreaColor = mapSearchStyle ? palette.marketplaceBlue : MAP_AREA_COLOR;
  const zoom = mapSearchStyle
    ? mapAreaZoomForRadius(selectedRadiusKm)
    : hasUser ? 13 : 10;
  const areaPoints = JSON.stringify(validProps.map((property) => ({
    latitude: property.lat,
    longitude: property.lng,
  })));

  const selectedKey = selectedId != null ? String(selectedId) : '';

  const markersJs = validProps
    .map((p, index) => {
      const label = fmtPrice(p.price);
      const selected = String(p.id) === selectedKey;
      const markerTone = ['navy', 'gold', 'light'][index % 3];
      const areaText = `${p.area ?? ''}${p.areaUnit ? ' ' + p.areaUnit : ''}`.trim();
      const location = p.address || p.city || '';
      const title = p.title || p.type || 'Property';
      const markerWidth = Math.max(72, Math.min(180, String(label || '').length * 7 + 20));

      const popupHtml =
        `<div class="og-pop">` +
          `<div class="og-pop-title">${esc(title)}</div>` +
          `<div class="og-pop-meta">` +
            (p.type ? `<span class="og-pop-tag">${esc(p.type)}</span>` : '') +
            (areaText ? `<span class="og-pop-tag">${esc(areaText)}</span>` : '') +
          `</div>` +
          (location ? `<div class="og-pop-loc">${esc(location)}</div>` : '') +
          `<div class="og-pop-price">PKR ${esc(label || '—')}</div>` +
          `<button class="og-pop-btn" onclick="window.parent.postMessage({type:'mapSelect',id:${JSON.stringify(p.id)}},'*')">View property</button>` +
        `</div>`;

      return `
  (function() {
    var icon = L.divIcon({
       html: '<div class="og-pin${mapSearchStyle ? ' og-pin-map-' + markerTone : ''}${selected ? ' og-pin-sel' : ''}">${compactPreview || mapSearchStyle ? '' : 'PKR '}${esc(label)}<span class="og-pin-tip"></span></div>',
      iconSize: [${markerWidth}, 32], iconAnchor: [${markerWidth / 2}, 32], className: ''
    });
    var m = L.marker([${p.lat}, ${p.lng}], {icon: icon, zIndexOffset: ${selected ? 1000 : 0}});
     if (clusterGroup && !${selected}) clusterGroup.addLayer(m); else m.addTo(map);
    m.bindPopup('${esc(popupHtml)}', {closeButton:true, className:'og-popup', maxWidth:240});
     m.on('click', function() {
       map.setView([${p.lat}, ${p.lng}], Math.max(map.getZoom(), 17), { animate: true });
       window.parent.postMessage({type:'mapSelect',id:${JSON.stringify(p.id)}},'*');
     });
    ${selected ? 'm.openPopup();' : ''}
  })();`;
    })
    .join('\n');

  const userJs = hasUser
    ? `
  (function() {
    var uicon = L.divIcon({
      html: '<div class="og-user"><div class="og-user-dot"></div></div>',
      iconSize: [18,18], iconAnchor: [9,9], className: ''
    });
    L.marker([${Number(userLat)}, ${Number(userLng)}], {icon: uicon, zIndexOffset: 2000}).addTo(map);
  })();`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css"/>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    html,body{width:100%;height:100%;background:${mapSearchStyle ? palette.marketplaceCanvas : '#FFFDF7'};}
    #map{width:100%;height:100%;position:absolute;top:0;left:0;background:${mapSearchStyle ? palette.marketplaceCanvas : '#FFFDF7'};}
    .leaflet-container{background:${mapSearchStyle ? palette.marketplaceCanvas : '#FFFDF7'};font-family:Inter,system-ui,sans-serif;}
    .og-pin{
      position:absolute;left:50%;bottom:7px;transform:translateX(-50%);
       background:${compactPreview || mapSearchStyle ? palette.marketplaceNavy : '#FFFDF7'};color:${compactPreview || mapSearchStyle ? palette.marketplaceSurface : '#001F3F'};font-size:11px;font-weight:700;
      padding:4px 8px;border-radius:10px;white-space:nowrap;
       box-shadow:0 2px 6px rgba(0, 31, 63, 0.4);border:1.5px solid ${compactPreview || mapSearchStyle ? palette.marketplaceGold : palette.gold};cursor:pointer;
    }
    .og-pin-tip{
      position:absolute;top:calc(100% - 1px);left:50%;transform:translateX(-50%);
      width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;
        border-top:8px solid ${compactPreview || mapSearchStyle ? palette.marketplaceGold : palette.gold};
    }
    .og-pin-tip:after{
      content:'';position:absolute;left:-5.5px;top:-8px;width:0;height:0;
      border-left:5.5px solid transparent;border-right:5.5px solid transparent;
        border-top:6px solid ${compactPreview || mapSearchStyle ? palette.marketplaceNavy : '#FFFDF7'};
     }
     .og-pin-map-navy{background:${palette.marketplaceNavy};color:${palette.marketplaceSurface};border-color:${palette.marketplaceNavy};}
     .og-pin-map-gold{background:${palette.marketplaceGold};color:${palette.marketplaceGoldForeground};border-color:${palette.marketplaceGold};}
     .og-pin-map-light{background:${palette.marketplaceSurface};color:${palette.marketplaceNavy};border-color:${palette.marketplaceBlue};}
     .og-pin-map-navy .og-pin-tip{border-top-color:${palette.marketplaceNavy};}
     .og-pin-map-navy .og-pin-tip:after{border-top-color:${palette.marketplaceNavy};}
     .og-pin-map-gold .og-pin-tip{border-top-color:${palette.marketplaceGold};}
     .og-pin-map-gold .og-pin-tip:after{border-top-color:${palette.marketplaceGold};}
     .og-pin-map-light .og-pin-tip{border-top-color:${palette.marketplaceBlue};}
     .og-pin-map-light .og-pin-tip:after{border-top-color:${palette.marketplaceSurface};}
    .og-pin-sel{
        background:${compactPreview || mapSearchStyle ? palette.marketplaceGold : palette.gold};color:${compactPreview || mapSearchStyle ? palette.marketplaceGoldForeground : palette.goldForeground};border-color:${compactPreview || mapSearchStyle ? palette.marketplaceGold : palette.goldGlassBorder};
        box-shadow:0 3px 10px ${compactPreview || mapSearchStyle ? palette.marketplaceGold : palette.gold}80;
    }
     .og-pin-sel .og-pin-tip{border-top-color:${compactPreview || mapSearchStyle ? palette.marketplaceGold : palette.goldGlassBorder};}
     .og-pin-sel .og-pin-tip:after{border-top-color:${compactPreview || mapSearchStyle ? palette.marketplaceGold : palette.gold};}
    .og-user{
      width:18px;height:18px;border-radius:9px;background:rgba(0, 31, 63, 0.3);
      display:flex;align-items:center;justify-content:center;
    }
    .og-user-dot{
      width:10px;height:10px;border-radius:5px;background:#001F3F;border:2px solid #FFFDF7;
    }
    .og-cluster{
      width:42px;height:42px;border-radius:21px;display:flex;align-items:center;justify-content:center;
       background:${mapSearchStyle ? palette.marketplaceNavy : palette.gold};color:${mapSearchStyle ? palette.marketplaceSurface : palette.goldForeground};border:3px solid ${mapSearchStyle ? palette.marketplaceBlue : palette.goldGlassBorder};
      font-size:12px;font-weight:900;box-shadow:0 7px 18px rgba(0, 31, 63, 0.45);
    }
    .og-popup .leaflet-popup-content-wrapper{
       background:#FFFDF7;color:#001F3F;border-radius:14px;border:1px solid #001F3F;
      box-shadow:0 8px 24px rgba(0, 31, 63, 0.5);
    }
     .og-popup .leaflet-popup-tip{background:#FFFDF7;}
    .og-popup .leaflet-popup-content{margin:12px 14px;line-height:1.35;}
    .og-popup a.leaflet-popup-close-button{color:#001F3F;}
      .og-pop-title{font-size:14px;font-weight:800;color:#001F3F;margin-bottom:6px;}
    .og-pop-meta{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px;}
    .og-pop-tag{
      font-size:10px;font-weight:700;color:#001F3F;background:${palette.gold}1F;
      border:1px solid ${palette.gold}66;border-radius:8px;padding:2px 7px;
    }
     .og-pop-loc{font-size:11px;color:#001F3F;margin-bottom:8px;}
     .og-pop-price{font-size:13px;font-weight:800;color:#001F3F;margin-bottom:10px;}
    .og-pop-btn{
      width:100%;background:${palette.splashGold};color:${palette.goldForeground};border:none;border-radius:10px;
      padding:8px 10px;font-size:12px;font-weight:800;cursor:pointer;
    }
    .og-pop-btn:hover{background:${palette.splashGold};}
     .leaflet-control-attribution{display:none;}
       ${compactPreview ? '.leaflet-overlay-pane path.leaflet-interactive{display:none!important;}' : ''}
       .leaflet-bar{background:${mapGlass}!important;border:1px solid ${mapGlassBorder}!important;border-radius:12px!important;overflow:hidden;box-shadow:0 8px 20px rgba(0, 31, 63, 0.2)!important;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);}
       .leaflet-bar a{width:30px;height:30px;line-height:30px;background:transparent;color:#001F3F;border-bottom-color:${mapGlassBorder};}
       .leaflet-bar a:hover{background:rgba(255, 253, 247, 0.32);}
        ${mapSearchStyle ? `
          html:not([data-map-mode="satellite"]) .leaflet-tile-pane img{filter:saturate(.42) brightness(1.07) contrast(1.02);}
          .leaflet-control-zoom.leaflet-bar{background:transparent!important;border:0!important;border-radius:0!important;overflow:visible!important;box-shadow:none!important;backdrop-filter:none;-webkit-backdrop-filter:none;}
          .leaflet-control-zoom a{width:40px!important;height:40px!important;line-height:38px!important;margin-bottom:7px;border:1px solid ${palette.marketplaceBorder}!important;border-radius:14px!important;background:${palette.marketplaceSurface}!important;color:${palette.marketplaceNavy}!important;box-shadow:0 5px 14px rgba(0,31,63,.15);}
          .leaflet-control-zoom a:last-child{border-bottom:1px solid ${palette.marketplaceBorder}!important;}
        ` : ''}
  </style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>if (!window.L) document.write('<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"><\\/script>');</script>
<script src="https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js"></script>
<script>if (!L.MarkerClusterGroup) document.write('<script src="https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js"><\\/script>');</script>
<script>
  var map = L.map('map',{
    zoomControl:${!compactPreview},
    attributionControl:false,
    dragging:true,
    touchZoom:true,
    doubleClickZoom:true,
    scrollWheelZoom:true,
    boxZoom:true,
    keyboard:true,
    tap:true
  }).setView([${mapCenterLat},${mapCenterLng}],${zoom});
   var mapboxToken = ${JSON.stringify(MAPBOX_ACCESS_TOKEN)};
   var currentMapMode = 'map';
    var defaultMapStyle = 'streets-v12';
   var mapboxTiles = L.tileLayer(
      'https://api.mapbox.com/styles/v1/mapbox/' + defaultMapStyle + '/tiles/256/{z}/{x}/{y}@2x?access_token=' + encodeURIComponent(mapboxToken),
     {
       maxZoom: 22, maxNativeZoom: 22, keepBuffer: 3,
       updateWhenIdle: false, updateWhenZooming: true,
       attribution: '&copy; Mapbox &copy; OpenStreetMap'
     }
   );
   mapboxTiles.addTo(map);
   ${MAP_VIEW_MODE_SWITCH_SCRIPT}
   var clusterGroup = L.markerClusterGroup && ${validProps.length} > ${mapSearchStyle ? 8 : 1}
    ? L.markerClusterGroup({
        showCoverageOnHover:false,
        spiderfyOnMaxZoom:true,
        maxClusterRadius:54,
        disableClusteringAtZoom:12,
        iconCreateFunction:function(cluster){
          return L.divIcon({
            html:'<div class="og-cluster">'+cluster.getChildCount()+'</div>',
            className:'',iconSize:[42,42],iconAnchor:[21,21]
          });
        }
      })
    : null;

  ${markersJs}
  if (clusterGroup && clusterGroup.getLayers().length) clusterGroup.addTo(map);
  ${userJs}
   var areaCircle = L.circle(map.getCenter(), {
      radius: ${mapAreaRadiusMeters(selectedRadiusKm)},
     color: '${mapAreaColor}',
     weight: 2,
     opacity: 0.82,
     dashArray: '6 8',
     fillColor: '${mapAreaColor}',
      fillOpacity: ${mapSearchStyle ? 0.14 : 0.10},
     interactive: false
  }).addTo(map);

  map.on('move', function() {
    areaCircle.setLatLng(map.getCenter());
  });

  var areaPoints = ${areaPoints};
  function distanceKm(a, b) {
    var earthRadiusKm = 6371;
    var lat1 = a.latitude * Math.PI / 180;
    var lat2 = b.latitude * Math.PI / 180;
    var deltaLat = (b.latitude - a.latitude) * Math.PI / 180;
    var deltaLng = (b.longitude - a.longitude) * Math.PI / 180;
    var haversine = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) *
      Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
    return 2 * earthRadiusKm * Math.asin(Math.sqrt(haversine));
  }
  function postAreaCount() {
    var center = map.getCenter();
    var radiusKm = areaCircle.getRadius() / 1000;
    var count = areaPoints.filter(function(point) {
      return distanceKm(
        { latitude: center.lat, longitude: center.lng },
        point
      ) <= radiusKm;
    }).length;
    window.parent.postMessage({
      type: 'mapAreaCount',
      count: count,
      latitude: center.lat,
      longitude: center.lng,
      radiusKm: radiusKm
    }, '*');
  }

  window.addEventListener('message', function(event) {
    var data = event.data;
    if (data && data.channel === '${channel}' && data.type === 'og-map-view-mode') {
      window.__setMapViewMode && window.__setMapViewMode(data.mode);
      return;
    }
    if (!data || data.type !== 'mapAreaRadius') return;
    var radiusKm = Number(data.radiusKm);
    if (!isFinite(radiusKm) || radiusKm <= 0) return;
    areaCircle.setRadius(radiusKm * 1000);
    postAreaCount();
    if (data.fit) {
      map.fitBounds(areaCircle.getBounds(), { padding: [34, 34], maxZoom: 15, animate: true });
    }
  });

  function currentBounds() {
    var b = map.getBounds();
    var c = map.getCenter();
    return {
      north: b.getNorth(), south: b.getSouth(),
      east: b.getEast(), west: b.getWest(),
      centerLat: c.lat, centerLng: c.lng
    };
  }

  function postBounds() {
    window.parent.postMessage({ type: 'mapBounds', bounds: currentBounds() }, '*');
  }

  map.on('moveend zoomend', function() {
    postBounds();
    postAreaCount();
  });

  // Emit the initial bounds once the map has settled.
  map.whenReady(function() {
    setTimeout(function() {
      postBounds();
      postAreaCount();
    }, 0);
  });
</script>
</body></html>`;
}

export function ExploreMapView({
  properties = [],
  colors,
  onSelect,
  selectedId,
  userLat,
  userLng,
  centerLat,
  centerLng,
  fullScreen,
  initialRadiusKm,
  onApplyArea,
  compactPreview = false,
}: Props) {
  const [areaRadiusKm, setAreaRadiusKm] = useState(() =>
    normalizeMapAreaRange(initialRadiusKm ?? (fullScreen ? MAP_AREA_MAX_KM : MAP_AREA_DEFAULT_KM)),
  );
  const [areaPropertyCount, setAreaPropertyCount] = useState(0);
  const [areaCenter, setAreaCenter] = useState(() => ({
    latitude: centerLat ?? userLat ?? DEFAULT_EXPLORE_MAP_CENTER.latitude,
    longitude: centerLng ?? userLng ?? DEFAULT_EXPLORE_MAP_CENTER.longitude,
  }));
  const [mapMode, setMapMode] = useState<MapViewMode>('map');
  const channel = useMemo(() => `og-explore-map-${Math.random().toString(36).slice(2)}`, []);
  const iframeRef = React.useRef<any>(null);
  const mapGlass = colors?.mapGlass ?? 'rgba(255, 253, 247, 0.92)';
  const mapGlassBorder = colors?.mapGlassBorder ?? 'rgba(0, 31, 63, 0.88)';
  const html = useMemo(
    () => buildExploreHtml(
      properties,
      selectedId,
      userLat,
      userLng,
      centerLat,
      centerLng,
      channel,
      mapGlass,
      mapGlassBorder,
      colors ?? brandColors.light,
      compactPreview,
      Boolean(fullScreen),
      initialRadiusKm,
    ),
    [properties, selectedId, userLat, userLng, centerLat, centerLng, channel, mapGlass, mapGlassBorder, colors, compactPreview, fullScreen, initialRadiusKm],
  );
  const [blobUrl, setBlobUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof URL.createObjectURL !== 'function') return;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [html]);

  // Listen for postMessage from iframe on web
  React.useEffect(() => {
    const handler = (e: MessageEvent) => {
      const data = e.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'mapSelect') {
        onSelect(data.id);
      } else if (data.type === 'mapAreaCount' && Number.isFinite(data.count)) {
        setAreaPropertyCount(Math.max(0, Math.round(data.count)));
        if (Number.isFinite(data.latitude) && Number.isFinite(data.longitude)) {
          setAreaCenter({ latitude: data.latitude, longitude: data.longitude });
        }
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onSelect]);

  const syncAreaRadius = React.useCallback((radiusKm: number, fit = false) => {
    const message = createMapAreaRadiusMessage(radiusKm, fit);
    if (message) iframeRef.current?.contentWindow?.postMessage(message, '*');
  }, []);
  const sendMapMode = React.useCallback((mode: MapViewMode) => {
    setMapViewModeForFrame(iframeRef.current?.contentWindow, channel, mode);
  }, [channel]);

  React.useEffect(() => {
    syncAreaRadius(areaRadiusKm, false);
  }, [areaRadiusKm, syncAreaRadius]);

  return (
    <View style={[s.container, compactPreview && s.compactPreview, fullScreen && s.fullScreenContainer, { borderColor: colors?.border ?? '#001F3F' }]}>
      {/* @ts-ignore */}
      <iframe
        ref={iframeRef}
        src={blobUrl ?? 'about:blank'}
        style={{ width: '100%', height: '100%', border: 'none' } as any}
        title="Properties Map"
        sandbox="allow-scripts allow-same-origin"
        onLoad={() => {
          syncAreaRadius(areaRadiusKm);
          sendMapMode(mapMode);
        }}
      />
      {!compactPreview && <MapViewModeControl
        mode={mapMode}
        top={fullScreen ? 66 : 100}
        left={fullScreen ? 60 : 12}
        right={fullScreen ? 18 : undefined}
        horizontal={Boolean(fullScreen)}
        variant={fullScreen ? 'mapSearch' : 'default'}
        onChange={(mode) => {
          setMapMode(mode);
          sendMapMode(mode);
        }}
      />}
       {!compactPreview && <View style={s.rangeOverlay}>
        <MapAreaRange
          value={areaRadiusKm}
          fullScreen={Boolean(fullScreen)}
          onChange={setAreaRadiusKm}
          onChangeEnd={(value) => syncAreaRadius(value, true)}
          onApply={fullScreen && onApplyArea ? () => onApplyArea({
            lat: areaCenter.latitude,
            lng: areaCenter.longitude,
            radiusKm: areaRadiusKm,
          }) : undefined}
          resultCount={areaPropertyCount}
          colors={{
            card: fullScreen
              ? colors?.marketplaceSurface ?? colors?.mapGlass ?? 'rgba(255, 253, 247, 0.92)'
              : colors?.mapGlass ?? 'rgba(255, 253, 247, 0.92)',
            border: fullScreen
              ? colors?.marketplaceBorder ?? colors?.mapGlassBorder ?? 'rgba(0, 31, 63, 0.18)'
              : colors?.mapGlassBorder ?? 'rgba(0, 31, 63, 0.18)',
            foreground: fullScreen
              ? colors?.marketplaceNavy ?? colors?.foreground ?? '#001F3F'
              : colors?.foreground ?? '#001F3F',
            mutedForeground: fullScreen
              ? colors?.marketplaceMuted ?? colors?.mutedForeground ?? '#65788F'
              : colors?.mutedForeground ?? '#001F3F',
            actionForeground: fullScreen
              ? colors?.marketplaceSurface ?? colors?.actionForeground ?? '#FFFDF7'
              : colors?.actionForeground ?? '#FFFDF7',
            marketplaceBlue: colors?.marketplaceBlue,
            marketplaceGold: colors?.marketplaceGold,
            marketplaceLightBlue: colors?.marketplaceLightBlue,
            marketplaceNavy: colors?.marketplaceNavy,
            marketplaceSurface: colors?.marketplaceSurface,
         }}
        />
       </View>}
        {!fullScreen && !compactPreview && (
        <View
          pointerEvents="none"
           style={[s.mapContextBadge, { backgroundColor: colors?.card ?? '#FFFDF7', borderColor: colors?.border ?? '#001F3F' }]}
        >
          <FontAwesome5 name="map-marked-alt" size={16} color="#001F3F" />
          <View>
            <Text style={[s.mapContextKicker, { color: colors?.action ?? brandColors.light.action }]}>LIVE LISTINGS</Text>
            <Text style={[s.mapContextTitle, { color: '#001F3F' }]}>Explore the area</Text>
          </View>
        </View>
      )}
        {!fullScreen && !compactPreview && <View style={[s.countBadge, {
        backgroundColor: colors?.card ?? '#FFFDF7',
        borderColor: colors?.border ?? '#001F3F',
      }]} pointerEvents="none">
        <View style={[s.countDot, { backgroundColor: MAP_AREA_COLOR }]} />
        <Text style={[s.countText, { color: colors?.foreground ?? '#001F3F' }]}>
          {areaPropertyCount} on map
        </Text>
       </View>}
      {properties.filter((property) => property.lat && property.lng).length === 0 && (
        <View pointerEvents="none" style={s.mapEmpty}>
          <View style={[s.mapEmptyCard, { backgroundColor: colors?.card ?? '#FFFDF7' }]}>
            <Feather name="map-pin" size={18} color={colors?.primary ?? brandColors.light.primary} />
        <Text style={[s.mapEmptyTitle, { color: colors?.foreground ?? '#001F3F' }]}>No listings in this area</Text>
            <Text style={[s.mapEmptyText, { color: colors?.mutedForeground ?? '#001F3F' }]}>Move the map or expand the range to explore more.</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    height: 420,
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 20,
  } as any,
  compactPreview: {
    height: 154,
    marginBottom: 0,
    borderRadius: 14,
  } as any,
  fullScreenContainer: {
    flex: 1,
    height: undefined,
    marginBottom: 0,
    borderRadius: 0,
  } as any,
  rangeOverlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
  },
  countBadge: {
    position: 'absolute',
    top: 58,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 8,
    shadowColor: '#001F3F',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  countDot: { width: 7, height: 7, borderRadius: 4 },
  countText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  mapContextBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 8,
    shadowColor: '#001F3F',
    shadowOpacity: 0.13,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  mapContextKicker: { fontSize: 8, fontWeight: '800', letterSpacing: 1.1, marginBottom: 2 },
  mapContextTitle: { fontSize: 11, fontWeight: '700' },
  mapEmpty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  mapEmptyCard: { alignItems: 'center', borderRadius: 15, paddingHorizontal: 18, paddingVertical: 14, shadowColor: '#001F3F', shadowOpacity: 0.14, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  mapEmptyTitle: { fontSize: 13, fontWeight: '800', marginTop: 7 },
  mapEmptyText: { fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 4 },
});
