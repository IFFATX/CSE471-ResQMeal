// Food safety check before a volunteer accepts a delivery (Member-4)
//
// Based on the standard food safety "2-hour rule": perishable food should not stay
// at room temperature for more than 2 hours. Food kept hot (above 60°C) or
// refrigerated (below 5°C) stays safe while it's stored; its 2-hour clock starts
// when it leaves storage at pickup.

import { getRoute, isPoint, travelMinutes, vehicleLabel } from "./routing.js";

// For each food group:
//   roomHours - how long it can stay at room temperature
//   hotHours  - how long it can be kept hot after cooking (null = not kept hot)
//   coldHours - how long it keeps in the fridge after cooking
export const FOOD_RULES = {
  cooked: { label: "Cooked meal", roomHours: 2, hotHours: 4, coldHours: 72 },
  dairy: {
    label: "Dairy or milk sweets",
    roomHours: 2,
    hotHours: null,
    coldHours: 72,
  },
  cutFruit: {
    label: "Cut fruit or salad",
    roomHours: 2,
    hotHours: null,
    coldHours: 24,
  },
  bakery: {
    label: "Bakery or bread",
    roomHours: 24,
    hotHours: null,
    coldHours: 72,
  },
  produce: {
    label: "Raw fruit or vegetables",
    roomHours: 48,
    hotHours: null,
    coldHours: 120,
  },
  packaged: {
    label: "Packaged or dry food",
    roomHours: 168,
    hotHours: null,
    coldHours: 168,
  },
};

export const STORAGE_OPTIONS = {
  room: "Room temperature",
  hot: "Kept hot (above 60°C)",
  cold: "Refrigerated (below 5°C)",
};

// Less than this many minutes of safe time left on arrival shows a caution
const CAUTION_MINUTES = 30;

// Time at the donor's place to collect the food
const HANDLING_MINUTES = 10;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// "45 minutes", "3 hours", "2 days"
const duration = (minutes) => {
  const m = Math.abs(Math.round(minutes));
  if (m < 120) return `${m} minute${m === 1 ? "" : "s"}`;
  if (m < 48 * 60) return `${Math.round(m / 60)} hours`;
  return `${Math.round(m / (24 * 60))} days`;
};

// Work out the food group from the listing's category, then its name.
// Anything unknown is treated as a cooked meal, the strictest rule.
export const foodGroup = (category = "", name = "") => {
  const groupFrom = (text) => {
    const t = String(text || "").toLowerCase();
    if (!t.trim()) return null;
    if (/packag|sealed|canned|dry food|biscuit|chips|snack/.test(t))
      return "packaged";
    if (/dairy|milk|yogurt|doi|mishti|sweet|payesh|kheer|cream|cheese/.test(t))
      return "dairy";
    if (/cut fruit|salad/.test(t)) return "cutFruit";
    if (/bak|bread|bun|pastry|donut|doughnut|cookie|cake/.test(t))
      return "bakery";
    if (
      /cook|meal|rice|biryani|khichuri|curry|meat|chicken|beef|fish|dal|polao|tehari/.test(
        t,
      )
    )
      return "cooked";
    if (/produce|raw|vegetable|fruit/.test(t)) return "produce";
    return null;
  };

  return groupFrom(category) || groupFrom(name) || "cooked";
};

