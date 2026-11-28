import { Request, Response, NextFunction } from "express";
import { Tracer } from "../../observability/Tracer";
import { MetricsRegistry } from "../../observability/MetricsRegistry";
// Assigns/propagates x-trace-id and records per-route latency (Week 9 observability).
export function tracing(tracer: Tracer, metrics: MetricsRegistry) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const traceId = req.header("x-trace-id") ?? tracer.newTraceId();
    res.locals.traceId = traceId; res.setHeader("x-trace-id", traceId);
    const span = tracer.startSpan(`${req.method} ${req.path}`, traceId);
    res.on("finish", () => {
      const ms = span.end();
      metrics.increment("http.requests"); metrics.increment(`http.status.${res.statusCode}`);
      metrics.observe(`http.${req.method}.${(req.route?.path as string | undefined) ?? "unmatched"}`, ms);
    });
    next();
  };
}
