import { z } from 'zod';
import { validDemoPassword } from './demo-admin.js';

const settings = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGO_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  DEMO_PASSWORD: z.preprocess(value => value || undefined,
    z.string().refine(validDemoPassword, 'Use a demo password of 8 to 72 bytes.').optional()),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  ELO_K: z.coerce.number().int().min(1).max(100).default(32),
  ABORT_WINDOW_MS: z.coerce.number().int().min(100).default(20000),
  ANALYSIS_DEPTH: z.coerce.number().int().min(1).max(20).default(12),
  VALKEY_URL: z.preprocess(value => value || undefined,
    z.url().refine(value => ['redis:', 'rediss:'].includes(new URL(value).protocol)).optional()),
  RATE_LIMIT_NAMESPACE: z.preprocess(value => value || undefined, z.string().trim().min(1).max(80).optional()),
  ARENA_TELEMETRY_OTLP_ENDPOINT: z.preprocess(value => value || undefined,
    z.url().refine(value => new URL(value).protocol === 'https:', 'Use an HTTPS telemetry endpoint.').optional()),
  ARENA_TELEMETRY_OTLP_PROTOCOL: z.string().optional(),
  ARENA_TELEMETRY_OTLP_HEADERS: z.string().optional(),
  OTEL_SERVICE_NAME: z.string().min(1).max(80).optional(),
  OTEL_AUTHORIZATION: z.string().optional(),
  MAILEROO_API_KEY: z.string().trim().optional(),
  MAILEROO_SENDER: z.preprocess(value => typeof value === 'string' ? value.trim() || undefined : value,
    z.email().optional()),
  AI_API_KEY: z.string().optional(),
  AI_API_URL: z.url().default('https://api.openai.com/v1/chat/completions'),
  AI_MODEL: z.string().default('gpt-4o-mini'),
});

export function readConfig(env = process.env) {
  // Existing deployments keep their shared collector until app tracing is enabled.
  const legacy = env.ARENA_TRACING_ENABLED !== 'true';
  const config = settings.parse({
    ...env,
    ARENA_TELEMETRY_OTLP_ENDPOINT: env.ARENA_TELEMETRY_OTLP_ENDPOINT ?? (legacy ? env.OTEL_EXPORTER_OTLP_ENDPOINT : undefined),
    ARENA_TELEMETRY_OTLP_PROTOCOL: env.ARENA_TELEMETRY_OTLP_PROTOCOL ?? (legacy ? env.OTEL_EXPORTER_OTLP_PROTOCOL : undefined),
    ARENA_TELEMETRY_OTLP_HEADERS: env.ARENA_TELEMETRY_OTLP_HEADERS ?? (legacy ? env.OTEL_EXPORTER_OTLP_HEADERS : undefined),
  });
  return { ...config, origins: config.CLIENT_URL.split(',').map(url => new URL(url.trim()).origin) };
}
