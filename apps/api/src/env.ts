import { z } from "zod";

// Load apps/api/.env into process.env (tsx does not do this automatically).
try {
  process.loadEnvFile();
} catch {
  // No .env file — run on defaults.
}

/**
 * All secrets live here, on the backend only. The mobile app never receives
 * any of these values.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().default("file:./dev.db"),
  JWT_SECRET: z.string().default("local-dev-secret-change-in-production"),

  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().default("https://api.openai.com/v1"),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),

  VENDOR_PROVIDER: z.enum(["mock", "google", "yelp", "csv"]).default("mock"),
  GOOGLE_PLACES_API_KEY: z.string().optional(),
  YELP_API_KEY: z.string().optional(),

  // Compliance switches. Defaults are the safest possible configuration.
  OUTREACH_MODE: z.enum(["draft", "manual", "live"]).default("draft"),
  ENABLE_LIVE_OUTREACH: z.coerce.boolean().default(false),
  A2P_REGISTRATION_CONFIGURED: z.coerce.boolean().default(false),

  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_NUMBER: z.string().optional(),
});

export const env = EnvSchema.parse(process.env);

export const isProduction = env.NODE_ENV === "production";
