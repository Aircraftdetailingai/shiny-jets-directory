import * as Sentry from "@sentry/nextjs";

const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV;

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: vercelEnv || process.env.NODE_ENV,
  tracesSampleRate: vercelEnv === "production" ? 0.1 : 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: false, response: false },
    httpBodies: [],
    urlQueryParams: false,
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    stackFrameVariables: false,
  },
});
