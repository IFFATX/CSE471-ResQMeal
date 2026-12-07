import Delivery from "../models/Delivery.js";
import User from "../models/User.js";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomInt } from "crypto";
import {
  LISTING_STATUS,
  getVolunteerStatus,
  getClaimForPickup,
  listingToDeliveryFields,
  setListingStatus,
} from "../utils/deliveryIntegration.js";

// Settings
const OTP_VALID_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;
const ACTIVE_STATUSES = ["requested", "assigned", "picked_up"];

// Generate a secure 6-digit OTP
const generateOTP = () => {
  return randomInt(100000, 1000000).toString();
};

// Make user text safe to use inside a regular expression
const escapeRegex = (text) => {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Case-insensitive exact match for an area name
const areaMatch = (area) => {
  return new RegExp(`^${escapeRegex(area.trim())}$`, "i");
};

const isFilled = (value) => {
  return value !== undefined && value !== null && String(value).trim() !== "";
};

// API 03: NGO REQUESTS A PICKUP
// POST /api/deliveries/request   (NGO)
export const requestPickup = async (req, res) => {
  try {
    const ngoId = req.user._id;
    const { claimId, listingId } = req.body;

    if (claimId && !mongoose.isValidObjectId(claimId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid claim ID.",
      });
    }

    if (listingId && !mongoose.isValidObjectId(listingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid listing ID.",
      });
    }

    // Check the claim (placeholder until Shaw's claims are merged)
    let listing = null;

    if (claimId) {
      const claimCheck = await getClaimForPickup(claimId, ngoId);

      if (!claimCheck.ok) {
        return res.status(403).json({
          success: false,
          message: claimCheck.message,
        });
      }

      listing = claimCheck.listing;
    }

    // Stop a second pickup request for the same claim or listing
    const linkFilters = [];
    if (claimId) linkFilters.push({ claim: claimId });
    if (listingId) linkFilters.push({ listing: listingId });

    if (linkFilters.length > 0) {
      const existing = await Delivery.findOne({
        $or: linkFilters,
        status: { $in: ACTIVE_STATUSES },
      });

      if (existing) {
        return res.status(409).json({
          success: false,
          message: "A pickup has already been requested for this food.",
        });
      }
    }

    // Food details come from the listing once it's linked,
    // and from the request body until then
    const fromListing = listingToDeliveryFields(listing);
    const details = { ...req.body, ...fromListing };

    const {
      donor,
      donorId,
      foodName,
      foodType,
      servings,
      quantityKg,
      pickupAddress,
      pickupArea,
      dropoffAddress,
      pickupDeadline,
    } = details;

    const donorRef = donor || donorId;

    if (
      !donorRef ||
      !isFilled(foodName) ||
      !servings ||
      !quantityKg ||
      !isFilled(pickupAddress) ||
      !isFilled(pickupArea) ||
      !pickupDeadline
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Please provide donorId, foodName, servings, quantityKg, pickupAddress, pickupArea and pickupDeadline.",
      });
    }

    if (!mongoose.isValidObjectId(donorRef)) {
      return res.status(400).json({
        success: false,
        message: "Invalid donor ID.",
      });
    }

    const donorUser = await User.findOne({ _id: donorRef, role: "donor" });

    if (!donorUser) {
      return res.status(404).json({
        success: false,
        message: "Donor not found.",
      });
    }

    if (!Number.isInteger(Number(servings)) || Number(servings) < 1) {
      return res.status(400).json({
        success: false,
        message: "Servings must be a whole number of at least 1.",
      });
    }

    if (Number.isNaN(Number(quantityKg)) || Number(quantityKg) < 0.1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be at least 0.1 kg.",
      });
    }

    if (foodType && !["veg", "non-veg"].includes(foodType)) {
      return res.status(400).json({
        success: false,
        message: "Food type must be veg or non-veg.",
      });
    }

    const deadline = new Date(pickupDeadline);

    if (Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Pickup deadline must be a valid time in the future.",
      });
    }

    const delivery = await Delivery.create({
      listing: listingId || fromListing.listing || null,
      claim: claimId || null,
      foodName,
      foodType: foodType || "veg",
      servings: Number(servings),
      quantityKg: Number(quantityKg),
      donor: donorUser._id,
      ngo: ngoId,
      pickupAddress,
      pickupArea,
      dropoffAddress: dropoffAddress || "",
      pickupDeadline: deadline,
      status: "requested",
    });

    return res.status(201).json({
      success: true,
      message: "Pickup requested. Volunteers in the area can now see it.",
      data: delivery,
    });
  } catch (error) {
    console.error("Request Pickup Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to request pickup.",
    });
  }
};

