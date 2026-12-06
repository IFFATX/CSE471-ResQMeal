import FoodListing from '../models/FoodListing.js'
import Claim from '../models/Claim.js'
import User from '../models/User.js'
import mongoose from 'mongoose'

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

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

export const expireFoodListings = async () => {
  const now = new Date()
  await FoodListing.updateMany(
    {
      expiryTime: { $lte: now },
      status: { $in: ['Available', 'available', 'Claimed', 'claimed'] },
    },
    { $set: { status: 'expired' } }
  )

  const expiredListings = await FoodListing.find({
    expiryTime: { $lte: now },
    status: 'expired',
  }).select('_id')
  const expiredIds = expiredListings.map((listing) => listing._id)
  await Claim.updateMany(
    { foodListingId: { $in: expiredIds }, status: 'Pending' },
    { $set: { status: 'Rejected' } }
  )
  await Claim.updateMany(
    { foodListingId: { $in: expiredIds }, status: 'Confirmed' },
    { $set: { status: 'Cancelled' } }
  )
}

const validateListingPayload = (body) => {
  const foodName = String(body.foodName || body.title || '').trim()
  const foodType = body.foodType
  const servings = Number(body.servings ?? body.servingsCount)
  const expiryTime = new Date(body.expiryTime)
  const pickupStart = new Date(body.pickupStart)
  const pickupEnd = new Date(body.pickupEnd)
  const pickupAddress = String(
    body.pickupAddress || body.address || body.pickupLocation || ''
  ).trim()
  let coordinates = body.location?.coordinates

  if (!foodName) return { error: 'Food name is required.' }
  if (!['veg', 'non-veg'].includes(foodType)) return { error: 'Food type must be veg or non-veg.' }
  if (!Number.isInteger(servings) || servings < 1) return { error: 'Servings must be a whole number of at least 1.' }
  if (
    !Number.isFinite(pickupStart.getTime()) ||
    !Number.isFinite(pickupEnd.getTime()) ||
    pickupEnd <= pickupStart
  ) {
    return { error: 'Pickup end time must be after the pickup start time.' }
  }
  if (
    !Number.isFinite(expiryTime.getTime()) ||
    expiryTime <= new Date() ||
    expiryTime < pickupEnd
  ) {
    return { error: 'Expiry time must be a valid future date and time.' }
  }
  if (typeof body.location === 'string') {
    try {
      coordinates = JSON.parse(body.location)?.coordinates
    } catch {
      return { error: 'Pickup location is invalid.' }
    }
  }
  if (
    coordinates !== undefined &&
    (!Array.isArray(coordinates) ||
      coordinates.length !== 2 ||
      !Number.isFinite(Number(coordinates[0])) ||
      !Number.isFinite(Number(coordinates[1])) ||
      Number(coordinates[0]) < -180 ||
      Number(coordinates[0]) > 180 ||
      Number(coordinates[1]) < -90 ||
      Number(coordinates[1]) > 90)
  ) {
    return { error: 'Pickup coordinates must be [longitude, latitude].' }
  }

  return {
    value: {
      foodName,
      title: foodName,
      foodType,
      foodCategory: mapCategoryFromFoodType(foodType),
      servings,
      servingsCount: servings,
      quantity: `${servings} servings`,
      pickupStart,
      pickupEnd,
      pickupWindow: `${pickupStart.toISOString()} - ${pickupEnd.toISOString()}`,
      pickupDeadline: pickupEnd,
      expiryTime,
      pickupAddress,
      address: pickupAddress,
      pickupLocation: pickupAddress,
      description: String(body.description || '').trim(),
      freshnessNote: String(body.description || 'Prepared today - Safe to share').trim(),
      ...(coordinates
        ? { location: { type: 'Point', coordinates: coordinates.map(Number) } }
        : {}),
    },
  }
}

export const updateFoodListing = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid listing ID.' })
    }
    const validated = validateListingPayload(req.body)
    if (validated.error) return res.status(400).json({ success: false, message: validated.error })
    const listing = await FoodListing.findOne({
      _id: req.params.id,
      donor: req.user._id,
    })
    if (!listing) return res.status(404).json({ success: false, message: 'Your listing was not found.' })
    if (!['Available', 'available'].includes(listing.status)) {
      return res.status(409).json({ success: false, message: 'Only available listings can be edited.' })
    }
    Object.assign(listing, validated.value)
    listing.donorName = req.user.name
    await listing.save()
    return res.status(200).json({ success: true, message: 'Food listing updated.', data: listing })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

export const cancelFoodListing = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid listing ID.' })
    }
    const listing = await FoodListing.findOne({
      _id: req.params.id,
      donor: req.user._id,
    })
    if (!listing) return res.status(404).json({ success: false, message: 'Your listing was not found.' })
    if (!['Available', 'available'].includes(listing.status)) {
      return res.status(409).json({ success: false, message: 'Only available listings can be cancelled.' })
    }
    listing.status = 'cancelled'
    await listing.save()
    await Claim.updateMany(
      { foodListingId: listing._id, status: 'Pending' },
      { $set: { status: 'Rejected' } }
    )
    return res.status(200).json({ success: true, message: 'Food listing cancelled.', data: listing })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

