import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  CirclePlus,
  ListChecks,
  Utensils,
  PackageOpen,
  Truck,
  PackageCheck,
  Clock,
  ArrowRight,
  ImageIcon,
  HandHeart,
  ShieldCheck,
} from 'lucide-react'

import VerifiedBadge from '../../components/common/VerifiedBadge.jsx'
import FoodClaims from '../FoodClaims'
import SmartMatchPanel from '../../components/matching/SmartMatchPanel.jsx'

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

// Colour and label for each listing status
const STATUS = {
  available: { label: 'Available', style: 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]' },
  claimed: { label: 'Claimed', style: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300' },
  picked_up: { label: 'Picked up', style: 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300' },
  delivered: { label: 'Delivered', style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  expired: { label: 'Expired', style: 'bg-[#ECEAE6] text-[#5F5A52] dark:bg-[#293A30] dark:text-[#A8B5A9]' },
}

const isExpired = (listing) =>
  listing.status === 'expired' ||
  (listing.status === 'available' && new Date(listing.expiryTime) <= new Date())

const getStatus = (listing) =>
  isExpired(listing) ? STATUS.expired : STATUS[listing.status] || STATUS.available

const formatTime = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })

function DonorDashboard() {

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')
  const firstName = user?.name?.split(' ')[0] || 'Donor'

  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [verification, setVerification] = useState(null) // Module 2: verification status

  useEffect(() => {
    const loadVerification = async () => {
      try {
        const response = await fetch(`${API_URL}/api/verification/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (response.ok) setVerification(await response.json())
      } catch {
        // The dashboard still works without the verification status
      }
    }

    loadVerification()
  }, [token])

  useEffect(() => {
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
  }, [token])

  // Numbers for the stat cards
  const availableCount = listings.filter((l) => l.status === 'available' && !isExpired(l)).length
  const inProgressCount = listings.filter((l) => ['claimed', 'picked_up'].includes(l.status)).length
  const deliveredCount = listings.filter((l) => l.status === 'delivered').length
  const mealsDonated = listings.reduce((sum, l) => sum + (Number(l.servings) || 0), 0)

  const statistics = [
    {
      title: 'Meals Donated',
      value: mealsDonated,
      icon: Utensils,
      color: 'bg-green-100 dark:bg-green-950/40',
      iconColor: 'text-green-600 dark:text-green-400',
      description: `From ${listings.length} listing${listings.length === 1 ? '' : 's'}`,
    },
    {
      title: 'Available Now',
      value: availableCount,
      icon: PackageOpen,
      color: 'bg-orange-100 dark:bg-orange-950/40',
      iconColor: 'text-orange-600 dark:text-orange-400',
      description: 'Waiting for an NGO',
    },
    {
      title: 'In Progress',
      value: inProgressCount,
      icon: Truck,
      color: 'bg-blue-100 dark:bg-blue-950/40',
      iconColor: 'text-blue-600 dark:text-blue-400',
      description: 'Claimed or picked up',
    },
    {
      title: 'Delivered',
      value: deliveredCount,
      icon: PackageCheck,
      color: 'bg-emerald-100 dark:bg-emerald-950/40',
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      description: 'Reached people in need',
    },
  ]

  const recentListings = listings.slice(0, 3)

  const isVerified = Boolean(verification?.isApproved)
  const verificationStatus = verification?.status

  const VERIFY_MESSAGE = {
    not_submitted: 'Get verified: upload your documents so NGOs know your account is trusted.',
    pending: 'Your documents are waiting for admin review.',
    rejected: 'Your verification was not approved. Please upload new documents.',
  }

  return (
    <div className="space-y-8">

      {/* =================================
          WELCOME SECTION
      ================================= */}
      <section>
        <p className={`text-sm ${descriptionStyle}`}>My Workspace / Donor Dashboard</p>

        <div className="flex flex-wrap items-center gap-3 mt-3">
          <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${headingStyle}`}>
            Welcome back, {firstName}!
          </h1>
          <HandHeart size={30} className="text-[#237A45] dark:text-[#A5D6A7] shrink-0" />
          {isVerified && (
            <Link to="/dashboard/verification" title="View verification details">
              <VerifiedBadge size="lg" />
            </Link>
          )}
        </div>

        <p className={`mt-3 max-w-2xl leading-relaxed ${descriptionStyle}`}>
          Share your surplus food and track every listing from posting to delivery.
        </p>

        {/* Verification reminder (Module 2) */}
        {verification && !isVerified && (
          <Link
            to="/dashboard/verification"
            className={`
              mt-5 flex flex-wrap items-center gap-3 p-4 rounded-xl text-sm font-medium transition
              ${verificationStatus === 'rejected'
                ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'}
              hover:opacity-90
            `}
          >
            <ShieldCheck size={18} className="shrink-0" />
            <span className="flex-1">{VERIFY_MESSAGE[verificationStatus] || VERIFY_MESSAGE.not_submitted}</span>
            <span className="font-semibold underline">Go to Verification →</span>
          </Link>
        )}
      </section>

      {/* =================================
          QUICK ACTIONS
      ================================= */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">

        <Link
          to="/dashboard/post-food"
          className="
            group flex items-center gap-5 p-6 rounded-2xl shadow-sm
            bg-[#237A45] dark:bg-[#39834D] text-white
            hover:bg-[#195D34] dark:hover:bg-[#4B9A5E] transition
          "
        >
          <div className="p-3 rounded-xl bg-white/15">
            <CirclePlus size={28} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold">Post Surplus Food</h2>
            <p className="text-sm text-white/80 mt-1">Add food type, servings, pickup time and photos.</p>
          </div>
          <ArrowRight size={20} className="transition group-hover:translate-x-1" />
        </Link>

        <Link
          to="/dashboard/my-listings"
          className={`group flex items-center gap-5 p-6 hover:border-[#237A45] dark:hover:border-[#A5D6A7] ${cardStyle}`}
        >
          <div className="p-3 rounded-xl bg-[#E8F0E8] dark:bg-[#35483A] text-[#237A45] dark:text-[#A5D6A7]">
            <ListChecks size={28} />
          </div>
          <div className="flex-1">
            <h2 className={`text-lg font-bold ${headingStyle}`}>My Listings</h2>
            <p className={`text-sm mt-1 ${descriptionStyle}`}>See all your posts and their status.</p>
          </div>
          <ArrowRight size={20} className={`transition group-hover:translate-x-1 ${headingStyle}`} />
        </Link>

      </section>

      {/* =================================
          STATISTICS
      ================================= */}
      <section>
        <h2 className={`text-xl font-bold mb-5 ${headingStyle}`}>Your Donations</h2>

        {error && (
          <div
            role="alert"
            className="mb-5 p-4 rounded-xl text-sm bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {statistics.map((item) => {
            const Icon = item.icon

            return (
              <div key={item.title} className={`${cardStyle} p-6`}>
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.color}`}>
                  <Icon size={24} className={item.iconColor} />
                </div>
                <p className="mt-5 text-sm font-medium text-[#625E54] dark:text-[#E0E6DF]">{item.title}</p>
                <p className={`text-3xl font-extrabold mt-1 ${headingStyle}`}>
                  {loading ? '–' : item.value}
                </p>
                <p className={`text-sm mt-1 ${descriptionStyle}`}>{item.description}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* =================================
          RECENT LISTINGS
      ================================= */}
      <section>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-5">
          <h2 className={`text-xl font-bold ${headingStyle}`}>Recent Listings</h2>
          {listings.length > 0 && (
            <Link to="/dashboard/my-listings" className={`text-sm font-semibold hover:underline ${headingStyle}`}>
              View all →
            </Link>
          )}
        </div>

        {loading && <p className={descriptionStyle}>Loading your listings...</p>}

        {!loading && !error && listings.length === 0 && (
          <div className={`${cardStyle} p-10 text-center`}>
            <PackageOpen size={40} className="mx-auto text-[#A49A87]" />
            <h3 className={`text-lg font-bold mt-4 ${headingStyle}`}>No listings yet</h3>
            <p className={`mt-2 ${descriptionStyle}`}>
              Post your first surplus food listing so nearby NGOs can collect it.
            </p>
          </div>
        )}

        {!loading && recentListings.length > 0 && (
          <div className={`${cardStyle} divide-y divide-[#E8DDC9] dark:divide-[#3D4A40]`}>
            {recentListings.map((listing) => {
              const status = getStatus(listing)

              return (
                <div key={listing._id} className="flex items-center gap-4 p-4">
                  <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-[#EADBC4] dark:bg-[#293A30] flex items-center justify-center">
                    {listing.photos?.length > 0 ? (
                      <img
                        src={`${API_URL}${listing.photos[0]}`}
                        alt={listing.foodName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon size={22} className="text-[#A49A87]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-[#2B2A27] dark:text-[#E0E6DF] truncate">{listing.foodName}</p>
                    <p className={`text-sm flex items-center gap-1 ${descriptionStyle}`}>
                      <Clock size={13} className="shrink-0" />
                      {listing.servings} servings · Expires {formatTime(listing.expiryTime)}
                    </p>
                  </div>

                  <span className={`text-xs font-semibold px-3 py-1 rounded-full shrink-0 ${status.style}`}>
                    {status.label}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* =================================
          CLAIM REQUESTS (Member 3: NGOs claim, donor confirms or rejects)
      ================================= */}
      <section>
        <h2 className={`text-xl font-bold mb-5 ${headingStyle}`}>Claim Requests</h2>
        <FoodClaims embedded defaultTab="donor" />
      </section>

      {/* =================================
          SMART NGO MATCHING (Member 3 Module 3)
      ================================= */}
      <section>
        <SmartMatchPanel />
      </section>

    </div>
  )
}

export default DonorDashboard