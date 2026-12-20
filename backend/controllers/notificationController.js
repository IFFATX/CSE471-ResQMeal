import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import Notification from '../models/Notification.js'
import PushSubscription from '../models/PushSubscription.js'
import {
  dispatchNotification,
  getPublicVapidKey,
} from '../utils/notificationService.js'

async function extractOptionalUser(req) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null
    const token = authHeader.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findById(decoded.id).select('-password').lean()
    return user || null
  } catch {
    return null
  }
}

function buildNotificationFilter(user) {
  // Unauthenticated callers must not see private user notifications
  if (!user) {
    return { recipientRole: 'all', recipientUserId: null }
  }

  if (user.role === 'admin') {
    return {}
  }

  // Strictly scope notifications to this user (plus true global broadcasts).
  // Do NOT include { recipientRole: user.role } or name-only fallback, which
  // leaked other donors' and NGOs' claim notifications across accounts.
  return {
    $or: [
      { recipientUserId: user._id },
      { recipientRole: 'all', recipientUserId: null },
    ],
  }
}

// GET /api/notifications/vapid-public-key
export const getVapidKey = (req, res) => {
  return res.status(200).json({
    success: true,
    publicKey: getPublicVapidKey(),
  })
}

// POST /api/notifications/subscribe
export const subscribePush = async (req, res) => {
  try {
    const user = await extractOptionalUser(req)
    const { subscription, userName, userRole } = req.body

    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return res.status(400).json({
        success: false,
        message: 'Valid PushSubscription (endpoint and keys) is required.',
      })
    }

    const effectiveRole = user?.role || userRole || 'guest'
    const effectiveName = user?.name || userName || ''

    const saved = await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        userId: user?._id || null,
        userName: effectiveName,
        userRole: ['donor', 'ngo', 'volunteer', 'admin', 'guest'].includes(effectiveRole)
          ? effectiveRole
          : 'guest',
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        userAgent: req.headers['user-agent'] || '',
      },
      { upsert: true, new: true }
    )

    return res.status(201).json({
      success: true,
      message: 'Push notifications enabled for this browser/device.',
      data: {
        id: saved._id,
        userRole: saved.userRole,
        userName: saved.userName,
      },
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// DELETE /api/notifications/unsubscribe
export const unsubscribePush = async (req, res) => {
  try {
    const { endpoint } = req.body
    if (!endpoint) {
      return res.status(400).json({
        success: false,
        message: 'Subscription endpoint is required.',
      })
    }

    await PushSubscription.deleteOne({ endpoint })
    return res.status(200).json({
      success: true,
      message: 'Push notifications disabled for this browser/device.',
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// POST /api/notifications/test-push
export const sendTestPush = async (req, res) => {
  try {
    const user = await extractOptionalUser(req)
    const targetRole = user?.role && ['donor', 'ngo', 'admin'].includes(user.role)
      ? user.role
      : 'all'

    const result = await dispatchNotification({
      type: 'system_test',
      title: 'ResQMeal Push Active!',
      message:
        'Background push notifications are working. You will receive claim updates even when the tab is closed.',
      recipientUserId: user?._id || null,
      recipientRole: targetRole,
      recipientName: user?.name || '',
      url: '/dashboard/notifications',
    })

    return res.status(200).json({
      success: true,
      message:
        result.pushSentCount > 0
          ? `Test push delivered to ${result.pushSentCount} device(s)!`
          : 'Saved to notification history. Enable browser push above to receive OS/phone alerts.',
      pushSentCount: result.pushSentCount,
      notification: result.notification,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// GET /api/notifications
export const getNotifications = async (req, res) => {
  try {
    const user = await extractOptionalUser(req)
    const { type, unreadOnly } = req.query

    const baseFilter = buildNotificationFilter(user)
    const queryFilter = { ...baseFilter }

    if (type && type !== 'all') {
      queryFilter.type = type
    }
    if (unreadOnly === 'true') {
      queryFilter.isRead = false
    }

    const [notifications, subscriptionCount] = await Promise.all([
      Notification.find(queryFilter).sort({ createdAt: -1 }).limit(60).lean(),
      user?._id
        ? PushSubscription.countDocuments({ userId: user._id })
        : Promise.resolve(0),
    ])

    const unreadCount = notifications.filter((n) => !n.isRead).length

    return res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount,
      activePushSubscriptions: subscriptionCount,
      data: notifications,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// PATCH /api/notifications/:id/read
export const markNotificationRead = async (req, res) => {
  try {
    const user = await extractOptionalUser(req)
    const { id } = req.params
    if (!id || id.length !== 24) {
      return res.status(400).json({
        success: false,
        message: 'Valid notification ID is required.',
      })
    }

    const filter = { _id: id, ...buildNotificationFilter(user) }
    const updated = await Notification.findOneAndUpdate(
      filter,
      { isRead: true },
      { new: true }
    )

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      })
    }

    return res.status(200).json({
      success: true,
      data: updated,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// PATCH /api/notifications/read-all
export const markAllNotificationsRead = async (req, res) => {
  try {
    const user = await extractOptionalUser(req)
    const filter = buildNotificationFilter(user)
    await Notification.updateMany({ ...filter, isRead: false }, { isRead: true })

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
