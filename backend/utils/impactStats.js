import FoodListing from "../models/FoodListing.js";

// Shared numbers for the monthly report and the certificates (Module 3b)
export const KG_PER_MEAL = 0.4; // estimated weight of one meal
export const CO2_PER_KG_FOOD = 2.5; // estimated kg CO2 avoided per kg of food rescued

// Teammates' features may use "Completed" and "servingsCount", so both styles are counted
const DELIVERED = ["delivered", "Completed"];
const MEALS = { $ifNull: ["$servings", { $ifNull: ["$servingsCount", 0] }] };
const DELIVERY_DATE = { $ifNull: ["$deliveredAt", "$updatedAt"] };

const round1 = (n) => Math.round(n * 10) / 10;

// Milestones that give a certificate (same as the achievement badges)
export const MILESTONES = {
  donor: [
    { id: "first-donation", name: "First Donation", target: 1, unit: "listings" },
    { id: "meals-100", name: "100 Meals Donated", target: 100, unit: "meals" },
    { id: "meals-500", name: "500 Meals Donated", target: 500, unit: "meals" },
    { id: "meals-1000", name: "1,000 Meals Hero", target: 1000, unit: "meals" },
  ],
  volunteer: [
    { id: "first-delivery", name: "First Delivery", target: 1, unit: "deliveries" },
    { id: "deliveries-10", name: "10 Deliveries", target: 10, unit: "deliveries" },
    { id: "deliveries-50", name: "50 Deliveries", target: 50, unit: "deliveries" },
    { id: "deliveries-100", name: "100 Deliveries Hero", target: 100, unit: "deliveries" },
  ],
};

// "2026-11" -> { start, end, label: "November 2026" } (Bangladesh time, UTC+6)
export const monthRange = (monthText) => {
  const [year, month] = monthText.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1) - 6 * 60 * 60 * 1000);
  const end = new Date(Date.UTC(year, month, 1) - 6 * 60 * 60 * 1000);
  const label = new Date(Date.UTC(year, month - 1, 15)).toLocaleString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return { start, end, label };
};

// The month before today, e.g. "2026-11" (Bangladesh time)
export const previousMonth = () => {
  const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

const sumMeals = async (match) => {
  const [row] = await FoodListing.aggregate([
    { $match: match },
    { $group: { _id: null, meals: { $sum: MEALS }, count: { $sum: 1 } } },
  ]);
  return { meals: row?.meals || 0, count: row?.count || 0 };
};

const deliveredInRange = (start, end) => ({
  status: { $in: DELIVERED },
  $expr: { $and: [{ $gte: [DELIVERY_DATE, start] }, { $lt: [DELIVERY_DATE, end] }] },
});

// Lifetime totals used by badges and certificates
export const getLifetimeStats = async (user) => {
  const role = String(user.role || "").toLowerCase();

  if (role === "donor") {
    const posted = await sumMeals({ donor: user._id });
    return { listings: posted.count, meals: posted.meals };
  }
  if (role === "volunteer") {
    const deliveries = await FoodListing.countDocuments({ volunteer: user._id, status: { $in: DELIVERED } });
    return { deliveries };
  }
  return {};
};

// Earned / not earned milestones of a user
export const getMilestones = async (user) => {
  const role = String(user.role || "").toLowerCase();
  const list = MILESTONES[role] || [];
  const stats = await getLifetimeStats(user);

  return list.map((m) => ({
    ...m,
    current: stats[m.unit] || 0,
    earned: (stats[m.unit] || 0) >= m.target,
  }));
};

// Everything that goes into one user's monthly report
export const getMonthlyReportData = async (user, monthText) => {
  const { start, end, label } = monthRange(monthText);
  const role = String(user.role || "").toLowerCase();

  // Community numbers for the month
  const communitySaved = await sumMeals(deliveredInRange(start, end));
  const communityPosted = await sumMeals({ createdAt: { $gte: start, $lt: end } });
  const kg = communitySaved.meals * KG_PER_MEAL;

  const community = {
    mealsSaved: communitySaved.meals,
    deliveries: communitySaved.count,
    foodRescuedKg: round1(kg),
    co2AvoidedKg: round1(kg * CO2_PER_KG_FOOD),
    listingsPosted: communityPosted.count,
    mealsPosted: communityPosted.meals,
  };

  // The user's own numbers for the month
  let personal = [];
  if (role === "donor") {
    const posted = await sumMeals({ donor: user._id, createdAt: { $gte: start, $lt: end } });
    const delivered = await sumMeals({ donor: user._id, ...deliveredInRange(start, end) });
    personal = [
      ["Listings posted", posted.count],
      ["Meals donated", posted.meals],
      ["Meals delivered to people", delivered.meals],
      ["Food rescued (kg)", round1(delivered.meals * KG_PER_MEAL)],
      ["CO2 avoided (kg)", round1(delivered.meals * KG_PER_MEAL * CO2_PER_KG_FOOD)],
    ];
  } else if (role === "volunteer") {
    const delivered = await sumMeals({ volunteer: user._id, ...deliveredInRange(start, end) });
    personal = [
      ["Deliveries completed", delivered.count],
      ["Meals delivered", delivered.meals],
      ["Food carried (kg)", round1(delivered.meals * KG_PER_MEAL)],
    ];
  }

  const milestones = await getMilestones(user);

  return { user, role, monthText, label, community, personal, milestones };
};
