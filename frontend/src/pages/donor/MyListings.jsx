import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  CirclePlus,
  Clock,
  CalendarClock,
  MapPin,
  Leaf,
  Drumstick,
  ImageIcon,
  PackageOpen,
  CircleAlert,
} from 'lucide-react'

// Backend address (same as Login / Register)
const API_URL = 'http://localhost:5000'

const cardStyle = `
  bg-[#FFFCF5] dark:bg-[#202923]
  border border-[#E8DDC9] dark:border-[#3D4A40]
  rounded-2xl shadow-sm
  transition-colors duration-300
`
const headingStyle = 'text-[#237A45] dark:text-[#A5D6A7]'
const descriptionStyle = 'text-[#7A756A] dark:text-[#A8B5A9]'

// Colour and label for each listing status
const STATUS = {
  available: { label: 'Available', style: 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]' },
  claimed: { label: 'Claimed', style: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300' },
  picked_up: { label: 'Picked up', style: 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300' },
  delivered: { label: 'Delivered', style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  expired: { label: 'Expired', style: 'bg-[#ECEAE6] text-[#5F5A52] dark:bg-[#293A30] dark:text-[#A8B5A9]' },
}

const formatTime = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

// An "available" listing whose expiry time has passed is shown as expired
const getStatus = (listing) => {
  if (listing.status === 'available' && new Date(listing.expiryTime) <= new Date()) {
    return STATUS.expired
  }
  return STATUS[listing.status] || STATUS.available
}

function MyListings() {

  const navigate = useNavigate()

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')
  const isDonor = user?.role?.toLowerCase() === 'donor'

  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true })
      return
    }
    if (!isDonor) {
      setLoading(false)
      return
    }

    const loadListings = async () => {
      try {
        const response = await fetch(`${API_URL}/api/food/my-listings`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Could not load your listings.')
        }
        setListings(
          (data.listings || []).map((item) => {
            const status = String(item.status || 'available').toLowerCase()
            return { ...item, status: status === 'completed' ? 'delivered' : status }
          })
        )
      } catch (err) {
        setError(err.message || 'Unable to connect to the server. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    loadListings()
  }, [token, isDonor, navigate])

  if (!isDonor && !loading) {
    return (
      <div className={`${cardStyle} p-8 sm:p-12 max-w-xl`}>
        <CircleAlert size={36} className="text-[#B7791F] mb-4" />
        <h2 className={`text-2xl font-bold ${headingStyle}`}>Donor accounts only</h2>
        <p className={`mt-3 ${descriptionStyle}`}>
          Only donors have food listings. Please log in with a donor account.
        </p>
        <Link to="/dashboard" className={`inline-block mt-6 font-semibold hover:underline ${headingStyle}`}>
          ← Back to Dashboard
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-8">

      {/* =================================
          PAGE HEADING
      ================================= */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={`text-sm ${descriptionStyle}`}>My Workspace / My Listings</p>
          <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight mt-3 ${headingStyle}`}>
            My Listings
          </h1>
          <p className={`mt-3 max-w-2xl leading-relaxed ${descriptionStyle}`}>
            All the surplus food you have posted.
          </p>
        </div>

        <Link
          to="/dashboard/post-food"
          className="
            flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-white
            bg-[#237A45] dark:bg-[#39834D]
            hover:bg-[#195D34] dark:hover:bg-[#4B9A5E] transition
          "
        >
          <CirclePlus size={18} />
          Post New Food
        </Link>
      </section>

      {/* Loading */}
      {loading && (
        <p className={descriptionStyle}>Loading your listings...</p>
      )}

      {/* Error */}
      {!loading && error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
        >
          {error}
        </div>
      )}

      {/* Empty */}
      {!loading && !error && listings.length === 0 && (
        <div className={`${cardStyle} p-10 text-center`}>
          <PackageOpen size={40} className="mx-auto text-[#A49A87]" />
          <h2 className={`text-xl font-bold mt-4 ${headingStyle}`}>No listings yet</h2>
          <p className={`mt-2 ${descriptionStyle}`}>
            Post your first surplus food listing so nearby NGOs can collect it.
          </p>
          <Link
            to="/dashboard/post-food"
            className={`inline-block mt-5 font-semibold hover:underline ${headingStyle}`}
          >
            Post Surplus Food →
          </Link>
        </div>
      )}

      {/* Listings */}
      {!loading && !error && listings.length > 0 && (
        <>
          <p className={`text-sm ${descriptionStyle}`}>
            {listings.length} listing{listings.length > 1 ? 's' : ''}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
            {listings.map((listing) => {
              const status = getStatus(listing)
              const isVeg = listing.foodType === 'veg'
              const TypeIcon = isVeg ? Leaf : Drumstick

              return (
                <article key={listing._id} className={`${cardStyle} overflow-hidden flex flex-col`}>

                  {/* Photo */}
                  <div className="h-44 bg-[#EADBC4] dark:bg-[#293A30] flex items-center justify-center">
                    {listing.photos?.length > 0 ? (
                      <img
                        src={`${API_URL}${listing.photos[0]}`}
                        alt={listing.foodName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon size={40} className="text-[#A49A87]" />
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-lg font-extrabold text-[#2B2A27] dark:text-[#E0E6DF] break-words">
                        {listing.foodName}
                      </h2>
                      <span className={`text-xs font-semibold px-3 py-1 rounded-full shrink-0 ${status.style}`}>
                        {status.label}
                      </span>
                    </div>

                    <p className={`text-sm mt-1 flex items-center gap-1 ${descriptionStyle}`}>
                      <TypeIcon size={14} />
                      {isVeg ? 'Veg' : 'Non-veg'} · {listing.servings} servings
                    </p>

                    <div className="mt-4 space-y-2 text-sm text-[#625E54] dark:text-[#E0E6DF]">
                      <p className="flex items-center gap-2">
                        <Clock size={15} className="shrink-0" />
                        Pickup: {formatTime(listing.pickupStart)} – {formatTime(listing.pickupEnd)}
                      </p>
                      <p className="flex items-center gap-2">
                        <CalendarClock size={15} className="shrink-0" />
                        Expires: {formatTime(listing.expiryTime)}
                      </p>
                      {listing.pickupAddress && (
                        <p className="flex items-center gap-2">
                          <MapPin size={15} className="shrink-0" />
                          {listing.pickupAddress}
                        </p>
                      )}
                    </div>

                    {listing.description && (
                      <p className={`text-sm mt-3 ${descriptionStyle}`}>{listing.description}</p>
                    )}

                    <p className={`text-xs mt-auto pt-4 ${descriptionStyle}`}>
                      Posted {formatTime(listing.createdAt)}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

export default MyListings
