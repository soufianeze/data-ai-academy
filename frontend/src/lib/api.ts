/** Client HTTP : toutes les requêtes passent par /api (relayé vers FastAPI par Next.js). */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type FastApiDetail = string | { msg?: string; loc?: (string | number)[] }[] | undefined;

function messageFrom(detail: FastApiDetail, status: number): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d) => (d.msg ?? "").replace(/^Value error, /, "").replace(/^Assertion failed, /, ""))
      .filter(Boolean)
      .join(" ");
  }
  if (status === 413) return "Fichier trop volumineux.";
  if (status >= 500) return "Le serveur ne répond pas correctement. Réessayez dans un instant.";
  return "La requête n'a pas pu aboutir.";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: HeadersInit =
    init.body instanceof FormData ? { ...(init.headers ?? {}) } : { "Content-Type": "application/json", ...(init.headers ?? {}) };
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { credentials: "include", ...init, headers });
  } catch {
    throw new ApiError(0, "Connexion au serveur impossible. Vérifiez votre réseau.");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, messageFrom(data?.detail, response.status));
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) => request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  upload: <T>(path: string, form: FormData) => request<T>(path, { method: "POST", body: form }),
};

/** URL absolue côté navigateur d'une ressource servie par l'API (datasets, médias, PDF). */
export function apiUrl(path: string): string {
  return path.startsWith("/api") ? path : `/api${path}`;
}
