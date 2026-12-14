// End-to-end test for the Module 2 delivery feature (Member-4), connected to
// Member-1's food listings and Member-3's claims and volunteer profiles.
//
// 1. Start the backend in one terminal:   npm run dev
// 2. In a second terminal, from the backend folder:   node scripts/testDeliveryFlow.js
//
// It creates test users, a test food listing and volunteer profiles, claims the food
// through the real claims API, runs the whole delivery flow, then deletes all test data.
// Add --keep to leave the test data in the database:  node scripts/testDeliveryFlow.js --keep

import dotenv from "dotenv";
import mongoose from "mongoose";
import FoodListing from "../models/FoodListing.js";
import Claim from "../models/Claim.js";
import VolunteerProfile from "../models/VolunteerProfile.js";
import Delivery from "../models/Delivery.js";
import User from "../models/User.js";

dotenv.config();

const API =
  process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api`;
const KEEP = process.argv.includes("--keep");
const run = Date.now();
const PASSWORD = "Test@12345";

const created = { users: [], listings: [] };
let passed = 0;
let failed = 0;

const call = async (method, path, token, body) => {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  return { status: res.status, data };
};

const expect = (label, condition, extra = "") => {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${label} ${extra}`);
  }
};

const makeUser = async (role, name) => {
  const email =
    `${role}.${name.replace(/\s+/g, "")}.${run}@resqmeal.test`.toLowerCase();

  const reg = await call("POST", "/auth/register", null, {
    name,
    email,
    phone: "01700000000",
    password: PASSWORD,
    role,
  });

  if (reg.status !== 201) {
    throw new Error(
      `Could not register ${role}: ${reg.status} ${reg.data?.message}`,
    );
  }

  const login = await call("POST", "/auth/login", null, {
    email,
    password: PASSWORD,
  });

  if (login.status !== 200 || !login.data?.token) {
    throw new Error(
      `Could not log in ${role}: ${login.status} ${login.data?.message}`,
    );
  }

  created.users.push(login.data.user.id);
  return { id: login.data.user.id, name, token: login.data.token };
};

const makeListing = async (donor, foodName) => {
  const listing = await FoodListing.create({
    donor: donor.id,
    foodName,
    foodType: "non-veg",
    servings: 20,
    servingsCount: 20,
    pickupAddress: "House 12, Road 5, Mohakhali, Dhaka",
    pickupStart: new Date(),
    pickupEnd: new Date(Date.now() + 3 * 60 * 60 * 1000),
    expiryTime: new Date(Date.now() + 5 * 60 * 60 * 1000),
    status: "available",
  });

  created.listings.push(listing._id);
  return listing;
};

const makeProfile = (
  volunteer,
  serviceArea,
  isAvailable = true,
  vehicleType = "Bike",
) => {
  return VolunteerProfile.create({
    userId: String(volunteer.id),
    volunteerName: volunteer.name,
    serviceArea,
    vehicleType,
    isAvailable,
  });
};

// Claim a listing, using the real claims API
const claimAndConfirm = async (listing, ngo) => {
  const claim = await call("POST", "/claims/request", ngo.token, {
    foodListingId: String(listing._id),
    ngoName: ngo.name,
    requestedServings: 20,
  });

  if (claim.status !== 201) {
    throw new Error(
      `Could not claim the listing: ${claim.status} ${claim.data?.message}`,
    );
  }

  return claim.data.data._id;
};

const confirmClaim = (claimId, donor) =>
  call("PATCH", `/claims/${claimId}/review`, donor.token, {
    status: "Confirmed",
  });

