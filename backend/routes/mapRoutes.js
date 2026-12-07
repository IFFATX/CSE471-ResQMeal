import express from 'express'
import { protect } from '../middleware/authMiddleware.js'
import {
  getNearbyListings,
  seedNearbyListings,
} from '../controllers/mapController.js'

const router = express.Router()

// Any logged-in user (Donor, NGO, Volunteer) can view nearby food listings
router.get('/nearby', protect, getNearbyListings)

// Helper endpoint to populate demo listings around a location
router.post('/seed', protect, seedNearbyListings)

export default router