// Check whether the food will still be safe when it reaches the NGO.
//   group     - a key of FOOD_RULES
//   storage   - "room", "hot" or "cold"
//   cookedAt  - when the food was cooked or prepared
//   pickupAt  - when the volunteer reaches the donor
//   arrivalAt - when the volunteer reaches the NGO
export const checkFoodSafety = ({
  group,
  storage,
  cookedAt,
  pickupAt,
  arrivalAt,
}) => {
  const rule = FOOD_RULES[group] || FOOD_RULES.cooked;
  const groupKey = FOOD_RULES[group] ? group : "cooked";
  const storageKey = STORAGE_OPTIONS[storage] ? storage : "room";

  const cooked = new Date(cookedAt);
  const pickup = new Date(pickupAt);
  const arrival = new Date(arrivalAt);

  if ([cooked, pickup, arrival].some((d) => Number.isNaN(d.getTime()))) {
    return {
      level: "unknown",
      message: "Not enough information to check food safety.",
    };
  }

  const storedHours =
    storageKey === "hot"
      ? rule.hotHours
      : storageKey === "cold"
        ? rule.coldHours
        : null;

  let safeUntil;

  if (storedHours) {
    // Safe while stored; the room-temperature clock starts at pickup,
    // but never beyond how long the food keeps in storage
    const storageEnds = cooked.getTime() + storedHours * HOUR;
    const roomEnds = pickup.getTime() + rule.roomHours * HOUR;
    safeUntil = new Date(Math.min(storageEnds, roomEnds));
  } else {
    // At room temperature since it was cooked
    safeUntil = new Date(cooked.getTime() + rule.roomHours * HOUR);
  }

  const marginMinutes = Math.round(
    (safeUntil.getTime() - arrival.getTime()) / MINUTE,
  );

  let level = "safe";
  let message = `Safe: about ${duration(marginMinutes)} of safe time left when it arrives.`;

  if (marginMinutes < 0) {
    level = "risky";
    message = `Risky: the food would arrive about ${duration(marginMinutes)} after its safe time ends.`;
  } else if (marginMinutes < CAUTION_MINUTES) {
    level = "caution";
    message = `Caution: only about ${duration(marginMinutes)} of safe time left when it arrives. Go straight there.`;
  }

  return {
    level,
    message,
    foodGroup: groupKey,
    foodGroupLabel: rule.label,
    storage: storageKey,
    storageLabel: STORAGE_OPTIONS[storageKey],
    cookedAt: cooked,
    safeUntil,
    pickupAt: pickup,
    arrivalAt: arrival,
    marginMinutes,
  };
};

// Results are kept for a minute, so the volunteer page's refresh doesn't
// ask the route service again every few seconds
const safetyCache = new Map();
const CACHE_MS = 60 * 1000;

// Safety check for one open delivery request.
//   delivery    - the Delivery (foodCategory, foodName, cookedAt, storageCondition)
//   points      - { pickup, dropoff } map points of the addresses
//   startPoint  - where the volunteer is now (or the middle of their service area)
//   vehicleType - the volunteer's vehicle (Cycle, Bike, Van, Others) from their profile
export const checkDeliverySafety = async (
  delivery,
  points,
  startPoint,
  vehicleType,
) => {
  const start = isPoint(startPoint)
    ? `${startPoint.lat.toFixed(3)},${startPoint.lng.toFixed(3)}`
    : "none";
  const key = `${delivery._id}:${start}:${isPoint(points.pickup)}:${isPoint(points.dropoff)}:${vehicleType || "-"}`;
  const cached = safetyCache.get(key);

  if (cached && Date.now() - cached.time < CACHE_MS) return cached.result;

  const group = foodGroup(delivery.foodCategory, delivery.foodName);
  const storage = delivery.storageCondition;
  const cookedAt = delivery.cookedAt || delivery.createdAt;
  const now = Date.now();

  // Real travel time: volunteer → donor → NGO, on the real road route, at the speed of the volunteer's vehicle
  let travel = null;

  if (isPoint(startPoint) && isPoint(points.pickup)) {
    const stops = isPoint(points.dropoff)
      ? [startPoint, points.pickup, points.dropoff]
      : [startPoint, points.pickup];
    travel = await getRoute(stops);
  }

  let result;

  if (travel) {
    const toPickup = travelMinutes(travel.legKm[0], vehicleType);
    const toDropoff = travel.legKm[1]
      ? travelMinutes(travel.legKm[1], vehicleType)
      : 0;
    const pickupAt = new Date(now + toPickup * MINUTE);
    const arrivalAt = new Date(
      pickupAt.getTime() + (HANDLING_MINUTES + toDropoff) * MINUTE,
    );

    result = {
      ...checkFoodSafety({ group, storage, cookedAt, pickupAt, arrivalAt }),
      travelMinutes: Math.round(toPickup + HANDLING_MINUTES + toDropoff),
      dropoffIncluded: travel.legs.length > 1,
      travelSource: travel.source,
    };
  } else {
    // Travel time unknown: still warn if the food is already past its safe time
    const nowCheck = checkFoodSafety({
      group,
      storage,
      cookedAt,
      pickupAt: now,
      arrivalAt: now,
    });

    result =
      nowCheck.level === "risky"
        ? {
            ...nowCheck,
            message: `Risky: this food's safe time ended about ${duration(nowCheck.marginMinutes)} ago.`,
          }
        : {
            ...nowCheck,
            level: "unknown",
            message:
              "Couldn't work out the travel time. Check with the donor how fresh the food is.",
          };

    result.travelMinutes = null;
  }

  result.vehicle = vehicleType || null;
  result.vehicleLabel = vehicleLabel(vehicleType);

  safetyCache.set(key, { time: now, result });
  return result;
};
