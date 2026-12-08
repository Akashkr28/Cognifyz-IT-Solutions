// Level 2 · Task 4 — the views. Each view builds DOM nodes from data
// and wires up its own event listeners.

import { createRouter } from './router.js';
import { passwordStrength, validateMember, SKILLS } from './validators.js';

// ---------- helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);

// Build an element: h('div', { class: 'x', onclick: fn }, child1, 'text', ...)
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (value !== false && value != null) el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child != null && child !== false) el.append(child instanceof Node ? child : document.createTextNode(child));
  }
  return el;
}

// Toasts come from ui.js (shared theme helpers).
const toast = (message, type = 'success') => ui.toast(message, type);

const debounce = (fn, ms) => {
  let id;
  return (...args) => { clearTimeout(id); id = setTimeout(() => fn(...args), ms); };
};

async function api(url, options = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  const body = res.status === 204 ? null : await res.json();
  if (!res.ok) throw Object.assign(new Error('Request failed'), { status: res.status, body });
  return body;
}

async function refreshCount() {
  const members = await api('/api/members');
  $('#memberCount').textContent = members.length;
}

// ---------- views ----------
function HomeView(root) {
  root.append(
    h('div', { class: 'hero-card text-center' },
      h('span', { class: 'ui-eyebrow mb-3' }, 'Level 2 · Task 4'),
      h('h1', { class: 'display-4 fw-bold mt-3' }, 'Where developers ', h('span', { class: 'ui-grad-text' }, 'level up.')),
      h('p', { class: 'lead text-muted mx-auto', style: 'max-width:560px' }, 'A single-page app: the URL changes, the page never reloads, and every field is validated as you type.'),
      h('div', { class: 'd-flex flex-wrap justify-content-center gap-3 mt-4' },
        h('a', { href: '/register', class: 'btn btn-primary btn-lg', 'data-link': true }, 'Join the club →'),
        h('a', { href: '/members', class: 'btn btn-soft btn-lg', 'data-link': true }, 'Browse members'))),
    h('div', { class: 'row g-4 mt-2' },
      [
        ['🔐', 'Password strength', 'A live meter checks 7 rules as you type.'],
        ['⚡', 'Instant feedback', 'Each field is validated on input, with messages added to the DOM.'],
        ['🧭', 'Client routing', 'pushState + popstate: back and forward buttons just work.'],
      ].map(([icon, title, text]) =>
        h('div', { class: 'col-md-4' },
          h('div', { class: 'card h-100 ui-lift' },
            h('div', { class: 'card-body p-4' },
              h('div', { class: 'feature-icon' }, icon),
              h('h2', { class: 'h5 mt-2' }, title),
              h('p', { class: 'text-muted mb-0' }, text))))))
  );
}

