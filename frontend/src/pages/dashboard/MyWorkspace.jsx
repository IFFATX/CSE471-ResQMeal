import { Link, Navigate } from 'react-router-dom'
import { BriefcaseBusiness, ShieldCheck, ArrowRight } from 'lucide-react'

// Role dashboards
// To add yours: import it here and add one line in "dashboards" below.
import DonorDashboard from '../donor/DonorDashboard.jsx'
import AdminPanel from '../admin/AdminPanel.jsx'

const dashboards = {
  donor: DonorDashboard,
  admin: AdminPanel,
  // ngo: NgoDashboard,
  // volunteer: VolunteerDashboard,
}

// "My Workspace" opens the logged-in user's own role dashboard
function MyWorkspace() {

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')
  const role = user?.role?.toLowerCase()

  if (!token || !user) {
    return <Navigate to="/login" replace />
  }

  const RoleDashboard = dashboards[role]

  if (RoleDashboard) {
    return <RoleDashboard />
  }

  const roleLabel = role === 'ngo' ? 'NGO' : role ? role[0].toUpperCase() + role.slice(1) : 'Role'

  // Role dashboard not built yet
  return (
    <div className="space-y-6">
      <div className="
        bg-[#FFFCF5] dark:bg-[#202923]
        border border-[#E8DDC9] dark:border-[#3D4A40]
        rounded-2xl p-8 sm:p-12 shadow-sm
        transition-colors duration-300
      ">
        <BriefcaseBusiness size={36} className="text-[#237A45] dark:text-[#A5D6A7] mb-5" />

        <h2 className="text-2xl sm:text-3xl font-bold text-[#237A45] dark:text-[#A5D6A7]">
          Your workspace is coming soon
        </h2>

        <p className="text-[#7A756A] dark:text-[#A8B5A9] mt-4 leading-relaxed">
          The {roleLabel} dashboard will be developed as part of the ResQMeal modules.
        </p>

        <Link
          to="/dashboard"
          className="inline-block mt-6 font-semibold text-[#237A45] dark:text-[#A5D6A7] hover:underline"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {/* NGOs can already verify their account (Module 2) */}
      {role === 'ngo' && (
        <Link
          to="/dashboard/verification"
          className="
            group flex items-center gap-5 p-6 rounded-2xl shadow-sm
            bg-[#FFFCF5] dark:bg-[#202923]
            border border-[#E8DDC9] dark:border-[#3D4A40]
            hover:border-[#237A45] dark:hover:border-[#A5D6A7] transition
          "
        >
          <div className="p-3 rounded-xl bg-[#E8F0E8] dark:bg-[#35483A] text-[#237A45] dark:text-[#A5D6A7]">
            <ShieldCheck size={28} />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-[#237A45] dark:text-[#A5D6A7]">Verify your NGO</h3>
            <p className="text-sm mt-1 text-[#7A756A] dark:text-[#A8B5A9]">
              Upload your registration documents to get the verified badge.
            </p>
          </div>
          <ArrowRight size={20} className="text-[#237A45] dark:text-[#A5D6A7] transition group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  )
}

export default MyWorkspace
