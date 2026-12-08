const express = require('express');
const User = require('../models/User');
const { signToken, setAuthCookie, clearAuthCookie, requireAuth } = require('../middleware/auth');

const router = express.Router();

// Same rule as the client: 8+ chars with upper, lower and a number.
const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

router.post('/register', async (req, res, next) => {
  try {
    const { name = '', email = '', password = '' } = req.body || {};
    const errors = {};
    if (String(name).trim().length < 2) errors.name = 'Name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim())) errors.email = 'Enter a valid email.';
    if (!STRONG.test(String(password))) errors.password = 'Use 8+ characters with upper- and lowercase letters and a number.';
    if (Object.keys(errors).length) return res.status(422).json({ error: 'Validation failed', errors });

    if (await User.exists({ email: String(email).toLowerCase().trim() })) {
      return res.status(409).json({ error: 'Validation failed', errors: { email: 'An account with this email already exists.' } });
    }

    // The very first account becomes the admin, so the demo has one without extra setup.
    const role = (await User.estimatedDocumentCount()) === 0 ? 'admin' : 'user';
    const user = await User.create({ name, email, password, role });

    setAuthCookie(res, signToken(user));
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email = '', password = '' } = req.body || {};
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');

    // Same message whether the email or the password is wrong: do not reveal which accounts exist.
    if (!user || !(await user.checkPassword(String(password)))) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }

    const token = signToken(user);
    setAuthCookie(res, token);
    res.json({ user, token }); // token also returned for API clients (Postman, curl)
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

module.exports = router;