function RegisterView(root) {
  const form = h('form', { class: 'card p-4 p-md-5', novalidate: true });

  const field = (name, label, input, hint = '') =>
    h('div', { class: 'mb-3', 'data-field': name },
      h('label', { class: 'form-label fw-semibold', for: name }, label),
      input,
      hint && h('div', { class: 'form-text' }, hint),
      h('div', { class: 'invalid-feedback', id: `${name}-error` }));

  const input = (name, type = 'text', extra = {}) =>
    h('input', { class: 'form-control', id: name, name, type, 'aria-describedby': `${name}-error`, ...extra });

  // Skills as toggleable chips (dynamic DOM).
  const selectedSkills = new Set();
  const skillCounter = h('span', { class: 'ui-chip ms-2' }, '0 / 5');
  const chips = h('div', { class: 'd-flex flex-wrap gap-2', id: 'skills', role: 'group', 'aria-describedby': 'skills-error' },
    SKILLS.map((skill) =>
      h('button', {
        type: 'button', class: 'btn btn-sm btn-soft chip', 'aria-pressed': 'false',
        onclick: (e) => {
          const btn = e.currentTarget;
          if (selectedSkills.has(skill)) selectedSkills.delete(skill);
          else if (selectedSkills.size < 5) selectedSkills.add(skill);
          else return toast('You can pick up to 5 skills.', 'warning');
          const on = selectedSkills.has(skill);
          btn.classList.toggle('btn-primary', on);
          btn.classList.toggle('btn-soft', !on);
          btn.setAttribute('aria-pressed', String(on));
          skillCounter.textContent = `${selectedSkills.size} / 5`;
          validateField('skills');
        },
      }, skill)));

  // Password strength meter (dynamic DOM).
  const meterBar = h('div', { class: 'progress-bar', role: 'progressbar', style: 'width:0%' });
  const meterLabel = h('small', { class: 'fw-semibold' }, '');
  const checklist = h('ul', { class: 'list-unstyled small mt-2 mb-0 checklist' });
  const togglePw = h('button', { type: 'button', class: 'btn btn-soft', 'aria-label': 'Show password' }, 'Show');
  const pwInput = input('password', 'password', { autocomplete: 'new-password' });
  togglePw.addEventListener('click', () => {
    const show = pwInput.type === 'password';
    pwInput.type = show ? 'text' : 'password';
    togglePw.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    togglePw.textContent = show ? 'Hide' : 'Show';
  });

  const bio = h('textarea', { class: 'form-control', id: 'bio', name: 'bio', rows: 3, maxlength: 220, 'aria-describedby': 'bio-error' });
  const bioCount = h('div', { class: 'form-text text-end' }, '0 / 200');

  const usernameStatus = h('div', { class: 'form-text' });
  const preview = h('div', { class: 'card p-4 preview' });

  form.append(
    h('div', { class: 'row' },
      h('div', { class: 'col-md-6' }, field('name', 'Full name', input('name', 'text', { autocomplete: 'name' }))),
      h('div', { class: 'col-md-6' }, field('username', 'Username', input('username', 'text', { autocomplete: 'username' }), usernameStatus))),
    h('div', { class: 'row' },
      h('div', { class: 'col-md-6' }, field('email', 'Email', input('email', 'email', { autocomplete: 'email' }))),
      h('div', { class: 'col-md-6' }, field('dob', 'Date of birth', input('dob', 'date')))),
    field('website', 'Website (optional)', input('website', 'url', { placeholder: 'https://' })),
    h('div', { class: 'mb-3', 'data-field': 'skills' },
      h('label', { class: 'form-label fw-semibold' }, 'Skills (2–5)', skillCounter),
      chips,
      h('div', { class: 'invalid-feedback', id: 'skills-error' })),
    h('div', { class: 'mb-3', 'data-field': 'bio' },
      h('label', { class: 'form-label fw-semibold', for: 'bio' }, 'Short bio (optional)'),
      bio, bioCount,
      h('div', { class: 'invalid-feedback', id: 'bio-error' })),
    h('div', { class: 'row' },
      h('div', { class: 'col-md-6' },
        h('div', { class: 'mb-3', 'data-field': 'password' },
          h('label', { class: 'form-label fw-semibold', for: 'password' }, 'Password'),
          h('div', { class: 'input-group has-validation' }, pwInput, togglePw,
            h('div', { class: 'invalid-feedback', id: 'password-error' })),
          h('div', { class: 'progress mt-2', style: 'height:8px' }, meterBar),
          h('div', { class: 'd-flex justify-content-between mt-1' }, h('small', { class: 'text-muted' }, 'Strength'), meterLabel),
          checklist)),
      h('div', { class: 'col-md-6' },
        field('confirmPassword', 'Confirm password', input('confirmPassword', 'password', { autocomplete: 'new-password' })))),
    h('button', { type: 'submit', class: 'btn btn-primary btn-lg w-100 mt-3' }, 'Create account')
  );

  root.append(
    h('div', { class: 'mb-4' },
      h('h1', { class: 'h2 fw-bold mb-1' }, 'Join DevClub'),
      h('p', { class: 'text-muted mb-0' }, 'Takes about a minute. Your card on the right updates as you type.')),
    h('div', { class: 'row g-4' },
      h('div', { class: 'col-lg-8' }, form),
      h('div', { class: 'col-lg-4' },
        h('div', { class: 'sticky-lg-top', style: 'top:80px' },
          h('h2', { class: 'h6 text-uppercase text-muted small fw-semibold', style: 'letter-spacing:.06em' }, 'Live preview'), preview)))
  );

  const touched = new Set();
  const values = () => ({
    name: form.elements.name.value,
    username: form.elements.username.value,
    email: form.elements.email.value,
    dob: form.elements.dob.value,
    website: form.elements.website.value,
    bio: bio.value,
    skills: [...selectedSkills],
    password: pwInput.value,
    confirmPassword: form.elements.confirmPassword.value,
  });

  // Show or clear the error for one field.
  function showError(name, message) {
    const wrap = $(`[data-field="${name}"]`, form);
    const control = wrap.querySelector('.form-control') || wrap.querySelector('#skills');
    $(`#${name}-error`, form).textContent = message || '';
    control.classList.toggle('is-invalid', !!message);
    control.classList.toggle('is-valid', !message && name !== 'skills');
    $(`#${name}-error`, form).style.display = message ? 'block' : '';
  }

  function validateField(name) {
    touched.add(name);
    const { errors } = validateMember(values());
    showError(name, errors[name]);
  }

  function updateMeter() {
    const { score, label, checks } = passwordStrength(pwInput.value, values());
    const colors = ['bg-secondary', 'bg-danger', 'bg-warning', 'bg-info', 'bg-success'];
    meterBar.className = `progress-bar ${colors[score]}`;
    meterBar.style.width = `${(score / 4) * 100}%`;
    meterLabel.textContent = pwInput.value ? label : '';
    checklist.replaceChildren(...checks.map((c) =>
      h('li', { class: c.ok ? 'ok' : 'text-muted' }, h('span', { class: 'tick' }, c.ok ? '✓' : ''), c.label)));
  }

  function updatePreview() {
    const v = values();
    preview.replaceChildren(
      h('div', { class: 'preview-banner' }),
      h('div', { class: 'mb-3' },
        h('div', { class: 'avatar avatar-lg mb-2', style: 'margin-top:-32px' }, (v.name.trim()[0] || '?').toUpperCase()),
        h('div', {},
          h('div', { class: 'fw-semibold' }, v.name.trim() || 'Your name'),
          h('div', { class: 'text-muted small' }, v.username ? `@${v.username.toLowerCase()}` : '@username'))),
      h('p', { class: 'small mb-2' }, v.bio || 'Your bio will appear here.'),
      h('div', { class: 'd-flex flex-wrap gap-1' }, v.skills.map((s) => h('span', { class: 'ui-chip tone-info' }, s))));
  }

  const checkUsername = debounce(async () => {
    const u = form.elements.username.value.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,16}$/.test(u)) return (usernameStatus.textContent = '');
    const { available } = await api(`/api/username-available/${encodeURIComponent(u)}`);
    usernameStatus.textContent = available ? '✓ Available' : '✗ Already taken';
    usernameStatus.className = `form-text ${available ? 'text-success' : 'text-danger'}`;
  }, 350);

  form.addEventListener('input', (e) => {
    const name = e.target.name;
    if (name === 'password') updateMeter();
    if (name === 'bio') {
      bioCount.textContent = `${bio.value.length} / 200`;
      bioCount.classList.toggle('text-danger', bio.value.length > 200);
    }
    if (name === 'username') checkUsername();
    if (touched.has(name)) validateField(name);
    if (name === 'password' && touched.has('confirmPassword')) validateField('confirmPassword');
    updatePreview();
  });
  form.addEventListener('focusout', (e) => e.target.name && validateField(e.target.name));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateMember(values());
    ['name', 'username', 'email', 'dob', 'website', 'skills', 'bio', 'password', 'confirmPassword'].forEach((n) => {
      touched.add(n);
      showError(n, errors[n]);
    });
    if (!isValid) {
      form.querySelector('.is-invalid')?.focus();
      return toast('Please fix the highlighted fields.', 'danger');
    }

    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    button.textContent = 'Creating…';
    try {
      const member = await api('/api/members', { method: 'POST', body: JSON.stringify(values()) });
      toast(`Welcome aboard, ${member.name}!`);
      await refreshCount();
      router.navigate('/members');
    } catch (err) {
      // Server-side validation errors come back in the same shape.
      Object.entries(err.body?.errors || {}).forEach(([n, m]) => showError(n, m));
      toast('The server rejected the form.', 'danger');
    } finally {
      button.disabled = false;
      button.textContent = 'Create account';
    }
  });

  updateMeter();
  updatePreview();
}

