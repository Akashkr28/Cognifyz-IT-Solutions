// Level 4 · Task 7 — front end. Calls only OUR server; the server talks to
// Open-Meteo and GitHub. Every response's status and rate-limit headers are shown.

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function log(method, url, status, ms, note = '') {
  const cls = status < 300 ? 'ok' : status === 429 ? 'warn' : 'bad';
  const line = document.createElement('div');
  line.innerHTML = `<span class="dim">${new Date().toLocaleTimeString()}</span> ${esc(method)} ${esc(url)} → <span class="${cls}">${status}</span> <span class="dim">${ms}ms ${esc(note)}</span>`;
  $('#log').prepend(line);
}

function quotaBar(label, remaining, limit, extra = '') {
  const pct = limit ? Math.round((remaining / limit) * 100) : 0;
  const color = pct > 50 ? 'bg-success' : pct > 20 ? 'bg-warning' : 'bg-danger';
  return `<div class="d-flex justify-content-between small"><span>${esc(label)}</span><span>${remaining} / ${limit} left ${extra}</span></div>
    <div class="progress" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${remaining}" aria-valuemin="0" aria-valuemax="${limit}"><div class="progress-bar ${color}" style="width:${pct}%"></div></div>`;
}

// Parse the draft-7 header: "limit=10, remaining=9, reset=60"
function showOurQuota(res) {
  const header = res.headers.get('RateLimit');
  if (!header) return;
  const parts = Object.fromEntries(header.split(',').map((p) => p.trim().split('=')));
  $('#ourQuota').innerHTML = quotaBar('External lookups this minute', Number(parts.remaining), Number(parts.limit), `· resets in ${parts.reset}s`);
}

async function api(url) {
  const started = performance.now();
  let res;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch {
    log('GET', url, 0, Math.round(performance.now() - started), 'network error');
    throw new Error('Could not reach the server.');
  }
  const body = await res.json().catch(() => ({}));
  log('GET', url, res.status, Math.round(performance.now() - started), body.error?.code || '');
  showOurQuota(res);
  if (!res.ok) {
    const err = new Error(body.error?.message || `HTTP ${res.status}`);
    Object.assign(err, { status: res.status, requestId: body.error?.requestId, retryAfter: res.headers.get('Retry-After') });
    throw err;
  }
  return body;
}

function errorBox(err) {
  const tone = err.status === 429 ? 'warning' : err.status === 404 || err.status === 400 ? 'secondary' : 'danger';
  return `<div class="alert alert-${tone} mb-0">
    <strong>${err.status ? `Error ${err.status}` : 'Error'}:</strong> ${esc(err.message)}
    ${err.retryAfter ? `<div class="small">Retry after ${esc(err.retryAfter)}s.</div>` : ''}
    ${err.requestId ? `<div class="small text-muted">Request id: ${esc(err.requestId)}</div>` : ''}
  </div>`;
}

// ---------- weather ----------
$('#weatherForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = $('#weatherOut');
  out.innerHTML = '<div class="ui-skeleton"></div>';
  try {
    const w = await api(`/api/weather?city=${encodeURIComponent(e.target.city.value.trim())}`);
    const c = w.current;
    out.innerHTML = `
      <div class="weather-hero ui-enter">
        <div class="d-flex justify-content-between align-items-start gap-3">
          <div>
            <div class="fw-semibold">${esc(w.place.name)}</div>
            <div class="small" style="opacity:.8">${esc([w.place.region, w.place.country].filter(Boolean).join(', '))}</div>
          </div>
          <div class="wx-icon">${c.icon}</div>
        </div>
        <div class="d-flex align-items-end justify-content-between gap-3 mt-2">
          <div class="big-temp">${Math.round(c.temperature)}${esc(c.units.temperature)}</div>
          <div class="text-end small" style="opacity:.9">${esc(c.summary)}<br>Feels like ${Math.round(c.feelsLike)}°</div>
        </div>
        <div class="d-flex gap-3 small mt-3" style="opacity:.9"><span>💧 ${c.humidity}%</span><span>💨 ${c.wind} ${esc(c.units.wind)}</span></div>
      </div>
      <div class="row row-cols-5 g-2">
        ${w.daily.map((d) => `
          <div class="col"><div class="day">
            <div class="small fw-semibold">${new Date(`${d.date}T12:00`).toLocaleDateString(undefined, { weekday: 'short' })}</div>
            <div class="fs-4" title="${esc(d.summary)}">${d.icon}</div>
            <div class="small">${Math.round(d.max)}° / <span class="text-muted">${Math.round(d.min)}°</span></div>
            <div class="small" style="color:#0ea5e9">☂ ${d.rainChance ?? 0}%</div>
          </div></div>`).join('')}
      </div>`;
  } catch (err) {
    out.innerHTML = errorBox(err);
  }
});

