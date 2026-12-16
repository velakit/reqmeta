// One task under a shared deadline: an optional timeout plus an optional caller AbortSignal
// (CONTRACT §6). Late results and rejections are observed and ignored; the timer and the
// listener are always removed.

import type { MaybePromise } from '../domain/types.js';

export type DeadlineOutcome<T> =
  | { readonly status: 'ok'; readonly value: T }
  | { readonly status: 'failed' }
  | { readonly status: 'timeout' }
  | { readonly status: 'aborted' };

export function runWithDeadline<T>(
  task: (signal: AbortSignal) => MaybePromise<T>,
  timeoutMs: number | undefined,
  callerSignal: AbortSignal | undefined,
): Promise<DeadlineOutcome<T>> {
  if (callerSignal?.aborted) {
    return Promise.resolve({ status: 'aborted' });
  }

  const controller = new AbortController();

  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onAbort = (): void => {
      finish({ status: 'aborted' });
    };

    function finish(outcome: DeadlineOutcome<T>): void {
      if (settled) {
        return;
      }

      settled = true;

      if (timer !== undefined) {
        clearTimeout(timer);
      }

      callerSignal?.removeEventListener('abort', onAbort);

      if (outcome.status === 'timeout' || outcome.status === 'aborted') {
        controller.abort();
      }

      resolve(outcome);
    }

    callerSignal?.addEventListener('abort', onAbort, { once: true });

    if (timeoutMs !== undefined) {
      timer = setTimeout(() => {
        finish({ status: 'timeout' });
      }, timeoutMs);
    }

    let pending: MaybePromise<T>;

    try {
      pending = task(controller.signal);
    } catch {
      finish({ status: 'failed' });

      return;
    }

    Promise.resolve(pending).then(
      (value) => {
        finish({ status: 'ok', value });
      },
      () => {
        finish({ status: 'failed' });
      },
    );
  });
}
