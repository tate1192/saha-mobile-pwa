import { beforeEach, describe, expect, it } from 'vitest';

import {
  listDatabases,
  login,
  resetMockState,
  saveJobLocation,
  updateJobStatus,
} from './mock';

describe('mock API state machine', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('rejects an invalid server URL', async () => {
    await expect(
      login({
        serverUrl: 'not-a-url',
        database: 'demo',
        email: 'a@example.com',
        password: 'x',
      }),
    ).rejects.toThrow(/sunucu adresi/);
  });

  it('lists databases for a valid server URL', async () => {
    const databases = await listDatabases('https://musteri-a.example.com');
    expect(databases).toEqual(['musteri_a', 'musteri_b', 'demo']);
  });

  it('moves a planned job to progress', async () => {
    const job = await updateJobStatus(101, 'start');
    expect(job.status).toBe('progress');
  });

  it('does not allow a job before its scheduled start', async () => {
    await expect(updateJobStatus(104, 'start')).rejects.toThrow(/saatine daha var/);
  });

  it('allows finishing a job that has already started', async () => {
    const job = await updateJobStatus(102, 'done');
    expect(job.status).toBe('done');
  });

  it('stores a captured job location', async () => {
    const location = {
      lat: 41.0082,
      lng: 28.9784,
      accuracy: 8,
      captured_at: new Date().toISOString(),
    };

    const job = await saveJobLocation(101, location);
    expect(job.location).toEqual(location);
  });

  it('does not change the location of a closed job', async () => {
    await expect(
      saveJobLocation(103, {
        lat: 41,
        lng: 29,
        captured_at: new Date().toISOString(),
      }),
    ).rejects.toThrow(/Kapanmış iş/);
  });

});
