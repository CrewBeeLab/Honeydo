export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message)
    this.name = "ApiClientError"
  }
}

export interface ApiClientOptions extends RequestInit {
  baseUrl?: string;
}

export async function apiClient<T>(path: string, options: ApiClientOptions = {}): Promise<T> {
  const { baseUrl = "/api/v1", headers, ...init } = options
  const requestHeaders = new Headers(headers)
  if (init.body !== undefined && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json")
  }
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: requestHeaders,
  })

  if (!response.ok) {
    throw new ApiClientError(`Request failed: ${response.statusText}`, response.status)
  }

  return response.json() as Promise<T>
}
