import { z } from "zod";

export const CITIES: Record<string, [number, number]> = {
  Bengaluru: [12.97, 77.59],
  Mumbai: [19.07, 72.88],
  Delhi: [28.61, 77.21],
  Hyderabad: [17.39, 78.49],
  Chennai: [13.08, 80.27],
  Pune: [18.52, 73.86],
};

export const profileInput = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z
    .array(z.string().transform((a) => a.toLowerCase().trim().replace(/[ -]/g, "_")))
    .default([]),
  city: z.string().refine((c) => Object.hasOwn(CITIES, c), "unsupported city"),
  budget: z.number().int().positive().max(100000).default(500),
});
export type ProfileInput = z.infer<typeof profileInput>;

export const credentials = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(8).max(72),
});
export const signupInput = credentials.extend({
  ...profileInput.shape,
  address: z.string().min(5).max(200),
});
export const profileUpdate = profileInput.extend({
  address: z.string().min(5).max(200),
});
export const addressInput = z.object({
  label: z.string().min(1).max(40),
  street: z.string().min(5).max(200),
  city: z.string().refine((c) => Object.hasOwn(CITIES, c), "unsupported city"),
  isDefault: z.boolean().optional(),
});
export type SignupInput = z.infer<typeof signupInput>;
export type AddressInput = z.infer<typeof addressInput>;
