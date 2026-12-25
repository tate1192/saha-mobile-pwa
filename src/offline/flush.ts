import { isNetworkError } from './errors';
import type { OutboxOperation } from './outbox';

export interface FlushHandlers {
  getOperations: () => Promise<OutboxOperation[]>;
  process: (operation: OutboxOperation) => Promise<void>;
  remove: (id: string) => Promise<void>;
  markFailed: (id: string, message: string) => Promise<void>;
  markAttempt: (id: string, message: string, delayMs: number) => Promise<void>;
  now?: () => number;
}

export interface FlushResult {
  succeeded: number;
  failed: number;
  failedIds: string[];
  networkError: boolean;
  lastError: string | null;
}

export function retryDelay(attempts: number): number {
  return Math.min(60_000, 5_000 * 2 ** attempts);
}

export async function flushOutbox({
  getOperations,
  process,
  remove,
  markFailed,
  markAttempt,
  now = Date.now,
}: FlushHandlers): Promise<FlushResult> {
  const operations = await getOperations();
  let succeeded = 0;
  let failed = 0;
  const failedIds: string[] = [];
  let networkError = false;
  let lastError: string | null = null;
  const timestamp = now();

  for (const operation of operations) {
    if (operation.failed) continue;
    if (
      operation.nextAttemptAt &&
      new Date(operation.nextAttemptAt).getTime() > timestamp
    ) {
      continue;
    }

    try {
      await process(operation);
      await remove(operation.id);
      succeeded += 1;
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : 'Senkronizasyon başarısız.';

      if (isNetworkError(caught)) {
        await markAttempt(
          operation.id,
          message,
          retryDelay(operation.attempts ?? 0),
        );
        networkError = true;
        lastError = message;
        break;
      }

      await markFailed(operation.id, message);
      failedIds.push(operation.id);
      failed += 1;
    }
  }

  return { succeeded, failed, failedIds, networkError, lastError };
}
