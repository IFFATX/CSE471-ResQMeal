import FoodListing from '../models/FoodListing.js'
import NgoProfile from '../models/NgoProfile.js'
import Delivery from '../models/Delivery.js'

// Haversine formula to compute distance in km between two [lat, lng] points
function calculateDistanceKm(lat1, lng1, lat2, lng2) {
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

// GET /api/map/nearby?lat=23.7732&lng=90.4247&radiusKm=5&foodType=all
export const getNearbyListings = async (req, res) => {
  try {
    const lat = Number(req.query.lat)
    const lng = Number(req.query.lng)
    const radiusKm = Number(req.query.radiusKm) || 5
    const foodType = req.query.foodType || 'all'

    if (
      Number.isNaN(lat) ||
      Number.isNaN(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid lat and lng query parameters are required.',
      })
    }

    if (Number.isNaN(radiusKm) || radiusKm <= 0 || radiusKm > 100) {
      return res.status(400).json({
        success: false,
        message: 'radiusKm must be between 0.1 and 100.',
      })
    }

    const matchStage = {
      status: { $in: ['available', 'Available'] },
    }

    if (foodType === 'veg' || foodType === 'non-veg') {
      matchStage.foodType = foodType
    }

    const radiusMeters = radiusKm * 1000

    const listings = await FoodListing.aggregate([
      {
        $geoNear: {
          near: {
            type: 'Point',
            coordinates: [lng, lat],
          },
          distanceField: 'distanceMeters',
          maxDistance: radiusMeters,
          spherical: true,
          query: matchStage,
        },
      },
      {
        $sort: { distanceMeters: 1 },
      },
      {
        $limit: 100,
      },
    ])

    const formatted = listings.map((item) => {
      const [itemLng, itemLat] = item.location.coordinates
      return {
        id: item._id,
        title: item.title,
        donorName: item.donorName,
        foodType: item.foodType,
        servings: item.servings,
        pickupWindow: item.pickupWindow,
        expiryTime: item.expiryTime,
        address: item.address,
        status: item.status,
        lat: itemLat,
        lng: itemLng,
        distanceKm:
          typeof item.distanceMeters === 'number'
            ? Number((item.distanceMeters / 1000).toFixed(2))
            : calculateDistanceKm(lat, lng, itemLat, itemLng),
      }
    })

    return res.status(200).json({
      success: true,
      count: formatted.length,
      center: { lat, lng },
      radiusKm,
      listings: formatted,
    })
  } catch (error) {
    console.error('Get Nearby Listings Error:', error.message)
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching nearby food listings.',
    })
  }
}

// POST /api/map/seed
// Helper endpoint to create sample nearby food listings around a given lat/lng for testing
export const seedNearbyListings = async (req, res) => {
  try {
    const lat = Number(req.body?.lat) || 23.7732
    const lng = Number(req.body?.lng) || 90.4247

    const now = Date.now()
    const hour = 60 * 60 * 1000

    const sampleItems = [
      {
        donorName: 'Green Leaf Catering',
        title: 'Fresh Vegetable Biryani Trays',
        foodType: 'veg',
        servings: 45,
        pickupWindow: 'Today, 8:00 PM - 10:00 PM',
        expiryTime: new Date(now + 4 * hour),
        address: 'Road 11, Banani, Dhaka',
        status: 'available',
        location: { type: 'Point', coordinates: [lng + 0.006, lat + 0.005] },
      },
      {
        donorName: 'Spice Garden Restaurant',
        title: 'Chicken Roast & Pulao Boxes',
        foodType: 'non-veg',
        servings: 30,
        pickupWindow: 'Today, 8:30 PM - 10:30 PM',
        expiryTime: new Date(now + 3 * hour),
        address: 'Gulshan Avenue, Gulshan 1',
        status: 'available',
        location: { type: 'Point', coordinates: [lng - 0.009, lat + 0.007] },
      },
      {
        donorName: 'Campus Cafe & Bakery',
        title: 'Assorted Sandwiches & Fruit Packs',
        foodType: 'veg',
        servings: 25,
        pickupWindow: 'Today, 7:00 PM - 9:30 PM',
        expiryTime: new Date(now + 5 * hour),
        address: 'Merul Badda Main Road',
        status: 'available',
        location: { type: 'Point', coordinates: [lng + 0.004, lat - 0.004] },
      },
      {
        donorName: 'Royal Feast Banquet',
        title: 'Beef Tehari & Salad Portions',
        foodType: 'non-veg',
        servings: 80,
        pickupWindow: 'Today, 9:00 PM - 11:30 PM',
        expiryTime: new Date(now + 6 * hour),
        address: 'Mohakhali Wireless Gate',
        status: 'available',
        location: { type: 'Point', coordinates: [lng - 0.018, lat - 0.012] },
      },
      {
        donorName: 'Harvest Bowl Kitchen',
        title: 'Lentil Soup & Steamed Rice',
        foodType: 'veg',
        servings: 50,
        pickupWindow: 'Today, 7:30 PM - 9:30 PM',
        expiryTime: new Date(now + 4.5 * hour),
        address: 'Rampura Bridge Road',
        status: 'available',
        location: { type: 'Point', coordinates: [lng + 0.025, lat - 0.019] },
      },
      {
        donorName: 'Metro Convention Hall',
        title: 'Grilled Fish & Mixed Vegetables',
        foodType: 'non-veg',
        servings: 60,
        pickupWindow: 'Today, 9:30 PM - 11:00 PM',
        expiryTime: new Date(now + 3.5 * hour),
        address: 'Tejgaon Link Road',
        status: 'available',
        location: { type: 'Point', coordinates: [lng - 0.032, lat + 0.022] },
      },
    ]

    const created = await FoodListing.insertMany(sampleItems)

    return res.status(201).json({
      success: true,
      message: `Added ${created.length} sample nearby food listings.`,
      count: created.length,
    })
  } catch (error) {
    console.error('Seed Nearby Listings Error:', error.message)
    return res.status(500).json({
      success: false,
      message: 'Failed to seed sample food listings.',
    })
  }
}

