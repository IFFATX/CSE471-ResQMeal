
import { Routes, Route, Link } from 'react-router-dom'

// Authentication Pages
import Login from './pages/Login'
import Register from './pages/Register'

// Landing Page
import Home from './components/landing/Home'

// Dashboard Components
import DashboardLayout from './components/dashboard/DashboardLayout'
import CommonDashboard from './pages/dashboard/CommonDashboard.jsx'
import NgoDashboard from './pages/ngo/NgoDashboard.jsx'
import NgoProfile from './pages/ngo/NgoProfile.jsx'
import NearbyMap from './pages/map/NearbyMap.jsx'


// ======================================
// COMING SOON PAGE
// ======================================

function ComingSoon() {
  return (
    <div className="
      min-h-[60vh]
      bg-[#F3EBDD] dark:bg-[#171D19]
      transition-colors duration-300
    ">

      <div className="
        bg-[#FFFCF5] dark:bg-[#202923]
        border border-[#E8DDC9] dark:border-[#3D4A40]
        rounded-2xl p-8 sm:p-12
        shadow-sm
        transition-colors duration-300
      ">

        <div className="text-4xl mb-5">
          🚧
        </div>

        <h2 className="
          text-2xl sm:text-3xl font-bold
          text-[#237A45] dark:text-[#A5D6A7]
        ">
          Coming Soon
        </h2>

        <p className="
          text-[#7A756A] dark:text-[#A8B5A9]
          mt-4 leading-relaxed
        ">
          This feature will be developed as part of the ResQMeal modules.
        </p>

        <Link
          to="/dashboard"
          className="
            inline-block mt-6
            font-semibold
            text-[#237A45] dark:text-[#A5D6A7]
            hover:underline
          "
        >
          ← Back to Dashboard
        </Link>

      </div>

    </div>
  )
}


function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem('user') || 'null')
  } catch {
    return null
  }
}

function RoleProfileRoute() {
  const user = getStoredUser()
  if (user?.role === 'ngo') {
    return <NgoProfile />
  }
  return <ComingSoon />
}

function RoleWorkspaceRoute() {
  const user = getStoredUser()
  if (user?.role === 'ngo') {
    return <NgoDashboard />
  }
  return <ComingSoon />
}

// ======================================
// APPLICATION ROUTES
// ======================================

function App() {
  return (
    <Routes>

      {/* Public Pages */}

      <Route
        path="/"
        element={<Home />}
      />

      <Route
        path="/login"
        element={<Login />}
      />

      <Route
        path="/register"
        element={<Register />}
      />


      {/* Common Dashboard */}

      <Route
        path="/dashboard"
        element={<DashboardLayout />}
      >

        {/* Main Dashboard */}
        <Route
          index
          element={<CommonDashboard />}
        />

        {/* Dashboard Navigation Pages */}
        <Route path="food" element={<ComingSoon />} />

        <Route path="map" element={<NearbyMap />} />

        <Route path="how-it-works" element={<ComingSoon />} />

        <Route path="impact" element={<ComingSoon />} />

        <Route path="my-workspace" element={<RoleWorkspaceRoute />} />

        <Route path="profile" element={<RoleProfileRoute />} />

        <Route path="notifications" element={<ComingSoon />} />

        <Route path="settings" element={<ComingSoon />} />

      </Route>

    </Routes>
  )
}

export default App
