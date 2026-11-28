import express, { Express, RequestHandler } from "express";
import { Logger } from "../shared/types";
import { Controllers, RouteGuards, buildRouter } from "./routes";
import { requestLogger } from "./middleware/requestLogger";
import { errorHandler } from "./middleware/errorHandler";
// Week 9: firstMiddleware (tracing) runs before logging; preRouteMiddleware = Zero-Trust pipeline.
export function createApp(deps: { logger: Logger; controllers: Controllers; firstMiddleware?: RequestHandler[]; preRouteMiddleware?: RequestHandler[]; guards?: RouteGuards }): Express {
  const app = express();
  app.disable("x-powered-by");
  for (const mw of deps.firstMiddleware ?? []) app.use(mw);
  app.use(express.json({ limit: "32kb" }));
  app.use(requestLogger(deps.logger));
  for (const mw of deps.preRouteMiddleware ?? []) app.use(mw);
  app.use(buildRouter(deps.controllers, deps.guards));
  app.use(errorHandler(deps.logger));
  return app;
}
