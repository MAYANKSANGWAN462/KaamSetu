const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const helmet = require('helmet');
const compression = require('compression');
const http = require('http');
const rateLimit = require('express-rate-limit');

dotenv.config();

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const workerRoutes = require('./routes/workerRoutes');
const jobRoutes = require('./routes/jobRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const messageRoutes = require('./routes/messageRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const homeRoutes = require('./routes/homeRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const errorMiddleware = require('./middleware/errorMiddleware');
const { initSocket, handleSocketConnection } = require('./config/socket');
const { websiteAddresses } = require('./config/website');
const { startCleaning } = require('./utils/cleanup');
const { db, databaseName, checkDatabase } = require('./db');
const { refuse, refusalBody } = require('./utils/answers');

const app = express();
app.set('trust proxy', 1);

/* ===================== RATE LIMITERS ===================== */

// NOTE: Auth-specific limits (login/register/google) live in authRoutes.js and
// are environment-aware (relaxed in development). Only the app-wide limiter is
// defined here to avoid double-limiting the auth endpoints.
// Open screens refresh themselves after every change, so a busy chat needs many requests.
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1500,
  message: refusalBody('TOO_MANY_REQUESTS'),
  standardHeaders: true,
  legacyHeaders: false,
  // Never rate-limit health/uptime probes (Render, load balancers, etc.).
  // Otherwise these frequent pings burn the per-IP budget and the health
  // check itself starts returning 429, marking the instance unhealthy.
  skip: (req) => req.path === '/' || req.path === '/health'
});

/* ===================== MIDDLEWARE ===================== */

const allowedOrigins = websiteAddresses();

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (curl, Postman, mobile apps)
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(helmet());
app.use(compression());
app.use(generalLimiter);

app.use(express.json({
  limit: '10mb',
  verify: (req, _res, buf) => { req.rawBody = buf; }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

/* ===================== HEALTH ROUTES ===================== */

app.get('/', (req, res) => {
  res.json({ success: true, message: 'KaamSetu API is running' });
});

app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'OK',
    message: 'KaamSetu API is running',
    timestamp: new Date()
  });
});

app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: 'KaamSetu API is working!',
    endpoints: [
      '/api/auth/register',
      '/api/auth/login',
      '/api/auth/google',
      '/api/auth/me',
      '/api/auth/mode',
      '/api/workers',
      '/api/jobs',
      '/api/applications',
      '/api/messages'
    ]
  });
});

/* ===================== API ROUTES ===================== */

// Auth-specific rate limits are applied per-route in authRoutes.js.
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/workers', workerRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/home', homeRoutes);
app.use('/api/notifications', notificationRoutes);

/* ===================== ERROR HANDLING ===================== */

app.use('*', (req, res) => {
  refuse(res, 404, 'ROUTE_NOT_FOUND', { path: req.originalUrl });
});

app.use(errorMiddleware);

/* ===================== SERVER + SOCKET ===================== */

const server = http.createServer(app);
const io = initSocket(server);
io.on('connection', handleSocketConnection);

/* ===================== DATABASE + START ===================== */

const PORT = process.env.PORT || 5001;

const startServer = async () => {
  try {
    await checkDatabase();
    console.log(`📁 Database: ${databaseName}`);
    startCleaning();
    server.listen(PORT, () => {
      console.log(`🚀 KaamSetu server running on port ${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
      console.log(`🔗 Frontend URL: ${process.env.FRONTEND_URL}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();

/* ===================== GRACEFUL SHUTDOWN ===================== */

process.on('SIGINT', async () => {
  console.log('🛑 Shutting down gracefully...');
  await db.destroy();
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});