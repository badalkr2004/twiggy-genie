import { z } from "zod";

export const env = z
  .object({
    DATABASE_URL: z.string().min(1),
    PORT: z.coerce.number().default(3000),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    CORS_ORIGIN: z.string().optional(),
    ENABLE_EVAL_TOKEN: z.string().optional(),
    EVAL_API_KEY: z.string().optional(),
    ENFORCE_OPEN_HOURS: z.string().optional(),
    TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
    CHAT_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
    CHAT_GLOBAL_DAILY_LIMIT: z.coerce.number().int().positive().default(30),
    LLM_BASE_URL: z.string().optional(),
    LLM_API_KEY: z.string().optional(),
    LLM_MODEL: z.string().optional(),
    LLM_FALLBACK_BASE_URL: z.string().optional(),
    LLM_FALLBACK_API_KEY: z.string().optional(),
    LLM_FALLBACK_MODEL: z.string().optional(),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
    SARVAM_API_KEY: z.string().optional(),
    SARVAM_STT_MODEL: z.string().default('saaras:v3'),
    SARVAM_TTS_MODEL: z.string().default('bulbul:v3'),
    SARVAM_TTS_SPEAKER: z.string().default('anushka'),
  })
  .parse(process.env);
