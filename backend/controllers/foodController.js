import mongoose from "mongoose";
import FoodListing from "../models/FoodListing.js";
import Claim from "../models/Claim.js";
import Delivery from "../models/Delivery.js";

const activeListingStatuses = ["available", "Available", "claimed", "Claimed"];

export const expireFoodListings = async (now = new Date()) => {
  const expiredListings = await FoodListing.find({
    status: { $in: activeListingStatuses },
    expiryTime: { $lte: now },
  })
    .select("_id")
    .lean();

  if (expiredListings.length === 0) return 0;

  const listingIds = expiredListings.map((listing) => listing._id);
  const activeDeliveries = await Delivery.find({
    listing: { $in: listingIds },
    status: { $in: ["requested", "assigned", "picked_up"] },
  })
    .select("listing")
    .lean();
  const inProgressListingIds = new Set(
    activeDeliveries.map((delivery) => String(delivery.listing)),
  );
  const expiringListingIds = listingIds.filter(
    (id) => !inProgressListingIds.has(String(id)),
  );
  if (expiringListingIds.length === 0) return 0;

  const result = await FoodListing.updateMany(
    {
      _id: { $in: expiringListingIds },
      status: { $in: activeListingStatuses },
      expiryTime: { $lte: now },
    },
    { $set: { status: "expired" } },
  );

  await Claim.updateMany(
    { foodListingId: { $in: expiringListingIds }, status: "Pending" },
    { $set: { status: "Rejected" } },
  );
  await Claim.updateMany(
    { foodListingId: { $in: expiringListingIds }, status: "Confirmed" },
    { $set: { status: "Cancelled" } },
  );

  return result.modifiedCount;
};

const getListingSchedule = (body, listing) => {
  const pickupStart = new Date(body.pickupStart ?? listing.pickupStart);
  const pickupEnd = new Date(body.pickupEnd ?? listing.pickupEnd);
  const expiryTime = new Date(body.expiryTime ?? listing.expiryTime);

  if ([pickupStart, pickupEnd, expiryTime].some((date) => Number.isNaN(date.getTime()))) {
    return { error: "Pickup and expiry dates must be valid." };
  }
  if (pickupEnd <= pickupStart) {
    return { error: "Pickup end time must be after the start time." };
  }
  if (expiryTime < pickupEnd || expiryTime <= new Date()) {
    return { error: "Expiry time must be in the future and on or after pickup end." };
  }

  return { pickupStart, pickupEnd, expiryTime };
};

const applyListingUpdates = (listing, body, schedule) => {
  if (Object.hasOwn(body, "foodName")) {
    const foodName = String(body.foodName).trim();
    if (!foodName) return "Food name is required.";
    listing.foodName = foodName;
  }

  if (Object.hasOwn(body, "foodType")) {
    const foodType = String(body.foodType).toLowerCase();
    if (!["veg", "non-veg"].includes(foodType)) {
      return "Food type must be 'veg' or 'non-veg'.";
    }
    listing.foodType = foodType;
  }

  if (Object.hasOwn(body, "servings")) {
    const servings = Number(body.servings);
    if (!Number.isInteger(servings) || servings < 1) {
      return "Servings must be a whole number of at least 1.";
    }
    listing.servings = servings;
    listing.servingsCount = servings;
    listing.quantity = `${servings} servings`;
  }

  if (Object.hasOwn(body, "description")) {
    listing.description = String(body.description).trim();
  }

  listing.pickupStart = schedule.pickupStart;
  listing.pickupEnd = schedule.pickupEnd;
  listing.expiryTime = schedule.expiryTime;
  listing.pickupWindow = `${schedule.pickupStart.toISOString()} - ${schedule.pickupEnd.toISOString()}`;
  listing.pickupDeadline = schedule.pickupEnd.toISOString();
};

const getOwnedListing = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(400).json({ message: "Invalid listing id." });
    return null;
  }

  const listing = await FoodListing.findOne({
    _id: req.params.id,
    donor: req.user._id,
  });
  if (!listing) {
    res.status(404).json({ message: "Food listing not found." });
    return null;
  }
  return listing;
};

