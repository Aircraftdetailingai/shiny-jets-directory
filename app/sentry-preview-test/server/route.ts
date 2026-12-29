import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Temporary: only answers on Vercel preview deployments. Removed before merge.
export async function GET() {
  if (process.env.VERCEL_ENV !== "preview") {
    return new NextResponse("Not found", { status: 404 });
  }
  Sentry.captureException(new Error("Sentry preview test error (server) - shiny-jets-directory"));
  await Sentry.flush(5000);
  return NextResponse.json({ ok: true });
}
