import Delivery from "../models/Delivery.js";
import User from "../models/User.js";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomInt } from "crypto";
import Claim from "../models/Claim.js";
import FoodListing from "../models/FoodListing.js";
import NgoProfile from "../models/NgoProfile.js";

// Generate a secure 6-digit OTP
const generateOTP = () => {
  return randomInt(100000, 1000000).toString();
};

// API 03: GET AVAILABLE DELIVERY REQUESTS
export const getAvailableRequests = async (req, res) => {
  try {
    const requests = await Delivery.find({
      status: "requested",
    })
      .populate("donor", "name phone")
      .populate("ngo", "name phone")
      .sort({ pickupDeadline: 1 });

    return res.status(200).json({
      success: true,
      message: "Available requests retrieved successfully.",
      totalRequests: requests.length,
      data: requests,
    });
  } catch (error) {
    console.error("Available Requests Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve available requests.",
    });
  }
};

// API 04: ACCEPT DELIVERY REQUEST
export const acceptDeliveryRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { volunteerId } = req.body;

    if (!id || !volunteerId) {
      return res.status(400).json({
        success: false,
        message: "Delivery ID and volunteer ID are required.",
      });
    }

    if (
      !mongoose.isValidObjectId(id) ||
      !mongoose.isValidObjectId(volunteerId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID or volunteer ID.",
      });
    }

    const volunteer = await User.findOne({
      _id: volunteerId,
      role: "volunteer",
    });

    if (!volunteer) {
      return res.status(404).json({
        success: false,
        message: "Volunteer not found.",
      });
    }

    // Atomic update prevents two volunteers accepting the same request
    const delivery = await Delivery.findOneAndUpdate(
      {
        _id: id,
        status: "requested",
        volunteer: null,
      },
      {
        $set: {
          volunteer: volunteerId,
          status: "assigned",
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!delivery) {
      return res.status(409).json({
        success: false,
        message: "Delivery request is unavailable or already accepted.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Delivery request accepted successfully.",
      data: delivery,
    });
  } catch (error) {
    console.error("Accept Delivery Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to accept delivery request.",
    });
  }
};

// API 05: VIEW ACTIVE DELIVERY
export const getActiveDelivery = async (req, res) => {
  try {
    const { volunteerId } = req.params;

    if (!mongoose.isValidObjectId(volunteerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid volunteer ID.",
      });
    }

    // Include deliveries awaiting pickup and already picked up
    const delivery = await Delivery.findOne({
      volunteer: volunteerId,
      status: { $in: ["assigned", "picked_up"] },
    })
      .populate("donor", "name phone")
      .populate("ngo", "name phone")
      .populate("volunteer", "name phone");

    if (!delivery) {
      return res.status(404).json({
        success: false,
        message: "No active delivery found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Active delivery retrieved successfully.",
      data: delivery,
    });
  } catch (error) {
    console.error("Active Delivery Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve active delivery.",
    });
  }
};

// HELPER: CHECK DELIVERY AND OTP TYPE
const getOtpField = (type) => {
  return type === "pickup" ? "pickupOtpHash" : "handoverOtpHash";
};

// API 06A: GENERATE DELIVERY OTP
// Development/testing endpoint
export const generateDeliveryOTP = async (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID.",
      });
    }

    if (!["pickup", "handover"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Type must be pickup or handover.",
      });
    }

    const delivery = await Delivery.findById(id);

    if (!delivery) {
      return res.status(404).json({
        success: false,
        message: "Delivery not found.",
      });
    }

    if (
      (type === "pickup" && delivery.status !== "assigned") ||
      (type === "handover" && delivery.status !== "picked_up")
    ) {
      return res.status(400).json({
        success: false,
        message: "Delivery is not ready for this OTP.",
      });
    }

    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 12);

    const otpField = getOtpField(type);

    delivery[otpField] = hashedOTP;

    await delivery.save();

    return res.status(200).json({
      success: true,
      message: `${type} OTP generated successfully.`,
      data: {
        otp,
      },
    });
  } catch (error) {
    console.error("OTP Generation Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to generate OTP.",
    });
  }
};

