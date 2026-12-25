export function isStorageQuotaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const candidate = error as {
    name?: string;
    code?: number;
    message?: string;
  };

  return (
    candidate.name === 'QuotaExceededError' ||
    candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    candidate.code === 22 ||
    candidate.code === 1014 ||
    /quota/i.test(candidate.message ?? '')
  );
}

export function storageFullError(error: unknown): Error | null {
  if (!isStorageQuotaError(error)) return null;
  return new Error(
    'Cihaz depolama alanı dolu. Eski fotoğrafları silip tekrar deneyin.',
  );
}

export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;

  if (error && typeof error === 'object') {
    const candidate = error as {
      name?: string;
      status?: number;
      response?: { status?: number };
    };
    if (candidate.name === 'AbortError') return true;
    // The Odoo client marks failures that never produced a JSON-RPC answer
    // (fetch failure, non-2xx, gateways) as transport errors.
    if (candidate.name === 'OdooTransportError') return true;

    const status = candidate.status ?? candidate.response?.status;
    if (typeof status === 'number' && (status >= 500 || status === 408 || status === 429)) {
      return true;
    }
  }

  if (error instanceof Error) {
    return /network|fetch|offline|timeout|internet/i.test(error.message);
  }

  return false;
}
