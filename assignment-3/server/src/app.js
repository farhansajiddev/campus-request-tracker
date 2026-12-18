// app.js: builds the Express app (without starting it, so tests can use it directly).
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { BUILDINGS, CATEGORIES, MAX_VISIT_DAYS_AHEAD, PRIORITIES, SLA_DAYS, STATUSES } from "./constants.js";
import { authRouter } from "./routes/auth.js";
import { requestsRouter } from "./routes/requests.js";
import { checkOrigin, requireJsonForChanges } from "./middleware/security.js";
import { errorHandler, notFoundRoute } from "./middleware/errors.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(helmet());                          // security headers
  app.use(express.json({ limit: "20kb" }));   // JSON bodies only, kept small
  app.use(cookieParser());

  const api = express.Router();
  api.use(checkOrigin, requireJsonForChanges);
  api.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

  api.get("/health", (req, res) => res.json({ ok: true, data: { status: "up" } }));

  // Lists the form needs (public, no secrets)
  api.get("/meta", (req, res) => res.json({
    ok: true,
    data: { categories: CATEGORIES, buildings: BUILDINGS, priorities: PRIORITIES, statuses: STATUSES, slaDays: SLA_DAYS, maxVisitDaysAhead: MAX_VISIT_DAYS_AHEAD }
  }));

  api.use("/auth", authRouter);
  api.use("/requests", requestsRouter);
  api.use(notFoundRoute);

  app.use("/api", api);

  // In production, serve the built React app from client/dist
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../client/dist");
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
