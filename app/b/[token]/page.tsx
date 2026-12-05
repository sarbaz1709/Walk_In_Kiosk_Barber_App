import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ManageBooking } from "@/components/booking/ManageBooking";
import { Screen } from "@/components/ui/Screen";
import { contactLine, firstName, phoneLabel } from "@/lib/format";
import { findBooking, manageView } from "@/lib/manage";
import { getSettings } from "@/lib/settings";
import { fromDbTime, longDateLabel, timeLabel } from "@/lib/time";

// A private link: keep it out of search engines.
export const metadata: Metadata = {
  title: "Your booking",
  robots: { index: false, follow: false },
};

// /b/<token>: the customer's own booking (spec 3.1 "Manage booking", 9.2).
export default function ManagePage({ params }: PageProps<"/b/[token]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Manage params={params} />
    </Suspense>
  );
}

function Loading() {
  return (
    <Screen title="Your booking">
      <div className="h-24 rounded-tile bg-surface" role="status" aria-label="Loading" />
    </Screen>
  );
}

const MESSAGES = {
  "not-found": "We couldn't find this booking.",
  cancelled: "This booking was cancelled.",
  passed: "This booking has already passed.",
} as const;

async function Manage({ params }: { params: Promise<{ token: string }> }) {
  await connection(); // per request: this reads the clock ("has it passed?")
  const { token } = await params;
  const [settings, booking] = await Promise.all([getSettings(), findBooking(token)]);
  const shell = {
    businessName: settings.businessName,
    contactLine: contactLine(settings.contactPhone ? phoneLabel(settings.contactPhone) : null),
  };

  const view = manageView(booking, new Date());
  if (view !== "active" && view !== "arrived") return <Screen {...shell} title={MESSAGES[view]} />;
  if (!booking) return null; // unreachable: without a booking the view is "not-found"

  const start = fromDbTime(booking.startAt, settings.timezone);
  return (
    <ManageBooking
      shell={shell}
      token={token}
      title={`${booking.serviceName} with ${booking.staffName}`}
      when={`${longDateLabel(start)} at ${timeLabel(start)}`}
      firstName={firstName(booking.customerName)}
      canCancel={view === "active"}
    />
  );
}