// ---------- GitHub ----------
$('#githubForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = $('#githubOut');
  out.innerHTML = '<div class="ui-skeleton"></div>';
  try {
    const g = await api(`/api/github/users/${encodeURIComponent(e.target.username.value.trim())}`);
    const p = g.profile;
    const q = g.githubQuota;
    $('#ghQuota').innerHTML = quotaBar(`GitHub quota (${q.authenticated ? 'signed in: your token' : 'anonymous: per IP'})`, q.remaining, q.limit);
    out.innerHTML = `
      <div class="d-flex gap-3 align-items-center mb-3 ui-enter">
        <img class="avatar" src="${esc(p.avatar)}" alt="">
        <div>
          <a class="h5 mb-0 d-block text-decoration-none" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name || p.login)}</a>
          <div class="text-muted small">@${esc(p.login)}${p.location ? ` · ${esc(p.location)}` : ''}</div>
          <div class="d-flex flex-wrap gap-1 mt-1"><span class="ui-chip">👥 ${p.followers.toLocaleString()} followers</span><span class="ui-chip">📦 ${p.publicRepos} repos</span></div>
        </div>
      </div>
      ${p.bio ? `<p class="small text-muted">${esc(p.bio)}</p>` : ''}
      <h3 class="small fw-semibold text-muted mb-2">Top repositories</h3>
      <div class="d-grid gap-2">
        ${g.repos.map((r) => `
          <a class="repo" href="${esc(r.url)}" target="_blank" rel="noopener">
            <div class="d-flex justify-content-between gap-2"><strong class="text-truncate">${esc(r.name)}</strong><span class="small text-nowrap">⭐ ${r.stars.toLocaleString()}</span></div>
            <div class="small text-muted text-truncate">${esc(r.description || 'No description')}${r.language ? ` · ${esc(r.language)}` : ''}</div>
          </a>`).join('') || '<div class="ui-empty">No public repositories.</div>'}
      </div>`;
  } catch (err) {
    out.innerHTML = errorBox(err);
  }
});

// ---------- rate-limit demo ----------
$('#burst').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  button.disabled = true;
  const results = await Promise.allSettled(Array.from({ length: 15 }, () => api('/api/weather?city=London')));
  const limited = results.filter((r) => r.status === 'rejected' && r.reason.status === 429).length;
  button.disabled = false;
  ui.toast(`${15 - limited} requests succeeded, ${limited} were rejected with 429 Too Many Requests.`, limited ? 'warning' : 'success', 6000);
});

function banner(message, tone = 'info') {
  const b = $('#banner');
  b.className = `alert alert-${tone}`;
  b.textContent = message;
}

// ---------- OAuth status ----------
async function renderAuth() {
  const { user, oauthEnabled } = await fetch('/auth/me').then((r) => r.json());
  const area = $('#authArea');
  if (user) {
    area.innerHTML = `<img src="${esc(user.avatar)}" alt="" width="32" height="32" class="rounded-circle">
      <span class="small fw-semibold d-none d-sm-inline">${esc(user.name || user.login)}</span>
      <button class="btn btn-sm btn-soft" id="logout">Sign out</button>`;
    $('#logout').addEventListener('click', async () => {
      await fetch('/auth/logout', { method: 'POST' });
      location.reload();
    });
  } else if (oauthEnabled) {
    area.innerHTML = '<a class="btn btn-sm btn-dark" href="/auth/github"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="me-1" style="vertical-align:-2px"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>Sign in with GitHub</a>';
  } else {
    area.innerHTML = '<span class="ui-chip" title="Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in .env">OAuth not configured</span>';
  }
}

const authError = new URLSearchParams(location.search).get('auth_error');
if (authError) {
  banner(`Sign-in failed: ${authError}`, 'danger');
  history.replaceState({}, '', '/');
}

renderAuth();
$('#weatherForm').requestSubmit();
$('#githubForm').requestSubmit();
