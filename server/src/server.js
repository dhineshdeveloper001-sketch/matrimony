import http from 'http';
import { Server } from 'socket.io';
import app from './app.js';
import { env } from './config/env.js';
import prisma from './config/prisma.js';
import { setupChatSocket } from './sockets/chatSocket.js';
import { runMembershipExpiryCheck } from './jobs/membershipExpiryJob.js';

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.allowedOrigins,
    credentials: true,
  },
});

setupChatSocket(io);
app.set('io', io);

let expiryInterval = null;
// Run daily membership expiry check every 24 hours in production
if (env.nodeEnv !== 'test') {
  expiryInterval = setInterval(() => {
    runMembershipExpiryCheck().catch((err) => {
      console.error(JSON.stringify({ level: 'error', event: 'membership_expiry_job_failed', message: err.message }));
    });
  }, 24 * 60 * 60 * 1000);
}

server.listen(env.port, '0.0.0.0', () => {
  console.log(
    JSON.stringify({
      level: 'info',
      event: 'server_started',
      host: '0.0.0.0',
      port: env.port,
      env: env.nodeEnv,
    })
  );
});

async function gracefulShutdown(signal) {
  console.log(JSON.stringify({ level: 'info', event: 'shutdown_initiated', signal }));
  if (expiryInterval) clearInterval(expiryInterval);
  io.close();
  server.close(async () => {
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
