export const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:3000";

export const API_BASE = `${API_ORIGIN}/api`;

export function assetUrl(path?: string | null): string {
  if (!path) return `${API_ORIGIN}/images/north-indian.jpg`;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export function formatINR(amount: number): string {
  const num = Number(amount ?? 0);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatAllergen(a: string): string {
  return a.replace(/_/g, " ");
}

export const ALLERGENS = [
  "peanut",
  "dairy",
  "gluten",
  "soy",
  "tree_nut",
  "egg",
  "shellfish",
] as const;

export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

export const DIETS = [
  { value: "veg", label: "Veg" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "nonveg", label: "Non-veg" },
] as const;

export type Diet = (typeof DIETS)[number]["value"];

export interface Profile {
  userId: string;
  email: string | null;
  diet: Diet;
  allergens: string[];
  city: string;
  address: string | null;
  budget: number;
}

export interface Address {
  id: string;
  label: string;
  street: string;
  city: string;
  isDefault: boolean;
}

export interface SessionInfo {
  id: string;
  deviceLabel: string;
  createdAt: string;
  expiresAt: string | null;
  current: boolean;
}

export interface RestaurantSummary {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  imageUrl?: string | null;
  rating: number;
  openHours: string;
  isOpen: boolean;
  isOpenNow?: boolean;
  priceBand: number;
  totalDishes: number;
  safeDishes: number;
  blockedDishes?: number;
  startingPrice: number | null;
  etaMinutes: number;
}

export interface Dish {
  id: string;
  restaurantId: string;
  restaurantName?: string;
  cuisine?: string;
  name: string;
  imageUrl?: string | null;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
  etaMinutes?: number;
  safe?: boolean;
  safetyReasons?: string[];
}

export interface Bill {
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  taxes: number;
  grandTotal: number;
}

export interface CartItem {
  dishId: string;
  name: string;
  price: number;
  qty: number;
  vegType?: string;
  spiceLevel?: number;
  allergens?: string[];
}

export interface Cart {
  items: CartItem[];
  total: number;
  restaurantId: string | null;
  restaurantName: string | null;
  etaMinutes: number | null;
  bill: Bill;
  overBudget: boolean;
  needsExtraConfirmation: boolean;
}

export interface OrderPreview extends Cart {
  confirmationId: string;
  expiresAt: string;
}

export interface OrderTimelineStep {
  stage: string;
  done: boolean;
  current: boolean;
}

export interface OrderRecord {
  orderId: string;
  total: number;
  status: string;
  cancellable: boolean;
  createdAt: string;
  cancelledAt: string | null;
  items: CartItem[];
  bill: Bill;
  timeline?: OrderTimelineStep[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface CityContext {
  city: string;
  mealSlot: "breakfast" | "lunch" | "snacks" | "dinner" | "late-night";
  greeting: string;
  tempC: number | null;
  weatherLabel: string;
  icon: "sun" | "cloud" | "rain" | "moon" | "coffee";
  headline: string;
  subline: string;
  prompts: string[];
}

export interface ChatRestaurantCard {
  id: string;
  name: string;
  dishes: Dish[];
}

export type ChatBlock =
  | { kind: "restaurants"; restaurants: ChatRestaurantCard[] }
  | { kind: "preview"; preview: OrderPreview }
  | { kind: "order"; order: OrderRecord };

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  blocks?: ChatBlock[] | null;
}

export interface AuditEvent {
  id: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string | null;
  providerOrderId: string;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  status: "CREATED" | "PAID" | "FAILED" | "REFUNDED";
  createdAt: string;
}

export interface AdminOverview {
  kpis: {
    users: number;
    restaurants: number;
    orders: number;
    gmv: number;
    conversations: number;
    guardrailBlocks: number;
    paidPayments: number;
    refundedPayments: number;
    paidRevenue: number;
  };
  recentAudit: AuditEvent[];
  recentPayments: PaymentRecord[];
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {},
): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text };
  }
  if (!res.ok) {
    const message =
      (data as { error?: string } | null)?.error ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}
