"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useState } from "react";

export default function SentryPreviewTestClient({ server }: { server: boolean }) {
  const [status, setStatus] = useState("sending");
  useEffect(() => {
    (async () => {
      if (server) {
        const res = await fetch("/sentry-preview-test/server", { cache: "no-store" });
        setStatus("server responded " + res.status);
        return;
      }
      Sentry.captureException(new Error("Sentry preview test error (browser) - shiny-jets-directory"));
      const ok = await Sentry.flush(5000);
      setStatus(ok ? "browser error sent" : "browser error not sent");
    })();
  }, [server]);
  return <p>{status}</p>;
}
