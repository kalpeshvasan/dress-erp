const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export async function apiRequest<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("dress_erp_token")
      : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (
    typeof FormData === "undefined" ||
    !(options.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(error?.message || "Something went wrong");
  }

  if (response.status === 204) return null as T;

  return (await response.json()) as T;
}

export function api<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  return apiRequest<T>(endpoint, options);
}
