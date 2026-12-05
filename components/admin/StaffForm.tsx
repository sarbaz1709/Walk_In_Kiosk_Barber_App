"use client";

import { useState, useTransition, type FormEvent } from "react";
import type { FormResult } from "@/app/admin/(app)/services/actions";
import { deleteStaff, saveStaff } from "@/app/admin/(app)/staff/actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Checkbox } from "./Checkbox";
import { ConfirmDelete } from "./ConfirmDelete";
import { WeeklyHours, type Range } from "./WeeklyHours";

export type StaffFormValues = {
  id: string | "new";
  name: string;
  active: boolean;
  serviceIds: string[];
  hours: Range[];
};

// "Edit staff member" (spec 3.2): name, takes bookings, services and weekly hours, saved together.
export function StaffForm({
  initial,
  services,
}: {
  initial: StaffFormValues;
  services: { id: string; name: string; active: boolean }[];
}) {
  const [values, setValues] = useState(initial);
  const [result, setResult] = useState<FormResult>({});
  const [pending, startTransition] = useTransition();
  const errors = result.errors ?? {};

  function set<K extends keyof StaffFormValues>(key: K, value: StaffFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setResult({});
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { id, ...input } = values;
    startTransition(async () => setResult((await saveStaff(id, input)) ?? {}));
  }

  return (
    <div className="flex max-w-[720px] flex-col gap-10">
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <div className="max-w-[560px]">
          <TextField
            label="Name"
            value={values.name}
            onChange={(v) => set("name", v)}
            maxLength={40}
            error={errors.name}
          />
        </div>
        <Checkbox checked={values.active} onChange={(on) => set("active", on)}>
          Takes bookings
        </Checkbox>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-2 text-body">Services</legend>
          {services.length === 0 && <p className="text-body text-muted">No services yet.</p>}
          {services.map((service) => (
            <Checkbox
              key={service.id}
              checked={values.serviceIds.includes(service.id)}
              onChange={(on) =>
                set(
                  "serviceIds",
                  on
                    ? [...values.serviceIds, service.id]
                    : values.serviceIds.filter((s) => s !== service.id),
                )
              }
            >
              {service.name}
              {!service.active && <span className="text-muted"> · Hidden</span>}
            </Checkbox>
          ))}
        </fieldset>

        <WeeklyHours
          hours={values.hours}
          onChange={(hours) => set("hours", hours)}
          errors={errors}
        />

        <div className="flex max-w-[560px] flex-col gap-3">
          <Button type="submit" disabled={pending}>
            Save
          </Button>
          <p className="min-h-6 text-body text-danger" role="status">
            {result.error ?? (Object.keys(errors).length > 0 ? "Please fix the fields above." : "")}
          </p>
        </div>
      </form>

      {initial.id !== "new" && (
        <div className="max-w-[560px]">
          <ConfirmDelete
            label="Delete staff member"
            question={`Delete ${initial.name}? This can't be undone.`}
            onDelete={() => deleteStaff(initial.id)}
          />
        </div>
      )}
    </div>
  );
}
