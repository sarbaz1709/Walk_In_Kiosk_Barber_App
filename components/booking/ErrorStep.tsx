import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import type { Shell } from "./types";

type Props = { shell: Shell; kind: "server" | "rate"; onRestart: () => void };

// Spec 3.1: any failure, or too many attempts from this device.
export function ErrorStep({ shell, kind, onRestart }: Props) {
  return (
    <Screen {...shell}>
      <h1 className="text-title">Something went wrong.</h1>
      <p className="mt-2 text-body">
        {kind === "rate" ? "Too many attempts. Please try again in a few minutes." : "Please try again."}
      </p>
      <div className="mt-8">
        <Button variant="secondary" onClick={onRestart}>
          Start over
        </Button>
      </div>
    </Screen>
  );
}
