// fetch() for third-party APIs, hardened:
//   - timeout on every request (a slow upstream must not hang our server)
//   - retries with exponential backoff + jitter for network errors and 5xx/429
//   - upstream failures mapped to meaningful status codes (502 / 503 / 504)

const { AppError } = require('./errors');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, { headers = {}, timeoutMs = 5000, retries = 2, service = 'upstream' } = {}) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      const delay = 300 * 2 ** (attempt - 1) + Math.random() * 100;
      await sleep(delay);
    }

    let res;
    try {
      res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'internship-task-7', ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      lastError = err.name === 'TimeoutError'
        ? new AppError(504, `${service} did not respond within ${timeoutMs / 1000}s.`)
        : new AppError(502, `Could not reach ${service}.`);
      continue; // network problem → retry
    }

    const body = await res.json().catch(() => null);
    if (res.ok) return { body, headers: res.headers };

    // Retry only when it may help: server errors and rate limiting.
    if (res.status >= 500 || res.status === 429) {
      lastError = new AppError(res.status === 429 ? 503 : 502, `${service} is having trouble (HTTP ${res.status}). Try again shortly.`);
      const retryAfter = Number(res.headers.get('retry-after'));
      if (retryAfter && retryAfter <= 5) await sleep(retryAfter * 1000);
      continue;
    }

    // 4xx: our request was wrong or the thing does not exist → no retry.
    const err = new AppError(res.status === 404 ? 404 : 502, body?.message || `${service} returned HTTP ${res.status}.`);
    err.upstreamStatus = res.status;
    err.upstreamHeaders = res.headers;
    throw err;
  }

  throw lastError;
}

module.exports = { fetchJson };
