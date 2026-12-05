import { Suspense, type ReactNode } from "react";

// The frame of every admin page: the title prerenders; the content streams in behind
// <Suspense> because it reads the login cookie and the database (Next.js Cache Components).
// Pages whose title depends on the URL (new vs edit) render their own <h1> inside.
export function AdminPage({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <>
      {title && <h1 className="mb-6 text-title">{title}</h1>}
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
