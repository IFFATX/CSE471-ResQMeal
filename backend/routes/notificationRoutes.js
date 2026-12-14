import express from 'express'
import {
  getVapidKey,
  subscribePush,
  unsubscribePush,
  sendTestPush,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../controllers/notificationController.js'

const router = express.Router()

router.get('/vapid-public-key', getVapidKey)
router.post('/subscribe', subscribePush)
router.delete('/unsubscribe', unsubscribePush)
router.post('/test-push', sendTestPush)

router.get('/', getNotifications)
router.patch('/read-all', markAllNotificationsRead)
router.patch('/:id/read', markNotificationRead)

export default router
