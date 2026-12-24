// A job can expire between SDK calls. Keep its absolute deadline alongside
// the caller's cancellation and the shorter per-operation timeout.
export function boundedClientOptions(job?: AbortSignal) {
  return {
    global: {
      fetch(input: RequestInfo | URL, init?: RequestInit) {
        const signals = [AbortSignal.timeout(15_000)];
        const caller = init?.signal ?? (input instanceof Request ? input.signal : null);
        if (caller) signals.push(caller);
        if (job) signals.push(job);
        return fetch(input, {...init, signal: AbortSignal.any(signals)});
      },
    },
  };
}

export const clientOptions = boundedClientOptions();