// API 1: POST /api/food  -> donor posts a surplus food listing
export const createFoodListing = async (req, res) => {
  try {
    const { foodName, foodType, servings, pickupStart, pickupEnd, expiryTime, description, pickupAddress } =
      req.body;

    if (!foodName || !foodType || !servings || !pickupStart || !pickupEnd || !expiryTime) {
      return res.status(400).json({
        message: "foodName, foodType, servings, pickupStart, pickupEnd and expiryTime are required",
      });
    }

    const type = String(foodType).toLowerCase();
    if (!["veg", "non-veg"].includes(type)) {
      return res.status(400).json({ message: "foodType must be 'veg' or 'non-veg'" });
    }

    const servingCount = Number(servings);
    if (!Number.isInteger(servingCount) || servingCount < 1) {
      return res.status(400).json({ message: "servings must be a whole number of at least 1" });
    }

    const start = new Date(pickupStart);
    const end = new Date(pickupEnd);
    const expiry = new Date(expiryTime);
    if ([start, end, expiry].some((d) => isNaN(d.getTime()))) {
      return res.status(400).json({ message: "Dates must be valid, e.g. 2026-11-20T18:00" });
    }
    if (end <= start) {
      return res.status(400).json({ message: "pickupEnd must be after pickupStart" });
    }
    if (expiry < end) {
      return res.status(400).json({ message: "expiryTime must be on or after pickupEnd" });
    }
    if (expiry <= new Date()) {
      return res.status(400).json({ message: "expiryTime must be in the future" });
    }

    const address = typeof pickupAddress === "string" ? pickupAddress.trim() : "";
    if (!address) {
      return res.status(400).json({ message: "A pickup address is required." });
    }

    let location;
    try {
      const parsedLocation = JSON.parse(req.body.location || "null");
      const coordinates = parsedLocation?.coordinates;
      if (
        !Array.isArray(coordinates) ||
        coordinates.length !== 2 ||
        !Number.isFinite(Number(coordinates[0])) ||
        !Number.isFinite(Number(coordinates[1])) ||
        Number(coordinates[0]) < -180 ||
        Number(coordinates[0]) > 180 ||
        Number(coordinates[1]) < -90 ||
        Number(coordinates[1]) > 90
      ) {
        return res.status(400).json({
          message: "A valid pickup location with [longitude, latitude] is required.",
        });
      }
      location = {
        type: "Point",
        coordinates: coordinates.map(Number),
      };
    } catch {
      return res.status(400).json({ message: "Pickup location is invalid." });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: "Please upload at least one food photo" });
    }
    const photos = req.files.map((file) => `/uploads/food/${file.filename}`);

    const listing = await FoodListing.create({
      donor: req.user._id,
      donorName: req.user.name,
      foodName,
      title: foodName,
      foodType: type,
      servings: servingCount,
      servingsCount: servingCount,
      quantity: `${servingCount} servings`,
      pickupStart: start,
      pickupEnd: end,
      pickupWindow: `${start.toISOString()} - ${end.toISOString()}`,
      pickupDeadline: end.toISOString(),
      expiryTime: expiry,
      photos,
      description,
      pickupAddress: address,
      pickupLocation: address,
      address,
      location,
      status: "available",
    });

    res.status(201).json({ message: "Food listing posted successfully", listing });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 2: GET /api/food  -> all available (not expired) listings
export const getAvailableListings = async (req, res) => {
  try {
    await expireFoodListings();
    const listings = await FoodListing.find({ status: { $in: ["available", "Available"] }, expiryTime: { $gt: new Date() } })
      .populate("donor", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({ count: listings.length, listings });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 3: GET /api/food/my-listings  -> listings posted by the logged-in donor
export const getMyListings = async (req, res) => {
  try {
    await expireFoodListings();
    const listings = await FoodListing.find({ donor: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({ count: listings.length, listings });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const updateFoodListing = async (req, res) => {
  try {
    await expireFoodListings();
    const listing = await getOwnedListing(req, res);
    if (!listing) return;
    if (!["available", "Available"].includes(listing.status)) {
      return res.status(409).json({ message: "Only available listings can be edited." });
    }

    const editableFields = ["foodName", "foodType", "servings", "description", "pickupStart", "pickupEnd", "expiryTime"];
    if (!editableFields.some((field) => Object.hasOwn(req.body, field))) {
      return res.status(400).json({ message: "Provide at least one listing field to update." });
    }

    const schedule = getListingSchedule(req.body, listing);
    if (schedule.error) return res.status(400).json({ message: schedule.error });
    const updateError = applyListingUpdates(listing, req.body, schedule);
    if (updateError) return res.status(400).json({ message: updateError });

    await listing.save();
    return res.status(200).json({ message: "Food listing updated successfully.", listing });
  } catch (error) {
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const cancelFoodListing = async (req, res) => {
  try {
    await expireFoodListings();
    const listing = await getOwnedListing(req, res);
    if (!listing) return;
    if (!["available", "Available"].includes(listing.status)) {
      return res.status(409).json({ message: "Only available listings can be cancelled." });
    }

    listing.status = "cancelled";
    await listing.save();
    await Claim.updateMany(
      { foodListingId: listing._id, status: "Pending" },
      { $set: { status: "Cancelled" } },
    );

    return res.status(200).json({ message: "Food listing cancelled successfully.", listing });
  } catch (error) {
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const repostFoodListing = async (req, res) => {
  try {
    await expireFoodListings();
    const listing = await getOwnedListing(req, res);
    if (!listing) return;
    if (!["expired", "cancelled"].includes(listing.status)) {
      return res.status(409).json({ message: "Only expired or cancelled listings can be reposted." });
    }

    if (!req.body.pickupStart || !req.body.pickupEnd || !req.body.expiryTime) {
      return res.status(400).json({ message: "New pickup and expiry times are required to repost." });
    }
    const schedule = getListingSchedule(req.body, listing);
    if (schedule.error) return res.status(400).json({ message: schedule.error });
    const updateError = applyListingUpdates(listing, req.body, schedule);
    if (updateError) return res.status(400).json({ message: updateError });

    listing.status = "available";
    await listing.save();

    return res.status(200).json({ message: "Food listing reposted successfully.", listing });
  } catch (error) {
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

// API 4: GET /api/food/:id  -> details of one listing
export const getListingById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid listing id" });
    }

    const listing = await FoodListing.findById(req.params.id).populate("donor", "name email");
    if (!listing) {
      return res.status(404).json({ message: "Food listing not found" });
    }

    res.status(200).json({ listing });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
