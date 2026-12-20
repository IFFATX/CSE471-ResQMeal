import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

const API_BASE = import.meta.env.VITE_API_URL || ''

const SERVICE_AREAS = [
  'Dhanmondi, Dhaka',
  'Gulshan, Dhaka',
  'Banani, Dhaka',
  'Mohammadpur, Dhaka',
  'Mirpur, Dhaka',
  'Uttara, Dhaka',
  'Motijheel, Dhaka',
]

const VEHICLE_OPTIONS = ['Cycle', 'Bike', 'Van', 'Others']

const EMPTY_FORM = {
  serviceArea: '',
  volunteerName: '',
  age: '',
  gender: '',
  homeLocation: '',
  vehicleType: '',
  availableHours: '',
  carryCapacity: '',
  maxTravelDistance: '',
  isAvailable: true,
}

export default function VolunteerSetup({ embedded = false }) {
  const navigate = useNavigate()
  const storedUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('user') || 'null')
    } catch {
      return null
    }
  })()

  const userId = storedUser?.id || storedUser?._id || storedUser?.email || 'guest-volunteer'

  const [profileId, setProfileId] = useState(null)
  const [formData, setFormData] = useState(EMPTY_FORM)
  const [savedData, setSavedData] = useState(EMPTY_FORM)
  const [isEditing, setIsEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [toggleMsg, setToggleMsg] = useState('')

  // Load saved profile for this user only (does NOT auto-fill anything if none exists)
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/volunteer/profile?userId=${encodeURIComponent(userId)}`
        )
        const json = await res.json()
        if (res.ok && json.data) {
          const p = json.data
          const loaded = {
            serviceArea: p.serviceArea || '',
            volunteerName: p.volunteerName || '',
            age: p.age ? String(p.age) : '',
            gender: p.gender || '',
            homeLocation: p.homeLocation || '',
            vehicleType: p.vehicleType || '',
            availableHours: p.availableHours !== undefined ? String(p.availableHours) : '',
            carryCapacity: p.carryCapacity || '',
            maxTravelDistance: p.maxTravelDistance || '',
            isAvailable: p.isAvailable !== undefined ? p.isAvailable : true,
          }
          setProfileId(p._id)
          setFormData(loaded)
          setSavedData(loaded)
        }
      } catch (err) {
        console.error('Failed to load volunteer profile:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [userId])

  const handleChange = (e) => {
    const { name, value } = e.target
    setSavedSuccess(false)
    setErrorMsg('')
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleToggleAvailability = async () => {
    const nextValue = !formData.isAvailable
    setFormData((prev) => ({ ...prev, isAvailable: nextValue }))
    setToggleMsg('')
    setErrorMsg('')

    // If profile is already saved in DB, sync toggle live; otherwise keep in local form state until Save
    if (!profileId) return

    setToggling(true)
    try {
      const res = await fetch(
        `${API_BASE}/api/volunteer/profile/${profileId}/availability`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isAvailable: nextValue, userId }),
        }
      )
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'Failed to update availability.')
      setSavedData((prev) => ({ ...prev, isAvailable: nextValue }))
      setToggleMsg(
        nextValue ? 'Availability set to Visible.' : 'Availability set to Hidden.'
      )
    } catch (err) {
      setFormData((prev) => ({ ...prev, isAvailable: !nextValue }))
      setErrorMsg(err.message)
    } finally {
      setToggling(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSavedSuccess(false)
    setToggleMsg('')

    if (!formData.serviceArea.trim()) {
      setErrorMsg('Please select a Service Area before saving.')
      return
    }
    if (!formData.vehicleType) {
      setErrorMsg('Please choose a Vehicle Type (Cycle, Bike, Van, or Others).')
      return
    }
    if (formData.age && (Number(formData.age) < 16 || Number(formData.age) > 100)) {
      setErrorMsg('Age must be between 16 and 100.')
      return
    }
    if (formData.availableHours && Number(formData.availableHours) < 0) {
      setErrorMsg('Available hours cannot be negative.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        ...formData,
        userId,
        age: formData.age ? Number(formData.age) : undefined,
        availableHours: formData.availableHours ? Number(formData.availableHours) : undefined,
      }

      const url = profileId
        ? `${API_BASE}/api/volunteer/profile/${profileId}`
        : `${API_BASE}/api/volunteer/profile`
      const method = profileId ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'Failed to save volunteer profile.')

      if (json.data?._id) setProfileId(json.data._id)
      setSavedData({ ...formData })
      setIsEditing(false)
      setSavedSuccess(true)
    } catch (err) {
      setErrorMsg(err.message || 'Unable to save profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className={
        embedded
          ? 'font-[\'Inter\',sans-serif] relative'
          : 'min-h-screen bg-gradient-to-r from-[#f4f1e8] to-[#eae6dc] dark:from-[#171D19] dark:to-[#171D19] font-[\'Inter\',sans-serif] relative overflow-x-hidden'
      }
    >
      {/* Top Bar (only when not embedded in DashboardLayout) */}
      {!embedded && (
        <header className="bg-[#fffcf5]/90 dark:bg-[#202923]/90 backdrop-blur border-b border-[#e4dccb] dark:border-[#3D4A40] px-6 sm:px-14 py-4 flex items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src="/assets/figma/sprout.svg" alt="ResQMeal" className="w-7 h-8" />
            <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-2xl tracking-tight text-[#227a47] dark:text-[#A5D6A7]">
              ResQMeal
            </span>
          </Link>

          <nav className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-full text-sm font-medium text-[#7b7c6f] dark:text-[#A8B5A9] hover:text-[#1a3c2e] hover:bg-[#e3ecdd]/60 transition"
            >
              Dashboard
            </Link>
            <span className="px-4 py-2 rounded-full text-sm font-medium bg-[#e3ecdd] text-[#227a47]">
              Volunteer Setup
            </span>
            <Link
              to="/claims"
              className="px-4 py-2 rounded-full text-sm font-medium text-[#7b7c6f] dark:text-[#A8B5A9] hover:text-[#1a3c2e] hover:bg-[#e3ecdd]/60 transition"
            >
              Food Claims
            </Link>
            {storedUser ? (
              <button
                type="button"
                onClick={() => {
                  sessionStorage.clear()
                  navigate('/login')
                }}
                className="ml-2 px-4 py-2 rounded-full text-sm font-semibold border border-[#d6d0c4] text-[#1a3c2e] dark:text-[#E0E6DF] hover:bg-[#e6f4ec] transition cursor-pointer"
              >
                Logout
              </button>
            ) : (
              <Link
                to="/login"
                className="ml-2 px-4 py-2 rounded-full text-sm font-semibold bg-[#1a3c2e] text-white hover:bg-[#227a47] transition"
              >
                Login
              </Link>
            )}
          </nav>
        </header>
      )}

      {/* Main Content */}
      <main className={`${embedded ? 'py-2' : 'max-w-4xl mx-auto px-4 sm:px-8 py-12'} flex flex-col items-center gap-8`}>
        {/* Header */}
        <div className="w-full text-center">
          <h1 className="font-['Inter',sans-serif] font-bold text-3xl sm:text-[38px] text-[#1a3c2e] dark:text-[#E0E6DF] leading-tight">
            {loading
              ? 'Volunteer Profile'
              : !profileId
                ? 'Setup Volunteer Profile'
                : isEditing
                  ? 'Edit Volunteer Profile'
                  : 'Volunteer Profile'}
            <span className="text-[#2d8a56] dark:text-[#A5D6A7]"> — ResQMeal</span>
          </h1>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="w-full max-w-[680px] bg-white dark:bg-[#202923] border border-[#d6d0c4] dark:border-[#3D4A40] rounded-[20px] p-10 text-center text-sm text-[#6b7280] dark:text-[#A8B5A9] shadow-[0_12px_14px_rgba(0,0,0,0.08),0_2px_4px_rgba(0,0,0,0.04)]">
            Loading volunteer profile...
          </div>
        ) : profileId && !isEditing ? (
          /* Profile Details View (shown once profile is created) */
          <div className="w-full max-w-[680px] flex flex-col gap-5">
            {savedSuccess && (
              <div className="animate-pop-in bg-[#e6f4ec] dark:bg-[#1E3527] border border-[#2d8a56] rounded-[20px] p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="animate-check-pop w-9 h-9 rounded-full bg-[#2d8a56] text-white flex items-center justify-center shrink-0">
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] text-[15px]">
                      Profile saved!
                    </p>
                    <p className="text-xs text-[#2d8a56] dark:text-[#A5D6A7]">
                      Your volunteer preferences are now up to date.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="px-5 py-2.5 rounded-full bg-[#1a3c2e] hover:bg-[#227a47] text-white text-sm font-semibold transition cursor-pointer shrink-0"
                >
                  Return to Dashboard
                </button>
              </div>
            )}

            <div className="bg-white dark:bg-[#202923] border border-[#d6d0c4] dark:border-[#3D4A40] rounded-[20px] p-6 sm:p-8 shadow-[0_12px_14px_rgba(0,0,0,0.08),0_2px_4px_rgba(0,0,0,0.04)] flex flex-col gap-6">
              {/* Top Header Row */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#e8e3d9] dark:border-[#3D4A40]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Volunteer Details
                  </p>
                  <h2 className="text-2xl font-bold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.volunteerName || storedUser?.name || 'Volunteer'}
                  </h2>
                  <p className="text-sm text-[#6b7280] dark:text-[#A8B5A9] mt-0.5">
                    {savedData.serviceArea || 'No service area set'}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                    savedData.isAvailable
                      ? 'bg-[#e6f4ec] dark:bg-[#263B2D] text-[#227a47] dark:text-[#A5D6A7] border border-[#2d8a56]/40'
                      : 'bg-[#f5f3ef] dark:bg-[#293A30] text-[#6b7280] dark:text-[#A8B5A9] border border-[#d6d0c4] dark:border-[#3D4A40]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      savedData.isAvailable ? 'bg-[#2d8a56]' : 'bg-[#9ca3af]'
                    }`}
                  />
                  {savedData.isAvailable ? 'Available' : 'Hidden'}
                </span>
              </div>

              {/* Inline Error */}
              {errorMsg && (
                <div className="animate-pop-in px-4 py-3 rounded-xl text-sm font-medium bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              {/* Saved Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 text-sm">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Service Area
                  </p>
                  <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.serviceArea || '—'}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Vehicle Type
                  </p>
                  <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.vehicleType || '—'}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Age
                  </p>
                  <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.age || '—'}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Gender
                  </p>
                  <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.gender || '—'}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Home Location
                  </p>
                  <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.homeLocation || '—'}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Available Hours (approx.)
                  </p>
                  <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.availableHours ? `${savedData.availableHours} hrs/wk` : '—'}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Carry Capacity (approx.)
                  </p>
                  <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.carryCapacity || '—'}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-[#6b7280] dark:text-[#A8B5A9]">
                    Max Travel Distance by Vehicle
                  </p>
                  <p className="font-semibold text-[#1a3c2e] dark:text-[#E0E6DF] mt-1">
                    {savedData.maxTravelDistance || '—'}
                  </p>
                </div>
              </div>

              {/* Live Availability Toggle */}
              <div className="flex items-center justify-between pt-5 border-t border-[#e8e3d9] dark:border-[#3D4A40]">
                <div className="flex flex-col gap-1">
                  <span className="font-semibold text-[15px] text-[#1a3c2e] dark:text-[#E0E6DF]">
                    Availability
                  </span>
                  <span className="text-[13px] text-[#6b7280] dark:text-[#A8B5A9]">
                    {savedData.isAvailable
                      ? 'Visible to coordinators'
                      : 'Currently offline / hidden'}
                  </span>
                  {toggleMsg && (
                    <span className="text-xs font-medium text-[#2d8a56] dark:text-[#A5D6A7] animate-pop-in">
                      {toggleMsg}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={savedData.isAvailable}
                  disabled={toggling}
                  onClick={handleToggleAvailability}
                  className={`relative inline-flex h-[24px] w-[44px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                    savedData.isAvailable ? 'bg-[#2d8a56]' : 'bg-[#d6d0c4] dark:bg-[#3D4A40]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-[20px] w-[20px] transform rounded-full bg-white shadow transition duration-200 ${
                      savedData.isAvailable ? 'translate-x-[20px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormData({ ...savedData })
                    setSavedSuccess(false)
                    setErrorMsg('')
                    setToggleMsg('')
                    setIsEditing(true)
                  }}
                  className="px-6 py-3 rounded-full bg-[#1a3c2e] dark:bg-[#39834D] hover:bg-[#227a47] dark:hover:bg-[#4B9A5E] text-white font-semibold text-sm transition cursor-pointer"
                >
                  Edit Profile
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="px-6 py-3 rounded-full border border-[#d6d0c4] dark:border-[#3D4A40] text-[#1a3c2e] dark:text-[#E0E6DF] hover:bg-[#f5f3ef] dark:hover:bg-[#293A30] font-semibold text-sm transition cursor-pointer"
                >
                  Back to Dashboard
                </button>
              </div>
            </div>
          </div>
        ) : (
        /* Content Row (Setup / Edit Form) */
        <div className="w-full max-w-[760px] flex flex-col md:flex-row gap-8 items-start">
          {/* Left Form Column */}
          <form onSubmit={handleSubmit} className="w-full md:w-[520px] flex flex-col gap-6 shrink-0">
            <div className="bg-white border border-[#d6d0c4] rounded-[20px] p-6 sm:p-8 shadow-[0_12px_14px_rgba(0,0,0,0.08),0_2px_4px_rgba(0,0,0,0.04)] flex flex-col gap-7">
              {loading ? (
                <p className="text-sm text-[#6b7280] py-8 text-center">Loading volunteer profile...</p>
              ) : (
                <>
                  {/* Service Area */}
                  <div className="flex flex-col gap-2.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Service Area <span className="text-[#2d8a56]">*</span>
                    </label>
                    <select
                      name="serviceArea"
                      value={formData.serviceArea}
                      onChange={handleChange}
                      className={`w-full bg-[#f5f3ef] border border-[#d6d0c4] rounded-[12px] px-4 py-3.5 text-[15px] focus:outline-none focus:border-[#2d8a56] ${
                        formData.serviceArea ? 'text-[#1a3c2e]' : 'text-[#6b7280]'
                      }`}
                    >
                      <option value="">Select your service area</option>
                      {SERVICE_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Volunteer Name */}
                  <div className="flex flex-col gap-2.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Volunteer Name
                    </label>
                    <input
                      type="text"
                      name="volunteerName"
                      value={formData.volunteerName}
                      onChange={handleChange}
                      placeholder="Enter your full name"
                      className="w-full bg-[#f5f3ef] border border-[#d6d0c4] rounded-[12px] px-4 py-3.5 text-[15px] text-[#1a3c2e] placeholder:text-[#6b7280] focus:outline-none focus:border-[#2d8a56]"
                    />
                  </div>

                  {/* Age */}
                  <div className="flex flex-col gap-2.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Age
                    </label>
                    <input
                      type="number"
                      min="16"
                      max="100"
                      name="age"
                      value={formData.age}
                      onChange={handleChange}
                      placeholder="Enter your age"
                      className="w-full bg-[#f5f3ef] border border-[#d6d0c4] rounded-[12px] px-4 py-3.5 text-[15px] text-[#1a3c2e] placeholder:text-[#6b7280] focus:outline-none focus:border-[#2d8a56]"
                    />
                  </div>

                  {/* Gender */}
                  <div className="flex flex-col gap-2.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Gender
                    </label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      className={`w-full bg-[#f5f3ef] border border-[#d6d0c4] rounded-[12px] px-4 py-3.5 text-[15px] focus:outline-none focus:border-[#2d8a56] ${
                        formData.gender ? 'text-[#1a3c2e]' : 'text-[#6b7280]'
                      }`}
                    >
                      <option value="">Select your gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {/* Home Location */}
                  <div className="flex flex-col gap-2.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Home Location
                    </label>
                    <input
                      type="text"
                      name="homeLocation"
                      value={formData.homeLocation}
                      onChange={handleChange}
                      placeholder="Enter your home location"
                      className="w-full bg-[#f5f3ef] border border-[#d6d0c4] rounded-[12px] px-4 py-3.5 text-[15px] text-[#1a3c2e] placeholder:text-[#6b7280] focus:outline-none focus:border-[#2d8a56]"
                    />
                  </div>

                  {/* Vehicle Type */}
                  <div className="flex flex-col gap-3.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Vehicle Type <span className="text-[#2d8a56]">*</span>
                    </label>
                    <div className="flex flex-wrap gap-3">
                      {VEHICLE_OPTIONS.map((vehicle) => {
                        const selected = formData.vehicleType === vehicle
                        return (
                          <button
                            key={vehicle}
                            type="button"
                            onClick={() => {
                              setSavedSuccess(false)
                              setErrorMsg('')
                              setFormData((prev) => ({ ...prev, vehicleType: vehicle }))
                            }}
                            className={`w-[120px] py-3 px-4 rounded-[12px] border text-[14px] font-medium transition cursor-pointer ${
                              selected
                                ? 'bg-[#e6f4ec] border-[#2d8a56] text-[#1a3c2e]'
                                : 'bg-[#f5f3ef] border-[#d6d0c4] text-[#374151] hover:border-[#2d8a56]/60'
                            }`}
                          >
                            {vehicle}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Available Hours */}
                  <div className="flex flex-col gap-2.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Available Hours (approx.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="168"
                      name="availableHours"
                      value={formData.availableHours}
                      onChange={handleChange}
                      placeholder="Enter available hours"
                      className="w-full bg-[#f5f3ef] border border-[#d6d0c4] rounded-[12px] px-4 py-3.5 text-[15px] text-[#1a3c2e] placeholder:text-[#6b7280] focus:outline-none focus:border-[#2d8a56]"
                    />
                  </div>

                  {/* Carry Capacity */}
                  <div className="flex flex-col gap-2.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Carry Capacity (approx.)
                    </label>
                    <input
                      type="text"
                      name="carryCapacity"
                      value={formData.carryCapacity}
                      onChange={handleChange}
                      placeholder="Enter carry capacity"
                      className="w-full bg-[#f5f3ef] border border-[#d6d0c4] rounded-[12px] px-4 py-3.5 text-[15px] text-[#1a3c2e] placeholder:text-[#6b7280] focus:outline-none focus:border-[#2d8a56]"
                    />
                  </div>

                  {/* Max Travel Distance */}
                  <div className="flex flex-col gap-2.5">
                    <label className="font-semibold text-[16px] text-[#1a3c2e]">
                      Max Travel Distance by Vehicle
                    </label>
                    <input
                      type="text"
                      name="maxTravelDistance"
                      value={formData.maxTravelDistance}
                      onChange={handleChange}
                      placeholder="Enter max travel distance"
                      className="w-full bg-[#f5f3ef] border border-[#d6d0c4] rounded-[12px] px-4 py-3.5 text-[15px] text-[#1a3c2e] placeholder:text-[#6b7280] focus:outline-none focus:border-[#2d8a56]"
                    />
                  </div>

                  {/* Availability Toggle */}
                  <div className="flex items-center justify-between py-2">
                    <div className="flex flex-col gap-1">
                      <span className="font-semibold text-[16px] text-[#1a3c2e]">
                        Availability
                      </span>
                      <span className="text-[14px] text-[#6b7280]">
                        {formData.isAvailable
                          ? 'Visible to coordinators'
                          : 'Currently offline / hidden'}
                      </span>
                      {toggleMsg && (
                        <span className="text-xs font-medium text-[#2d8a56] animate-pop-in">
                          {toggleMsg}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.isAvailable}
                      disabled={toggling}
                      onClick={handleToggleAvailability}
                      className={`relative inline-flex h-[24px] w-[44px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                        formData.isAvailable ? 'bg-[#2d8a56]' : 'bg-[#d6d0c4]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-[20px] w-[20px] transform rounded-full bg-white shadow transition duration-200 ${
                          formData.isAvailable ? 'translate-x-[20px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Inline Error right above Save Button */}
            {errorMsg && (
              <div className="animate-pop-in px-5 py-3.5 rounded-2xl text-sm font-medium bg-red-50 border border-red-300 text-red-700">
                {errorMsg}
              </div>
            )}

            {/* Save / Cancel Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="submit"
                disabled={saving || loading}
                className="flex-1 bg-[#1a3c2e] hover:bg-[#227a47] active:scale-[0.99] text-white font-semibold text-[16px] py-4 px-6 rounded-full shadow-[0_8px_10px_rgba(26,60,46,0.2)] transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2.5"
              >
                {saving ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    <span>Saving Profile...</span>
                  </>
                ) : (
                  <span>{profileId ? 'Save Changes' : 'Save Profile'}</span>
                )}
              </button>

              {profileId && isEditing && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setFormData({ ...savedData })
                    setErrorMsg('')
                    setToggleMsg('')
                    setIsEditing(false)
                  }}
                  className="sm:w-auto px-6 py-4 rounded-full border border-[#d6d0c4] bg-white hover:bg-[#f5f3ef] text-[#1a3c2e] font-semibold text-[16px] transition cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
              )}
            </div>

            {/* Animated Saved Confirmation + Return to Dashboard */}
            {savedSuccess && (
              <div className="animate-pop-in bg-[#e6f4ec] border border-[#2d8a56] rounded-[20px] p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="animate-check-pop w-9 h-9 rounded-full bg-[#2d8a56] text-white flex items-center justify-center shrink-0">
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-semibold text-[#1a3c2e] text-[15px]">Profile saved!</p>
                    <p className="text-xs text-[#2d8a56]">
                      Your volunteer preferences are now up to date.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="px-5 py-2.5 rounded-full bg-[#1a3c2e] hover:bg-[#227a47] text-white text-sm font-semibold transition cursor-pointer shrink-0"
                >
                  Return to Dashboard
                </button>
              </div>
            )}
          </form>

          {/* Right Sidebar */}
          <aside className="w-full md:w-[208px] flex flex-col gap-4 shrink-0">
            <div className="bg-white border border-[#d6d0c4] rounded-[20px] p-6 shadow-[0_12px_14px_rgba(0,0,0,0.08),0_2px_4px_rgba(0,0,0,0.04)] flex flex-col gap-4">
              <h2 className="font-semibold text-[16px] text-[#1a3c2e]">Profile Summary</h2>
              <p className="text-[14px] text-[#6b7280]">
                Use this space to review your setup before saving.
              </p>

              <div className="flex flex-col gap-3 text-[13px]">
                <div>
                  <p className="text-[#6b7280]">Service Area</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">{formData.serviceArea || '—'}</p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Vehicle Type</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">{formData.vehicleType || '—'}</p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Availability</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">
                    {formData.isAvailable ? 'Visible' : 'Hidden'}
                  </p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Volunteer Name</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">{formData.volunteerName || '—'}</p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Age</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">{formData.age || '—'}</p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Gender</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">{formData.gender || '—'}</p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Home Location</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">{formData.homeLocation || '—'}</p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Available Hours (approx.)</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">
                    {formData.availableHours ? `${formData.availableHours} hrs/wk` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Carry Capacity (approx.)</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">{formData.carryCapacity || '—'}</p>
                </div>
                <div>
                  <p className="text-[#6b7280]">Max Travel Distance by Vehicle</p>
                  <p className="font-medium text-[#1a3c2e] mt-1">
                    {formData.maxTravelDistance || '—'}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[#e6f4ec] border border-[#2d8a56] rounded-[20px] p-6 shadow-[0_2px_4px_rgba(0,0,0,0.04)] flex flex-col gap-3 text-[#1a3c2e]">
              <h3 className="font-semibold text-[16px]">Need help?</h3>
              <p className="text-[14px]">
                Choose the vehicle you’ll use for pickups. You can update your profile when your
                availability changes.
              </p>
            </div>
          </aside>
        </div>
        )}

        {/* Quote & Watermark */}
        <div className="w-full max-w-[760px] flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 pb-6">
          <p className="text-[13px] text-[#6b7280]">
            “If you can't feed a hundred people, then feed just one.” — Mother Teresa
          </p>
          <p className="font-bold text-4xl text-[#1a3c2e]/15 select-none">ResQMeal</p>
        </div>
      </main>
    </div>
  )
}
