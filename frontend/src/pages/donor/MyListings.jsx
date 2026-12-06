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
import { API_BASE_URL } from '../../config/api'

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
  completed: { label: 'Delivered', style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  cancelled: { label: 'Cancelled', style: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300' },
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
  const status = String(listing.status || '').toLowerCase()
  if (['available', 'claimed'].includes(status) && new Date(listing.expiryTime) <= new Date()) {
    return STATUS.expired
  }
  return STATUS[status] || STATUS.available
}

const asLocalDateTime = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}

function MyListings() {

  const navigate = useNavigate()

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')
  const isDonor = user?.role?.toLowerCase() === 'donor'

  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(isDonor)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionMessage, setActionMessage] = useState('')

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true })
      return
    }
    if (!isDonor) {
      return
    }

    const loadListings = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/food/my-listings`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Could not load your listings.')
        }
        setListings(data.listings || [])
      } catch (err) {
        setError(err.message || 'Unable to connect to the server. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    loadListings()
  }, [token, isDonor, navigate])

  const reloadListings = async () => {
    const response = await fetch(`${API_BASE_URL}/api/food/my-listings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Could not load your listings.')
    setListings(data.listings || [])
  }

  const beginEdit = (listing) => {
    setEditing({
      _id: listing._id,
      foodName: listing.foodName || '',
      foodType: listing.foodType || 'veg',
      servings: String(listing.servings || listing.servingsCount || ''),
      pickupStart: asLocalDateTime(listing.pickupStart),
      pickupEnd: asLocalDateTime(listing.pickupEnd),
      expiryTime: asLocalDateTime(listing.expiryTime),
      pickupAddress: listing.pickupAddress || listing.address || '',
      description: listing.description || '',
    })
    setActionMessage('')
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setActionMessage('')
    try {
      const { _id, ...payload } = editing
      const response = await fetch(`${API_BASE_URL}/api/food/${_id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...payload, servings: Number(payload.servings) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not update this listing.')
      setEditing(null)
      setActionMessage('Listing updated.')
      await reloadListings()
    } catch (err) {
      setActionMessage(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleListingAction = async (listing, action) => {
    setActionMessage('')
    try {
      const isRepost = action === 'repost'
      const response = await fetch(
        `${API_BASE_URL}/api/food/${listing._id}${isRepost ? '/repost' : '/cancel'}`,
        {
          method: isRepost ? 'POST' : 'PATCH',
          headers: isRepost
            ? {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              }
            : { Authorization: `Bearer ${token}` },
          ...(isRepost
            ? {
                body: JSON.stringify({
                  pickupStart: new Date(Date.now() + 15 * 60 * 1000),
                  pickupEnd: new Date(Date.now() + 75 * 60 * 1000),
                  expiryTime: new Date(Date.now() + 3 * 60 * 60 * 1000),
                }),
              }
            : {}),
        }
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || `Could not ${action} this listing.`)
      setActionMessage(data.message)
      await reloadListings()
    } catch (err) {
      setActionMessage(err.message)
    }
  }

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
      {actionMessage && (
        <div role="status" className="p-3 rounded-xl text-sm border border-[#E8DDC9] bg-[#F3EBDD] text-[#625E54]">
          {actionMessage}
        </div>
      )}

      {editing && (
        <form onSubmit={saveEdit} className={`${cardStyle} p-6 space-y-4`}>
          <h2 className={`text-xl font-bold ${headingStyle}`}>Edit available listing</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold">Food name
              <input className="mt-1 w-full rounded-xl border p-3 dark:bg-[#293A30]" required value={editing.foodName} onChange={(e) => setEditing({ ...editing, foodName: e.target.value })} />
            </label>
            <label className="text-sm font-semibold">Food type
              <select className="mt-1 w-full rounded-xl border p-3 dark:bg-[#293A30]" value={editing.foodType} onChange={(e) => setEditing({ ...editing, foodType: e.target.value })}>
                <option value="veg">Veg</option>
                <option value="non-veg">Non-veg</option>
              </select>
            </label>
            <label className="text-sm font-semibold">Servings
              <input type="number" min="1" step="1" className="mt-1 w-full rounded-xl border p-3 dark:bg-[#293A30]" required value={editing.servings} onChange={(e) => setEditing({ ...editing, servings: e.target.value })} />
            </label>
            <label className="text-sm font-semibold">Pickup address
              <input className="mt-1 w-full rounded-xl border p-3 dark:bg-[#293A30]" value={editing.pickupAddress} onChange={(e) => setEditing({ ...editing, pickupAddress: e.target.value })} />
            </label>
            <label className="text-sm font-semibold">Pickup from
              <input type="datetime-local" className="mt-1 w-full rounded-xl border p-3 dark:bg-[#293A30]" required value={editing.pickupStart} onChange={(e) => setEditing({ ...editing, pickupStart: e.target.value })} />
            </label>
            <label className="text-sm font-semibold">Pickup until
              <input type="datetime-local" className="mt-1 w-full rounded-xl border p-3 dark:bg-[#293A30]" required value={editing.pickupEnd} onChange={(e) => setEditing({ ...editing, pickupEnd: e.target.value })} />
            </label>
            <label className="text-sm font-semibold">Expiry time
              <input type="datetime-local" className="mt-1 w-full rounded-xl border p-3 dark:bg-[#293A30]" required value={editing.expiryTime} onChange={(e) => setEditing({ ...editing, expiryTime: e.target.value })} />
            </label>
            <label className="text-sm font-semibold">Description
              <input className="mt-1 w-full rounded-xl border p-3 dark:bg-[#293A30]" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </label>
          </div>
          <div className="flex gap-2">
            <button disabled={saving} className="rounded-xl bg-[#237A45] px-5 py-2.5 font-semibold text-white">{saving ? 'Saving...' : 'Save changes'}</button>
            <button type="button" onClick={() => setEditing(null)} className="rounded-xl border px-5 py-2.5 font-semibold">Cancel edit</button>
          </div>
        </form>
      )}

      {!loading && !error && listings.length > 0 && (
        <>
          <p className={`text-sm ${descriptionStyle}`}>
            {listings.length} listing{listings.length > 1 ? 's' : ''}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
            {listings.map((listing) => {
              const status = getStatus(listing)
              const normalizedStatus = String(listing.status || '').toLowerCase()
              const isAvailable =
                normalizedStatus === 'available' &&
                (!listing.expiryTime || new Date(listing.expiryTime) > new Date())
              const isRepostable =
                ['expired', 'cancelled', 'delivered', 'completed'].includes(normalizedStatus) ||
                status.label === 'Expired'
              const isVeg = listing.foodType === 'veg'
              const TypeIcon = isVeg ? Leaf : Drumstick

              return (
                <article key={listing._id} className={`${cardStyle} overflow-hidden flex flex-col`}>

                  {/* Photo */}
                  <div className="h-44 bg-[#EADBC4] dark:bg-[#293A30] flex items-center justify-center">
                    {listing.photos?.length > 0 ? (
                      <img
                        src={`${API_BASE_URL}${listing.photos[0]}`}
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
                    <div className="mt-4 flex flex-wrap gap-2">
                      {isAvailable && (
                        <>
                          <button type="button" onClick={() => beginEdit(listing)} className="rounded-full border px-3 py-1.5 text-xs font-semibold">Edit</button>
                          <button type="button" onClick={() => handleListingAction(listing, 'cancel')} className="rounded-full border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700">Cancel listing</button>
                        </>
                      )}
                      {isRepostable && (
                        <button type="button" onClick={() => handleListingAction(listing, 'repost')} className="rounded-full bg-[#237A45] px-3 py-1.5 text-xs font-semibold text-white">Repost</button>
                      )}
                    </div>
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
