// Level 4 · Task 8 — Advanced Server-Side Functionality
//
// The middleware pipeline, in order (every request passes through it top to bottom):
//   requestContext → logger → helmet → compression → body parsers → static → routes → 404 → error handler

require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const { createCacheConnection, REDIS_URL } = require('./config/redis');
const { queue, queueEvents } = require('./queues/jobQueue');
const { REPORTS_DIR } = require('./jobs/processors');
const { startWorker } = require('./worker');

const PORT = process.env.PORT || 3008;
const app = express();
const redis = createCacheConnection();

app.use(require('./middleware/requestContext')); // request id + timing
app.use(require('./middleware/logger')); // access log
app.use(helmet({ contentSecurityPolicy: { directives: { scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'], upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null } } }));
app.use(compression({ filter: (req, res) => !req.path.endsWith('/events') && compression.filter(req, res) })); // gzip (not for SSE)
app.use(express.json({ limit: '10kb' })); // body parsing: JSON
app.use(express.urlencoded({ extended: false, limit: '10kb' })); // body parsing: forms

// Static files with HTTP caching: the browser may reuse them for an hour.
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h', etag: true }));
app.use('/reports', express.static(REPORTS_DIR, { maxAge: 0 }));

app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/data', require('./routes/data')(redis));

app.get('/api/health', async (req, res) => {
  const redisOk = await redis.ping().then(() => true).catch(() => false);
  res.status(redisOk ? 200 : 503).json({ ok: redisOk, redis: redisOk ? 'up' : 'down', uptime: Math.round(process.uptime()) });
});

app.use('/api', (req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.originalUrl}`, requestId: req.id }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body', requestId: req.id });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Body too large', requestId: req.id });
  console.error(`[${req.id}]`, err);
  res.status(500).json({ error: 'Something went wrong', requestId: req.id });
});

let worker;
const server = app.listen(PORT, () => {
  console.log(`Task 8 running → http://localhost:${PORT}  (Redis: ${REDIS_URL})`);
  if (process.env.RUN_WORKER !== 'false') {
    worker = startWorker();
    console.log('In-process worker started (set RUN_WORKER=false and run `npm run worker` to separate them).');
  }
});

redis.once('ready', () => console.log('Redis connected.'));

// Graceful shutdown: stop taking requests, let running jobs finish, close Redis.
async function shutdown(signal) {
  console.log(`\n${signal} received, shutting down…`);
  server.close();
  await Promise.allSettled([worker?.close(), queue.close(), queueEvents.close(), redis.quit()]);
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
