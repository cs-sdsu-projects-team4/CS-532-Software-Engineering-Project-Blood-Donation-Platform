import { MapContainer, Marker, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";

// Same CSS pin as the picker (avoids Leaflet's broken default marker under Vite).
const pinIcon = L.divIcon({
  className: "",
  html: '<div style="width:18px;height:18px;border-radius:9999px;background:#c81e1e;border:2px solid white;box-shadow:0 0 0 1px rgba(0,0,0,.35)"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

/** Read-only map showing a single point, with a "get directions" link. */
export default function LocationMap({ lat, lng }: { lat: number; lng: number }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <div className="border-input isolate h-56 w-full overflow-hidden rounded-md border">
        <MapContainer
          center={[lat, lng]}
          zoom={14}
          scrollWheelZoom={false}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={[lat, lng]} icon={pinIcon} />
        </MapContainer>
      </div>
      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
        target="_blank"
        rel="noreferrer"
        className="text-primary inline-flex items-center gap-1 text-sm hover:underline"
      >
        {t("map.directions")}
        <ExternalLink className="size-3.5" />
      </a>
    </div>
  );
}
