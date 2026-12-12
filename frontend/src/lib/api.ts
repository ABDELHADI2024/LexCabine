const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";
export const API_ORIGIN = API_URL.replace(/\/api\/v1\/?$/, "");

/** URL d'un fichier : absolue (Supabase Storage) telle quelle, sinon relative au backend local. */
export function resolveFileUrl(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${API_ORIGIN}${url.startsWith("/") ? url : "/" + url}`;
}

export async function uploadKyc(clientId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiFetch(`/clients/${clientId}/kyc/upload`, { method: "POST", body: form });
}

export async function uploadPiece(dossierId: string, pieceId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiFetch(`/dossiers/${dossierId}/pieces/${pieceId}/upload`, { method: "POST", body: form });
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("cabinet_token");
}

export function setToken(token: string) {
  localStorage.setItem("cabinet_token", token);
}

export function clearToken() {
  localStorage.removeItem("cabinet_token");
  localStorage.removeItem("cabinet_user");
}

export async function apiFetch(path: string, options: RequestInit = {}) {
  const token = getToken();
  const headers: HeadersInit = {
    ...(options.headers || {}),
  };
  if (token) {
    (headers as any)["Authorization"] = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData)) {
    (headers as any)["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    clearToken();
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new Error("Non autorisé");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Erreur serveur" }));
    throw new Error(err.detail || "Erreur API");
  }

  return res.json();
}

export async function login(email: string, password: string) {
  const form = new URLSearchParams();
  form.append("username", email);
  form.append("password", password);
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Identifiants incorrects");
  }
  return res.json();
}
