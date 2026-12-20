import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

import {
  Utensils,
  Leaf,
  Drumstick,
  Clock,
  CalendarClock,
  MapPin,
  Upload,
  X,
  ArrowRight,
  CircleCheck,
  CircleAlert,
  ImageIcon,
} from 'lucide-react'

// Backend address (same as Login / Register)
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

const MAX_PHOTOS = 5
const MAX_PHOTO_SIZE = 5 * 1024 * 1024 // 5 MB

// Shared styles (same colours as the other dashboard pages)
const cardStyle = `
  bg-[#FFFCF5] dark:bg-[#202923]
  border border-[#E8DDC9] dark:border-[#3D4A40]
  rounded-2xl shadow-sm
  transition-colors duration-300
`
const headingStyle = 'text-[#237A45] dark:text-[#A5D6A7]'
const descriptionStyle = 'text-[#7A756A] dark:text-[#A8B5A9]'
const labelStyle = 'block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2'
const inputStyle = `
  w-full px-4 py-3 rounded-xl
  border border-[#DED3BF] dark:border-[#3D4A40]
  bg-white dark:bg-[#293A30]
  text-gray-700 dark:text-[#E0E6DF]
  placeholder:text-gray-400 dark:placeholder:text-[#A8B5A9]
  outline-none focus:ring-2 focus:ring-[#6B8F71]
`

const emptyForm = {
  foodName: '',
  foodType: 'veg',
  servings: '',
  pickupStart: '',
  pickupEnd: '',
  expiryTime: '',
  pickupAddress: '',
  description: '',
}

