"use client";

import { useState, useTransition, type FormEvent } from "react";
import { deleteService, saveService, type FormResult } from "@/app/admin/(app)/services/actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Checkbox } from "./Checkbox";
import { ConfirmDelete } from "./ConfirmDelete";

export type ServiceFormValues = {
  id: string | "new";
  name: string;
  durationMin: string;
  price: string; // "45" or "12.50", "" for no price
  bufferMin: string;
  staffIds: string[];
  active: boolean;
};

// "Edit service" (spec 3.2). Saving goes back to the list; errors show under each field.
export function ServiceForm({
  initial,
  staff,
}: {
  initial: ServiceFormValues;
  staff: { id: string; name: string; active: boolean }[];
}) {
  const [values, setValues] = useState(initial);
  const [result, setResult] = useState<FormResult>({});
  const [pending, startTransition] = useTransition();
  const errors = result.errors ?? {};

  function set<K extends keyof ServiceFormValues>(key: K, value: ServiceFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setResult({});
  }

  function toggleStaff(id: string, on: boolean) {
    set("staffIds", on ? [...values.staffIds, id] : values.staffIds.filter((s) => s !== id));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { id, ...input } = values;
    startTransition(async () => setResult((await saveService(id, input)) ?? {}));
  }

  return (
    <div className="flex max-w-[560px] flex-col gap-10">
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <TextField
          label="Name"
          value={values.name}
          onChange={(v) => set("name", v)}
          maxLength={60}
          error={errors.name}
        />
        <TextField
          label="Length (minutes)"
          inputMode="numeric"
          value={values.durationMin}
          onChange={(v) => set("durationMin", v)}
          error={errors.durationMin}
        />
        <TextField
          label="Price ($)"
          inputMode="decimal"
          value={values.price}
          onChange={(v) => set("price", v)}
          hint="Optional. Leave it empty to show no price."
          error={errors.price}
        />
        <TextField
          label="Clean-up time after (minutes)"
          inputMode="numeric"
          value={values.bufferMin}
          onChange={(v) => set("bufferMin", v)}
          hint="Blocks time after each booking. Customers don't see it."
          error={errors.bufferMin}
        />

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-2 text-body">Who does it</legend>
          {staff.length === 0 && (
            <p className="text-body text-muted">Add staff first, then choose who does it.</p>
          )}
          {staff.map((person) => (
            <Checkbox
              key={person.id}
              checked={values.staffIds.includes(person.id)}
              onChange={(on) => toggleStaff(person.id, on)}
            >
              {person.name}
              {!person.active && <span className="text-muted"> · Hidden</span>}
            </Checkbox>
          ))}
          {errors.staffIds && <p className="text-small text-danger">{errors.staffIds}</p>}
        </fieldset>

        <Checkbox checked={values.active} onChange={(on) => set("active", on)}>
          Show on booking page
        </Checkbox>

        <div className="flex flex-col gap-3">
          <Button type="submit" disabled={pending}>
            Save
          </Button>
          <p className="min-h-6 text-body text-danger" role="status">
            {result.error ?? (Object.keys(errors).length > 0 ? "Please fix the fields above." : "")}
          </p>
        </div>
      </form>

      {initial.id !== "new" && (
        <ConfirmDelete
          label="Delete service"
          question={`Delete ${initial.name}? Past bookings keep their details.`}
          onDelete={() => deleteService(initial.id)}
        />
      )}
    </div>
  );
}
