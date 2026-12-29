import { notFound } from "next/navigation";
import SentryPreviewTestClient from "./SentryPreviewTestClient";

export const dynamic = "force-dynamic";

// Temporary: only answers on Vercel preview deployments. Removed before merge.
export default function SentryPreviewTestPage({ searchParams }: { searchParams?: { server?: string } }) {
  if (process.env.VERCEL_ENV !== "preview") notFound();
  return <SentryPreviewTestClient server={searchParams?.server === "1"} />;
}
