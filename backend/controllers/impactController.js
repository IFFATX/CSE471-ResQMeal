import mongoose from "mongoose";
import FoodListing from "../models/FoodListing.js";

const KG_PER_MEAL = 0.4; // estimated weight of one meal
const CO2_PER_KG_FOOD = 2.5; // estimated kg CO2 avoided per kg of food rescued
// Teammates' features may use "Completed" and "servingsCount", so both styles are counted
const DELIVERED = ["delivered", "Completed"];
const MEALS = { $ifNull: ["$servings", { $ifNull: ["$servingsCount", 0] }] };
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const round1 = (n) => Math.round(n * 10) / 10;
const displayName = (u) => u?.name || u?.fullName || u?.organizationName || u?.email || "Unknown user";
const rankBadge = (rank) => (rank === 1 ? "Gold" : rank === 2 ? "Silver" : rank === 3 ? "Bronze" : "Rising Star");

const DONOR_BADGES = [
  { name: "First Donation", target: 1, unit: "listings" },
  { name: "100 Meals Donated", target: 100, unit: "meals" },
  { name: "500 Meals Donated", target: 500, unit: "meals" },
  { name: "1,000 Meals Hero", target: 1000, unit: "meals" },
];
const VOLUNTEER_BADGES = [
  { name: "First Delivery", target: 1, unit: "deliveries" },
  { name: "10 Deliveries", target: 10, unit: "deliveries" },
  { name: "50 Deliveries", target: 50, unit: "deliveries" },
  { name: "100 Deliveries Hero", target: 100, unit: "deliveries" },
];

// API 5: GET /api/impact/overview  -> meals saved, kg rescued, CO2 avoided, members
export const getImpactOverview = async (req, res) => {
  try {
    const [saved] = await FoodListing.aggregate([
      { $match: { status: { $in: DELIVERED } } },
      { $group: { _id: null, meals: { $sum: MEALS }, deliveries: { $sum: 1 } } },
    ]);
    const [donated] = await FoodListing.aggregate([
      { $group: { _id: null, meals: { $sum: MEALS }, listings: { $sum: 1 } } },
    ]);
    const activeMembers = await mongoose.model("User").countDocuments();

    const mealsSaved = saved?.meals || 0;
    const foodRescuedKg = mealsSaved * KG_PER_MEAL;

    res.status(200).json({
      mealsSaved,
      foodRescuedKg: round1(foodRescuedKg),
      co2AvoidedKg: round1(foodRescuedKg * CO2_PER_KG_FOOD),
      activeMembers,
      completedDeliveries: saved?.deliveries || 0,
      totalListings: donated?.listings || 0,
      totalMealsDonated: donated?.meals || 0,
      assumptions: { kgPerMeal: KG_PER_MEAL, co2KgPerKgFood: CO2_PER_KG_FOOD },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 6: GET /api/impact/trends?months=6  -> meals donated per month (for the chart)
export const getDonationTrends = async (req, res) => {
  try {
    const months = Math.min(Math.max(parseInt(req.query.months) || 6, 1), 12);
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);

    const rows = await FoodListing.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: {
            year: { $year: { date: "$createdAt", timezone: "Asia/Dhaka" } },
            month: { $month: { date: "$createdAt", timezone: "Asia/Dhaka" } },
          },
          mealsDonated: { $sum: MEALS },
          listings: { $sum: 1 },
        },
      },
    ]);

    const trends = [];
    for (let i = 0; i < months; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth() + i, 1);
      const row = rows.find((r) => r._id.year === d.getFullYear() && r._id.month === d.getMonth() + 1);
      trends.push({
        month: MONTH_NAMES[d.getMonth()],
        year: d.getFullYear(),
        mealsDonated: row?.mealsDonated || 0,
        listings: row?.listings || 0,
      });
    }

    res.status(200).json({ months, trends });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 7: GET /api/impact/leaderboard?type=donor|volunteer&limit=5  -> top users with badges
export const getLeaderboard = async (req, res) => {
  try {
    const type = String(req.query.type || "donor").toLowerCase();
    if (!["donor", "volunteer"].includes(type)) {
      return res.status(400).json({ message: "type must be 'donor' or 'volunteer'" });
    }
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 5, 1), 20);

    const match = { status: { $in: DELIVERED } };
    if (type === "volunteer") match.volunteer = { $ne: null };

    const rows = await FoodListing.aggregate([
      { $match: match },
      {
        $group: {
          _id: type === "donor" ? "$donor" : "$volunteer",
          meals: { $sum: MEALS },
          deliveries: { $sum: 1 },
        },
      },
      { $sort: type === "donor" ? { meals: -1 } : { deliveries: -1, meals: -1 } },
      { $limit: limit },
    ]);

    const users = await mongoose
      .model("User")
      .find({ _id: { $in: rows.map((r) => r._id) } })
      .select("-password");

    const leaderboard = rows.map((row, index) => {
      const user = users.find((u) => u._id.equals(row._id));
      return {
        rank: index + 1,
        userId: row._id,
        name: displayName(user),
        ...(type === "donor" ? { mealsDonated: row.meals } : { deliveries: row.deliveries }),
        badge: rankBadge(index + 1),
      };
    });

    res.status(200).json({ type, count: leaderboard.length, leaderboard });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 8: GET /api/impact/my-badges  -> achievement badges of the logged-in donor/volunteer
export const getMyBadges = async (req, res) => {
  try {
    const role = String(req.user.role || "").toLowerCase();
    let stats;
    let badgeList;

    if (role === "donor") {
      const [row] = await FoodListing.aggregate([
        { $match: { donor: req.user._id } },
        { $group: { _id: null, meals: { $sum: MEALS }, listings: { $sum: 1 } } },
      ]);
      stats = { listings: row?.listings || 0, meals: row?.meals || 0 };
      badgeList = DONOR_BADGES;
    } else if (role === "volunteer") {
      const deliveries = await FoodListing.countDocuments({ volunteer: req.user._id, status: { $in: DELIVERED } });
      stats = { deliveries };
      badgeList = VOLUNTEER_BADGES;
    } else {
      return res.status(200).json({ role, message: "Badges are only for donors and volunteers", badges: [] });
    }

    const badges = badgeList.map((b) => {
      const current = stats[b.unit] || 0;
      return {
        name: b.name,
        target: `${b.target} ${b.unit}`,
        current,
        earned: current >= b.target,
        progress: Math.min(100, Math.round((current / b.target) * 100)),
      };
    });

    res.status(200).json({
      name: displayName(req.user),
      role,
      stats,
      earnedCount: badges.filter((b) => b.earned).length,
      badges,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
