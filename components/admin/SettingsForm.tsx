"use client";

import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { saveSettings, type SaveSettingsResult } from "@/app/admin/(app)/settings/actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { typedPhone } from "@/lib/format";

export type SettingsValues = {
  businessName: string;
  timezone: string;
  contactPhoneDigits: string; // "" or 10 digits
  bookingOpen: boolean;
  minNoticeMin: number;
  maxDaysAhead: number;
  stepMin: number;
};

const STEPS = [5, 10, 15, 20, 30, 60];
const selectClass =
  "h-14 w-full rounded-field border bg-surface px-4 text-body focus:outline-2 focus:outline-offset-2 focus:outline-ink";

// The Settings form (spec 3.2). Fields keep what was typed if Save is refused.
export function SettingsForm({ initial, zones }: { initial: SettingsValues; zones: string[] }) {
  const [name, setName] = useState(initial.businessName);
  const [timezone, setTimezone] = useState(initial.timezone);
  const [phone, setPhone] = useState(typedPhone(initial.contactPhoneDigits));
  const [bookingOpen, setBookingOpen] = useState(initial.bookingOpen);
  const [notice, setNotice] = useState(String(initial.minNoticeMin));
  const [daysAhead, setDaysAhead] = useState(String(initial.maxDaysAhead));
  const [step, setStep] = useState(String(initial.stepMin));
  const [result, setResult] = useState<SaveSettingsResult>({});
  const [pending, startTransition] = useTransition();
  const errors = result.errors ?? {};
  const edited = () => setResult({});

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      setResult(
        await saveSettings({
          businessName: name,
          timezone,
          contactPhone: phone.digits,
          bookingOpen,
          minNoticeMin: notice,
          maxDaysAhead: daysAhead,
          stepMin: step,
        }),
      );
    });
  }

  const zoneList = zones.includes(timezone) ? zones : [timezone, ...zones];

  return (
    <form onSubmit={submit} className="flex max-w-[560px] flex-col gap-6" noValidate>
      <TextField
        label="Business name"
        value={name}
        onChange={(value) => {
          setName(value);
          edited();
        }}
        maxLength={60}
        error={errors.businessName}
      />

      <Select
        label="Time zone"
        hint="Changing this moves your weekly hours to the new zone. Existing bookings keep their times."
        error={errors.timezone}
      >
        {(id, describedBy) => (
          <select
            id={id}
            aria-describedby={describedBy}
            value={timezone}
            onChange={(event) => {
              setTimezone(event.target.value);
              edited();
            }}
            className={`${selectClass} ${errors.timezone ? "border-danger" : "border-muted"}`}
          >
            {zoneList.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        )}
      </Select>

      <TextField
        label="Contact phone"
        type="tel"
        inputMode="tel"
        value={phone.display}
        onChange={(value) => {
          setPhone(typedPhone(value));
          edited();
        }}
        hint="Optional. Shown to customers on the booking page."
        error={errors.contactPhone}
      />

      <label className="flex min-h-12 items-center gap-3 text-body">
        <input
          type="checkbox"
          checked={bookingOpen}
          onChange={(event) => {
            setBookingOpen(event.target.checked);
            edited();
          }}
          className="size-6 accent-ink"
        />
        Take online bookings
      </label>

      <TextField
        label="Minimum notice (minutes)"
        inputMode="numeric"
        value={notice}
        onChange={(value) => {
          setNotice(value);
          edited();
        }}
        error={errors.minNoticeMin}
      />
      <TextField
        label="Book up to (days ahead)"
        inputMode="numeric"
        value={daysAhead}
        onChange={(value) => {
          setDaysAhead(value);
          edited();
        }}
        error={errors.maxDaysAhead}
      />

      <Select label="Time step (minutes)" error={errors.stepMin}>
        {(id, describedBy) => (
          <select
            id={id}
            aria-describedby={describedBy}
            value={step}
            onChange={(event) => {
              setStep(event.target.value);
              edited();
            }}
            className={`${selectClass} ${errors.stepMin ? "border-danger" : "border-muted"}`}
          >
            {STEPS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes}
              </option>
            ))}
          </select>
        )}
      </Select>

      <div className="flex flex-col gap-3">
        <Button type="submit" disabled={pending}>
          Save
        </Button>
        <p className="min-h-6 text-body" role="status">
          {result.ok
            ? "Saved."
            : Object.keys(errors).length > 0
              ? "Please fix the fields above."
              : ""}
        </p>
      </div>
    </form>
  );
}

// A label, the control, and a hint or error under it (like TextField, for <select>).
function Select({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string, describedBy: string | undefined) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body">
        {label}
      </label>
      {children(id, note ? `${id}-note` : undefined)}
      {note && (
        <p id={`${id}-note`} className={`text-small ${error ? "text-danger" : "text-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}
