import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";

type ErrorScreenProps =
  | { notKiosk?: false; onRestart: () => void }
  // Shown to any device that isn't the registered iPad (section 12). No way out on purpose.
  | { notKiosk: true; onRestart?: never };

export function ErrorScreen(props: ErrorScreenProps) {
  if (props.notKiosk) {
    return (
      <Screen>
        <h1 className="text-title">This page only works on the shop&apos;s kiosk.</h1>
      </Screen>
    );
  }

  return (
    <Screen>
      <h1 className="text-title">Something went wrong.</h1>
      <p className="mt-2 text-body">Please let the barber know you&apos;re here.</p>
      <div className="mt-12">
        <Button variant="secondary" onClick={props.onRestart}>
          Back to start
        </Button>
      </div>
    </Screen>
  );
}
