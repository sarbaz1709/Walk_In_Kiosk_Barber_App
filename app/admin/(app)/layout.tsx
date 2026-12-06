import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { logout } from "@/app/admin/actions";
import { AdminTabs, TabLinks } from "@/components/admin/AdminTabs";
import { requireAdmin } from "@/lib/admin-auth";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: { absolute: "Admin" },
  robots: { index: false, follow: false },
};

// Top bar with the business name, the tabs and Log out (spec 3.2). Every page under
// here also checks the login itself, and so does every server action.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto w-full max-w-[960px] px-5 pt-3 sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <Suspense fallback={<span className="text-large">&nbsp;</span>}>
              <BusinessName />
            </Suspense>
            <form action={logout}>
              <button
                type="submit"
                className="inline-flex h-12 items-center rounded-tile px-2 text-body text-ink focus-visible:outline-2 focus-visible:outline-ink"
              >
                Log out
              </button>
            </form>
          </div>
          <Suspense fallback={<TabLinks pathname={null} />}>
            <AdminTabs />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[960px] flex-1 px-5 py-6 sm:px-8">{children}</main>
    </div>
  );
}

async function BusinessName() {
  await requireAdmin();
  const settings = await getSettings();
  return <p className="truncate text-large">{settings.businessName}</p>;
}
