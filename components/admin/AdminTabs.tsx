"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Bookings" },
  { href: "/admin/services", label: "Services" },
  { href: "/admin/staff", label: "Staff" },
  { href: "/admin/time-off", label: "Time off" },
  { href: "/admin/settings", label: "Settings" },
];

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin" || pathname.startsWith("/admin/bookings");
  return pathname === href || pathname.startsWith(`${href}/`);
}

// The admin tabs (spec 3.2). On a phone the row scrolls sideways. With no pathname
// (while the URL is still being read) none is highlighted.
export function TabLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Admin" className="-mb-px flex gap-1 overflow-x-auto">
      {TABS.map((tab) => {
        const active = pathname !== null && isActive(pathname, tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex h-12 shrink-0 items-center border-b-2 px-3 text-body focus-visible:outline-2 focus-visible:outline-ink ${
              active ? "border-ink text-ink" : "border-transparent text-muted"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

// Reads the URL, so the layout renders it inside <Suspense> (Cache Components).
export function AdminTabs() {
  return <TabLinks pathname={usePathname()} />;
}