export const repostFoodListing = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid listing ID.' })
    }
    const original = await FoodListing.findOne({
      _id: req.params.id,
      donor: req.user._id,
    }).lean()
    if (!original) return res.status(404).json({ success: false, message: 'Your listing was not found.' })
    if (!['expired', 'cancelled', 'delivered', 'Completed'].includes(original.status)) {
      return res.status(409).json({ success: false, message: 'Only closed listings can be reposted.' })
    }
    const { _id, createdAt, updatedAt, status, __v, ...copy } = original
    const pickupStart = req.body.pickupStart
      ? new Date(req.body.pickupStart)
      : new Date(Date.now() + 15 * 60 * 1000)
    const pickupEnd = req.body.pickupEnd
      ? new Date(req.body.pickupEnd)
      : new Date(Date.now() + 75 * 60 * 1000)
    const expiryTime = req.body.expiryTime
      ? new Date(req.body.expiryTime)
      : new Date(Date.now() + 3 * 60 * 60 * 1000)
    if (
      !Number.isFinite(pickupStart.getTime()) ||
      !Number.isFinite(pickupEnd.getTime()) ||
      !Number.isFinite(expiryTime.getTime()) ||
      pickupEnd <= pickupStart ||
      expiryTime < pickupEnd ||
      expiryTime <= new Date()
    ) {
      return res.status(400).json({ success: false, message: 'Reposted pickup and expiry times must be valid and in the future.' })
    }
    const listing = await FoodListing.create({
      ...copy,
      donor: req.user._id,
      donorName: req.user.name,
      pickupStart,
      pickupEnd,
      pickupWindow: `${pickupStart.toISOString()} - ${pickupEnd.toISOString()}`,
      pickupDeadline: pickupEnd,
      status: 'available',
      expiryTime,
    })
    return res.status(201).json({ success: true, message: 'Listing reposted as a new available donation.', data: listing })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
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

    if (category && category !== 'All food types') {
      if (category === 'Vegetarian') {
        filter.$or = [{ foodCategory: 'Vegetarian' }, { foodType: 'veg' }]
      } else if (category === 'Cooked Meal') {
        filter.$or = [{ foodCategory: 'Cooked Meal' }, { foodType: 'non-veg' }]
      } else {
        filter.foodCategory = category
      }
    }
    if (foodType === 'veg' || foodType === 'non-veg') {
      filter.foodType = foodType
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

    if (minServings) {
      const minimum = Number(minServings)
      if (!Number.isNaN(minimum) && minimum > 0) {
        listings = listings.filter((item) => (item.servingsCount || 0) >= minimum)
      }
    }

    if (expiringSoon === 'true') {
      const soon = Date.now() + 6 * 60 * 60 * 1000
      listings = listings.filter((item) => {
        if (!item.expiryTime) return false
        const expiry = new Date(item.expiryTime).getTime()
        return expiry > 0 && expiry <= soon
      })
    }

    if (sort === 'expiry') {
      listings.sort((a, b) => {
        const aTime = a.expiryTime ? new Date(a.expiryTime).getTime() : Number.MAX_SAFE_INTEGER
        const bTime = b.expiryTime ? new Date(b.expiryTime).getTime() : Number.MAX_SAFE_INTEGER
        return aTime - bTime
      })
    }

    if (sort === 'distance' && lat && lng) {
      const fromLat = Number(lat)
      const fromLng = Number(lng)
      const distance = (item) => {
        const coords = item.location?.coordinates
        if (!coords?.length) return Number.MAX_SAFE_INTEGER
        const toRad = (value) => (value * Math.PI) / 180
        const dLat = toRad(coords[1] - fromLat)
        const dLng = toRad(coords[0] - fromLng)
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRad(fromLat)) * Math.cos(toRad(coords[1])) * Math.sin(dLng / 2) ** 2
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      }
      listings = listings
        .map((item) => ({ item, distanceKm: distance(item) }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .map(({ item }) => item)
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
    const { foodListingId, ngoName, requestedServings, notes } = req.body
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

    const newClaim = await Claim.create({
      foodListingId: foodItem._id,
      ngo: req.user?._id || null,
      ngoName: trimmedNgo,
      claimReference,
      requestedServings:
        requestedServings || foodItem.servingsCount || foodItem.servings || 20,
      notes: notes || 'Standard NGO relief pickup',
      status: 'Pending',
    })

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

// @desc    Get all pending (or filtered) claims for Donor Review
// @route   GET /api/claims/review-queue
export const getDonorReviewQueue = async (req, res) => {
  try {
    const { status } = req.query
    const filter = status ? { status } : { status: 'Pending' }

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

      // Auto-reject any other pending claims for the same listing
      await Claim.updateMany(
        {
          foodListingId: foodItem._id,
          _id: { $ne: claim._id },
          status: 'Pending',
        },
        { status: 'Rejected' }
      )
    } else {
      claim.status = 'Rejected'
      await claim.save()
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
    if (wasConfirmed) {
      const existingFood = await FoodListing.findById(claim.foodListingId).lean()
      const restoreStatus = existingFood?.foodCategory ? 'Available' : 'available'
      await FoodListing.collection.updateOne(
        { _id: claim.foodListingId },
        { $set: { status: restoreStatus } }
      )
    }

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
