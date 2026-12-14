import * as webpushModule from 'web-push'
import Notification from '../models/Notification.js'
import PushSubscription from '../models/PushSubscription.js'
import NgoProfile from '../models/NgoProfile.js'
import User from '../models/User.js'

const webpush = webpushModule.default?.setVapidDetails
  ? webpushModule.default
  : webpushModule

let cachedVapidKeys = null

function getVapidConfig() {
  if (cachedVapidKeys) return cachedVapidKeys

  let publicKey = process.env.VAPID_PUBLIC_KEY
  let privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@resqmeal.com'

  if (!publicKey || !privateKey) {
    const generated = webpush.generateVAPIDKeys()
    publicKey = generated.publicKey
    privateKey = generated.privateKey
    console.warn(
      '⚠️ VAPID keys missing in .env — generated temporary keys for this session.'
    )
  }

  webpush.setVapidDetails(subject, publicKey, privateKey)
  cachedVapidKeys = { publicKey, privateKey, subject }
  return cachedVapidKeys
}

export function getPublicVapidKey() {
  return getVapidConfig().publicKey
}

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function resolveNgoUserId(ngoName, explicitUserId) {
  // Only trust an explicit ID if it actually belongs to an NGO user.
  // (A donor session in the same browser can otherwise pollute this field.)
  if (explicitUserId && String(explicitUserId).length === 24) {
    const explicitUser = await User.findById(explicitUserId).select('role').lean()
    if (explicitUser?.role === 'ngo') return explicitUser._id
  }
  if (!ngoName) return null

  const regex = new RegExp(`^\\s*${escapeRegex(ngoName.trim())}\\s*$`, 'i')
  const profile = await NgoProfile.findOne({ organizationName: regex }).lean()
  const profileUserId = profile?.user || profile?.userId
  if (profileUserId && /^[a-f\\d]{24}$/i.test(String(profileUserId))) {
    return profileUserId
  }

  const user = await User.findOne({ name: regex, role: 'ngo' }).select('_id').lean()
  return user?._id || null
}

async function resolveDonorUserId(foodItem) {
  if (foodItem?.donor) {
    const donorUser = await User.findById(foodItem.donor).select('role').lean()
    if (donorUser?.role === 'donor') return donorUser._id
  }
  if (!foodItem?.donorName) return null

  const regex = new RegExp(`^\\s*${escapeRegex(foodItem.donorName.trim())}\\s*$`, 'i')
  const user = await User.findOne({ name: regex, role: 'donor' }).select('_id').lean()
  return user?._id || null
}

async function findMatchingSubscriptions({ recipientUserId, recipientRole, recipientName }) {
  // 1. Exact userId match
  if (recipientUserId) {
    const byUser = await PushSubscription.find({ userId: recipientUserId }).lean()
    if (byUser.length > 0) return byUser
  }

  // 2. Name match (e.g. "Hope Kitchen")
  if (recipientName) {
    const nameRegex = new RegExp(`^\\s*${escapeRegex(recipientName.trim())}\\s*$`, 'i')
    const byName = await PushSubscription.find({ userName: nameRegex }).lean()
    if (byName.length > 0) return byName
  }

  // 3. Fallback to role-level subscribers (or demo admin subscribers)
  const roleFilters = []
  if (recipientRole && recipientRole !== 'all') {
    roleFilters.push({ userRole: recipientRole })
  }
  roleFilters.push({ userRole: 'admin' })

  return PushSubscription.find({ $or: roleFilters }).lean()
}

