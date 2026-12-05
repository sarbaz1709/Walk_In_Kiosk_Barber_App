"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { TextField } from "@/components/ui/TextField";
import { typedPhone } from "@/lib/format";
import { customerName } from "@/lib/validation";
import type { Shell } from "./types";

// What the page reports back after a failed booking that stays on this step.
export type DetailsProblem = { phoneLimit?: boolean; fields?: ("name" | "phone")[] };

type Props = {
  shell: Shell;
  title: string; // "Skin fade with Alex" / "Skin fade with anyone available"
  when: string; // "Tue, Dec 8 · 2:15 PM"
  timeLabel: string; // "2:15 PM"
  onBook: (name: string, phoneDigits: string) => Promise<DetailsProblem | void>;
  onBack: () => void;
};

// Step 4 (spec 3.1): name and phone, then Book.
export function DetailsStep({ shell, title, when, timeLabel, onBook, onBack }: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState({ digits: "", display: "" });
  const [booking, setBooking] = useState(false);
  const [problem, setProblem] = useState<DetailsProblem>({});

  const valid = customerName.safeParse(name).success && phone.digits.length === 10;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || booking) return;
    setBooking(true);
    const result = await onBook(name.trim(), phone.digits);
    // Only reached when the booking stays on this step (otherwise the step is gone).
    setBooking(false);
    if (result) setProblem(result);
  }

  return (
    <Screen {...shell} title={title} onBack={onBack}>
      <p className="-mt-4 mb-8 text-body">{when}</p>
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <TextField
          label="Your name"
          value={name}
          onChange={(value) => {
            setName(value);
            setProblem({});
          }}
          autoComplete="name"
          autoCapitalize="words"
          maxLength={60}
          invalid={problem.fields?.includes("name")}
        />
        <TextField
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={phone.display}
          onChange={(value) => {
            setPhone(typedPhone(value));
            setProblem({});
          }}
          hint="So we can reach you about your booking."
          error={
            problem.phoneLimit
              ? "You already have 3 upcoming bookings. Please contact us to book more."
              : undefined
          }
          invalid={problem.fields?.includes("phone")}
        />
        <Button type="submit" disabled={!valid || booking}>
          {booking ? "Booking…" : `Book ${timeLabel}`}
        </Button>
      </form>
    </Screen>
  );
}
