// Links between the delivery feature (Module 2, Member-4) and the team's features:
// Member-1's food listings, and Member-3's claims and volunteer profiles.

import mongoose from "mongoose";
import FoodListing from "../models/FoodListing.js";
import Claim from "../models/Claim.js";
import VolunteerProfile from "../models/VolunteerProfile.js";
import User from "../models/User.js";
import Delivery from "../models/Delivery.js";

// Listing status values used when the delivery moves forward
export const LISTING_STATUS = {
  pickedUp: "picked_up",
  delivered: "delivered",
};

// A claim that already has one of these deliveries can't be sent again
const USED_STATUSES = ["requested", "assigned", "picked_up", "delivered"];

const escapeRegex = (text) => {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Claims store the NGO by name, so compare names without case or extra spaces
const ngoNameMatch = (name) => {
  return new RegExp(`^\\s*${escapeRegex(String(name || "").trim())}\\s*$`, "i");
};

// The listing's pickup deadline as a date, if it has one
const listingDeadline = (listing) => {
  return listing.pickupEnd || listing.expiryTime || null;
};

// "Dhanmondi - 1.2 km" → "Dhanmondi" (listings from the claims showcase use this format)
const areaFromListing = (listing) => {
  if (!listing.pickupLocation) return "";
  return String(listing.pickupLocation).split(" - ")[0].trim();
};

// 1. Volunteer availability and service area (Member-3's volunteer profile)
export const getVolunteerStatus = async (userId) => {
  const profile = await VolunteerProfile.findOne({
    userId: String(userId),
  }).sort({ updatedAt: -1 });

  if (!profile) {
    return {
      hasProfile: false,
      isAvailable: false,
      serviceArea: null,
      vehicleType: null,
    };
  }

  return {
    hasProfile: true,
    isAvailable: profile.isAvailable !== false,
    serviceArea: profile.serviceArea,
    vehicleType: profile.vehicleType || null,
  };
};

// Other names for each service area: spellings, neighbourhoods and Bangla names,
// so addresses typed in English or returned in Bangla by the map still match.
// A volunteer in "Mirpur" also sees Mirpur 1, Mirpur 10, Mirpur 11 and so on.
const AREA_NAMES = {
  dhanmondi: ["ধানমন্ডি", "ধানমণ্ডি"],
  gulshan: ["গুলশান"],
  banani: ["বনানী"],
  mohammadpur: ["মোহাম্মদপুর", "মোহাম্মাদপুর"],
  mirpur: ["মিরপুর"],
  uttara: ["উত্তরা"],
  motijheel: ["মতিঝিল"],
  badda: ["বাড্ডা"],
  "old dhaka": [
    "Puran Dhaka",
    "Lalbagh",
    "Chawkbazar",
    "Chowk Bazar",
    "Bangshal",
    "Kotwali",
    "Sutrapur",
    "Wari",
    "Gendaria",
    "Sadarghat",
    "পুরান ঢাকা",
    "লালবাগ",
    "চকবাজার",
    "বংশাল",
    "কোতোয়ালী",
    "কোতোয়ালি",
    "সূত্রাপুর",
    "ওয়ারী",
    "গেন্ডারিয়া",
    "সদরঘাট",
  ],
  bashundhara: ["বসুন্ধরা"],
  baridhara: ["বারিধারা"],
  mohakhali: ["মহাখালী"],
  tejgaon: ["তেজগাঁও"],
  farmgate: ["ফার্মগেট"],
  "kawran bazar": ["Karwan Bazar", "কারওয়ান বাজার"],
  rampura: ["রামপুরা"],
  khilgaon: ["খিলগাঁও"],
  malibagh: ["মালিবাগ"],
  moghbazar: ["Mogbazar", "মগবাজার"],
  shahbag: ["Shahbagh", "শাহবাগ"],
  paltan: ["পল্টন"],
  azimpur: ["আজিমপুর"],
  lalmatia: ["লালমাটিয়া"],
  shyamoli: ["শ্যামলী"],
  jatrabari: ["যাত্রাবাড়ী"],
  cantonment: ["ক্যান্টনমেন্ট"],
};

// Some Bangla letters (য়, ড়, ঢ়) can be stored in two ways; accept both
const namePattern = (name) =>
  escapeRegex(name)
    .replace(/\u09DF|\u09AF\u09BC/g, "(?:\u09DF|\u09AF\u09BC)")
    .replace(/\u09DC|\u09A1\u09BC/g, "(?:\u09DC|\u09A1\u09BC)")
    .replace(/\u09DD|\u09A2\u09BC/g, "(?:\u09DD|\u09A2\u09BC)");

// Delivery filter for a volunteer's service area.
// "Gulshan" matches a pickup area or address that contains "Gulshan" or "গুলশান".
export const serviceAreaFilter = (serviceArea) => {
  const area = String(serviceArea || "")
    .split(",")[0]
    .trim();
  if (!area) return {};

  const names = [area, ...(AREA_NAMES[area.toLowerCase()] || [])];
  const contains = new RegExp(names.map(namePattern).join("|"), "i");
  return { $or: [{ pickupArea: contains }, { pickupAddress: contains }] };
};

// Short summary of a claim and its listing, for the NGO's "ready for pickup" list
const claimSummary = (claim, donorNames) => {
  const listing = claim.foodListingId;

  return {
    claimId: claim._id,
    claimReference: claim.claimReference,
    listingId: listing._id,
    foodName: listing.foodName || listing.title || "Food donation",
    foodType:
      listing.foodType ||
      (listing.foodCategory === "Cooked Meal" ? "non-veg" : "veg"),
    servings:
      claim.requestedServings || listing.servingsCount || listing.servings || 1,
    donorName:
      (listing.donor && donorNames.get(String(listing.donor))) ||
      listing.donorName ||
      "Donor",
    donorLinked: Boolean(listing.donor),
    pickupAddress:
      listing.pickupAddress || listing.pickupLocation || listing.address || "",
    suggestedArea: areaFromListing(listing),
    pickupDeadline: listingDeadline(listing),
    pickupWindowText: listing.pickupDeadline || listing.pickupWindow || "",
    foodCategory: listing.foodCategory || "",
    postedAt: listing.createdAt || listing.pickupStart || null,
  };
};

// 2. The NGO's confirmed claims that don't have a pickup yet (Member-3's claims)
export const getReadyClaims = async (ngoUser) => {
  const claims = await Claim.find({
    status: "Confirmed",
    ngoName: ngoNameMatch(ngoUser.name),
  })
    .populate("foodListingId")
    .sort({ createdAt: -1 });

  const withListing = claims.filter((claim) => claim.foodListingId);

  const used = await Delivery.find({
    claim: { $in: withListing.map((claim) => claim._id) },
    status: { $in: USED_STATUSES },
  }).select("claim");
  const usedIds = new Set(used.map((delivery) => String(delivery.claim)));

  const donorIds = withListing
    .map((claim) => claim.foodListingId.donor)
    .filter(Boolean);
  const donors = await User.find({ _id: { $in: donorIds } }).select("name");
  const donorNames = new Map(
    donors.map((donor) => [String(donor._id), donor.name]),
  );

  return withListing
    .filter((claim) => !usedIds.has(String(claim._id)))
    .map((claim) => claimSummary(claim, donorNames));
};

// 3. Check that a claim can be sent for pickup by this NGO
// Returns { ok, status, message, claim, listing }
export const getClaimForPickup = async (claimId, ngoUser) => {
  const claim = await Claim.findById(claimId).populate("foodListingId");

  if (!claim) {
    return { ok: false, status: 404, message: "Claim not found." };
  }

  if (!ngoNameMatch(ngoUser.name).test(claim.ngoName)) {
    return {
      ok: false,
      status: 403,
      message: "This claim belongs to another NGO.",
    };
  }

  if (claim.status !== "Confirmed") {
    return {
      ok: false,
      status: 400,
      message:
        "Only confirmed claims can be sent for pickup. Wait for the donor to confirm.",
    };
  }

  const listing = claim.foodListingId;

  if (!listing) {
    return {
      ok: false,
      status: 404,
      message: "The food listing for this claim no longer exists.",
    };
  }

  if (!listing.donor) {
    return {
      ok: false,
      status: 400,
      message:
        "This listing isn't linked to a donor account, so the donor can't confirm the pickup.",
    };
  }

  return { ok: true, claim, listing };
};

// 4. Delivery details taken from the claim and its listing
export const claimToDeliveryFields = (claim, listing) => {
  return {
    listing: listing._id,
    claim: claim._id,
    donor: listing.donor,
    foodName: listing.foodName || listing.title || "Food donation",
    foodType:
      listing.foodType ||
      (listing.foodCategory === "Cooked Meal" ? "non-veg" : "veg"),
    servings:
      claim.requestedServings || listing.servingsCount || listing.servings || 1,
    pickupAddress:
      listing.pickupAddress || listing.pickupLocation || listing.address || "",
    pickupDeadline: listingDeadline(listing),
    foodCategory: listing.foodCategory || "",
    postedAt: listing.createdAt || listing.pickupStart || null,
  };
};

// 5. Update the food listing when the delivery moves forward (Member-1's listing)
export const updateListing = async (listingId, fields) => {
  if (!listingId) return;

  await FoodListing.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(String(listingId)) },
    { $set: fields },
  );
};
