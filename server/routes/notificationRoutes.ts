import express from 'express';
import { db } from '../db/store';
import { getSafeErrorMessage, notificationSettingsSchema } from '../utils/validation';
import { requireAuth } from '../middleware/auth';

const router = express.Router();

router.use(requireAuth);

// GET /api/notifications — returns current user's own notifications & email logs
router.get('/', async (req, res) => {
  try {
    const [notifications, emailLogs] = await Promise.all([
      db.listNotifications(req.user!._id),
      db.listEmailLogs(req.user!._id),
    ]);
    res.json({
      notifications,
      emailLogs,
      unreadCount: notifications.filter((n) => !n.isRead).length,
    });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', async (req, res) => {
  try {
    await db.markAllNotificationsRead(req.user!._id);
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req, res) => {
  try {
    const updated = await db.markNotificationRead(String(req.params.id), req.user!._id);
    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: updated });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

// GET & PUT /api/notifications/settings
router.get('/settings', async (req, res) => {
  try {
    const settings = await db.getUserSettings(req.user!._id);
    res.json({ settings });
  } catch (err) {
    res.status(500).json({ error: getSafeErrorMessage(err) });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const data = notificationSettingsSchema.parse(req.body);
    const updated = await db.upsertUserSettings(req.user!._id, data);
    res.json({ settings: updated });
  } catch (err) {
    res.status(400).json({ error: getSafeErrorMessage(err) });
  }
});

export default router;
