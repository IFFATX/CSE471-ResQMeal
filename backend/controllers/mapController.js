import FoodListing from '../models/FoodListing.js'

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
      expiryTime: { $gt: new Date() },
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
        title: item.title || item.foodName || 'Food Donation',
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

export const geocodeAddress = async (req, res) => {
  try {
    const address = String(req.query.address || '').trim()
    if (!address) {
      return res.status(400).json({ success: false, message: 'Address is required.' })
    }

    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.searchParams.set('q', address)
    url.searchParams.set('format', 'jsonv2')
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
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid latitude and longitude are required.',
      })
    }

    const url = new URL('https://nominatim.openstreetmap.org/reverse')
    url.searchParams.set('lat', String(lat))
    url.searchParams.set('lon', String(lng))
    url.searchParams.set('format', 'jsonv2')
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ResQMeal/1.0 (academic project)' },
    })
    if (!response.ok) throw new Error('Reverse geocoding service unavailable.')

    const result = await response.json()
    if (!result.display_name) {
      return res.status(404).json({ success: false, message: 'No address was found for this map location.' })
    }
    return res.status(200).json({ success: true, address: result.display_name })
  } catch (error) {
    return res.status(502).json({ success: false, message: error.message })
  }
}
