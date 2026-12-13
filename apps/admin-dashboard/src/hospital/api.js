export function createHospitalApi({ onExpired, base = import.meta.env.VITE_API_BASE_URL }) {
  const root = new URL(base || '/api/v1/', window.location.origin)
  if (!['http:', 'https:'].includes(root.protocol) || root.username || root.password) {
    throw new Error('Invalid API base URL')
  }
  root.pathname = root.pathname.replace(/\/?$/, '/')

  return async function request(path, { method = 'GET', body, signal, version, key } = {}) {
    const url = new URL(path, root)
    if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) {
      throw new Error('Invalid API path')
    }
    const headers = new Headers({ 'X-Portal': 'web', Accept: 'application/json' })
    if (body !== undefined) headers.set('Content-Type', 'application/json')
    if (version !== undefined) headers.set('If-Match', String(version))
    if (key) headers.set('Idempotency-Key', key)
    const response = await fetch(url, {
      method, headers, signal, credentials: 'include', cache: 'no-store', redirect: 'error',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (response.status === 401) onExpired()
    if (response.status === 204) return
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload || !Object.hasOwn(payload, 'data')) {
      throw Object.assign(new Error(payload?.error?.message || 'Unable to load hospital data.'), {
        status: response.status, code: payload?.error?.code || 'INVALID_RESPONSE',
      })
    }
    return payload.data
  }
}
