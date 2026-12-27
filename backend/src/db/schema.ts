import {
  pgTable,
  text,
  integer,
  real,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey();
const userId = () =>
  text("user_id")
    .notNull()
    .references(() => users.id);
const createdAt = () => timestamp("created_at").notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text("email").unique(),
  passwordHash: text("password_hash"),
  createdAt: createdAt(),
});

export const profiles = pgTable("profiles", {
  userId: userId().primaryKey(),
  diet: text("diet", {
    enum: ["veg", "jain", "eggetarian", "nonveg"],
  }).notNull(),
  allergens: jsonb("allergens").$type<string[]>().notNull(),
  city: text("city").notNull(),
  address: text("address"),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  budget: integer("budget").notNull(),
});

export const tokens = pgTable("tokens", {
  hash: text("hash").primaryKey(),
  userId: userId(),
  deviceLabel: text("device_label"),
  expiresAt: timestamp("expires_at"),
  revokedAt: timestamp("revoked_at"),
  createdAt: createdAt(),
});

export const addresses = pgTable("addresses", {
  id: id(),
  userId: userId(),
  label: text("label").notNull(),
  street: text("street").notNull(),
  city: text("city").notNull(),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: createdAt(),
});

export const auditEvents = pgTable("audit_events", {
  id: id(),
  userId: text("user_id"),
  action: text("action").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
}, (t) => [index("audit_user_created_idx").on(t.userId, t.createdAt)]);

export const restaurants = pgTable("restaurants", {
  id: id(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  cuisine: text("cuisine").notNull(),
  imageUrl: text("image_url"),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  rating: real("rating").notNull(),
  openHours: text("open_hours").notNull(),
  isOpen: boolean("is_open").notNull(),
  priceBand: integer("price_band").notNull(),
}, (t) => [index("restaurants_city_open_idx").on(t.city, t.isOpen)]);

export const dishes = pgTable("dishes", {
  id: id(),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id),
  name: text("name").notNull(),
  imageUrl: text("image_url"),
  vegType: text("veg_type", { enum: ["veg", "egg", "nonveg"] }).notNull(),
  jainFriendly: boolean("jain_friendly").notNull(),
  spiceLevel: integer("spice_level").notNull(),
  allergens: jsonb("allergens").$type<string[]>().notNull(),
  price: integer("price").notNull(),
  prepMinutes: integer("prep_minutes").notNull(),
  rating: real("rating").notNull(),
}, (t) => [index("dishes_restaurant_idx").on(t.restaurantId)]);

export const cartItems = pgTable(
  "cart_items",
  {
    userId: userId(),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id),
    qty: integer("qty").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.dishId] })],
);

export const confirmations = pgTable("confirmations", {
  id: id(),
  userId: userId(),
  cartHash: text("cart_hash").notNull(),
  total: integer("total").notNull(),
  askedTwiceAt: timestamp("asked_twice_at"),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
});

export const orders = pgTable("orders", {
  id: id(),
  userId: userId(),
  total: integer("total").notNull(),
  cancelledAt: timestamp("cancelled_at"),
  createdAt: createdAt(),
});

export const orderItems = pgTable(
  "order_items",
  {
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id),
    dishId: text("dish_id").notNull(),
    name: text("name").notNull(),
    price: integer("price").notNull(),
    qty: integer("qty").notNull(),
  },
  (t) => [primaryKey({ columns: [t.orderId, t.dishId] })],
);

export const payments = pgTable("payments", {
  id: id(),
  userId: userId(),
  orderId: text("order_id").references(() => orders.id),
  confirmationId: text("confirmation_id").notNull(),
  provider: text("provider").notNull().default("razorpay"),
  providerOrderId: text("provider_order_id").notNull(),
  providerPaymentId: text("provider_payment_id"),
  amount: integer("amount").notNull(), // paise
  currency: text("currency").notNull().default("INR"),
  status: text("status", {
    enum: ["CREATED", "PAID", "FAILED", "REFUNDED"],
  }).notNull(),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export interface StoredRestaurantCard {
  id: string;
  name: string;
  dishes: {
    id: string;
    restaurantId: string;
    restaurantName?: string;
    name: string;
    imageUrl?: string | null;
    vegType: "veg" | "egg" | "nonveg";
    jainFriendly: boolean;
    spiceLevel: number;
    price: number;
    rating: number;
    etaMinutes?: number;
  }[];
}

export type ChatBlock =
  | { kind: "restaurants"; restaurants: StoredRestaurantCard[] }
  | { kind: "preview"; preview: Record<string, unknown> }
  | { kind: "order"; order: Record<string, unknown> };

export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    userId: userId(),
    title: text("title").notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("conversations_user_updated_idx").on(t.userId, t.updatedAt)],
);

export const conversationMessages = pgTable(
  "conversation_messages",
  {
    id: id(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    blocks: jsonb("blocks").$type<ChatBlock[]>(),
    createdAt: createdAt(),
  },
  (t) => [
    index("conversation_messages_conv_created_idx").on(
      t.conversationId,
      t.createdAt,
    ),
  ],
);
