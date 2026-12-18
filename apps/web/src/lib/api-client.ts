const TENANT_KEY = "tenantSubdomain";
const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";

export function getTenant(): string {
  return localStorage.getItem(TENANT_KEY) ?? "sunrise";
}

export function setTenant(subdomain: string) {
  localStorage.setItem(TENANT_KEY, subdomain);
}

export function getTokens() {
  return {
    accessToken: localStorage.getItem(ACCESS_TOKEN_KEY),
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY),
  };
}

export function setTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

async function tryRefresh(refreshToken: string): Promise<boolean> {
  const res = await fetch(`/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Tenant-Subdomain": getTenant() },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  setTokens(data.accessToken, data.refreshToken);
  return true;
}

async function request(path: string, options: RequestInit = {}, retry = true): Promise<any> {
  const { accessToken } = getTokens();
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  headers.set("X-Tenant-Subdomain", getTenant());
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const res = await fetch(`/api${path}`, { ...options, headers });

  if (res.status === 401 && retry) {
    const { refreshToken } = getTokens();
    if (refreshToken && (await tryRefresh(refreshToken))) {
      return request(path, options, false);
    }
    clearTokens();
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `Request failed: ${res.status}`);
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  get: (path: string) => request(path),
  post: (path: string, body?: unknown) =>
    request(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: (path: string, body?: unknown) =>
    request(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined }),
  delete: (path: string) => request(path, { method: "DELETE" }),
  /** For binary responses (e.g. the invoice PDF) — request() always JSON-parses the body. */
  async getBlob(path: string): Promise<Blob> {
    const { accessToken } = getTokens();
    const headers = new Headers();
    headers.set("X-Tenant-Subdomain", getTenant());
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    const res = await fetch(`/api${path}`, { headers });
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.blob();
  },
};
