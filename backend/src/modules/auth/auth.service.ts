import { createHash, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../../config/env.js";
import { auditService } from "../../shared/audit.js";
import { AppError } from "../../shared/errors.js";
import { authRepository } from "./auth.repository.js";
import { CITIES, type AddressInput, type ProfileInput, type SignupInput } from "./auth.schema.js";

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const newToken = () => randomBytes(32).toString("hex");
const tokenExpiry = () => new Date(Date.now() + env.TOKEN_TTL_DAYS * 86_400_000);
const located = <T extends { city: string }>(input: T) => {
  const [lat, lng] = CITIES[input.city]; // city centre fallback when geocoding isn't configured
  return { ...input, lat, lng };
};

export const authService = {
  async createEvalUser(input: ProfileInput) {
    const token = newToken();
    const userId = randomUUID();
    await authRepository.createUser(
      { id: userId },
      { hash: sha256(token), deviceLabel: "eval", expiresAt: tokenExpiry() },
      located(input),
    );
    await auditService.record(userId, "auth.eval_token_issued", { city: input.city, diet: input.diet });
    return token;
  },
  async signup({ email, password, ...profile }: SignupInput, deviceLabel = "web") {
    if (await authRepository.findUserByEmail(email))
      throw new AppError(409, "email already registered");
    const token = newToken();
    const userId = randomUUID();
    const user = {
      id: userId,
      email,
      passwordHash: await bcrypt.hash(password, 10),
    };
    const loc = located(profile);
    await authRepository.createUser(
      user,
      { hash: sha256(token), deviceLabel, expiresAt: tokenExpiry() },
      loc,
    );
    await authRepository.createAddress({
      id: randomUUID(),
      userId,
      label: "Home",
      street: profile.address,
      city: profile.city,
      lat: loc.lat,
      lng: loc.lng,
      isDefault: true,
    });
    await auditService.record(userId, "auth.signup", { city: profile.city, diet: profile.diet });
    return token;
  },
  async login(email: string, password: string, deviceLabel = "web") {
    const user = await authRepository.findUserByEmail(email);
    const valid =
      user?.passwordHash && (await bcrypt.compare(password, user.passwordHash));
    if (!user || !valid) throw new AppError(401, "wrong email or password");
    const token = newToken();
    await authRepository.addToken(user.id, sha256(token), deviceLabel, tokenExpiry());
    await auditService.record(user.id, "auth.login", { deviceLabel });
    return token;
  },
  async logout(token: string, userId: string) {
    await authRepository.revokeToken(sha256(token));
    await auditService.record(userId, "auth.logout", {});
    return { ok: true };
  },
  async logoutAll(userId: string) {
    await authRepository.revokeAllTokens(userId);
    await auditService.record(userId, "auth.logout_all", {});
    return { ok: true };
  },
  async listSessions(userId: string, currentToken: string) {
    const currentHash = sha256(currentToken);
    const rows = await authRepository.listActiveSessions(userId);
    return rows.map(r => ({
      id: r.hash.slice(0, 12),
      deviceLabel: r.deviceLabel ?? "api",
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
      current: r.hash === currentHash,
    }));
  },
  async authenticate(token: string) {
    if (!token) throw new AppError(401, "invalid token");
    const profile = await authRepository.findProfileByTokenHash(sha256(token));
    if (!profile) throw new AppError(401, "invalid or expired token");
    return profile;
  },
  async getMe(userId: string) {
    const user = await authRepository.findUserById(userId);
    return { id: userId, email: user?.email ?? null, createdAt: user?.createdAt ?? null };
  },
  async updateProfile(userId: string, input: ProfileInput & { address: string }) {
    const updated = await authRepository.updateProfile(userId, located(input));
    await auditService.record(userId, "profile.updated", {
      diet: input.diet,
      allergens: input.allergens,
      city: input.city,
      budget: input.budget,
    });
    return updated;
  },
  listAddresses(userId: string) {
    return authRepository.listAddresses(userId);
  },
  async addAddress(userId: string, input: AddressInput) {
    const [lat, lng] = CITIES[input.city];
    const row = await authRepository.createAddress({
      id: randomUUID(),
      userId,
      label: input.label,
      street: input.street,
      city: input.city,
      lat,
      lng,
      isDefault: input.isDefault ?? false,
    });
    if (input.isDefault) {
      await authRepository.updateProfile(userId, { address: input.street, city: input.city, lat, lng });
    }
    return row;
  },
  async setDefaultAddress(userId: string, addressId: string) {
    const row = await authRepository.setDefaultAddress(userId, addressId);
    if (!row) throw new AppError(404, "address not found");
    await authRepository.updateProfile(userId, { address: row.street, city: row.city, lat: row.lat, lng: row.lng });
    return row;
  },
  async deleteAddress(userId: string, addressId: string) {
    const row = await authRepository.deleteAddress(userId, addressId);
    if (!row) throw new AppError(404, "address not found");
    return { ok: true };
  },
};