// API 04: VIEW OPEN DELIVERY REQUESTS
// GET /api/deliveries/available   (volunteer)
// Optional ?area=Mohakhali for testing until volunteer profiles are linked
export const getAvailableRequests = async (req, res) => {
  try {
    const volunteerStatus = await getVolunteerStatus(req.user._id);

    if (!volunteerStatus.isAvailable) {
      return res.status(200).json({
        success: true,
        message:
          "You're set to unavailable. Turn availability on to see requests.",
        totalRequests: 0,
        data: [],
      });
    }

    const filter = {
      status: "requested",
      volunteer: null,
      pickupDeadline: { $gt: new Date() },
    };

    const area = volunteerStatus.serviceArea || req.query.area;

    if (isFilled(area)) {
      filter.pickupArea = areaMatch(area);
    }

    const requests = await Delivery.find(filter)
      .populate("donor", "name")
      .populate("ngo", "name")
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

// API 05: ACCEPT A DELIVERY REQUEST (first volunteer wins)
// PUT /api/deliveries/:id/accept   (volunteer)
export const acceptDeliveryRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const volunteerId = req.user._id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID.",
      });
    }

    const volunteerStatus = await getVolunteerStatus(volunteerId);

    if (!volunteerStatus.isAvailable) {
      return res.status(403).json({
        success: false,
        message: "Turn your availability on before accepting deliveries.",
      });
    }

    // One active delivery at a time
    const current = await Delivery.findOne({
      volunteer: volunteerId,
      status: { $in: ["assigned", "picked_up"] },
    });

    if (current) {
      return res.status(409).json({
        success: false,
        message: "Finish your current delivery before accepting another one.",
      });
    }

    const filter = {
      _id: id,
      status: "requested",
      volunteer: null,
      pickupDeadline: { $gt: new Date() },
    };

    if (isFilled(volunteerStatus.serviceArea)) {
      filter.pickupArea = areaMatch(volunteerStatus.serviceArea);
    }

    // Atomic update: if two volunteers click at the same time, only one matches
    const delivery = await Delivery.findOneAndUpdate(
      filter,
      {
        $set: {
          volunteer: volunteerId,
          status: "assigned",
          acceptedAt: new Date(),
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    )
      .populate("donor", "name phone")
      .populate("ngo", "name phone");

    if (!delivery) {
      return res.status(409).json({
        success: false,
        message:
          "This request was already accepted, or it's no longer available.",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Delivery accepted. Go to the pickup address and ask the donor for the pickup code.",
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

// API 06: VIEW MY ACTIVE DELIVERY
// GET /api/deliveries/active   (volunteer)
export const getActiveDelivery = async (req, res) => {
  try {
    const delivery = await Delivery.findOne({
      volunteer: req.user._id,
      status: { $in: ["assigned", "picked_up"] },
    })
      .populate("donor", "name phone")
      .populate("ngo", "name phone")
      .populate("volunteer", "name phone");

    return res.status(200).json({
      success: true,
      message: delivery
        ? "Active delivery retrieved successfully."
        : "No active delivery.",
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

// API 07: VIEW MY DELIVERIES (history and status)
// GET /api/deliveries/mine   (donor, NGO or volunteer)
export const getMyDeliveries = async (req, res) => {
  try {
    const roleField = {
      donor: "donor",
      ngo: "ngo",
      volunteer: "volunteer",
    }[req.user.role];

    const deliveries = await Delivery.find({ [roleField]: req.user._id })
      .populate("donor", "name phone")
      .populate("ngo", "name phone")
      .populate("volunteer", "name phone")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Deliveries retrieved successfully.",
      totalDeliveries: deliveries.length,
      data: deliveries,
    });
  } catch (error) {
    console.error("My Deliveries Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve deliveries.",
    });
  }
};

// API 08: CANCEL A PICKUP REQUEST (only before a volunteer accepts)
// PUT /api/deliveries/:id/cancel   (NGO)
export const cancelDeliveryRequest = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID.",
      });
    }

    const delivery = await Delivery.findOneAndUpdate(
      { _id: id, ngo: req.user._id, status: "requested" },
      { $set: { status: "cancelled", cancelledAt: new Date() } },
      { returnDocument: "after" },
    );

    if (!delivery) {
      return res.status(409).json({
        success: false,
        message:
          "Only your own requests that no volunteer has accepted yet can be cancelled.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Pickup request cancelled.",
      data: delivery,
    });
  } catch (error) {
    console.error("Cancel Delivery Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel pickup request.",
    });
  }
};

// HELPER: create a new OTP for one stage and return it once
const createStageCode = async (req, res, stage) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid delivery ID.",
    });
  }

  // Pickup code belongs to the donor, handover code to the NGO
  const ownerField = stage === "pickup" ? "donor" : "ngo";
  const requiredStatus = stage === "pickup" ? "assigned" : "picked_up";

  const delivery = await Delivery.findOne({
    _id: id,
    [ownerField]: req.user._id,
  });

  if (!delivery) {
    return res.status(404).json({
      success: false,
      message: "Delivery not found.",
    });
  }

  if (delivery.status !== requiredStatus) {
    return res.status(400).json({
      success: false,
      message:
        stage === "pickup"
          ? "A pickup code can only be created after a volunteer accepts the delivery."
          : "A handover code can only be created after the food has been picked up.",
    });
  }

  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + OTP_VALID_MINUTES * 60 * 1000);

  delivery[`${stage}OtpHash`] = await bcrypt.hash(otp, 12);
  delivery[`${stage}OtpExpiresAt`] = expiresAt;
  delivery.otpAttempts = 0;

  await delivery.save();

  return res.status(200).json({
    success: true,
    message: `Show this ${stage} code to the volunteer. It works for ${OTP_VALID_MINUTES} minutes.`,
    data: {
      otp,
      expiresAt,
    },
  });
};

