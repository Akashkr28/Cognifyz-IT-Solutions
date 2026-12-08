// Validation rules shared by the browser (imported as an ES module)
// and the server (server.js imports this same file). One source of truth.

export const SKILLS = ['HTML', 'CSS', 'JavaScript', 'Node.js', 'Express', 'MongoDB', 'React', 'Git'];

const COMMON_PASSWORDS = ['password', '12345678', 'qwerty123', 'iloveyou', 'admin123', 'letmein1', 'welcome1'];

// Returns { score: 0–4, label, checks: [{ id, label, ok }] }
export function passwordStrength(password = '', { name = '', email = '' } = {}) {
  const lower = password.toLowerCase();
  const personal = [name.split(' ')[0], email.split('@')[0]]
    .map((s) => (s || '').toLowerCase())
    .filter((s) => s.length >= 3);

  const checks = [
    { id: 'length', label: 'At least 8 characters', ok: password.length >= 8 },
    { id: 'upper', label: 'An uppercase letter', ok: /[A-Z]/.test(password) },
    { id: 'lower', label: 'A lowercase letter', ok: /[a-z]/.test(password) },
    { id: 'number', label: 'A number', ok: /\d/.test(password) },
    { id: 'symbol', label: 'A symbol (!@#$…)', ok: /[^A-Za-z0-9]/.test(password) },
    { id: 'common', label: 'Not a common password', ok: password.length > 0 && !COMMON_PASSWORDS.includes(lower) },
    { id: 'personal', label: 'Does not contain your name or email', ok: password.length > 0 && !personal.some((p) => lower.includes(p)) },
  ];

  const passed = checks.filter((c) => c.ok).length;
  let score = 0;
  if (password.length > 0) score = 1;
  if (passed >= 5) score = 2;
  if (passed >= 6) score = 3;
  if (passed === 7 && password.length >= 12) score = 4;
  const label = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][score];

  return { score, label, checks };
}

export function validateMember(input) {
  const data = {
    name: String(input.name ?? '').trim(),
    username: String(input.username ?? '').trim().toLowerCase(),
    email: String(input.email ?? '').trim().toLowerCase(),
    dob: String(input.dob ?? ''),
    website: String(input.website ?? '').trim(),
    skills: Array.isArray(input.skills) ? input.skills.map(String) : [],
    bio: String(input.bio ?? '').trim(),
    password: String(input.password ?? ''),
    confirmPassword: String(input.confirmPassword ?? ''),
  };
  const errors = {};

  if (!/^[A-Za-z][A-Za-z .'-]{1,49}$/.test(data.name)) errors.name = 'Use 2–50 letters (spaces, dots, hyphens allowed).';

  if (!/^[a-z0-9_]{3,16}$/.test(data.username)) errors.username = '3–16 characters: lowercase letters, numbers, underscore.';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errors.email = 'Enter a valid email address.';

  const dob = new Date(data.dob);
  if (!data.dob || Number.isNaN(dob.getTime())) errors.dob = 'Enter your date of birth.';
  else {
    const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
    if (age < 16) errors.dob = 'You must be at least 16.';
    else if (age > 100) errors.dob = 'Please check the year.';
  }

  if (data.website) {
    try {
      const url = new URL(data.website);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
    } catch {
      errors.website = 'Must be a full URL starting with http:// or https://';
    }
  }

  if (data.skills.length < 2) errors.skills = 'Pick at least 2 skills.';
  else if (data.skills.length > 5) errors.skills = 'Pick at most 5 skills.';
  else if (data.skills.some((s) => !SKILLS.includes(s))) errors.skills = 'Unknown skill.';

  if (data.bio.length > 200) errors.bio = 'Bio must be 200 characters or fewer.';

  const strength = passwordStrength(data.password, data);
  if (strength.score < 3) errors.password = 'Password is not strong enough. Meet at least 6 of the rules.';
  if (data.confirmPassword !== data.password) errors.confirmPassword = 'Passwords do not match.';

  return { data, errors, isValid: Object.keys(errors).length === 0 };
}
