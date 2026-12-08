const alertBox = document.getElementById('alert');

function showAlert(message) {
  alertBox.textContent = message || '';
  alertBox.classList.toggle('d-none', !message);
}

// Already logged in? Go straight to the board.
fetch('/api/auth/me').then((res) => res.ok && location.replace('/'));

async function submit(form, url) {
  showAlert('');
  form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
  const button = form.querySelector('[type=submit]');
  button.disabled = true;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return location.replace('/');

    const errors = body.errors || {};
    Object.entries(errors).forEach(([field, message]) => {
      form.elements[field]?.classList.add('is-invalid');
      const slot = form.querySelector(`[data-error="${field}"]`);
      if (slot) slot.textContent = message;
    });
    if (!Object.keys(errors).length) showAlert(body.error || 'Something went wrong.');
  } catch {
    showAlert('Could not reach the server.');
  } finally {
    button.disabled = false;
  }
}

document.getElementById('loginPane').addEventListener('submit', (e) => {
  e.preventDefault();
  submit(e.currentTarget, '/api/auth/login');
});
document.getElementById('registerPane').addEventListener('submit', (e) => {
  e.preventDefault();
  submit(e.currentTarget, '/api/auth/register');
});
document.querySelectorAll('[data-bs-toggle="pill"]').forEach((tab) => tab.addEventListener('shown.bs.tab', () => showAlert('')));

// Show / hide password buttons.
document.querySelectorAll('.reveal').forEach((btn) =>
  btn.addEventListener('click', () => {
    const input = btn.parentElement.querySelector('input');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Hide' : 'Show';
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  })
);

// Live password checklist (the server enforces the same rules).
const rules = { len: (v) => v.length >= 8, upper: (v) => /[A-Z]/.test(v), lower: (v) => /[a-z]/.test(v), digit: (v) => /\d/.test(v) };
document.getElementById('r-password').addEventListener('input', (e) => {
  document.querySelectorAll('#pwRules li').forEach((li) => li.classList.toggle('ok', rules[li.dataset.rule](e.target.value)));
});
