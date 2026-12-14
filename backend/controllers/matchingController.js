import mongoose from 'mongoose'
import FoodListing from '../models/FoodListing.js'
import NgoProfile from '../models/NgoProfile.js'
import Claim from '../models/Claim.js'
import Delivery from '../models/Delivery.js'
import User from '../models/User.js'
import { dispatchNotification } from '../utils/notificationService.js'

// Dhaka area coordinates for reliable distance estimation when lat/lng is text-based
const DHAKA_AREAS = [
  { keywords: ['dhanmondi', 'jigatola', 'shankar'], lat: 23.7461, lng: 90.3742, label: 'Dhanmondi' },
  { keywords: ['kalabagan', 'green road', 'panthapath'], lat: 23.7495, lng: 90.3827, label: 'Kalabagan' },
  { keywords: ['mohammadpur', 'lalmatia', 'adabor'], lat: 23.7662, lng: 90.3589, label: 'Mohammadpur' },
  { keywords: ['gulshan'], lat: 23.7925, lng: 90.4078, label: 'Gulshan' },
  { keywords: ['banani'], lat: 23.7937, lng: 90.4066, label: 'Banani' },
  { keywords: ['baridhara', 'bashundhara'], lat: 23.8103, lng: 90.4312, label: 'Bashundhara' },
  { keywords: ['uttara'], lat: 23.8759, lng: 90.3795, label: 'Uttara' },
  { keywords: ['mirpur'], lat: 23.8223, lng: 90.3654, label: 'Mirpur' },
  { keywords: ['tejgaon', 'farmgate', 'karwan'], lat: 23.7598, lng: 90.3914, label: 'Tejgaon' },
  { keywords: ['badda', 'middle badda', 'merul'], lat: 23.7805, lng: 90.4267, label: 'Badda' },
  { keywords: ['rampura', 'banasree', 'malibagh'], lat: 23.7619, lng: 90.4215, label: 'Rampura' },
  { keywords: ['khilgaon', 'basabo'], lat: 23.7511, lng: 90.4261, label: 'Khilgaon' },
  { keywords: ['motijheel', 'paltan', 'kakrail'], lat: 23.7330, lng: 90.4172, label: 'Motijheel' },
  { keywords: ['shahbagh', 'ramna', 'tsc'], lat: 23.7389, lng: 90.3958, label: 'Shahbagh' },
  { keywords: ['azimpur', 'lalbagh', 'new market'], lat: 23.7269, lng: 90.3854, label: 'Azimpur' },
  { keywords: ['mohakhali'], lat: 23.7776, lng: 90.4054, label: 'Mohakhali' },
  { keywords: ['jatrabari', 'sayedabad'], lat: 23.7104, lng: 90.4349, label: 'Jatrabari' },
]

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Number((R * c).toFixed(2))
}

function resolveCoordsFromText(text) {
  const lower = String(text || '').toLowerCase()
  for (const area of DHAKA_AREAS) {
    if (area.keywords.some((kw) => lower.includes(kw))) {
      return { lat: area.lat, lng: area.lng, areaLabel: area.label }
    }
  }
  return null
}

function inferListingCoordinates(listing) {
  if (
    Array.isArray(listing.location?.coordinates) &&
    listing.location.coordinates.length === 2
  ) {
    const [lng, lat] = listing.location.coordinates
    return { lat, lng, areaLabel: listing.pickupLocation || listing.pickupAddress || 'Pinned' }
  }
  const text = `${listing.pickupAddress || ''} ${listing.pickupLocation || ''} ${listing.address || ''}`
  return resolveCoordsFromText(text)
}

