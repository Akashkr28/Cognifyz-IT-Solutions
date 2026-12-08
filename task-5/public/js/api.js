// Thin wrapper around fetch() for our own REST API.
// Every call is also reported to `onLog` so the page can show it.

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

export function createApi(base, { onLog } = {}) {
  async function request(method, path = '', body) {
    const started = performance.now();
    const res = await fetch(base + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    onLog?.({ method, url: base + path, status: res.status, ms: Math.round(performance.now() - started) });
    if (!res.ok) throw new ApiError(res.status, data);
    return data;
  }

  return {
    list: (params = {}) => request('GET', `?${new URLSearchParams(Object.entries(params).filter(([, v]) => v))}`),
    get: (id) => request('GET', `/${id}`),
    create: (task) => request('POST', '', task),
    replace: (id, task) => request('PUT', `/${id}`, task),
    patch: (id, fields) => request('PATCH', `/${id}`, fields),
    remove: (id) => request('DELETE', `/${id}`),
  };
}
