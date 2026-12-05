import { OptionTile } from "@/components/ui/OptionTile";
import { Screen } from "@/components/ui/Screen";
import type { DayDTO, Shell, SlotDTO } from "./types";

type Props = {
  shell: Shell;
  days: DayDTO[] | null; // null while loading
  selectedDate: string | null;
  maxDaysAhead: number;
  notice?: "taken";
  onSelectDate: (date: string) => void;
  onPick: (slot: SlotDTO, day: DayDTO) => void;
  onBack: () => void;
};

// Step 3 (spec 3.1): a sideways row of days that have open times, then that day's times.
export function TimeStep(props: Props) {
  const { shell, days, notice, onBack } = props;

  return (
    <Screen {...shell} title="Pick a time" onBack={onBack}>
      {days === null ? (
        <Loading />
      ) : days.length === 0 ? (
        <p className="text-body">No open times in the next {props.maxDaysAhead} days.</p>
      ) : (
        <Days {...props} days={days} notice={notice} />
      )}
    </Screen>
  );
}

function Loading() {
  return (
    <div role="status">
      <p className="mb-4 text-body text-muted">Checking open times…</p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-13 rounded-tile bg-surface" />
        ))}
      </div>
    </div>
  );
}

function Days({ days, selectedDate, notice, onSelectDate, onPick }: Props & { days: DayDTO[] }) {
  const day = days.find((candidate) => candidate.date === selectedDate) ?? days[0];

  return (
    <>
      <div
        className="-mx-5 mb-6 flex gap-3 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:px-8"
        role="group"
        aria-label="Days with open times"
      >
        {days.map((candidate) => (
          <OptionTile
            key={candidate.date}
            layout="cell"
            label={candidate.label}
            detail={candidate.dateLabel}
            selected={candidate.date === day.date}
            onClick={() => onSelectDate(candidate.date)}
          />
        ))}
      </div>

      {notice === "taken" && (
        <p className="mb-4 text-body" role="status">
          That time was just taken. Please pick another.
        </p>
      )}

      <div
        className="grid grid-cols-3 gap-3 sm:grid-cols-4"
        role="group"
        aria-label={day.longLabel}
      >
        {day.slots.map((slot) => (
          <OptionTile
            key={slot.start}
            layout="cell"
            label={slot.label}
            onClick={() => onPick(slot, day)}
          />
        ))}
      </div>
    </>
  );
}
