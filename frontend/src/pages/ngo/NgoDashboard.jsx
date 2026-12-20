import FoodClaims from '../FoodClaims'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  MapPin,
  Users,
  Utensils,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react'

const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

function NgoDashboard() {
  const token = sessionStorage.getItem('token')
  const rawUser = sessionStorage.getItem('user')
  let user
  try {
    user = rawUser ? JSON.parse(rawUser) : null
  } catch {
    user = null
  }

  const userRole = user?.role
  const canLoadProfile = Boolean(token && userRole === 'ngo')

  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(canLoadProfile)

  useEffect(() => {
    if (!canLoadProfile) {
      return
    }

    const fetchProfile = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/ngo/profile`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const data = await res.json()
        if (res.ok && data.profile) {
          setProfile(data.profile)
        }
      } catch {
        // Keep workspace accessible even if backend is offline
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [canLoadProfile, token])

  const cardStyle =
    'bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl shadow-sm transition-colors duration-300'

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9]">
          My Workspace / NGO Overview
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#237A45] dark:text-[#A5D6A7] mt-2">
          NGO Workspace
        </h1>
        <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-1">
          Manage your organization profile and prepare to rescue surplus meals.
        </p>
      </section>

      <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
        <p className="flex items-center gap-3 text-sm text-amber-800">
          <ShieldCheck size={18} />
          Get verified: upload your NGO Registration Certificate so donors know your organization is trusted.
        </p>
        <Link
          to="/dashboard/verification"
          className="whitespace-nowrap text-sm font-semibold text-amber-800 underline"
        >
          Go to Verification →
        </Link>
      </div>

      <div className={`${cardStyle} p-6 sm:p-8`}>
        {loading ? (
          <div className="flex items-center gap-3 text-[#625E54] dark:text-[#A8B5A9]">
            <Loader2 size={20} className="animate-spin text-[#237A45] dark:text-[#A5D6A7]" />
            <span>Checking your organization profile...</span>
          </div>
        ) : profile ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-950/60 flex items-center justify-center text-[#237A45] dark:text-[#A5D6A7]">
                  <CheckCircle2 size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
                    {profile.organizationName}
                  </h2>
                  <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9]">
                    Your NGO organization profile is complete.
                  </p>
                </div>
              </div>

              <Link
                to="/dashboard/profile"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#237A45] hover:bg-[#195D34] text-white font-semibold text-sm transition"
              >
                Edit Profile
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-[#F3EBDD] dark:bg-[#171D19] flex items-start gap-3">
                <MapPin size={18} className="text-[#237A45] dark:text-[#A5D6A7] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">Address</p>
                  <p className="text-sm font-semibold text-[#2E2B24] dark:text-[#E0E6DF] mt-0.5">
                    {profile.address}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F3EBDD] dark:bg-[#171D19] flex items-start gap-3">
                <Users size={18} className="text-[#237A45] dark:text-[#A5D6A7] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">People Served</p>
                  <p className="text-sm font-semibold text-[#2E2B24] dark:text-[#E0E6DF] mt-0.5">
                    {profile.peopleServed} people
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F3EBDD] dark:bg-[#171D19] flex items-start gap-3">
                <Utensils size={18} className="text-[#237A45] dark:text-[#A5D6A7] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">Food Preference</p>
                  <p className="text-sm font-semibold capitalize text-[#2E2B24] dark:text-[#E0E6DF] mt-0.5">
                    {profile.foodPreference}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                <AlertCircle size={22} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#237A45] dark:text-[#A5D6A7]">
                  Complete Your Organization Profile
                </h2>
                <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9] mt-1">
                  Add your organization name, address, number of people served, and food preference.
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/profile"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#237A45] hover:bg-[#195D34] text-white font-semibold text-sm transition shrink-0"
            >
              <Building2 size={18} />
              Set Up NGO Profile
            </Link>
          </div>
        )}
      </div>
      <FoodClaims embedded defaultTab="available" />
    </div>
  )
}

export default NgoDashboard
