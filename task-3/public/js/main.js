// Small enhancements for Task 3. The page still works without this file.

// Navbar turns into frosted glass after scrolling.
const nav = document.querySelector('.glass-nav');
const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 40);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Close the mobile menu after a link is tapped.
document.querySelectorAll('#nav .nav-link').forEach((link) =>
  link.addEventListener('click', () => {
    const menu = document.getElementById('nav');
    if (menu.classList.contains('show')) bootstrap.Collapse.getOrCreateInstance(menu).hide();
  })
);

// Count a number up from 0 to its data-count value.
function countUp(el) {
  const target = Number(el.dataset.count);
  const suffix = el.dataset.suffix || '';
  const start = performance.now();
  const duration = 1400;
  const tick = (now) => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(target * eased) + suffix;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Reveal elements as they scroll into view.
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in-view');
      entry.target.querySelectorAll('.stat').forEach(countUp);
      observer.unobserve(entry.target);
    });
  },
  { threshold: 0.15 }
);
document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// Highlight the nav link of the section in view.
const links = [...document.querySelectorAll('#nav .nav-link')];
const sectionObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((l) => l.classList.toggle('active', l.getAttribute('href') === `#${entry.target.id}`));
    });
  },
  { rootMargin: '-45% 0px -50% 0px' }
);
document.querySelectorAll('header[id], section[id]').forEach((s) => sectionObserver.observe(s));

// Tap to flip on touch screens.
document.querySelectorAll('.flip-card').forEach((card) => card.addEventListener('click', () => card.classList.toggle('flipped')));

// Bootstrap's validation styles.
document.querySelectorAll('.needs-validation').forEach((form) =>
  form.addEventListener('submit', (e) => {
    if (!form.checkValidity()) {
      e.preventDefault();
      e.stopPropagation();
    }
    form.classList.add('was-validated');
  })
);

// Reading-progress bar and back-to-top button.
const progress = document.querySelector('.scroll-progress');
const toTop = document.querySelector('.to-top');
const onScrollExtras = () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.setProperty('--p', max > 0 ? scrollY / max : 0);
  toTop.classList.toggle('show', scrollY > 600);
};
window.addEventListener('scroll', onScrollExtras, { passive: true });
onScrollExtras();
