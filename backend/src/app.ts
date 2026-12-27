import express, { type ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "./shared/errors.js";
import { securityHeaders } from "./shared/security.middleware.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { catalogRoutes } from "./modules/catalog/catalog.routes.js";
import { cartRoutes } from "./modules/cart/cart.routes.js";
import { ordersRoutes } from "./modules/orders/orders.routes.js";
import { paymentsRoutes } from "./modules/payments/payments.routes.js";
import { adminRoutes } from "./modules/admin/admin.routes.js";
import { voiceRoutes } from "./modules/voice/voice.routes.js";
import { mcpRoutes } from "./mcp/mcp.routes.js";
import { agentRoutes } from "./modules/agent/agent.routes.js";

const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  const status =
    err instanceof AppError ? err.status : err instanceof ZodError ? 400 : 500;
  if (status === 500) console.error(err);
  res
    .status(status)
    .json({ error: status === 500 ? "internal error" : err.message });
};

export const app = express()
  .use(securityHeaders)
  .use("/api/voice/stt", express.json({ limit: "6mb" }))
  .use(express.json({ limit: "100kb" }))
  .get("/health", (_req, res) => void res.json({ ok: true, uptime: Math.round(process.uptime()) }))
  .use("/api", authRoutes, catalogRoutes, cartRoutes, ordersRoutes, paymentsRoutes, adminRoutes, voiceRoutes, agentRoutes)
  .use(express.static("public"))
  .use(mcpRoutes)
  .use(onError);
