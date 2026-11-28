// Injected abstractions (DIP). Services depend on these, never on console/Date/Math.random directly,
// so tests can substitute deterministic versions.
export interface Logger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}
export interface Clock { now(): Date; }
export interface IdGenerator { next(prefix: string): string; }
