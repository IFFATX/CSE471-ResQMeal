import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  ShieldCheck,
  Users,
  FileText,
  Eye,
  CircleCheck,
  CircleX,
  CircleAlert,
  Search,
  Ban,
  LockOpen,
} from 'lucide-react'

import VerifiedBadge from '../../components/common/VerifiedBadge.jsx'
import { openDocument } from '../../utils/openDocument.js'

// Backend address (same as Login / Register)
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

const ROLES = ['donor', 'ngo', 'volunteer', 'admin']
const ROLE_LABEL = { donor: 'Donor', ngo: 'NGO', volunteer: 'Volunteer', admin: 'Admin' }

const cardStyle = `
  bg-[#FFFCF5] dark:bg-[#202923]
  border border-[#E8DDC9] dark:border-[#3D4A40]
  rounded-2xl shadow-sm
  transition-colors duration-300
`
const headingStyle = 'text-[#237A45] dark:text-[#A5D6A7]'
const descriptionStyle = 'text-[#7A756A] dark:text-[#A8B5A9]'
const inputStyle = `
  px-3 py-2 rounded-xl text-sm
  border border-[#DED3BF] dark:border-[#3D4A40]
  bg-white dark:bg-[#293A30]
  text-gray-700 dark:text-[#E0E6DF]
  placeholder:text-gray-400 dark:placeholder:text-[#A8B5A9]
  outline-none focus:ring-2 focus:ring-[#6B8F71]
`
const buttonBase = 'flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition disabled:opacity-60'

const STATUS_STYLE = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  approved: 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  not_submitted: 'bg-[#ECEAE6] text-[#5F5A52] dark:bg-[#293A30] dark:text-[#A8B5A9]',
}
const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', not_submitted: 'Not submitted' }

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
    : '--'

const Pill = ({ status }) => (
  <span className={`text-xs font-semibold px-3 py-1 rounded-full shrink-0 ${STATUS_STYLE[status]}`}>
    {STATUS_LABEL[status]}
  </span>
)

