import { buttonClass } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import type { BookingSummary, Shell } from "./types";

// Step 5 (spec 3.1): the confirmation, with the calendar file and the manage link.
export function DoneStep({ shell, result }: { shell: Shell; result: BookingSummary }) {
  const manageUrl = `/b/${result.token}`;

  return (
    <Screen {...shell}>
      <svg
        aria-hidden="true"
        width="48"
        height="48"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="mb-6"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
      <h1 className="text-display">You&apos;re booked, {result.firstName}.</h1>

      <p className="mt-6 text-large">
        {result.serviceName} with {result.staffName}
      </p>
      <p className="text-body">
        {result.longDateLabel} at {result.timeLabel}
      </p>

      <a href={`${manageUrl}/calendar.ics`} className={`mt-8 ${buttonClass("secondary")}`}>
        Add to calendar
      </a>
      <a href={manageUrl} className="mt-4 inline-flex min-h-12 items-center text-body underline">
        Manage or cancel this booking
      </a>
      <p className="mt-4 text-small text-muted">
        Save this page or add it to your calendar to find your booking later.
      </p>
    </Screen>
  );
}
