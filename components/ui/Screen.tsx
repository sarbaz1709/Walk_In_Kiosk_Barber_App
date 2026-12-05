import type { ReactNode } from "react";
import { Button } from "./Button";

type ScreenProps = {
  businessName?: string;
  title?: string;
  onBack?: () => void;
  contactLine?: string;
  children?: ReactNode;
};

// The public page wrapper (spec section 4): business name, back arrow, title,
// content and the contact line. One column, at most 560 px wide.
export function Screen({ businessName, title, onBack, contactLine, children }: ScreenProps) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-1 flex-col px-5 py-6 sm:px-8">
      {businessName && <p className="mb-4 text-small text-muted">{businessName}</p>}
      {onBack && (
        <div className="mb-4 -ml-2">
          <Button variant="ghost" onClick={onBack}>
            <svg
              aria-hidden="true"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            Back
          </Button>
        </div>
      )}
      {title && <h1 className="mb-6 text-title">{title}</h1>}
      {children}
      {contactLine && <p className="mt-auto pt-8 text-small text-muted">{contactLine}</p>}
    </main>
  );
}