const main = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI not found in backend/.env");
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Testing delivery flow against ${API}\n`);

  // Accounts, listing and volunteer profiles
  const donor = await makeUser("donor", `Test Donor ${run}`);
  const ngo = await makeUser("ngo", `Test NGO ${run}`);
  const otherNgo = await makeUser("ngo", `Other NGO ${run}`);
  const vol1 = await makeUser("volunteer", `Volunteer One ${run}`);
  const vol2 = await makeUser("volunteer", `Volunteer Two ${run}`);
  const volBanani = await makeUser("volunteer", `Volunteer Banani ${run}`);
  const volOff = await makeUser("volunteer", `Volunteer Off ${run}`);
  const volNoProfile = await makeUser("volunteer", `Volunteer New ${run}`);
  const volCycle = await makeUser("volunteer", `Volunteer Cycle ${run}`);

  await makeProfile(vol1, "Mohakhali");
  await makeProfile(vol2, "Mohakhali, Dhaka");
  await makeProfile(volBanani, "Banani");
  await makeProfile(volOff, "Mohakhali", false);
  await makeProfile(volCycle, "Mohakhali", true, "Cycle");

  const listing = await makeListing(donor, "Test chicken biryani");
  console.log(
    "Created test accounts, a food listing and volunteer profiles.\n",
  );

  // Security
  console.log("Security");
  let r = await call("GET", "/deliveries/available", null);
  expect("No token is rejected (401)", r.status === 401, `got ${r.status}`);

  r = await call("GET", "/deliveries/ready-claims", donor.token);
  expect(
    "A donor can't see the NGO's claims (403)",
    r.status === 403,
    `got ${r.status}`,
  );

  // Claim (Member-3's feature) before it's confirmed
  console.log("\nClaim must be confirmed first");
  const claimId = await claimAndConfirm(listing, ngo);

  r = await call("POST", "/deliveries/request", ngo.token, {
    claimId,
    quantityKg: 6,
  });
  expect(
    "A pending (unconfirmed) claim can't be sent for pickup (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  r = await confirmClaim(claimId, donor);
  expect(
    "Donor confirms the claim",
    r.status === 200,
    `got ${r.status} ${r.data?.message}`,
  );

  // NGO requests the pickup (Member-4 starts here)
  console.log("\nNGO requests a pickup for the confirmed claim");
  r = await call("GET", "/deliveries/ready-claims", ngo.token);
  const ready = (r.data?.data || []).find(
    (c) => String(c.claimId) === String(claimId),
  );
  expect(
    "The confirmed claim is in the NGO's ready-for-pickup list",
    Boolean(ready),
    `got ${r.status}`,
  );
  expect(
    "It shows the food and donor from the listing",
    ready?.foodName === "Test chicken biryani" &&
      ready?.donorName === donor.name,
  );

  r = await call("POST", "/deliveries/request", otherNgo.token, {
    claimId,
    quantityKg: 6,
  });
  expect(
    "Another NGO can't use this claim (403)",
    r.status === 403,
    `got ${r.status}`,
  );

  r = await call("POST", "/deliveries/request", ngo.token, {
    claimId,
    quantityKg: 0,
  });
  expect(
    "A missing weight is rejected (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  r = await call("POST", "/deliveries/request", ngo.token, {
    claimId,
    quantityKg: 6,
    storageCondition: "outside",
  });
  expect(
    "An unknown storage condition is rejected (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  r = await call("POST", "/deliveries/request", ngo.token, {
    claimId,
    quantityKg: 6,
    cookedAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  });
  expect(
    "A cooking time in the future is rejected (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  r = await call("POST", "/deliveries/request", ngo.token, {
    claimId,
    quantityKg: 6,
    pickupArea: "Mohakhali",
    dropoffAddress: "Test NGO office, Banani, Dhaka",
    cookedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    storageCondition: "hot",
  });

  expect(
    "NGO requests the pickup (201)",
    r.status === 201,
    `got ${r.status} ${r.data?.message}`,
  );
  const deliveryId = r.data?.data?._id;
  expect(
    "The delivery takes its food and donor from the listing",
    r.data?.data?.foodName === "Test chicken biryani" &&
      String(r.data?.data?.donor) === String(donor.id) &&
      String(r.data?.data?.listing) === String(listing._id),
  );

  expect(
    "The delivery saves when the food was cooked and how it's stored",
    r.data?.data?.storageCondition === "hot" && Boolean(r.data?.data?.cookedAt),
  );

  r = await call("POST", "/deliveries/request", ngo.token, {
    claimId,
    quantityKg: 6,
  });
  expect(
    "The same claim can't be sent twice (409)",
    r.status === 409,
    `got ${r.status}`,
  );

  r = await call("GET", "/deliveries/ready-claims", ngo.token);
  expect(
    "The claim leaves the ready-for-pickup list",
    !(r.data?.data || []).some((c) => String(c.claimId) === String(claimId)),
  );

  // Volunteers (Member-3's volunteer profiles)
  console.log("\nOnly available volunteers in the service area see it");
  r = await call("GET", "/deliveries/available", vol1.token);
  expect(
    "Available volunteer in Mohakhali sees it",
    (r.data?.data || []).some((d) => d._id === deliveryId),
    `got ${r.status}`,
  );
  const seen = (r.data?.data || []).find((d) => d._id === deliveryId);
  expect(
    "Each open request comes with a food safety check",
    ["safe", "caution", "unknown"].includes(seen?.safety?.level),
    `got ${seen?.safety?.level}`,
  );
  console.log(`        (${seen?.safety?.message})`);

  r = await call("GET", "/deliveries/available", volCycle.token);
  const byCycle = (r.data?.data || []).find((d) => d._id === deliveryId);
  expect(
    "The travel time uses the volunteer's vehicle (a cycle is slower than a bike)",
    byCycle?.safety?.vehicle === "Cycle" &&
      seen?.safety?.vehicle === "Bike" &&
      (seen?.safety?.travelMinutes == null ||
        byCycle?.safety?.travelMinutes >= seen?.safety?.travelMinutes),
    `bike ${seen?.safety?.travelMinutes} min, cycle ${byCycle?.safety?.travelMinutes} min`,
  );
  console.log(
    `        (bike: about ${seen?.safety?.travelMinutes} min, cycle: about ${byCycle?.safety?.travelMinutes} min)`,
  );

  r = await call("GET", "/deliveries/available", volBanani.token);
  expect(
    "Volunteer whose area is Banani doesn't see it",
    r.status === 200 && !(r.data?.data || []).some((d) => d._id === deliveryId),
  );

  r = await call("GET", "/deliveries/available", volOff.token);
  expect(
    "Volunteer with availability off sees nothing",
    r.status === 200 &&
      (r.data?.data || []).length === 0 &&
      r.data?.volunteer?.isAvailable === false,
  );

  r = await call("GET", "/deliveries/available", volNoProfile.token);
  expect(
    "Volunteer without a profile is asked to set one up",
    r.status === 200 && r.data?.volunteer?.hasProfile === false,
  );

  r = await call("PUT", `/deliveries/${deliveryId}/accept`, volOff.token);
  expect(
    "Unavailable volunteer can't accept (403)",
    r.status === 403,
    `got ${r.status}`,
  );

  // First volunteer wins
  console.log("\nFirst volunteer to accept gets it");
  const [a1, a2] = await Promise.all([
    call("PUT", `/deliveries/${deliveryId}/accept`, vol1.token),
    call("PUT", `/deliveries/${deliveryId}/accept`, vol2.token),
  ]);
  const winners = [a1, a2].filter((x) => x.status === 200);
  const losers = [a1, a2].filter((x) => x.status === 409);
  expect(
    "Exactly one of two simultaneous accepts succeeds",
    winners.length === 1 && losers.length === 1,
    `got ${a1.status} and ${a2.status}`,
  );

  const winner = a1.status === 200 ? vol1 : vol2;
  const other = winner === vol1 ? vol2 : vol1;

  r = await call("GET", "/deliveries/active", winner.token);
  expect(
    "Winner sees it as their active delivery",
    r.data?.data?._id === deliveryId,
  );

  r = await call("PUT", `/deliveries/${deliveryId}/cancel`, ngo.token);
  expect(
    "NGO can't cancel after it's accepted (409)",
    r.status === 409,
    `got ${r.status}`,
  );

  // Live trackingggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg
  console.log("\nLive tracking");
  r = await call("PUT", `/deliveries/${deliveryId}/location`, other.token, {
    lat: 23.7808,
    lng: 90.4071,
  });
  expect(
    "Only the assigned volunteer can share a location (404)",
    r.status === 404,
    `got ${r.status}`,
  );

  r = await call("PUT", `/deliveries/${deliveryId}/location`, winner.token, {
    lat: "abc",
    lng: 90.4071,
  });
  expect(
    "An invalid location is rejected (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  r = await call("PUT", `/deliveries/${deliveryId}/location`, winner.token, {
    lat: 23.7808,
    lng: 90.4071,
  });
  expect(
    "The assigned volunteer shares their location",
    r.status === 200,
    `got ${r.status} ${r.data?.message}`,
  );

  r = await call("GET", `/deliveries/${deliveryId}/track`, donor.token);
  expect(
    "Donor tracks the volunteer heading to the pickup",
    r.status === 200 &&
      r.data?.data?.active === true &&
      r.data?.data?.heading === "pickup" &&
      r.data?.data?.volunteerLocation?.lat === 23.7808,
    `got ${r.status} ${r.data?.message}`,
  );
  const route = r.data?.data?.route;
  console.log(
    route
      ? `        (route: ${route.km} km, about ${route.minutes} min, from ${route.source})`
      : "        (no route: the address wasn't found on the map, or the map services couldn't be reached)",
  );

  r = await call("GET", `/deliveries/${deliveryId}/track`, otherNgo.token);
  expect(
    "Another NGO can't track this delivery (404)",
    r.status === 404,
    `got ${r.status}`,
  );

  // Pickup code
  console.log("\nPickup with OTP");
  r = await call("POST", `/deliveries/${deliveryId}/pickup-code`, ngo.token);
  expect(
    "NGO can't create the pickup code (403)",
    r.status === 403,
    `got ${r.status}`,
  );

  r = await call("POST", `/deliveries/${deliveryId}/pickup-code`, donor.token);
  expect(
    "Donor creates the pickup code",
    r.status === 200 && /^\d{6}$/.test(r.data?.data?.otp || ""),
    `got ${r.status}`,
  );
  const pickupOtp = r.data?.data?.otp;

  r = await call("GET", "/deliveries/active", winner.token);
  expect(
    "The OTP hash is never sent to the browser",
    r.status === 200 && typeof r.data?.data?.pickupOtpHash !== "string",
  );

  const wrongOtp = pickupOtp === "000000" ? "111111" : "000000";
  r = await call("POST", `/deliveries/${deliveryId}/verify-otp`, winner.token, {
    type: "pickup",
    otp: wrongOtp,
  });
  expect(
    "Wrong pickup code is rejected (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  r = await call("POST", `/deliveries/${deliveryId}/verify-otp`, other.token, {
    type: "pickup",
    otp: pickupOtp,
  });
  expect(
    "Other volunteer can't use the code (404)",
    r.status === 404,
    `got ${r.status}`,
  );

  r = await call("POST", `/deliveries/${deliveryId}/verify-otp`, winner.token, {
    type: "handover",
    otp: pickupOtp,
  });
  expect(
    "Handover before pickup is rejected (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  r = await call("POST", `/deliveries/${deliveryId}/verify-otp`, winner.token, {
    type: "pickup",
    otp: pickupOtp,
  });
  expect(
    "Correct pickup code moves it to 'picked_up'",
    r.status === 200 && r.data?.data?.status === "picked_up",
    `got ${r.status} ${r.data?.message}`,
  );

  let saved = await FoodListing.findById(listing._id);
  expect(
    "The food listing moves to 'picked_up' too",
    saved?.status === "picked_up",
    `got ${saved?.status}`,
  );

  r = await call("GET", `/deliveries/${deliveryId}/track`, ngo.token);
  expect(
    "After pickup, the NGO tracks the volunteer heading to them",
    r.status === 200 && r.data?.data?.heading === "dropoff",
    `got ${r.status}`,
  );
  // Handover code
  console.log("\nHandover with OTP");
  r = await call("POST", `/deliveries/${deliveryId}/handover-code`, ngo.token);
  expect(
    "NGO creates the handover code",
    r.status === 200 && /^\d{6}$/.test(r.data?.data?.otp || ""),
    `got ${r.status}`,
  );
  const handoverOtp = r.data?.data?.otp;

  r = await call("POST", `/deliveries/${deliveryId}/verify-otp`, winner.token, {
    type: "handover",
    otp: handoverOtp,
  });
  expect(
    "Correct handover code moves it to 'delivered'",
    r.status === 200 && r.data?.data?.status === "delivered",
    `got ${r.status} ${r.data?.message}`,
  );

  saved = await FoodListing.findById(listing._id);
  expect(
    "The food listing moves to 'delivered', with the volunteer and time",
    saved?.status === "delivered" &&
      String(saved?.volunteer) === String(winner.id) &&
      Boolean(saved?.deliveredAt),
    `got ${saved?.status}`,
  );

  r = await call("POST", `/deliveries/${deliveryId}/verify-otp`, winner.token, {
    type: "handover",
    otp: handoverOtp,
  });
  expect(
    "A used code can't be used again (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  // History
  console.log("\nHistory");
  r = await call("GET", "/deliveries/mine", ngo.token);
  const mine = (r.data?.data || []).find((d) => d._id === deliveryId);
  expect(
    "NGO sees it as delivered in their history",
    mine?.status === "delivered",
  );

  r = await call("GET", "/deliveries/active", winner.token);
  expect(
    "Volunteer has no active delivery any more",
    r.status === 200 && r.data?.data === null,
  );

  r = await call("GET", `/deliveries/${deliveryId}/track`, ngo.token);
  expect(
    "Tracking stops once it's delivered",
    r.status === 200 && r.data?.data?.active === false,
    `got ${r.status}`,
  );

  r = await call("PUT", `/deliveries/${deliveryId}/location`, winner.token, {
    lat: 23.7808,
    lng: 90.4071,
  });
  expect(
    "The volunteer can't share a location after delivery (404)",
    r.status === 404,
    `got ${r.status}`,
  );

  const finished = await Delivery.findById(deliveryId);
  expect(
    "The volunteer's last location is cleared after delivery",
    finished?.volunteerLocation?.lat == null,
  );

  // Cancel flow on a second listing
  console.log("\nFood safety warning and cancel");
  const listing2 = await makeListing(donor, "Test vegetable khichuri");
  const claim2 = await claimAndConfirm(listing2, ngo);
  await confirmClaim(claim2, donor);
  r = await call("POST", "/deliveries/request", ngo.token, {
    claimId: claim2,
    quantityKg: 4,
    cookedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    storageCondition: "room",
  });
  const secondId = r.data?.data?._id;

  r = await call("GET", "/deliveries/available", vol1.token);
  const old = (r.data?.data || []).find((d) => d._id === secondId);
  expect(
    "Food cooked 3 hours ago at room temperature is flagged as risky",
    old?.safety?.level === "risky",
    `got ${old?.safety?.level}`,
  );
  r = await call("PUT", `/deliveries/${secondId}/cancel`, ngo.token);
  expect(
    "NGO cancels a request nobody accepted",
    r.status === 200 && r.data?.data?.status === "cancelled",
    `got ${r.status}`,
  );
};

const cleanUp = async () => {
  if (mongoose.connection.readyState !== 1) return;

  if (KEEP) {
    console.log("\n--keep used: the test data was left in the database.");
  } else {
    const userIds = created.users;
    const deliveries = await Delivery.deleteMany({ ngo: { $in: userIds } });
    await Claim.deleteMany({ foodListingId: { $in: created.listings } });
    await FoodListing.deleteMany({ _id: { $in: created.listings } });
    await VolunteerProfile.deleteMany({ userId: { $in: userIds.map(String) } });
    const users = await User.deleteMany({ _id: { $in: userIds } });
    console.log(
      `\nCleaned up ${users.deletedCount} test users, ${created.listings.length} listings and ${deliveries.deletedCount} deliveries.`,
    );
  }

  await mongoose.disconnect();
};

main()
  .catch((error) => {
    failed += 1;
    console.log(`\nStopped early: ${error.message}`);
    if (error.cause?.code === "ECONNREFUSED") {
      console.log("Is the backend running? Start it with: npm run dev");
    }
  })
  .finally(async () => {
    try {
      await cleanUp();
    } catch (error) {
      console.log(`Clean-up failed: ${error.message}`);
    }
    console.log(`\n${passed} passed, ${failed} failed`);
    process.exit(failed > 0 ? 1 : 0);
  });
