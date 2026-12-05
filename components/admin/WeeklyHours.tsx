"use client";

export type Range = { weekday: number; startTime: string; endTime: string };

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const timeClass =
  "h-14 w-[7.5rem] rounded-field border border-muted bg-surface px-3 text-body focus:outline-2 focus:outline-offset-2 focus:outline-ink";

// "HH:mm" plus minutes, capped at 23:55.
function later(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number);
  const total = Math.min(h * 60 + m + minutes, 23 * 60 + 55);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// Weekly hours (spec 3.2): one row per weekday, Monday first. Each day is "Closed" or one
// or more ranges; "+ Add hours" adds one, "×" removes one. Errors arrive per weekday.
export function WeeklyHours({
  hours,
  onChange,
  errors,
}: {
  hours: Range[];
  onChange: (hours: Range[]) => void;
  errors: Record<string, string>;
}) {
  function add(weekday: number) {
    const day = hours.filter((h) => h.weekday === weekday);
    const last = day.at(-1);
    const range = last
      ? { weekday, startTime: later(last.endTime, 60), endTime: later(last.endTime, 180) }
      : { weekday, startTime: "09:00", endTime: "17:00" };
    onChange([...hours, range]);
  }

  function update(index: number, change: Partial<Range>) {
    onChange(hours.map((h, i) => (i === index ? { ...h, ...change } : h)));
  }

  return (
    <fieldset className="flex flex-col">
      <legend className="mb-2 text-body">Weekly hours</legend>
      {DAYS.map((dayName, i) => {
        const weekday = i + 1;
        const ranges = hours
          .map((h, index) => ({ ...h, index }))
          .filter((h) => h.weekday === weekday);
        const error = errors[`hours.${weekday}`];
        return (
          <div
            key={weekday}
            className="flex flex-col gap-2 border-b border-line py-3 sm:flex-row sm:items-start"
          >
            <p className="w-32 shrink-0 pt-2.5 text-body">{dayName}</p>
            <div className="flex flex-1 flex-col gap-2">
              {ranges.length === 0 && <p className="pt-2.5 text-body text-muted">Closed</p>}
              {ranges.map((range) => (
                <div key={range.index} className="flex items-center gap-2">
                  <input
                    type="time"
                    step={300}
                    value={range.startTime}
                    onChange={(event) => update(range.index, { startTime: event.target.value })}
                    aria-label={`${dayName} from`}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `hours-${weekday}-error` : undefined}
                    className={timeClass}
                  />
                  <span aria-hidden="true">–</span>
                  <input
                    type="time"
                    step={300}
                    value={range.endTime}
                    onChange={(event) => update(range.index, { endTime: event.target.value })}
                    aria-label={`${dayName} to`}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `hours-${weekday}-error` : undefined}
                    className={timeClass}
                  />
                  <button
                    type="button"
                    onClick={() => onChange(hours.filter((_, j) => j !== range.index))}
                    aria-label={`Remove ${range.startTime}–${range.endTime} on ${dayName}`}
                    className="inline-flex size-12 items-center justify-center rounded-tile text-ink focus-visible:outline-2 focus-visible:outline-ink active:scale-[0.98] motion-reduce:active:scale-100"
                  >
                    <svg
                      aria-hidden="true"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    >
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
              {error && (
                <p id={`hours-${weekday}-error`} className="text-small text-danger">
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={() => add(weekday)}
                className="inline-flex h-12 items-center self-start rounded-tile text-body underline focus-visible:outline-2 focus-visible:outline-ink active:scale-[0.98] motion-reduce:active:scale-100"
              >
                + Add hours
              </button>
            </div>
          </div>
        );
      })}
    </fieldset>
  );
}
