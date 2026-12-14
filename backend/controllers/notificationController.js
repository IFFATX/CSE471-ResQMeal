import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import Notification from '../models/Notification.js'
import PushSubscription from '../models/PushSubscription.js'
import {
  dispatchNotification,
  getPublicVapidKey,
} from '../utils/notificationService.js'

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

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

function buildNotificationFilter(user, queryRole, queryName) {
  if (!user) {
    if (queryRole && ['donor', 'ngo'].includes(queryRole)) {
      const filters = [{ recipientRole: queryRole }, { recipientRole: 'all' }]
      if (queryName) {
        filters.push({
          recipientName: new RegExp(`^\\s*${escapeRegex(queryName)}\\s*$`, 'i'),
        })
      }
      return { $or: filters }
    }
    return {}
  }

  if (user.role === 'admin') {
    return {}
  }

  const orClauses = [
    { recipientUserId: user._id },
    { recipientRole: 'all' },
  ]

  if (user.role === 'donor' || user.role === 'ngo') {
    // Demo/lab: show role-addressed notifications whose recipientUserId is
    // missing OR does not belong to a user of another role. This covers
    // legacy rows where a donor session ID was stored as the NGO recipient.
    orClauses.push({ recipientRole: user.role })
  }

  if (user.name) {
    orClauses.push({
      recipientName: new RegExp(`^\\s*${escapeRegex(user.name)}\\s*$`, 'i'),
    })
  }

  return { $or: orClauses }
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
    const { role, name, type, unreadOnly } = req.query

    const baseFilter = buildNotificationFilter(user, role, name)
    const queryFilter = { ...baseFilter }

    if (type && type !== 'all') {
      queryFilter.type = type
    }
    if (unreadOnly === 'true') {
      queryFilter.isRead = false
    }

    const [allNotifications, subscriptionCount] = await Promise.all([
      Notification.find(queryFilter).sort({ createdAt: -1 }).limit(60).lean(),
      user?._id
        ? PushSubscription.countDocuments({ userId: user._id })
        : PushSubscription.countDocuments(),
    ])

    // Post-filter: hide rows explicitly addressed to a user of another role,
    // but keep legacy rows whose recipientUserId belongs to the wrong role
    // (e.g. donor ID stored as NGO recipient) visible to the correct role.
    let notifications = allNotifications
    if (user && (user.role === 'donor' || user.role === 'ngo')) {
      const recipientIds = [
        ...new Set(
          allNotifications
            .map((n) => n.recipientUserId)
            .filter(Boolean)
            .map((id) => String(id))
        ),
      ]
      const recipientUsers = recipientIds.length
        ? await User.find({ _id: { $in: recipientIds } }).select('role').lean()
        : []
      const roleById = new Map(recipientUsers.map((u) => [String(u._id), u.role]))
      const otherRole = user.role === 'ngo' ? 'donor' : 'ngo'

      notifications = allNotifications.filter((n) => {
        if (!n.recipientUserId) return true
        const recipientRole = roleById.get(String(n.recipientUserId))
        // Explicitly addressed to the other role -> hide.
        // Wrong-role legacy ID or unknown ID -> keep for this role.
        return recipientRole !== otherRole
      })
    }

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
    const { id } = req.params
    if (!id || id.length !== 24) {
      return res.status(400).json({
        success: false,
        message: 'Valid notification ID is required.',
      })
    }

    const updated = await Notification.findByIdAndUpdate(
      id,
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
    const filter = buildNotificationFilter(user, req.query.role, req.query.name)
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
