import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/admin-auth";

// The frame of every admin page: the title prerenders; the content streams in behind
// <Suspense> because it reads the login cookie and the database (Next.js Cache Components).
export function AdminPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h1 className="mb-6 text-title">{title}</h1>
      <Suspense fallback={<Placeholder />}>{children}</Suspense>
    </>
  );
}

export function Placeholder() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Loading">
      <div className="h-14 rounded-field bg-surface" />
      <div className="h-14 rounded-field bg-surface" />
      <div className="h-14 rounded-field bg-surface" />
    </div>
  );
}

// For tabs that come in later prompts.
export async function ComingSoon() {
  await requireAdmin();
  return <p className="text-body text-muted">Coming soon</p>;
}
