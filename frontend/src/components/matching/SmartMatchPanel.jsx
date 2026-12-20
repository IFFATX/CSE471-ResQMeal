import { useEffect, useState } from 'react'
import {
  Sparkles,
  MapPin,
  Users,
  Utensils,
  History,
  BellRing,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react'
import { dispatchNotificationsUpdated } from '../../utils/pushNotifications'

const API_BASE = import.meta.env.VITE_API_URL || ''

const TIER_STYLES = {
  'Top Match': 'bg-[#237A45] text-white',
  'Good Match': 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]',
  'Fair Match': 'bg-[#F3EBDD] text-[#625E54] dark:bg-[#293A30] dark:text-[#A8B5A9]',
}

function ScoreBar({ label, icon: Icon, score, max }) {
  const pct = max > 0 ? Math.round((score / max) * 100) : 0
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 text-[#625E54] dark:text-[#A8B5A9] font-medium">
          <Icon size={13} className="text-[#237A45] dark:text-[#A5D6A7]" />
          {label}
        </span>
        <span className="font-bold text-[#1A3C2E] dark:text-[#E0E6DF]">
          {score}/{max}
        </span>
      </div>
      <div className="h-2 rounded-full bg-[#ECE5D5] dark:bg-[#293A30] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#237A45] dark:bg-[#52B788] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export default function SmartMatchPanel({ selectedListingId = null }) {
  const [overview, setOverview] = useState([])
  const [activeId, setActiveId] = useState(selectedListingId || '')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notifyingId, setNotifyingId] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (selectedListingId) {
      setActiveId(selectedListingId)
    }
  }, [selectedListingId])

  useEffect(() => {
    const loadOverview = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(`${API_BASE}/api/matching/overview`)
        const json = await res.json()
        if (!res.ok) throw new Error(json.message || 'Could not compute matches.')
        const rows = json.data || []
        setOverview(rows)
        if (!activeId && rows.length > 0) {
          setActiveId(rows[0].listing._id)
        }
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    loadOverview()
  }, [])

  const currentEntry =
    overview.find((entry) => entry.listing._id === activeId) || overview[0] || null

  const handleNotifyNgo = async (listingId, ngoProfileId, totalScore) => {
    setNotifyingId(ngoProfileId)
    setNotice('')
    try {
      const res = await fetch(`${API_BASE}/api/matching/notify/${listingId}/${ngoProfileId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: totalScore }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'Could not notify NGO.')
      setNotice(json.message)
      dispatchNotificationsUpdated()
    } catch (err) {
      setNotice(err.message)
    } finally {
      setNotifyingId(null)
    }
  }

  if (loading) {
    return (
      <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl p-8 text-center text-sm text-[#7A756A] dark:text-[#A8B5A9]">
        Calculating smart NGO match scores (distance, people served, food preference, recent donations)...
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-sm text-red-700 dark:text-red-300">
        {error}
      </div>
    )
  }

  if (overview.length === 0) {
    return (
      <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl p-8 text-center text-sm text-[#7A756A] dark:text-[#A8B5A9]">
        No available food listings found to match right now.
      </div>
    )
  }

  const { listing, matches } = currentEntry

  return (
    <div className="space-y-5">
      {/* Listing Selector Header */}
      <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F0E8] dark:bg-[#35483A] text-[#237A45] dark:text-[#A5D6A7] flex items-center justify-center shrink-0">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1A3C2E] dark:text-[#E0E6DF]">
                Smart NGO Matching System
              </h2>
              <p className="text-xs sm:text-sm text-[#7A756A] dark:text-[#A8B5A9]">
                Ranks NGOs out of 100 using Distance (30), People Served (25), Food Preference (25), and Recent Donations Fairness (20).
              </p>
            </div>
          </div>

          <div className="min-w-[240px]">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#7A756A] dark:text-[#A8B5A9] mb-1">
              Select Food Listing
            </label>
            <select
              value={listing._id}
              onChange={(e) => {
                setActiveId(e.target.value)
                setNotice('')
              }}
              className="w-full px-3 py-2 rounded-xl text-sm font-semibold bg-white dark:bg-[#293A30] border border-[#E8DDC9] dark:border-[#3D4A40] text-[#1A3C2E] dark:text-[#E0E6DF] outline-none focus:ring-2 focus:ring-[#237A45]"
            >
              {overview.map((entry) => (
                <option key={entry.listing._id} value={entry.listing._id}>
                  {entry.listing.foodName} ({entry.listing.servingsCount} servings • {entry.listing.foodType})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Selected Listing Pill Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E8DDC9] dark:border-[#3D4A40] text-xs text-[#625E54] dark:text-[#A8B5A9]">
          <span className="font-bold text-[#1A3C2E] dark:text-[#E0E6DF]">
            {listing.foodName}
          </span>
          <span>• Donor: {listing.donorName}</span>
          <span>• {listing.servingsCount} servings</span>
          <span>• Type: {listing.foodType === 'veg' ? 'Vegetarian' : 'Non-Veg'}</span>
          <span>• Pickup: {listing.pickupLocation}</span>
        </div>

        {notice && (
          <div className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-[#E8F0E8] text-[#237A45] dark:bg-[#283B2E] dark:text-[#A5D6A7]">
            {notice}
          </div>
        )}
      </div>

      {/* Ranked NGO Matches */}
      {matches.length === 0 ? (
        <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl p-8 text-center text-sm text-[#7A756A] dark:text-[#A8B5A9]">
          No NGO profiles registered yet. Once NGOs complete their profile (/dashboard/profile), their match scores will appear here.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {matches.map((match, idx) => (
            <div
              key={match.ngoProfileId}
              className={`bg-[#FFFCF5] dark:bg-[#202923] rounded-2xl p-5 shadow-sm border transition ${
                idx === 0
                  ? 'border-[#237A45] ring-1 ring-[#237A45]/20'
                  : 'border-[#E8DDC9] dark:border-[#3D4A40]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-[#237A45] dark:text-[#A5D6A7]">
                      #{idx + 1}
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-[#1A3C2E] dark:text-[#E0E6DF]">
                      {match.organizationName}
                    </h3>
                    {match.isVerified && (
                      <ShieldCheck
                        size={16}
                        className="text-[#237A45] dark:text-[#A5D6A7]"
                        title="Verified NGO"
                      />
                    )}
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        TIER_STYLES[match.matchTier] || TIER_STYLES['Fair Match']
                      }`}
                    >
                      {match.matchTier}
                    </span>
                  </div>
                  <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9] mt-1">
                    {match.address} • Serves {match.peopleServed} people • Prefers{' '}
                    <span className="uppercase font-semibold">{match.foodPreference}</span>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-2xl font-extrabold text-[#237A45] dark:text-[#A5D6A7]">
                    {match.totalScore}%
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-[#7A756A] dark:text-[#A8B5A9]">
                    Match Score
                  </div>
                </div>
              </div>

              {/* 4 Score Breakdown Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <ScoreBar
                  label={`Distance (${match.distanceKm} km)`}
                  icon={MapPin}
                  score={match.scoreBreakdown.distance.score}
                  max={match.scoreBreakdown.distance.max}
                />
                <ScoreBar
                  label={`Capacity (${match.peopleServed} ppl)`}
                  icon={Users}
                  score={match.scoreBreakdown.peopleServed.score}
                  max={match.scoreBreakdown.peopleServed.max}
                />
                <ScoreBar
                  label="Food Preference"
                  icon={Utensils}
                  score={match.scoreBreakdown.foodPreference.score}
                  max={match.scoreBreakdown.foodPreference.max}
                />
                <ScoreBar
                  label={`Recent Donations (${match.recentDonationsCount})`}
                  icon={History}
                  score={match.scoreBreakdown.recentDonations.score}
                  max={match.scoreBreakdown.recentDonations.max}
                />
              </div>

              {/* Reasons List */}
              <div className="mt-4 pt-3 border-t border-[#E8DDC9] dark:border-[#3D4A40] space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A756A] dark:text-[#A8B5A9]">
                  Match Reasons
                </p>
                <ul className="space-y-1">
                  {match.reasons.map((reason, rIdx) => (
                    <li
                      key={rIdx}
                      className="flex items-start gap-2 text-xs text-[#4A473E] dark:text-[#D1DDD3]"
                    >
                      <CheckCircle2
                        size={14}
                        className="text-[#237A45] dark:text-[#A5D6A7] shrink-0 mt-0.5"
                      />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={notifyingId === match.ngoProfileId}
                  onClick={() =>
                    handleNotifyNgo(listing._id, match.ngoProfileId, match.totalScore)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#237A45] text-white hover:bg-[#195D34] disabled:opacity-50 transition cursor-pointer"
                >
                  <BellRing size={14} />
                  {notifyingId === match.ngoProfileId
                    ? 'Sending Alert...'
                    : 'Notify NGO of Match'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
