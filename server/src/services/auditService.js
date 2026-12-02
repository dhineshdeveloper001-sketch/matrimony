import prisma from '../config/prisma.js';

export async function logAdminAction({
  adminId,
  action,
  targetType,
  targetId,
  details = null,
  ipAddress = null,
}) {
  return prisma.adminAuditLog.create({
    data: {
      adminId,
      action,
      targetType,
      targetId,
      details,
      ipAddress,
    },
  });
}
