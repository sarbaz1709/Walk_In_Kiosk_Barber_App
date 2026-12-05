"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";

// "Delete …" with an inline "are you sure" (spec 3.2). onDelete redirects on success,
// or returns a message to show (e.g. "Alex has upcoming bookings. Cancel them first.").
export function ConfirmDelete({
  label,
  question,
  onDelete,
}: {
  label: string; // "Delete service"
  question: string; // "Delete Skin fade? Past bookings keep their details."
  onDelete: () => Promise<{ error?: string } | void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        {label}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3" role="group" aria-labelledby="delete-question">
      <p id="delete-question" className="text-body">
        {question}
      </p>
      <Button
        variant="danger"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await onDelete();
            if (result?.error) setError(result.error);
          })
        }
      >
        Yes, delete
      </Button>
      <Button
        variant="ghost"
        disabled={pending}
        autoFocus
        onClick={() => {
          setConfirming(false);
          setError(null);
        }}
      >
        Keep it
      </Button>
      {error && (
        <p className="text-body text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