async function MembersView(root) {
  const list = h('div', { class: 'row g-3' });
  const search = h('input', { class: 'form-control', type: 'search', placeholder: 'Search by name, username or skill…', 'aria-label': 'Search members' });
  const sort = h('select', { class: 'form-select', 'aria-label': 'Sort members' },
    h('option', { value: 'new' }, 'Newest first'),
    h('option', { value: 'name' }, 'Name A–Z'));
  const empty = h('div', { class: 'ui-empty d-none' }, h('span', { class: 'ui-empty-icon' }, '🔍'), 'No members match your search.');

  root.append(
    h('div', { class: 'd-flex flex-wrap justify-content-between align-items-center gap-3 mb-4' },
      h('div', {}, h('h1', { class: 'h2 fw-bold mb-1' }, 'Members'), h('p', { class: 'text-muted mb-0' }, 'Everyone who has joined the club')),
      h('div', { class: 'd-flex gap-2 flex-grow-1 flex-md-grow-0' }, search, sort)),
    list, empty);

  let members = await api('/api/members');

  function draw() {
    const q = search.value.trim().toLowerCase();
    const shown = members
      .filter((m) => [m.name, m.username, ...m.skills].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (sort.value === 'name' ? a.name.localeCompare(b.name) : new Date(b.joinedAt) - new Date(a.joinedAt)));

    empty.classList.toggle('d-none', shown.length > 0);
    list.replaceChildren(...shown.map((m) =>
      h('div', { class: 'col-md-6 col-lg-4 member-enter' },
        h('div', { class: 'card h-100 ui-lift' },
          h('div', { class: 'card-body' },
            h('div', { class: 'd-flex align-items-center gap-3 mb-2' },
              h('div', { class: 'avatar' }, m.name[0].toUpperCase()),
              h('div', { class: 'flex-grow-1' },
                h('div', { class: 'fw-semibold' }, m.name),
                h('div', { class: 'text-muted small' }, `@${m.username}`)),
              h('button', {
                class: 'btn btn-sm btn-ghost', 'aria-label': `Remove ${m.name}`, title: 'Remove member',
                onclick: async (e) => {
                  const card = e.currentTarget.closest('.col-md-6');
                  const ok = await ui.confirm({ title: `Remove ${m.name}?`, message: 'They will disappear from the members list.', confirmText: 'Remove' });
                  if (!ok) return;
                  card.classList.add('member-leave');
                  await api(`/api/members/${m.id}`, { method: 'DELETE' });
                  members = members.filter((x) => x.id !== m.id);
                  card.addEventListener('animationend', draw, { once: true });
                  refreshCount();
                  ui.toast(`${m.name} was removed.`, 'info');
                },
              }, '✕')),
            m.bio && h('p', { class: 'small mb-2' }, m.bio),
            h('div', { class: 'd-flex flex-wrap gap-1' }, m.skills.map((s) => h('span', { class: 'ui-chip' }, s))))))));
  }

  search.addEventListener('input', draw);
  sort.addEventListener('change', draw);
  draw();
}