export async function dispatchNotification({
  type,
  title,
  message,
  recipientUserId = null,
  recipientRole = 'all',
  recipientName = '',
  claimId = null,
  foodListingId = null,
  claimReference = '',
  url = '/dashboard/notifications',
}) {
  try {
    const notification = await Notification.create({
      recipientUserId: recipientUserId || null,
      recipientRole,
      recipientName: recipientName || '',
      type,
      title,
      message,
      claimId: claimId || null,
      foodListingId: foodListingId || null,
      claimReference: claimReference || '',
      isRead: false,
      pushSentCount: 0,
    })

    getVapidConfig()
    const subscriptions = await findMatchingSubscriptions({
      recipientUserId,
      recipientRole,
      recipientName,
    })

    if (!subscriptions.length) {
      return { notification, pushSentCount: 0 }
    }

    const payload = JSON.stringify({
      title,
      body: message,
      type,
      url,
      notificationId: String(notification._id),
      claimReference,
      tag: claimReference ? `resqmeal-${type}-${claimReference}` : `resqmeal-${type}`,
    })

    let sent = 0
    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: sub.keys,
            },
            payload
          )
          sent += 1
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {})
          } else {
            console.warn('WebPush send warning:', err.message)
          }
        }
      })
    )

    if (sent > 0) {
      notification.pushSentCount = sent
      await notification.save()
    }

    return { notification, pushSentCount: sent }
  } catch (error) {
    console.error('dispatchNotification error:', error.message)
    return { notification: null, pushSentCount: 0 }
  }
}

export async function notifyClaimSubmitted({ claim, foodItem }) {
  const donorUserId = await resolveDonorUserId(foodItem)
  const foodLabel = foodItem.foodName || foodItem.title || 'Surplus food'
  return dispatchNotification({
    type: 'claim_new',
    title: `New Claim Request (${claim.claimReference})`,
    message: `${claim.ngoName} requested ${claim.requestedServings} servings of "${foodLabel}". Please confirm or reject.`,
    recipientUserId: donorUserId,
    recipientRole: 'donor',
    recipientName: foodItem.donorName || '',
    claimId: claim._id,
    foodListingId: foodItem._id,
    claimReference: claim.claimReference,
    url: '/dashboard/food',
  })
}

export async function notifyClaimReviewed({ claim, foodItem, decision }) {
  const ngoUserId = await resolveNgoUserId(claim.ngoName, claim.ngoUserId)
  const foodLabel = foodItem.foodName || foodItem.title || 'Surplus food'
  const isConfirmed = decision === 'Confirmed'

  return dispatchNotification({
    type: isConfirmed ? 'claim_confirmed' : 'claim_rejected',
    title: isConfirmed
      ? `Claim Confirmed! (${claim.claimReference})`
      : `Claim Rejected (${claim.claimReference})`,
    message: isConfirmed
      ? `${foodItem.donorName || 'The donor'} confirmed your claim for "${foodLabel}" (${claim.requestedServings} servings). Ready for pickup!`
      : `${foodItem.donorName || 'The donor'} could not confirm your claim for "${foodLabel}". Browse other available surplus meals.`,
    recipientUserId: ngoUserId,
    recipientRole: 'ngo',
    recipientName: claim.ngoName,
    claimId: claim._id,
    foodListingId: foodItem._id,
    claimReference: claim.claimReference,
    url: '/dashboard/food',
  })
}

export async function notifyClaimCancelled({ claim, foodItem, wasConfirmed }) {
  const donorUserId = await resolveDonorUserId(foodItem)
  const ngoUserId = await resolveNgoUserId(claim.ngoName, claim.ngoUserId)
  const foodLabel = foodItem?.foodName || foodItem?.title || 'Surplus food'

  const donorNotice = dispatchNotification({
    type: 'claim_cancelled',
    title: `Claim Cancelled (${claim.claimReference})`,
    message: wasConfirmed
      ? `${claim.ngoName} cancelled their confirmed claim for "${foodLabel}". The listing is back to Available.`
      : `${claim.ngoName} withdrew their pending claim for "${foodLabel}".`,
    recipientUserId: donorUserId,
    recipientRole: 'donor',
    recipientName: foodItem?.donorName || '',
    claimId: claim._id,
    foodListingId: foodItem?._id || claim.foodListingId,
    claimReference: claim.claimReference,
    url: '/dashboard/food',
  })

  const ngoNotice = dispatchNotification({
    type: 'claim_cancelled',
    title: `Claim Cancelled (${claim.claimReference})`,
    message: `Your claim (${claim.claimReference}) for "${foodLabel}" was cancelled.`,
    recipientUserId: ngoUserId,
    recipientRole: 'ngo',
    recipientName: claim.ngoName,
    claimId: claim._id,
    foodListingId: foodItem?._id || claim.foodListingId,
    claimReference: claim.claimReference,
    url: '/dashboard/food',
  })

  return Promise.all([donorNotice, ngoNotice])
}
