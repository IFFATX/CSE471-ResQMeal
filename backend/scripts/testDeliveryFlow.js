// End-to-end test for the Module 2 delivery feature (Member-4).
//
// 1. Start the backend in one terminal:   npm run dev
// 2. In a second terminal, from the backend folder:   node scripts/testDeliveryFlow.js
//
// It creates test users (emails ending in @resqmeal.test), runs the whole flow
// through the API, then deletes the test users and their deliveries again.
// Add --keep to leave the test data in the database:  node scripts/testDeliveryFlow.js --keep

import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config();

const API =
  process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api`;
const KEEP = process.argv.includes("--keep");
const run = Date.now();
const PASSWORD = "Test@12345";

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
  const email = `${role}.${name}.${run}@resqmeal.test`;

  const reg = await call("POST", "/auth/register", null, {
    name: `Test ${name}`,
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

  return { id: login.data.user.id, token: login.data.token };
};

const main = async () => {
  console.log(`Testing delivery flow against ${API}\n`);

  // Accounts
  const donor = await makeUser("donor", "Donor");
  const ngo = await makeUser("ngo", "NGO");
  const vol1 = await makeUser("volunteer", "VolunteerOne");
  const vol2 = await makeUser("volunteer", "VolunteerTwo");
  console.log("Created test donor, NGO and two volunteers.\n");

  const inThreeHours = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();

  const pickupBody = {
    donorId: donor.id,
    foodName: "Test chicken biryani",
    foodType: "non-veg",
    servings: 20,
    quantityKg: 6,
    pickupAddress: "House 12, Road 5, Mohakhali, Dhaka",
    pickupArea: "Mohakhali",
    dropoffAddress: "Test NGO office, Banani, Dhaka",
    pickupDeadline: inThreeHours,
  };

  // Security checks
  console.log("Security");
  let r = await call("GET", "/deliveries/available", null);
  expect("No token is rejected (401)", r.status === 401, `got ${r.status}`);

  r = await call("POST", "/deliveries/request", donor.token, pickupBody);
  expect(
    "A donor can't request a pickup (403)",
    r.status === 403,
    `got ${r.status}`,
  );

  // NGO requests pickup
  console.log("\nNGO requests a pickup");
  r = await call("POST", "/deliveries/request", ngo.token, {
    ...pickupBody,
    servings: 0,
  });
  expect(
    "Invalid servings are rejected (400)",
    r.status === 400,
    `got ${r.status}`,
  );

  r = await call("POST", "/deliveries/request", ngo.token, pickupBody);
  expect(
    "NGO requests a pickup (201)",
    r.status === 201,
    `got ${r.status} ${r.data?.message}`,
  );
  const deliveryId = r.data?.data?._id;
  expect("New delivery is 'requested'", r.data?.data?.status === "requested");

  // Volunteers see it
  console.log("\nVolunteers see the request");
  r = await call("GET", "/deliveries/available?area=mohakhali", vol1.token);
  const seen = (r.data?.data || []).some((d) => d._id === deliveryId);
  expect(
    "Volunteer in Mohakhali sees it",
    r.status === 200 && seen,
    `got ${r.status}`,
  );

  r = await call("GET", "/deliveries/available?area=Banani", vol1.token);
  const seenElsewhere = (r.data?.data || []).some((d) => d._id === deliveryId);
  expect(
    "Volunteer filtering by Banani doesn't see it",
    r.status === 200 && !seenElsewhere,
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

  // Pickup code
  console.log("\nPickup with OTP");
  r = await call("POST", `/deliveries/${deliveryId}/verify-otp`, winner.token, {
    type: "pickup",
    otp: "123456",
  });
  expect(
    "Verifying before a code exists fails (400)",
    r.status === 400,
    `got ${r.status}`,
  );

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

  // Cancel flow on a second request
  console.log("\nCancel");
  r = await call("POST", "/deliveries/request", ngo.token, pickupBody);
  const secondId = r.data?.data?._id;
  r = await call("PUT", `/deliveries/${secondId}/cancel`, ngo.token);
  expect(
    "NGO cancels a request nobody accepted",
    r.status === 200 && r.data?.data?.status === "cancelled",
    `got ${r.status}`,
  );
};

const cleanUp = async () => {
  if (KEEP) {
    console.log(
      "\n--keep used: test users and deliveries were left in the database.",
    );
    return;
  }

  if (!process.env.MONGO_URI) {
    console.log("\nMONGO_URI not found, so test data was not deleted.");
    return;
  }

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  const testUsers = await db
    .collection("users")
    .find({ email: { $regex: `\\.${run}@resqmeal\\.test$` } })
    .project({ _id: 1 })
    .toArray();
  const ids = testUsers.map((u) => u._id);

  const deliveries = await db
    .collection("deliveries")
    .deleteMany({ ngo: { $in: ids } });
  const users = await db.collection("users").deleteMany({ _id: { $in: ids } });

  console.log(
    `\nCleaned up ${users.deletedCount} test users and ${deliveries.deletedCount} test deliveries.`,
  );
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
