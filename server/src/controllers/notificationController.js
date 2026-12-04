import prisma from '../config/prisma.js';

export async function getUnreadCount(req, res, next) {
  try {
    const unreadCount = await prisma.notification.count({
      where: { userId: req.user.id, isRead: false },
    });
    return res.json({ success: true, data: { unreadCount } });
  } catch (err) {
    return next(err);
  }
}

export async function getNotifications(req, res, next) {
  try {
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.notification.count({
        where: { userId: req.user.id, isRead: false },
      }),
    ]);

    return res.json({ success: true, data: { items, unreadCount } });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.user.id },
      data: { isRead: true },
    });
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
}

export async function markAllRead(req, res, next) {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true },
    });
    return res.json({ success: true });
  } catch (err) {
    return next(err);
  }
}
