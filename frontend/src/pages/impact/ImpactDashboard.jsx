import { useEffect, useState } from 'react'

import {
  Utensils,
  Scale,
  Leaf,
  Users,
  TrendingUp,
  Trophy,
  Award,
  HandHeart,
  Bike,
  Lock,
  CircleCheck,
  FileText,
  Download,
  Mail,
  Send,
} from 'lucide-react'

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

// Colour of each leaderboard badge
const RANK_BADGE = {
  Gold: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  Silver: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  Bronze: 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-200',
  'Rising Star': 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]',
}

const formatNumber = (value) => Number(value || 0).toLocaleString('en-US')

// Reads JSON from the backend and throws a readable error if it fails
const getJson = async (path, token) => {
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || 'Could not load impact data.')
  return data
}

// Downloads a PDF from the backend (needs the login token)
const downloadPdf = async (path, token, fileName) => {
  const response = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.message || 'Could not download the PDF.')
  }
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

// Sends a POST request and returns the JSON answer
const postJson = async (path, token, body) => {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || 'Something went wrong.')
  return data
}

// The last 6 months as "2026-12" values with readable labels (newest first)
const recentMonths = () => {
  const now = new Date()
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    return {
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleString('en-GB', { month: 'long', year: 'numeric' }) + (i === 0 ? ' (so far)' : ''),
    }
  })
}

