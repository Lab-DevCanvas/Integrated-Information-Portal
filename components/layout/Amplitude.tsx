"use client";

import { useEffect } from "react";
import { initAll } from "@amplitude/unified";

/** Mounted once in the root layout. Initializes Amplitude in the browser (analytics with
 * autocapture, plus Session Replay) so `track()` calls elsewhere in the app are delivered. */
export function Amplitude() {
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY;
    if (!key) {
      console.error("[amplitude] NEXT_PUBLIC_AMPLITUDE_API_KEY is not set — no events will be sent");
      return;
    }
    // The API key must be the positional first argument; an options-object-only call silently no-ops.
    initAll(key, {
      serverZone: "US",
      analytics: { autocapture: true },
      sessionReplay: { sampleRate: 1 },
    });
  }, []);

  return null;
}
