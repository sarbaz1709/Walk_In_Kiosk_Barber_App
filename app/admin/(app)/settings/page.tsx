import { headers } from "next/headers";
import { AdminPage } from "@/components/admin/AdminPage";
import { BookingPageLink } from "@/components/admin/BookingPageLink";
import { DemoDataButton } from "@/components/admin/DemoDataButton";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { requireAdmin } from "@/lib/admin-auth";
import { isEmptyInstall } from "@/lib/demo-data";
import { getSettings } from "@/lib/settings";

// Spec 3.2 "Settings".
export default function SettingsPage() {
  return (
    <AdminPage title="Settings">
      <SettingsContent />
    </AdminPage>
  );
}

async function SettingsContent() {
  await requireAdmin();
  const [settings, empty, requestHeaders] = await Promise.all([getSettings(), isEmptyInstall(), headers()]);

  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const bookingUrl = `${protocol}://${host}/`;

  return (
    <div className="flex flex-col gap-12">
      <SettingsForm
        zones={Intl.supportedValuesOf("timeZone")}
        initial={{
          businessName: settings.businessName,
          timezone: settings.timezone,
          contactPhoneDigits: settings.contactPhone?.replace(/^\+1/, "") ?? "",
          bookingOpen: settings.bookingOpen,
          minNoticeMin: settings.minNoticeMin,
          maxDaysAhead: settings.maxDaysAhead,
          stepMin: settings.stepMin,
        }}
      />

      <section className="flex flex-col gap-4 border-t border-line pt-8">
        <h2 className="text-large">Your booking page</h2>
        <BookingPageLink url={bookingUrl} />
      </section>

      {empty && (
        <section className="flex flex-col gap-4 border-t border-line pt-8">
          <h2 className="text-large">Demo data</h2>
          <p className="max-w-[560px] text-body text-muted">
            Fills in a sample business with three staff, six services and weekly hours, so you can
            try the booking page straight away.
          </p>
          <DemoDataButton />
        </section>
      )}
    </div>
  );
}
