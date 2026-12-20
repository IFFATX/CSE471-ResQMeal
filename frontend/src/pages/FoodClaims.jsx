import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import SmartMatchPanel from '../components/matching/SmartMatchPanel.jsx'
import { dispatchNotificationsUpdated } from '../utils/pushNotifications.js'

const API_BASE = import.meta.env.VITE_API_URL || ''

function getStockFoodImage(listing) {
  const name = (listing.foodName || '').toLowerCase()
  const cat = (listing.foodCategory || '').toLowerCase()
  if (name.includes('bread') || cat.includes('bakery')) return '/assets/figma/food-bread.png'
  if (name.includes('curry') || cat.includes('vegetarian')) return '/assets/figma/food-curry.png'
  return '/assets/figma/food-biryani.png'
}

function getFoodImage(listing) {
  if (listing?.photos?.length) {
    const firstPhoto = listing.photos[0]
    if (typeof firstPhoto === 'string' && firstPhoto.trim()) {
      if (/^https?:\/\//i.test(firstPhoto)) return firstPhoto
      const normalizedPath = firstPhoto.startsWith('/') ? firstPhoto : `/${firstPhoto}`
      return `${API_BASE}${normalizedPath}`
    }
  }
  return getStockFoodImage(listing)
}

export default function FoodClaims({ embedded = false, defaultTab }) {
  const navigate = useNavigate()
  const storedUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('user') || 'null')
    } catch {
      return null
    }
  })()

  const token = sessionStorage.getItem('token')
  const userRole = storedUser?.role || ''
  const isNgo = userRole === 'ngo'
  const isDonor = userRole === 'donor'
  const isAdmin = userRole === 'admin'

  const ngoName = isNgo && storedUser?.name ? storedUser.name : ''
  const ngoUserIdForClaim = isNgo ? storedUser?._id || storedUser?.id || null : null
  const displayName = storedUser?.name || (isDonor ? 'Donor' : isNgo ? ngoName : 'Guest')
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const [activeTab, setActiveTab] = useState(
    defaultTab || (storedUser?.role === 'donor' ? 'donor' : 'available')
  ) // 'available' | 'claimed' | 'claims' | 'donor'
  const [availableListings, setAvailableListings] = useState([])
  const [claimedListings, setClaimedListings] = useState([])
  const [ngoClaims, setNgoClaims] = useState([])
  const [reviewQueue, setReviewQueue] = useState([])
  const [selectedId, setSelectedId] = useState(null)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All food types')
  const [foodType, setFoodType] = useState('all')
  const [minServings, setMinServings] = useState('')
  const [expiringSoon, setExpiringSoon] = useState(false)
  const [sortBy, setSortBy] = useState('expiry')
  const [userLocation, setUserLocation] = useState(null)

  const [loading, setLoading] = useState(true)
  const [actionId, setActionId] = useState(null)
  const [feedback, setFeedback] = useState({ text: '', type: '' })
  const [currentTime, setCurrentTime] = useState(0)

  const fetchData = async () => {
    try {
      const availParams = new URLSearchParams({ status: 'Available' })
      if (category !== 'All food types') availParams.set('category', category)

      const authHeaders = token ? { Authorization: `Bearer ${token}` } : {}
      const [availRes, claimedRes, ngoClaimsRes, reviewRes] = await Promise.all([
        fetch(`${API_BASE}/api/food/available?${availParams.toString()}`),
        fetch(`${API_BASE}/api/food/available?status=Claimed`),
        isNgo && ngoName
          ? fetch(`${API_BASE}/api/claims/ngo/${encodeURIComponent(ngoName)}`)
          : Promise.resolve(null),
        (isDonor || isAdmin) && token
          ? fetch(`${API_BASE}/api/claims/review-queue`, { headers: authHeaders })
          : Promise.resolve(null),
      ])

      const [availJson, claimedJson, ngoClaimsJson, reviewJson] = await Promise.all([
        availRes.json(),
        claimedRes.json(),
        ngoClaimsRes ? ngoClaimsRes.json() : Promise.resolve(null),
        reviewRes ? reviewRes.json() : Promise.resolve(null),
      ])

      setCurrentTime(Date.now())
      if (availRes.ok && Array.isArray(availJson.data)) {
        setAvailableListings(availJson.data)
        if (availJson.data.length > 0) {
          setSelectedId((current) => current || availJson.data[0]._id)
        }
      }
      if (claimedRes.ok && Array.isArray(claimedJson.data)) {
        setClaimedListings(claimedJson.data)
      }
      if (ngoClaimsRes && ngoClaimsRes.ok && Array.isArray(ngoClaimsJson?.data)) {
        setNgoClaims(ngoClaimsJson.data)
      } else {
        setNgoClaims([])
      }
      if (reviewRes && reviewRes.ok && Array.isArray(reviewJson?.data)) {
        setReviewQueue(reviewJson.data)
      } else {
        setReviewQueue([])
      }
    } catch (err) {
      console.error('Failed to load food & claims:', err)
      setFeedback({ text: 'Could not load food listings from backend.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // This effect intentionally synchronizes server-owned listing data.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData()
    const refreshTimer = window.setInterval(fetchData, 15_000)
    return () => window.clearInterval(refreshTimer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category])

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const filteredAvailable = useMemo(() => {
    const q = search.trim().toLowerCase()
    const now = currentTime
    const list = availableListings.filter((item) => {
      const matchesSearch = !q || (
        item.foodName?.toLowerCase().includes(q) ||
        item.donorName?.toLowerCase().includes(q) ||
        item.pickupLocation?.toLowerCase().includes(q) ||
        item.pickupAddress?.toLowerCase().includes(q)
      )
      const matchesType = foodType === 'all' || item.foodType === foodType
      const matchesServings =
        !minServings || Number(item.servingsCount || item.servings || 0) >= Number(minServings)
      const expiry = new Date(item.expiryTime).getTime()
      const matchesNotExpired = !Number.isFinite(expiry) || expiry > now
      const matchesExpiry =
        !expiringSoon || (Number.isFinite(expiry) && expiry > now && expiry <= now + 6 * 60 * 60 * 1000)
      return matchesSearch && matchesType && matchesServings && matchesNotExpired && matchesExpiry
    })

    if (sortBy === 'servings') {
      return [...list].sort((a, b) => (b.servingsCount || 0) - (a.servingsCount || 0))
    }
    if (sortBy === 'expiry') {
      return [...list].sort((a, b) => {
        const aExpiry = new Date(a.expiryTime).getTime()
        const bExpiry = new Date(b.expiryTime).getTime()
        return (Number.isFinite(aExpiry) ? aExpiry : Infinity) -
          (Number.isFinite(bExpiry) ? bExpiry : Infinity)
      })
    }
    if (sortBy === 'distance' && userLocation) {
      const distanceFromUser = (item) => {
        const coordinates = item.location?.coordinates
        if (!Array.isArray(coordinates) || coordinates.length !== 2) return Infinity
        const [lng, lat] = coordinates.map(Number)
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Infinity
        const radians = (value) => (value * Math.PI) / 180
        const dLat = radians(lat - userLocation.lat)
        const dLng = radians(lng - userLocation.lng)
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(radians(userLocation.lat)) *
            Math.cos(radians(lat)) *
            Math.sin(dLng / 2) ** 2
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      }
      return [...list].sort((a, b) => distanceFromUser(a) - distanceFromUser(b))
    }
    return list
  }, [availableListings, currentTime, expiringSoon, foodType, minServings, search, sortBy, userLocation])

  const pendingNgoClaims = useMemo(
    () => ngoClaims.filter((c) => c.status === 'Pending'),
    [ngoClaims]
  )
  const confirmedNgoClaims = useMemo(
    () => ngoClaims.filter((c) => c.status === 'Confirmed'),
    [ngoClaims]
  )
  const activeNgoClaimsCount = pendingNgoClaims.length + confirmedNgoClaims.length
  const confirmedServings = useMemo(
    () => confirmedNgoClaims.reduce((sum, c) => sum + (c.requestedServings || 0), 0),
    [confirmedNgoClaims]
  )

  const latestConfirmed = confirmedNgoClaims[0]

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setFeedback({ text: 'Location services are not available in this browser.', type: 'error' })
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setUserLocation({ lat: coords.latitude, lng: coords.longitude })
        setFeedback({ text: 'Distance sorting is using your current location.', type: 'success' })
      },
      () => setFeedback({ text: 'Could not access your location. Allow location access and try again.', type: 'error' }),
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const handleRequestClaim = async (listing) => {
    setActionId(listing._id)
    setFeedback({ text: '', type: '' })
    try {
      const res = await fetch(`${API_BASE}/api/claims/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          foodListingId: listing._id,
          ngoUserId: ngoUserIdForClaim,
          ngoName,
          requestedServings: listing.servingsCount,
          notes: `Claim requested by ${ngoName}`,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'Failed to submit claim.')

      setSelectedId(listing._id)
      setFeedback({
        text: `Claim ${json.data?.claimReference || ''} submitted for ${listing.foodName} (Pending donor confirmation).`,
        type: 'success',
      })
      dispatchNotificationsUpdated()
      await fetchData()
    } catch (err) {
      setFeedback({ text: err.message, type: 'error' })
    } finally {
      setActionId(null)
    }
  }

  const handleReviewClaim = async (claimId, status) => {
    setActionId(claimId)
    setFeedback({ text: '', type: '' })
    try {
      const headers = { 'Content-Type': 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`
      const res = await fetch(`${API_BASE}/api/claims/${claimId}/review`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'Failed to update claim.')

      setFeedback({
        text: json.message || `Claim ${status.toLowerCase()} successfully.`,
        type: 'success',
      })
      dispatchNotificationsUpdated()
      await fetchData()
    } catch (err) {
      setFeedback({ text: err.message, type: 'error' })
    } finally {
      setActionId(null)
    }
  }

  const handleCancelClaim = async (claimId) => {
    setActionId(claimId)
    setFeedback({ text: '', type: '' })
    try {
      const res = await fetch(`${API_BASE}/api/claims/${claimId}/cancel`, {
        method: 'PATCH',
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'Failed to cancel claim.')

      setFeedback({
        text: json.message || 'Claim cancelled and listing restored to Available.',
        type: 'success',
      })
      dispatchNotificationsUpdated()
      await fetchData()
    } catch (err) {
      setFeedback({ text: err.message, type: 'error' })
    } finally {
      setActionId(null)
    }
  }

  return (
    <div
      className={
        embedded
          ? 'font-[\'Inter\',sans-serif] text-[#25251f] dark:text-[#E0E6DF]'
          : 'min-h-screen bg-[#e4dccb] dark:bg-[#171D19] font-[\'Inter\',sans-serif] text-[#25251f] dark:text-[#E0E6DF]'
      }
    >
      {/* Top Navigation (only when standalone, outside DashboardLayout) */}
      {!embedded && (
        <header className="bg-[#e4dccb] dark:bg-[#202923] border-b border-[#d4cab5] dark:border-[#3D4A40] px-6 lg:px-14 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-8 flex-wrap">
            <Link to="/dashboard" className="flex items-center gap-2.5">
              <img src="/assets/figma/sprout.svg" alt="ResQMeal" className="w-[30px] h-[34px]" />
              <span className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-[26px] tracking-[-0.8px] text-[#227a47] dark:text-[#A5D6A7]">
                ResQMeal
              </span>
            </Link>

            <nav className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('available')}
                className={`px-[18px] py-[10px] rounded-full text-[14px] transition cursor-pointer ${
                  activeTab === 'available'
                    ? 'bg-[#e3ecdd] text-[#227a47] font-medium'
                    : 'text-[#7b7c6f] dark:text-[#A8B5A9] hover:text-[#25251f] font-medium'
                }`}
              >
                Available food
              </button>
              {isNgo && (
                <button
                  type="button"
                  onClick={() => setActiveTab('claims')}
                  className={`px-[18px] py-[10px] rounded-full text-[14px] transition cursor-pointer ${
                    activeTab === 'claims'
                      ? 'bg-[#e3ecdd] text-[#227a47] font-medium'
                      : 'text-[#7b7c6f] dark:text-[#A8B5A9] hover:text-[#25251f] font-medium'
                  }`}
                >
                  My claims ({activeNgoClaimsCount})
                </button>
              )}
              {(isDonor || isAdmin) && (
                <button
                  type="button"
                  onClick={() => setActiveTab('donor')}
                  className={`px-[18px] py-[10px] rounded-full text-[14px] transition cursor-pointer ${
                    activeTab === 'donor'
                      ? 'bg-[#e3ecdd] text-[#227a47] font-medium'
                      : 'text-[#7b7c6f] dark:text-[#A8B5A9] hover:text-[#25251f] font-medium'
                  }`}
                >
                  Donor review ({reviewQueue.length})
                </button>
              )}
              <Link
                to="/dashboard/profile"
                className="px-[16px] py-[10px] rounded-full text-[14px] font-medium text-[#7b7c6f] dark:text-[#A8B5A9] hover:text-[#25251f] transition"
              >
                Volunteer setup
              </Link>
            </nav>
          </div>

          {/* Account Area */}
          <div className="flex items-center gap-3.5">
            <img src="/assets/figma/bell.svg" alt="Notifications" className="w-5 h-5" />
            <div className="h-7 w-px bg-[#cfc5b0]" />
            <div className="w-[38px] h-[38px] rounded-full bg-[#e3ecdd] flex items-center justify-center font-bold text-[13px] text-[#227a47]">
              {initials}
            </div>
            <div className="hidden sm:flex flex-col leading-tight">
              <span className="text-[13px] font-medium text-[#25251f] dark:text-[#E0E6DF]">{displayName}</span>
              <span className="text-[11px] text-[#7b7c6f] dark:text-[#A8B5A9]">
                {storedUser?.role ? `${storedUser.role.toUpperCase()} Account` : 'Verified NGO'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                sessionStorage.clear()
                navigate('/login')
              }}
              className="ml-2 px-3.5 py-1.5 rounded-full bg-[#fffcf5] border border-[#d4cab5] text-xs font-semibold text-[#25251f] hover:bg-[#e3ecdd] transition cursor-pointer"
            >
              Logout
            </button>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className={`${embedded ? 'py-2' : 'max-w-[1440px] mx-auto px-6 lg:px-14 pt-10 pb-14'} flex flex-col gap-7`}>
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-2">
            <p className="font-bold text-[11px] tracking-[1.6px] text-[#227a47]">
              {activeTab === 'donor' ? 'DONOR WORKSPACE / REVIEW CLAIMS' : 'NGO WORKSPACE / FIND FOOD'}
            </p>
            <h1 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-3xl sm:text-[36px] tracking-[-1px] text-[#25251f]">
              A little surplus. A lot of possibility.
            </h1>
            <p className="text-[15px] text-[#7b7c6f]">
              Find good food nearby and help it reach the people who need it.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <Link
              to="/dashboard"
              className="bg-[#fffcf5] border border-[#d4cab5] rounded-full px-4 py-3 text-[13px] font-semibold text-[#25251f] hover:bg-[#e3ecdd] transition"
            >
              ← Dashboard
            </Link>
            <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-full px-4 py-3 flex items-center gap-2">
              <img src="/assets/figma/map-pin.svg" alt="" className="w-[18px] h-[18px]" />
              <span className="font-semibold text-[13px] text-[#25251f]">Dhaka, Bangladesh</span>
            </div>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback.text && (
          <div
            className={`animate-pop-in px-5 py-3.5 rounded-2xl text-sm font-medium border ${
              feedback.type === 'success'
                ? 'bg-[#e3ecdd] border-[#227a47] text-[#185b36]'
                : 'bg-red-50 border-red-300 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Two-column Workspace */}
        <div className="flex flex-col lg:flex-row gap-7 items-start">
          {/* Left Column */}
          <div className="flex-1 w-full flex flex-col gap-5">
            {/* Summary Cards — NGO claim counters (hidden for donors who do not claim food) */}
            {!isDonor && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-[44px] h-[44px] rounded-[12px] bg-[#fff0c3] flex items-center justify-center shrink-0">
                    <img src="/assets/figma/clock-3.svg" alt="" className="w-5 h-5" />
                  </div>
                  <span className="shrink-0 font-['Plus_Jakarta_Sans',sans-serif] font-bold text-[22px] text-[#227a47] bg-[#f4f1e8] px-3 py-1 rounded-xl tabular-nums">
                    {pendingNgoClaims.length}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-[13px] text-[#25251f]">Awaiting a donor</p>
                  <p className="text-[11px] text-[#7b7c6f]">Pending requests</p>
                </div>
              </div>

              <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-[44px] h-[44px] rounded-[12px] bg-[#e3ecdd] flex items-center justify-center shrink-0">
                    <img src="/assets/figma/circle-check.svg" alt="" className="w-5 h-5" />
                  </div>
                  <span className="shrink-0 font-['Plus_Jakarta_Sans',sans-serif] font-bold text-[22px] text-[#227a47] bg-[#f4f1e8] px-3 py-1 rounded-xl tabular-nums">
                    {confirmedNgoClaims.length}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-[13px] text-[#25251f]">Ready to collect</p>
                  <p className="text-[11px] text-[#7b7c6f]">Confirmed claims</p>
                </div>
              </div>

              <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-[44px] h-[44px] rounded-[12px] bg-[#e3ecdd] flex items-center justify-center shrink-0">
                    <img src="/assets/figma/hand-heart.svg" alt="" className="w-5 h-5" />
                  </div>
                  <span className="shrink-0 font-['Plus_Jakarta_Sans',sans-serif] font-bold text-[22px] text-[#227a47] bg-[#f4f1e8] px-3 py-1 rounded-xl tabular-nums">
                    {confirmedServings}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-[13px] text-[#25251f]">Meals to share</p>
                  <p className="text-[11px] text-[#7b7c6f]">Confirmed servings today</p>
                </div>
              </div>
            </div>
            )}

            {/* Listing Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center flex-wrap gap-5">
                <button
                  type="button"
                  onClick={() => setActiveTab('available')}
                  className={`cursor-pointer ${
                    activeTab === 'available'
                      ? 'font-bold text-[18px] text-[#227a47]'
                      : 'text-[14px] text-[#7b7c6f] hover:text-[#25251f]'
                  }`}
                >
                  Available food ({filteredAvailable.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('claimed')}
                  className={`cursor-pointer ${
                    activeTab === 'claimed'
                      ? 'font-bold text-[18px] text-[#227a47]'
                      : 'text-[14px] text-[#7b7c6f] hover:text-[#25251f]'
                  }`}
                >
                  Claimed ({claimedListings.length})
                </button>
                {isNgo && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('claims')}
                    className={`cursor-pointer ${
                      activeTab === 'claims'
                        ? 'font-bold text-[18px] text-[#227a47]'
                        : 'text-[14px] text-[#7b7c6f] hover:text-[#25251f]'
                    }`}
                  >
                    My claims ({ngoClaims.length})
                  </button>
                )}
                {(isDonor || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('donor')}
                    className={`cursor-pointer ${
                      activeTab === 'donor'
                        ? 'font-bold text-[18px] text-[#227a47]'
                        : 'text-[14px] text-[#7b7c6f] hover:text-[#25251f]'
                    }`}
                  >
                    Donor confirm / reject ({reviewQueue.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('matching')}
                  className={`cursor-pointer ${
                    activeTab === 'matching'
                      ? 'font-bold text-[18px] text-[#227a47]'
                      : 'text-[14px] text-[#7b7c6f] hover:text-[#25251f]'
                  }`}
                >
                  ✨ Smart NGO Match
                </button>
              </div>
            </div>

            {/* AVAILABLE FOOD TAB */}
            {activeTab === 'available' && (
              <>
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="flex-1 bg-[#fffcf5] border border-[#d4cab5] rounded-[12px] px-3.5 h-[46px] flex items-center gap-2.5">
                    <img src="/assets/figma/search.svg" alt="" className="w-[18px] h-[18px]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search food, donor, or location"
                      className="w-full bg-transparent text-[13px] text-[#25251f] placeholder:text-[#7b7c6f] focus:outline-none"
                    />
                  </div>

                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="bg-[#fffcf5] border border-[#d4cab5] rounded-[12px] px-3.5 h-[46px] text-[13px] text-[#25251f] focus:outline-none"
                  >
                    <option value="All food types">All food types</option>
                    <option value="Cooked Meal">Cooked Meal</option>
                    <option value="Bakery">Bakery</option>
                    <option value="Vegetarian">Vegetarian</option>
                  </select>

                  <select
                    value={foodType}
                    onChange={(e) => setFoodType(e.target.value)}
                    aria-label="Filter by food type"
                    className="bg-[#fffcf5] border border-[#d4cab5] rounded-[12px] px-3.5 h-[46px] text-[13px] text-[#25251f] focus:outline-none"
                  >
                    <option value="all">Veg and non-veg</option>
                    <option value="veg">Vegetarian</option>
                    <option value="non-veg">Non-vegetarian</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value)
                      if (e.target.value === 'distance' && !userLocation) handleUseMyLocation()
                    }}
                    aria-label="Sort available food"
                    className="bg-[#fffcf5] border border-[#d4cab5] rounded-[12px] px-3.5 h-[46px] text-[13px] text-[#25251f] focus:outline-none"
                  >
                    <option value="expiry">Soonest expiry</option>
                    <option value="distance">Nearest distance</option>
                    <option value="servings">Most servings</option>
                  </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 bg-[#fffcf5] border border-[#d4cab5] rounded-[12px] px-3.5 h-[42px] text-[13px] text-[#25251f]">
                      Minimum servings
                      <input
                        type="number"
                        min="1"
                        value={minServings}
                        onChange={(e) => setMinServings(e.target.value)}
                        className="w-20 bg-transparent focus:outline-none"
                        aria-label="Minimum servings"
                      />
                    </label>
                    <label className="flex items-center gap-2 px-2 text-[13px] text-[#25251f]">
                      <input
                        type="checkbox"
                        checked={expiringSoon}
                        onChange={(e) => setExpiringSoon(e.target.checked)}
                        className="accent-[#227a47]"
                      />
                      Expiring within 6 hours
                    </label>
                    {sortBy === 'distance' && !userLocation && (
                      <button
                        type="button"
                        onClick={handleUseMyLocation}
                        className="text-[13px] font-semibold text-[#227a47] hover:underline"
                      >
                        Use my location
                      </button>
                    )}
                  </div>
                </div>

                {loading ? (
                  <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-8 text-center text-sm text-[#7b7c6f]">
                    Loading available food listings...
                  </div>
                ) : filteredAvailable.length === 0 ? (
                  <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-8 text-center text-sm text-[#7b7c6f]">
                    No available food listings match your filter right now.
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {filteredAvailable.map((item) => {
                      const isSelected = selectedId === item._id
                      const hasPending = pendingNgoClaims.some(
                        (c) => (c.foodListingId?._id || c.foodListingId) === item._id
                      )
                      return (
                        <div
                          key={item._id}
                          onClick={() => setSelectedId(item._id)}
                          className={`bg-[#fffcf5] rounded-[20px] p-5 flex flex-col sm:flex-row gap-5 transition cursor-pointer ${
                            isSelected
                              ? 'border-[1.5px] border-[#227a47]'
                              : 'border border-[#d4cab5] hover:border-[#227a47]/60'
                          }`}
                        >
                          <img
                            src={getFoodImage(item)}
                            alt={item.foodName}
                            onError={(e) => {
                              e.currentTarget.onerror = null
                              e.currentTarget.src = getStockFoodImage(item)
                            }}
                            className="w-full sm:w-[154px] h-[147px] object-cover rounded-[12px] shrink-0"
                          />

                          <div className="flex-1 flex flex-col justify-between gap-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] tracking-[1px] text-[#7b7c6f] uppercase">
                                {item.foodCategory}
                              </span>
                              <span className="bg-[#e3ecdd] px-3 py-1.5 rounded-full flex items-center gap-1.5 text-[12px] font-semibold text-[#227a47]">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#227a47]" />
                                {item.status}
                              </span>
                            </div>

                            <div>
                              <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-[20px] text-[#25251f]">
                                {item.foodName}
                              </h2>
                              <p className="text-[13px] text-[#7b7c6f] mt-0.5">
                                {item.donorName} · {item.quantity}
                              </p>
                            </div>

                            <div className="flex items-center gap-4 text-[12px] text-[#7b7c6f]">
                              <span className="flex items-center gap-1.5">
                                <img src="/assets/figma/map-pin-sm.svg" alt="" className="w-3.5 h-3.5" />
                                {item.pickupLocation}
                              </span>
                              <span>{item.pickupDeadline}</span>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                              <span className="text-[11px] text-[#7b7c6f]">
                                {item.freshnessNote}
                              </span>
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setSelectedId(item._id)
                                    setActiveTab('matching')
                                  }}
                                  className="text-[12px] font-semibold text-[#5a7d65] hover:text-[#227a47] hover:underline cursor-pointer"
                                >
                                  ✨ Match NGOs
                                </button>
                                <button
                                  type="button"
                                  disabled={actionId === item._id || hasPending}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleRequestClaim(item)
                                  }}
                                  className={`text-[13px] font-semibold transition ${
                                    hasPending
                                      ? 'text-[#8a6500] cursor-default'
                                      : 'text-[#227a47] hover:underline cursor-pointer'
                                  } disabled:opacity-70`}
                                >
                                  {actionId === item._id
                                    ? 'Submitting...'
                                    : hasPending
                                      ? 'Pending confirmation ✓'
                                      : 'Request claim →'}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1 text-[12px] text-[#7b7c6f]">
                  <img src="/assets/figma/info.svg" alt="" className="w-4 h-4" />
                  <span>A listing stays Available until its donor confirms a claim.</span>
                </div>
              </>
            )}

            {/* CLAIMED LISTINGS TAB */}
            {activeTab === 'claimed' && (
              <div className="flex flex-col gap-4">
                {claimedListings.length === 0 ? (
                  <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-8 text-center text-sm text-[#7b7c6f]">
                    No listings have been confirmed as Claimed yet.
                  </div>
                ) : (
                  claimedListings.map((item) => (
                    <div
                      key={item._id}
                      className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-5 flex flex-col sm:flex-row gap-5"
                    >
                      <img
                        src={getFoodImage(item)}
                        alt={item.foodName}
                        onError={(e) => {
                          e.currentTarget.onerror = null
                          e.currentTarget.src = getStockFoodImage(item)
                        }}
                        className="w-full sm:w-[154px] h-[147px] object-cover rounded-[12px] shrink-0"
                      />
                      <div className="flex-1 flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] tracking-[1px] text-[#7b7c6f] uppercase">
                            {item.foodCategory}
                          </span>
                          <span className="bg-[#227a47] text-white px-3 py-1 rounded-full text-[12px] font-semibold">
                            Claimed
                          </span>
                        </div>
                        <div>
                          <h2 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-[20px] text-[#25251f]">
                            {item.foodName}
                          </h2>
                          <p className="text-[13px] text-[#7b7c6f] mt-0.5">
                            {item.donorName} · {item.quantity}
                          </p>
                        </div>
                        <p className="text-[12px] text-[#7b7c6f]">
                          {item.pickupLocation} · {item.pickupDeadline}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* MY CLAIMS TAB (NGO ACTIVE CLAIMS + CANCEL) */}
            {activeTab === 'claims' && (
              <div className="flex flex-col gap-4">
                {ngoClaims.length === 0 ? (
                  <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-8 text-center text-sm text-[#7b7c6f]">
                    No claims submitted by {ngoName} yet. Browse &ldquo;Available food&rdquo; to
                    request a claim.
                  </div>
                ) : (
                  ngoClaims.map((claim) => {
                    const listing = claim.foodListingId || {}
                    const badgeClass =
                      claim.status === 'Confirmed'
                        ? 'bg-[#e3ecdd] text-[#227a47]'
                        : claim.status === 'Pending'
                          ? 'bg-[#fff0c3] text-[#8a6500]'
                          : claim.status === 'Rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-gray-200 text-gray-700'

                    return (
                      <div
                        key={claim._id}
                        className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-2.5">
                            <span className="text-xs font-bold text-[#227a47]">
                              {claim.claimReference}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${badgeClass}`}
                            >
                              {claim.status}
                            </span>
                          </div>
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-[#25251f]">
                            {listing.foodName || 'Food Donation'}
                          </h3>
                          <p className="text-[13px] text-[#7b7c6f]">
                            Donor: {listing.donorName || 'Local Donor'} · {claim.requestedServings}{' '}
                            servings · {listing.pickupLocation || 'Dhaka'}
                          </p>
                        </div>

                        {(claim.status === 'Pending' || claim.status === 'Confirmed') && (
                          <button
                            type="button"
                            disabled={actionId === claim._id}
                            onClick={() => handleCancelClaim(claim._id)}
                            className="px-4 py-2 rounded-full border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50 transition cursor-pointer self-start sm:self-center"
                          >
                            {actionId === claim._id ? 'Cancelling...' : 'Cancel claim'}
                          </button>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {/* DONOR REVIEW TAB (CONFIRM OR REJECT CLAIMS) */}
            {activeTab === 'donor' && (
              <div className="flex flex-col gap-4">
                <div className="bg-[#e3ecdd] rounded-[16px] p-4 text-[13px] text-[#185b36]">
                  <strong>Donor Review Queue:</strong> Confirming a claim moves the food listing from{' '}
                  <strong>Available</strong> to <strong>Claimed</strong> (and closes competing
                  pending claims for that item). Rejecting leaves the listing Available.
                </div>

                {reviewQueue.length === 0 ? (
                  <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-8 text-center text-sm text-[#7b7c6f]">
                    No pending claims awaiting donor review right now.
                  </div>
                ) : (
                  reviewQueue.map((claim) => {
                    const listing = claim.foodListingId || {}
                    return (
                      <div
                        key={claim._id}
                        className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-bold text-[#227a47]">
                            {claim.claimReference} · Requested by {claim.ngoName}
                          </span>
                          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] font-bold text-lg text-[#25251f]">
                            {listing.foodName || 'Food Donation'} ({claim.requestedServings} servings)
                          </h3>
                          <p className="text-[13px] text-[#7b7c6f]">
                            {listing.donorName || 'Donor'} · {listing.pickupDeadline || 'Today'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            disabled={actionId === claim._id}
                            onClick={() => handleReviewClaim(claim._id, 'Confirmed')}
                            className="px-4 py-2 rounded-full bg-[#227a47] text-white text-xs font-semibold hover:bg-[#185b36] transition cursor-pointer"
                          >
                            Confirm Claim
                          </button>
                          <button
                            type="button"
                            disabled={actionId === claim._id}
                            onClick={() => handleReviewClaim(claim._id, 'Rejected')}
                            className="px-4 py-2 rounded-full border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50 transition cursor-pointer"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {/* SMART NGO MATCHING TAB */}
            {activeTab === 'matching' && (
              <SmartMatchPanel selectedListingId={selectedId} />
            )}
          </div>

          {/* Right Column: Pickup Support */}
          <aside className="w-full lg:w-[340px] flex flex-col gap-5 shrink-0">
            <div className="bg-[#227a47] rounded-[24px] p-6 text-white flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] tracking-[1.2px]">YOUR NEXT GOOD DEED</span>
                <img src="/assets/figma/heart-handshake.svg" alt="" className="w-6 h-6" />
              </div>

              {latestConfirmed ? (
                <>
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[28px] leading-tight">
                    {latestConfirmed.foodListingId?.pickupDeadline || 'Pickup ready'}
                  </p>
                  <p className="font-semibold text-[15px]">
                    {latestConfirmed.requestedServings} servings of{' '}
                    {latestConfirmed.foodListingId?.foodName || 'surplus meal'}
                  </p>
                  <p className="text-[13px] text-[#e3ecdd] leading-relaxed">
                    {latestConfirmed.foodListingId?.donorName || 'Donor'} is ready to share. Bring
                    clean, food-safe containers and your claim reference{' '}
                    {latestConfirmed.claimReference}.
                  </p>
                  <div className="flex items-center gap-2 pt-2 text-[12px]">
                    <img
                      src="/assets/figma/circle-check-white.svg"
                      alt=""
                      className="w-[18px] h-[18px]"
                    />
                    <span>Confirmed by donor</span>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[26px] leading-tight">
                    No confirmed pickup yet
                  </p>
                  <p className="text-[13px] text-[#e3ecdd] leading-relaxed">
                    Request an available food listing and wait for the donor to confirm. Once
                    confirmed, your pickup window and claim reference will appear here.
                  </p>
                </>
              )}
            </div>

            <div className="bg-[#fffcf5] border border-[#d4cab5] rounded-[20px] p-6 flex flex-col gap-4">
              <h3 className="font-bold text-[16px] text-[#25251f]">From request to rescue</h3>

              <div className="flex items-start gap-3">
                <img src="/assets/figma/send.svg" alt="" className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[13px] font-medium text-[#25251f]">Request sent</p>
                  <p className="text-[12px] text-[#7b7c6f] leading-relaxed">
                    Your claim is Pending. The listing remains Available.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <img src="/assets/figma/badge-check.svg" alt="" className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[13px] font-medium text-[#25251f]">Donor confirms</p>
                  <p className="text-[12px] text-[#7b7c6f] leading-relaxed">
                    Your claim is Confirmed. The listing becomes Claimed.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <img src="/assets/figma/shopping-bag.svg" alt="" className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <p className="text-[13px] font-medium text-[#25251f]">Collect with care</p>
                  <p className="text-[12px] text-[#7b7c6f] leading-relaxed">
                    Arrive within the agreed pickup window.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[#e3ecdd] rounded-[12px] p-4 flex items-start gap-3 text-[#185b36]">
              <img src="/assets/figma/info-green.svg" alt="" className="w-5 h-5 mt-0.5 shrink-0" />
              <div className="flex flex-col gap-1">
                <p className="text-[13px] font-semibold">Plans changed?</p>
                <p className="text-[12px] leading-relaxed">
                  Cancel a pending or confirmed claim as early as possible so the food can reach
                  another NGO.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
