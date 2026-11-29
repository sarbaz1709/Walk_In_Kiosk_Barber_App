"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { shop } from "@/config/shop";
import { ErrorScreen } from "@/components/screens/Error";

// Catches anything that fails to render and shows the normal Error screen.
// retry() remounts the kiosk page from scratch, which starts on Welcome.
export default function KioskError({ retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const timer = setTimeout(retry, shop.kiosk.errorResetSec * 1000);
    return () => clearTimeout(timer);
  }, [retry]);

  return <ErrorScreen onRestart={retry} />;
}
