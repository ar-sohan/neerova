// TIMEOUT (Week 8). A hung dependency must fail, not block: a planner that answers after dawn is useless.
export class TimeoutError extends Error {
  constructor(ms: number) { super(`Timed out after ${ms}ms`); this.name = "TimeoutError"; }
}
export function withTimeout<T>(action: () => Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError(ms)), ms);
    action().then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
  });
}
