export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    retryable?: boolean;
  };
}

export function apiError(code: string, message: string, retryable = false, details?: Record<string, unknown>): ApiErrorBody {
  return {
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(retryable ? { retryable } : {}),
    },
  };
}
