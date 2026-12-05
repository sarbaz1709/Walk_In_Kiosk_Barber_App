import { OptionTile } from "@/components/ui/OptionTile";
import { Screen } from "@/components/ui/Screen";
import type { Catalog, Shell } from "./types";

type Props = {
  shell: Shell;
  catalog: Catalog | null; // null while loading
  onPick: (serviceId: string) => void;
};

// Step 1 (spec 3.1): one tile per bookable service, or the paused / not-set-up message.
export function ServiceStep({ shell, catalog, onPick }: Props) {
  if (!catalog) {
    return (
      <Screen {...shell} title="Choose a service">
        <div className="flex flex-col gap-3" role="status" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-18 rounded-tile bg-surface" />
          ))}
        </div>
      </Screen>
    );
  }

  if (!catalog.business.bookingOpen) return <Screen {...shell} title="Online booking is paused." />;
  if (catalog.services.length === 0) {
    return <Screen {...shell} title="Online booking isn't set up yet." />;
  }

  return (
    <Screen {...shell} title="Choose a service">
      <div className="flex flex-col gap-3">
        {catalog.services.map((service) => (
          <OptionTile
            key={service.id}
            label={service.name}
            detail={
              service.priceLabel
                ? `${service.durationLabel} · ${service.priceLabel}`
                : service.durationLabel
            }
            onClick={() => onPick(service.id)}
          />
        ))}
      </div>
    </Screen>
  );
}
