import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Job } from '@/src/api/types';
import { cacheJob, readCache, writeCache } from './cache';
import { cacheKeys } from './keys';
import { setOfflineScope } from './scope';

class MemoryStorage {
  private readonly data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  key(index: number): string | null {
    return Array.from(this.data.keys())[index] ?? null;
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

function job(): Job {
  return {
    id: 101,
    name: 'FO-2026-00101',
    subject: 'Test',
    status: 'planned',
    priority: '1',
    start_date: new Date().toISOString(),
    customer: { id: 1, name: 'Müşteri' },
    address: { id: 2, name: 'Adres' },
    team: { id: 3, name: 'Ekip' },
    write_date: new Date().toISOString(),
  };
}

beforeEach(() => {
  vi.stubGlobal('window', { localStorage: new MemoryStorage() });
  setOfflineScope({ tenant: 'test', user: 1 });
});

afterEach(() => {
  setOfflineScope(null);
  vi.unstubAllGlobals();
});

describe('job cache', () => {
  it('keeps the detail and moves the job into the matching lists', async () => {
    await writeCache(cacheKeys.jobs('all'), []);
    await cacheJob(job());

    const detail = await readCache<Job>(cacheKeys.job(101));
    expect(detail?.id).toBe(101);

    const list = await readCache<Job[]>(cacheKeys.jobs('all'));
    expect(list).toHaveLength(1);
  });
});
