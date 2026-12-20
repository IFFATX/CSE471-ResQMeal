import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  MapPin,
  LocateFixed,
  SlidersHorizontal,
  Utensils,
  Clock,
  Users,
  Loader2,
  RefreshCw,
  AlertCircle,
  Navigation,
} from 'lucide-react'

const API_BASE_URL = import.meta.env.VITE_API_URL || ''
const DEFAULT_CENTER = { lat: 23.7732, lng: 90.4247 }
const RADIUS_PRESETS = [1, 3, 5, 10, 20]

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function getStoredToken() {
  return sessionStorage.getItem('token')
}

function createUserLocationIcon() {
  return L.divIcon({
    className: 'resqmeal-user-marker',
    html: `
      <div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;width:24px;height:24px;border-radius:9999px;background:rgba(37,99,235,0.25);"></span>
        <span style="width:14px;height:14px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  })
}

function createFoodMarkerIcon(foodType, isSelected) {
  const bg = foodType === 'veg' ? '#237A45' : '#D97706'
  const ring = isSelected ? '0 0 0 4px rgba(35,122,69,0.35),' : ''
  const label = foodType === 'veg' ? 'V' : 'NV'

  return L.divIcon({
    className: 'resqmeal-food-marker',
    html: `
      <div style="
        width:32px;height:32px;border-radius:9999px;
        background:${bg};color:#FFFFFF;
        border:2.5px solid #FFFFFF;
        box-shadow:${ring} 0 3px 8px rgba(0,0,0,0.3);
        display:flex;align-items:center;justify-content:center;
        font-weight:700;font-size:11px;font-family:system-ui,sans-serif;
      ">
        ${label}
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  })
}

