import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  Ban,
  CirclePlus,
  Clock,
  CalendarClock,
  MapPin,
  Leaf,
  Drumstick,
  ImageIcon,
  PackageOpen,
  CircleAlert,
  Pencil,
  RotateCcw,
  Save,
  X,
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || ''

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
  cancelled: { label: 'Cancelled', style: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300' },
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
  if (
    ['available', 'claimed'].includes(listing.status) &&
    listing.expiryTime &&
    new Date(listing.expiryTime) <= new Date()
  ) {
    return STATUS.expired
  }
  return STATUS[listing.status] || STATUS.available
}

const toDateTimeInput = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

function MyListings() {

  const navigate = useNavigate()

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')
  const isDonor = user?.role?.toLowerCase() === 'donor'

  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(isDonor)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState({ text: '', type: '' })
  const [editingId, setEditingId] = useState(null)
  const [editMode, setEditMode] = useState('edit')
  const [editForm, setEditForm] = useState({})
  const [actionId, setActionId] = useState(null)

  const loadListings = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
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
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true })
      return
    }
    if (!isDonor) {
      return
    }
    // Load donor-owned listings as the effect's external data synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadListings()
  }, [token, isDonor, navigate, loadListings])

  const startEditing = (listing, mode) => {
    setEditingId(listing._id)
    setEditMode(mode)
    setEditForm({
      foodName: listing.foodName || '',
      foodType: listing.foodType || 'veg',
      servings: String(listing.servings ?? listing.servingsCount ?? ''),
      pickupStart: toDateTimeInput(listing.pickupStart),
      pickupEnd: toDateTimeInput(listing.pickupEnd),
      expiryTime: toDateTimeInput(listing.expiryTime),
      description: listing.description || '',
    })
    setFeedback({ text: '', type: '' })
  }

  const handleEditSubmit = async (event) => {
    event.preventDefault()
    if (!editForm.foodName.trim() || !Number.isInteger(Number(editForm.servings)) || Number(editForm.servings) < 1) {
      setFeedback({ text: 'Enter a food name and a whole number of servings.', type: 'error' })
      return
    }
    if (!editForm.pickupStart || !editForm.pickupEnd || !editForm.expiryTime) {
      setFeedback({ text: 'Set the pickup window and expiry time.', type: 'error' })
      return
    }

    setActionId(editingId)
    try {
      const isRepost = editMode === 'repost'
      const response = await fetch(
        `${API_URL}/api/food/${editingId}${isRepost ? '/repost' : ''}`,
        {
          method: isRepost ? 'POST' : 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(editForm),
        }
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not save this listing.')
      setFeedback({ text: data.message, type: 'success' })
      setEditingId(null)
      await loadListings(false)
    } catch (err) {
      setFeedback({ text: err.message || 'Unable to save this listing.', type: 'error' })
    } finally {
      setActionId(null)
    }
  }

  const handleCancelListing = async (listing) => {
    if (!window.confirm(`Cancel the listing for ${listing.foodName}?`)) return
    setActionId(listing._id)
    setFeedback({ text: '', type: '' })
    try {
      const response = await fetch(`${API_URL}/api/food/${listing._id}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not cancel this listing.')
      setFeedback({ text: data.message, type: 'success' })
      await loadListings(false)
    } catch (err) {
      setFeedback({ text: err.message || 'Unable to cancel this listing.', type: 'error' })
    } finally {
      setActionId(null)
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

      {feedback.text && (
        <div
          role="status"
          className={`p-4 rounded-xl text-sm border ${
            feedback.type === 'success'
              ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800'
              : 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
          }`}
        >
          {feedback.text}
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

                  <div className="px-5 pb-5 flex flex-wrap gap-2">
                    {listing.status === 'available' && (
                      <>
                        <button
                          type="button"
                          disabled={actionId === listing._id}
                          onClick={() => startEditing(listing, 'edit')}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#DED3BF] dark:border-[#3D4A40] text-sm font-semibold text-[#237A45] dark:text-[#A5D6A7] disabled:opacity-50"
                        >
                          <Pencil size={15} /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={actionId === listing._id}
                          onClick={() => handleCancelListing(listing)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-red-200 text-sm font-semibold text-red-700 dark:text-red-300 disabled:opacity-50"
                        >
                          <Ban size={15} /> Cancel
                        </button>
                      </>
                    )}
                    {['expired', 'cancelled'].includes(listing.status) && (
                      <button
                        type="button"
                        disabled={actionId === listing._id}
                        onClick={() => startEditing(listing, 'repost')}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#DED3BF] dark:border-[#3D4A40] text-sm font-semibold text-[#237A45] dark:text-[#A5D6A7] disabled:opacity-50"
                      >
                        <RotateCcw size={15} /> Repost
                      </button>
                    )}
                  </div>

                  {editingId === listing._id && (
                    <form onSubmit={handleEditSubmit} className="border-t border-[#E8DDC9] dark:border-[#3D4A40] p-5 space-y-3">
                      <h3 className={`font-bold ${headingStyle}`}>
                        {editMode === 'repost' ? 'Repost listing' : 'Edit listing'}
                      </h3>
                      <label className={`block text-sm ${descriptionStyle}`}>
                        Food name
                        <input
                          required
                          value={editForm.foodName}
                          onChange={(event) => setEditForm((current) => ({ ...current, foodName: event.target.value }))}
                          className="mt-1 w-full rounded-lg border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] px-3 py-2"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <label className={`block text-sm ${descriptionStyle}`}>
                          Food type
                          <select
                            value={editForm.foodType}
                            onChange={(event) => setEditForm((current) => ({ ...current, foodType: event.target.value }))}
                            className="mt-1 w-full rounded-lg border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] px-3 py-2"
                          >
                            <option value="veg">Veg</option>
                            <option value="non-veg">Non-veg</option>
                          </select>
                        </label>
                        <label className={`block text-sm ${descriptionStyle}`}>
                          Servings
                          <input
                            required
                            type="number"
                            min="1"
                            step="1"
                            value={editForm.servings}
                            onChange={(event) => setEditForm((current) => ({ ...current, servings: event.target.value }))}
                            className="mt-1 w-full rounded-lg border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] px-3 py-2"
                          />
                        </label>
                      </div>
                      {[
                        ['pickupStart', 'Pickup starts'],
                        ['pickupEnd', 'Pickup ends'],
                        ['expiryTime', 'Expires at'],
                      ].map(([field, label]) => (
                        <label key={field} className={`block text-sm ${descriptionStyle}`}>
                          {label}
                          <input
                            required
                            type="datetime-local"
                            value={editForm[field]}
                            onChange={(event) => setEditForm((current) => ({ ...current, [field]: event.target.value }))}
                            className="mt-1 w-full rounded-lg border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] px-3 py-2"
                          />
                        </label>
                      ))}
                      <label className={`block text-sm ${descriptionStyle}`}>
                        Description
                        <textarea
                          value={editForm.description}
                          onChange={(event) => setEditForm((current) => ({ ...current, description: event.target.value }))}
                          rows="2"
                          className="mt-1 w-full rounded-lg border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] px-3 py-2"
                        />
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={actionId === listing._id}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#237A45] text-white text-sm font-semibold disabled:opacity-50"
                        >
                          <Save size={15} />
                          {actionId === listing._id ? 'Saving...' : editMode === 'repost' ? 'Repost' : 'Save changes'}
                        </button>
                        <button
                          type="button"
                          disabled={actionId === listing._id}
                          onClick={() => setEditingId(null)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#DED3BF] dark:border-[#3D4A40] text-sm font-semibold"
                        >
                          <X size={15} /> Close
                        </button>
                      </div>
                    </form>
                  )}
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
