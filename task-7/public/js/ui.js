// ui.js: light/dark theme, toasts and a confirm dialog. No dependencies.
// Load it in <head> (not deferred) so the theme is set before the page paints.
(function () {
  const KEY = 'ui-theme';
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const saved = () => localStorage.getItem(KEY);
  const current = () => root.getAttribute('data-bs-theme');
  const apply = (theme) => root.setAttribute('data-bs-theme', theme);

  // 1. The user's saved choice wins; otherwise follow the operating system.
  apply(saved() || (media.matches ? 'dark' : 'light'));
  media.addEventListener('change', (e) => !saved() && apply(e.matches ? 'dark' : 'light'));

  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

  function paintToggles() {
    const dark = current() === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.innerHTML = dark ? SUN : MOON;
      btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      btn.title = btn.getAttribute('aria-label');
    });
  }

  // 2. Any element with data-theme-toggle becomes a light/dark switch.
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-theme-toggle]')) return;
    const next = current() === 'dark' ? 'light' : 'dark';
    localStorage.setItem(KEY, next);
    apply(next);
    paintToggles();
  });
  new MutationObserver(paintToggles).observe(root, { attributes: true, attributeFilter: ['data-bs-theme'] });

  // 3. Toasts: ui.toast('Saved', 'success' | 'danger' | 'warning' | 'info')
  const ICONS = { success: '✓', danger: '!', warning: '!', info: 'i' };
  function toast(message, type = 'success', timeout = 3500) {
    let box = document.querySelector('.ui-toasts');
    if (!box) {
      box = Object.assign(document.createElement('div'), { className: 'ui-toasts' });
      box.setAttribute('aria-live', 'polite');
      document.body.append(box);
    }
    const el = document.createElement('div');
    el.className = `ui-toast ${type}`;
    el.setAttribute('role', type === 'danger' ? 'alert' : 'status');
    el.innerHTML = '<span class="ui-toast-icon"></span><span class="ui-toast-text"></span><button class="ui-toast-close" aria-label="Dismiss">×</button>';
    el.querySelector('.ui-toast-icon').textContent = ICONS[type] || 'i';
    el.querySelector('.ui-toast-text').textContent = message; // text only: never HTML
    const close = () => {
      el.classList.add('leaving');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    };
    el.querySelector('.ui-toast-close').addEventListener('click', close);
    box.append(el);
    setTimeout(close, timeout);
  }

  // 4. Confirm dialog that returns a Promise<boolean>, built on native <dialog>.
  function confirm({ title = 'Are you sure?', message = '', confirmText = 'Confirm', tone = 'danger' } = {}) {
    return new Promise((resolve) => {
      const dialog = document.createElement('dialog');
      dialog.className = 'ui-dialog';
      dialog.innerHTML = `<form method="dialog"><h2></h2><p></p>
        <div class="d-flex justify-content-end gap-2">
          <button class="btn btn-soft" value="cancel">Cancel</button>
          <button class="btn btn-${tone}" value="ok"></button>
        </div></form>`;
      dialog.querySelector('h2').textContent = title;
      dialog.querySelector('p').textContent = message;
      dialog.querySelector('[value=ok]').textContent = confirmText;
      dialog.addEventListener('close', () => {
        resolve(dialog.returnValue === 'ok');
        dialog.remove();
      });
      document.body.append(dialog);
      dialog.showModal();
      dialog.querySelector('[value=ok]').focus();
    });
  }

  window.ui = { toast, confirm };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintToggles);
  else paintToggles();
})();
