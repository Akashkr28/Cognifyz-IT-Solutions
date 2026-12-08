// A tiny client-side router built on the History API.
// Clicking a link with [data-link] changes the URL with pushState and
// renders the matching view: no full page reload.

export function createRouter(routes, { outlet, notFound, onChange }) {
  async function render() {
    const path = window.location.pathname;
    const view = routes[path] || notFound;

    outlet.classList.remove('page-enter');
    outlet.innerHTML = '';
    await view(outlet);
    void outlet.offsetWidth; // restart the CSS animation
    outlet.classList.add('page-enter');

    outlet.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    onChange?.(path);
  }

  function navigate(url) {
    if (url === window.location.pathname) return;
    history.pushState({}, '', url);
    render();
  }

  // Intercept clicks on internal links.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-link]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(link.getAttribute('href'));
  });

  // Back / forward buttons.
  window.addEventListener('popstate', render);

  return { navigate, render };
}