// API 09A: DONOR CREATES THE PICKUP CODE
// POST /api/deliveries/:id/pickup-code   (donor)
export const createPickupCode = async (req, res) => {
  try {
    return await createStageCode(req, res, "pickup");
  } catch (error) {
    console.error("Pickup Code Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to create pickup code.",
    });
  }
};

// API 09B: NGO CREATES THE HANDOVER CODE
// POST /api/deliveries/:id/handover-code   (NGO)
export const createHandoverCode = async (req, res) => {
  try {
    return await createStageCode(req, res, "handover");
  } catch (error) {
    console.error("Handover Code Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to create handover code.",
    });
  }
};

// API 10: VOLUNTEER VERIFIES THE PICKUP OR HANDOVER CODE
// POST /api/deliveries/:id/verify-otp   (volunteer)
// Body: { "type": "pickup" | "handover", "otp": "123456" }
export const verifyDeliveryOTP = async (req, res) => {
  try {
    const { id } = req.params;
    const { otp, type } = req.body;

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
        message: "The code must be exactly 6 digits.",
      });
    }

    const delivery = await Delivery.findOne({
      _id: id,
      volunteer: req.user._id,
    }).select("+pickupOtpHash +handoverOtpHash");

    if (!delivery) {
      return res.status(404).json({
        success: false,
        message: "Delivery not found, or it isn't assigned to you.",
      });
    }

    // Check delivery stage
    if (type === "pickup" && delivery.status !== "assigned") {
      return res.status(400).json({
        success: false,
        message: "This delivery is not waiting for pickup.",
      });
    }

    if (type === "handover" && delivery.status !== "picked_up") {
      return res.status(400).json({
        success: false,
        message: "Pickup must be confirmed before handover.",
      });
    }

    const storedHash = delivery[`${type}OtpHash`];
    const expiresAt = delivery[`${type}OtpExpiresAt`];

    if (!storedHash) {
      return res.status(400).json({
        success: false,
        message:
          type === "pickup"
            ? "No pickup code yet. Ask the donor to show the pickup code."
            : "No handover code yet. Ask the NGO to show the handover code.",
      });
    }

    if (!expiresAt || expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: "This code has expired. Ask for a new one.",
      });
    }

    if (delivery.otpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Too many wrong attempts. Ask for a new code.",
      });
    }

    const isValid = await bcrypt.compare(String(otp), storedHash);

    if (!isValid) {
      delivery.otpAttempts += 1;
      await delivery.save();

      return res.status(400).json({
        success: false,
        message: "Incorrect code.",
        attemptsLeft: Math.max(MAX_OTP_ATTEMPTS - delivery.otpAttempts, 0),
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

    // A code can only be used once
    delivery[`${type}OtpHash`] = null;
    delivery[`${type}OtpExpiresAt`] = null;
    delivery.otpAttempts = 0;

    await delivery.save();

    // Move the food listing forward too (placeholder until Tithi's listing is merged)
    await setListingStatus(
      delivery.listing,
      type === "pickup" ? LISTING_STATUS.pickedUp : LISTING_STATUS.delivered,
    );

    return res.status(200).json({
      success: true,
      message:
        type === "pickup"
          ? "Pickup confirmed. Take the food to the NGO."
          : "Handover confirmed. Delivery complete!",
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
      message: "Failed to verify delivery code.",
    });
  }
};
// TEMPORARY (demo): list donors so the NGO can choose one in the request form.
// Remove this when claims are linked, because the donor will come from the listing.
// GET /api/deliveries/donors   (NGO)
export const getDonorOptions = async (req, res) => {
  try {
    const donors = await User.find({ role: "donor" })
      .select("name email")
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "Donors retrieved successfully.",
      data: donors,
    });
  } catch (error) {
    console.error("Donor Options Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve donors.",
    });
  }
};
