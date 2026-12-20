import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  ShieldCheck,
  Clock,
  CircleX,
  CircleAlert,
  CircleCheck,
  FileText,
  Upload,
  X,
  Eye,
} from 'lucide-react'

import VerifiedBadge from '../../components/common/VerifiedBadge.jsx'
import { openDocument } from '../../utils/openDocument.js'

// Backend address (same as Login / Register)
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

const MAX_FILES = 3
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB
const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png']

// Suggested documents for each role
const DOCUMENT_OPTIONS = {
  donor: ['Trade License', 'National ID', 'Food Safety Certificate', 'Other'],
  ngo: ['NGO Registration Certificate', 'National ID', 'Other'],
}

const cardStyle = `
  bg-[#FFFCF5] dark:bg-[#202923]
  border border-[#E8DDC9] dark:border-[#3D4A40]
  rounded-2xl shadow-sm
  transition-colors duration-300
`
const headingStyle = 'text-[#237A45] dark:text-[#A5D6A7]'
const descriptionStyle = 'text-[#7A756A] dark:text-[#A8B5A9]'
const labelStyle = 'block text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF] mb-2'
const inputStyle = `
  w-full px-4 py-3 rounded-xl
  border border-[#DED3BF] dark:border-[#3D4A40]
  bg-white dark:bg-[#293A30]
  text-gray-700 dark:text-[#E0E6DF]
  placeholder:text-gray-400 dark:placeholder:text-[#A8B5A9]
  outline-none focus:ring-2 focus:ring-[#6B8F71]
`

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : '--'

const formatSize = (bytes) =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

// How each status looks
const STATUS_INFO = {
  not_submitted: {
    icon: ShieldCheck,
    title: 'Not verified yet',
    text: 'Upload a document so an admin can verify your account and give you the verified badge.',
    style: 'bg-[#F3EBDD] dark:bg-[#293A30] text-[#625E54] dark:text-[#E0E6DF]',
  },
  pending: {
    icon: Clock,
    title: 'Waiting for admin review',
    text: 'Your documents were sent. You will get an email when an admin approves or rejects them.',
    style: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200',
  },
  approved: {
    icon: CircleCheck,
    title: 'Your account is verified',
    text: 'An admin approved your documents. The verified badge is now shown on your account.',
    style: 'bg-[#E8F0E8] dark:bg-[#35483A] text-[#237A45] dark:text-[#A5D6A7]',
  },
  rejected: {
    icon: CircleX,
    title: 'Verification was not approved',
    text: 'Please read the reason below and upload new documents.',
    style: 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300',
  },
}

