const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function showHeaders(res) {
  const names = ['x-request-id', 'x-response-time', 'x-cache', 'x-cache-ttl', 'content-encoding', 'content-type', 'location'];
  $('#headers').textContent = `HTTP ${res.status} ${res.url.replace(location.origin, '')}\n` +
    names.filter((n) => res.headers.get(n)).map((n) => `${n}: ${res.headers.get(n)}`).join('\n');
}

async function call(url, options = {}) {
  const started = performance.now();
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  const ms = Math.round(performance.now() - started);
  showHeaders(res);
  const body = await res.json().catch(() => null);
  return { res, body, ms };
}

// ---------- health ----------
async function health() {
  try {
    const { body } = await call('/api/health');
    $('#health').className = `health-pill ${body.ok ? 'up' : 'down'}`;
    $('#health').innerHTML = body.ok ? '<span class="ui-dot"></span> Redis connected' : '<span class="ui-dot"></span> Redis down: start redis-server';
  } catch {
    $('#health').className = 'health-pill down';
    $('#health').innerHTML = '<span class="ui-dot"></span> Server unreachable';
  }
}

// ---------- jobs ----------
const jobs = new Map();
const STATE_STYLE = { waiting: 'secondary', delayed: 'info', active: 'primary', completed: 'success', failed: 'danger' };
const CHIP_TONE = { delayed: 'warning', active: 'info', completed: 'success', failed: 'danger' };

function describeResult(job) {
  const r = job.result;
  if (!r) return job.error ? `<span class="text-danger">${esc(job.error)}</span>` : '';
  if (job.type === 'primes') return `Found <b>${r.primes.toLocaleString()}</b> primes up to ${r.n.toLocaleString()}.`;
  if (job.type === 'report') return `${r.rows.toLocaleString()} rows, revenue ${r.revenue.toLocaleString()} · <a href="${esc(r.download)}" download>Download CSV</a>`;
  if (job.type === 'email') return `Delivered to ${esc(r.to)} after ${r.attempts} attempt${r.attempts > 1 ? 's' : ''}.`;
  return esc(JSON.stringify(r));
}

function renderJobs() {
  const list = [...jobs.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
  $('#jobs').innerHTML = list.map((j) => `
    <div class="job state-${j.state}">
      <div class="d-flex justify-content-between align-items-center mb-1">
        <span><b>#${esc(j.id)}</b> ${esc(j.type)} <span class="text-muted small">${esc(JSON.stringify(j.data))}</span></span>
        <span class="ui-chip tone-${CHIP_TONE[j.state] || ''}">${esc(j.state)}${j.attempts > 0 && j.state !== 'completed' ? ` · try ${j.attempts + 1}` : ''}</span>
      </div>
      <div class="progress mb-1" role="progressbar" aria-label="Job ${esc(j.id)} progress" aria-valuenow="${j.progress || 0}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-bar bg-${STATE_STYLE[j.state] || 'secondary'}" style="width:${j.progress || 0}%"></div>
      </div>
      <div class="small">${describeResult(j)}</div>
    </div>`).join('') || '<div class="ui-empty"><span class="ui-empty-icon">📭</span>No jobs yet. Start one above.</div>';
}

async function refreshJobs() {
  const { body } = await call('/api/jobs');
  if (!body) return;
  body.data.forEach((j) => jobs.set(String(j.id), j));
  $('#counts').innerHTML = Object.entries(body.counts).map(([k, v]) => `<span class="ui-chip tone-${CHIP_TONE[k] || ''}">${esc(k)} <b>${Number(v)}</b></span>`).join('');
  renderJobs();
}

// Fetch one job's full state (used when an event arrives).
async function refreshJob(id) {
  const res = await fetch(`/api/jobs/${id}`);
  if (res.ok) {
    jobs.set(String(id), await res.json());
    renderJobs();
  }
}

document.querySelectorAll('.job-form').forEach((form) =>
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const type = form.dataset.type;
    const input = form.querySelector('input');
    const value = input.type === 'number' ? Number(input.value) : input.value;
    const { res, body } = await call('/api/jobs', { method: 'POST', body: JSON.stringify({ type, [input.name]: value }) });
    if (res.status === 202) {
      refreshJob(body.id);
      ui.toast(`Job #${body.id} queued (202 Accepted)`, 'info', 2500);
    } else ui.toast(Object.values(body?.errors || {}).join(' ') || body?.error || 'Failed to queue job', 'danger');
  })
);

// Live updates over Server-Sent Events (EventSource reconnects automatically).
const events = new EventSource('/api/jobs/events');
events.addEventListener('progress', (e) => {
  const { jobId, data } = JSON.parse(e.data);
  const job = jobs.get(String(jobId));
  if (job) {
    job.progress = data;
    job.state = 'active';
    renderJobs();
  } else refreshJob(jobId);
});
['active', 'completed', 'failed', 'waiting'].forEach((name) =>
  events.addEventListener(name, (e) => {
    refreshJob(JSON.parse(e.data).jobId);
    if (name === 'completed' || name === 'failed') clearTimeout(window.countsTimer), (window.countsTimer = setTimeout(refreshJobs, 300));
  })
);

// ---------- cache ----------
function drawChart(data) {
  const max = Math.max(...data.map((d) => d.revenue));
  $('#chart').innerHTML = data.map((d) => `<div class="bar" style="height:${(d.revenue / max) * 100}%" title="${d.month}: ${d.revenue}"><span>${d.month}</span></div>`).join('');
}

document.querySelectorAll('[data-fetch]').forEach((btn) =>
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    const { res, body, ms } = await call(btn.dataset.fetch);
    btn.disabled = false;
    const status = (res.headers.get('x-cache') || 'none').toLowerCase();
    const row = document.createElement('tr');
    row.innerHTML = `<td><code></code></td><td><span class="badge badge-${status}">${status.toUpperCase()}</span></td><td>${ms} ms</td>`;
    row.querySelector('code').textContent = btn.dataset.fetch.replace('/api/data', '');
    $('#cacheLog').prepend(row);
    if (body?.revenueByMonth) drawChart(body.revenueByMonth);
  })
);

$('#clearCache').addEventListener('click', async () => {
  const { body } = await call('/api/data/cache', { method: 'DELETE' });
  const row = document.createElement('tr');
  row.innerHTML = `<td colspan="3" class="text-danger small">Cache cleared (${Number(body?.removed ?? 0)} keys)</td>`;
  $('#cacheLog').prepend(row);
  ui.toast(`Cache cleared: ${Number(body?.removed ?? 0)} keys removed`, 'info');
});

health();
refreshJobs();
