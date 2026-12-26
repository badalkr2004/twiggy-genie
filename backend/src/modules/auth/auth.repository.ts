import { and, desc, eq, gt, isNull, or } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { addresses, users, profiles, tokens } from '../../db/schema.js';

export const authRepository = {
  createUser(
    user: typeof users.$inferInsert,
    token: { hash: string; deviceLabel?: string; expiresAt?: Date },
    profile: Omit<typeof profiles.$inferInsert, 'userId'>,
  ) {
    return db.transaction(async tx => {
      await tx.insert(users).values(user);
      await tx.insert(profiles).values({ ...profile, userId: user.id });
      await tx.insert(tokens).values({
        hash: token.hash,
        userId: user.id,
        deviceLabel: token.deviceLabel ?? 'api',
        expiresAt: token.expiresAt,
      });
    });
  },
  async findProfileByTokenHash(hash: string) {
    const now = new Date();
    const [row] = await db
      .select()
      .from(tokens)
      .innerJoin(profiles, eq(profiles.userId, tokens.userId))
      .where(
        and(
          eq(tokens.hash, hash),
          isNull(tokens.revokedAt),
          or(isNull(tokens.expiresAt), gt(tokens.expiresAt, now)),
        ),
      );
    return row?.profiles;
  },
  async findUserByEmail(email: string) {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  },
  async findUserById(id: string) {
    const [user] = await db.select({ id: users.id, email: users.email, createdAt: users.createdAt }).from(users).where(eq(users.id, id));
    return user;
  },
  addToken(userId: string, hash: string, deviceLabel?: string, expiresAt?: Date) {
    return db.insert(tokens).values({ userId, hash, deviceLabel: deviceLabel ?? 'web', expiresAt });
  },
  revokeToken(hash: string) {
    return db.update(tokens).set({ revokedAt: new Date() }).where(eq(tokens.hash, hash));
  },
  revokeAllTokens(userId: string) {
    return db.update(tokens).set({ revokedAt: new Date() }).where(and(eq(tokens.userId, userId), isNull(tokens.revokedAt)));
  },
  listActiveSessions(userId: string) {
    return db
      .select({
        hash: tokens.hash,
        deviceLabel: tokens.deviceLabel,
        createdAt: tokens.createdAt,
        expiresAt: tokens.expiresAt,
      })
      .from(tokens)
      .where(and(eq(tokens.userId, userId), isNull(tokens.revokedAt)))
      .orderBy(desc(tokens.createdAt));
  },
  async updateProfile(userId: string, values: Partial<typeof profiles.$inferInsert>) {
    const [row] = await db.update(profiles).set(values).where(eq(profiles.userId, userId)).returning();
    return row;
  },
  listAddresses(userId: string) {
    return db.select().from(addresses).where(eq(addresses.userId, userId)).orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
  },
  async createAddress(row: typeof addresses.$inferInsert) {
    return db.transaction(async tx => {
      if (row.isDefault) {
        await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, row.userId));
      }
      const [inserted] = await tx.insert(addresses).values(row).returning();
      return inserted;
    });
  },
  async setDefaultAddress(userId: string, addressId: string) {
    return db.transaction(async tx => {
      await tx.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, userId));
      const [updated] = await tx
        .update(addresses)
        .set({ isDefault: true })
        .where(and(eq(addresses.userId, userId), eq(addresses.id, addressId)))
        .returning();
      return updated;
    });
  },
  async deleteAddress(userId: string, addressId: string) {
    const [deleted] = await db
      .delete(addresses)
      .where(and(eq(addresses.userId, userId), eq(addresses.id, addressId)))
      .returning();
    return deleted;
  },
};
