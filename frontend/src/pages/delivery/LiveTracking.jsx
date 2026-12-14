// Live tracking (Member-4): the donor and NGO follow the volunteer on a map,
// with the driving route and the estimated arrival time

import { useCallback, useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Clock, LocateFixed, MapPinned, Navigation } from "lucide-react";
import { deliveryApi, useAutoRefresh } from "./deliveryApi";
import {
  headingStyle,
  mutedStyle,
  secondaryButton,
  textStyle,
} from "./DeliveryParts";

const TRACK_EVERY_MS = 5000;
const STALE_AFTER_MS = 2 * 60 * 1000;
const DHAKA = [23.7808, 90.4071];

const COLORS = {
  volunteer: "#237A45",
  pickup: "#D97706",
  dropoff: "#2563EB",
};

// "16:35" or "16:35:20"
const clockTime = (value, withSeconds = false) => {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
  });
};

// The map (Leaflet with OpenStreetMap tiles)
function TrackingMap({ data }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const fittedFor = useRef("");

  // Create the map once
  useEffect(() => {
    const map = new L.Map(boxRef.current, { scrollWheelZoom: false }).setView(
      DHAKA,
      13,
    );

    new L.TileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    layerRef.current = new L.LayerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Redraw the route and markers on every update
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds = [];

    if (data.route?.path?.length > 1) {
      new L.Polyline(data.route.path, {
        color: COLORS.volunteer,
        weight: 5,
        opacity: 0.75,
      }).addTo(layer);
      bounds.push(...data.route.path);
    }

    const addMarker = (point, color, label, radius = 8) => {
      if (!point) return;
      new L.CircleMarker([point.lat, point.lng], {
        radius,
        color: "#FFFFFF",
        weight: 3,
        fillColor: color,
        fillOpacity: 1,
      })
        .bindTooltip(label)
        .addTo(layer);
      bounds.push([point.lat, point.lng]);
    };

    addMarker(data.pickup?.point, COLORS.pickup, "Pickup (donor)");
    addMarker(data.dropoff?.point, COLORS.dropoff, "Drop-off (NGO)");
    addMarker(data.volunteerLocation, COLORS.volunteer, "Volunteer", 10);

    // Zoom to fit when the map first has something to show, and when the volunteer heads somewhere new
    const fitKey = `${data.heading}-${Boolean(data.volunteerLocation)}-${Boolean(data.route)}`;

    if (bounds.length > 0 && fittedFor.current !== fitKey) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
      fittedFor.current = fitKey;
    }
  }, [data]);

  // In dark mode the map follows the theme: darker map tiles and controls
  return (
    <div
      ref={boxRef}
      className="isolate z-0 h-72 sm:h-80 w-full rounded-xl overflow-hidden
        dark:[&_.leaflet-tile-pane]:[filter:invert(1)_hue-rotate(180deg)_brightness(0.9)_contrast(0.9)]
        dark:[&_.leaflet-bar_a]:bg-[#202923]! dark:[&_.leaflet-bar_a]:text-[#E8E2D6]!
        dark:[&_.leaflet-bar_a]:border-[#3A4A3F]!
        dark:[&_.leaflet-control-attribution]:bg-[#202923]/80! dark:[&_.leaflet-control-attribution]:text-[#A8B3AA]!"
    />
  );
}

function Legend({ color, label }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="h-3 w-3 rounded-full ring-2 ring-white shadow"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}

// Location, route and arrival time for one delivery, refreshed every few seconds
function TrackingPanel({ deliveryId }) {
  const [tracking, setTracking] = useState(null);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await deliveryApi(`/${deliveryId}/track`);
      const data = response.data;
      const updatedAt = data?.volunteerLocation?.updatedAt;

      setTracking(data);
      setError("");
      setStale(
        Boolean(updatedAt) &&
          Date.now() - new Date(updatedAt).getTime() > STALE_AFTER_MS,
      );
    } catch (err) {
      setError(err.message);
    }
  }, [deliveryId]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  useAutoRefresh(load, TRACK_EVERY_MS);

  if (error && !tracking) {
    return <p className="text-sm text-red-600 dark:text-red-400">{error}</p>;
  }

  if (!tracking) {
    return <p className={`text-sm ${mutedStyle}`}>Loading the map...</p>;
  }

  if (!tracking.active) {
    return (
      <p className={`text-sm ${mutedStyle}`}>
        Tracking has ended for this delivery.
      </p>
    );
  }

  const { route, volunteerLocation, heading, pickup, dropoff } = tracking;
  const toPickup = heading === "pickup";
  const destination = toPickup ? pickup : dropoff;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span
          className={`flex items-center gap-1.5 font-semibold ${textStyle}`}
        >
          <Navigation size={16} aria-hidden="true" />
          {toPickup
            ? "On the way to the pickup (donor)"
            : "Food picked up, on the way to the NGO"}
        </span>

        {route && (
          <span className={`flex items-center gap-1.5 ${textStyle}`}>
            <Clock size={16} aria-hidden="true" />
            <span>
              Arrives in about <b>{route.minutes} min</b> (around{" "}
              {clockTime(route.eta)}) · {route.km} km
              {route.vehicleLabel && ` · by ${route.vehicleLabel}`}
              {route.source === "estimate" && " · rough estimate"}
            </span>
          </span>
        )}
      </div>

      {volunteerLocation ? (
        <p
          className={`text-xs ${stale ? "text-amber-700 dark:text-amber-400" : mutedStyle}`}
        >
          {stale
            ? `Last seen at ${clockTime(volunteerLocation.updatedAt)}. The volunteer may have closed the page or lost signal.`
            : `Location updated at ${clockTime(volunteerLocation.updatedAt, true)}`}
        </p>
      ) : (
        <p className={`text-sm ${mutedStyle}`}>
          Waiting for the volunteer's location. It appears once they open their
          Deliveries page with location turned on.
        </p>
      )}

      {!destination?.point && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          {destination?.address
            ? `${toPickup ? "The pickup" : "The drop-off"} address couldn't be found on the map, so the route and arrival time can't be shown.`
            : "No drop-off address was given, so the route and arrival time can't be shown."}
        </p>
      )}

      <TrackingMap data={tracking} />

      <div className={`flex flex-wrap gap-4 text-xs ${mutedStyle}`}>
        <Legend color={COLORS.volunteer} label="Volunteer" />
        <Legend color={COLORS.pickup} label="Pickup (donor)" />
        <Legend color={COLORS.dropoff} label="Drop-off (NGO)" />
      </div>
    </div>
  );
}