function inferListingFoodType(listing) {
  if (listing.foodType === 'veg' || listing.foodType === 'non-veg') {
    return listing.foodType
  }
  const cat = String(listing.foodCategory || '').toLowerCase()
  const name = String(listing.foodName || listing.title || '').toLowerCase()
  if (cat.includes('vegetarian') || cat.includes('produce') || cat.includes('bakery')) {
    return 'veg'
  }
  if (
    name.includes('chicken') ||
    name.includes('beef') ||
    name.includes('mutton') ||
    name.includes('fish') ||
    name.includes('meat') ||
    name.includes('biryani') ||
    name.includes('tehari') ||
    name.includes('roast')
  ) {
    return 'non-veg'
  }
  return 'veg'
}

function normalizeListingForMatching(doc, donorMap = new Map()) {
  const servings = doc.servingsCount ?? doc.servings ?? 20
  const foodType = inferListingFoodType(doc)
  return {
    _id: doc._id,
    foodName: doc.foodName || doc.title || 'Surplus Meal',
    foodType,
    foodCategory: doc.foodCategory || (foodType === 'veg' ? 'Vegetarian' : 'Cooked Meal'),
    servingsCount: servings,
    donorName:
      doc.donorName ||
      (doc.donor ? donorMap.get(String(doc.donor)) : null) ||
      'ResQMeal Donor',
    pickupLocation: doc.pickupLocation || doc.pickupAddress || doc.address || 'Dhaka',
    status: doc.status,
    photos: doc.photos || [],
    coords: inferListingCoordinates(doc),
  }
}

function scoreNgoForListing(listing, ngo, recentDonationsCount) {
  const reasons = []

  // 1. Distance Score (max 30 points)
  const ngoCoords = resolveCoordsFromText(ngo.address)
  let distanceKm = null
  let distanceScore = 15

  if (listing.coords && ngoCoords) {
    distanceKm = haversineKm(
      listing.coords.lat,
      listing.coords.lng,
      ngoCoords.lat,
      ngoCoords.lng
    )
    if (distanceKm <= 1.5) {
      distanceScore = 30
      reasons.push(`Very close (${distanceKm} km away) — rapid pickup`)
    } else if (distanceKm <= 3.5) {
      distanceScore = 25
      reasons.push(`Nearby (${distanceKm} km away) — short travel time`)
    } else if (distanceKm <= 6.5) {
      distanceScore = 19
      reasons.push(`Reasonable distance (${distanceKm} km away)`)
    } else if (distanceKm <= 10) {
      distanceScore = 12
      reasons.push(`Moderate cross-city distance (${distanceKm} km)`)
    } else {
      distanceScore = 6
      reasons.push(`Longer transit (${distanceKm} km away)`)
    }
  } else {
    distanceKm = 5.0
    distanceScore = 16
    reasons.push(`Within Dhaka service network (~${distanceKm} km est.)`)
  }

  // 2. Number of People Served Score (max 25 points)
  const peopleServed = Number(ngo.peopleServed) || 50
  const servings = Number(listing.servingsCount) || 20
  let peopleServedScore = 15

  if (peopleServed >= servings) {
    const utilization = servings / peopleServed
    if (utilization >= 0.2 && utilization <= 1.0) {
      peopleServedScore = 25
      reasons.push(
        `Ideal capacity: serves ${peopleServed} people for ${servings} servings (zero surplus waste)`
      )
    } else {
      peopleServedScore = 21
      reasons.push(
        `High capacity: serves ${peopleServed} people — easily distributes ${servings} servings`
      )
    }
  } else {
    const ratio = peopleServed / servings
    peopleServedScore = Math.max(8, Math.round(25 * ratio))
    reasons.push(
      `Serves ${peopleServed} people vs ${servings} servings (partial batch fit)`
    )
  }

  // 3. Food Preference Score (max 25 points)
  const pref = ngo.foodPreference || 'both'
  const listingType = listing.foodType
  let foodPreferenceScore = 0

  if (pref === listingType) {
    foodPreferenceScore = 25
    reasons.push(
      `Exact food preference match (${listingType === 'veg' ? 'Vegetarian' : 'Non-Veg'})`
    )
  } else if (pref === 'both') {
    foodPreferenceScore = 21
    reasons.push('Accepts both vegetarian and non-veg meals')
  } else {
    foodPreferenceScore = 0
    reasons.push(
      `Preference mismatch (NGO prefers ${pref}, listing is ${listingType})`
    )
  }

  // 4. Recent Donations Received / Fairness Score (max 20 points)
  let recentDonationsScore = 20
  if (recentDonationsCount === 0) {
    recentDonationsScore = 20
    reasons.push('0 recent donations in the last 14 days — prioritized for fair equity')
  } else if (recentDonationsCount === 1) {
    recentDonationsScore = 15
    reasons.push('1 recent donation in the last 14 days — high priority')
  } else if (recentDonationsCount === 2) {
    recentDonationsScore = 10
    reasons.push('2 recent donations in the last 14 days — balanced priority')
  } else {
    recentDonationsScore = 4
    reasons.push(
      `${recentDonationsCount} recent donations received — rotated lower for fair sharing`
    )
  }

  const totalScore =
    distanceScore + peopleServedScore + foodPreferenceScore + recentDonationsScore

  return {
    ngoProfileId: ngo._id,
    ngoUserId: ngo.user?._id || ngo.user,
    organizationName: ngo.organizationName,
    address: ngo.address,
    peopleServed: ngo.peopleServed,
    foodPreference: ngo.foodPreference,
    isVerified: Boolean(ngo.user?.isVerified),
    distanceKm,
    recentDonationsCount,
    totalScore,
    matchTier:
      totalScore >= 85 ? 'Top Match' : totalScore >= 65 ? 'Good Match' : 'Fair Match',
    scoreBreakdown: {
      distance: { score: distanceScore, max: 30 },
      peopleServed: { score: peopleServedScore, max: 25 },
      foodPreference: { score: foodPreferenceScore, max: 25 },
      recentDonations: { score: recentDonationsScore, max: 20 },
    },
    reasons,
  }
}

