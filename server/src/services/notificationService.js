import prisma from '../config/prisma.js';
import { sendEmail } from './emailService.js';

export async function createNotification({ userId, type, title, message, link = null, sendMail = false, userEmail = null }) {
  const notification = await prisma.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      link,
    },
  });

  if (sendMail && userEmail) {
    await sendEmail({
      to: userEmail,
      subject: `${title} - Grace Christian Matrimony`,
      text: `${message}\n\nVisit your dashboard to view details.`,
      html: `
        <div style="font-family: Georgia, serif; color: #172B4D; padding: 24px; background: #FAF7F0;">
          <h2 style="color: #172B4D; border-bottom: 2px solid #C5A15A; padding-bottom: 8px;">${title}</h2>
          <p style="font-size: 15px; line-height: 1.6;">${message}</p>
          <p style="font-size: 13px; color: #5E6C84; margin-top: 24px;">Grace Christian Matrimony &bull; Pastor-Verified Family Platform</p>
        </div>
      `,
    }).catch((err) => {
      console.error('Notification email dispatch failed:', err.message);
    });
  }

  return notification;
}

export async function notifyAllAdmins({ type, title, message, link = '/admin/dashboard' }) {
  const admins = await prisma.user.findMany({
    where: { role: 'PASTOR_ADMIN', isActive: true, deletedAt: null },
    select: { id: true, email: true },
  });

  if (!admins.length) return [];

  return Promise.all(
    admins.map((admin) =>
      createNotification({
        userId: admin.id,
        type,
        title,
        message,
        link,
        sendMail: true,
        userEmail: admin.email,
      })
    )
  );
}
