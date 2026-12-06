import VolunteerProfile from '../models/VolunteerProfile.js'

// @desc    Create / Setup volunteer profile
// @route   POST /api/volunteer/profile
export const createVolunteerProfile = async (req, res) => {
  try {
    const {
      userId,
      volunteerName,
      age,
      gender,
      homeLocation,
      serviceArea,
      vehicleType,
      availableHours,
      carryCapacity,
      maxTravelDistance,
      isAvailable,
    } = req.body

    if (!serviceArea || !serviceArea.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please select a service area.',
      })
    }

    if (!vehicleType) {
      return res.status(400).json({
        success: false,
        message: 'Please select a vehicle type (Cycle, Bike, Van, or Others).',
      })
    }

    if (age !== undefined && age !== '' && (Number(age) < 16 || Number(age) > 100)) {
      return res.status(400).json({
        success: false,
        message: 'Age must be between 16 and 100.',
      })
    }

    // If userId provided and profile already exists, update it instead of duplicating
    if (userId) {
      const existing = await VolunteerProfile.findOne({ userId })
      if (existing) {
        const updated = await VolunteerProfile.findByIdAndUpdate(
          existing._id,
          {
            userId,
            volunteerName: volunteerName ?? '',
            age: age !== undefined && age !== '' ? Number(age) : undefined,
            gender: gender ?? '',
            homeLocation: homeLocation ?? '',
            serviceArea: serviceArea.trim(),
            vehicleType,
            availableHours:
              availableHours !== undefined && availableHours !== ''
                ? Number(availableHours)
                : undefined,
            carryCapacity: carryCapacity ?? '',
            maxTravelDistance: maxTravelDistance ?? '',
            isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
          },
          { new: true, runValidators: true }
        )

        return res.status(200).json({
          success: true,
          message: 'Profile saved!',
          data: updated,
        })
      }
    }

    const newProfile = await VolunteerProfile.create({
      userId: userId || undefined,
      volunteerName: volunteerName || '',
      age: age !== undefined && age !== '' ? Number(age) : undefined,
      gender: gender || '',
      homeLocation: homeLocation || '',
      serviceArea: serviceArea.trim(),
      vehicleType,
      availableHours:
        availableHours !== undefined && availableHours !== ''
          ? Number(availableHours)
          : undefined,
      carryCapacity: carryCapacity || '',
      maxTravelDistance: maxTravelDistance || '',
      isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
    })

    return res.status(201).json({
      success: true,
      message: 'Profile saved!',
      data: newProfile,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// @desc    Get volunteer profile by ID or userId (returns null if not yet created)
// @route   GET /api/volunteer/profile or /api/volunteer/profile/:id
export const getVolunteerProfile = async (req, res) => {
  try {
    const { id } = req.params
    const { userId } = req.query

    let profile = null
    if (id && id.length === 24) {
      profile = await VolunteerProfile.findById(id)
    } else if (userId) {
      profile = await VolunteerProfile.findOne({ userId }).sort({ updatedAt: -1 })
    } else if (!userId) {
      profile = null
    }

    return res.status(200).json({
      success: true,
      data: profile,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// @desc    Update volunteer profile
// @route   PUT /api/volunteer/profile or /api/volunteer/profile/:id
export const updateVolunteerProfile = async (req, res) => {
  try {
    const { id } = req.params
    const {
      userId,
      volunteerName,
      age,
      gender,
      homeLocation,
      serviceArea,
      vehicleType,
      availableHours,
      carryCapacity,
      maxTravelDistance,
      isAvailable,
    } = req.body

    if (!serviceArea || !serviceArea.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please select a service area.',
      })
    }

    if (!vehicleType) {
      return res.status(400).json({
        success: false,
        message: 'Please select a vehicle type.',
      })
    }

    if (age !== undefined && age !== '' && (Number(age) < 16 || Number(age) > 100)) {
      return res.status(400).json({
        success: false,
        message: 'Age must be between 16 and 100.',
      })
    }

    const updateFields = {
      userId: userId || undefined,
      volunteerName: volunteerName ?? '',
      age: age !== undefined && age !== '' ? Number(age) : undefined,
      gender: gender ?? '',
      homeLocation: homeLocation ?? '',
      serviceArea: serviceArea.trim(),
      vehicleType,
      availableHours:
        availableHours !== undefined && availableHours !== ''
          ? Number(availableHours)
          : undefined,
      carryCapacity: carryCapacity ?? '',
      maxTravelDistance: maxTravelDistance ?? '',
      isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
    }

    let updatedProfile = null
    if (id && id.length === 24) {
      updatedProfile = await VolunteerProfile.findByIdAndUpdate(id, updateFields, {
        new: true,
        runValidators: true,
      })
    } else if (userId) {
      updatedProfile = await VolunteerProfile.findOneAndUpdate(
        { userId },
        updateFields,
        { new: true, runValidators: true }
      )
    }

    if (!updatedProfile) {
      updatedProfile = await VolunteerProfile.create(updateFields)
    }

    return res.status(200).json({
      success: true,
      message: 'Profile saved!',
      data: updatedProfile,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// @desc    Toggle volunteer availability on/off
// @route   PATCH /api/volunteer/profile/availability or /api/volunteer/profile/:id/availability
export const toggleAvailability = async (req, res) => {
  try {
    const { id } = req.params
    const { isAvailable, userId } = req.body

    let profile = null
    if (id && id.length === 24) {
      profile = await VolunteerProfile.findById(id)
    } else if (userId) {
      profile = await VolunteerProfile.findOne({ userId })
    }

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Save your volunteer profile first before toggling live availability.',
      })
    }

    profile.isAvailable =
      isAvailable !== undefined ? Boolean(isAvailable) : !profile.isAvailable
    await profile.save()

    return res.status(200).json({
      success: true,
      message: `Availability updated to ${profile.isAvailable ? 'Visible' : 'Hidden'}`,
      data: {
        id: profile._id,
        volunteerName: profile.volunteerName,
        isAvailable: profile.isAvailable,
      },
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
