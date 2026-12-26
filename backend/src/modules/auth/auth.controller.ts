import type { RequestHandler } from "express";
import { env } from "../../config/env.js";
import { auditService } from "../../shared/audit.js";
import { AppError } from "../../shared/errors.js";
import { authService } from "./auth.service.js";
import {
  addressInput,
  credentials,
  profileInput,
  profileUpdate,
  signupInput,
} from "./auth.schema.js";

const deviceFrom = (ua?: string) => {
  if (!ua) return "api";
  if (/mobile|android|iphone/i.test(ua)) return "mobile-web";
  if (/mozilla|chrome|safari|firefox|edg/i.test(ua)) return "desktop-web";
  return ua.slice(0, 32);
};

export const createEvalToken: RequestHandler = async (req, res) => {
  const allowed = env.ENABLE_EVAL_TOKEN
    ? env.ENABLE_EVAL_TOKEN === "true"
    : env.NODE_ENV !== "production";
  if (!allowed) throw new AppError(404, "not found");
  if (env.EVAL_API_KEY && req.headers["x-eval-key"] !== env.EVAL_API_KEY) {
    throw new AppError(401, "invalid eval key");
  }
  res.json({
    token: await authService.createEvalUser(profileInput.parse(req.body)),
  });
};
export const signup: RequestHandler = async (req, res) => {
  res
    .status(201)
    .json({ token: await authService.signup(signupInput.parse(req.body), deviceFrom(req.headers["user-agent"])) });
};
export const login: RequestHandler = async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  res.json({ token: await authService.login(email, password, deviceFrom(req.headers["user-agent"])) });
};
export const logout: RequestHandler = async (_req, res) => {
  res.json(await authService.logout(res.locals.token, res.locals.user.userId));
};
export const logoutAll: RequestHandler = async (_req, res) => {
  res.json(await authService.logoutAll(res.locals.user.userId));
};
export const listSessions: RequestHandler = async (_req, res) => {
  res.json(await authService.listSessions(res.locals.user.userId, res.locals.token));
};
export const getProfile: RequestHandler = async (_req, res) => {
  const me = await authService.getMe(res.locals.user.userId);
  res.json({ ...res.locals.user, email: me.email });
};
export const updateProfile: RequestHandler = async (req, res) => {
  res.json(
    await authService.updateProfile(
      res.locals.user.userId,
      profileUpdate.parse(req.body),
    ),
  );
};
export const listAddresses: RequestHandler = async (_req, res) => {
  res.json(await authService.listAddresses(res.locals.user.userId));
};
export const addAddress: RequestHandler = async (req, res) => {
  res.status(201).json(await authService.addAddress(res.locals.user.userId, addressInput.parse(req.body)));
};
export const setDefaultAddress: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await authService.setDefaultAddress(res.locals.user.userId, req.params.id));
};
export const deleteAddress: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await authService.deleteAddress(res.locals.user.userId, req.params.id));
};
export const listAudit: RequestHandler = async (_req, res) => {
  res.json(await auditService.listForUser(res.locals.user.userId));
};
