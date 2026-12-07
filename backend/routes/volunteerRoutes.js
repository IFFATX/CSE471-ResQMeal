import express from 'express'
import {
  createVolunteerProfile,
  getVolunteerProfile,
  updateVolunteerProfile,
  toggleAvailability,
} from '../controllers/volunteerController.js'

const router = express.Router()

// Create profile
router.post('/profile', createVolunteerProfile)

// Get profile (works with or without ID parameter!)
router.get('/profile', getVolunteerProfile)
router.get('/profile/:id', getVolunteerProfile)

// Update profile (works with or without ID parameter!)
router.put('/profile', updateVolunteerProfile)
router.put('/profile/:id', updateVolunteerProfile)

// Toggle availability (works with or without ID parameter!)
router.patch('/profile/availability', toggleAvailability)
router.patch('/profile/:id/availability', toggleAvailability)

export default router
