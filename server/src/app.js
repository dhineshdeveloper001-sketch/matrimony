import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { env } from './config/env.js';
import prisma from './config/prisma.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import otpRoutes from './routes/otpRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import membershipRoutes from './routes/membershipRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import interestRoutes from './routes/interestRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import biodataRoutes from './routes/biodataRoutes.js';

const app = express();

// Trust Railway / reverse proxy headers for rate limiting & secure cookies
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Compress JSON and text assets at the edge of the app. Static assets are also
// compressed when the reverse proxy does not already do so.
app.use(compression({ threshold: 1024 }));

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com', 'https://checkout.razorpay.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://*.googleusercontent.com'],
        connectSrc: ["'self'", 'https://accounts.google.com', 'wss:', 'ws:'],
        frameSrc: ["'self'", 'https://accounts.google.com', 'https://api.razorpay.com'],
      },
    },
  })
);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || env.allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Private API responses must never be cached by shared proxies or browsers.
// Individual public endpoints may override this with a short public policy.
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(env.cookieSecret));

// Serve only public profile photos when Cloudinary is not configured.
// Uploaded assets use unique names, so they can be cached aggressively.
app.use(
  '/uploads/public',
  express.static(env.publicUploadDir, {
    maxAge: '30d',
    immutable: true,
    etag: true,
  })
);

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'christian-matrimony-api',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.json({
      success: true,
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch {
    return res.status(503).json({
      success: false,
      database: 'unavailable',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/otp', otpRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/membership', membershipRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/interests', interestRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', biodataRoutes);

// Serve React Vite build (client/dist) when hosted as a single Web Service
const clientDistDir = path.resolve(__dirname, '../../client/dist');
const clientIndexPath = path.join(clientDistDir, 'index.html');
if (env.nodeEnv === 'production' && fs.existsSync(clientIndexPath)) {
  // Vite emits content-hashed files under /assets. Cache them for a year.
  app.use(
    '/assets',
    express.static(path.join(clientDistDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
      etag: true,
      fallthrough: true,
    })
  );

  // Other public files (images, icons) receive a shorter cache, while the SPA
  // shell itself must be revalidated so deployments are picked up immediately.
  app.use(
    express.static(clientDistDir, {
      index: false,
      maxAge: '1h',
      etag: true,
    })
  );
  app.get(/^(?!\/api(?:\/|$)|\/uploads(?:\/|$)).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(clientIndexPath);
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
