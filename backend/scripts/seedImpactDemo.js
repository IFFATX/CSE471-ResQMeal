// Adds demo "delivered" listings so the impact dashboard has data to show.
// Run from the backend folder:  node scripts/seedImpactDemo.js
import "dotenv/config";
import mongoose from "mongoose";
import "../models/User.js";
import FoodListing from "../models/FoodListing.js";

const FOODS = [
  ["Vegetable Khichuri", "veg"], ["Chicken Biryani", "non-veg"], ["Dal & Rice", "veg"],
  ["Egg Curry", "non-veg"], ["Mixed Vegetable", "veg"], ["Beef Tehari", "non-veg"],
];

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const User = mongoose.model("User");

  const donors = await User.find({ role: /^donor$/i });
  const volunteers = await User.find({ role: /^volunteer$/i });
  if (!donors.length || !volunteers.length) {
    console.log("Register at least 1 Donor and 1 Volunteer account first, then run this again.");
    return mongoose.disconnect();
  }

  await FoodListing.deleteMany({ description: "DEMO DATA" });

  const now = new Date();
  const perMonth = [3, 3, 4, 4, 5, 6]; // oldest month -> current month
  const hour = 60 * 60 * 1000;
  const docs = [];

  perMonth.forEach((count, idx) => {
    const monthsAgo = perMonth.length - 1 - idx;
    for (let k = 0; k < count; k++) {
      let created = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 2 + k * 4, 12);
      if (created > now) created = new Date(now.getTime() - (k + 2) * hour);
      const [foodName, foodType] = FOODS[(idx + k) % FOODS.length];

      docs.push({
        donor: donors[k % donors.length]._id,
        foodName,
        foodType,
        servings: 20 + ((idx * 7 + k * 13) % 60),
        pickupStart: new Date(created.getTime() + 2 * hour),
        pickupEnd: new Date(created.getTime() + 5 * hour),
        expiryTime: new Date(created.getTime() + 8 * hour),
        photos: [],
        description: "DEMO DATA",
        pickupAddress: "Dhanmondi, Dhaka",
        status: "delivered",
        volunteer: volunteers[(k + idx) % volunteers.length]._id,
        deliveredAt: new Date(created.getTime() + 6 * hour),
        createdAt: created,
        updatedAt: created,
      });
    }
  });

  await FoodListing.collection.insertMany(docs);
  console.log(`Added ${docs.length} demo delivered listings for ${donors.length} donor(s) and ${volunteers.length} volunteer(s).`);
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error("Seeding failed:", err.message);
  process.exit(1);
});
