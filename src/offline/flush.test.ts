import { describe, expect, it, vi } from 'vitest';

import type { OutboxOperation } from './outbox';
import { flushOutbox, retryDelay } from './flush';

function operation(
  id: string,
  overrides: Partial<OutboxOperation> = {},
): OutboxOperation {
  return {
    id,
    type: 'job.status',
    jobId: 101,
    action: 'start',
    createdAt: new Date().toISOString(),
    ...overrides,
  } as OutboxOperation;
}

describe('flushOutbox', () => {
  it('stops on a network error and schedules a backoff attempt', async () => {
    const first = operation('first');
    const second = operation('second');
    const process = vi.fn(async (op: OutboxOperation) => {
      if (op.id === 'first') throw new TypeError('Failed to fetch');
    });
    const markAttempt = vi.fn(async () => undefined);

    const result = await flushOutbox({
      getOperations: async () => [first, second],
      process,
      remove: vi.fn(async () => undefined),
      markFailed: vi.fn(async () => undefined),
      markAttempt,
      now: () => Date.now(),
    });

    expect(result.networkError).toBe(true);
    expect(result.succeeded).toBe(0);
    expect(markAttempt).toHaveBeenCalledWith(
      'first',
      'Failed to fetch',
      retryDelay(0),
    );
    expect(process).toHaveBeenCalledTimes(1);
  });

  it('moves a business error to failed and continues with the next operation', async () => {
    const first = operation('first');
    const second = operation('second');
    const processed: string[] = [];
    const removed: string[] = [];
    const markFailed = vi.fn(async () => undefined);

    const result = await flushOutbox({
      getOperations: async () => [first, second],
      process: async (op) => {
        processed.push(op.id);
        if (op.id === 'first') throw new Error('Geçersiz durum geçişi.');
      },
      remove: async (id) => {
        removed.push(id);
      },
      markFailed,
      markAttempt: vi.fn(async () => undefined),
    });

    expect(processed).toEqual(['first', 'second']);
    expect(removed).toEqual(['second']);
    expect(markFailed).toHaveBeenCalledWith('first', 'Geçersiz durum geçişi.');
    expect(result.failed).toBe(1);
    expect(result.failedIds).toEqual(['first']);
    expect(result.succeeded).toBe(1);
    expect(result.networkError).toBe(false);
  });

  it('skips failed and not-yet-due operations', async () => {
    const process = vi.fn(async () => undefined);
    const result = await flushOutbox({
      getOperations: async () => [
        operation('failed', { failed: true }),
        operation('delayed', {
          nextAttemptAt: new Date(Date.now() + 60_000).toISOString(),
        }),
      ],
      process,
      remove: vi.fn(async () => undefined),
      markFailed: vi.fn(async () => undefined),
      markAttempt: vi.fn(async () => undefined),
    });

    expect(process).not.toHaveBeenCalled();
    expect(result).toEqual({
      succeeded: 0,
      failed: 0,
      failedIds: [],
      networkError: false,
      lastError: null,
    });
  });

  it('uses exponential backoff capped at 60 seconds', () => {
    expect(retryDelay(0)).toBe(5_000);
    expect(retryDelay(1)).toBe(10_000);
    expect(retryDelay(5)).toBe(60_000);
  });
});
