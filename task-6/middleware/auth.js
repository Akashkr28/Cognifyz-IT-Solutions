// Authentication: who are you? (verify the JWT)
// Authorization:  what may you do? (role and ownership checks)

const jwt = require('jsonwebtoken');
const User = require('../models/User');

const COOKIE = 'token';

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  });
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true, // JavaScript in the page cannot read it (protects against XSS token theft)
    sameSite: 'strict', // not sent on cross-site requests (protects against CSRF)
    secure: process.env.NODE_ENV === 'production',
    maxAge: 2 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' });
}

// Accepts the token from the cookie (browser) or an Authorization: Bearer header (API clients).
async function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const token = req.cookies[COOKIE] || (header.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return res.status(401).json({ error: 'Please log in.' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    // Re-load the user so a deleted user or changed role takes effect immediately.
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
    req.user = user;
    next();
  } catch {
    clearAuthCookie(res);
    res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'You do not have permission to do that.' });

module.exports = { signToken, setAuthCookie, clearAuthCookie, requireAuth, requireRole };
