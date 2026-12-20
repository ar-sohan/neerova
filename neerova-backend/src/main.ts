import { buildContainerAsync, VERSION } from "./composition/container";
// Process entry point. Week 15: connects storage first (when configured), and shuts down gracefully:
// on SIGTERM (Render, Docker and Kubernetes send it before stopping a container) it stops accepting
// requests, commits queued writes and closes database and Redis connections.
async function main(): Promise<void> {
  const port = Number(process.env.PORT ?? 3000);
  const c = await buildContainerAsync();
  const server = c.app.listen(port, () => {
    c.logger.info("server.started", { port, version: VERSION, storage: c.storage });
    console.log(`Neerova ${VERSION} listening on http://localhost:${port} (storage: ${c.storage})`);
  });
  let stopping = false;
  const stop = (signal: string) => {
    if (stopping) return;
    stopping = true;
    c.logger.info("server.stopping", { signal });
    server.close(async () => {
      await c.close();
      c.logger.info("server.stopped", {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref(); // never hang forever
  };
  process.on("SIGTERM", () => stop("SIGTERM"));
  process.on("SIGINT", () => stop("SIGINT"));
}
main().catch((err) => {
  console.error(JSON.stringify({ level: "error", msg: "server.failed_to_start", error: err instanceof Error ? err.message : String(err) }));
  process.exit(1);
});
