import express from 'express'
import {
  getAvailableFoodListings,
  submitFoodClaim,
  getNgoClaims,
  getDonorReviewQueue,
  reviewClaim,
  cancelClaim,
} from '../controllers/foodClaimController.js'

const router = express.Router()

// Food Listings
router.get('/food/available', getAvailableFoodListings)

// Claims
router.post('/claims/request', submitFoodClaim)
router.get('/claims/review-queue', getDonorReviewQueue)
router.get('/claims/ngo', getNgoClaims)
router.get('/claims/ngo/:ngoName', getNgoClaims)
router.patch('/claims/review', reviewClaim)
router.patch('/claims/:id/review', reviewClaim)
router.patch('/claims/cancel', cancelClaim)
router.patch('/claims/:id/cancel', cancelClaim)

export default router
