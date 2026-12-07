
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import connectDB from './config/db.js'
import authRoutes from './routes/authRoutes.js'

import foodRoutes from "./routes/foodRoutes.js";
import impactRoutes from "./routes/impactRoutes.js";
import verificationRoutes from "./routes/verificationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";

dotenv.config()

const app = express()

// Middleware MUST come before routes
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}))

app.use(express.json())

// Authentication routes
app.use('/api/auth', authRoutes)

app.use("/uploads", express.static("uploads"));
app.use("/api/food", foodRoutes);
app.use("/api/impact", impactRoutes);
app.use("/api/verification", verificationRoutes);
app.use("/api/admin", adminRoutes);

// Test route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to ResQMeal API!',
  })
})

// Start server after database connects
const startServer = async () => {
  try {
    await connectDB()

    const PORT = process.env.PORT || 5000

    app.listen(PORT, () => {
      console.log('🚀 ResQMeal Backend Server Started!!!!!!!!!!!!!!!!')
      console.log(`🌐 Server running at http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('Server startup failed:', error.message)
    process.exit(1)
  }
}

startServer()
