// Level 4 · Task 7 — Advanced API Usage and External API Integration

require('dotenv').config();
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const { AppError } = require('./lib/errors');
const { apiLimiter, externalLimiter } = require('./middleware/rateLimit');

const app = express();
const PORT = process.env.PORT || 3007;

app.set('trust proxy', 1); // correct req.ip behind a proxy (needed for per-IP rate limits)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        imgSrc: ["'self'", 'data:', 'https://avatars.githubusercontent.com'],
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
  })
);
app.use(express.json({ limit: '10kb' }));
app.use(
  session({
    name: 'sid',
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000 },
  })
);
app.use(express.static(path.join(__dirname, 'public')));

// Every response carries an id, so a user can quote it when reporting an error.
app.use((req, res, next) => {
  req.id = crypto.randomUUID().slice(0, 8);
  res.set('X-Request-Id', req.id);
  next();
});

app.use('/auth', require('./routes/auth'));
app.use('/api', apiLimiter);
app.use('/api/weather', externalLimiter, require('./routes/weather'));
app.use('/api/github', externalLimiter, require('./routes/github'));
app.get('/api/health', (req, res) => res.json({ ok: true, uptime: process.uptime() }));

app.use('/api', (req, res, next) => next(new AppError(404, `No route for ${req.method} ${req.originalUrl}`)));

// Central error handler — the single place errors become responses.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') err = new AppError(400, 'Request body is not valid JSON.');
  const status = err.status || 500;
  const known = err instanceof AppError && err.expose;

  if (status >= 500) console.error(`[${req.id}] ${req.method} ${req.originalUrl} →`, err);

  if (status === 429 && err.details?.windowSeconds) res.set('Retry-After', String(err.details.windowSeconds));

  const body = {
    error: {
      status,
      code: err.code || 'INTERNAL',
      message: known ? err.message : 'Something went wrong on our side.',
      ...(known && err.details ? { details: err.details } : {}),
      requestId: req.id,
    },
  };
  if (req.path.startsWith('/auth/') && !req.xhr && req.accepts('html')) {
    return res.redirect(`/?auth_error=${encodeURIComponent(body.error.message)}`);
  }
  res.status(status).json(body);
});

process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));

app.listen(PORT, () => {
  console.log(`Task 7 running → http://localhost:${PORT}`);
  if (!process.env.GITHUB_CLIENT_ID) console.log('ℹ  GitHub OAuth is off. See .env.example to enable "Sign in with GitHub".');
});