function timeAgo(date, now) {
  const seconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000))
  if (seconds < 10) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ago`
}

function NearbyMap() {
  const token = getStoredToken()

  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const layerGroupRef = useRef(null)
  const markerMapRef = useRef({})

  const [center, setCenter] = useState(DEFAULT_CENTER)
  const [radiusKm, setRadiusKm] = useState(5)
  const [foodType, setFoodType] = useState('all')
  const [listings, setListings] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(Boolean(token))
  const [locating, setLocating] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [now, setNow] = useState(() => new Date())
  const inFlightRef = useRef(false)
  const [locationNote, setLocationNote] = useState(
    'Default center loaded. Click "Use My Location" or click anywhere on the map.'
  )
  const [errorMessage, setErrorMessage] = useState('')

  const loadListings = useCallback(
    async (targetCenter, targetRadius, targetFoodType, { showSpinner = false } = {}) => {
      if (!token) return
      if (inFlightRef.current) return
      inFlightRef.current = true
      if (showSpinner) setLoading(true)
      setErrorMessage('')

      try {
        const params = new URLSearchParams({
          lat: String(targetCenter.lat),
          lng: String(targetCenter.lng),
          radiusKm: String(targetRadius),
          foodType: targetFoodType,
        })

        const response = await fetch(
          `${API_BASE_URL}/api/map/nearby?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Failed to load nearby food listings.')
        }

        setListings(data.listings || [])
        setLastUpdated(new Date())
      } catch (error) {
        setErrorMessage(
          error.message || 'Could not connect to the backend server.'
        )
      } finally {
        inFlightRef.current = false
        if (showSpinner) setLoading(false)
      }
    },
    [token]
  )

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationNote('Geolocation is not supported by your browser. Click the map to set your location.')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCenter = {
          lat: Number(position.coords.latitude.toFixed(5)),
          lng: Number(position.coords.longitude.toFixed(5)),
        }
        setCenter(nextCenter)
        setLocationNote('Centered on your current GPS location.')
        setLocating(false)

        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([nextCenter.lat, nextCenter.lng], 14, {
            duration: 0.7,
          })
        }
      },
      () => {
        setLocationNote('Location permission denied. Click anywhere on the map to choose your location.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }, [])

  // Initialize Leaflet map once
  useEffect(() => {
    if (!token || !mapContainerRef.current || mapInstanceRef.current) {
      return
    }

    const map = L.map(mapContainerRef.current, {
      center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
      zoom: 13,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapInstanceRef.current = map
    layerGroupRef.current = layerGroup

    map.on('click', (e) => {
      const clickedCenter = {
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      }
      setCenter(clickedCenter)
      setSelectedId(null)
      setLocationNote(
        `Custom pin set (${clickedCenter.lat.toFixed(4)}, ${clickedCenter.lng.toFixed(4)})`
      )
    })

    return () => {
      map.remove()
      mapInstanceRef.current = null
      layerGroupRef.current = null
    }
  }, [token])

  // Keep a live clock for the "updated X ago" label.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 5_000)
    return () => window.clearInterval(timer)
  }, [])

  // Load listings immediately, poll every 10s for new donor posts, and refresh
  // when the tab becomes visible or the window regains focus.
  useEffect(() => {
    if (!token) return
    let cancelled = false

    const loadNearby = async () => {
      try {
        const params = new URLSearchParams({
          lat: String(center.lat),
          lng: String(center.lng),
          radiusKm: String(radiusKm),
          foodType,
        })

        const response = await fetch(
          `${API_BASE_URL}/api/map/nearby?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Failed to load nearby food listings.')
        }

        if (!cancelled) {
          setListings(data.listings || [])
          setErrorMessage('')
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            error.message || 'Could not connect to the backend server.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadNearby()

    const refreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadNearby()
    }, 10_000)

    const handleVisible = () => {
      if (document.visibilityState === 'visible') loadNearby()
    }
    const handleFocus = () => loadNearby()

    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisible)

    return () => {
      cancelled = true
      window.clearInterval(refreshTimer)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisible)
    }
  }, [token, center, radiusKm, foodType, loadListings])

  // Sync markers and radius circle on the Leaflet map
  useEffect(() => {
    const layerGroup = layerGroupRef.current
    if (!layerGroup) return

    layerGroup.clearLayers()
    markerMapRef.current = {}

    // Radius circle around current location
    L.circle([center.lat, center.lng], {
      radius: radiusKm * 1000,
      color: '#237A45',
      weight: 2,
      fillColor: '#237A45',
      fillOpacity: 0.1,
    }).addTo(layerGroup)

    // Current user location marker
    L.marker([center.lat, center.lng], {
      icon: createUserLocationIcon(),
    })
      .bindPopup(
        `<div style="font-family:system-ui,sans-serif;font-size:13px;">
          <strong>Your Location</strong><br/>
          Searching within <strong>${radiusKm} km</strong>
        </div>`
      )
      .addTo(layerGroup)

    // Food listing markers
    listings.forEach((item) => {
      const isSelected = item.id === selectedId
      const badgeBg = item.foodType === 'veg' ? '#DCFCE7' : '#FEF3C7'
      const badgeColor = item.foodType === 'veg' ? '#166534' : '#92400E'
      const badgeLabel = item.foodType === 'veg' ? 'Veg' : 'Non-Veg'

      const marker = L.marker([item.lat, item.lng], {
        icon: createFoodMarkerIcon(item.foodType, isSelected),
      })

      marker.bindPopup(`
        <div style="min-width:210px;font-family:system-ui,sans-serif;line-height:1.45;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <span style="background:${badgeBg};color:${badgeColor};padding:2px 8px;border-radius:9999px;font-size:11px;font-weight:700;">
              ${badgeLabel}
            </span>
            <span style="font-size:12px;font-weight:700;color:#237A45;">
              ${item.distanceKm} km away
            </span>
          </div>
          <div style="font-weight:700;font-size:14px;color:#1F2937;margin-bottom:4px;">
            ${escapeHtml(item.title)}
          </div>
          <div style="font-size:12px;color:#4B5563;margin-bottom:4px;">
            <strong>Donor:</strong> ${escapeHtml(item.donorName)}
          </div>
          <div style="font-size:12px;color:#4B5563;margin-bottom:4px;">
            <strong>Servings:</strong> ${escapeHtml(item.servings)}
          </div>
          <div style="font-size:12px;color:#4B5563;margin-bottom:4px;">
            <strong>Pickup:</strong> ${escapeHtml(item.pickupWindow)}
          </div>
          <div style="font-size:12px;color:#6B7280;">
            <strong>Address:</strong> ${escapeHtml(item.address)}
          </div>
        </div>
      `)

      marker.on('click', () => {
        setSelectedId(item.id)
      })

      marker.addTo(layerGroup)
      markerMapRef.current[item.id] = marker
    })
  }, [center, radiusKm, listings, selectedId])

  const handleSelectListing = (item) => {
    setSelectedId(item.id)
    const map = mapInstanceRef.current
    const marker = markerMapRef.current[item.id]

    if (map) {
      map.flyTo([item.lat, item.lng], 15, { duration: 0.6 })
    }
    if (marker) {
      marker.openPopup()
    }
  }

  const cardStyle =
    'bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl shadow-sm transition-colors duration-300'

  if (!token) {
    return (
      <div className={`${cardStyle} p-8 max-w-xl`}>
        <h2 className="text-2xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
          Login Required
        </h2>
        <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-2">
          Please log in to view nearby surplus food listings on the interactive map.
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9]">
            Main Menu / Nearby Map
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#237A45] dark:text-[#A5D6A7] mt-1">
            Nearby Food Listings Map
          </h1>
          <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-1 text-sm">
            Explore available surplus meals around your current location. The map refreshes automatically every few seconds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#237A45] hover:bg-[#195D34] text-white font-semibold text-sm transition disabled:opacity-60"
          >
            {locating ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <LocateFixed size={16} />
            )}
            Use My Location
          </button>

          <button
            type="button"
            onClick={() => loadListings(center, radiusKm, foodType, { showSpinner: true })}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DED3BF] dark:border-[#3D4A40] bg-[#FFFCF5] dark:bg-[#202923] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30] text-[#237A45] dark:text-[#A5D6A7] font-semibold text-sm transition disabled:opacity-60"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </section>

      {/* Controls Bar */}
      <section className={`${cardStyle} p-4 sm:p-5 space-y-4`}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
          {/* Radius Slider */}
          <div className="lg:col-span-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="radiusSlider"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF]"
              >
                <SlidersHorizontal size={16} className="text-[#237A45] dark:text-[#A5D6A7]" />
                Search Radius:
                <span className="text-[#237A45] dark:text-[#A5D6A7] font-bold">
                  {radiusKm} km
                </span>
              </label>

              <div className="flex flex-wrap gap-1.5">
                {RADIUS_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRadiusKm(preset)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      radiusKm === preset
                        ? 'bg-[#237A45] text-white'
                        : 'bg-[#F3EBDD] dark:bg-[#171D19] text-[#625E54] dark:text-[#A8B5A9] hover:text-[#237A45]'
                    }`}
                  >
                    {preset} km
                  </button>
                ))}
              </div>
            </div>

            <input
              id="radiusSlider"
              type="range"
              min="1"
              max="25"
              step="1"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full accent-[#237A45] cursor-pointer"
            />
          </div>

          {/* Food Type Filter */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF]">
              Food Type
            </span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'all', label: 'All' },
                { value: 'veg', label: 'Veg' },
                { value: 'non-veg', label: 'Non-Veg' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFoodType(opt.value)}
                  className={`py-2 rounded-xl text-xs font-semibold border transition ${
                    foodType === opt.value
                      ? 'bg-[#237A45] border-[#237A45] text-white'
                      : 'bg-white dark:bg-[#171D19] border-[#DED3BF] dark:border-[#3D4A40] text-[#625E54] dark:text-[#A8B5A9]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8DDC9] dark:border-[#3D4A40] text-xs text-[#7A756A] dark:text-[#A8B5A9]">
          <span className="inline-flex items-center gap-1.5">
            <Navigation size={13} className="text-[#237A45] dark:text-[#A5D6A7]" />
            {locationNote}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0E8] px-2 py-0.5 text-[11px] font-bold text-[#237A45] dark:bg-[#293A30] dark:text-[#A5D6A7]">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#237A45] opacity-75"></span>
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#237A45]"></span>
              </span>
              Live
            </span>
            <span className="text-[#7A756A] dark:text-[#A8B5A9]">
              {lastUpdated ? `Updated ${timeAgo(lastUpdated, now)}` : 'Waiting for data...'}
            </span>
            <span className="font-semibold text-[#237A45] dark:text-[#A5D6A7]">
              {loading ? 'Searching...' : `${listings.length} listing(s) found`}
            </span>
          </span>
        </div>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-xl text-sm flex items-center gap-2.5 bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
        >
          <AlertCircle size={18} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Map + Listings Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Interactive Leaflet Map */}
        <div className={`${cardStyle} p-3 lg:col-span-2`}>
          <div
            ref={mapContainerRef}
            className="w-full h-[430px] sm:h-[520px] rounded-xl overflow-hidden z-0"
          />
        </div>

        {/* Nearby Listings Sidebar */}
        <aside className={`${cardStyle} p-5 space-y-4 max-h-[546px] overflow-y-auto`}>
          <div className="flex items-center justify-between border-b border-[#E8DDC9] dark:border-[#3D4A40] pb-3">
            <h2 className="text-lg font-bold text-[#237A45] dark:text-[#A5D6A7]">
              Nearby Listings
            </h2>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E8F0E8] dark:bg-[#293A30] text-[#237A45] dark:text-[#A5D6A7]">
              {listings.length}
            </span>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#7A756A] dark:text-[#A8B5A9]">
              <Loader2 size={18} className="animate-spin text-[#237A45]" />
              Loading nearby food...
            </div>
          ) : listings.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <Utensils
                size={28}
                className="mx-auto text-[#A49A87] dark:text-[#758579]"
              />
              <p className="text-sm font-medium text-[#625E54] dark:text-[#E0E6DF]">
                No food listings within {radiusKm} km.
              </p>
              <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">
                Try increasing the radius slider or clicking another spot on the map.
                If you are a donor, post food so it appears here in real time.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {listings.map((item) => {
                const isSelected = item.id === selectedId
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectListing(item)}
                    className={`w-full text-left p-4 rounded-xl border transition ${
                      isSelected
                        ? 'border-[#237A45] bg-[#E8F0E8]/60 dark:border-[#A5D6A7] dark:bg-[#293A30]'
                        : 'border-[#E8DDC9] dark:border-[#3D4A40] bg-white dark:bg-[#171D19] hover:border-[#6B8F71]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          item.foodType === 'veg'
                            ? 'bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {item.foodType === 'veg' ? 'Veg' : 'Non-Veg'}
                      </span>
                      <span className="text-xs font-bold text-[#237A45] dark:text-[#A5D6A7]">
                        {item.distanceKm} km
                      </span>
                    </div>

                    <h3 className="font-bold text-sm text-[#2E2B24] dark:text-[#E0E6DF]">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9] mt-0.5">
                      by {item.donorName}
                    </p>

                    <div className="mt-2.5 space-y-1 text-xs text-[#625E54] dark:text-[#A8B5A9]">
                      <p className="flex items-center gap-1.5">
                        <Users size={13} className="shrink-0 text-[#237A45] dark:text-[#A5D6A7]" />
                        {item.servings} servings
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Clock size={13} className="shrink-0 text-[#237A45] dark:text-[#A5D6A7]" />
                        {item.pickupWindow}
                      </p>
                      <p className="flex items-start gap-1.5">
                        <MapPin size={13} className="shrink-0 mt-0.5 text-[#237A45] dark:text-[#A5D6A7]" />
                        <span>{item.address}</span>
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

export default NearbyMap
