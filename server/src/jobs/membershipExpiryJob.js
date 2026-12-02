import prisma from '../config/prisma.js';
import { createNotification } from '../services/notificationService.js';

export async function runMembershipExpiryCheck(referenceDate = new Date()) {
  const expiredResult = await prisma.membership.updateMany({
    where: {
      status: 'ACTIVE',
      expiryDate: { lt: referenceDate },
    },
    data: { status: 'EXPIRED' },
  });

  const reminderWindows = [30, 7, 1];
  let remindersSent = 0;

  for (const days of reminderWindows) {
    const start = new Date(referenceDate.getTime() + days * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    const expiring = await prisma.membership.findMany({
      where: {
        status: 'ACTIVE',
        expiryDate: { gte: start, lt: end },
      },
      include: { user: { select: { id: true, email: true, fullName: true } } },
    });

    for (const m of expiring) {
      await createNotification({
        userId: m.userId,
        type: 'MEMBERSHIP_EXPIRY_REMINDER',
        title: `Membership Expiring in ${days} Day${days > 1 ? 's' : ''}`,
        message: `Dear ${m.user.fullName}, your annual Christian Matrimony membership expires on ${m.expiryDate.toLocaleDateString(
          'en-IN'
        )}. Renew early to extend from your current expiry date.`,
        link: '/membership',
        sendMail: true,
        userEmail: m.user.email,
      });
      remindersSent += 1;
    }
  }

  return {
    expiredCount: expiredResult.count,
    remindersSent,
  };
}
