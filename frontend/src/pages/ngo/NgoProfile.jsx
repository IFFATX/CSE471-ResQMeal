import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  MapPin,
  Users,
  Utensils,
  Leaf,
  Drumstick,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  ShieldCheck,
} from 'lucide-react'
import VerifiedBadge from '../../components/common/VerifiedBadge.jsx'

const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

const FOOD_PREFERENCE_OPTIONS = [
  {
    value: 'veg',
    label: 'Veg Only',
    description: 'Vegetarian meals & produce',
    icon: Leaf,
  },
  {
    value: 'non-veg',
    label: 'Non-Veg Only',
    description: 'Meat, poultry, or fish meals',
    icon: Drumstick,
  },
  {
    value: 'both',
    label: 'Both (Veg & Non-Veg)',
    description: 'Accepts all surplus food types',
    icon: Utensils,
  },
]

function getStoredAuth() {
  const token = sessionStorage.getItem('token')
  const rawUser = sessionStorage.getItem('user')

  if (!token || !rawUser) {
    return { token: null, user: null }
  }

  try {
    return { token, user: JSON.parse(rawUser) }
  } catch {
    return { token: null, user: null }
  }
}

function NgoProfile() {
  const { token, user } = getStoredAuth()

  const [formData, setFormData] = useState({
    organizationName: '',
    address: '',
    peopleServed: '',
    foodPreference: 'both',
  })

  const userRole = user?.role
  const canLoadProfile = Boolean(token && userRole === 'ngo')

  const [accountInfo, setAccountInfo] = useState(user)
  const [isApproved, setIsApproved] = useState(false)
  const [hasExistingProfile, setHasExistingProfile] = useState(false)
  const [savedProfile, setSavedProfile] = useState(null)
  const [loading, setLoading] = useState(canLoadProfile)
  const [saving, setSaving] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [statusType, setStatusType] = useState('')

  useEffect(() => {
    if (!canLoadProfile) {
      return
    }

    const fetchProfile = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/ngo/profile`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Failed to load NGO profile.')
        }

        if (data.account) {
          setAccountInfo(data.account)
        }

        if (data.profile) {
          setHasExistingProfile(true)
          setSavedProfile(data.profile)
          setFormData({
            organizationName: data.profile.organizationName || '',
            address: data.profile.address || '',
            peopleServed: String(data.profile.peopleServed ?? ''),
            foodPreference: data.profile.foodPreference || 'both',
          })
        }

        const verificationResponse = await fetch(`${API_BASE_URL}/api/verification/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const verificationData = await verificationResponse.json()

        if (!verificationResponse.ok) {
          throw new Error(
            verificationData.message || 'Failed to load verification status.'
          )
        }

        setIsApproved(Boolean(verificationData.isApproved))
      } catch (error) {
        setStatusMessage(
          error.message || 'Could not connect to the backend server.'
        )
        setStatusType('error')
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [canLoadProfile, token])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setStatusMessage('')
    setStatusType('')

    const trimmedName = formData.organizationName.trim()
    const trimmedAddress = formData.address.trim()
    const parsedPeople = Number(formData.peopleServed)

    if (!trimmedName) {
      setStatusMessage('Please enter your organization name.')
      setStatusType('error')
      return
    }

    if (!trimmedAddress) {
      setStatusMessage('Please enter your organization address.')
      setStatusType('error')
      return
    }

    if (!Number.isInteger(parsedPeople) || parsedPeople < 1) {
      setStatusMessage('Number of people served must be at least 1.')
      setStatusType('error')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(`${API_BASE_URL}/api/ngo/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          organizationName: trimmedName,
          address: trimmedAddress,
          peopleServed: parsedPeople,
          foodPreference: formData.foodPreference,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to save NGO profile.')
      }

      setHasExistingProfile(true)
      setSavedProfile(data.profile)
      setStatusMessage(
        data.message || 'NGO organization profile saved successfully!'
      )
      setStatusType('success')
    } catch (error) {
      setStatusMessage(
        error.message || 'Unable to save profile. Please try again.'
      )
      setStatusType('error')
    } finally {
      setSaving(false)
    }
  }

  const cardStyle =
    'bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl shadow-sm transition-colors duration-300'

  const inputStyle =
    'w-full px-4 py-3 rounded-xl border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] text-gray-800 dark:text-[#E0E6DF] placeholder:text-gray-400 dark:placeholder:text-[#A8B5A9] outline-none focus:ring-2 focus:ring-[#6B8F71] transition'

  if (!token || !user) {
    return (
      <div className={`${cardStyle} p-8 max-w-xl`}>
        <h2 className="text-2xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
          Login Required
        </h2>
        <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-2">
          Please log in with your NGO account to set up your organization profile.
        </p>
        <Link
          to="/login"
          className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-[#237A45] hover:bg-[#195D34] text-white font-semibold transition"
        >
          Go to Login
        </Link>
      </div>
    )
  }

  if (user.role !== 'ngo') {
    return (
      <div className={`${cardStyle} p-8 max-w-xl`}>
        <h2 className="text-2xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
          NGO Profile Setup
        </h2>
        <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-2 leading-relaxed">
          You are currently logged in as a{' '}
          <span className="font-semibold capitalize text-[#237A45] dark:text-[#A5D6A7]">
            {user.role}
          </span>
          . Organization profile setup is available only for NGO accounts.
        </p>
        <Link
          to="/dashboard"
          className="inline-block mt-5 font-semibold text-[#237A45] dark:text-[#A5D6A7] hover:underline"
        >
          ← Back to Dashboard
        </Link>
      </div>
    )
  }

  if (loading) {
    return (
      <div className={`${cardStyle} p-10 flex items-center justify-center gap-3`}>
        <Loader2 className="animate-spin text-[#237A45] dark:text-[#A5D6A7]" size={24} />
        <span className="text-[#625E54] dark:text-[#A8B5A9] font-medium">
          Loading your NGO organization profile...
        </span>
      </div>
    )
  }

  const preferenceLabel =
    FOOD_PREFERENCE_OPTIONS.find(
      (opt) => opt.value === (savedProfile?.foodPreference || formData.foodPreference)
    )?.label || 'Both'

  return (
    <div className="space-y-8">
      {/* Header */}
      <section>
        <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9]">
          My Account / NGO Organization Profile
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4 mt-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#237A45] dark:text-[#A5D6A7]">
              NGO Organization Profile
            </h1>
            <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-1">
              Set up your organization details so donors can match surplus food with your community.
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider ${
              hasExistingProfile
                ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300 border border-green-200 dark:border-green-800'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
            }`}
          >
            <ShieldCheck size={16} />
            {hasExistingProfile ? 'Profile Active' : 'Setup Needed'}
          </span>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className={`${cardStyle} p-6 sm:p-8 lg:col-span-2 space-y-6`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-[#E8DDC9] dark:border-[#3D4A40]">
            <div className="w-10 h-10 rounded-xl bg-[#E8F0E8] dark:bg-[#293A30] flex items-center justify-center text-[#237A45] dark:text-[#A5D6A7]">
              <Building2 size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#237A45] dark:text-[#A5D6A7]">
                Organization Details
              </h2>
              <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">
                All fields are required to complete your NGO profile.
              </p>
            </div>
          </div>

          {/* Organization Name */}
          <div>
            <label
              htmlFor="organizationName"
              className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2"
            >
              Organization Name
            </label>
            <div className="relative">
              <Building2
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A756A] dark:text-[#A8B5A9]"
              />
              <input
                id="organizationName"
                type="text"
                name="organizationName"
                value={formData.organizationName}
                onChange={handleChange}
                placeholder="e.g., Hope Community Kitchen"
                className={`${inputStyle} pl-10`}
                required
              />
            </div>
          </div>

          {/* Address */}
          <div>
            <label
              htmlFor="address"
              className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2"
            >
              Organization Address
            </label>
            <div className="relative">
              <MapPin
                size={18}
                className="absolute left-3.5 top-3.5 text-[#7A756A] dark:text-[#A8B5A9]"
              />
              <textarea
                id="address"
                name="address"
                rows={3}
                value={formData.address}
                onChange={handleChange}
                placeholder="e.g., House 14, Road 6, Dhanmondi, Dhaka 1205"
                className={`${inputStyle} pl-10 resize-none`}
                required
              />
            </div>
          </div>

          {/* Number of People Served */}
          <div>
            <label
              htmlFor="peopleServed"
              className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2"
            >
              Number of People Served (Daily Capacity)
            </label>
            <div className="relative">
              <Users
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A756A] dark:text-[#A8B5A9]"
              />
              <input
                id="peopleServed"
                type="number"
                name="peopleServed"
                min="1"
                step="1"
                value={formData.peopleServed}
                onChange={handleChange}
                placeholder="e.g., 150"
                className={`${inputStyle} pl-10`}
                required
              />
            </div>
          </div>

          {/* Food Preference */}
          <div>
            <span className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-3">
              Food Preference
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {FOOD_PREFERENCE_OPTIONS.map((option) => {
                const Icon = option.icon
                const isSelected = formData.foodPreference === option.value

                return (
                  <label
                    key={option.value}
                    className={`cursor-pointer rounded-xl p-4 border transition-all flex flex-col gap-2 ${
                      isSelected
                        ? 'border-[#237A45] bg-[#E8F0E8]/70 dark:border-[#A5D6A7] dark:bg-[#293A30] shadow-sm'
                        : 'border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#1B231E] hover:border-[#6B8F71]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="foodPreference"
                      value={option.value}
                      checked={isSelected}
                      onChange={handleChange}
                      className="sr-only"
                    />
                    <div className="flex items-center justify-between">
                      <Icon
                        size={20}
                        className={
                          isSelected
                            ? 'text-[#237A45] dark:text-[#A5D6A7]'
                            : 'text-[#7A756A] dark:text-[#A8B5A9]'
                        }
                      />
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          isSelected
                            ? 'border-[#237A45] dark:border-[#A5D6A7]'
                            : 'border-[#B8AE9B] dark:border-[#556658]'
                        }`}
                      >
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-[#237A45] dark:bg-[#A5D6A7]" />
                        )}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[#2E2B24] dark:text-[#E0E6DF]">
                        {option.label}
                      </p>
                      <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9] mt-0.5">
                        {option.description}
                      </p>
                    </div>
                  </label>
                )
              })}
            </div>
          </div>

          {/* Feedback Alert */}
          {statusMessage && (
            <div
              role="alert"
              className={`p-3.5 rounded-xl text-sm flex items-center gap-2.5 border ${
                statusType === 'success'
                  ? 'bg-green-100 dark:bg-green-950/60 text-green-800 dark:text-green-300 border-green-200 dark:border-green-800'
                  : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
              }`}
            >
              {statusType === 'success' ? (
                <CheckCircle2 size={18} className="shrink-0" />
              ) : (
                <AlertCircle size={18} className="shrink-0" />
              )}
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="
                inline-flex items-center justify-center gap-2
                px-6 py-3 rounded-xl
                bg-[#237A45] dark:bg-[#39834D]
                hover:bg-[#195D34] dark:hover:bg-[#4B9A5E]
                text-white font-semibold
                transition duration-200
                disabled:opacity-60 disabled:cursor-not-allowed
              "
            >
              {saving ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={18} />
                  {hasExistingProfile
                    ? 'Update Organization Profile'
                    : 'Save Organization Profile'}
                </>
              )}
            </button>
          </div>
        </form>

        {/* Profile Summary (always visible, not inside a card) */}
        <section className="p-6 space-y-5">
          <div>
            <h3 className="text-lg font-bold text-[#237A45] dark:text-[#A5D6A7]">
              Profile Summary
            </h3>
            <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9] mt-1">
              {hasExistingProfile
                ? 'Your saved organization details.'
                : 'Preview of how your NGO profile will appear.'}
            </p>
          </div>

          <div className="space-y-4 text-sm border-t border-[#E8DDC9] dark:border-[#3D4A40] pt-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#A49A87] dark:text-[#758579] font-semibold">
                Organization Name
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <p className="font-semibold text-[#2E2B24] dark:text-[#E0E6DF]">
                  {savedProfile?.organizationName ||
                    formData.organizationName ||
                    'Not set yet'}
                </p>
                {isApproved && <VerifiedBadge />}
              </div>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-[#A49A87] dark:text-[#758579] font-semibold">
                Address
              </p>
              <p className="text-[#625E54] dark:text-[#A8B5A9] mt-0.5 leading-relaxed">
                {savedProfile?.address || formData.address || 'Not set yet'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-[#F3EBDD] dark:bg-[#171D19]">
                <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">
                  People Served
                </p>
                <p className="text-lg font-bold text-[#237A45] dark:text-[#A5D6A7] mt-0.5">
                  {savedProfile?.peopleServed || formData.peopleServed || '—'}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#F3EBDD] dark:bg-[#171D19]">
                <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">
                  Preference
                </p>
                <p className="text-sm font-bold text-[#237A45] dark:text-[#A5D6A7] mt-1 capitalize">
                  {savedProfile?.foodPreference || formData.foodPreference || '—'}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">
              Selected preference: <span className="font-semibold">{preferenceLabel}</span>
            </p>
          </div>

          {accountInfo && (
            <div className="border-t border-[#E8DDC9] dark:border-[#3D4A40] pt-4 text-xs text-[#7A756A] dark:text-[#A8B5A9] space-y-1">
              <p className="font-semibold text-[#625E54] dark:text-[#E0E6DF]">
                Account Contact
              </p>
              <p>{accountInfo.name}</p>
              <p>{accountInfo.email}</p>
              {accountInfo.phone && <p>{accountInfo.phone}</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default NgoProfile
