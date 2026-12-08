// Level 1 · Task 2 — Inline Styles, Basic Interaction, and Server-Side Validation

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { validateRegistration, COUNTRIES, INTERESTS } = require('./validation');

const app = express();
const PORT = process.env.PORT || 3002;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));

// Temporary server-side storage: lives in memory, cleared when the server restarts.
const registrations = [];

const renderForm = (res, { values = {}, errors = {}, status = 200 } = {}) =>
  res.status(status).render('index', { values, errors, COUNTRIES, INTERESTS, count: registrations.length });

app.get('/', (req, res) => renderForm(res));

app.post('/register', (req, res) => {
  const { data, errors, isValid } = validateRegistration(req.body);

  if (!isValid) {
    // Re-render the form with the user's values (minus passwords) and the error messages.
    const { password, confirmPassword, ...safeValues } = data;
    return renderForm(res, { values: safeValues, errors, status: 422 });
  }

  if (registrations.some((r) => r.email === data.email)) {
    const { password, confirmPassword, ...safeValues } = data;
    return renderForm(res, { values: safeValues, errors: { email: 'This email is already registered.' }, status: 409 });
  }

  // Never store a plain-text password, even in a toy app.
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = crypto.scryptSync(data.password, salt, 64).toString('hex');

  const record = {
    id: registrations.length + 1,
    name: data.name,
    email: data.email,
    phone: data.phone,
    age: data.age,
    gender: data.gender,
    country: data.country,
    interests: data.interests,
    passwordHash: `${salt}:${passwordHash}`,
    createdAt: new Date(),
  };
  registrations.push(record);

  res.render('success', { record });
});

app.get('/registrations', (req, res) => {
  res.render('registrations', { registrations });
});

app.listen(PORT, () => console.log(`Task 2 running → http://localhost:${PORT}`));
