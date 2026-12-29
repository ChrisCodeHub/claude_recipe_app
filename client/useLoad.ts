import { useEffect, useState } from 'react';

type Load<T> = (signal: AbortSignal) => Promise<T>;

/**
 * Loads data when the component appears, and again whenever retry is called or
 * the load function changes. The old data stays until the new data arrives.
 * The load function must keep the same identity between renders, or it will be
 * called again each time.
 */
export function useLoad<T>(load: Load<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    // Aborted means the component has gone or a newer load has replaced this one,
    // so neither its data nor its error is wanted
    load(controller.signal).then(
      (loaded) => {
        if (controller.signal.aborted) return;
        setData(loaded);
        setError(null);
      },
      (reason: unknown) => {
        if (!controller.signal.aborted) setError(reason);
      },
    );
    return () => controller.abort();
  }, [load, attempt]);

  function retry() {
    setError(null);
    setAttempt(attempt + 1);
  }

  return { data, error, retry };
}
