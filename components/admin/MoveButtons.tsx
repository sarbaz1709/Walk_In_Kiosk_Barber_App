// The ↑ ↓ buttons on a list row (spec 3.2). Plain forms posting to server actions, so
// they work before (and without) the page's JavaScript.
const buttonClass =
  "inline-flex size-12 items-center justify-center rounded-tile text-ink disabled:text-line focus-visible:outline-2 focus-visible:outline-ink active:scale-[0.98] motion-reduce:active:scale-100";

function Arrow({ direction }: { direction: "up" | "down" }) {
  return (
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
      <path d={direction === "up" ? "M12 19V5M5 12l7-7 7 7" : "M12 5v14M19 12l-7 7-7-7"} />
    </svg>
  );
}

export function MoveButtons({
  name,
  first,
  last,
  up,
  down,
}: {
  name: string;
  first: boolean;
  last: boolean;
  up: () => Promise<void>;
  down: () => Promise<void>;
}) {
  return (
    <div className="flex shrink-0">
      <form action={up}>
        <button
          type="submit"
          className={buttonClass}
          disabled={first}
          aria-label={`Move ${name} up`}
        >
          <Arrow direction="up" />
        </button>
      </form>
      <form action={down}>
        <button
          type="submit"
          className={buttonClass}
          disabled={last}
          aria-label={`Move ${name} down`}
        >
          <Arrow direction="down" />
        </button>
      </form>
    </div>
  );
}
