import { describe, expect, it } from 'vitest';

import {
  isNetworkError,
  isStorageQuotaError,
  storageFullError,
} from './errors';

describe('isNetworkError', () => {
  it('treats fetch TypeError as a network error', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true);
  });

  it('treats abort errors as network errors', () => {
    const error = new Error('aborted');
    error.name = 'AbortError';
    expect(isNetworkError(error)).toBe(true);
  });

  it('treats an Odoo transport failure as a network error', () => {
    const error = new Error('Sunucu 502 döndü.');
    error.name = 'OdooTransportError';
    expect(isNetworkError(error)).toBe(true);
  });

  it('treats 5xx, 408 and 429 as retryable', () => {
    expect(isNetworkError({ status: 503 })).toBe(true);
    expect(isNetworkError({ status: 408 })).toBe(true);
    expect(isNetworkError({ response: { status: 429 } })).toBe(true);
  });

  it('does not retry a business validation error', () => {
    expect(isNetworkError(new Error('Bu işin saatine daha var.'))).toBe(false);
    expect(isNetworkError({ status: 400 })).toBe(false);
  });
});

describe('storage quota errors', () => {
  it('recognizes browser quota errors', () => {
    expect(isStorageQuotaError({ name: 'QuotaExceededError' })).toBe(true);
    expect(isStorageQuotaError({ code: 22 })).toBe(true);
    expect(isStorageQuotaError(new Error('quota exceeded'))).toBe(true);
    expect(isStorageQuotaError(new Error('network failed'))).toBe(false);
  });

  it('turns quota failures into an actionable message', () => {
    const error = storageFullError({ name: 'QuotaExceededError' });
    expect(error?.message).toMatch(/depolama alanı dolu/i);
    expect(storageFullError(new Error('other'))).toBeNull();
  });
});
