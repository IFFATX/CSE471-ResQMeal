import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import dns from "dns";
import bcrypt from "bcryptjs";
import path from "path";
import { fileURLToPath } from "url";
import connectDB from "./config/db.js";
import User from "./models/User.js";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import deliveryRoutes from "./routes/deliveryRoutes.js";
import volunteerRoutes from "./routes/volunteerRoutes.js";
import foodClaimRoutes from "./routes/foodClaimRoutes.js";
import ngoRoutes from "./routes/ngoRoutes.js";
import mapRoutes from "./routes/mapRoutes.js";
import { seedSampleFoodListings } from "./controllers/foodClaimController.js";

import foodRoutes from "./routes/foodRoutes.js";
import { expireFoodListings } from "./controllers/foodController.js";
import impactRoutes from "./routes/impactRoutes.js";
import verificationRoutes from "./routes/verificationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import matchingRoutes from "./routes/matchingRoutes.js";

import reportRoutes from "./routes/reportRoutes.js";
import { startMonthlyReportJob } from "./utils/monthlyReportJob.js";

dotenv.config();

// Use Google DNS to ensure MongoDB SRV records resolve correctly
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const seedDemoAdmin = async () => {
  const existing = await User.findOne({ email: "admin@resqmeal.com" });
  if (!existing) {
    const hashedPassword = await bcrypt.hash("Admin@1234", 12);
    await User.create({
      name: "Demo Admin",
      email: "admin@resqmeal.com",
      phone: "01700000000",
      password: hashedPassword,
      role: "admin",
      isVerified: true,
      isApproved: true,
    });
    console.log("Demo admin seeded: admin@resqmeal.com / Admin@1234");
  }
};

const app = express();

// Middleware MUST come before routes
const allowedOrigins =
  process.env.NODE_ENV === "production" ? true : "http://localhost:5173";

app.use(cors({ origin: allowedOrigins, credentials: true }));

app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);

// Member 1: food listings, impact, verification and admin (Modules 1, 2, 3)
app.use("/uploads", express.static("uploads"));
app.use("/api/impact", impactRoutes);
app.use("/api/verification", verificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reports", reportRoutes);

// Dashboard routes
app.use("/api/dashboard", dashboardRoutes);

// Volunteer Delivery routes
app.use("/api/deliveries", deliveryRoutes);

// NGO profile routes
app.use("/api/ngo", ngoRoutes);

// Interactive Nearby Map routes
app.use("/api/map", mapRoutes);

// Volunteer Profile & Food Claim routes
app.use("/api/volunteer", volunteerRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/matching", matchingRoutes);
app.use("/api", foodClaimRoutes);

// Member 1 food listing routes (after foodClaimRoutes so /api/food/available goes to the claims feature)
app.use("/api/food", foodRoutes);

// Serve React frontend in production
if (process.env.NODE_ENV === "production") {
  const frontendDist = path.join(__dirname, "..", "frontend", "dist");
  app.use(express.static(frontendDist));
  // Catch-all: serve index.html for any non-API route (SPA routing)
  app.use((req, res) => {
    res.sendFile(path.join(frontendDist, "index.html"));
  });
} else {
  // Test route
  app.get("/", (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome to ResQMeal API!",
    });
  });
}

// Start server after database connects
const startServer = async () => {
  try {
    await connectDB();
    await seedSampleFoodListings();
    await seedDemoAdmin();
    await expireFoodListings();
    const listingExpiryTimer = setInterval(() => {
      expireFoodListings().catch((error) => {
        console.error("Automatic food listing expiry failed:", error.message);
      });
    }, 60_000);
    listingExpiryTimer.unref();
    startMonthlyReportJob();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(
        "🚀 ResQMeal Backend Server Started!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!",
      );
      console.log(`🌐 Server runningggggggg at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
