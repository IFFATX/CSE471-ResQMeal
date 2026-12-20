import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Mail,
  UserRound,
  ShieldCheck,
  Clock,
  CircleX,
  Utensils,
  ListChecks,
  PackageCheck,
  Award,
  Settings,
  ArrowRight,
  Lock,
  CircleCheck,
} from 'lucide-react'

import VerifiedBadge from '../../components/common/VerifiedBadge.jsx'

// Backend address (same as Login / Register)
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

const cardStyle = `
  bg-[#FFFCF5] dark:bg-[#202923]
  border border-[#E8DDC9] dark:border-[#3D4A40]
  rounded-2xl shadow-sm
  transition-colors duration-300
`
const headingStyle = 'text-[#237A45] dark:text-[#A5D6A7]'
const descriptionStyle = 'text-[#7A756A] dark:text-[#A8B5A9]'

// How each verification status looks on the profile
const VERIFICATION = {
  approved: { label: 'Verified account', icon: ShieldCheck, style: 'text-[#237A45] dark:text-[#A5D6A7]' },
  pending: { label: 'Waiting for admin review', icon: Clock, style: 'text-amber-700 dark:text-amber-300' },
  rejected: { label: 'Verification not approved', icon: CircleX, style: 'text-red-700 dark:text-red-300' },
  not_submitted: { label: 'Not verified yet', icon: ShieldCheck, style: 'text-[#7A756A] dark:text-[#A8B5A9]' },
}

const getJson = async (path, token) => {
  const response = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error('Could not load your profile.')
  return response.json()
}

// "My Profile" page for donors: who they are, verification, donation summary and badges
function DonorProfile() {

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')

  const [verification, setVerification] = useState(null)
  const [listings, setListings] = useState([])
  const [badges, setBadges] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const [verificationData, listingData, badgeData] = await Promise.all([
          getJson('/api/verification/me', token),
          getJson('/api/food/my-listings', token),
          getJson('/api/impact/my-badges', token),
        ])
        setVerification(verificationData)
        setListings(listingData.listings || [])
        setBadges(badgeData.badges || [])
      } catch (err) {
        setError(err.message || 'Unable to connect to the server. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [token])

  const status = verification?.isApproved ? 'approved' : verification?.status || 'not_submitted'
  const statusInfo = VERIFICATION[status] || VERIFICATION.not_submitted
  const StatusIcon = statusInfo.icon

  const mealsDonated = listings.reduce((sum, l) => sum + (Number(l.servings) || 0), 0)
  const delivered = listings.filter((l) => ['delivered', 'completed'].includes(String(l.status).toLowerCase())).length
  const earnedBadges = badges.filter((b) => b.earned)
  const initial = (user?.name || 'D').trim().charAt(0).toUpperCase()

  const summary = [
    { title: 'Listings posted', value: listings.length, icon: ListChecks },
    { title: 'Meals donated', value: mealsDonated, icon: Utensils },
    { title: 'Listings delivered', value: delivered, icon: PackageCheck },
    { title: 'Badges earned', value: `${earnedBadges.length} / ${badges.length || 4}`, icon: Award },
  ]

  return (
    <div className="space-y-8 max-w-5xl">

      {/* =================================
          PAGE HEADING
      ================================= */}
      <section>
        <p className={`text-sm ${descriptionStyle}`}>My Account / My Profile</p>
        <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight mt-3 ${headingStyle}`}>My Profile</h1>
      </section>

      {/* =================================
          ACCOUNT CARD
      ================================= */}
      <section className={`${cardStyle} p-6 sm:p-8`}>
        <div className="flex flex-wrap items-center gap-5">
          <div className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-extrabold text-white bg-[#237A45] dark:bg-[#39834D] shrink-0">
            {initial}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-extrabold text-[#2B2A27] dark:text-[#E0E6DF] break-words">{user?.name}</h2>
              {verification?.isApproved && <VerifiedBadge size="lg" />}
            </div>
            <p className={`mt-1 flex items-center gap-2 text-sm ${descriptionStyle}`}>
              <Mail size={15} className="shrink-0" /> {user?.email}
            </p>
            <p className={`mt-1 flex items-center gap-2 text-sm ${descriptionStyle}`}>
              <UserRound size={15} className="shrink-0" /> Donor
            </p>
          </div>

          <Link
            to="/dashboard/settings"
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-[#DED3BF] dark:border-[#3D4A40] text-[#625E54] dark:text-[#E0E6DF] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30] transition"
          >
            <Settings size={16} /> Edit in Settings
          </Link>
        </div>

        {/* Verification status */}
        <div className="mt-6 pt-6 border-t border-[#E8DDC9] dark:border-[#3D4A40] flex flex-wrap items-center gap-3">
          <StatusIcon size={20} className={`shrink-0 ${statusInfo.style}`} />
          <span className={`font-semibold ${statusInfo.style}`}>{loading ? 'Loading...' : statusInfo.label}</span>
          <Link
            to="/dashboard/verification"
            className={`ml-auto flex items-center gap-1 text-sm font-semibold hover:underline ${headingStyle}`}
          >
            {status === 'approved' ? 'View verification' : 'Go to Verification'} <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
        >
          {error}
        </div>
      )}

      {/* =================================
          DONATION SUMMARY
      ================================= */}
      <section>
        <h2 className={`text-xl font-bold mb-5 ${headingStyle}`}>Donation Summary</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {summary.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title} className={`${cardStyle} p-6`}>
                <Icon size={22} className={headingStyle} />
                <p className="mt-4 text-sm font-medium text-[#625E54] dark:text-[#E0E6DF]">{item.title}</p>
                <p className={`text-3xl font-extrabold mt-1 ${headingStyle}`}>{loading ? '–' : item.value}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* =================================
          BADGES
      ================================= */}
      {badges.length > 0 && (
        <section className={`${cardStyle} p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className={`text-lg font-bold ${headingStyle}`}>My Badges</h2>
            <Link to="/dashboard/impact" className={`text-sm font-semibold hover:underline ${headingStyle}`}>
              Certificates & impact →
            </Link>
          </div>
          <div className="flex flex-wrap gap-3">
            {badges.map((badge) => (
              <span
                key={badge.name}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold ${
                  badge.earned
                    ? 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]'
                    : 'bg-[#ECEAE6] text-[#7A756A] dark:bg-[#293A30] dark:text-[#A8B5A9]'
                }`}
              >
                {badge.earned ? <CircleCheck size={15} /> : <Lock size={15} />}
                {badge.name}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default DonorProfile
