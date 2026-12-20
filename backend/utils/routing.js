// Coordinates and travel time for the delivery features (Member-4)
//
// Uses two free OpenStreetMap services (no API key needed):
//   Nominatim - turns an address into coordinates
//   OSRM      - gives the driving route and travel time
// If they can't be reached, it falls back to a straight-line estimate,
// so the app keeps working offline.

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const OSRM_URL = "https://router.project-osrm.org/route/v1/driving";

// OSRM assumes clear roads; Dhaka traffic is slower, so add 50%
const TRAFFIC_FACTOR = 1.5;

// For the offline estimate: roads are about 30% longer than a straight line,
// and city traffic averages about 15 km/h
const ROAD_FACTOR = 1.3;
const CITY_SPEED_KMH = 15;

// Typical average speed in Dhaka city traffic for each vehicle type in the
// volunteer profile (km/h). Travel time = real road distance ÷ this speed.
export const VEHICLE_SPEEDS_KMH = {
  Van: 15,
  Bike: 20,
  Cycle: 10,
  Others: 6,
};

// Used when the volunteer's vehicle isn't known
const DEFAULT_SPEED_KMH = 15;

// Travel time in minutes for a road distance, for the volunteer's vehicle
export const travelMinutes = (km, vehicleType) => {
  const speed = VEHICLE_SPEEDS_KMH[vehicleType] || DEFAULT_SPEED_KMH;
  return (km / speed) * 60;
};

// "cycle", "bike", "van" or "other transport", for messages
export const vehicleLabel = (vehicleType) => {
  if (!vehicleType) return null;
  return vehicleType === "Others"
    ? "other transport"
    : vehicleType.toLowerCase();
};

const geocodeCache = new Map();

// Addresses that couldn't be found aren't looked up again for 2 minutes
const geocodeMisses = new Map();
const RETRY_AFTER_MS = 2 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchJson = async (url, ms = 6000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "ResQMeal student project (CSE471)" },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timer);
  }
};

export const isPoint = (point) => {
  return (
    Boolean(point) && Number.isFinite(point.lat) && Number.isFinite(point.lng)
  );
};

// Straight-line distance in km between two points
export const distanceKm = (a, b) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;

  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

// "House 12, Road 27, Dhanmondi, Dhaka" → tries the full address first,
// then "Road 27, Dhanmondi, Dhaka", then "Dhanmondi, Dhaka", then "Dhaka"
const addressVariants = (address) => {
  const parts = String(address)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const variants = [];
  for (let i = 0; i < parts.length; i += 1) {
    variants.push(parts.slice(i).join(", "));
  }

  return [...new Set(variants)];
};

// Address → { lat, lng }, or null if it can't be found
export const geocode = async (address) => {
  if (!address || !String(address).trim()) return null;

  const key = String(address).trim().toLowerCase();
  if (geocodeCache.has(key)) return geocodeCache.get(key);
  if (Date.now() - (geocodeMisses.get(key) || 0) < RETRY_AFTER_MS) return null;

  const variants = addressVariants(address);

  for (let i = 0; i < variants.length; i += 1) {
    // Nominatim allows about one request per second
    if (i > 0) await sleep(1100);

    try {
      const url = `${NOMINATIM_URL}?format=json&limit=1&countrycodes=bd&q=${encodeURIComponent(variants[i])}`;
      const results = await fetchJson(url);

      if (Array.isArray(results) && results.length) {
        const point = {
          lat: Number(results[0].lat),
          lng: Number(results[0].lon),
        };
        geocodeCache.set(key, point);
        return point;
      }
    } catch (error) {
      console.error("Geocode Error:", error.message);
      geocodeMisses.set(key, Date.now());
      return null;
    }
  }

  geocodeMisses.set(key, Date.now());
  return null;
};

// Driving route through a list of points, e.g. [volunteer, pickup, dropoff].
// Returns { minutes, km, legs: [minutes per leg], legKm: [km per leg], path, source }
// path is a list of [lat, lng] for drawing the route (only when withPath is true)
export const getRoute = async (points, { withPath = false } = {}) => {
  if (!Array.isArray(points) || points.length < 2 || !points.every(isPoint)) {
    return null;
  }

  try {
    const coords = points.map((p) => `${p.lng},${p.lat}`).join(";");
    const options = withPath
      ? "overview=full&geometries=geojson"
      : "overview=false";
    const data = await fetchJson(`${OSRM_URL}/${coords}?${options}`);

    if (data.code === "Ok" && data.routes?.length) {
      const route = data.routes[0];

      return {
        minutes: (route.duration / 60) * TRAFFIC_FACTOR,
        km: route.distance / 1000,
        legs: route.legs.map((leg) => (leg.duration / 60) * TRAFFIC_FACTOR),
        legKm: route.legs.map((leg) => leg.distance / 1000),
        path: withPath
          ? route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
          : null,
        source: "osrm",
      };
    }
  } catch (error) {
    console.error("Route Error:", error.message);
  }

  // Offline estimate from straight-line distance
  const legKm = points
    .slice(1)
    .map((p, i) => distanceKm(points[i], p) * ROAD_FACTOR);
  const legs = legKm.map((km) => (km / CITY_SPEED_KMH) * 60);

  return {
    minutes: legs.reduce((sum, m) => sum + m, 0),
    km: legKm.reduce((sum, km) => sum + km, 0),
    legs,
    legKm,
    path: withPath ? points.map((p) => [p.lat, p.lng]) : null,
    source: "estimate",
  };
};
