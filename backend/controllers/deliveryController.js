import Delivery from "../models/Delivery.js";
import User from "../models/User.js";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomInt } from "crypto";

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