async function computeRecentDonationsByNgo(ngos) {
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)

  const [recentClaims, recentDeliveries] = await Promise.all([
    Claim.find({
      status: 'Confirmed',
      createdAt: { $gte: fourteenDaysAgo },
    })
      .select('ngoName ngoUserId')
      .lean(),
    Delivery.find({
      status: { $in: ['assigned', 'picked_up', 'delivered'] },
      createdAt: { $gte: fourteenDaysAgo },
    })
      .select('ngo')
      .lean(),
  ])

  const counts = new Map()
  for (const ngo of ngos) {
    const ngoUserIdStr = String(ngo.user?._id || ngo.user || '')
    const orgLower = (ngo.organizationName || '').trim().toLowerCase()
    const userNameLower = (ngo.user?.name || '').trim().toLowerCase()

    const claimCount = recentClaims.filter(
      (c) =>
        (c.ngoUserId && String(c.ngoUserId) === ngoUserIdStr) ||
        (c.ngoName &&
          (c.ngoName.trim().toLowerCase() === orgLower ||
            (userNameLower && c.ngoName.trim().toLowerCase() === userNameLower)))
    ).length

    const deliveryCount = recentDeliveries.filter(
      (d) => d.ngo && String(d.ngo) === ngoUserIdStr
    ).length

    counts.set(String(ngo._id), Math.max(claimCount, deliveryCount))
  }

  return counts
}

