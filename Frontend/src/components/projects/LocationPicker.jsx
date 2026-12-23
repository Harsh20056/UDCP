import { MapContainer, TileLayer, CircleMarker, useMapEvents } from 'react-leaflet';
import { MAP_CONFIG } from '../../config/constants.js';

function ClickHandler({ onPick }) {
  useMapEvents({
    click: ({ latlng }) => {
      const { lat, lng } = latlng.wrap();
      onPick(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    },
  });
  return null;
}

/** Small map for choosing a project's location by clicking on it. */
export default function LocationPicker({ lat, lng, onPick }) {
  const hasLocation = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  return (
    // z-0 keeps Leaflet's layers below the page's menus
    <div className="relative z-0 h-64 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
      <MapContainer
        center={hasLocation ? [lat, lng] : MAP_CONFIG.CENTER}
        zoom={hasLocation ? 15 : MAP_CONFIG.ZOOM}
        scrollWheelZoom={false}
        className="w-full h-full"
      >
        <TileLayer attribution={MAP_CONFIG.TILE_ATTRIBUTION} url={MAP_CONFIG.TILE_URL} />
        <ClickHandler onPick={onPick} />
        {hasLocation && (
          <CircleMarker
            center={[lat, lng]}
            radius={10}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#0B4F8A', fillOpacity: 0.9 }}
          />
        )}
      </MapContainer>
    </div>
  );
}
