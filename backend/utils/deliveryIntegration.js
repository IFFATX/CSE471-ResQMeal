// Links between the delivery feature (Member-4) and teammates' features.
//
// Right now these are placeholders, so the delivery feature works on its own.
// When Tithi's food listing and Shaw's claims / volunteer profile are merged,
// fill in the TODO parts in THIS file only. The controller doesn't need to change.

// TODO: uncomment and fix the paths/names once their files are in the project
// import FoodListing from "../models/FoodListing.js";
// import Claim from "../models/Claim.js";
// import VolunteerProfile from "../models/VolunteerProfile.js";

// Listing status values used when the delivery moves forward.
// TODO: match these to the status values in Tithi's listing model.
export const LISTING_STATUS = {
  pickedUp: "picked_up",
  delivered: "delivered",
};

// 1. Volunteer availability and service area (Shaw's volunteer profile)
export const getVolunteerStatus = async (userId) => {
  // TODO (after Shaw's merge):
  // const profile = await VolunteerProfile.findOne({ user: userId });
  // if (!profile) {
  //   return { hasProfile: false, isAvailable: false, serviceArea: null };
  // }
  // return {
  //   hasProfile: true,
  //   isAvailable: profile.isAvailable,
  //   serviceArea: profile.serviceArea,
  // };

  // Placeholder: every volunteer is available, with no fixed service area
  return { hasProfile: true, isAvailable: true, serviceArea: null };
};

// 2. Check that an NGO's claim can be sent for pickup (Shaw's claims)
// Returns { ok, message, listing }
export const getClaimForPickup = async (claimId, ngoId) => {
  // TODO (after Shaw's merge):
  // const claim = await Claim.findOne({
  //   _id: claimId,
  //   ngo: ngoId,
  //   status: "confirmed",
  // }).populate("listing");
  // if (!claim) {
  //   return {
  //     ok: false,
  //     message: "Only your own confirmed claims can be sent for pickup.",
  //     listing: null,
  //   };
  // }
  // return { ok: true, message: "", listing: claim.listing };

  // Placeholder: accept any claim ID, no listing details yet
  return { ok: true, message: "", listing: null };
};

// 3. Copy food details from a listing into a new delivery (Tithi's listing)
// Returns an object of Delivery fields, or {} when there is no listing yet
export const listingToDeliveryFields = (listing) => {
  if (!listing) return {};

  // TODO (after Tithi's merge): map her field names to ours, for example:
  // return {
  //   listing: listing._id,
  //   donor: listing.donor,
  //   foodName: listing.title,
  //   foodType: listing.foodType,
  //   servings: listing.servings,
  //   quantityKg: listing.quantityKg,
  //   pickupAddress: listing.pickupAddress,
  //   pickupArea: listing.area,
  //   pickupDeadline: listing.pickupWindowEnd,
  // };
  return {};
};

// 4. Update the listing's status when the delivery moves forward (Tithi's listing)
export const setListingStatus = async (listingId, status) => {
  if (!listingId) return;

  // TODO (after Tithi's merge):
  // await FoodListing.findByIdAndUpdate(listingId, { status });
};
