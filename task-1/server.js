// Level 1 · Task 1 — HTML Structure and Basic Server Interaction
// Express server + EJS server-side rendering + a form-submission endpoint.

const path = require('path');
const express = require('express');

const app = express();
const PORT = process.env.PORT || 3001;

// Template engine: EJS renders HTML on the server.
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Parse URL-encoded bodies (what a normal <form method="POST"> sends).
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// GET / — render the form.
app.get('/', (req, res) => {
  res.render('index', { title: 'Contact Form' });
});

// POST /submit — handle the form submission and render a dynamic result page.
app.post('/submit', (req, res) => {
  const { name = '', email = '', course = '', message = '' } = req.body;

  res.render('result', {
    title: 'Submission Received',
    submission: {
      name: name.trim(),
      email: email.trim(),
      course,
      message: message.trim(),
      submittedAt: new Date().toLocaleString(),
    },
  });
});

app.use((req, res) => res.status(404).render('result', { title: 'Not Found', submission: null }));

app.listen(PORT, () => console.log(`Task 1 running → http://localhost:${PORT}`));