// "2026-11-20T18:00" -> "20 Nov, 6:00 PM"
const formatTime = (value) => {
  if (!value) return '--'
  const date = new Date(value)
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

function PostFood() {

  const navigate = useNavigate()

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')
  const isDonor = user?.role?.toLowerCase() === 'donor'

  const [formData, setFormData] = useState(emptyForm)
  const [photos, setPhotos] = useState([]) // [{ file, url }]
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [addressSuggestions, setAddressSuggestions] = useState([])
  const [pickupLocation, setPickupLocation] = useState(null)
  const mapElementRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const selectedAddressRef = useRef('')
  const suggestionsAddressRef = useRef('')
  const addressQueryRef = useRef('')
  const reverseGeocodeRequestRef = useRef(0)

  // Not logged in -> go to login page
  useEffect(() => {
    if (!token) navigate('/login', { replace: true })
  }, [token, navigate])

  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) return

    const map = L.map(mapElementRef.current).setView([23.7732, 90.4247], 12)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)
    map.on('click', async ({ latlng }) => {
      const location = { type: 'Point', coordinates: [latlng.lng, latlng.lat] }
      const requestId = ++reverseGeocodeRequestRef.current
      setPickupLocation(location)
      setFormData((current) => ({ ...current, pickupAddress: '' }))
      selectedAddressRef.current = ''
      addressQueryRef.current = ''
      suggestionsAddressRef.current = ''
      setAddressSuggestions([])
      if (markerRef.current) markerRef.current.setLatLng(latlng)
      else markerRef.current = L.marker(latlng).addTo(map)

      try {
        const query = new URLSearchParams({ lat: String(latlng.lat), lng: String(latlng.lng) })
        const response = await fetch(`${API_URL}/api/map/reverse-geocode?${query}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const result = await response.json()
        if (requestId !== reverseGeocodeRequestRef.current) return
        if (!response.ok) throw new Error(result.message || 'Could not resolve this map location.')
        setFormData((current) => ({ ...current, pickupAddress: result.address }))
        selectedAddressRef.current = result.address
        addressQueryRef.current = result.address
        suggestionsAddressRef.current = ''
        setAddressSuggestions([])
      } catch (error) {
        if (requestId !== reverseGeocodeRequestRef.current) return
        setMessage(error.message || 'Could not resolve this map location.')
        setMessageType('error')
      }
    })
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [token])

  useEffect(() => {
    const address = formData.pickupAddress.trim()
    if (address && address === selectedAddressRef.current) {
      selectedAddressRef.current = ''
      return
    }
    if (address.length < 4) return

    const timeout = setTimeout(async () => {
      try {
        const query = new URLSearchParams({ address })
        const response = await fetch(`${API_URL}/api/map/geocode?${query}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.message || 'Address search failed.')
        if (addressQueryRef.current !== address) return
        suggestionsAddressRef.current = address
        setAddressSuggestions(result.data || [])
      } catch (error) {
        if (addressQueryRef.current !== address) return
        setMessage(error.message || 'Address search failed.')
        setMessageType('error')
      }
    }, 1100)

    return () => clearTimeout(timeout)
  }, [formData.pickupAddress, token])

  // Free photo preview URLs when the page closes
  useEffect(() => {
    return () => photos.forEach((p) => URL.revokeObjectURL(p.url))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (name === 'pickupAddress') {
      reverseGeocodeRequestRef.current += 1
      addressQueryRef.current = value.trim()
      selectedAddressRef.current = ''
      suggestionsAddressRef.current = ''
      setPickupLocation(null)
      setAddressSuggestions([])
      if (markerRef.current && mapRef.current) {
        mapRef.current.removeLayer(markerRef.current)
        markerRef.current = null
      }
    }
  }

  const selectPickupAddress = (place) => {
    reverseGeocodeRequestRef.current += 1
    const location = {
      type: 'Point',
      coordinates: [place.lng, place.lat],
    }
    selectedAddressRef.current = place.label
    addressQueryRef.current = place.label
    suggestionsAddressRef.current = ''
    setFormData((current) => ({ ...current, pickupAddress: place.label }))
    setPickupLocation(location)
    setAddressSuggestions([])
    if (mapRef.current) {
      mapRef.current.setView([place.lat, place.lng], 15)
      if (markerRef.current) markerRef.current.setLatLng([place.lat, place.lng])
      else markerRef.current = L.marker([place.lat, place.lng]).addTo(mapRef.current)
    }
  }

  const handlePhotos = (e) => {
    const selected = Array.from(e.target.files || [])
    e.target.value = '' // allow picking the same file again

    const valid = []
    for (const file of selected) {
      if (!['image/jpeg', 'image/png'].includes(file.type)) {
        setMessage(`"${file.name}" is not a JPG or PNG image.`)
        setMessageType('error')
        continue
      }
      if (file.size > MAX_PHOTO_SIZE) {
        setMessage(`"${file.name}" is larger than 5 MB.`)
        setMessageType('error')
        continue
      }
      valid.push({ file, url: URL.createObjectURL(file) })
    }

    setPhotos((prev) => {
      const combined = [...prev, ...valid]
      if (combined.length > MAX_PHOTOS) {
        setMessage(`You can upload up to ${MAX_PHOTOS} photos.`)
        setMessageType('error')
        combined.slice(MAX_PHOTOS).forEach((p) => URL.revokeObjectURL(p.url))
      }
      return combined.slice(0, MAX_PHOTOS)
    })
  }

  const removePhoto = (index) => {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[index].url)
      return prev.filter((_, i) => i !== index)
    })
  }

  // Checks before sending (the backend checks these too)
  const validate = () => {
    const { foodName, servings, pickupStart, pickupEnd, expiryTime, pickupAddress } = formData
    if (!foodName.trim()) return 'Please enter the food name.'
    if (!pickupAddress.trim()) return 'Enter a pickup address or choose a map pin that resolves to an address.'
    if (!servings || Number(servings) < 1) return 'Number of servings must be at least 1.'
    if (!pickupStart || !pickupEnd) return 'Please choose the pickup time window.'
    if (new Date(pickupEnd) <= new Date(pickupStart)) return 'Pickup end time must be after the start time.'
    if (!expiryTime) return 'Please choose the expiry time.'
    if (new Date(expiryTime) < new Date(pickupEnd)) return 'Expiry time must be on or after the pickup end time.'
    if (new Date(expiryTime) <= new Date()) return 'Expiry time must be in the future.'
    if (photos.length === 0) return 'Please upload at least one food photo.'
    return ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')
    setMessageType('')

    const error = validate()
    if (error) {
      setMessage(error)
      setMessageType('error')
      return
    }

    setLoading(true)
    try {
      let resolvedLocation = pickupLocation
      const address = formData.pickupAddress.trim()
      if (!resolvedLocation && address) {
        let place = null
        if (suggestionsAddressRef.current === address) {
          place = addressSuggestions[0]
        } else {
          const query = new URLSearchParams({ address })
          const geocodeResponse = await fetch(`${API_URL}/api/map/geocode?${query}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          const geocodeResult = await geocodeResponse.json()
          if (!geocodeResponse.ok) {
            throw new Error(geocodeResult.message || 'Could not find coordinates for this address.')
          }
          place = geocodeResult.data?.[0]
        }

        if (!place) {
          throw new Error('We could not find this address. Choose a suggestion or set the pin on the map.')
        }

        resolvedLocation = {
          type: 'Point',
          coordinates: [Number(place.lng), Number(place.lat)],
        }
        setPickupLocation(resolvedLocation)
        if (mapRef.current) {
          mapRef.current.setView([place.lat, place.lng], 15)
          if (markerRef.current) markerRef.current.setLatLng([place.lat, place.lng])
          else markerRef.current = L.marker([place.lat, place.lng]).addTo(mapRef.current)
        }
      }

      // Food details + photos are sent as form-data
      const body = new FormData()
      Object.entries(formData).forEach(([key, value]) => {
        body.append(key, key === 'pickupAddress' ? address : value)
      })
      body.append('location', JSON.stringify(resolvedLocation))
      photos.forEach((p) => body.append('photos', p.file))

      const response = await fetch(`${API_URL}/api/food`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not post the food listing.')
      }

      setMessage('Food listing posted successfully! Opening My Listings...')
      setMessageType('success')
      photos.forEach((p) => URL.revokeObjectURL(p.url))
      setPhotos([])
      setFormData(emptyForm)
      setPickupLocation(null)
      setAddressSuggestions([])
      setTimeout(() => navigate('/dashboard/my-listings'), 1500)

    } catch (err) {
      setMessage(err.message || 'Unable to connect to the server. Please try again.')
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  // Only donors can post food
  if (!isDonor) {
    return (
      <div className={`${cardStyle} p-8 sm:p-12 max-w-xl`}>
        <CircleAlert size={36} className="text-[#B7791F] mb-4" />
        <h2 className={`text-2xl font-bold ${headingStyle}`}>Donor accounts only</h2>
        <p className={`mt-3 ${descriptionStyle}`}>
          Only donors can post surplus food. Please log in with a donor account.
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
      <section>
        <p className={`text-sm ${descriptionStyle}`}>My Workspace / Post Food</p>
        <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight mt-3 ${headingStyle}`}>
          Post Surplus Food
        </h1>
        <p className={`mt-3 max-w-2xl leading-relaxed ${descriptionStyle}`}>
          Share your extra food so nearby NGOs can collect it before it goes to waste.
        </p>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">

        {/* =================================
            FORM
        ================================= */}
        <form onSubmit={handleSubmit} className={`${cardStyle} p-6 sm:p-8 xl:col-span-2 space-y-6`}>

          <div>
            <h2 className={`text-xl font-bold ${headingStyle}`}>Listing details</h2>
            <p className={`text-sm mt-1 ${descriptionStyle}`}>
              Fill in the food details. NGOs nearby will see this listing.
            </p>
          </div>

          {/* Food name */}
          <div>
            <label htmlFor="foodName" className={labelStyle}>Food name *</label>
            <input
              id="foodName"
              name="foodName"
              value={formData.foodName}
              onChange={handleChange}
              placeholder="e.g. Vegetable Khichuri"
              className={inputStyle}
              required
            />
          </div>

          {/* Food type + servings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <span className={labelStyle}>Food type *</span>
              <div className="flex gap-3">
                {[
                  { value: 'veg', label: 'Veg', icon: Leaf },
                  { value: 'non-veg', label: 'Non-veg', icon: Drumstick },
                ].map(({ value, label, icon: Icon }) => {
                  const active = formData.foodType === value
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, foodType: value }))}
                      aria-pressed={active}
                      className={`
                        flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold
                        border transition
                        ${active
                          ? 'bg-[#237A45] border-[#237A45] text-white'
                          : 'bg-white dark:bg-[#293A30] border-[#DED3BF] dark:border-[#3D4A40] text-[#625E54] dark:text-[#E0E6DF] hover:border-[#237A45]'}
                      `}
                    >
                      <Icon size={16} />
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label htmlFor="servings" className={labelStyle}>Number of servings *</label>
              <input
                id="servings"
                name="servings"
                type="number"
                min="1"
                step="1"
                value={formData.servings}
                onChange={handleChange}
                placeholder="e.g. 40"
                className={inputStyle}
                required
              />
            </div>
          </div>

          {/* Pickup window */}
          <div>
            <span className={labelStyle}>Pickup time window *</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="pickupStart" className={`text-xs mb-1 block ${descriptionStyle}`}>From</label>
                <input
                  id="pickupStart"
                  name="pickupStart"
                  type="datetime-local"
                  value={formData.pickupStart}
                  onChange={handleChange}
                  className={inputStyle}
                  required
                />
              </div>
              <div>
                <label htmlFor="pickupEnd" className={`text-xs mb-1 block ${descriptionStyle}`}>To</label>
                <input
                  id="pickupEnd"
                  name="pickupEnd"
                  type="datetime-local"
                  value={formData.pickupEnd}
                  onChange={handleChange}
                  className={inputStyle}
                  required
                />
              </div>
            </div>
          </div>

          {/* Expiry */}
          <div>
            <label htmlFor="expiryTime" className={labelStyle}>Expiry time *</label>
            <input
              id="expiryTime"
              name="expiryTime"
              type="datetime-local"
              value={formData.expiryTime}
              onChange={handleChange}
              className={inputStyle}
              required
            />
            <p className={`text-xs mt-2 ${descriptionStyle}`}>
              The listing closes automatically after this time.
            </p>
          </div>

          {/* Pickup address */}
          <div>
            <label htmlFor="pickupAddress" className={labelStyle}>Pickup address *</label>
            <input
              id="pickupAddress"
              name="pickupAddress"
              value={formData.pickupAddress}
              onChange={handleChange}
              placeholder="e.g. House 12, Road 5, Dhanmondi, Dhaka"
              className={inputStyle}
              autoComplete="street-address"
              required
            />
            {addressSuggestions.length > 0 && (
              <ul className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-[#DED3BF] dark:border-[#3D4A40] bg-white dark:bg-[#293A30]">
                {addressSuggestions.map((place) => (
                  <li key={`${place.lat}-${place.lng}`}>
                    <button
                      type="button"
                      onClick={() => selectPickupAddress(place)}
                      className="w-full px-4 py-3 text-left text-sm text-gray-700 dark:text-[#E0E6DF] hover:bg-[#F3EBDD] dark:hover:bg-[#35483A]"
                    >
                      {place.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className={`mt-2 text-xs ${descriptionStyle}`}>
              Select an address suggestion or drop a pin. Typed addresses are geocoded automatically when you post.
            </p>
            <div
              ref={mapElementRef}
              className="mt-3 h-64 rounded-xl border border-[#DED3BF] dark:border-[#3D4A40]"
              aria-label="Pickup location map"
            />
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className={labelStyle}>Description</label>
            <textarea
              id="description"
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="e.g. Freshly cooked, packed in boxes"
              className={`${inputStyle} resize-none`}
            />
          </div>

          {/* Photos */}
          <div>
            <span className={labelStyle}>Food photos *</span>

            <label
              htmlFor="photos"
              className="
                flex flex-col items-center justify-center gap-2 text-center
                px-6 py-8 rounded-2xl cursor-pointer
                border-2 border-dashed border-[#9CC9AE] dark:border-[#3D4A40]
                bg-[#F7F3EA] dark:bg-[#293A30]
                hover:border-[#237A45] transition
              "
            >
              <span className="w-11 h-11 rounded-full bg-[#E8F0E8] dark:bg-[#35483A] flex items-center justify-center">
                <Upload size={20} className={headingStyle} />
              </span>
              <span className={`font-semibold ${headingStyle}`}>Click to upload food photos</span>
              <span className={`text-xs ${descriptionStyle}`}>
                JPG or PNG · up to {MAX_PHOTOS} photos · max 5 MB each
              </span>
            </label>
            <input
              id="photos"
              type="file"
              accept="image/jpeg,image/png"
              multiple
              onChange={handlePhotos}
              className="sr-only"
            />

            {photos.length > 0 && (
              <div className="flex flex-wrap gap-3 mt-4">
                {photos.map((photo, index) => (
                  <div key={photo.url} className="relative">
                    <img
                      src={photo.url}
                      alt={`Food photo ${index + 1}`}
                      className="w-20 h-20 rounded-xl object-cover border border-[#E8DDC9] dark:border-[#3D4A40]"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      aria-label={`Remove photo ${index + 1}`}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] flex items-center justify-center text-[#625E54] dark:text-[#E0E6DF] hover:text-red-600 shadow"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Message */}
          {message && (
            <div
              role="alert"
              className={`p-3 rounded-xl text-sm text-center border ${
                messageType === 'success'
                  ? 'bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800'
                  : 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
              }`}
            >
              {message}
            </div>
          )}

          {/* Buttons */}
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Link
              to="/dashboard"
              className="px-6 py-3 rounded-xl font-semibold border border-[#DED3BF] dark:border-[#3D4A40] text-[#625E54] dark:text-[#E0E6DF] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30] transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading}
              className="
                flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white
                bg-[#237A45] dark:bg-[#39834D]
                hover:bg-[#195D34] dark:hover:bg-[#4B9A5E]
                transition disabled:opacity-60 disabled:cursor-not-allowed
              "
            >
              {loading ? 'Posting...' : 'Post Listing'}
              {!loading && <ArrowRight size={18} />}
            </button>
          </div>
        </form>

        {/* =================================
            LIVE PREVIEW
        ================================= */}
        <aside className="space-y-6 xl:sticky xl:top-24">
          <div className={`${cardStyle} p-5`}>
            <div className="flex items-center justify-between mb-4">
              <span className={`text-[11px] font-bold tracking-widest uppercase ${descriptionStyle}`}>
                Live preview
              </span>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#E8F0E8] dark:bg-[#35483A] text-[#237A45] dark:text-[#A5D6A7]">
                Available
              </span>
            </div>

            <div className="h-40 rounded-xl overflow-hidden bg-[#EADBC4] dark:bg-[#293A30] flex items-center justify-center">
              {photos.length > 0 ? (
                <img src={photos[0].url} alt="Food preview" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon size={40} className="text-[#A49A87]" />
              )}
            </div>

            <h3 className="text-xl font-extrabold text-[#2B2A27] dark:text-[#E0E6DF] mt-4 break-words">
              {formData.foodName || 'Food name'}
            </h3>
            <p className={`text-sm mt-1 ${descriptionStyle}`}>
              {formData.servings || 0} servings · {formData.foodType === 'veg' ? 'Veg' : 'Non-veg'}
            </p>

            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="rounded-xl bg-[#F3EBDD] dark:bg-[#293A30] p-3">
                <p className={`text-xs flex items-center gap-1 ${descriptionStyle}`}>
                  <Clock size={13} /> Pickup
                </p>
                <p className="text-sm font-bold text-[#2B2A27] dark:text-[#E0E6DF] mt-1">
                  {formatTime(formData.pickupStart)}
                </p>
                <p className={`text-xs ${descriptionStyle}`}>to {formatTime(formData.pickupEnd)}</p>
              </div>
              <div className="rounded-xl bg-[#F3EBDD] dark:bg-[#293A30] p-3">
                <p className={`text-xs flex items-center gap-1 ${descriptionStyle}`}>
                  <CalendarClock size={13} /> Expires
                </p>
                <p className="text-sm font-bold text-[#2B2A27] dark:text-[#E0E6DF] mt-1">
                  {formatTime(formData.expiryTime)}
                </p>
              </div>
            </div>

            {formData.pickupAddress && (
              <p className={`text-xs mt-4 flex items-center gap-1 ${descriptionStyle}`}>
                <MapPin size={13} /> {formData.pickupAddress}
              </p>
            )}
          </div>

          <div className={`${cardStyle} p-5`}>
            <h3 className={`font-bold flex items-center gap-2 ${headingStyle}`}>
              <Utensils size={18} /> Tips for a quick pickup
            </h3>
            <ul className="mt-3 space-y-2">
              {[
                'Set a realistic pickup window',
                'Add clear photos of the food',
                'Keep food covered and stored safely',
              ].map((tip) => (
                <li key={tip} className="flex items-start gap-2 text-sm text-[#625E54] dark:text-[#E0E6DF]">
                  <CircleCheck size={16} className="text-[#237A45] dark:text-[#A5D6A7] shrink-0 mt-0.5" />
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default PostFood
