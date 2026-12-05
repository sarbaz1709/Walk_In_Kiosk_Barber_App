"use client";

import { useState, useTransition } from "react";
import { cancelAppointment, markArrived } from "@/app/admin/(app)/bookings/actions";

const small =
  "inline-flex h-12 items-center justify-center rounded-tile border border-line px-4 text-body disabled:text-muted focus-visible:outline-2 focus-visible:outline-ink active:scale-[0.98] motion-reduce:active:scale-100";

// "Arrived" and "Cancel" on a booked row, with the inline cancel confirm (spec 3.2).
export function BookingActions({ id, firstName }: { id: string; firstName: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (confirming) {
    return (
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label={`Cancel ${firstName}'s booking?`}
      >
        <span className="text-body">Cancel {firstName}&apos;s booking?</span>
        <button
          type="button"
          className={`${small} border-ink bg-ink text-bg`}
          disabled={pending}
          onClick={() => startTransition(() => cancelAppointment(id))}
        >
          Yes, cancel
        </button>
        <button
          type="button"
          className={`${small} border-transparent`}
          disabled={pending}
          autoFocus
          onClick={() => setConfirming(false)}
        >
          Keep it
        </button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        className={small}
        disabled={pending}
        onClick={() => startTransition(() => markArrived(id))}
      >
        Arrived
      </button>
      <button
        type="button"
        className={small}
        disabled={pending}
        onClick={() => setConfirming(true)}
      >
        Cancel
      </button>
    </div>
  );
}
