"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  adminAvailability,
  adminCreateBooking,
  type NewBookingResult,
} from "@/app/admin/(app)/bookings/actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { typedPhone } from "@/lib/format";
import { customerName } from "@/lib/validation";

type Service = { id: string; name: string; staffIds: string[] };
type Staff = { id: string; name: string };
type Slot = { start: string; label: string };

const selectClass =
  "h-14 w-full rounded-field border border-muted bg-surface px-4 text-body disabled:text-muted focus:outline-2 focus:outline-offset-2 focus:outline-ink";

// Spec 3.2 "New booking": service, staff (or Anyone), day, time (from the same
// availability as the booking page, with no minimum notice), name and phone.
export function NewBookingForm({
  services,
  staff,
  initialDate,
  minDate,
  maxDate,
}: {
  services: Service[];
  staff: Staff[];
  initialDate: string;
  minDate: string;
  maxDate: string;
}) {
  const [serviceId, setServiceId] = useState("");
  const [staffId, setStaffId] = useState("any");
  const [date, setDate] = useState(initialDate);
  const [slots, setSlots] = useState<Slot[] | "loading" | null>(null);
  const [start, setStart] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState({ digits: "", display: "" });
  const [result, setResult] = useState<NewBookingResult>({});
  const [pending, startTransition] = useTransition();
  const latest = useRef(0);
  const errors = result.errors ?? {};

  const service = services.find((s) => s.id === serviceId);
  const eligible = staff.filter((person) => service?.staffIds.includes(person.id));

  // Fetch the time options whenever service, staff or day changes.
  // Only the latest request may fill the list (answers can arrive out of order).
  async function loadTimes(nextService: string, nextStaff: string, nextDate: string) {
    const request = ++latest.current;
    setStart("");
    setResult({});
    if (!nextService || !nextDate) return setSlots(null);
    setSlots("loading");
    const answer = await adminAvailability(nextService, nextStaff, nextDate);
    if (request === latest.current) setSlots("slots" in answer ? answer.slots : []);
  }

  function pickService(id: string) {
    const offers = services.find((s) => s.id === id)?.staffIds ?? [];
    const nextStaff = staffId !== "any" && !offers.includes(staffId) ? "any" : staffId;
    setServiceId(id);
    setStaffId(nextStaff);
    loadTimes(id, nextStaff, date);
  }

  const valid =
    Boolean(serviceId && start) &&
    customerName.safeParse(name).success &&
    phone.digits.length === 10;

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const answer = await adminCreateBooking({
        service: serviceId,
        staff: staffId,
        start,
        name: name.trim(),
        phone: phone.digits,
      });
      setResult(answer ?? {});
      if (answer?.error) loadTimes(serviceId, staffId, date); // that time was just taken: refresh
    });
  }

  return (
    <form onSubmit={submit} className="flex max-w-[560px] flex-col gap-6" noValidate>
      <Field label="Service" error={errors.service}>
        {(id) => (
          <select
            id={id}
            className={selectClass}
            value={serviceId}
            onChange={(e) => pickService(e.target.value)}
          >
            <option value="" disabled>
              Pick a service
            </option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Staff" error={errors.staff}>
        {(id) => (
          <select
            id={id}
            className={selectClass}
            value={staffId}
            disabled={!service}
            onChange={(e) => {
              setStaffId(e.target.value);
              loadTimes(serviceId, e.target.value, date);
            }}
          >
            <option value="any">Anyone</option>
            {eligible.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Day">
        {(id) => (
          <input
            id={id}
            type="date"
            className={selectClass}
            value={date}
            min={minDate}
            max={maxDate}
            onChange={(e) => {
              setDate(e.target.value);
              loadTimes(serviceId, staffId, e.target.value);
            }}
          />
        )}
      </Field>

      <Field
        label="Time"
        error={errors.start}
        hint={
          slots === null
            ? "Pick a service and a day first."
            : slots === "loading"
              ? "Checking open times…"
              : slots.length === 0
                ? "No open times on this day."
                : undefined
        }
      >
        {(id, describedBy) => (
          <select
            id={id}
            aria-describedby={describedBy}
            className={selectClass}
            value={start}
            disabled={!Array.isArray(slots) || slots.length === 0}
            onChange={(e) => {
              setStart(e.target.value);
              setResult({});
            }}
          >
            <option value="" disabled>
              Pick a time
            </option>
            {Array.isArray(slots) &&
              slots.map((slot) => (
                <option key={slot.start} value={slot.start}>
                  {slot.label}
                </option>
              ))}
          </select>
        )}
      </Field>

      <TextField
        label="Name"
        value={name}
        onChange={(value) => {
          setName(value);
          setResult({});
        }}
        autoComplete="off"
        maxLength={60}
        error={errors.name}
      />
      <TextField
        label="Phone number"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        value={phone.display}
        onChange={(value) => {
          setPhone(typedPhone(value));
          setResult({});
        }}
        error={errors.phone}
      />

      <div className="flex flex-col gap-3">
        <Button type="submit" disabled={!valid || pending}>
          {pending ? "Booking…" : "Book"}
        </Button>
        <p className="min-h-6 text-body text-danger" role="status">
          {result.error ?? ""}
        </p>
      </div>
    </form>
  );
}

// A label, a control and a hint or error under it.
function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string, describedBy?: string) => ReactNode;
}) {
  const id = `field-${label.toLowerCase().replace(/\s+/g, "-")}`;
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
