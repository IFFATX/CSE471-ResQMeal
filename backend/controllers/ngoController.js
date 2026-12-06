import NgoProfile from '../models/NgoProfile.js'

const VALID_FOOD_PREFERENCES = ['veg', 'non-veg', 'both']

// GET /api/ngo/profile
// Fetch the logged-in NGO's organization profile
export const getMyNgoProfile = async (req, res) => {
  try {
    const profile = await NgoProfile.findOne({ user: req.user._id })

    return res.status(200).json({
      success: true,
      profile: profile || null,
      account: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
        isVerified: req.user.isVerified,
      },
    })
  } catch (error) {
    console.error('Get NGO Profile Error:', error.message)
    return res.status(500).json({
      success: false,
      message: 'Server error while fetching NGO profile.',
    })
  }
}

// POST / PUT /api/ngo/profile
// Create or update the logged-in NGO's organization profile
export const upsertMyNgoProfile = async (req, res) => {
  try {
    const { organizationName, address, peopleServed, foodPreference, location } = req.body

    const trimmedName = typeof organizationName === 'string' ? organizationName.trim() : ''
    const trimmedAddress = typeof address === 'string' ? address.trim() : ''
    const parsedPeople = Number(peopleServed)

    if (!trimmedName) {
      return res.status(400).json({
        success: false,
        message: 'Organization name is required.',
      })
    }

    if (!trimmedAddress) {
      return res.status(400).json({
        success: false,
        message: 'Organization address is required.',
      })
    }

    if (!Number.isInteger(parsedPeople) || parsedPeople < 1) {
      return res.status(400).json({
        success: false,
        message: 'Number of people served must be a whole number of at least 1.',
      })
    }

    if (!VALID_FOOD_PREFERENCES.includes(foodPreference)) {
      return res.status(400).json({
        success: false,
        message: 'Food preference must be veg, non-veg, or both.',
      })
    }

    const existingProfile = await NgoProfile.findOne({ user: req.user._id })

    if (existingProfile) {
      existingProfile.organizationName = trimmedName
      existingProfile.address = trimmedAddress
      existingProfile.peopleServed = parsedPeople
      existingProfile.foodPreference = foodPreference
      if (location?.coordinates?.length === 2) {
        existingProfile.location = { type: 'Point', coordinates: location.coordinates }
      }

      await existingProfile.save()

      return res.status(200).json({
        success: true,
        message: 'NGO organization profile updated successfully!',
        profile: existingProfile,
      })
    }

    const newProfile = await NgoProfile.create({
      user: req.user._id,
      organizationName: trimmedName,
      address: trimmedAddress,
      peopleServed: parsedPeople,
      foodPreference,
      ...(location?.coordinates?.length === 2
        ? { location: { type: 'Point', coordinates: location.coordinates } }
        : {}),
    })

    return res.status(201).json({
      success: true,
      message: 'NGO organization profile created successfully!',
      profile: newProfile,
    })
  } catch (error) {
    console.error('Upsert NGO Profile Error:', error.message)
    return res.status(500).json({
      success: false,
      message: 'Server error while saving NGO profile.',
    })
  }
}
