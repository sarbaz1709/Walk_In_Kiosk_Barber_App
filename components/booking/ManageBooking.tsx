"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cancelBooking } from "@/app/b/[token]/actions";
import { Button, buttonClass } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import type { CancelResult } from "@/lib/manage";
import type { Shell } from "./types";

type Props = {
  shell: Shell;
  token: string;
  title: string; // "Skin fade with Alex"
  when: string; // "Tuesday, December 8 at 2:15 PM"
  firstName: string;
  canCancel: boolean;
};

// After pressing "Yes, cancel" (spec 3.1).
const OUTCOME: Record<CancelResult | "error", { title: string; body?: string }> = {
  cancelled: { title: "Your booking is cancelled." },
  "not-found": { title: "We couldn't find this booking." },
  passed: { title: "This booking has already passed." },
  arrived: { title: "This booking has already passed." },
  error: { title: "Something went wrong.", body: "Please try again." },
};

// The manage screen for an upcoming booking, with the inline cancel confirm.
export function ManageBooking({ shell, token, title, when, firstName, canCancel }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [outcome, setOutcome] = useState<CancelResult | "error" | null>(null);
  const [pending, startTransition] = useTransition();

  if (outcome && outcome !== "error") {
    return (
      <Screen {...shell} title={OUTCOME[outcome].title}>
        <Link href="/" className="inline-flex min-h-12 items-center text-body underline">
          Book again
        </Link>
      </Screen>
    );
  }

  function cancel() {
    startTransition(async () => setOutcome(await cancelBooking(token)));
  }

  return (
    <Screen {...shell} title="Your booking">
      <p className="text-large">{title}</p>
      <p className="text-body">{when}</p>
      <p className="mt-2 text-body text-muted">Booked for {firstName}</p>

      <a href={`/b/${token}/calendar.ics`} className={`mt-8 ${buttonClass("secondary")}`}>
        Add to calendar
      </a>

      {canCancel && !confirming && (
        <Button variant="secondary" className="mt-4" onClick={() => setConfirming(true)}>
          Cancel booking
        </Button>
      )}
      {canCancel && confirming && (
        <div className="mt-6 flex flex-col gap-3" role="group" aria-labelledby="cancel-question">
          <p id="cancel-question" className="text-body">
            Cancel this booking?
          </p>
          <Button onClick={cancel} disabled={pending}>
            Yes, cancel
          </Button>
          <Button variant="ghost" onClick={() => setConfirming(false)} disabled={pending} autoFocus>
            Keep it
          </Button>
        </div>
      )}
      {outcome === "error" && (
        <p className="mt-4 text-body text-danger" role="alert">
          {OUTCOME.error.title} {OUTCOME.error.body}
        </p>
      )}
    </Screen>
  );
}
