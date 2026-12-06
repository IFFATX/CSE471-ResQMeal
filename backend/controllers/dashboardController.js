import User from "../models/User.js";
import Delivery from "../models/Delivery.js";

// API 01: GET COMMUNITY MEMBERS
export const getCommunityMembers = async (req, res) => {
  try {
    const totalMembers = await User.countDocuments({
      role: { $in: ["donor", "ngo", "volunteer"] },
    });

    return res.status(200).json({
      success: true,
      message: "Community members retrieved successfully.",
      data: {
        communityMembers: totalMembers,
      },
    });
  } catch (error) {
    console.error("Community Members Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve community members.",
    });
  }
};

// API 02: GET COMMUNITY IMPACT
export const getCommunityImpact = async (req, res) => {
  try {
    const impact = await Delivery.aggregate([
      {
        $match: {
          status: "delivered",
        },
      },
      {
        $group: {
          _id: null,
          mealsRescued: { $sum: "$servings" },
          foodRescuedKg: { $sum: "$quantityKg" },
          co2AvoidedKg: { $sum: "$co2AvoidedKg" },
        },
      },
    ]);

    const result = impact[0] || {
      mealsRescued: 0,
      foodRescuedKg: 0,
      co2AvoidedKg: 0,
    };

    return res.status(200).json({
      success: true,
      message: "Community impact retrieved successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Community Impact Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve community impact.",
    });
  }
};