function AdminPanel() {

  const token = sessionStorage.getItem('token')
  const me = JSON.parse(sessionStorage.getItem('user') || 'null')
  const authHeaders = { Authorization: `Bearer ${token}` }

  const [tab, setTab] = useState('requests')
  const [notice, setNotice] = useState({ type: '', text: '' })

  // ---------- Verification requests ----------
  const [statusFilter, setStatusFilter] = useState('pending')
  const [requests, setRequests] = useState([])
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 })
  const [requestsLoading, setRequestsLoading] = useState(true)
  const [rejectingId, setRejectingId] = useState(null)
  const [reason, setReason] = useState('')
  const [busyId, setBusyId] = useState(null)

  // ---------- Users ----------
  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(true)
  const [roleFilter, setRoleFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [roleDrafts, setRoleDrafts] = useState({})

  const showNotice = (type, text) => {
    setNotice({ type, text })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const loadRequests = async (status = statusFilter) => {
    setRequestsLoading(true)
    try {
      const response = await fetch(`${API_URL}/api/admin/verifications?status=${status}`, { headers: authHeaders })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not load verification requests.')
      setRequests(data.requests || [])
      setCounts(data.counts || { pending: 0, approved: 0, rejected: 0 })
    } catch (err) {
      showNotice('error', err.message || 'Unable to connect to the server.')
    } finally {
      setRequestsLoading(false)
    }
  }

  const loadUsers = async (role = roleFilter, text = search) => {
    setUsersLoading(true)
    try {
      const params = new URLSearchParams({ role })
      if (text.trim()) params.set('search', text.trim())
      const response = await fetch(`${API_URL}/api/admin/users?${params}`, { headers: authHeaders })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not load users.')
      setUsers(data.users || [])
      setRoleDrafts({})
    } catch (err) {
      showNotice('error', err.message || 'Unable to connect to the server.')
    } finally {
      setUsersLoading(false)
    }
  }

  useEffect(() => {
    loadRequests('pending')
    loadUsers('all', '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sends a PATCH request and shows the result
  const sendPatch = async (url, body) => {
    const response = await fetch(`${API_URL}${url}`, {
      method: 'PATCH',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.message || 'Something went wrong.')
    return data
  }

  const emailText = (data) => (data.emailSent ? ' An email was sent to the user.' : ' (Email could not be sent.)')

  const handleApprove = async (request) => {
    setBusyId(request._id)
    try {
      const data = await sendPatch(`/api/admin/verifications/${request._id}/approve`)
      showNotice('success', data.message + '.' + emailText(data))
      await Promise.all([loadRequests(), loadUsers()])
    } catch (err) {
      showNotice('error', err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleReject = async (request) => {
    if (reason.trim().length < 5) {
      showNotice('error', 'Please write a reason (at least 5 characters).')
      return
    }
    setBusyId(request._id)
    try {
      const data = await sendPatch(`/api/admin/verifications/${request._id}/reject`, { reason: reason.trim() })
      showNotice('success', data.message + '.' + emailText(data))
      setRejectingId(null)
      setReason('')
      await Promise.all([loadRequests(), loadUsers()])
    } catch (err) {
      showNotice('error', err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleSaveRole = async (user) => {
    setBusyId(user._id)
    try {
      const data = await sendPatch(`/api/admin/users/${user._id}/role`, { role: roleDrafts[user._id] })
      showNotice('success', data.message + '.')
      await loadUsers()
    } catch (err) {
      showNotice('error', err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleAccess = async (user) => {
    setBusyId(user._id)
    try {
      const data = await sendPatch(`/api/admin/users/${user._id}/access`, { isBlocked: !user.isBlocked })
      showNotice('success', data.message + '.')
      await loadUsers()
    } catch (err) {
      showNotice('error', err.message)
    } finally {
      setBusyId(null)
    }
  }

  if (me?.role?.toLowerCase() !== 'admin') {
    return (
      <div className={`${cardStyle} p-8 sm:p-12 max-w-xl`}>
        <CircleAlert size={36} className="text-[#B7791F] mb-4" />
        <h2 className={`text-2xl font-bold ${headingStyle}`}>Admins only</h2>
        <p className={`mt-3 ${descriptionStyle}`}>Please log in with an admin account.</p>
        <Link to="/dashboard" className={`inline-block mt-6 font-semibold hover:underline ${headingStyle}`}>
          ← Back to Dashboard
        </Link>
      </div>
    )
  }

  const tabs = [
    { id: 'requests', label: 'Verification Requests', icon: ShieldCheck, count: counts.pending },
    { id: 'users', label: 'Users & Access', icon: Users },
  ]

  return (
    <div className="space-y-8">

      {/* =================================
          PAGE HEADING
      ================================= */}
      <section>
        <p className={`text-sm ${descriptionStyle}`}>My Workspace / Admin Panel</p>
        <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight mt-3 ${headingStyle}`}>
          Admin Panel
        </h1>
        <p className={`mt-3 max-w-2xl leading-relaxed ${descriptionStyle}`}>
          Review verification documents, approve or reject them, and manage user roles and access.
        </p>
      </section>

      {notice.text && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 p-4 rounded-xl text-sm ${
            notice.type === 'error'
              ? 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
              : 'bg-[#E8F0E8] dark:bg-[#35483A] text-[#237A45] dark:text-[#A5D6A7]'
          }`}
        >
          {notice.type === 'error' ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
          <span className="flex-1">{notice.text}</span>
          <button type="button" onClick={() => setNotice({ type: '', text: '' })} className="font-semibold hover:underline">
            Close
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`${buttonBase} ${
                active
                  ? 'bg-[#237A45] dark:bg-[#39834D] text-white'
                  : 'border border-[#DED3BF] dark:border-[#3D4A40] text-[#625E54] dark:text-[#E0E6DF] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30]'
              }`}
            >
              <Icon size={16} />
              {item.label}
              {item.count > 0 && (
                <span className={`ml-1 px-2 rounded-full text-xs ${active ? 'bg-white/20' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'}`}>
                  {item.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* =================================
          VERIFICATION REQUESTS
      ================================= */}
      {tab === 'requests' && (
        <section className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {['pending', 'approved', 'rejected', 'all'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status)
                  setRejectingId(null)
                  loadRequests(status)
                }}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition ${
                  statusFilter === status
                    ? 'bg-[#E8F0E8] dark:bg-[#35483A] text-[#237A45] dark:text-[#A5D6A7] ring-1 ring-[#237A45] dark:ring-[#A5D6A7]'
                    : 'text-[#625E54] dark:text-[#A8B5A9] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30]'
                }`}
              >
                {status === 'all' ? 'All' : `${STATUS_LABEL[status]} (${counts[status] || 0})`}
              </button>
            ))}
          </div>

          {requestsLoading && <p className={descriptionStyle}>Loading requests...</p>}

          {!requestsLoading && requests.length === 0 && (
            <div className={`${cardStyle} p-10 text-center`}>
              <ShieldCheck size={40} className="mx-auto text-[#A49A87]" />
              <h2 className={`text-lg font-bold mt-4 ${headingStyle}`}>No requests here</h2>
              <p className={`mt-2 ${descriptionStyle}`}>New verification requests from donors and NGOs will show up here.</p>
            </div>
          )}

          {!requestsLoading && requests.map((request) => (
            <article key={request._id} className={`${cardStyle} p-6`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-[#2B2A27] dark:text-[#E0E6DF]">
                      {request.user?.name || 'Deleted user'}
                    </h2>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#F3EBDD] dark:bg-[#293A30] text-[#625E54] dark:text-[#E0E6DF]">
                      {ROLE_LABEL[request.role] || request.role}
                    </span>
                    {request.user?.isApproved && <VerifiedBadge />}
                  </div>
                  <p className={`text-sm mt-1 ${descriptionStyle}`}>
                    {request.user?.email} · {request.user?.phone}
                  </p>
                </div>
                <Pill status={request.status} />
              </div>

              <div className="mt-4 grid sm:grid-cols-2 gap-2 text-sm text-[#625E54] dark:text-[#E0E6DF]">
                <p><span className="font-semibold">Document type:</span> {request.documentType}</p>
                <p><span className="font-semibold">Submitted:</span> {formatDate(request.updatedAt)}</p>
                {request.note && <p className="sm:col-span-2"><span className="font-semibold">Note:</span> {request.note}</p>}
                {request.status !== 'pending' && (
                  <p className="sm:col-span-2">
                    <span className="font-semibold">Reviewed:</span> {formatDate(request.reviewedAt)}
                    {request.reviewedBy?.name ? ` by ${request.reviewedBy.name}` : ''}
                  </p>
                )}
                {request.adminNote && (
                  <p className="sm:col-span-2 text-red-700 dark:text-red-300">
                    <span className="font-semibold">Reason:</span> {request.adminNote}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {request.documents.map((doc, index) => (
                  <button
                    key={doc.fileName}
                    type="button"
                    onClick={() => openDocument(request._id, index, token)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm border border-[#DED3BF] dark:border-[#3D4A40] text-[#2B2A27] dark:text-[#E0E6DF] hover:border-[#237A45] transition"
                  >
                    <FileText size={16} className={headingStyle} />
                    <span className="max-w-[200px] truncate">{doc.originalName}</span>
                    <Eye size={15} className={headingStyle} />
                  </button>
                ))}
              </div>

              {request.status === 'pending' && rejectingId !== request._id && (
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => handleApprove(request)}
                    disabled={busyId === request._id}
                    className={`${buttonBase} text-white bg-[#237A45] dark:bg-[#39834D] hover:bg-[#195D34] dark:hover:bg-[#4B9A5E]`}
                  >
                    <CircleCheck size={16} />
                    {busyId === request._id ? 'Approving...' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectingId(request._id)
                      setReason('')
                    }}
                    className={`${buttonBase} text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/40`}
                  >
                    <CircleX size={16} />
                    Reject
                  </button>
                </div>
              )}

              {rejectingId === request._id && (
                <div className="mt-5 p-4 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40">
                  <label htmlFor={`reason-${request._id}`} className="block text-sm font-semibold text-red-700 dark:text-red-300 mb-2">
                    Reason for rejection (sent to the user by email)
                  </label>
                  <textarea
                    id={`reason-${request._id}`}
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. The trade license image is not clear. Please upload a clearer copy."
                    className={`${inputStyle} w-full`}
                  />
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => handleReject(request)}
                      disabled={busyId === request._id}
                      className={`${buttonBase} text-white bg-red-600 hover:bg-red-700`}
                    >
                      <CircleX size={16} />
                      {busyId === request._id ? 'Rejecting...' : 'Confirm Reject'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectingId(null)}
                      className={`${buttonBase} text-[#625E54] dark:text-[#E0E6DF] border border-[#DED3BF] dark:border-[#3D4A40]`}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </section>
      )}

      {/* =================================
          USERS & ACCESS
      ================================= */}
      {tab === 'users' && (
        <section className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              loadUsers()
            }}
            className="flex flex-wrap gap-3"
          >
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A49A87]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email"
                className={`${inputStyle} pl-9 w-64`}
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value)
                loadUsers(e.target.value, search)
              }}
              className={inputStyle}
              aria-label="Filter by role"
            >
              <option value="all">All roles</option>
              {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
            </select>
            <button type="submit" className={`${buttonBase} text-white bg-[#237A45] dark:bg-[#39834D]`}>
              <Search size={16} /> Search
            </button>
          </form>

          {usersLoading && <p className={descriptionStyle}>Loading users...</p>}

          {!usersLoading && (
            <div className={`${cardStyle} overflow-x-auto`}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-[#A49A87] dark:text-[#758579] border-b border-[#E8DDC9] dark:border-[#3D4A40]">
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Verification</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DDC9] dark:divide-[#3D4A40]">
                  {users.length === 0 && (
                    <tr><td colSpan={4} className={`px-5 py-8 text-center ${descriptionStyle}`}>No users found.</td></tr>
                  )}
                  {users.map((user) => {
                    const isMe = String(user._id) === String(me?.id)
                    const draft = roleDrafts[user._id] ?? user.role
                    const busy = busyId === user._id

                    return (
                      <tr key={user._id} className="align-middle">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#2B2A27] dark:text-[#E0E6DF]">{user.name}</span>
                            {user.isApproved && <VerifiedBadge />}
                            {isMe && <span className={`text-xs ${descriptionStyle}`}>(you)</span>}
                          </div>
                          <p className={`text-xs mt-0.5 ${descriptionStyle}`}>{user.email}</p>
                        </td>
                        <td className="px-5 py-4">
                          {['donor', 'ngo'].includes(user.role) ? <Pill status={user.verificationStatus} /> : <span className={descriptionStyle}>—</span>}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <select
                              value={draft}
                              disabled={isMe || busy}
                              onChange={(e) => setRoleDrafts((d) => ({ ...d, [user._id]: e.target.value }))}
                              className={inputStyle}
                              aria-label={`Role of ${user.name}`}
                            >
                              {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
                            </select>
                            {draft !== user.role && (
                              <button
                                type="button"
                                onClick={() => handleSaveRole(user)}
                                disabled={busy}
                                className={`${buttonBase} text-white bg-[#237A45] dark:bg-[#39834D] px-3`}
                              >
                                Save
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          {user.role === 'admin' ? (
                            <span className={descriptionStyle}>Admin</span>
                          ) : (
                            <div className="flex items-center gap-3">
                              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                                user.isBlocked
                                  ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                                  : 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]'
                              }`}>
                                {user.isBlocked ? 'Blocked' : 'Active'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAccess(user)}
                                disabled={busy}
                                className={`flex items-center gap-1 text-sm font-semibold hover:underline disabled:opacity-60 ${
                                  user.isBlocked ? headingStyle : 'text-red-600 dark:text-red-300'
                                }`}
                              >
                                {user.isBlocked ? <LockOpen size={15} /> : <Ban size={15} />}
                                {user.isBlocked ? 'Unblock' : 'Block'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  )
}

export default AdminPanel