function Verification() {

  const navigate = useNavigate()

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')
  const role = user?.role?.toLowerCase()
  const canVerify = role === 'donor' || role === 'ngo'

  const [info, setInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [documentType, setDocumentType] = useState('')
  const [note, setNote] = useState('')
  const [files, setFiles] = useState([])
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadStatus = async () => {
    try {
      const response = await fetch(`${API_URL}/api/verification/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not load your verification status.')
      }
      setInfo(data)
    } catch (err) {
      setLoadError(err.message || 'Unable to connect to the server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true })
      return
    }
    if (!canVerify) {
      setLoading(false)
      return
    }
    loadStatus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleFiles = (event) => {
    const picked = Array.from(event.target.files || [])
    event.target.value = ''
    setFormError('')

    const wrongType = picked.find((file) => !ALLOWED_TYPES.includes(file.type))
    if (wrongType) {
      setFormError(`"${wrongType.name}" is not a PDF, JPG or PNG file.`)
      return
    }
    const tooBig = picked.find((file) => file.size > MAX_FILE_SIZE)
    if (tooBig) {
      setFormError(`"${tooBig.name}" is bigger than 5 MB.`)
      return
    }
    if (files.length + picked.length > MAX_FILES) {
      setFormError(`You can upload up to ${MAX_FILES} files.`)
      return
    }
    setFiles((current) => [...current, ...picked])
  }

  const removeFile = (index) => {
    setFiles((current) => current.filter((_, i) => i !== index))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    setSuccess('')

    if (!documentType) {
      setFormError('Please choose the document type.')
      return
    }
    if (files.length === 0) {
      setFormError('Please upload at least one document.')
      return
    }

    const formData = new FormData()
    formData.append('documentType', documentType)
    formData.append('note', note.trim())
    files.forEach((file) => formData.append('documents', file))

    setSubmitting(true)
    try {
      const response = await fetch(`${API_URL}/api/verification`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Could not submit your documents.')
      }

      setSuccess(data.message)
      setDocumentType('')
      setNote('')
      setFiles([])
      await loadStatus()
    } catch (err) {
      setFormError(err.message || 'Unable to connect to the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // Only donors and NGOs verify their accounts
  if (!canVerify) {
    return (
      <div className={`${cardStyle} p-8 sm:p-12 max-w-xl`}>
        <CircleAlert size={36} className="text-[#B7791F] mb-4" />
        <h2 className={`text-2xl font-bold ${headingStyle}`}>For donors and NGOs</h2>
        <p className={`mt-3 ${descriptionStyle}`}>
          Only donor and NGO accounts upload verification documents.
        </p>
        <Link to="/dashboard" className={`inline-block mt-6 font-semibold hover:underline ${headingStyle}`}>
          ← Back to Dashboard
        </Link>
      </div>
    )
  }

  const status = info?.isApproved ? 'approved' : info?.status || 'not_submitted'
  const statusInfo = STATUS_INFO[status] || STATUS_INFO.not_submitted
  const StatusIcon = statusInfo.icon
  const request = info?.verification
  const showForm = status === 'not_submitted' || status === 'rejected'

  return (
    <div className="space-y-8 max-w-4xl">

      {/* =================================
          PAGE HEADING
      ================================= */}
      <section>
        <p className={`text-sm ${descriptionStyle}`}>My Workspace / Verification</p>
        <div className="flex flex-wrap items-center gap-3 mt-3">
          <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${headingStyle}`}>
            Account Verification
          </h1>
          {status === 'approved' && <VerifiedBadge size="lg" />}
        </div>
        <p className={`mt-3 max-w-2xl leading-relaxed ${descriptionStyle}`}>
          Verified {role === 'ngo' ? 'NGOs' : 'donors'} get a badge, so others know the account is real and trusted.
        </p>
      </section>

      {loading && <p className={descriptionStyle}>Loading your verification status...</p>}

      {!loading && loadError && (
        <div role="alert" className="p-4 rounded-xl text-sm bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
          {loadError}
        </div>
      )}

      {!loading && !loadError && (
        <>
          {/* =================================
              STATUS
          ================================= */}
          <section className={`${cardStyle} p-6`}>
            <div className={`flex items-start gap-4 p-4 rounded-xl ${statusInfo.style}`}>
              <StatusIcon size={26} className="shrink-0 mt-0.5" />
              <div>
                <h2 className="text-lg font-bold">{statusInfo.title}</h2>
                <p className="text-sm mt-1 opacity-90">{statusInfo.text}</p>
                {status === 'rejected' && request?.adminNote && (
                  <p className="text-sm mt-3">
                    <span className="font-semibold">Reason: </span>
                    {request.adminNote}
                  </p>
                )}
              </div>
            </div>

            {request && (
              <div className="mt-5 grid sm:grid-cols-2 gap-4 text-sm text-[#625E54] dark:text-[#E0E6DF]">
                <p><span className="font-semibold">Document type:</span> {request.documentType}</p>
                <p><span className="font-semibold">Submitted:</span> {formatDate(request.updatedAt)}</p>
                {request.reviewedAt && (
                  <p><span className="font-semibold">Reviewed:</span> {formatDate(request.reviewedAt)}</p>
                )}
                {request.note && (
                  <p className="sm:col-span-2"><span className="font-semibold">Your note:</span> {request.note}</p>
                )}
              </div>
            )}

            {request?.documents?.length > 0 && (
              <div className="mt-5 space-y-2">
                <p className={labelStyle}>Your documents</p>
                {request.documents.map((doc, index) => (
                  <div
                    key={doc.fileName}
                    className="flex items-center gap-3 p-3 rounded-xl border border-[#E8DDC9] dark:border-[#3D4A40]"
                  >
                    <FileText size={20} className={headingStyle} />
                    <span className="flex-1 min-w-0 truncate text-sm text-[#2B2A27] dark:text-[#E0E6DF]">
                      {doc.originalName}
                    </span>
                    <span className={`text-xs ${descriptionStyle}`}>{formatSize(doc.size)}</span>
                    <button
                      type="button"
                      onClick={() => openDocument(request._id, index, token)}
                      className={`flex items-center gap-1 text-sm font-semibold hover:underline ${headingStyle}`}
                    >
                      <Eye size={15} /> View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {success && (
            <div role="status" className="flex items-center gap-2 p-4 rounded-xl text-sm bg-[#E8F0E8] dark:bg-[#35483A] text-[#237A45] dark:text-[#A5D6A7]">
              <CircleCheck size={18} /> {success}
            </div>
          )}

          {/* =================================
              UPLOAD FORM
          ================================= */}
          {showForm && (
            <section className={`${cardStyle} p-6 sm:p-8`}>
              <h2 className={`text-xl font-bold ${headingStyle}`}>
                {status === 'rejected' ? 'Upload new documents' : 'Upload verification documents'}
              </h2>
              <p className={`text-sm mt-1 ${descriptionStyle}`}>
                PDF, JPG or PNG · up to {MAX_FILES} files · max 5 MB each
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>

                <div>
                  <label htmlFor="documentType" className={labelStyle}>Document type *</label>
                  <select
                    id="documentType"
                    value={documentType}
                    onChange={(e) => setDocumentType(e.target.value)}
                    className={inputStyle}
                  >
                    <option value="">Choose a document</option>
                    {(DOCUMENT_OPTIONS[role] || []).map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className={labelStyle}>Files *</span>
                  <label
                    htmlFor="documents"
                    className="
                      flex flex-col items-center justify-center gap-2 p-6 rounded-xl cursor-pointer text-center
                      border-2 border-dashed border-[#DED3BF] dark:border-[#3D4A40]
                      hover:border-[#6B8F71] transition
                    "
                  >
                    <Upload size={26} className={headingStyle} />
                    <span className="text-sm font-semibold text-[#625E54] dark:text-[#E0E6DF]">Click to choose files</span>
                    <span className={`text-xs ${descriptionStyle}`}>{files.length}/{MAX_FILES} selected</span>
                  </label>
                  <input
                    id="documents"
                    type="file"
                    multiple
                    accept="application/pdf,image/jpeg,image/png"
                    onChange={handleFiles}
                    className="sr-only"
                  />

                  {files.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {files.map((file, index) => (
                        <div
                          key={`${file.name}-${index}`}
                          className="flex items-center gap-3 p-3 rounded-xl bg-[#F3EBDD] dark:bg-[#293A30]"
                        >
                          <FileText size={18} className={headingStyle} />
                          <span className="flex-1 min-w-0 truncate text-sm text-[#2B2A27] dark:text-[#E0E6DF]">{file.name}</span>
                          <span className={`text-xs ${descriptionStyle}`}>{formatSize(file.size)}</span>
                          <button
                            type="button"
                            onClick={() => removeFile(index)}
                            aria-label={`Remove ${file.name}`}
                            className="p-1 rounded-lg text-[#7A756A] hover:text-red-600 transition"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="note" className={labelStyle}>Note for the admin (optional)</label>
                  <textarea
                    id="note"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Trade license of Green Leaf Restaurant, Dhanmondi"
                    className={inputStyle}
                  />
                </div>

                {formError && (
                  <div role="alert" className="flex items-center gap-2 p-4 rounded-xl text-sm bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                    <CircleAlert size={18} className="shrink-0" /> {formError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="
                    flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white
                    bg-[#237A45] dark:bg-[#39834D]
                    hover:bg-[#195D34] dark:hover:bg-[#4B9A5E]
                    disabled:opacity-60 transition
                  "
                >
                  <ShieldCheck size={18} />
                  {submitting ? 'Submitting...' : 'Submit for Verification'}
                </button>
              </form>
            </section>
          )}
        </>
      )}
    </div>
  )
}

export default Verification