// ======================================
// DONATION TRENDS CHART (bar chart drawn with SVG)
// ======================================
function TrendChart({ trends }) {
  const width = 640
  const height = 260
  const left = 44
  const right = 16
  const top = 24
  const bottom = 40
  const chartWidth = width - left - right
  const chartHeight = height - top - bottom

  const maxValue = Math.max(...trends.map((t) => t.mealsDonated), 0)
  // Round the top of the scale up to a tidy number
  const step = maxValue <= 50 ? 10 : maxValue <= 200 ? 50 : maxValue <= 1000 ? 200 : 1000
  const scaleMax = Math.max(step, Math.ceil(maxValue / step) * step)
  const ticks = Array.from({ length: Math.round(scaleMax / step) + 1 }, (_, i) => i * step)

  const slot = chartWidth / trends.length
  const barWidth = Math.min(48, slot * 0.6)
  const y = (value) => top + chartHeight - (value / scaleMax) * chartHeight

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Meals donated per month">
      {/* Grid lines and scale */}
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={left}
            x2={width - right}
            y1={y(tick)}
            y2={y(tick)}
            className="stroke-[#E8DDC9] dark:stroke-[#3D4A40]"
            strokeWidth="1"
          />
          <text x={left - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" className="fill-[#7A756A] dark:fill-[#A8B5A9]">
            {tick}
          </text>
        </g>
      ))}

      {/* Bars */}
      {trends.map((t, i) => {
        const x = left + i * slot + (slot - barWidth) / 2
        const barTop = y(t.mealsDonated)
        const isCurrent = i === trends.length - 1

        return (
          <g key={`${t.month}-${t.year}`}>
            <title>{`${t.month} ${t.year}: ${t.mealsDonated} meals from ${t.listings} listing(s)`}</title>
            <rect
              x={x}
              y={barTop}
              width={barWidth}
              height={Math.max(0, top + chartHeight - barTop)}
              rx="6"
              className={isCurrent ? 'fill-[#237A45] dark:fill-[#6FBF85]' : 'fill-[#9CC7A8] dark:fill-[#3E6B4C]'}
            />
            {t.mealsDonated > 0 && (
              <text
                x={x + barWidth / 2}
                y={barTop - 6}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                className="fill-[#2B2A27] dark:fill-[#E0E6DF]"
              >
                {t.mealsDonated}
              </text>
            )}
            <text
              x={x + barWidth / 2}
              y={height - bottom + 18}
              textAnchor="middle"
              fontSize="12"
              className="fill-[#625E54] dark:fill-[#A8B5A9]"
            >
              {t.month}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

// ======================================
// LEADERBOARD LIST
// ======================================
function Leaderboard({ title, icon: Icon, rows, unit, emptyText }) {
  return (
    <div className={`${cardStyle} p-6`}>
      <div className="flex items-center gap-2 mb-4">
        <Icon size={20} className={headingStyle} />
        <h3 className={`text-lg font-bold ${headingStyle}`}>{title}</h3>
      </div>

      {rows.length === 0 && <p className={`text-sm ${descriptionStyle}`}>{emptyText}</p>}

      <ol className="space-y-3">
        {rows.map((row) => (
          <li key={String(row.userId)} className="flex items-center gap-3">
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-extrabold shrink-0 ${RANK_BADGE[row.badge]}`}
            >
              {row.rank}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[#2B2A27] dark:text-[#E0E6DF] truncate">{row.name}</p>
              <p className={`text-xs ${descriptionStyle}`}>
                {formatNumber(unit === 'meals' ? row.mealsDonated : row.deliveries)} {unit}
              </p>
            </div>
            <span className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${RANK_BADGE[row.badge]}`}>
              <Award size={13} />
              {row.badge}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

// ======================================
// IMPACT DASHBOARD PAGE
// ======================================
function ImpactDashboard() {

  const token = sessionStorage.getItem('token')
  const user = JSON.parse(sessionStorage.getItem('user') || 'null')
  const role = user?.role?.toLowerCase()
  const hasBadges = token && (role === 'donor' || role === 'volunteer')

  const [months, setMonths] = useState(6)
  const [overview, setOverview] = useState(null)
  const [trends, setTrends] = useState([])
  const [donors, setDonors] = useState([])
  const [volunteers, setVolunteers] = useState([])
  const [myBadges, setMyBadges] = useState(null) // milestones + certificates (Module 3b)
  const [reportMonth, setReportMonth] = useState(recentMonths()[1].value) // last month
  const [reportBusy, setReportBusy] = useState('')
  const [reportNotice, setReportNotice] = useState({ type: '', text: '' })
  const [certificateError, setCertificateError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Overview, leaderboards and my badges (loaded once)
  useEffect(() => {
    const load = async () => {
      try {
        const [overviewData, donorData, volunteerData] = await Promise.all([
          getJson('/api/impact/overview'),
          getJson('/api/impact/leaderboard?type=donor&limit=5'),
          getJson('/api/impact/leaderboard?type=volunteer&limit=5'),
        ])
        setOverview(overviewData)
        setDonors(donorData.leaderboard || [])
        setVolunteers(volunteerData.leaderboard || [])

        if (hasBadges) {
          setMyBadges(await getJson('/api/reports/certificates', token))
        }
      } catch (err) {
        setError(err.message || 'Unable to connect to the server. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [token, hasBadges])

  // Donation trends (loaded again when the month range changes)
  useEffect(() => {
    getJson(`/api/impact/trends?months=${months}`)
      .then((data) => setTrends(data.trends || []))
      .catch(() => setTrends([]))
  }, [months])

  // ---------- Monthly report (Module 3b) ----------
  const runReportAction = async (action) => {
    setReportBusy(action)
    setReportNotice({ type: '', text: '' })
    try {
      if (action === 'download') {
        await downloadPdf(`/api/reports/monthly?month=${reportMonth}`, token, `ResQMeal-Impact-Report-${reportMonth}.pdf`)
        setReportNotice({ type: 'success', text: 'Your report was downloaded.' })
      } else if (action === 'email') {
        const data = await postJson('/api/reports/monthly/email', token, { month: reportMonth })
        setReportNotice({ type: 'success', text: data.message })
      } else if (action === 'send-all') {
        const data = await postJson('/api/reports/monthly/send-all', token, { month: reportMonth })
        setReportNotice({ type: 'success', text: data.message })
      }
    } catch (err) {
      setReportNotice({ type: 'error', text: err.message })
    } finally {
      setReportBusy('')
    }
  }

  const downloadCertificate = async (badge) => {
    setCertificateError('')
    try {
      await downloadPdf(`/api/reports/certificates/${badge.id}`, token, `ResQMeal-Certificate-${badge.id}.pdf`)
    } catch (err) {
      setCertificateError(err.message)
    }
  }

  const statistics = overview
    ? [
        {
          title: 'Meals Saved',
          value: formatNumber(overview.mealsSaved),
          icon: Utensils,
          color: 'bg-green-100 dark:bg-green-950/40',
          iconColor: 'text-green-600 dark:text-green-400',
          description: `${formatNumber(overview.completedDeliveries)} completed deliveries`,
        },
        {
          title: 'Food Rescued',
          value: `${formatNumber(overview.foodRescuedKg)} kg`,
          icon: Scale,
          color: 'bg-orange-100 dark:bg-orange-950/40',
          iconColor: 'text-orange-600 dark:text-orange-400',
          description: `About ${overview.assumptions?.kgPerMeal} kg per meal`,
        },
        {
          title: 'CO₂ Avoided',
          value: `${formatNumber(overview.co2AvoidedKg)} kg`,
          icon: Leaf,
          color: 'bg-emerald-100 dark:bg-emerald-950/40',
          iconColor: 'text-emerald-600 dark:text-emerald-400',
          description: 'Estimated emissions saved',
        },
        {
          title: 'Community Members',
          value: formatNumber(overview.activeMembers),
          icon: Users,
          color: 'bg-blue-100 dark:bg-blue-950/40',
          iconColor: 'text-blue-600 dark:text-blue-400',
          description: `${formatNumber(overview.totalMealsDonated)} meals posted in total`,
        },
      ]
    : []

  const totalInRange = trends.reduce((sum, t) => sum + t.mealsDonated, 0)

  return (
    <div className="space-y-8">

      {/* =================================
          PAGE HEADING
      ================================= */}
      <section>
        <p className={`text-sm ${descriptionStyle}`}>Community Impact</p>
        <div className="flex items-center gap-3 mt-3">
          <h1 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${headingStyle}`}>
            Impact Dashboard
          </h1>
          <HandHeart size={30} className="text-[#237A45] dark:text-[#A5D6A7] shrink-0" />
        </div>
        <p className={`mt-3 max-w-2xl leading-relaxed ${descriptionStyle}`}>
          How much food our community has rescued, the difference it makes, and the people leading the way.
        </p>
      </section>

      {loading && <p className={descriptionStyle}>Loading impact data...</p>}

      {!loading && error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
        >
          {error}
        </div>
      )}

      {!loading && !error && overview && (
        <>
          {/* =================================
              OVERVIEW
          ================================= */}
          <section>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {statistics.map((item) => {
                const Icon = item.icon
                return (
                  <div key={item.title} className={`${cardStyle} p-6`}>
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.color}`}>
                      <Icon size={24} className={item.iconColor} />
                    </div>
                    <p className="mt-5 text-sm font-medium text-[#625E54] dark:text-[#E0E6DF]">{item.title}</p>
                    <p className={`text-3xl font-extrabold mt-1 ${headingStyle}`}>{item.value}</p>
                    <p className={`text-sm mt-1 ${descriptionStyle}`}>{item.description}</p>
                  </div>
                )
              })}
            </div>
            <p className={`text-xs mt-3 ${descriptionStyle}`}>
              Meals saved = servings of delivered listings. Estimates: {overview.assumptions?.kgPerMeal} kg of food per meal and{' '}
              {overview.assumptions?.co2KgPerKgFood} kg of CO₂ avoided per kg of food rescued.
            </p>
          </section>

          {/* =================================
              DONATION TRENDS
          ================================= */}
          <section className={`${cardStyle} p-6`}>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <TrendingUp size={20} className={headingStyle} />
                  <h2 className={`text-lg font-bold ${headingStyle}`}>Donation Trends</h2>
                </div>
                <p className={`text-sm mt-1 ${descriptionStyle}`}>
                  Meals donated per month · {formatNumber(totalInRange)} meals in the last {months} months
                </p>
              </div>

              <div className="flex gap-1 p-1 rounded-xl bg-[#F3EBDD] dark:bg-[#293A30]">
                {[6, 12].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setMonths(value)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${
                      months === value
                        ? 'bg-[#237A45] dark:bg-[#39834D] text-white'
                        : 'text-[#625E54] dark:text-[#A8B5A9]'
                    }`}
                  >
                    {value} months
                  </button>
                ))}
              </div>
            </div>

            {trends.length > 0 ? (
              <TrendChart trends={trends} />
            ) : (
              <p className={`text-sm ${descriptionStyle}`}>No donation data yet.</p>
            )}
          </section>

          {/* =================================
              LEADERBOARD
          ================================= */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Trophy size={22} className={headingStyle} />
              <h2 className={`text-xl font-bold ${headingStyle}`}>Leaderboard</h2>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Leaderboard
                title="Top Donors"
                icon={HandHeart}
                rows={donors}
                unit="meals"
                emptyText="No delivered donations yet."
              />
              <Leaderboard
                title="Top Volunteers"
                icon={Bike}
                rows={volunteers}
                unit="deliveries"
                emptyText="No completed deliveries yet."
              />
            </div>
          </section>

          {/* =================================
              MY ACHIEVEMENT BADGES + CERTIFICATES (Module 3b)
          ================================= */}
          {myBadges && myBadges.certificates?.length > 0 && (
            <section className={`${cardStyle} p-6`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <Award size={20} className={headingStyle} />
                  <h2 className={`text-lg font-bold ${headingStyle}`}>My Achievement Badges</h2>
                </div>
                <span className={`text-sm ${descriptionStyle}`}>
                  {myBadges.earnedCount} of {myBadges.certificates.length} earned
                </span>
              </div>
              <p className={`text-sm mb-4 ${descriptionStyle}`}>
                Reach a milestone to unlock a downloadable appreciation certificate.
              </p>

              {certificateError && (
                <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">{certificateError}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {myBadges.certificates.map((badge) => {
                  const progress = Math.min(100, Math.round((badge.current / badge.target) * 100))
                  return (
                    <div
                      key={badge.id}
                      className={`p-4 rounded-xl border flex flex-col ${
                        badge.earned
                          ? 'border-[#237A45] bg-[#E8F0E8] dark:border-[#6FBF85] dark:bg-[#35483A]'
                          : 'border-[#E8DDC9] dark:border-[#3D4A40]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {badge.earned ? (
                          <CircleCheck size={18} className={headingStyle} />
                        ) : (
                          <Lock size={18} className="text-[#A49A87]" />
                        )}
                        <p className="font-semibold text-sm text-[#2B2A27] dark:text-[#E0E6DF]">{badge.name}</p>
                      </div>
                      <div className="mt-3 h-2 rounded-full bg-[#E8DDC9] dark:bg-[#3D4A40] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#237A45] dark:bg-[#6FBF85]"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className={`text-xs mt-2 ${descriptionStyle}`}>
                        {badge.earned
                          ? 'Earned'
                          : `${formatNumber(badge.current)} / ${formatNumber(badge.target)} ${badge.unit}`}
                      </p>
                      {badge.earned && (
                        <button
                          type="button"
                          onClick={() => downloadCertificate(badge)}
                          className={`mt-3 flex items-center gap-1.5 text-sm font-semibold hover:underline ${headingStyle}`}
                        >
                          <Download size={15} />
                          Certificate (PDF)
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* =================================
              MONTHLY IMPACT REPORT (Module 3b)
          ================================= */}
          {token && (
            <section className={`${cardStyle} p-6`}>
              <div className="flex items-center gap-2">
                <FileText size={20} className={headingStyle} />
                <h2 className={`text-lg font-bold ${headingStyle}`}>Monthly Impact Report</h2>
              </div>
              <p className={`text-sm mt-1 ${descriptionStyle}`}>
                A PDF summary of your month and the community's impact. It is emailed to every member on the 1st of each month.
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-5">
                <select
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                  aria-label="Report month"
                  className="
                    px-3 py-2 rounded-xl text-sm
                    border border-[#DED3BF] dark:border-[#3D4A40]
                    bg-white dark:bg-[#293A30]
                    text-gray-700 dark:text-[#E0E6DF]
                    outline-none focus:ring-2 focus:ring-[#6B8F71]
                  "
                >
                  {recentMonths().map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => runReportAction('download')}
                  disabled={Boolean(reportBusy)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#237A45] dark:bg-[#39834D] hover:bg-[#195D34] disabled:opacity-60 transition"
                >
                  <Download size={16} />
                  {reportBusy === 'download' ? 'Preparing...' : 'Download PDF'}
                </button>

                <button
                  type="button"
                  onClick={() => runReportAction('email')}
                  disabled={Boolean(reportBusy)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-[#DED3BF] dark:border-[#3D4A40] text-[#625E54] dark:text-[#E0E6DF] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30] disabled:opacity-60 transition"
                >
                  <Mail size={16} />
                  {reportBusy === 'email' ? 'Sending...' : 'Email it to me'}
                </button>

                {role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => runReportAction('send-all')}
                    disabled={Boolean(reportBusy)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#1D6FB8] hover:bg-[#175C99] disabled:opacity-60 transition"
                  >
                    <Send size={16} />
                    {reportBusy === 'send-all' ? 'Sending to everyone...' : 'Email reports to all members'}
                  </button>
                )}
              </div>

              {reportNotice.text && (
                <p
                  role={reportNotice.type === 'error' ? 'alert' : 'status'}
                  className={`mt-4 text-sm ${
                    reportNotice.type === 'error' ? 'text-red-700 dark:text-red-300' : headingStyle
                  }`}
                >
                  {reportNotice.text}
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}

export default ImpactDashboard
