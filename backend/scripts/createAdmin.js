// Creates (or updates) an admin account, because the Register page does not allow "admin".
// Run from the backend folder:
//   node scripts/createAdmin.js
//   node scripts/createAdmin.js "Admin Name" admin@email.com Password123
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

const [name = "ResQMeal Admin", email = "admin.1033@test.com", password = "Admin@1234"] = process.argv.slice(2);

const run = async () => {
  if (password.length < 8) {
    console.log("Password must be at least 8 characters.");
    return;
  }

  await mongoose.connect(process.env.MONGO_URI);

  const hashedPassword = await bcrypt.hash(password, 12);
  const existing = await User.findOne({ email: email.toLowerCase().trim() });

  if (existing) {
    existing.set({ role: "admin", password: hashedPassword, isVerified: true, isApproved: true });
    await existing.save();
    console.log(`Updated ${existing.email} to admin.`);
  } else {
    await User.create({
      name,
      email: email.toLowerCase().trim(),
      phone: "01700000000",
      password: hashedPassword,
      role: "admin",
      isVerified: true,
      isApproved: true,
    });
    console.log(`Created admin ${email}`);
  }

  console.log(`Log in with: ${email} / ${password}`);
};

run()
  .catch((error) => console.error("Error:", error.message))
  .finally(() => mongoose.disconnect());