export const geocodeAddress = async (req, res) => {
  try {
    const address = String(req.query.address || '').trim()
    if (!address) {
      return res.status(400).json({ success: false, message: 'Address is required.' })
    }

    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.searchParams.set('q', address)
    url.searchParams.set('format', 'json')
    url.searchParams.set('limit', '5')
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ResQMeal/1.0 (academic project)' },
    })
    if (!response.ok) throw new Error('Geocoding service unavailable.')

    const results = await response.json()
    return res.status(200).json({
      success: true,
      data: results.map((item) => ({
        label: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
      })),
    })
  } catch (error) {
    return res.status(502).json({ success: false, message: error.message })
  }
}

export const reverseGeocode = async (req, res) => {
  try {
    const lat = Number(req.query.lat)
    const lng = Number(req.query.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ success: false, message: 'Valid lat and lng are required.' })
    }

    const url = new URL('https://nominatim.openstreetmap.org/reverse')
    url.searchParams.set('lat', String(lat))
    url.searchParams.set('lon', String(lng))
    url.searchParams.set('format', 'json')
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ResQMeal/1.0 (academic project)' },
    })
    if (!response.ok) throw new Error('Reverse geocoding service unavailable.')
    const result = await response.json()
    return res.status(200).json({
      success: true,
      address: result.display_name || '',
      lat,
      lng,
    })
  } catch (error) {
    return res.status(502).json({ success: false, message: error.message })
  }
}

export const getSmartNgoMatches = async (req, res) => {
  try {
    const listing = await FoodListing.findById(req.params.listingId).lean()
    if (!listing) return res.status(404).json({ success: false, message: 'Food listing not found.' })

    const ngos = await NgoProfile.find({}).populate('user', 'name').lean()
    const matches = await Promise.all(
      ngos.map(async (ngo) => {
        let distanceKm = null
        const ngoCoords = ngo.location?.coordinates
        const listingCoords = listing.location?.coordinates
        if (ngoCoords?.length === 2 && listingCoords?.length === 2) {
          distanceKm = calculateDistanceKm(ngoCoords[1], ngoCoords[0], listingCoords[1], listingCoords[0])
        }

        const distanceScore = distanceKm === null ? 10 : Math.max(0, 35 - distanceKm * 3)
        const preferenceScore =
          ngo.foodPreference === 'both' || ngo.foodPreference === listing.foodType ? 30 : 0
        const capacityScore = Math.min(25, ((ngo.peopleServed || 0) / 100) * 25)
        const delivered = await Delivery.countDocuments({ ngo: ngo.user?._id, status: 'delivered' })
        const activityScore = Math.min(10, delivered)

        const score = Math.round(distanceScore + preferenceScore + capacityScore + activityScore)
        return {
          ngoId: ngo.user?._id,
          organizationName: ngo.organizationName,
          address: ngo.address,
          peopleServed: ngo.peopleServed,
          foodPreference: ngo.foodPreference,
          distanceKm,
          score,
          reasons: [
            ...(distanceKm !== null ? [`${distanceKm.toFixed(1)} km from pickup`] : ['Location can be confirmed']),
            preferenceScore ? 'Matches food preference' : 'Food preference mismatch',
            `${ngo.peopleServed || 0} people served`,
          ],
        }
      })
    )

    matches.sort((a, b) => b.score - a.score)
    return res.status(200).json({ success: true, listingId: listing._id, data: matches })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}
