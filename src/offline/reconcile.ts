import type { FormDetail, Job } from '@/src/api/types';
import { rawApi } from '@/src/api/raw';
import { cacheForm, cacheJob } from './cache';
import { applyFormOperation, applyJobAction, applyJobLocation } from './optimistic';
import { getOutbox, type OutboxOperation } from './outbox';

export interface ReconcileDeps {
  getJob: (id: number) => Promise<Job>;
  getForm: (id: number) => Promise<FormDetail>;
  cacheJob: (job: Job) => Promise<void>;
  cacheForm: (form: FormDetail) => Promise<void>;
  getOperations: () => Promise<OutboxOperation[]>;
  warn?: (message: string, error: unknown) => void;
}

const defaultDeps: ReconcileDeps = {
  getJob: (id) => rawApi.getJob(id),
  getForm: (id) => rawApi.getForm(id),
  cacheJob,
  cacheForm,
  getOperations: () => getOutbox(),
  warn: (message, error) => console.warn(message, error),
};

/**
 * Queued operations are applied to the cache optimistically before the server
 * sees them. When the server rejects one (business rule, validation), that
 * optimistic state is wrong and must be replaced: the cache is rebuilt from the
 * server record and the still-pending operations are replayed on top of it.
 */
export async function reconcileAfterFailures(
  failed: OutboxOperation[],
  deps: ReconcileDeps = defaultDeps,
): Promise<void> {
  const jobIds = new Set<number>();
  const formIds = new Set<number>();

  for (const operation of failed) {
    if ('jobId' in operation) jobIds.add(operation.jobId);
    if ('formId' in operation) formIds.add(operation.formId);
  }

  if (jobIds.size === 0 && formIds.size === 0) return;

  const pending = (await deps.getOperations()).filter((item) => !item.failed);

  for (const id of jobIds) {
    try {
      const job = await deps.getJob(id);
      let next = job;
      for (const operation of pending) {
        if (!('jobId' in operation) || operation.jobId !== id) continue;
        if (operation.type === 'job.status') {
          next = applyJobAction(next, operation.action);
        } else if (operation.type === 'job.location') {
          next = applyJobLocation(next, operation.location);
        }
      }
      await deps.cacheJob(next);
    } catch (error) {
      deps.warn?.('[offline] job reconcile failed', error);
    }
  }

  for (const id of formIds) {
    try {
      const form = await deps.getForm(id);
      let next = form;
      for (const operation of pending) {
        if (!('formId' in operation) || operation.formId !== id) continue;
        next = applyFormOperation(next, operation);
      }
      await deps.cacheForm(next);
    } catch (error) {
      deps.warn?.('[offline] form reconcile failed', error);
    }
  }
}
