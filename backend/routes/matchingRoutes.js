import express from 'express'
import {
  getMatchesForListing,
  getMatchingOverview,
  notifyMatchedNgo,
} from '../controllers/matchingController.js'

const router = express.Router()

router.get('/overview', getMatchingOverview)
router.get('/listing/:id', getMatchesForListing)
router.post('/notify/:listingId/:ngoProfileId', notifyMatchedNgo)

export default router
