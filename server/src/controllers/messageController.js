import prisma from '../config/prisma.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { createNotification } from '../services/notificationService.js';

async function assertConversationAccess(conversationId, userId) {
  const myProfile = await prisma.memberProfile.findUnique({ where: { userId } });
  if (!myProfile) throw new ForbiddenError('Profile required.');

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      match: {
        include: {
          memberA: { select: { id: true, userId: true, displayName: true, matrimonyId: true } },
          memberB: { select: { id: true, userId: true, displayName: true, matrimonyId: true } },
        },
      },
    },
  });

  if (!conversation || !conversation.match.isActive) {
    throw new NotFoundError('Conversation not found or match is inactive.');
  }

  const isMemberA = conversation.match.memberAId === myProfile.id;
  const isMemberB = conversation.match.memberBId === myProfile.id;
  if (!isMemberA && !isMemberB) {
    throw new ForbiddenError('Only matched members can access this conversation.');
  }

  const partner = isMemberA ? conversation.match.memberB : conversation.match.memberA;
  const blocked = await prisma.blockedUser.findFirst({
    where: {
      OR: [
        { blockerUserId: userId, blockedUserId: partner.userId },
        { blockerUserId: partner.userId, blockedUserId: userId },
      ],
    },
  });

  if (blocked) {
    throw new ForbiddenError('Messaging is disabled because one of the users is blocked.');
  }

  return { conversation, myProfile, partner };
}

export async function getConversations(req, res, next) {
  try {
    const myProfile = await prisma.memberProfile.findUnique({ where: { userId: req.user.id } });
    if (!myProfile) return res.json({ success: true, data: [] });

    const matches = await prisma.match.findMany({
      where: {
        isActive: true,
        OR: [{ memberAId: myProfile.id }, { memberBId: myProfile.id }],
      },
      include: {
        memberA: { include: { photos: { where: { isPrimary: true }, take: 1 } } },
        memberB: { include: { photos: { where: { isPrimary: true }, take: 1 } } },
        conversation: {
          include: {
            messages: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { matchedAt: 'desc' },
    });

    const data = await Promise.all(
      matches
        .filter((m) => m.conversation)
        .map(async (m) => {
          const partner = m.memberAId === myProfile.id ? m.memberB : m.memberA;
          const unreadCount = await prisma.message.count({
            where: {
              conversationId: m.conversation.id,
              senderUserId: { not: req.user.id },
              isRead: false,
            },
          });

          return {
            id: m.conversation.id,
            matchId: m.id,
            lastMessageAt: m.conversation.lastMessageAt,
            lastMessage: m.conversation.messages[0] || null,
            unreadCount,
            partner: {
              id: partner.id,
              matrimonyId: partner.matrimonyId,
              displayName: partner.displayName,
              photoUrl: partner.photos[0]?.url || null,
            },
          };
        })
    );

    return res.json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function getMessages(req, res, next) {
  try {
    const { conversationId } = req.params;
    await assertConversationAccess(conversationId, req.user.id);

    await prisma.message.updateMany({
      where: {
        conversationId,
        senderUserId: { not: req.user.id },
        isRead: false,
      },
      data: { isRead: true, readAt: new Date() },
    });

    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });

    return res.json({ success: true, data: messages });
  } catch (err) {
    return next(err);
  }
}

export async function sendMessage(req, res, next) {
  try {
    const { conversationId, content } = req.body;
    if (!content || !content.trim()) {
      throw new ValidationError('Message content cannot be empty.');
    }

    const { myProfile, partner } = await assertConversationAccess(conversationId, req.user.id);

    const message = await prisma.message.create({
      data: {
        conversationId,
        senderUserId: req.user.id,
        content: content.trim().slice(0, 2000),
      },
    });

    await prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: message.createdAt },
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`conv:${conversationId}`).emit('new_message', message);
    }

    await createNotification({
      userId: partner.userId,
      type: 'NEW_MESSAGE',
      title: 'New Message',
      message: `${myProfile.displayName} sent you a message.`,
      link: `/messages?c=${conversationId}`,
    });

    return res.status(201).json({ success: true, data: message });
  } catch (err) {
    return next(err);
  }
}