// GET /api/matching/listing/:id
export const getMatchesForListing = async (req, res) => {
  try {
    const { id } = req.params
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Valid food listing ID is required.',
      })
    }

    const rawListing = await FoodListing.collection.findOne({
      _id: new mongoose.Types.ObjectId(id),
    })

    if (!rawListing) {
      return res.status(404).json({
        success: false,
        message: 'Food listing not found.',
      })
    }

    const donorMap = new Map()
    if (rawListing.donor) {
      const donor = await User.findById(rawListing.donor).select('name').lean()
      if (donor) donorMap.set(String(donor._id), donor.name)
    }

    const listing = normalizeListingForMatching(rawListing, donorMap)

    const allNgos = await NgoProfile.find({})
      .populate('user', 'name email phone isVerified isBlocked')
      .lean()
    const activeNgos = allNgos.filter((n) => !n.user?.isBlocked)

    const recentCounts = await computeRecentDonationsByNgo(activeNgos)
    const matches = activeNgos
      .map((ngo) =>
        scoreNgoForListing(listing, ngo, recentCounts.get(String(ngo._id)) || 0)
      )
      .sort((a, b) => b.totalScore - a.totalScore)

    return res.status(200).json({
      success: true,
      listing,
      ngoCount: matches.length,
      matches,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// GET /api/matching/overview
export const getMatchingOverview = async (req, res) => {
  try {
    const rawListings = await FoodListing.collection
      .find({ status: { $in: ['Available', 'available'] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray()

    const donorIds = [...new Set(rawListings.map((l) => l.donor).filter(Boolean))]
    const donorMap = new Map()
    if (donorIds.length > 0) {
      const donors = await User.find({ _id: { $in: donorIds } })
        .select('name')
        .lean()
      donors.forEach((d) => donorMap.set(String(d._id), d.name))
    }

    const allNgos = await NgoProfile.find({})
      .populate('user', 'name email phone isVerified isBlocked')
      .lean()
    const activeNgos = allNgos.filter((n) => !n.user?.isBlocked)
    const recentCounts = await computeRecentDonationsByNgo(activeNgos)

    const results = rawListings.map((raw) => {
      const listing = normalizeListingForMatching(raw, donorMap)
      const matches = activeNgos
        .map((ngo) =>
          scoreNgoForListing(listing, ngo, recentCounts.get(String(ngo._id)) || 0)
        )
        .sort((a, b) => b.totalScore - a.totalScore)

      return {
        listing,
        matches,
      }
    })

    return res.status(200).json({
      success: true,
      count: results.length,
      ngoCount: activeNgos.length,
      data: results,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// POST /api/matching/notify/:listingId/:ngoProfileId
export const notifyMatchedNgo = async (req, res) => {
  try {
    const { listingId, ngoProfileId } = req.params
    if (
      !mongoose.Types.ObjectId.isValid(listingId) ||
      !mongoose.Types.ObjectId.isValid(ngoProfileId)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid listingId and ngoProfileId are required.',
      })
    }

    const [rawListing, ngo] = await Promise.all([
      FoodListing.collection.findOne({ _id: new mongoose.Types.ObjectId(listingId) }),
      NgoProfile.findById(ngoProfileId).populate('user', 'name').lean(),
    ])

    if (!rawListing || !ngo) {
      return res.status(404).json({
        success: false,
        message: 'Listing or NGO profile not found.',
      })
    }

    const foodLabel = rawListing.foodName || rawListing.title || 'Surplus food'
    const servings = rawListing.servingsCount || rawListing.servings || 20
    const score = req.body?.score ? `${req.body.score}% match` : 'Recommended match'

    const result = await dispatchNotification({
      type: 'smart_match',
      title: `Smart Match (${score}): ${foodLabel}`,
      message: `${rawListing.donorName || 'A nearby donor'} has ${servings} servings of "${foodLabel}" suited for ${ngo.organizationName}. Open Explore Food to claim!`,
      recipientUserId: ngo.user?._id || ngo.user || null,
      recipientRole: 'ngo',
      recipientName: ngo.organizationName,
      foodListingId: rawListing._id,
      url: '/dashboard/food',
    })

    return res.status(200).json({
      success: true,
      message: `Match alert sent to ${ngo.organizationName}${result.pushSentCount > 0 ? ' (including push notification)' : ''}.`,
      pushSentCount: result.pushSentCount,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
