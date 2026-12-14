
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  isFallbackPushEnabled,
  showServiceWorkerNotification,
} from '../../utils/pushNotifications'

import {
  Menu,
  Bell,
  UserRound,
  ChevronDown,
  Settings,
  LogOut,
  User
} from 'lucide-react'

import ThemeToggle from './ThemeToggle'

function Navbar({ onMenuClick }) {

  const [showProfile, setShowProfile] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const lastSeenIdRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const token = sessionStorage.getItem('token')
        const headers = token ? { Authorization: `Bearer ${token}` } : {}
        const apiBase = import.meta.env.VITE_API_URL || ''
        const res = await fetch(`${apiBase}/api/notifications?unreadOnly=true`, { headers })
        const json = await res.json()
        if (res.ok && json.success) {
          setUnreadCount(json.unreadCount || 0)
          const newest = json.data?.[0]
          if (newest?._id) {
            if (
              lastSeenIdRef.current &&
              lastSeenIdRef.current !== newest._id &&
              isFallbackPushEnabled()
            ) {
              showServiceWorkerNotification(newest.title, newest.message)
            }
            lastSeenIdRef.current = newest._id
          }
        }
      } catch {
        // ignore network errors
      }
    }

    fetchUnread()
    const timer = setInterval(fetchUnread, 15000)
    window.addEventListener('resqmeal-notifications-updated', fetchUnread)
    return () => {
      clearInterval(timer)
      window.removeEventListener('resqmeal-notifications-updated', fetchUnread)
    }
  }, [])

  const handleLogout = () => {
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    setShowProfile(false)
    navigate('/', { replace: true })
  }

  return (
    <header className="
      sticky top-0 z-30
      bg-[#FFFCF5] dark:bg-[#202923]
      border-b border-[#E8DDC9] dark:border-[#3D4A40]
      px-3 sm:px-6 lg:px-8 py-3 sm:py-4
      flex items-center justify-between gap-2
      transition-colors duration-300
    ">

      {/* LEFT SIDE */}
      <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">

        {/* Mobile Menu */}
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="
            lg:hidden shrink-0 p-2 rounded-lg
            text-[#237A45] dark:text-[#A5D6A7]
            hover:bg-[#F3EBDD] dark:hover:bg-[#293A30]
          "
        >
          <Menu size={23} />
        </button>

        {/* Dashboard Title */}
        <div className="min-w-0">

          <h2 className="
            text-base sm:text-xl
            font-bold truncate
            text-[#237A45] dark:text-[#A5D6A7]
          ">
            ResQMeal Dashboard
          </h2>

          <p className="
            hidden sm:block text-xs
            text-[#7A756A] dark:text-[#A8B5A9]
          ">
            Smart Surplus Food Rescue Network
          </p>

        </div>

      </div>


      {/* RIGHT SIDE */}
      <div className="flex items-center gap-1 sm:gap-3 shrink-0">

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* Notifications */}
        <button
          type="button"
          aria-label="Notifications"
          onClick={() => navigate('/dashboard/notifications')}
          className="
            relative p-2 sm:p-2.5 rounded-full shrink-0
            text-[#625E54] dark:text-[#A8B5A9]
            hover:bg-[#F3EBDD] dark:hover:bg-[#293A30]
            transition
          "
        >
          <Bell size={21} strokeWidth={1.8} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#237A45] text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>


        {/* Account Menu */}
        <div className="relative shrink-0">

          <button
            type="button"
            onClick={() => setShowProfile(!showProfile)}
            aria-expanded={showProfile}
            aria-haspopup="true"
            className="
              flex items-center gap-1 sm:gap-2
              p-1.5 rounded-full
              hover:bg-[#F3EBDD] dark:hover:bg-[#293A30]
              transition
            "
          >

            <div className="
              w-9 h-9 rounded-full
              bg-[#E8F0E8] dark:bg-[#35483A]
              flex items-center justify-center
              text-[#237A45] dark:text-[#A5D6A7]
            ">
              <UserRound size={21} />
            </div>

            <span className="
              hidden md:block text-sm font-semibold
              text-[#625E54] dark:text-[#E0E6DF]
            ">
              My Account
            </span>

            <ChevronDown
              size={15}
              className={`
                hidden sm:block
                text-[#7A756A] dark:text-[#A8B5A9]
                transition-transform
                ${showProfile ? 'rotate-180' : ''}
              `}
            />

          </button>


          {/* Dropdown */}
          {showProfile && (

            <>
              <button
                type="button"
                aria-label="Close account menu"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setShowProfile(false)}
              />

              <div className="
                absolute right-0 top-14
                w-56 max-w-[calc(100vw-24px)]
                bg-[#FFFCF5] dark:bg-[#202923]
                border border-[#E8DDC9] dark:border-[#3D4A40]
                rounded-xl shadow-xl z-50 p-2
              ">

                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false)
                    navigate('/dashboard/profile')
                  }}
                  className="
                    flex items-center gap-3
                    w-full text-left px-3 py-3 rounded-lg text-sm
                    text-[#625E54] dark:text-[#E0E6DF]
                    hover:bg-[#F3EBDD] dark:hover:bg-[#35483A]
                  "
                >
                  <User size={18} />
                  My Profile
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfile(false)
                    navigate('/dashboard/settings')
                  }}
                  className="
                    flex items-center gap-3
                    w-full text-left px-3 py-3 rounded-lg text-sm
                    text-[#625E54] dark:text-[#E0E6DF]
                    hover:bg-[#F3EBDD] dark:hover:bg-[#35483A]
                  "
                >
                  <Settings size={18} />
                  Settings
                </button>

                <div className="
                  border-t border-[#E8DDC9] dark:border-[#3D4A40]
                  my-2
                " />

                <button
                  type="button"
                  onClick={handleLogout}
                  className="
                    flex items-center gap-3
                    w-full text-left px-3 py-3 rounded-lg text-sm
                    font-semibold
                    text-red-600 dark:text-red-400
                    hover:bg-red-50 dark:hover:bg-red-950/40
                  "
                >
                  <LogOut size={18} />
                  Logout
                </button>

              </div>

            </>

          )}

        </div>

      </div>

    </header>
  )
}

export default Navbar
