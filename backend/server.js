import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import deliveryRoutes from "./routes/deliveryRoutes.js";
import ngoRoutes from "./routes/ngoRoutes.js";
import mapRoutes from "./routes/mapRoutes.js";

dotenv.config();

const app = express();

// Middleware MUST come before routes
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);

// Dashboard routes
app.use("/api/dashboard", dashboardRoutes);

// Volunteer Delivery routes
app.use("/api/deliveries", deliveryRoutes);

// NGO profile routes
app.use("/api/ngo", ngoRoutes);

// Interactive Nearby Map routes
app.use("/api/map", mapRoutes);

// Test route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to ResQMeal API!",
  });
});

// Start server after database connects
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log("🚀 ResQMeal Backend Server Started!!!!!!!!!!!!!!!!");
      console.log(`🌐 Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
