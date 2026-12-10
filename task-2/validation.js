// Server-side validation. Never trust the browser: anyone can bypass the
// inline JS checks (curl, devtools), so every rule is enforced again here.

const COUNTRIES = ['India', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Other'];
const INTERESTS = ['Frontend', 'Backend', 'Databases', 'DevOps', 'UI/UX'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9]{10,13}$/;

function toArray(value) {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function validateRegistration(body) {
  const data = {
    name: (body.name || '').trim(),
    email: (body.email || '').trim().toLowerCase(),
    phone: (body.phone || '').replace(/[\s-]/g, ''),
    age: body.age === '' || body.age == null ? NaN : Number(body.age), // empty stays empty, not 0
    gender: body.gender || '',
    country: body.country || '',
    interests: toArray(body.interests),
    password: body.password || '',
    confirmPassword: body.confirmPassword || '',
    terms: body.terms === 'on',
  };

  const errors = {};

  if (data.name.length < 3 || data.name.length > 50) errors.name = 'Name must be 3–50 characters.';
  else if (!/^[A-Za-z .'-]+$/.test(data.name)) errors.name = 'Name may only contain letters, spaces, dots, hyphens and apostrophes.';

  if (!EMAIL_RE.test(data.email)) errors.email = 'Enter a valid email address.';

  if (!PHONE_RE.test(data.phone)) errors.phone = 'Phone must be 10–13 digits (optional leading +).';

  if (!Number.isInteger(data.age) || data.age < 16 || data.age > 60) errors.age = 'Age must be a whole number between 16 and 60.';

  if (!['Male', 'Female', 'Other'].includes(data.gender)) errors.gender = 'Select a gender.';

  if (!COUNTRIES.includes(data.country)) errors.country = 'Select a country from the list.';

  if (data.interests.length === 0) errors.interests = 'Pick at least one interest.';
  else if (data.interests.some((i) => !INTERESTS.includes(i))) errors.interests = 'Unknown interest selected.';

  if (data.password.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (data.password !== data.confirmPassword) errors.confirmPassword = 'Passwords do not match.';

  if (!data.terms) errors.terms = 'You must accept the terms.';

  return { data, errors, isValid: Object.keys(errors).length === 0 };
}

module.exports = { validateRegistration, COUNTRIES, INTERESTS };
