// In dev, Vite proxies /api to Express, so the browser sees one origin and the session cookie just works.
// Errors are thrown as Error(message) using the server's { error } text, ready to show in the UI.
async function request(method, url, body) {
  // 'include' sends the session cookie; without it every request would look logged out.
  const opts = { method, credentials: 'include', headers: {} };
  if (body instanceof FormData) {
    // Leave Content-Type unset: the browser adds the multipart boundary itself (photo uploads).
    opts.body = body;
  } else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`/api${url}`, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  patch: (url, body) => request('PATCH', url, body),
  del: (url) => request('DELETE', url),
};
