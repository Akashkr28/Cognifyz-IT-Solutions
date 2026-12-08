// Rate limiting protects our server and keeps us inside the quotas of the
// third-party APIs we call. Clients get standard RateLimit-* headers so they
// can see how many requests they have left.

const { rateLimit } = require('express-rate-limit');
const { AppError } = require('../lib/errors');

const handler = (req, res, next, options) =>
  next(new AppError(429, `Too many requests. Try again in ${Math.ceil(options.windowMs / 1000)} seconds.`, {
    details: { limit: options.limit, windowSeconds: options.windowMs / 1000 },
  }));

// Logged-in GitHub users are keyed by account, everyone else by IP.
const keyGenerator = (req) => (req.session?.user ? `gh:${req.session.user.login}` : req.ip);

// Whole API: 100 requests per 15 minutes.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator,
  handler,
});

// External lookups are expensive: 10 per minute (20 when signed in).
const externalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: (req) => (req.session?.user ? 20 : 10),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator,
  handler,
});

// Login attempts.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, handler });

module.exports = { apiLimiter, externalLimiter, authLimiter };
