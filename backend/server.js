import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import dns from 'dns'
import bcrypt from 'bcryptjs'
import path from 'path'
import { fileURLToPath } from 'url'
import connectDB from './config/db.js'
import User from './models/User.js'
import authRoutes from './routes/authRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import deliveryRoutes from './routes/deliveryRoutes.js'
import volunteerRoutes from './routes/volunteerRoutes.js'
import foodClaimRoutes from './routes/foodClaimRoutes.js'
import foodRoutes from './routes/foodRoutes.js'
import ngoRoutes from './routes/ngoRoutes.js'
import mapRoutes from './routes/mapRoutes.js'
import { seedSampleFoodListings, expireFoodListings } from './controllers/foodClaimController.js'

dotenv.config()

// Use Google DNS to ensure MongoDB SRV records resolve correctly
dns.setServers(['8.8.8.8', '8.8.4.4'])

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const seedDemoAdmin = async () => {
  const existing = await User.findOne({ email: 'admin@resqmeal.com' })
  if (!existing) {
    const hashedPassword = await bcrypt.hash('Admin@1234', 12)
    await User.create({
      name: 'Demo Admin',
      email: 'admin@resqmeal.com',
      phone: '01700000000',
      password: hashedPassword,
      role: 'admin',
      isVerified: true,
      isApproved: true,
    })
    console.log('Demo admin seeded: admin@resqmeal.com / Admin@1234')
  }
}

const app = express()

// Middleware MUST come before routes
const allowedOrigins =
  process.env.NODE_ENV === 'production'
    ? true
    : 'http://localhost:5173'

app.use(cors({ origin: allowedOrigins, credentials: true }))

app.use(express.json())

// Authentication routes
app.use('/api/auth', authRoutes)

// Dashboard routes
app.use('/api/dashboard', dashboardRoutes)

// Volunteer Delivery routes
app.use('/api/deliveries', deliveryRoutes)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))
app.use('/api/food', foodRoutes)

// NGO profile routes
app.use('/api/ngo', ngoRoutes)

// Interactive Nearby Map routes
app.use('/api/map', mapRoutes)

// Volunteer Profile & Food Claim routes
app.use('/api/volunteer', volunteerRoutes)
app.use('/api', foodClaimRoutes)

// Serve React frontend in production
if (process.env.NODE_ENV === 'production') {
  const frontendDist = path.join(__dirname, '..', 'frontend', 'dist')
  app.use(express.static(frontendDist))
  // Catch-all: serve index.html for any non-API route (SPA routing)
  app.use((req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'))
  })
} else {
  // Test route
  app.get('/', (req, res) => {
    res.status(200).json({
      success: true,
      message: 'Welcome to ResQMeal API!',
    })
  })
}

// Start server after database connects
const startServer = async () => {
  try {
    await connectDB()
    await seedSampleFoodListings()
    await expireFoodListings()
    const expiryTimer = setInterval(() => {
      expireFoodListings().catch((error) =>
        console.error('Automatic food listing expiry failed:', error.message)
      )
    }, 60 * 1000)
    expiryTimer.unref()
    await seedDemoAdmin()

    const PORT = process.env.PORT || 5000

    app.listen(PORT, () => {
      console.log('🚀 ResQMeal Backend Server Started!')
      console.log(`🌐 Server running at http://localhost:${PORT}`)
    })
  } catch (error) {
    console.error('Server startup failed:', error.message)
    process.exit(1)
  }
}

startServer()
