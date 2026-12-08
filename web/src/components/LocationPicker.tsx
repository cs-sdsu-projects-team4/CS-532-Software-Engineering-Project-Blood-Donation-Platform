import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// A tiny CSS pin avoids Leaflet's default marker-image path breaking under Vite.
const pinIcon = L.divIcon({
  className: "",
  html: '<div style="width:18px;height:18px;border-radius:9999px;background:#c81e1e;border:2px solid white;box-shadow:0 0 0 1px rgba(0,0,0,.35)"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

// Default view: Tbilisi, Georgia.
const DEFAULT_CENTER: [number, number] = [41.7151, 44.8271];

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

/** A click-to-pick map (OpenStreetMap tiles) that reports the chosen lat/lng. */
export default function LocationPicker({
  lat,
  lng,
  onChange,
}: {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
}) {
  const hasPoint = lat != null && lng != null;
  const center: [number, number] = hasPoint ? [lat, lng] : DEFAULT_CENTER;

  return (
    <div className="border-input isolate h-64 w-full overflow-hidden rounded-md border">
      <MapContainer
        center={center}
        zoom={hasPoint ? 13 : 11}
        scrollWheelZoom
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onPick={onChange} />
        {hasPoint && <Marker position={[lat, lng]} icon={pinIcon} />}
      </MapContainer>
    </div>
  );
}
