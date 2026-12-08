// fetch() wrapper. The auth cookie is httpOnly, so the page never touches the
// token: the browser sends it automatically on same-origin requests.

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

export async function request(method, url, body, { onLog } = {}) {
  const started = performance.now();
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  onLog?.({ method, url, status: res.status, ms: Math.round(performance.now() - started) });

  // Session missing or expired → back to the login page.
  if (res.status === 401 && !url.startsWith('/api/auth/')) {
    location.replace('/login.html');
    return new Promise(() => {}); // stop the caller; the page is leaving
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export function createApi(base, { onLog, extraParams = () => ({}) } = {}) {
  const call = (method, path = '', body) => request(method, base + path, body, { onLog });
  return {
    list: (params = {}) =>
      call('GET', `?${new URLSearchParams(Object.entries({ ...params, ...extraParams() }).filter(([, v]) => v))}`),
    get: (id) => call('GET', `/${id}`),
    create: (task) => call('POST', '', task),
    replace: (id, task) => call('PUT', `/${id}`, task),
    patch: (id, fields) => call('PATCH', `/${id}`, fields),
    remove: (id) => call('DELETE', `/${id}`),
  };
}
