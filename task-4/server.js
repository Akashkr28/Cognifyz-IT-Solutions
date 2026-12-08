// Level 2 · Task 4 — Complex Form Validation and Dynamic DOM Manipulation
// A single-page app: Express serves one HTML shell plus a small JSON API,
// and the browser handles routing between "pages" with the History API.

import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { validateMember } from './public/js/validators.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3004;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const members = [
  { id: 1, name: 'Ada Lovelace', username: 'ada', email: 'ada@example.com', skills: ['JavaScript', 'Node.js', 'Git'], bio: 'First programmer.', website: '', joinedAt: new Date('2025-01-10') },
  { id: 2, name: 'Alan Turing', username: 'alan_t', email: 'alan@example.com', skills: ['HTML', 'CSS', 'React'], bio: 'Thinks machines can think.', website: '', joinedAt: new Date('2025-03-22') },
];
let nextId = 3;

const publicMember = ({ passwordHash, ...m }) => m;

app.get('/api/members', (req, res) => res.json(members.map(publicMember)));

// Lets the form warn "username taken" while the user is typing.
app.get('/api/username-available/:username', (req, res) => {
  const username = req.params.username.toLowerCase();
  res.json({ available: !members.some((m) => m.username === username) });
});

app.post('/api/members', (req, res) => {
  const { data, errors, isValid } = validateMember(req.body || {});
  if (members.some((m) => m.username === data.username)) errors.username = 'That username is taken.';
  if (members.some((m) => m.email === data.email)) errors.email = 'That email is already registered.';
  if (!isValid || Object.keys(errors).length) return res.status(422).json({ errors });

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(data.password, salt, 64).toString('hex');
  const member = {
    id: nextId++,
    name: data.name,
    username: data.username,
    email: data.email,
    website: data.website,
    skills: data.skills,
    bio: data.bio,
    passwordHash: `${salt}:${hash}`,
    joinedAt: new Date(),
  };
  members.push(member);
  res.status(201).json(publicMember(member));
});

app.delete('/api/members/:id', (req, res) => {
  const index = members.findIndex((m) => m.id === Number(req.params.id));
  if (index === -1) return res.status(404).json({ error: 'Not found' });
  members.splice(index, 1);
  res.status(204).end();
});

// History-API fallback: any non-API, non-file URL returns the SPA shell,
// so refreshing /members or /register still works.
app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`Task 4 running → http://localhost:${PORT}`));
