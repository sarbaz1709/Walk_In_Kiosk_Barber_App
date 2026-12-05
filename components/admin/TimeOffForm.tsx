"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import {
  addTimeOff,
  timeOffConflicts,
  type TimeOffResult,
} from "@/app/admin/(app)/time-off/actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";

type Values = {
  staffId: string;
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
  note: string;
};

const inputClass =
  "h-14 rounded-field border border-muted bg-surface px-4 text-body focus:outline-2 focus:outline-offset-2 focus:outline-ink";

// "+ Add time off" (spec 3.2). While filling it in, it says how many bookings fall inside,
// so the owner can cancel them by hand (they are not cancelled automatically).
export function TimeOffForm({
  staff,
  today,
}: {
  staff: { id: string; name: string }[];
  today: string;
}) {
  const blank: Values = {
    staffId: "everyone",
    fromDate: today,
    fromTime: "09:00",
    toDate: today,
    toTime: "17:00",
    note: "",
  };
  const [values, setValues] = useState(blank);
  const [result, setResult] = useState<TimeOffResult>({});
  const [conflicts, setConflicts] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const latest = useRef(0);
  const errors = result.errors ?? {};

  async function check(next: Values) {
    const request = ++latest.current;
    const count = await timeOffConflicts(next);
    if (request === latest.current) setConflicts(count);
  }

  function set(key: keyof Values, value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    setResult({});
    check(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const answer = await addTimeOff(values);
      setResult(answer);
      if (answer.ok) {
        setValues(blank);
        setConflicts(null);
      }
    });
  }

  const who =
    values.staffId === "everyone" ? null : staff.find((s) => s.id === values.staffId)?.name;
  const plural = (n: number) => (n === 1 ? "1 booking" : `${n} bookings`);
  const note =
    conflicts && conflicts > 0
      ? who
        ? `${who} has ${plural(conflicts)} during this time.`
        : `There ${conflicts === 1 ? "is" : "are"} ${plural(conflicts)} during this time.`
      : null;

  return (
    <form onSubmit={submit} className="flex max-w-[560px] flex-col gap-6" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor="time-off-who" className="text-body">
          Who
        </label>
        <select
          id="time-off-who"
          className={`${inputClass} w-full`}
          value={values.staffId}
          onChange={(e) => set("staffId", e.target.value)}
        >
          <option value="everyone">Everyone</option>
          {staff.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </div>

      {(["from", "to"] as const).map((end) => (
        <fieldset key={end} className="flex flex-col gap-2">
          <legend className="mb-2 text-body">{end === "from" ? "From" : "To"}</legend>
          <div className="flex flex-wrap gap-3">
            <input
              type="date"
              aria-label={`${end === "from" ? "From" : "To"} date`}
              aria-describedby={
                (errors[`${end}Date`] ?? errors[`${end}Time`]) ? `time-off-${end}-error` : undefined
              }
              className={inputClass}
              value={values[`${end}Date`]}
              onChange={(e) => set(`${end}Date`, e.target.value)}
            />
            <input
              type="time"
              step={300}
              aria-label={`${end === "from" ? "From" : "To"} time`}
              aria-describedby={
                (errors[`${end}Date`] ?? errors[`${end}Time`]) ? `time-off-${end}-error` : undefined
              }
              className={inputClass}
              value={values[`${end}Time`]}
              onChange={(e) => set(`${end}Time`, e.target.value)}
            />
          </div>
          {(errors[`${end}Date`] ?? errors[`${end}Time`]) && (
            <p id={`time-off-${end}-error`} className="text-small text-danger">
              {errors[`${end}Date`] ?? errors[`${end}Time`]}
            </p>
          )}
        </fieldset>
      ))}

      <TextField
        label="Note (optional)"
        value={values.note}
        onChange={(value) => set("note", value)}
        maxLength={60}
        error={errors.note}
      />

      {note && (
        <p className="text-body" role="status">
          {note}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <Button type="submit" disabled={pending}>
          Add time off
        </Button>
        <p className="min-h-6 text-body" role="status">
          {result.ok ? "Added." : ""}
        </p>
      </div>
    </form>
  );
}
