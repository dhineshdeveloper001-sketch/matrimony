import { verifyAccessToken } from '../utils/jwt.js';
import prisma from '../config/prisma.js';

export function setupChatSocket(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = verifyAccessToken(token);
      socket.userId = decoded.sub;
      return next();
    } catch {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('join_conversation', async (conversationId) => {
      try {
        const myProfile = await prisma.memberProfile.findUnique({ where: { userId: socket.userId } });
        if (!myProfile) return;

        const conv = await prisma.conversation.findUnique({
          where: { id: conversationId },
          include: { match: true },
        });

        if (
          conv &&
          conv.match.isActive &&
          (conv.match.memberAId === myProfile.id || conv.match.memberBId === myProfile.id)
        ) {
          socket.join(`conv:${conversationId}`);
        }
      } catch {
        // ignore invalid room joins
      }
    });

    socket.on('typing', ({ conversationId, isTyping }) => {
      socket.to(`conv:${conversationId}`).emit('partner_typing', {
        userId: socket.userId,
        isTyping: Boolean(isTyping),
      });
    });
  });
}
