import jwt from 'jsonwebtoken'
import FoodListing from '../models/FoodListing.js'
import Claim from '../models/Claim.js'
import User from '../models/User.js'
import { expireFoodListings } from './foodController.js'
import {
  notifyClaimSubmitted,
  notifyClaimReviewed,
  notifyClaimCancelled,
} from '../utils/notificationService.js'

async function extractOptionalUser(req) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null
    const token = authHeader.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findById(decoded.id).select('-password').lean()
    return user || null
  } catch {
    return null
  }
}

const normalizeStatus = (status) => {
  const s = (status || '').toLowerCase()
  if (s === 'available') return 'Available'
  if (s === 'claimed') return 'Claimed'
  if (s === 'completed' || s === 'delivered') return 'Completed'
  return status || 'Available'
}

const mapCategoryFromFoodType = (foodType) => {
  const t = (foodType || '').toLowerCase()
  if (t === 'veg') return 'Vegetarian'
  if (t === 'non-veg') return 'Cooked Meal'
  return 'Cooked Meal'
}

const normalizeFoodListing = (doc, donorMap = new Map()) => {
  if (!doc) return null
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc
  const servings = plain.servingsCount ?? plain.servings ?? 20
  const donorName =
    plain.donorName ||
    (plain.donor ? donorMap.get(String(plain.donor)) : null) ||
    'ResQMeal Donor'

  let deadline = plain.pickupDeadline
  if (!deadline && plain.pickupEnd) {
    deadline = new Date(plain.pickupEnd).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return {
    ...plain,
    foodName: plain.foodName || plain.title || 'Food Donation',
    foodCategory: plain.foodCategory || mapCategoryFromFoodType(plain.foodType),
    donorName,
    servingsCount: servings,
    quantity: plain.quantity || `${servings} servings`,
    pickupLocation:
      plain.pickupLocation || plain.pickupAddress || plain.address || 'Dhaka',
    pickupDeadline: plain.pickupDeadline || plain.pickupWindow || deadline || 'Today',
    freshnessNote:
      plain.freshnessNote || plain.description || 'Prepared today - Safe to share',
    status: normalizeStatus(plain.status),
  }
}

// Initial seed helper to populate sample listings matching the Figma design
export const seedSampleFoodListings = async () => {
  const count = await FoodListing.countDocuments()
  if (count === 0) {
    await FoodListing.insertMany([
      {
        foodName: 'Chicken biryani',
        foodCategory: 'Cooked Meal',
        donorName: 'Dhanmondi Kitchen',
        quantity: '40 servings',
        servingsCount: 40,
        pickupLocation: 'Dhanmondi - 1.2 km',
        pickupDeadline: 'By 9:00 PM',
        freshnessNote: 'Prepared today - Safe to share',
        status: 'Available',
      },
      {
        foodName: 'Fresh bread & rolls',
        foodCategory: 'Bakery',
        donorName: 'Bread & Beyond',
        quantity: '50 portions',
        servingsCount: 50,
        pickupLocation: 'Dhanmondi - 1.8 km',
        pickupDeadline: 'By 8:30 PM',
        freshnessNote: 'Prepared today - Safe to share',
        status: 'Available',
      },
      {
        foodName: 'Rice & vegetable curry',
        foodCategory: 'Vegetarian',
        donorName: 'Community Table',
        quantity: '30 servings',
        servingsCount: 30,
        pickupLocation: 'Kalabagan - 2.4 km',
        pickupDeadline: 'By 9:30 PM',
        freshnessNote: 'Prepared today - Safe to share',
        status: 'Available',
      },
    ])
    console.log('Sample food listings seeded successfully!')
  }
}

// @desc    Get food listings (defaults to Available; supports ?status=Claimed|All)
// @route   GET /api/food/available
export const getAvailableFoodListings = async (req, res) => {
  try {
    await expireFoodListings()
    const { category, foodType, search, status, minServings, expiringSoon, lat, lng, sort } = req.query
    const filter = {}

    if (status && status !== 'All') {
      filter.status = { $in: [status, status.toLowerCase()] }
    } else if (!status) {
      filter.status = { $in: ['Available', 'available'] }
    }
    if (foodType && !['veg', 'non-veg'].includes(foodType)) {
      return res.status(400).json({ success: false, message: 'foodType must be veg or non-veg.' })
    }
    if (foodType) filter.foodType = foodType

    if (category && category !== 'All food types') {
      if (category === 'Vegetarian') {
        filter.$or = [{ foodCategory: 'Vegetarian' }, { foodType: 'veg' }]
      } else if (category === 'Cooked Meal') {
        filter.$or = [{ foodCategory: 'Cooked Meal' }, { foodType: 'non-veg' }]
      } else {
        filter.foodCategory = category
      }
    }

    const rawListings = await FoodListing.collection
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray()

    const donorIds = [
      ...new Set(rawListings.map((d) => d.donor).filter(Boolean)),
    ]
    const donorMap = new Map()
    if (donorIds.length > 0) {
      const donors = await User.find({ _id: { $in: donorIds } })
        .select('name')
        .lean()
      donors.forEach((u) => donorMap.set(String(u._id), u.name))
    }

    let listings = rawListings.map((doc) => normalizeFoodListing(doc, donorMap))

    if (search && search.trim()) {
      const q = search.trim().toLowerCase()
      listings = listings.filter(
        (item) =>
          (item.foodName || '').toLowerCase().includes(q) ||
          (item.donorName || '').toLowerCase().includes(q) ||
          (item.pickupLocation || '').toLowerCase().includes(q)
      )
    }

    let minimumServings
    if (minServings !== undefined && minServings !== '') {
      minimumServings = Number(minServings)
      if (!Number.isInteger(minimumServings) || minimumServings < 1) {
        return res.status(400).json({ success: false, message: 'minServings must be a positive whole number.' })
      }
      listings = listings.filter((item) => (item.servingsCount || 0) >= minimumServings)
    }

    if (expiringSoon === 'true') {
      const soon = Date.now() + 6 * 60 * 60 * 1000
      listings = listings.filter((item) => {
        const expiry = new Date(item.expiryTime).getTime()
        return Number.isFinite(expiry) && expiry > Date.now() && expiry <= soon
      })
    }

    if (sort === 'expiry') {
      listings.sort((a, b) => {
        const aExpiry = new Date(a.expiryTime).getTime()
        const bExpiry = new Date(b.expiryTime).getTime()
        return (Number.isFinite(aExpiry) ? aExpiry : Infinity) -
          (Number.isFinite(bExpiry) ? bExpiry : Infinity)
      })
    } else if (sort === 'distance') {
      const fromLat = Number(lat)
      const fromLng = Number(lng)
      if (!Number.isFinite(fromLat) || fromLat < -90 || fromLat > 90 ||
          !Number.isFinite(fromLng) || fromLng < -180 || fromLng > 180) {
        return res.status(400).json({
          success: false,
          message: 'Valid lat and lng are required to sort by distance.',
        })
      }

      const distanceFrom = (item) => {
        const coordinates = item.location?.coordinates
        if (!Array.isArray(coordinates) || coordinates.length !== 2) return Infinity
        const [toLng, toLat] = coordinates.map(Number)
        if (!Number.isFinite(toLat) || !Number.isFinite(toLng)) return Infinity
        const radians = (value) => (value * Math.PI) / 180
        const dLat = radians(toLat - fromLat)
        const dLng = radians(toLng - fromLng)
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(radians(fromLat)) * Math.cos(radians(toLat)) * Math.sin(dLng / 2) ** 2
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      }
      listings.sort((a, b) => distanceFrom(a) - distanceFrom(b))
    } else if (sort && sort !== 'newest') {
      return res.status(400).json({ success: false, message: 'sort must be expiry, distance, or newest.' })
    }

    return res.status(200).json({
      success: true,
      count: listings.length,
      data: listings,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// @desc    Submit a claim for an available food listing (NGO action)
// @route   POST /api/claims/request
export const submitFoodClaim = async (req, res) => {
  try {
    await expireFoodListings()
    const { foodListingId, ngoName, ngoUserId, requestedServings, notes } = req.body
    const trimmedNgo = (ngoName || '').trim()

    if (!trimmedNgo) {
      return res.status(400).json({
        success: false,
        message: 'NGO name is required to submit a claim.',
      })
    }

    if (!foodListingId || foodListingId.length !== 24) {
      return res.status(400).json({
        success: false,
        message: 'Valid foodListingId is required.',
      })
    }

    const foodItem = await FoodListing.findById(foodListingId).lean()
    if (!foodItem) {
      return res.status(404).json({
        success: false,
        message: 'Food listing not found.',
      })
    }

    if (normalizeStatus(foodItem.status) !== 'Available') {
      return res.status(409).json({
        success: false,
        message: `This listing is already ${foodItem.status} and cannot be claimed.`,
      })
    }

    // Prevent duplicate active Pending claim by the same NGO on the same listing
    const existingPending = await Claim.findOne({
      foodListingId: foodItem._id,
      ngoName: trimmedNgo,
      status: 'Pending',
    })

    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: `You already have an active pending claim (${existingPending.claimReference}) for this listing.`,
      })
    }

    const randomSuffix = Math.floor(1000 + Math.random() * 9000)
    const claimReference = `RQ-${randomSuffix}`

    // Only store ngoUserId if it belongs to an actual NGO user.
    // (Same-browser donor sessions can otherwise pollute this field.)
    let validatedNgoUserId = null
    if (ngoUserId && String(ngoUserId).length === 24) {
      const ngoUser = await User.findById(ngoUserId).select('role').lean()
      if (ngoUser?.role === 'ngo') validatedNgoUserId = ngoUser._id
    }

    const newClaim = await Claim.create({
      foodListingId: foodItem._id,
      ngoUserId: validatedNgoUserId,
      ngoName: trimmedNgo,
      claimReference,
      requestedServings:
        requestedServings || foodItem.servingsCount || foodItem.servings || 20,
      notes: notes || 'Standard NGO relief pickup',
      status: 'Pending',
    })

    // Fire push + in-app notification to Donor for the new claim
    await notifyClaimSubmitted({ claim: newClaim, foodItem })

    return res.status(201).json({
      success: true,
      message: 'Claim request submitted and pending donor confirmation.',
      data: newClaim,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// @desc    Get claims by NGO name (strictly filtered by ngoName)
// @route   GET /api/claims/ngo or /api/claims/ngo/:ngoName
export const getNgoClaims = async (req, res) => {
  try {
    let ngo = req.params.ngoName || req.query.ngoName || ''
    if (ngo.includes(':') || ngo === 'undefined') {
      ngo = ''
    }

    const filter = ngo ? { ngoName: ngo.trim() } : {}

    const claims = await Claim.find(filter)
      .populate('foodListingId')
      .sort({ createdAt: -1 })
      .lean()

    const normalizedClaims = claims.map((c) => ({
      ...c,
      foodListingId: normalizeFoodListing(c.foodListingId),
    }))

    return res.status(200).json({
      success: true,
      count: normalizedClaims.length,
      data: normalizedClaims,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// @desc    Get pending (or filtered) claims for Donor Review (scoped to authenticated donor's own listings)
// @route   GET /api/claims/review-queue
export const getDonorReviewQueue = async (req, res) => {
  try {
    const user = await extractOptionalUser(req)
    if (!user) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: [],
      })
    }

    const { status } = req.query
    const filter = status ? { status } : { status: 'Pending' }

    if (user.role === 'donor') {
      const myListings = await FoodListing.find({ donor: user._id })
        .select('_id')
        .lean()
      const myListingIds = myListings.map((l) => l._id)
      if (myListingIds.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          data: [],
        })
      }
      filter.foodListingId = { $in: myListingIds }
    } else if (user.role !== 'admin') {
      return res.status(200).json({
        success: true,
        count: 0,
        data: [],
      })
    }

    const claims = await Claim.find(filter)
      .populate('foodListingId')
      .sort({ createdAt: -1 })
      .lean()

    const normalizedClaims = claims.map((c) => ({
      ...c,
      foodListingId: normalizeFoodListing(c.foodListingId),
    }))

    return res.status(200).json({
      success: true,
      count: normalizedClaims.length,
      data: normalizedClaims,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// @desc    Review & Confirm/Reject claim (Donor action)
// @route   PATCH /api/claims/review or /api/claims/:id/review
export const reviewClaim = async (req, res) => {
  try {
    await expireFoodListings()
    const { id } = req.params
    const { status } = req.body

    if (!['Confirmed', 'Rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Review status must be either "Confirmed" or "Rejected".',
      })
    }

    let claim = null
    if (id && id.length === 24) {
      claim = await Claim.findById(id)
    }

    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Claim not found.',
      })
    }

    if (claim.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: `Cannot review this claim because it is already ${claim.status}.`,
      })
    }

    const foodItem = await FoodListing.findById(claim.foodListingId).lean()
    if (!foodItem) {
      return res.status(404).json({
        success: false,
        message: 'Associated food listing not found.',
      })
    }

    const user = await extractOptionalUser(req)
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Please log in as the listing owner to confirm or reject claims.',
      })
    }
    if (user.role !== 'admin') {
      const isOwner =
        user.role === 'donor' &&
        foodItem.donor &&
        String(foodItem.donor) === String(user._id)
      if (!isOwner) {
        return res.status(403).json({
          success: false,
          message: 'You can only confirm or reject claims on your own food listings.',
        })
      }
    }

    if (status === 'Confirmed') {
      if (normalizeStatus(foodItem.status) !== 'Available') {
        return res.status(409).json({
          success: false,
          message: `Cannot confirm because listing is already ${foodItem.status}.`,
        })
      }

      claim.status = 'Confirmed'
      await claim.save()

      // Move listing from Available to Claimed (preserve schema casing)
      const nextStatus = foodItem.foodCategory ? 'Claimed' : 'claimed'
      await FoodListing.collection.updateOne(
        { _id: foodItem._id },
        { $set: { status: nextStatus } }
      )

      // Auto-reject any other pending claims for the same listing and notify those NGOs
      const otherPendingClaims = await Claim.find({
        foodListingId: foodItem._id,
        _id: { $ne: claim._id },
        status: 'Pending',
      })

      if (otherPendingClaims.length > 0) {
        await Claim.updateMany(
          {
            foodListingId: foodItem._id,
            _id: { $ne: claim._id },
            status: 'Pending',
          },
          { status: 'Rejected' }
        )
        await Promise.all(
          otherPendingClaims.map((otherClaim) =>
            notifyClaimReviewed({ claim: otherClaim, foodItem, decision: 'Rejected' })
          )
        )
      }

      // Notify winning NGO of confirmation
      await notifyClaimReviewed({ claim, foodItem, decision: 'Confirmed' })
    } else {
      claim.status = 'Rejected'
      await claim.save()

      // Notify NGO of rejection
      await notifyClaimReviewed({ claim, foodItem, decision: 'Rejected' })
    }

    return res.status(200).json({
      success: true,
      message:
        status === 'Confirmed'
          ? 'Claim confirmed! Food listing moved from Available to Claimed.'
          : 'Claim rejected. Food listing remains Available.',
      data: claim,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// @desc    Cancel an active claim (NGO action)
// @route   PATCH /api/claims/cancel or /api/claims/:id/cancel
export const cancelClaim = async (req, res) => {
  try {
    const { id } = req.params

    let claim = null
    if (id && id.length === 24) {
      claim = await Claim.findById(id)
    }

    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Claim not found.',
      })
    }

    if (claim.status !== 'Pending' && claim.status !== 'Confirmed') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a claim that is already ${claim.status}.`,
      })
    }

    const wasConfirmed = claim.status === 'Confirmed'
    claim.status = 'Cancelled'
    await claim.save()

    // Restore listing to Available if this claim had locked it as Claimed
    const existingFood = await FoodListing.findById(claim.foodListingId).lean()
    if (wasConfirmed) {
      const restoreStatus = existingFood?.foodCategory ? 'Available' : 'available'
      await FoodListing.collection.updateOne(
        { _id: claim.foodListingId },
        { $set: { status: restoreStatus } }
      )
    }

    // Notify Donor (and NGO history) of cancellation
    await notifyClaimCancelled({ claim, foodItem: existingFood, wasConfirmed })

    return res.status(200).json({
      success: true,
      message: wasConfirmed
        ? 'Claim cancelled and food listing restored to Available.'
        : 'Pending claim cancelled.',
      data: claim,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
