import "server-only";

/**
 * Minimal structured server logger. Writes JSON lines in production so logs
 * are searchable in Vercel; never log secrets, tokens or full card data.
 */
type Level = "info" | "warn" | "error";

function write(level: Level, message: string, context?: Record<string, unknown>) {
  const entry = { level, message, ...context, time: new Date().toISOString() };
  const line = process.env.NODE_ENV === "production" ? JSON.stringify(entry) : `[${level}] ${message}`;
  const extra = process.env.NODE_ENV === "production" || !context ? [] : [context];
  if (level === "error") console.error(line, ...extra);
  else if (level === "warn") console.warn(line, ...extra);
  else console.info(line, ...extra);
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) => write("info", message, context),
  warn: (message: string, context?: Record<string, unknown>) => write("warn", message, context),
  error: (message: string, context?: Record<string, unknown>) => write("error", message, context),
};

/** Safe summary of an unknown error for logs. */
export function describeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) return { error: error.message, name: error.name };
  return { error: String(error) };
}
