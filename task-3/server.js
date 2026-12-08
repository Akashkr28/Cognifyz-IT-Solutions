// Level 2 · Task 3 — Advanced CSS Styling and Responsive Design
// The server stays simple; the work in this task is in views/ and public/css/.

const path = require('path');
const express = require('express');

const app = express();
const PORT = process.env.PORT || 3003;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Page content is data, so the template just loops over it.
const features = [
  { icon: '⚡', title: 'Server-side rendering', text: 'Pages are built with EJS on an Express server and arrive ready to read.' },
  { icon: '📱', title: 'Responsive layout', text: 'The Bootstrap grid plus custom breakpoints adapt every section from phone to desktop.' },
  { icon: '🎨', title: 'Motion & polish', text: 'CSS transitions, keyframe animations and scroll reveals make the interface feel alive.' },
  { icon: '🔒', title: 'Validated input', text: 'Every form is checked in the browser for speed and on the server for safety.' },
  { icon: '🧩', title: 'Reusable partials', text: 'Header, footer and cards are EJS partials so every page stays consistent.' },
  { icon: '🚀', title: 'Fast by default', text: 'Static assets are cached and the CSS is small: no build step required.' },
];

const tracks = [
  { level: 'Level 1', name: 'Beginner', topics: ['HTML forms', 'Express server', 'EJS templates', 'Validation'], color: 'primary' },
  { level: 'Level 2', name: 'Intermediate', topics: ['Advanced CSS', 'Bootstrap', 'DOM manipulation', 'Client routing'], color: 'success' },
  { level: 'Level 3', name: 'Advanced', topics: ['REST APIs', 'CRUD', 'MongoDB', 'Authentication'], color: 'warning' },
  { level: 'Level 4', name: 'Expert', topics: ['OAuth', 'External APIs', 'Rate limiting', 'Redis & queues'], color: 'danger' },
];

const messages = [];

app.get('/', (req, res) => {
  res.render('index', { features, tracks, sent: req.query.sent === '1', error: null, values: {} });
});

app.post('/contact', (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim();
  const message = (req.body.message || '').trim();

  let error = null;
  if (name.length < 2) error = 'Please enter your name.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) error = 'Please enter a valid email.';
  else if (message.length < 10) error = 'Message should be at least 10 characters.';

  if (error) {
    return res.status(422).render('index', { features, tracks, sent: false, error, values: { name, email, message } });
  }

  messages.push({ name, email, message, at: new Date() });
  // Post/Redirect/Get: refreshing the page will not resubmit the form.
  res.redirect('/?sent=1#contact');
});

app.listen(PORT, () => console.log(`Task 3 running → http://localhost:${PORT}`));
