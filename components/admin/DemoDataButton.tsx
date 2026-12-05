"use client";

import { useTransition } from "react";
import { loadDemoDataAction } from "@/app/admin/(app)/settings/actions";
import { Button } from "@/components/ui/Button";

// Only rendered on an empty install (spec 3.2). The page refreshes and hides it once loaded.
export function DemoDataButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      className="max-w-[560px]"
      disabled={pending}
      onClick={() => startTransition(async () => void (await loadDemoDataAction()))}
    >
      Load demo data
    </Button>
  );
}