// API 06: VERIFY DELIVERY OTP
export const verifyDeliveryOTP = async (req, res) => {
  try {
    const { id } = req.params;
    const { otp, type } = req.body;

    if (!id || !otp || !type) {
      return res.status(400).json({
        success: false,
        message: "Delivery ID, OTP and type are required.",
      });
    }

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID.",
      });
    }

    if (!["pickup", "handover"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Type must be pickup or handover.",
      });
    }

    if (!/^\d{6}$/.test(String(otp))) {
      return res.status(400).json({
        success: false,
        message: "OTP must contain exactly 6 digits.",
      });
    }

    const delivery = await Delivery.findById(id);

    if (!delivery) {
      return res.status(404).json({
        success: false,
        message: "Delivery not found.",
      });
    }

    // Check delivery stage
    if (type === "pickup" && delivery.status !== "assigned") {
      return res.status(400).json({
        success: false,
        message: "Delivery is not ready for pickup verification.",
      });
    }

    if (type === "handover" && delivery.status !== "picked_up") {
      return res.status(400).json({
        success: false,
        message: "Pickup must be verified before handover.",
      });
    }

    const otpField = getOtpField(type);

    const storedHash = delivery[otpField];

    if (!storedHash) {
      return res.status(400).json({
        success: false,
        message: "No OTP has been generated for this stage.",
      });
    }

    const isValid = await bcrypt.compare(String(otp), storedHash);

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    // Update delivery progress
    const verifiedAt = new Date();

    if (type === "pickup") {
      delivery.pickupVerifiedAt = verifiedAt;
      delivery.status = "picked_up";
    } else {
      delivery.handoverVerifiedAt = verifiedAt;
      delivery.status = "delivered";
    }

    // Remove used OTP hash
    delivery[otpField] = null;

    await delivery.save();

    return res.status(200).json({
      success: true,
      message: `${type} OTP verified successfully.`,
      data: {
        deliveryId: delivery._id,
        status: delivery.status,
        verifiedAt,
      },
    });
  } catch (error) {
    console.error("OTP Verification Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to verify delivery OTP.",
    });
  }
};

export const requestDelivery = async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.claimId).populate("foodListingId")
    if (!claim) return res.status(404).json({ success: false, message: "Claim not found." })
    if (claim.status !== "Confirmed") {
      return res.status(400).json({ success: false, message: "Only confirmed claims can request a pickup." })
    }

    const existing = await Delivery.findOne({ claim: claim._id, status: { $ne: "cancelled" } })
    if (existing) return res.status(200).json({ success: true, data: existing })

    const listing = await FoodListing.findById(claim.foodListingId)
    if (!listing) return res.status(404).json({ success: false, message: "Associated listing not found." })
    const ngoProfile = await NgoProfile.findOne({ user: req.user?._id })
    const servings = listing.servingsCount || listing.servings || claim.requestedServings || 1

    const delivery = await Delivery.create({
      claim: claim._id,
      listing: listing._id,
      foodName: listing.foodName || listing.title || "Surplus food",
      servings,
      quantityKg: Math.max(0.1, servings * 0.25),
      donor: listing.donor,
      ngo: req.user?._id || claim.ngo,
      pickupAddress: listing.pickupLocation || listing.address || "Pickup address",
      pickupDeadline: listing.expiryTime || new Date(Date.now() + 24 * 60 * 60 * 1000),
      pickupLocation: listing.location?.coordinates?.length === 2
        ? { type: "Point", coordinates: listing.location.coordinates }
        : undefined,
      ngoLocation: ngoProfile?.location?.coordinates?.length === 2
        ? { type: "Point", coordinates: ngoProfile.location.coordinates }
        : undefined,
      status: "requested",
    })

    return res.status(201).json({ success: true, message: "Pickup requested for volunteers.", data: delivery })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

export const updateVolunteerLocation = async (req, res) => {
  try {
    const lat = Number(req.body.lat)
    const lng = Number(req.body.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ success: false, message: "Valid lat and lng are required." })
    }
    const delivery = await Delivery.findById(req.params.id)
    if (!delivery) return res.status(404).json({ success: false, message: "Delivery not found." })

    delivery.volunteerLocation = { type: "Point", coordinates: [lng, lat], updatedAt: new Date() }
    if (delivery.ngoLocation?.coordinates?.length === 2) {
      const [vLng, vLat] = [lng, lat]
      const [nLng, nLat] = delivery.ngoLocation.coordinates
      const toRad = (v) => (v * Math.PI) / 180
      const dLat = toRad(nLat - vLat)
      const dLng = toRad(nLng - vLng)
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(vLat)) * Math.cos(toRad(nLat)) * Math.sin(dLng / 2) ** 2
      const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      delivery.estimatedArrivalMinutes = Math.max(1, Math.round((km / 30) * 60))
    }
    await delivery.save()
    return res.status(200).json({ success: true, data: delivery })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

export const getDeliveryTracking = async (req, res) => {
  try {
    const delivery = await Delivery.findById(req.params.id)
      .populate("donor", "name phone")
      .populate("ngo", "name phone")
      .populate("volunteer", "name phone")
    if (!delivery) return res.status(404).json({ success: false, message: "Delivery not found." })
    return res.status(200).json({ success: true, data: delivery })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

export const checkDeliverySafety = async (req, res) => {
  try {
    const delivery = await Delivery.findById(req.params.id)
    if (!delivery) return res.status(404).json({ success: false, message: "Delivery not found." })

    const travelMinutes = Number(req.query.travelMinutes || 45)
    const hoursAtRisk = travelMinutes / 60
    const safeHours = 4
    const safe = hoursAtRisk <= safeHours
    return res.status(200).json({
      success: true,
      data: {
        safe,
        travelMinutes,
        safeTimeHours: safeHours,
        warning: safe ? "Estimated arrival is within the safe-time limit." : "Risky delivery: travel time exceeds the safe-time limit.",
      },
    })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}
