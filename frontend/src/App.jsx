import { Routes, Route, Link } from "react-router-dom";
///member 4
import Deliveries from "./pages/delivery/Deliveries.jsx";

// Authentication Pages
import Login from "./pages/Login";
import Register from "./pages/Register";

// Landing Page
import Home from "./components/landing/Home";

// Dashboard Components
import DashboardLayout from "./components/dashboard/DashboardLayout";
import CommonDashboard from "./pages/dashboard/CommonDashboard.jsx";
import NgoDashboard from "./pages/ngo/NgoDashboard.jsx";
import NgoProfile from "./pages/ngo/NgoProfile.jsx";
import NearbyMap from "./pages/map/NearbyMap.jsx";
import VolunteerDashboard from "./pages/volunteer/VolunteerDashboard";
import DonorDashboard from "./pages/donor/DonorDashboard";
import VolunteerSetup from "./pages/VolunteerSetup";
import FoodClaims from "./pages/FoodClaims";

// Member 1 Pages (Module 1: food listing, Module 2: verification and admin)
import PostFood from "./pages/donor/PostFood.jsx";
import MyListings from "./pages/donor/MyListings.jsx";
import Verification from "./pages/verification/Verification.jsx";
import AdminPanel from "./pages/admin/AdminPanel.jsx";
import ImpactDashboard from "./pages/impact/ImpactDashboard.jsx";
import NotificationsPage from "./pages/notifications/NotificationsPage.jsx";

// ======================================
// ROLE-BASED WORKSPACE ROUTER
// ======================================

function RoleWorkspace() {
  const user = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();

  if (user?.role === "volunteer") {
    return <VolunteerDashboard />;
  }
  if (user?.role === "donor") {
    return <DonorDashboard />;
  }
  if (user?.role === "ngo") {
    return <NgoDashboard />;
  }
  if (user?.role === "admin") {
    return <AdminPanel />;
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl p-6 sm:p-8 shadow-sm">
        <h2 className="text-2xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
          Choose a Workspace
        </h2>
        <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9] mt-1">
          Select a role workspace to test Member-3 features.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          <Link
            to="/dashboard/profile"
            className="p-5 rounded-xl border border-[#E8DDC9] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] hover:border-[#237A45] transition"
          >
            <h3 className="font-bold text-[#1A3C2E] dark:text-[#E0E6DF]">
              Volunteer Profile Setup →
            </h3>
            <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9] mt-1">
              Service area, vehicle type (Cycle, Bike, Van), and availability
              toggle.
            </p>
          </Link>
          <Link
            to="/dashboard/food"
            className="p-5 rounded-xl border border-[#E8DDC9] dark:border-[#3D4A40] bg-white dark:bg-[#293A30] hover:border-[#237A45] transition"
          >
            <h3 className="font-bold text-[#1A3C2E] dark:text-[#E0E6DF]">
              NGO Food Claims &amp; Donor Review →
            </h3>
            <p className="text-xs text-[#7A756A] dark:text-[#A8B5A9] mt-1">
              Claim available food, confirm/reject as Donor, and cancel active
              claims.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}

// COMING SOON PAGE
// ======================================

function ComingSoon() {
  return (
    <div className="min-h-[60vh] bg-[#F3EBDD] dark:bg-[#171D19] transition-colors duration-300">
      <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl p-8 sm:p-12 shadow-sm transition-colors duration-300">
        <div className="text-4xl mb-5">🚧</div>

        <h2 className="text-2xl sm:text-3xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
          Coming Soon
        </h2>

        <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-4 leading-relaxed">
          This feature will be developed as part of the ResQMeal modules.
        </p>

        <Link
          to="/dashboard"
          className="inline-block mt-6 font-semibold text-[#237A45] dark:text-[#A5D6A7] hover:underline"
        >
          ← Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function RoleProfileRoute() {
  const user = getStoredUser();
  if (user?.role === "ngo") {
    return <NgoProfile />;
  }
  if (user?.role === "volunteer") {
    return <VolunteerDashboard />;
  }
  if (user?.role === "donor") {
    return <DonorDashboard />;
  }
  return <ComingSoon />;
}

// ======================================
// APPLICATION ROUTES
// ======================================

function App() {
  return (
    <Routes>
      {/* Public Pages */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Direct Member-3 Aliases */}
      <Route path="/volunteer/setup" element={<VolunteerSetup />} />
      <Route path="/claims" element={<FoodClaims />} />

      {/* Common Dashboard */}
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<CommonDashboard />} />
        <Route path="food" element={<FoodClaims embedded />} />
        <Route path="map" element={<NearbyMap />} />
        <Route path="how-it-works" element={<ComingSoon />} />
        <Route path="impact" element={<ImpactDashboard />} />
        <Route path="my-workspace" element={<RoleWorkspace />} />
        <Route path="deliveries" element={<Deliveries />} />
        <Route path="profile" element={<RoleProfileRoute />} />

        {/* Member 1: Post Food, My Listings (Module 1), Verification (Module 2) */}
        <Route path="post-food" element={<PostFood />} />
        <Route path="my-listings" element={<MyListings />} />
        <Route path="verification" element={<Verification />} />

        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<ComingSoon />} />
      </Route>
    </Routes>
  );
}

export default App;