function AboutView(root) {
  const items = [
    ['🧠', 'Complex validation', 'The same rules (validators.js) run in the browser and on the server, so they cannot drift apart.'],
    ['🧩', 'Dynamic DOM', 'Live preview, skill chips, counters, the strength meter and filtering are all built with JavaScript.'],
    ['🧭', 'Client-side routing', 'history.pushState changes the URL; popstate makes Back and Forward work without a reload.'],
  ];
  root.append(
    h('h1', { class: 'h2 fw-bold mb-1' }, 'About this task'),
    h('p', { class: 'text-muted mb-4' }, 'Level 2 · Task 4: complex form validation and dynamic DOM manipulation.'),
    h('div', { class: 'd-grid gap-3' }, items.map(([icon, title, text]) =>
      h('div', { class: 'card ui-lift' },
        h('div', { class: 'card-body d-flex gap-3 align-items-start p-4' },
          h('div', { class: 'feature-icon mb-0' }, icon),
          h('div', {}, h('h2', { class: 'h6 fw-bold mb-1' }, title), h('p', { class: 'text-muted mb-0' }, text)))))));
}

function NotFoundView(root) {
  root.append(
    h('div', { class: 'text-center py-5' },
      h('h1', { class: 'display-1 fw-bold' }, '404'),
      h('p', { class: 'lead' }, 'This route does not exist in the app.'),
      h('a', { href: '/', class: 'btn btn-primary', 'data-link': true }, 'Go home')));
}

// ---------- boot ----------
const router = createRouter(
  { '/': HomeView, '/register': RegisterView, '/members': MembersView, '/about': AboutView },
  {
    outlet: $('#app'),
    notFound: NotFoundView,
    onChange(path) {
      document.querySelectorAll('#nav .nav-link').forEach((a) => {
        const active = a.getAttribute('href') === path;
        a.classList.toggle('active', active);
        if (active) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
      const menu = $('#nav');
      if (menu.classList.contains('show')) bootstrap.Collapse.getOrCreateInstance(menu).hide();
    },
  }
);

router.render();
refreshCount();
