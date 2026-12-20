import express from 'express'
import { protect } from '../middleware/authMiddleware.js'
import {
  getNearbyListings,
  geocodeAddress,
  reverseGeocode,
} from '../controllers/mapController.js'

const router = express.Router()

// Any logged-in user (Donor, NGO, Volunteer) can view nearby food listings
router.get('/nearby', protect, getNearbyListings)
router.get('/geocode', protect, geocodeAddress)
router.get('/reverse-geocode', protect, reverseGeocode)


export default router
