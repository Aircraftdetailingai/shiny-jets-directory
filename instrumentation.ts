export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

// Next.js 14 has no onRequestError hook, so errors thrown while rendering on the
// server (Server Components, route handlers) are reported here instead.
export async function onRequestError(err: unknown, request: unknown, context: unknown) {
  const Sentry = await import("@sentry/nextjs");
  const capture = (Sentry as unknown as { captureRequestError?: (e: unknown, r: unknown, c: unknown) => void }).captureRequestError;
  if (typeof capture === "function") {
    capture(err, request, context);
  } else {
    Sentry.captureException(err);
  }
  await Sentry.flush(2000);
}
