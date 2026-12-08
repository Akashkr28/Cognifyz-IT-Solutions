// OAuth 2.0 "authorization code" flow with GitHub, written out by hand so
// every step is visible:
//
//  1. /auth/github           → redirect the browser to GitHub with our client_id + a random `state`
//  2. user approves on GitHub → GitHub redirects back to /auth/github/callback?code=…&state=…
//  3. we check `state` (CSRF protection), then exchange `code` + client_secret for an access token
//     (server-to-server: the secret never reaches the browser)
//  4. we call GET /user with the token, and keep user + token in the server-side session

const crypto = require('crypto');
const express = require('express');
const { AppError, asyncHandler } = require('../lib/errors');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET } = process.env;
const enabled = Boolean(GITHUB_CLIENT_ID && GITHUB_CLIENT_SECRET);

const callbackUrl = (req) => `${req.protocol}://${req.get('host')}/auth/github/callback`;

router.get('/github', authLimiter, (req, res) => {
  if (!enabled) throw new AppError(503, 'GitHub sign-in is not configured. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to .env.');

  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;

  const params = new URLSearchParams({
    client_id: GITHUB_CLIENT_ID,
    redirect_uri: callbackUrl(req),
    scope: 'read:user', // ask for the least access we need
    state,
    allow_signup: 'false',
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params}`);
});

router.get('/github/callback', authLimiter, asyncHandler(async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';
  const { error } = req.query;
  if (error) return res.redirect(`/?auth_error=${encodeURIComponent(String(error))}`);

  const expected = req.session.oauthState;
  delete req.session.oauthState;
  if (!code || !state || !expected || state.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(state), Buffer.from(expected))) {
    return res.redirect('/?auth_error=state_mismatch');
  }

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: GITHUB_CLIENT_ID, client_secret: GITHUB_CLIENT_SECRET, code, redirect_uri: callbackUrl(req) }),
    signal: AbortSignal.timeout(8000),
  });
  const token = await tokenRes.json().catch(() => ({}));
  if (!token.access_token) return res.redirect(`/?auth_error=${encodeURIComponent(token.error || 'token_exchange_failed')}`);

  const userRes = await fetch('https://api.github.com/user', {
    headers: { Authorization: `Bearer ${token.access_token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'internship-task-7' },
    signal: AbortSignal.timeout(8000),
  });
  if (!userRes.ok) return res.redirect('/?auth_error=profile_fetch_failed');
  const profile = await userRes.json();

  // New session id after login prevents session fixation.
  req.session.regenerate((err) => {
    if (err) return res.redirect('/?auth_error=session');
    req.session.accessToken = token.access_token;
    req.session.user = { login: profile.login, name: profile.name, avatar: profile.avatar_url };
    res.redirect('/');
  });
}));

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('sid');
    res.status(204).end();
  });
});

router.get('/me', (req, res) => res.json({ user: req.session.user || null, oauthEnabled: enabled }));

module.exports = router;