// "Track volunteer" button for a delivery card (donor and NGO pages)
export default function TrackVolunteer({ delivery }) {
  const [open, setOpen] = useState(false);

  if (!["assigned", "picked_up"].includes(delivery.status)) return null;

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={secondaryButton}
        aria-expanded={open}
      >
        <MapPinned size={16} aria-hidden="true" />
        {open ? "Hide map" : "Track volunteer"}
      </button>

      {open && <TrackingPanel deliveryId={delivery._id} />}
    </div>
  );
}

// Volunteer page: shows whether their location is being shared
export function LocationSharingNote({ sharing }) {
  if (!sharing || sharing.state === "off") return null;

  const sharingNow = sharing.state === "sharing";
  const starting = sharing.state === "starting";

  const color = sharingNow
    ? headingStyle
    : starting
      ? mutedStyle
      : "text-amber-700 dark:text-amber-400";

  return (
    <p className={`flex items-start gap-2 text-sm ${color}`}>
      <LocateFixed size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        {sharingNow &&
          `Sharing your live location with the donor and NGO (updated ${clockTime(sharing.lastSent, true)}). Keep this page open until the food is delivered.`}
        {starting &&
          "Turning on location sharing. Allow location access if the browser asks."}
        {!sharingNow && !starting && sharing.message}
      </span>
    </p>
  );
}
