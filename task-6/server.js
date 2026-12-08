// Level 3 · Task 6 — Database Integration and User Authentication

require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { requireAuth, requireRole } = require('./middleware/auth');

const PORT = process.env.PORT || 3006;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cognifyz_task6';

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set in production');
  process.env.JWT_SECRET = require('crypto').randomBytes(48).toString('hex');
  console.warn('⚠  JWT_SECRET not set: using a random one (everyone is logged out on restart). Copy .env.example to .env.');
}

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        // Safari would otherwise rewrite http://localhost requests to https and break the page.
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
  })
);
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/tasks', requireAuth, require('./routes/tasks'));
app.use('/api/admin', requireAuth, requireRole('admin'), require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ error: `No route for ${req.method} ${req.originalUrl}` }));

// Central error handler: turn Mongoose errors into clean JSON.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, e.message]));
    return res.status(422).json({ error: 'Validation failed', errors });
  }
  if (err instanceof mongoose.Error.CastError) return res.status(422).json({ error: `Invalid value for ${err.path}` });
  if (err.code === 11000) return res.status(409).json({ error: 'Duplicate value', errors: err.keyValue });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

connectDB(MONGO_URI)
  .then(() => app.listen(PORT, () => console.log(`Task 6 running → http://localhost:${PORT}`)))
  .catch((err) => {
    console.error(`Could not connect to MongoDB at ${MONGO_URI}\n→ ${err.message}`);
    console.error('Start MongoDB first, e.g.  brew services start mongodb-community');
    process.exit(1);
  });
