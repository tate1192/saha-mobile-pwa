import type { GeoPoint } from '@/src/api/types';
import { getLocal, setLocal } from '@/src/storage/local';
import { outboxKey } from './keys';
import { getOfflineScope } from './scope';

export type JobAction = 'start' | 'done' | 'cancel';

interface OutboxBase {
  id: string;
  createdAt: string;
  attempts?: number;
  lastError?: string;
  failed?: boolean;
  nextAttemptAt?: string;
}

export type OutboxOperation = OutboxBase &
  (
    | { type: 'job.status'; jobId: number; action: JobAction }
    | { type: 'job.location'; jobId: number; location: GeoPoint }
  );

type Listener = () => void;

const listeners = new Set<Listener>();
let writeChain: Promise<void> = Promise.resolve();

function notify() {
  listeners.forEach((listener) => listener());
}

export function subscribeOutbox(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function getOutbox(): Promise<OutboxOperation[]> {
  if (!getOfflineScope()) return [];

  const raw = await getLocal(outboxKey());
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as OutboxOperation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn('[offline] Corrupt outbox ignored', error);
    return [];
  }
}

async function writeOutbox(items: OutboxOperation[]): Promise<void> {
  if (!getOfflineScope()) return;
  await setLocal(outboxKey(), JSON.stringify(items));
  notify();
}

function mutate<T>(fn: (items: OutboxOperation[]) => T | Promise<T>): Promise<T> {
  const run = writeChain.then(async () => {
    const items = await getOutbox();
    const result = await fn(items);
    await writeOutbox(items);
    return result;
  });

  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function createOperationId(): string {
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function enqueueOperation(operation: OutboxOperation): Promise<void> {
  return mutate((items) => {
    items.push(operation);
  });
}

export function removeOperation(id: string): Promise<void> {
  return mutate((items) => {
    const index = items.findIndex((item) => item.id === id);
    if (index >= 0) items.splice(index, 1);
  });
}

export function markOperationFailed(id: string, message: string): Promise<void> {
  return mutate((items) => {
    const operation = items.find((item) => item.id === id);
    if (!operation) return;
    operation.failed = true;
    operation.lastError = message;
    operation.attempts = (operation.attempts ?? 0) + 1;
  });
}

export function markOperationAttempt(
  id: string,
  message: string,
  retryDelayMs: number,
): Promise<void> {
  return mutate((items) => {
    const operation = items.find((item) => item.id === id);
    if (!operation) return;
    operation.attempts = (operation.attempts ?? 0) + 1;
    operation.lastError = message;
    operation.nextAttemptAt = new Date(Date.now() + retryDelayMs).toISOString();
  });
}

export function retryFailedOperations(): Promise<void> {
  return mutate((items) => {
    items.forEach((item) => {
      if (!item.failed) return;
      item.failed = false;
      item.lastError = undefined;
      item.attempts = 0;
      item.nextAttemptAt = undefined;
    });
  });
}

export function clearFailedOperations(): Promise<void> {
  return mutate((items) => {
    const remaining = items.filter((item) => !item.failed);
    items.splice(0, items.length, ...remaining);
  });
}

export function clearOutbox(): Promise<void> {
  return mutate((items) => {
    items.splice(0, items.length);
  });
}
