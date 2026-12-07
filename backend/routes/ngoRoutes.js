import express from 'express'
import { protect, authorizeRoles } from '../middleware/authMiddleware.js'
import {
  getMyNgoProfile,
  upsertMyNgoProfile,
} from '../controllers/ngoController.js'

const router = express.Router()

// All routes below require a logged-in NGO user
router.use(protect, authorizeRoles('ngo'))

router.get('/profile', getMyNgoProfile)
router.post('/profile', upsertMyNgoProfile)
router.put('/profile', upsertMyNgoProfile)

export default router
