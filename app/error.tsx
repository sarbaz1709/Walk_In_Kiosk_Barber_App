"use client"; // Error boundaries must be Client Components

import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";

// Catches anything that fails to render and shows the Error copy from spec section 3.1.
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Screen>
      <h1 className="text-title">Something went wrong.</h1>
      <p className="mt-2 text-body">Please try again.</p>
      <div className="mt-8">
        <Button variant="secondary" onClick={retry}>
          Start over
        </Button>
      </div>
    </Screen>
  );
}
